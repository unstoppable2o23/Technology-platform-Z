import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { savePublicSite } from "@/lib/tenant/branding-service"
import { getPublicSiteConfig, toPublicSitePayload } from "@/lib/tenant/public-site"

/** GET /api/institution/website — this institution's public-site configuration. */
export async function GET() {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const config = await getPublicSiteConfig(access.institution.id)
    return NextResponse.json({ config: toPublicSitePayload(config) })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** PUT /api/institution/website — save the validated public-site config. */
export async function PUT(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const body = await req.json().catch(() => null)
    return await savePublicSite(access.institution.id, access.user, req, body)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
