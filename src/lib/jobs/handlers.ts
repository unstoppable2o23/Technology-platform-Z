// ============================================================================
// Phase 8 — job handler registry
// ============================================================================
// Built-in handlers wire the job queue to functionality that ALREADY exists in
// the platform (Phase 5 billing sweeps, Phase 6 communications dispatch,
// Phase 8 retention pruning). No duplicate business logic is introduced.
//
// Honest scope note: "CRM follow-ups" and "admission reminders" are produced
// by the Phase 6 workflow engine + communications scheduler respectively;
// the queue provides the reliable execution shell (enqueue
// communications_dispatch per institution on a schedule) rather than
// re-implementing them.

import { db } from "@/lib/db"
import { registerJobHandler, enqueueJob } from "@/lib/jobs/runner"
import { sweepExpiredSubscriptions } from "@/lib/billing/subscriptions"
import { runRenewalReminderScan } from "@/lib/billing/notifications"
import { dispatchDueCommunications } from "@/lib/crm/communications"
import { INSTITUTION_SETTING_KEYS } from "@/lib/tenant/constants"

// 1. Subscription renewal reminders + expiring subscription checks (Phase 5).
registerJobHandler("billing_sweep", async () => {
  const swept = await sweepExpiredSubscriptions()
  const reminders = await runRenewalReminderScan()
  return { swept: safeJson(swept), remindersCreated: safeJson(reminders) }
})

// 2. Scheduled communications dispatch + appointment reminders (Phase 6),
//    per institution. Honesty preserved by the underlying service: records
//    only claim "SENT" when a real provider dispatch actually happened.
registerJobHandler("communications_dispatch", async ({ institutionId }) => {
  if (!institutionId) throw new Error("communications_dispatch requires institutionId")
  const summary = await dispatchDueCommunications(institutionId)
  return { summary: safeJson(summary) }
})

// 3. Audit-log retention pruning (Phase 8 privacy operations). Per institution,
//    driven by the privacy.audit_retention_days InstitutionSetting. When the
//    setting is absent NOTHING is deleted (default: retain).
registerJobHandler("audit_retention_prune", async ({ institutionId }) => {
  if (!institutionId) throw new Error("audit_retention_prune requires institutionId")
  const setting = await db.institutionSetting.findUnique({
    where: { institutionId_key: { institutionId, key: INSTITUTION_SETTING_KEYS.PRIVACY_AUDIT_RETENTION_DAYS } },
  })
  if (!setting) return { pruned: 0, reason: "retention_not_configured" }
  const days = Number(setting.value)
  if (!Number.isFinite(days) || days < 90 || days > 3650) {
    return { pruned: 0, reason: "retention_value_out_of_range" }
  }
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  const res = await db.tenantAuditLog.deleteMany({
    where: { institutionId, createdAt: { lt: cutoff } },
  })
  return { pruned: res.count, cutoffDays: days }
})

// 4. Database maintenance (development/SQLite only — VACUUM). On production
//    PostgreSQL maintenance is delegated to the managed provider (Supabase);
//    this handler reports that honestly instead of pretending to run.
registerJobHandler("db_maintenance", async () => {
  const url = process.env.DATABASE_URL || ""
  if (!url.startsWith("file:")) {
    return { performed: false, reason: "managed_provider_maintenance" }
  }
  await db.$executeRawUnsafe("VACUUM;")
  return { performed: true, operation: "VACUUM" }
})

function safeJson(value: unknown): Record<string, unknown> {
  try {
    const parsed = JSON.parse(JSON.stringify(value ?? {}))
    return typeof parsed === "object" && parsed !== null ? parsed : {}
  } catch {
    return { note: "unserializable summary" }
  }
}

/** Convenience wrappers used by routes and operators. */
export function enqueueBillingSweep(runAt?: Date) {
  return enqueueJob({
    name: "billing_sweep",
    runAt,
    idempotencyKey: `billing_sweep:${(runAt ?? new Date()).toISOString().slice(0, 13)}`,
  })
}

export function enqueueCommunicationsDispatch(institutionId: string, runAt?: Date) {
  return enqueueJob({
    name: "communications_dispatch",
    institutionId,
    runAt,
    idempotencyKey: `comms:${institutionId}:${(runAt ?? new Date()).toISOString().slice(0, 13)}`,
  })
}

export function enqueueAuditRetentionPrune(institutionId: string, runAt?: Date) {
  return enqueueJob({
    name: "audit_retention_prune",
    institutionId,
    runAt,
    idempotencyKey: `retention:${institutionId}:${(runAt ?? new Date()).toISOString().slice(0, 10)}`,
  })
}
