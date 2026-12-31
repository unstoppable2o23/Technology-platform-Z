// ============================================================================
// PHASE 6 — Education CRM: leads collection endpoint
// GET  /api/institution/crm/leads  — list with search/filters/pagination
// POST /api/institution/crm/leads  — create (duplicate detection, rate limited)
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse, paginationParams, parseDate } from "@/lib/crm/api"
import { requireCrmLeadsAccess, crmLeadScope } from "@/lib/crm/access"
import { createLead } from "@/lib/crm/leads"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRateLimit } from "@/lib/rate-limit"
import { withUserTransaction } from "@/lib/tenant/client"
import { CRM_LEAD_STAGES, CRM_LEAD_SOURCES } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

// GET — list leads. Counsellors (crm_manage_assigned) automatically see only
// their assigned leads; admins/coordinators see the institution's leads.
export async function GET(req: Request) {
  try {
    const access = await requireCrmLeadsAccess()
    const url = new URL(req.url)
    const { skip, take, page, pageSize } = paginationParams(url)

    const scope = await crmLeadScope(access.user.id, access.institution.id)
    if (scope === "NONE") {
      return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
    }

    const q = url.searchParams.get("q")?.trim()
    const stage = url.searchParams.get("stage")
    const source = url.searchParams.get("source")
    const assignedTo = url.searchParams.get("assignedTo")
    const dueFrom = parseDate(url.searchParams.get("dueFrom"))
    const dueTo = parseDate(url.searchParams.get("dueTo"))
    const duplicatesOnly = url.searchParams.get("duplicatesOnly") === "true"

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (scope === "ASSIGNED") where.assignedToUserId = access.user.id
    if (stage && (CRM_LEAD_STAGES as readonly string[]).includes(stage)) where.stage = stage
    if (source && (CRM_LEAD_SOURCES as readonly string[]).includes(source)) where.source = source
    if (assignedTo === "me") where.assignedToUserId = access.user.id
    else if (assignedTo) where.assignedToUserId = assignedTo
    if (dueFrom || dueTo) {
      where.followUpAt = {
        ...(dueFrom ? { gte: dueFrom } : {}),
        ...(dueTo ? { lte: dueTo } : {}),
      }
    }
    if (duplicatesOnly) where.duplicateOfId = { not: null }
    if (q) {
      where.OR = [
        { fullName: { contains: q } },
        { email: { contains: q.toLowerCase() } },
        { phone: { contains: q.replace(/\D+/g, "") } },
      ]
    }

    // PHASE 9 (WP-3b): tenant-owned CRMLead reads run on the transaction client
    // with the tenant GUC set (RLS-safe); guards stay outside.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const [total, leads] = await Promise.all([
        tx.cRMLead.count({ where }),
        tx.cRMLead.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          include: {
            assignedTo: { select: { id: true, name: true, email: true } },
            student: { select: { id: true, name: true } },
          },
        }),
      ])

      return NextResponse.json({
        leads,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
        scope,
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const createSchema = z.object({
  fullName: z.string().min(1).max(120),
  email: z.string().max(200).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  source: z.enum(CRM_LEAD_SOURCES).default("MANUAL_ENTRY"),
  details: z.record(z.string(), z.unknown()).optional().nullable(),
  assignedToUserId: z.string().optional().nullable(),
  studentUserId: z.string().optional().nullable(),
  followUpAt: z.string().datetime().optional().nullable(),
  followUpNote: z.string().max(500).optional().nullable(),
})

export async function POST(req: Request) {
  try {
    const access = await requireCrmLeadsAccess()
    const meta = requestMeta(req)
    assertRateLimit(`crm-lead-create:${access.user.id}`, 30, 60_000)

    const body = createSchema.parse(await req.json())

    // assignment is an admin action; assigned-only users cannot self-assign others
    let assignedToUserId = body.assignedToUserId ?? null
    if (assignedToUserId) {
      const scope = await crmLeadScope(access.user.id, access.institution.id)
      if (scope !== "ALL") assignedToUserId = null
    }

    // PHASE 9 (WP-3b): lead creation (lead + activities + audit + automations)
    // runs inside the tenant transaction so RLS sees the GUC.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const result = await createLead(
        access.institution.id,
        {
          fullName: body.fullName,
          email: body.email ?? null,
          phone: body.phone ?? null,
          source: body.source,
          details: (body.details ?? null) as Record<string, unknown> | null,
          assignedToUserId,
          studentUserId: body.studentUserId ?? null,
          followUpAt: body.followUpAt ? new Date(body.followUpAt) : null,
          followUpNote: body.followUpNote ?? null,
          actorUserId: access.user.id,
        },
        meta,
        tx,
      )

      return NextResponse.json(
        {
          lead: result.lead,
          duplicates: result.duplicates.map((d) => ({
            leadId: d.lead.id,
            fullName: d.lead.fullName,
            email: d.lead.email,
            phone: d.lead.phone,
            stage: d.lead.stage,
            matchedOn: d.matchedOn,
          })),
        },
        { status: 201 },
      )
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
