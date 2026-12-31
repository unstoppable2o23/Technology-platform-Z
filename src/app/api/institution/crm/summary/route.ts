// ============================================================================
// PHASE 6 — CRM summary (funnel, sources, conversion, follow-ups)
// GET /api/institution/crm/summary — REAL database aggregates only
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess } from "@/lib/crm/access"
import { CRM_LEAD_STAGES, CRM_LEAD_SOURCES, CRM_CONVERSION_STAGES } from "@/lib/crm/constants"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const access = await requireCrmLeadsAccess()
    const institutionId = access.institution.id

    const [byStage, bySource, totalLeads, activeLeads, followUpsDue, converted, duplicates, unassigned] =
      await Promise.all([
        db.cRMLead.groupBy({ by: ["stage"], where: { institutionId }, _count: { _all: true } }),
        db.cRMLead.groupBy({ by: ["source"], where: { institutionId }, _count: { _all: true } }),
        db.cRMLead.count({ where: { institutionId } }),
        db.cRMLead.count({ where: { institutionId, stage: { notIn: ["ENROLLED", "LOST"] } } }),
        db.cRMLead.count({
          where: {
            institutionId,
            followUpAt: { not: null, lte: new Date() },
            stage: { notIn: ["ENROLLED", "LOST"] },
          },
        }),
        db.cRMLead.count({ where: { institutionId, stage: { in: [...CRM_CONVERSION_STAGES] } } }),
        db.cRMLead.count({ where: { institutionId, duplicateOfId: { not: null } } }),
        db.cRMLead.count({
          where: { institutionId, assignedToUserId: null, stage: { notIn: ["ENROLLED", "LOST"] } },
        }),
      ])

    const stageCounts = Object.fromEntries(
      CRM_LEAD_STAGES.map((s) => [s, byStage.find((r) => r.stage === s)?._count._all ?? 0]),
    )
    const sourceCounts = Object.fromEntries(
      CRM_LEAD_SOURCES.map((s) => [s, bySource.find((r) => r.source === s)?._count._all ?? 0]),
    )

    return NextResponse.json({
      totals: {
        all: totalLeads,
        activePipeline: activeLeads,
        converted,
        duplicatesFlagged: duplicates,
        unassigned,
        followUpsDueNow: followUpsDue,
        // honest definition: converted / ALL enquiries captured so far
        conversionRate: totalLeads === 0 ? null : Math.round((converted / totalLeads) * 1000) / 10,
      },
      stageCounts,
      sourceCounts,
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
