// ============================================================================
// PHASE 6 — CRM lead detail endpoint
// GET    /api/institution/crm/leads/[id] — detail + activity trail + linked tasks
// PATCH  /api/institution/crm/leads/[id] — edit (assigned-only scope respected)
// DELETE /api/institution/crm/leads/[id] — delete (crm_manage_all only)
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess, crmLeadScope } from "@/lib/crm/access"
import { updateLead } from "@/lib/crm/leads"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { z } from "zod"

export const dynamic = "force-dynamic"

async function loadLead(id: string, institutionId: string) {
  const lead = await db.cRMLead.findUnique({
    where: { id },
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
      student: { select: { id: true, name: true, email: true } },
      duplicateOf: { select: { id: true, fullName: true, email: true, phone: true, stage: true } },
      convertedProfile: { select: { id: true, userId: true } },
    },
  })
  if (!lead) throw new Error("NOT_FOUND")
  // anti-IDOR: a lead from another institution is invisible
  assertRecordTenant(lead.institutionId, institutionId, "CRMLead")
  return lead
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmLeadsAccess()
    const { id } = await params
    const lead = await loadLead(id, access.institution.id)

    const scope = await crmLeadScope(access.user.id, access.institution.id)
    if (scope === "ASSIGNED" && lead.assignedToUserId !== access.user.id) {
      return NextResponse.json({ error: "CROSS_TENANT_ACCESS" }, { status: 403 })
    }

    const [activities, tasks] = await Promise.all([
      db.leadActivity.findMany({
        where: { leadId: lead.id, institutionId: access.institution.id },
        orderBy: { occurredAt: "desc" },
        take: 100,
        include: { actor: { select: { id: true, name: true } } },
      }),
      db.institutionTask.findMany({
        where: { relatedLeadId: lead.id, institutionId: access.institution.id },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, title: true, status: true, priority: true, dueAt: true },
      }),
    ])

    return NextResponse.json({ lead, activities, tasks, scope })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const patchSchema = z.object({
  fullName: z.string().min(1).max(120).optional(),
  email: z.string().max(200).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  source: z.string().optional(),
  details: z.record(z.string(), z.unknown()).optional().nullable(),
  followUpAt: z.string().datetime().optional().nullable(),
  followUpNote: z.string().max(500).optional().nullable(),
  lostReason: z.string().max(300).optional().nullable(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmLeadsAccess()
    const { id } = await params
    const meta = requestMeta(req)
    const lead = await loadLead(id, access.institution.id)

    const scope = await crmLeadScope(access.user.id, access.institution.id)
    if (scope === "ASSIGNED" && lead.assignedToUserId !== access.user.id) {
      return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
    }

    const body = patchSchema.parse(await req.json())
    const updated = await updateLead(
      access.institution.id,
      lead.id,
      {
        ...body,
        followUpAt: body.followUpAt === undefined ? undefined : body.followUpAt ? new Date(body.followUpAt) : null,
        details: (body.details ?? undefined) as Record<string, unknown> | undefined,
      },
      access.user.id,
      meta,
    )
    return NextResponse.json({ lead: updated })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmLeadsAccess("manage_all")
    const { id } = await params
    const meta = requestMeta(req)
    const lead = await loadLead(id, access.institution.id)

    await db.cRMLead.delete({ where: { id: lead.id } })

    const { logTenantAudit } = await import("@/lib/tenant/audit")
    await logTenantAudit({
      institutionId: access.institution.id,
      actorUserId: access.user.id,
      action: "CRM_LEAD_DELETED",
      entityType: "CRMLead",
      entityId: lead.id,
      oldValue: { fullName: lead.fullName, email: lead.email, phone: lead.phone, stage: lead.stage },
      ...meta,
    })

    return NextResponse.json({ deleted: true })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
