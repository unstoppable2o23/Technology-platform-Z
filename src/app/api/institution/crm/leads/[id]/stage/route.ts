// ============================================================================
// PHASE 6 — CRM lead stage transition endpoint
// POST /api/institution/crm/leads/[id]/stage
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess, crmLeadScope } from "@/lib/crm/access"
import { changeLeadStage } from "@/lib/crm/leads"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { CRM_LEAD_STAGES, type CrmLeadStage } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({
  stage: z.enum(CRM_LEAD_STAGES),
  lostReason: z.string().max(300).optional().nullable(),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmLeadsAccess()
    const { id } = await params
    const meta = requestMeta(req)

    const lead = await db.cRMLead.findUnique({ where: { id }, select: { id: true, institutionId: true, assignedToUserId: true } })
    if (!lead) throw new Error("NOT_FOUND")
    assertRecordTenant(lead.institutionId, access.institution.id, "CRMLead")

    const scope = await crmLeadScope(access.user.id, access.institution.id)
    if (scope === "ASSIGNED" && lead.assignedToUserId !== access.user.id) {
      return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
    }

    const body = schema.parse(await req.json())
    const updated = await changeLeadStage(
      access.institution.id,
      lead.id,
      body.stage as CrmLeadStage,
      access.user.id,
      meta,
      { lostReason: body.lostReason ?? null },
    )
    return NextResponse.json({ lead: updated })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
