import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { saveEmailTemplates } from "@/lib/tenant/branding-service"
import { getEffectiveEmailTemplates } from "@/lib/tenant/email-templates"
import { EMAIL_PLACEHOLDER_DOCS } from "@/lib/tenant/email-templates"

/** GET /api/institution/email-templates — effective templates + placeholder docs. */
export async function GET() {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const templates = await getEffectiveEmailTemplates(access.institution.id)
    return NextResponse.json({
      templates: templates.map((t) => ({
        key: t.key,
        label: t.label,
        description: t.description,
        availablePlaceholders: t.availablePlaceholders,
        defaultSubject: t.defaultSubject,
        defaultBody: t.defaultBody,
        override: t.override ?? null,
      })),
      placeholders: EMAIL_PLACEHOLDER_DOCS,
      // Honest capability statement: configuration + preview only. No email
      // provider is integrated — nothing is sent from this system.
      delivery: { configured: false, note: "Templates are configured and previewed here. No email delivery integration exists yet — nothing is sent." },
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/** PUT /api/institution/email-templates — save validated overrides. */
export async function PUT(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const body = await req.json().catch(() => null)
    return await saveEmailTemplates(access.institution.id, access.user, req, body)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
