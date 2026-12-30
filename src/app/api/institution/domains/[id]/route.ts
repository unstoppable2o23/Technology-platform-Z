import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import {
  removeDomain,
  setDomainActive,
  setDomainPrimary,
  verifyDomain,
} from "@/lib/tenant/branding-service"

type Ctx = { params: Promise<{ id: string }> }

/**
 * PATCH /api/institution/domains/[id] — domain lifecycle actions.
 * Body: { action: "verify" | "activate" | "deactivate" | "set-primary" }
 *
 *   verify     — runs a REAL DNS TXT lookup for _educompass-verify.<domain>
 *                and matches it against the stored token.
 *   activate   — only allowed for VERIFIED domains.
 *   deactivate — stop resolving the domain (reversible).
 *   set-primary— only verified + active domains.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const { id } = await ctx.params
    const body = await req.json().catch(() => null)
    const action = body?.action
    switch (action) {
      case "verify":
        return await verifyDomain(access.institution.id, access.user, req, id)
      case "activate":
        return await setDomainActive(access.institution.id, access.user, req, id, true)
      case "deactivate":
        return await setDomainActive(access.institution.id, access.user, req, id, false)
      case "set-primary":
        return await setDomainPrimary(access.institution.id, access.user, req, id)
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

/** DELETE /api/institution/domains/[id] — remove a domain. */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const { id } = await ctx.params
    return await removeDomain(access.institution.id, access.user, req, id)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
