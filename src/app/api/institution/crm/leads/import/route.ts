// ============================================================================
// PHASE 6 — CRM CSV import
// POST /api/institution/crm/leads/import  (crm_manage_all permission)
// multipart/form-data with a `file` field, or text/csv body.
// Validated server-side (headers, row cap, email/phone normalisation);
// duplicates against existing leads are imported but FLAGGED, never dropped.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess } from "@/lib/crm/access"
import { validateLeadImportCsv } from "@/lib/crm/csv"
import { importLeadRows } from "@/lib/crm/leads"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const access = await requireCrmLeadsAccess("manage_all")
    const meta = requestMeta(req)
    // import is expensive: 5 per user per minute
    assertRateLimit(`crm-import:${access.user.id}`, 5, 60_000)

    let csv: string
    const contentType = req.headers.get("content-type") ?? ""
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData()
      const file = form.get("file")
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "VALIDATION", message: "Attach a CSV file in the `file` field" }, { status: 400 })
      }
      if (file.size > 2_000_000) {
        return NextResponse.json({ error: "VALIDATION", message: "CSV too large (max 2 MB)" }, { status: 400 })
      }
      csv = await file.text()
    } else {
      csv = await req.text()
    }

    const parsed = validateLeadImportCsv(csv)
    const outcome = await importLeadRows(access.institution.id, parsed.rows, access.user.id, meta)

    return NextResponse.json({
      created: outcome.created,
      duplicatesFlagged: outcome.duplicatesFlagged,
      skipped: outcome.skipped,
      validationErrors: parsed.errors,
      importErrors: outcome.errors,
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
