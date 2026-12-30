import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import {
  removeDomain,
  setDomainActive,
  setDomainPrimary,
  verifyDomain,
} from "@/lib/tenant/branding-service"

type Ctx = { params: Promise<{ id: string; domainId: string }> }

/**
 * PATCH /api/super-admin/institutions/[id]/domains/[domainId]
 * Body: { action: "verify" | "activate" | "deactivate" | "set-primary" }
 * Same lifecycle rules as the institution-admin endpoint.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id, domainId } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
    const body = await req.json().catch(() => null)
    switch (body?.action) {
      case "verify":
        return await verifyDomain(institution.id, admin, req, domainId)
      case "activate":
        return await setDomainActive(institution.id, admin, req, domainId, true)
      case "deactivate":
        return await setDomainActive(institution.id, admin, req, domainId, false)
      case "set-primary":
        return await setDomainPrimary(institution.id, admin, req, domainId)
      default:
        return NextResponse.json(
          { error: "action must be one of: verify, activate, deactivate, set-primary" },
          { status: 400 },
        )
    }
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** DELETE /api/super-admin/institutions/[id]/domains/[domainId] — remove. */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id, domainId } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
    return await removeDomain(institution.id, admin, req, domainId)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
