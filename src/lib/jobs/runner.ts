// ============================================================================
// Phase 8 — persistent background job runner (reliable scheduled foundation)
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

import { db } from "@/lib/db"
import { logger } from "@/lib/observability/logger"

export type JobPayload = Record<string, unknown>

export type JobHandlerContext = {
  jobId: string
  institutionId: string | null
  payload: JobPayload
  attempts: number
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
  const staleCutoff = new Date(Date.now() - 15 * 60 * 1000)
  const stale = await db.platformJob.findMany({
    where: { status: "RUNNING", startedAt: { lt: staleCutoff } },
    select: { id: true, attempts: true, maxAttempts: true, name: true },
    take: limit,
  })
  for (const job of stale) {
    const exhausted = job.attempts >= job.maxAttempts
    // Requeue with a 60s delay so the same tick does not immediately re-claim
    // and possibly re-fail the recovered job before handlers are warm.
    await db.platformJob.update({
      where: { id: job.id },
      data: exhausted
        ? { status: "FAILED", finishedAt: new Date(), lastError: "Runner died mid-execution (stale claim reset)" }
        : { status: "PENDING", startedAt: null, runAt: new Date(Date.now() + 60_000) },
    })
    summary.staleReset += 1
    logger.warn("job.stale_reset", { jobId: job.id, name: job.name, exhausted })
  }

  const due = await db.platformJob.findMany({
    where: { status: "PENDING", runAt: { lte: new Date() } },
    orderBy: { runAt: "asc" },
    take: limit,
  })
  summary.due = due.length

  for (const job of due) {
    // Atomic claim — only one runner wins.
    const claimed = await db.platformJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: { status: "RUNNING", startedAt: new Date(), attempts: { increment: 1 } },
    })
    if (claimed.count !== 1) continue
    summary.claimed += 1
    const attempts = job.attempts + 1

    const handler = handlers.get(job.name)
    if (!handler) {
      await db.platformJob.update({
        where: { id: job.id },
        data: { status: "FAILED", finishedAt: new Date(), lastError: `No handler registered for "${job.name}"` },
      })
      summary.failed += 1
      summary.details.push({ id: job.id, name: job.name, outcome: "no_handler" })
      logger.error("job.no_handler", { jobId: job.id, name: job.name })
      continue
    }

    try {
      const payload = safeParse(job.payload)
      const result = await handler({ jobId: job.id, institutionId: job.institutionId, payload, attempts })
      await db.platformJob.update({
        where: { id: job.id },
        data: { status: "SUCCEEDED", finishedAt: new Date(), lastError: null, result: JSON.stringify(result ?? {}) },
      })
      summary.succeeded += 1
      summary.details.push({ id: job.id, name: job.name, outcome: "succeeded" })
      logger.info("job.succeeded", { jobId: job.id, name: job.name, attempts })
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      if (attempts < job.maxAttempts) {
        const runAt = new Date(Date.now() + backoffSeconds(attempts) * 1000)
        await db.platformJob.update({
          where: { id: job.id },
          data: { status: "PENDING", runAt, lastError: message },
        })
        summary.retried += 1
        summary.details.push({ id: job.id, name: job.name, outcome: `retry@${runAt.toISOString()}`, error: message })
        logger.warn("job.retry_scheduled", { jobId: job.id, name: job.name, attempts, nextRunAt: runAt.toISOString() })
      } else {
        await db.platformJob.update({
          where: { id: job.id },
          data: { status: "FAILED", finishedAt: new Date(), lastError: message },
        })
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
