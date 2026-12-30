import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import { resolveTenantForHostname, hostnameFromHeaders } from "@/lib/tenant/host"

/**
 * POST /api/tenant/post-login — login page completion hook.
 *
 * The institution is resolved SERVER-SIDE from the request hostname — the
 * client cannot claim a tenant. Then:
 *
 *   - user IS an ACTIVE member of the resolved institution → their active
 *     institution context is switched to it (white-label portals put the
 *     member in the right tenant automatically);
 *   - user is NOT a member → 403 with the resolved institution name so the
 *     login page can offer the secure institution-selection flow (their own
 *     institutions / the platform) instead of tenant access.
 *
 * Platform hosts resolve to { status: "platform" } — nothing to do.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser()

    const hostname = hostnameFromHeaders(req.headers)
    const resolution = await resolveTenantForHostname(hostname)
    if (resolution.status !== "tenant") {
      return NextResponse.json({ status: resolution.status })
    }
    const institutionId = resolution.brand.institutionId

    const membership = await db.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: user.id, institutionId } },
      include: { institution: { select: { status: true, name: true } } },
    })
    if (!membership || membership.status !== "ACTIVE" || membership.institution.status !== "ACTIVE") {
      return NextResponse.json(
        {
          status: "not_member",
          institution: { name: resolution.brand.institutionName },
        },
        { status: 403 },
      )
    }

    await db.user.update({
      where: { id: user.id },
      data: { activeInstitutionId: institutionId },
    })
    await logTenantAudit({
      institutionId,
      actorUserId: user.id,
      action: TENANT_AUDIT_ACTIONS.TENANT_CONTEXT_AUTO_SWITCHED,
      entityType: "User",
      entityId: user.id,
      newValue: { activeInstitutionId: institutionId, via: "domain-login" },
      ...requestMeta(req),
    })

    return NextResponse.json({
      status: "member",
      switched: true,
      institution: { id: institutionId, name: resolution.brand.institutionName },
    })
  } catch (e) {
    if (e instanceof Error && e.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 })
    }
    console.error("POST /api/tenant/post-login error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
