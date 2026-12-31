// ============================================================================
// PHASE 6 — CRM CSV export (permitted records only)
// GET /api/institution/crm/leads/export?stage=&source=&assignedTo=
// Counsellors export only their own assigned leads (same scoping as list).
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess, crmLeadScope } from "@/lib/crm/access"
import { toCsv } from "@/lib/crm/csv"
import { withUserTransaction } from "@/lib/tenant/client"
import { CRM_LEAD_STAGE_LABELS, CRM_LEAD_SOURCE_LABELS, type CrmLeadStage, type CrmLeadSource } from "@/lib/crm/constants"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireCrmLeadsAccess()
    const url = new URL(req.url)

    const scope = await crmLeadScope(access.user.id, access.institution.id)
    if (scope === "NONE") {
      return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
    }

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (scope === "ASSIGNED") where.assignedToUserId = access.user.id
    const stage = url.searchParams.get("stage")
    const source = url.searchParams.get("source")
    if (stage) where.stage = stage
    if (source) where.source = source

    // PHASE 9 (WP-3b): the export read runs on the tenant transaction client.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const leads = await tx.cRMLead.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 5000,
        include: { assignedTo: { select: { name: true, email: true } } },
      })

      const csv = toCsv(
        ["full_name", "email", "phone", "source", "stage", "assigned_to", "duplicate_of", "last_contacted_at", "follow_up_at", "created_at"],
        leads.map((l) => [
          l.fullName,
          l.email ?? "",
          l.phone ?? "",
          CRM_LEAD_SOURCE_LABELS[l.source as CrmLeadSource] ?? l.source,
          CRM_LEAD_STAGE_LABELS[l.stage as CrmLeadStage] ?? l.stage,
          l.assignedTo?.name ?? "",
          l.duplicateOfId ?? "",
          l.lastContactedAt?.toISOString() ?? "",
          l.followUpAt?.toISOString() ?? "",
          l.createdAt.toISOString(),
        ]),
      )

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="leads-export-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
