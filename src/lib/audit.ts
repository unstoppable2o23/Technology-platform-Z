import { db } from "@/lib/db"

/**
 * Append an entry to the permission audit log.
 * Called whenever the Super Admin changes permissions (individual or bulk)
 * or creates/toggles a counsellor account.
 */
export async function logAudit(opts: {
  actorId: string
  targetUserId: string
  action: string
  scope?: string
  feature?: string
  oldValue?: Record<string, unknown> | null
  newValue?: Record<string, unknown> | null
  note?: string
}) {
  return db.auditLog.create({
    data: {
      actorId: opts.actorId,
      targetUserId: opts.targetUserId,
      action: opts.action,
      scope: opts.scope ?? "INDIVIDUAL",
      feature: opts.feature ?? null,
      oldValue: opts.oldValue ? JSON.stringify(opts.oldValue) : null,
      newValue: opts.newValue ? JSON.stringify(opts.newValue) : null,
      note: opts.note ?? null,
    },
  })
}
