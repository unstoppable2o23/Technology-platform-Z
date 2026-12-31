// ============================================================================
// Phase 8 — background job infrastructure tests (DB-level, no server needed)
// Run: npx tsx scripts/p8/test-phase8-jobs.ts
// Covers: enqueue, idempotency (duplicate prevention), successful execution,
// retry + backoff, terminal failure, unknown-handler failure, stale-claim
// recovery, and the audit-retention prune handler (incl. "not configured"
// honesty). Self-cleaning: all fixtures use the @e2e-phase8.local domain.
// ============================================================================
import { PrismaClient } from "@prisma/client"
import { enqueueJob, runDueJobs } from "../../src/lib/jobs/runner"
import { registerJobHandler } from "../../src/lib/jobs/runner"
import "../../src/lib/jobs/handlers" // built-in handlers
import { INSTITUTION_SETTING_KEYS } from "../../src/lib/tenant/constants"

const db = new PrismaClient()
let pass = 0
let fail = 0
function assert(cond: boolean, label: string) {
  if (cond) {
    pass++
    console.log(`  ✔ ${label}`)
  } else {
    fail++
    console.error(`  ✘ ${label}`)
  }
}

async function main() {
  console.log("— Phase 8 job runner suite —")

  // --- idempotent pre-cleanup (reruns after a crashed earlier attempt) -------
  const prev = await db.institution.findUnique({ where: { code: "P8J-TEST" } })
  if (prev) await db.institution.delete({ where: { id: prev.id } })
  await db.platformJob.deleteMany({ where: { name: { startsWith: "p8_" } } })
  await db.platformJob.deleteMany({ where: { name: "audit_retention_prune" } })

  // --- fixture institution ---------------------------------------------------
  const inst = await db.institution.create({
    data: { code: "P8J-TEST", name: "P8 Jobs Test Institution", type: "SCHOOL", status: "ACTIVE" },
  })

  // 1. enqueue + duplicate prevention
  const j1 = await enqueueJob({ name: "p8_test_ok", institutionId: inst.id, idempotencyKey: "dedup-1" })
  assert(!!j1 && j1.status === "PENDING", "enqueue creates a PENDING job")
  const dup = await enqueueJob({ name: "p8_test_ok", institutionId: inst.id, idempotencyKey: "dedup-1" })
  assert(dup === null, "duplicate enqueue with same (name,idempotencyKey) is a no-op (returns null)")

  // 2. successful execution
  registerJobHandler("p8_test_ok", async ({ payload }) => ({ echo: payload.hello ?? "world" }))
  let summary = await runDueJobs({ limit: 20 })
  const j1after = j1 ? await db.platformJob.findUnique({ where: { id: j1.id } }) : null
  assert(summary.succeeded >= 1, "runner executes due job")
  assert(j1after?.status === "SUCCEEDED", "job marked SUCCEEDED")
  const result = j1after?.result ? JSON.parse(j1after.result) : {}
  assert(result.echo === "world", "handler result stored as JSON")

  // 3. retry then terminal failure
  const j2 = await enqueueJob({ name: "p8_test_fail", institutionId: inst.id, idempotencyKey: "fail-1", maxAttempts: 2 })
  registerJobHandler("p8_test_fail", async () => {
    throw new Error("boom")
  })
  summary = await runDueJobs({ limit: 20 })
  const j2a = await db.platformJob.findUniqueOrThrow({ where: { id: j2!.id } })
  assert(j2a.status === "PENDING" && j2a.attempts === 1, "first failure schedules retry (PENDING, attempts=1)")
  assert(summary.retried >= 1, "tick summary counts retry")
  // force the retry window to elapse
  await db.platformJob.update({ where: { id: j2!.id }, data: { runAt: new Date(Date.now() - 1000) } })
  await runDueJobs({ limit: 20 })
  const j2b = await db.platformJob.findUniqueOrThrow({ where: { id: j2!.id } })
  assert(j2b.status === "FAILED" && j2b.attempts === 2, "exhausted attempts -> terminal FAILED")
  assert(j2b.lastError === "boom", "lastError recorded")

  // 4. unknown handler
  const j3 = await enqueueJob({ name: "p8_no_such_handler", idempotencyKey: "x-1", maxAttempts: 1 })
  await runDueJobs({ limit: 20 })
  const j3a = await db.platformJob.findUniqueOrThrow({ where: { id: j3!.id } })
  assert(j3a.status === "FAILED" && (j3a.lastError || "").includes("No handler"), "unknown handler -> FAILED with clear error")

  // 5. stale RUNNING claim recovery
  const stale = await db.platformJob.create({
    data: { name: "p8_test_stale", status: "RUNNING", startedAt: new Date(Date.now() - 30 * 60 * 1000), attempts: 1, maxAttempts: 3 },
  })
  summary = await runDueJobs({ limit: 20 })
  const staleAfter = await db.platformJob.findUniqueOrThrow({ where: { id: stale.id } })
  assert(summary.staleReset >= 1 && staleAfter.status === "PENDING", "stale RUNNING job reset to PENDING")
  await db.platformJob.delete({ where: { id: stale.id } })

  // 6. audit retention prune — not configured = nothing deleted (honesty)
  const oldAudit = await db.tenantAuditLog.create({
    data: { institutionId: inst.id, action: "P8_TEST", actorUserId: null },
  })
  // Backdate using epoch milliseconds — Prisma 6 stores SQLite DateTime as
  // INTEGER unix-ms, so the raw value must use the same representation.
  const updated = await db.$executeRawUnsafe(
    `UPDATE TenantAuditLog SET createdAt = ? WHERE id = ?`,
    Date.now() - 400 * 24 * 60 * 60 * 1000,
    oldAudit.id,
  )
  assert(updated === 1, "audit row backdated to beyond the retention window")
  const jobA = await enqueueJob({ name: "audit_retention_prune", institutionId: inst.id, idempotencyKey: `ret-test-1:${inst.id}` })
  await runDueJobs({ limit: 20 })
  const resA = jobA ? await db.platformJob.findUniqueOrThrow({ where: { id: jobA.id } }) : null
  const resultA = resA?.result ? JSON.parse(resA.result) : {}
  assert(resultA.reason === "retention_not_configured", "prune without policy is a no-op (retention_not_configured)")
  assert((await db.tenantAuditLog.count({ where: { institutionId: inst.id } })) === 1, "no audit rows deleted when retention unset")

  // 7. audit retention prune — configured = old rows deleted
  await db.institutionSetting.create({
    data: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.PRIVACY_AUDIT_RETENTION_DAYS, value: "365" },
  })
  const jobB = await enqueueJob({ name: "audit_retention_prune", institutionId: inst.id, idempotencyKey: `ret-test-2:${inst.id}` })
  await runDueJobs({ limit: 20 })
  const resB = jobB ? await db.platformJob.findUniqueOrThrow({ where: { id: jobB.id } }) : null
  const resultB = resB?.result ? JSON.parse(resB.result) : {}
  assert(resultB.pruned === 1, "prune deletes rows older than retention window")
  assert((await db.tenantAuditLog.count({ where: { institutionId: inst.id } })) === 0, "audit row gone after prune")

  // --- cleanup ---------------------------------------------------------------
  await db.institution.delete({ where: { id: inst.id } }) // cascades jobs/settings/audit
  // Jobs enqueued without institutionId (platform-level) are not cascaded.
  await db.platformJob.deleteMany({ where: { name: { startsWith: "p8_" } } })
  await db.platformJob.deleteMany({ where: { name: "audit_retention_prune", idempotencyKey: { contains: inst.id } } })
  const leftover = await db.platformJob.count({ where: { name: { startsWith: "p8_" } } })
  assert(leftover === 0, "fixtures cleaned up (jobs cascade with institution or explicit delete)")

  console.log(`\nResult: ${pass} passed, ${fail} failed`)
  await db.$disconnect()
  process.exit(fail === 0 ? 0 : 1)
}

main().catch(async (e) => {
  console.error("Suite error:", e)
  await db.$disconnect()
  process.exit(1)
})
