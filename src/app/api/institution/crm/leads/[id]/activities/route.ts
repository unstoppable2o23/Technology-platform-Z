// ============================================================================
// PHASE 6 — CRM lead activity endpoint (communication history / notes)
// POST /api/institution/crm/leads/[id]/activities
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes run on the
// withUserTransaction client (tenant GUC set); guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess, crmLeadScope } from "@/lib/crm/access"
import { addLeadActivity } from "@/lib/crm/leads"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { withUserTransaction } from "@/lib/tenant/client"
import { CRM_LEAD_ACTIVITY_TYPES } from "@/lib/crm/constants"
import { assertRateLimit } from "@/lib/rate-limit"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({
  type: z.enum(CRM_LEAD_ACTIVITY_TYPES),
  content: z.string().min(1).max(4000),
  occurredAt: z.string().datetime().optional(),
  markContacted: z.boolean().optional(),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmLeadsAccess()
    const { id } = await params
    const meta = requestMeta(req)
    assertRateLimit(`crm-activity:${access.user.id}`, 60, 60_000)

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const lead = await tx.cRMLead.findUnique({ where: { id }, select: { id: true, institutionId: true, assignedToUserId: true } })
      if (!lead) throw new Error("NOT_FOUND")
      assertRecordTenant(lead.institutionId, access.institution.id, "CRMLead")

      const scope = await crmLeadScope(access.user.id, access.institution.id)
      if (scope === "ASSIGNED" && lead.assignedToUserId !== access.user.id) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const body = schema.parse(await req.json())
      const activity = await addLeadActivity(
        access.institution.id,
        lead.id,
        {
          type: body.type,
          content: body.content,
          occurredAt: body.occurredAt ? new Date(body.occurredAt) : null,
          markContacted: body.markContacted,
        },
        access.user.id,
        meta,
        tx,
      )

      return NextResponse.json({ activity }, { status: 201 })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmLeadsAccess()
    const { id } = await params

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const lead = await tx.cRMLead.findUnique({ where: { id }, select: { institutionId: true, assignedToUserId: true } })
      if (!lead) throw new Error("NOT_FOUND")
      assertRecordTenant(lead.institutionId, access.institution.id, "CRMLead")

      const scope = await crmLeadScope(access.user.id, access.institution.id)
      if (scope === "ASSIGNED" && lead.assignedToUserId !== access.user.id) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const activities = await tx.leadActivity.findMany({
        where: { leadId: id, institutionId: access.institution.id },
        orderBy: { occurredAt: "desc" },
        take: 100,
        include: { actor: { select: { id: true, name: true } } },
      })
      return NextResponse.json({ activities })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
