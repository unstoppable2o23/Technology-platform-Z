import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { getBrandingPayload, resetBranding, saveBranding } from "@/lib/tenant/branding-service"

type Ctx = { params: Promise<{ id: string }> }

async function institutionOr404(id: string) {
  const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
  if (!institution) {
    return {
      error: NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 }),
      institution: null,
    }
  }
  return { error: null, institution }
}

/**
 * GET /api/super-admin/institutions/[id]/branding — view an institution's
 * branding through the central administrative interface.
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const { error, institution } = await institutionOr404(id)
    if (error || !institution) return error!
    return NextResponse.json(await getBrandingPayload(institution.id))
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** PUT /api/super-admin/institutions/[id]/branding — manage branding centrally. */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const { error, institution } = await institutionOr404(id)
    if (error || !institution) return error!
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "JSON body required" }, { status: 400 })
    }
    return await saveBranding(institution.id, admin, req, body)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** POST /api/super-admin/institutions/[id]/branding/reset — reset to defaults. */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const { error, institution } = await institutionOr404(id)
    if (error || !institution) return error!
    return await resetBranding(institution.id, admin, req)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
