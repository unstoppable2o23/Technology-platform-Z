import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getInstitutionBrand } from "@/lib/tenant/host"
import { getPublicSiteConfig, toPublicSitePayload } from "@/lib/tenant/public-site"

type Ctx = { params: Promise<{ code: string }> }

/**
 * GET /api/institutions/[code]/public-site — PUBLIC projection of an
 * institution's public website configuration + branding (safe fields only).
 * Powers the branded public institutional page (/p/[code]).
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { code } = await ctx.params
    const institution = await db.institution.findUnique({
      where: { code },
      select: { id: true, status: true, name: true, type: true },
    })
    if (!institution) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 })

    const config = await getPublicSiteConfig(institution.id)
    if (!config.enabled || institution.status !== "ACTIVE") {
      return NextResponse.json({ enabled: false }, { status: 200 })
    }

    const brand = await getInstitutionBrand(institution.id)
    return NextResponse.json({
      enabled: true,
      institution: {
        code,
        name: institution.name,
        type: institution.type,
        displayName: brand.displayName,
        tagline: brand.tagline,
        logos: brand.logos,
        theme: brand.theme,
      },
      site: toPublicSitePayload(config),
    })
  } catch (e) {
    console.error("GET /api/institutions/[code]/public-site error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
