import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"

/**
 * POST /api/institutions/switch — switch the caller's ACTIVE tenant context.
 *
 * Body: { institutionId: string }
 *
 * A user may belong to multiple institutions (STEP 5). The active institution
 * is a pointer on User (resolved fresh on every request — never trusted from
 * the JWT, so switching is effective immediately and revocations apply even to
 * live tokens).
 *
 * The switch only succeeds when the target is a LIVE context: an ACTIVE
 * membership in an ACTIVE institution. Otherwise 403.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const body = await req.json().catch(() => null)
    const { institutionId } = (body || {}) as { institutionId?: string }
    if (typeof institutionId !== "string" || !institutionId.trim()) {
      return NextResponse.json({ error: "institutionId is required" }, { status: 400 })
    }

    const membership = await db.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: user.id, institutionId } },
      include: { institution: { select: { id: true, name: true, status: true } } },
    })
    if (!membership || membership.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "NOT_A_MEMBER", message: "No active membership in that institution" },
        { status: 403 },
      )
    }
    if (membership.institution.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "INSTITUTION_INACTIVE", message: `Institution is ${membership.institution.status}` },
        { status: 403 },
      )
    }

    await db.user.update({
      where: { id: user.id },
      data: { activeInstitutionId: membership.institution.id },
    })

    await logTenantAudit({
      institutionId: membership.institution.id,
      actorUserId: user.id,
      action: TENANT_AUDIT_ACTIONS.MEMBERSHIP_STATUS_CHANGED,
      entityType: "User",
      entityId: user.id,
      newValue: { activeInstitutionId: membership.institution.id },
      ...requestMeta(req),
    })

    return NextResponse.json({
      ok: true,
      activeInstitution: {
        id: membership.institution.id,
        name: membership.institution.name,
        role: membership.roleKey,
      },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
