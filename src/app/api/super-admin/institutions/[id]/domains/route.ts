import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { addDomain, listDomains } from "@/lib/tenant/branding-service"

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET /api/super-admin/institutions/[id]/domains — view institution domains
 * through the central administrative interface.
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
    return await listDomains(institution.id)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * POST /api/super-admin/institutions/[id]/domains — add a domain on behalf of
 * an institution (same validation, uniqueness and audit guarantees).
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
    const body = await req.json().catch(() => null)
    return await addDomain(institution.id, admin, req, body?.domain)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
