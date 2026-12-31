// ============================================================================
// Phase 8 — persistent background job runner (reliable scheduled foundation)
// Phase 9 (WP-3a) — tenant-scoped GUC handling for handlers
// ============================================================================
// A DB-backed queue on the PlatformJob model. Never depends on browser timers.
// Claiming is atomic (conditional updateMany on status=PENDING), so several
// runner processes can share the queue without double execution.
//
// Retry policy: a failed attempt with attempts < maxAttempts returns to
// PENDING with exponential backoff (60s / 5m / 15m …); after the final
// attempt the job is FAILED (terminal, visible in Super Admin system health).
// Handlers must be idempotent: a runner crash between "handler ran" and
// "status written" can cause re-execution.
//
// ----------------------------------------------------------------------------
// PHASE 9 SECURITY DESIGN (database-level tenant isolation — WP-3a)
// ----------------------------------------------------------------------------
// The `platform_jobs` RLS policy (db/sql/phase9-postgres-rls.sql) makes a
// tenant-scoped job row (institutionId set) invisible to connections without
// the matching GUC, while NULL-institution (platform-level) rows keep the
// phase3 legacy parity (visible to all). The runner therefore runs in TWO
// scopes, mirroring src/lib/tenant/client.ts semantics:
//
//   1. QUEUE BOOKKEEPING (stale recovery, due scan, claim, status writes) runs
//      PLATFORM-SCOPED via withPlatformJobTx(): inside a transaction flagged
//      app.platform_role = 'super_admin'. The runner is platform
//      infrastructure — it must see and transition EVERY queued row regardless
//      of tenant; the super-admin GUC is the one legitimate cross-tenant path.
//      On SQLite (dev) this is a plain transaction — no behaviour change.
//
//   2. HANDLER EXECUTION:
//      - institutionId present (tenant-scoped job): the handler runs inside
//        withTenantJobTx(institutionId, …) — a transaction with
//        app.current_institution_id set transaction-locally (set_config(..., true),
//        pooling-safe) — and receives that transaction client as ctx.tx.
//        Tenant-scoped handlers MUST use ctx.tx for tenant-owned queries so
//        they read/write through the tenant GUC (verified by
//        scripts/p9/test-phase9-rls.ts §E2 "jobs").
//      - institutionId absent (platform-level job: billing_sweep,
//        p9_maintenance, db_maintenance): the handler runs UNWRAPPED exactly
//        as before (ctx.tx === undefined). Documented reasons, honesty first:
//          (a) db_maintenance executes VACUUM, which PostgreSQL and SQLite
//              both reject inside a transaction block — a blanket platform
//              wrapper would break it;
//          (b) under the shipped ENABLE-only RLS posture, the production
//              Prisma connection is the table owner and exempt from RLS, so
//              unwrapped cross-tenant handler queries remain functionally
//              correct today;
//          (c) when FORCE ROW LEVEL SECURITY is enabled (production operator
//              action, gated in docs/phase9-rls-status.md), platform-level
//              handlers must move to withPlatformJobTx with the transaction
//              client threaded through their services — that is an explicit,
//              tracked prerequisite, NOT silently assumed.
//
//   TIMEOUT NOTE: withTenantJobTx/withPlatformJobTx intentionally do NOT reuse
//   withTenantTransaction/withPlatformTransaction from src/lib/tenant/client.ts:
//   those are tuned for request-scoped work (Prisma's 5s interactive-transaction
//   default). Job handlers legitimately run longer (bulk sweeps, provider
//   dispatch with network I/O), so the wrappers below pass an explicit
//   120s timeout. The GUC semantics are IDENTICAL (same statements, same
//   is_local=true transaction scoping, same quoting).
//
//   KNOWN, DOCUMENTED GAPS (tracked in docs/phase9-rls-status.md — honesty
//   first): handler code that calls services bound to the shared `db` client
//   (e.g. sweepExpiredSubscriptions, dispatchDueCommunications) executes those
//   queries OUTSIDE the tenant transaction, so the GUC does not apply to them.
//   Under ENABLE-only production RLS this is harmless (owner exemption); under
//   FORCE those services must accept a transaction client (service-owner
//   change). Direct prisma calls inside tenant-scoped handlers DO use ctx.tx.
// ----------------------------------------------------------------------------

import type { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { logger } from "@/lib/observability/logger"

export type JobPayload = Record<string, unknown>

/** Transaction client handed to handlers (tenant GUC set when tenant-scoped). */
export type JobTx = Prisma.TransactionClient

export type JobHandlerContext = {
  jobId: string
  institutionId: string | null
  payload: JobPayload
  attempts: number
  /**
   * PHASE 9 — transaction client with the tenant GUC set (tenant-scoped jobs)
   * or undefined (platform-level jobs, which run unwrapped — see header).
   * Tenant-scoped handlers MUST use this client for tenant-owned tables so
   * the queries flow through the transaction-scoped
   * app.current_institution_id GUC (RLS policies, phase9-postgres-rls.sql).
   */
  tx?: JobTx
}

export type JobHandlerResult = Record<string, unknown>
export type JobHandler = (ctx: JobHandlerContext) => Promise<JobHandlerResult>

const handlers = new Map<string, JobHandler>()

export function registerJobHandler(name: string, handler: JobHandler): void {
  handlers.set(name, handler)
}

export function listRegisteredHandlers(): string[] {
  return [...handlers.keys()].sort()
}

/** Seconds to wait before attempt N+1 (N = 1-based attempt number). */
function backoffSeconds(attempts: number): number {
  const table = [60, 300, 900, 1800, 3600]
  return table[Math.min(attempts - 1, table.length - 1)]
}

// ---- Phase 9: job-scoped transaction wrappers --------------------------------

/** Job handlers may do provider I/O and bulk sweeps — 120s, not the 5s request default. */
const JOB_TX_TIMEOUT_MS = 120_000
const JOB_TX_MAXWAIT_MS = 10_000

function isPostgresUrl(): boolean {
  return (process.env.DATABASE_URL || "").startsWith("postgres")
}

/**
 * Tenant-scoped handler transaction (mirrors withTenantTransaction from
 * src/lib/tenant/client.ts: set_config('app.current_institution_id', …, true)
 * — is_local=true, transaction-scoped, pooling-safe — plus an explicit
 * job-appropriate timeout).
 */
async function withTenantJobTx<T>(institutionId: string, fn: (tx: JobTx) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    if (isPostgresUrl()) {
      // Parameterised by escaping — same pattern as the tenant client helper.
      await tx.$executeRawUnsafe(
        `SELECT set_config('app.current_institution_id', '${institutionId.replace(/'/g, "''")}', true)`,
      )
    }
    return fn(tx)
  }, { timeout: JOB_TX_TIMEOUT_MS, maxWait: JOB_TX_MAXWAIT_MS })
}

/**
 * Platform-scoped bookkeeping transaction (mirrors withPlatformTransaction:
 * app.platform_role = 'super_admin', transaction-scoped). The queue runner is
 * platform infrastructure; on a cluster with the phase9 RLS policies enforced
 * for the app role, tenant-scoped job rows are invisible without this GUC.
 */
async function withPlatformJobTx<T>(fn: (tx: JobTx) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    if (isPostgresUrl()) {
      await tx.$executeRawUnsafe(`SELECT set_config('app.platform_role', 'super_admin', true)`)
    }
    return fn(tx)
  }, { timeout: JOB_TX_TIMEOUT_MS, maxWait: JOB_TX_MAXWAIT_MS })
}

export type EnqueueInput = {
  name: string
  payload?: JobPayload
  institutionId?: string | null
  idempotencyKey?: string | null
  runAt?: Date
  maxAttempts?: number
}

/**
 * Enqueue a job. When a job with the same (name, idempotencyKey) already
 * exists the call is a NO-OP and null is returned — duplicate-job prevention
 * for callers that may retry (webhooks, sweeps, operators).
 *
 * PHASE 9 note: enqueueing runs on the shared `db` client. Under ENABLE-only
 * RLS (current production posture) the owner-connection bypass makes this
 * correct for tenant rows. Under FORCE, callers enqueeing TENANT-scoped jobs
 * must run inside withTenantTransaction so the WITH CHECK passes (the same
 * rewiring that moves route reads into the wrapper); platform-level jobs
 * (institutionId null) keep passing via the legacy-parity branch.
 */
export async function enqueueJob(input: EnqueueInput) {
  try {
    return await db.platformJob.create({
      data: {
        name: input.name,
        payload: JSON.stringify(input.payload ?? {}),
        institutionId: input.institutionId ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
        runAt: input.runAt ?? new Date(),
        maxAttempts: input.maxAttempts ?? 3,
        status: "PENDING",
      },
    })
  } catch (e: unknown) {
    // P2002 = unique constraint violation on (name, idempotencyKey)
    if (typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002") {
      return null
    }
    throw e
  }
}

export type TickSummary = {
  due: number
  claimed: number
  succeeded: number
  retried: number
  failed: number
  staleReset: number
  details: Array<{ id: string; name: string; outcome: string; error?: string }>
}

/**
 * Process due jobs once. Call from scripts/jobs-tick.ts, POST /api/jobs/tick
 * or any external scheduler; repeat on an interval from a real scheduler
 * (cron) in production.
 */
export async function runDueJobs(opts: { limit?: number } = {}): Promise<TickSummary> {
  const limit = Math.max(1, Math.min(opts.limit ?? 10, 50))
  const summary: TickSummary = { due: 0, claimed: 0, succeeded: 0, retried: 0, failed: 0, staleReset: 0, details: [] }

  // Recover jobs whose runner died mid-execution (RUNNING for > 15 minutes).
  // Platform-scoped: the runner must see RUNNING rows of every tenant.
  const staleCutoff = new Date(Date.now() - 15 * 60 * 1000)
  const stale = await withPlatformJobTx((tx) =>
    tx.platformJob.findMany({
      where: { status: "RUNNING", startedAt: { lt: staleCutoff } },
      select: { id: true, attempts: true, maxAttempts: true, name: true },
      take: limit,
    }),
  )
  for (const job of stale) {
    const exhausted = job.attempts >= job.maxAttempts
    // Requeue with a 60s delay so the same tick does not immediately re-claim
    // and possibly re-fail the recovered job before handlers are warm.
    await withPlatformJobTx((tx) =>
      tx.platformJob.update({
        where: { id: job.id },
        data: exhausted
          ? { status: "FAILED", finishedAt: new Date(), lastError: "Runner died mid-execution (stale claim reset)" }
          : { status: "PENDING", startedAt: null, runAt: new Date(Date.now() + 60_000) },
      }),
    )
    summary.staleReset += 1
    logger.warn("job.stale_reset", { jobId: job.id, name: job.name, exhausted })
  }

  // Platform-scoped scan: due tenant-scoped rows are invisible without the GUC.
  const due = await withPlatformJobTx((tx) =>
    tx.platformJob.findMany({
      where: { status: "PENDING", runAt: { lte: new Date() } },
      orderBy: { runAt: "asc" },
      take: limit,
    }),
  )
  summary.due = due.length

  for (const job of due) {
    // Atomic claim — only one runner wins. Platform-scoped (see above).
    const claimed = await withPlatformJobTx((tx) =>
      tx.platformJob.updateMany({
        where: { id: job.id, status: "PENDING" },
        data: { status: "RUNNING", startedAt: new Date(), attempts: { increment: 1 } },
      }),
    )
    if (claimed.count !== 1) continue
    summary.claimed += 1
    const attempts = job.attempts + 1

    const handler = handlers.get(job.name)
    if (!handler) {
      await withPlatformJobTx((tx) =>
        tx.platformJob.update({
          where: { id: job.id },
          data: { status: "FAILED", finishedAt: new Date(), lastError: `No handler registered for "${job.name}"` },
        }),
      )
      summary.failed += 1
      summary.details.push({ id: job.id, name: job.name, outcome: "no_handler" })
      logger.error("job.no_handler", { jobId: job.id, name: job.name })
      continue
    }

    try {
      const payload = safeParse(job.payload)
      // PHASE 9: tenant-scoped jobs execute with the institution GUC set for
      // the handler's transaction; platform-level jobs run unwrapped (see the
      // file header for the documented reasons and the FORCE prerequisite).
      const result = job.institutionId
        ? await withTenantJobTx(job.institutionId, (tx) =>
            handler({ jobId: job.id, institutionId: job.institutionId, payload, attempts, tx }),
          )
        : await handler({ jobId: job.id, institutionId: null, payload, attempts })

      await withPlatformJobTx((tx) =>
        tx.platformJob.update({
          where: { id: job.id },
          data: { status: "SUCCEEDED", finishedAt: new Date(), lastError: null, result: JSON.stringify(result ?? {}) },
        }),
      )
      summary.succeeded += 1
      summary.details.push({ id: job.id, name: job.name, outcome: "succeeded" })
      logger.info("job.succeeded", { jobId: job.id, name: job.name, attempts })
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      if (attempts < job.maxAttempts) {
        const runAt = new Date(Date.now() + backoffSeconds(attempts) * 1000)
        await withPlatformJobTx((tx) =>
          tx.platformJob.update({
            where: { id: job.id },
            data: { status: "PENDING", runAt, lastError: message },
          }),
        )
        summary.retried += 1
        summary.details.push({ id: job.id, name: job.name, outcome: `retry@${runAt.toISOString()}`, error: message })
        logger.warn("job.retry_scheduled", { jobId: job.id, name: job.name, attempts, nextRunAt: runAt.toISOString() })
      } else {
        await withPlatformJobTx((tx) =>
          tx.platformJob.update({
            where: { id: job.id },
            data: { status: "FAILED", finishedAt: new Date(), lastError: message },
          }),
        )
        summary.failed += 1
        summary.details.push({ id: job.id, name: job.name, outcome: "failed", error: message })
        logger.error("job.failed", { jobId: job.id, name: job.name, attempts, error: message })
      }
    }
  }

  if (summary.claimed > 0 || summary.staleReset > 0) {
    logger.info("jobs.tick", { claimed: summary.claimed, succeeded: summary.succeeded, retried: summary.retried, failed: summary.failed })
  }
  return summary
}

function safeParse(json: string): JobPayload {
  try {
    const v = JSON.parse(json)
    return typeof v === "object" && v !== null ? v : {}
  } catch {
    return {}
  }
}
