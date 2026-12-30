import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { getBrandingPayload, resetBranding, saveBranding } from "@/lib/tenant/branding-service"

/**
 * GET /api/institution/branding — the caller's ACTIVE institution branding
 * (theme + text + logos + platform defaults for the live editor).
 * Requires an ACTIVE membership with manage_institution_settings.
 */
export async function GET() {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    return NextResponse.json(await getBrandingPayload(access.institution.id))
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** PUT /api/institution/branding — validate + persist theme and/or text. */
export async function PUT(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "JSON body required" }, { status: 400 })
    }
    return await saveBranding(access.institution.id, access.user, req, body)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** POST /api/institution/branding/reset — restore EduCompass defaults. */
export async function POST(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    return await resetBranding(access.institution.id, access.user, req)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
