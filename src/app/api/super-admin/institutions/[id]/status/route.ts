import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { withPlatformTransaction } from "@/lib/tenant/client"
import {
  TENANT_AUDIT_ACTIONS,
  canTransitionInstitutionStatus,
  isInstitutionStatus,
} from "@/lib/tenant/constants"

type Ctx = { params: Promise<{ id: string }> }

/**
 * POST /api/super-admin/institutions/[id]/status — institution lifecycle
 * transitions (approve / activate / suspend / deactivate).
 *
 * Body: { status: "ACTIVE" | "SUSPENDED" | "INACTIVE", note?: string }
 *
 * Rules:
 *  - Transitions are validated against INSTITUTION_STATUS_TRANSITIONS — any
 *    illegal jump (e.g. INACTIVE -> SUSPENDED) is rejected with 400.
 *  - PENDING -> ACTIVE (approval) also activates the PENDING admin
 *    memberships of the institution — that IS the approval workflow. The
 *    registering contact person only gains their INSTITUTION_ADMIN powers at
 *    this moment, never before.
 *  - Suspension deactivates nothing: memberships are preserved, but every
 *    guard refuses access while the institution is not ACTIVE, so users of a
 *    suspended institution lose tenant-scoped access immediately (even with
 *    a valid live JWT).
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = await req.json().catch(() => null)
    const { status, note } = (body || {}) as { status?: string; note?: string }
    if (!isInstitutionStatus(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 })
    }

    const institution = await db.institution.findUnique({ where: { id } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    if (!canTransitionInstitutionStatus(institution.status as never, status)) {
      return NextResponse.json(
        { error: `Illegal transition: ${institution.status} -> ${status}` },
        { status: 400 },
      )
    }

    const isApproval = institution.status === "PENDING" && status === "ACTIVE"

    // PHASE 3: withPlatformTransaction (replacing the plain $transaction)
    // sets the platform GUC so the membership/module updates and the audit
    // write keep working once TenantMembership / InstitutionModule /
    // TenantAuditLog are RLS-protected.
    const updated = await withPlatformTransaction(async (tx) => {
      const inst = await tx.institution.update({
        where: { id },
        data: {
          status,
          statusNote: typeof note === "string" && note.trim() ? note.trim() : null,
        },
      })
      // Approval also activates the pending memberships (the registered
      // admins). This is the ONLY moment registration gains privileges.
      if (isApproval) {
        await tx.tenantMembership.updateMany({
          where: { institutionId: id, status: "PENDING" },
          data: { status: "ACTIVE" },
        })
        // Seed module toggles if not present yet (registered institutions
        // are born without rows).
        const existing = await tx.institutionModule.count({ where: { institutionId: id } })
        if (existing === 0) {
          const { defaultModuleRows } = await import("@/lib/tenant/constants")
          await tx.institutionModule.createMany({
            data: defaultModuleRows().map((m) => ({ institutionId: id, moduleKey: m.moduleKey, enabled: m.enabled })),
          })
        }
      }
      await logTenantAudit(
        {
          institutionId: id,
          actorUserId: admin.id,
          action: TENANT_AUDIT_ACTIONS.INSTITUTION_STATUS_CHANGED,
          entityType: "Institution",
          entityId: id,
          oldValue: { status: institution.status, note: institution.statusNote },
          newValue: { status, note: note ?? null },
          ...requestMeta(req),
        },
        tx,
      )
      return inst
    })

    return NextResponse.json({
      ok: true,
      status: updated.status,
      approved: isApproval,
      message: isApproval
        ? "Institution approved — pending memberships activated."
        : `Institution is now ${status}.`,
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
