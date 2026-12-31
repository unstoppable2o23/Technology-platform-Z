// ============================================================================
// PHASE 6 — CRM lead assignment (single + bulk)
// POST /api/institution/crm/leads/[id]/assign     (crm_manage_all)
// POST /api/institution/crm/leads/bulk-assign     (crm_manage_all)
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes run on the
// withUserTransaction client (tenant GUC set); guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess } from "@/lib/crm/access"
import { assignLead, bulkAssignLeads } from "@/lib/crm/leads"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"
import { z } from "zod"

export const dynamic = "force-dynamic"

const assignSchema = z.object({
  assignedToUserId: z.string().min(1).nullable(),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmLeadsAccess("manage_all")
    const { id } = await params
    const meta = requestMeta(req)
    assertRateLimit(`crm-assign:${access.user.id}`, 60, 60_000)

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const lead = await tx.cRMLead.findUnique({ where: { id }, select: { id: true, institutionId: true } })
      if (!lead) throw new Error("NOT_FOUND")
      assertRecordTenant(lead.institutionId, access.institution.id, "CRMLead")

      const body = assignSchema.parse(await req.json())
      const updated = await assignLead(
        access.institution.id,
        lead.id,
        body.assignedToUserId,
        access.user.id,
        meta,
        tx,
      )
      return NextResponse.json({ lead: updated })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
