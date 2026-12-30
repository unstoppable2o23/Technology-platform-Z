import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getSessionUser } from "@/lib/session"
import { resolveTenantForHostname, hostnameFromHeaders } from "@/lib/tenant/host"

/**
 * GET /api/tenant/resolve — PUBLIC, host-based tenant resolution.
 *
 * Resolves the institution for the REQUEST HOSTNAME (server-side, never a
 * client-supplied id) and returns only PUBLIC information: exactly what any
 * anonymous visitor sees when opening the institution's domain (name,
 * branding, welcome message). When the caller is authenticated it also
 * returns their membership state for the resolved institution, so the login
 * flow can decide between auto-switch and the institution-selection flow.
 */
export async function GET(req: Request) {
  try {
    const hostname = hostnameFromHeaders(req.headers)
    const resolution = await resolveTenantForHostname(hostname)

    if (resolution.status === "tenant_unavailable") {
      return NextResponse.json({ status: "tenant_unavailable" })
    }
    if (resolution.status === "platform") {
      return NextResponse.json({ status: "platform" })
    }

    const brand = resolution.brand
    let membership: { active: boolean; role: string | null } = { active: false, role: null }
    const user = await getSessionUser()
    if (user) {
      const m = await db.tenantMembership.findUnique({
        where: { userId_institutionId: { userId: user.id, institutionId: brand.institutionId } },
        select: { status: true, roleKey: true },
      })
      membership = {
        active: m?.status === "ACTIVE",
        role: m?.status === "ACTIVE" ? m.roleKey : null,
      }
    }

    // Public brand projection (what the login page shows every visitor).
    return NextResponse.json({
      status: "tenant",
      institution: {
        id: brand.institutionId,
        code: brand.code,
        name: brand.institutionName,
        displayName: brand.displayName,
        shortName: brand.shortName,
        tagline: brand.tagline,
        welcomeMessage: brand.welcomeMessage,
        footerText: brand.footerText,
        contactEmail: brand.contactEmail,
        contactPhone: brand.contactPhone,
        websiteUrl: brand.websiteUrl,
        theme: brand.theme,
        logos: brand.logos,
      },
      membership,
    })
  } catch (e) {
    console.error("GET /api/tenant/resolve error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
