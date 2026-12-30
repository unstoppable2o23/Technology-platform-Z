import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { removeLogo, setLogo } from "@/lib/tenant/branding-service"

/**
 * POST /api/institution/branding/logo — upload a logo/favicon.
 * multipart/form-data: slot (main|dark|login|favicon) + file.
 * Server-side validation of type (magic bytes), size per slot, and SVG
 * script-screening happens in validateLogoUpload.
 */
export async function POST(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    return await setLogo(access.institution.id, access.user, req)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** DELETE /api/institution/branding/logo?slot=main — clear one slot. */
export async function DELETE(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    return await removeLogo(access.institution.id, access.user, req)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
