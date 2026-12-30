// ============================================================================
// Phase 2 — Tenant audit log writer
// ============================================================================
// Writes institution-scoped audit entries for every administrative action.
// Follows the existing logAudit pattern in src/lib/audit.ts: audit failures
// are logged but NEVER block the operation.

import { db } from "@/lib/db"

export type TenantAuditEntry = {
  institutionId: string
  actorUserId?: string | null
  action: string
  entityType?: string
  entityId?: string
  oldValue?: Record<string, unknown> | null
  newValue?: Record<string, unknown> | null
  ip?: string | null
  userAgent?: string | null
}

export async function logTenantAudit(entry: TenantAuditEntry) {
  try {
    return await db.tenantAuditLog.create({
      data: {
        institutionId: entry.institutionId,
        actorUserId: entry.actorUserId ?? null,
        action: entry.action,
        entityType: entry.entityType ?? null,
        entityId: entry.entityId ?? null,
        oldValue: entry.oldValue ? JSON.stringify(entry.oldValue) : null,
        newValue: entry.newValue ? JSON.stringify(entry.newValue) : null,
        ip: entry.ip ?? null,
        userAgent: entry.userAgent ?? null,
      },
    })
  } catch (e) {
    // Non-blocking, matching the existing audit philosophy.
    console.error("[tenant-audit] failed to write audit entry:", e)
    return null
  }
}

/** Extract client IP / user-agent from a Request for audit purposes. */
export function requestMeta(req: Request): { ip: string | null; userAgent: string | null } {
  const h = req.headers
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    null
  return { ip, userAgent: h.get("user-agent") }
}
