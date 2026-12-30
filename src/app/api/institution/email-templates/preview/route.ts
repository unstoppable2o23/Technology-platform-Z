import { z } from "zod"
import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { getEffectiveEmailTemplates, renderEmailTemplate, isEmailTemplateKey, EMAIL_PLACEHOLDER_DOCS } from "@/lib/tenant/email-templates"
import { getInstitutionBrand } from "@/lib/tenant/host"

const previewSchema = z
  .object({
    templateKey: z.string(),
    values: z
      .object({
        studentName: z.string().max(120).optional(),
        counsellorName: z.string().max(120).optional(),
        assessmentName: z.string().max(160).optional(),
        appointmentDate: z.string().max(80).optional(),
        deadline: z.string().max(80).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

/**
 * POST /api/institution/email-templates/preview — render a template with
 * sample values for LIVE PREVIEW. Output is fully escaped (no HTML input is
 * ever accepted). Read-only: nothing is sent, nothing is stored.
 */
export async function POST(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const parsed = previewSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
        { status: 400 },
      )
    }
    const { templateKey, values } = parsed.data
    if (!isEmailTemplateKey(templateKey)) {
      return NextResponse.json({ error: "Unknown templateKey" }, { status: 400 })
    }
    const templates = await getEffectiveEmailTemplates(access.institution.id)
    const template = templates.find((t) => t.key === templateKey)
    if (!template) return NextResponse.json({ error: "Unknown templateKey" }, { status: 400 })
    const brand = await getInstitutionBrand(access.institution.id)
    const rendered = renderEmailTemplate(template, brand, values ?? {})
    return NextResponse.json({
      ...rendered,
      placeholders: EMAIL_PLACEHOLDER_DOCS,
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
