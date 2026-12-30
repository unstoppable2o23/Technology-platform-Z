import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { addDomain, listDomains } from "@/lib/tenant/branding-service"

/**
 * GET /api/institution/domains — the caller's ACTIVE institution domains
 * (status, verification tokens, DNS instructions).
 */
export async function GET() {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    return await listDomains(access.institution.id)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * POST /api/institution/domains — add a hostname.
 * Body: { domain: string }
 *   - "<label>.<root>" subdomains: platform-managed, reserved-word screened,
 *     auto-verified + auto-activated.
 *   - custom hostnames: created PENDING with a DNS TXT verification token.
 * Global uniqueness (anti-takeover) is enforced by the unique index.
 */
export async function POST(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const body = await req.json().catch(() => null)
    return await addDomain(access.institution.id, access.user, req, body?.domain)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
