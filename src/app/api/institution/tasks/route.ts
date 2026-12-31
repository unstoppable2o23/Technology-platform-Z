// ============================================================================
// PHASE 6 — Institutional tasks collection
// GET  /api/institution/tasks — own tasks by default; tasks_manage sees all
// POST /api/institution/tasks — create (assign to others needs tasks_manage)
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse, paginationParams, parseDate } from "@/lib/crm/api"
import { requireTasksAccess } from "@/lib/crm/access"
import { requestMeta, logTenantAudit } from "@/lib/tenant/audit"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"
import { TASK_PRIORITIES, TASK_STATUSES, TASK_RECURRENCES } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireTasksAccess()
    const url = new URL(req.url)
    const { skip, take, page, pageSize } = paginationParams(url)

    const canManage = await hasTenantPermission(access.user.id, access.institution.id, "tasks_manage")
    const mine = url.searchParams.get("mine") === "true"
    const status = url.searchParams.get("status")
    const priority = url.searchParams.get("priority")
    const assignedTo = url.searchParams.get("assignedTo")
    const overdue = url.searchParams.get("overdue") === "true"

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (!canManage || mine) where.assignedToUserId = access.user.id
    else if (assignedTo) where.assignedToUserId = assignedTo
    if (status && (TASK_STATUSES as readonly string[]).includes(status)) where.status = status
    if (priority && (TASK_PRIORITIES as readonly string[]).includes(priority)) where.priority = priority
    if (overdue) {
      where.status = "OPEN"
      where.dueAt = { lt: new Date() }
    }

    // PHASE 9 (WP-3b): InstitutionTask reads run on the tenant transaction client.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const [total, tasks] = await Promise.all([
        tx.institutionTask.count({ where }),
        tx.institutionTask.findMany({
          where,
          orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
          skip,
          take,
          include: {
            assignedTo: { select: { id: true, name: true } },
            relatedLead: { select: { id: true, fullName: true } },
          },
        }),
      ])

      return NextResponse.json({
        tasks,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
        canManage,
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const createSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(4000).optional().nullable(),
  priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
  assignedToUserId: z.string().optional().nullable(),
  dueAt: z.string().datetime().optional().nullable(),
  relatedLeadId: z.string().optional().nullable(),
  relatedStudentUserId: z.string().optional().nullable(),
  relatedApplicationId: z.string().optional().nullable(),
  recurrence: z.enum(TASK_RECURRENCES).default("NONE"),
})

export async function POST(req: Request) {
  try {
    const access = await requireTasksAccess()
    const meta = requestMeta(req)
    assertRateLimit(`tasks-create:${access.user.id}`, 30, 60_000)

    const body = createSchema.parse(await req.json())
    const canManage = await hasTenantPermission(access.user.id, access.institution.id, "tasks_manage")

    // assigning to someone else requires tasks_manage
    let assignedTo = body.assignedToUserId ?? null
    if (assignedTo && assignedTo !== access.user.id && !canManage) {
      return NextResponse.json({ error: "MISSING_PERMISSION", message: "Assigning tasks to others requires the tasks_manage permission" }, { status: 403 })
    }
    if (!assignedTo) assignedTo = access.user.id

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      // assignee must be an active member of THIS institution
      const membership = await tx.tenantMembership.findUnique({
        where: { userId_institutionId: { userId: assignedTo, institutionId: access.institution.id } },
        select: { status: true },
      })
      if (!membership || membership.status !== "ACTIVE") {
        return NextResponse.json({ error: "VALIDATION", message: "Assignee is not an active member of this institution" }, { status: 400 })
      }
      if (body.relatedLeadId) {
        const lead = await tx.cRMLead.findUnique({ where: { id: body.relatedLeadId }, select: { institutionId: true } })
        if (!lead || lead.institutionId !== access.institution.id) {
          return NextResponse.json({ error: "VALIDATION", message: "relatedLeadId does not belong to this institution" }, { status: 400 })
        }
      }

      const task = await tx.institutionTask.create({
        data: {
          institutionId: access.institution.id,
          title: body.title,
          description: body.description ?? null,
          priority: body.priority,
          status: "OPEN",
          assignedToUserId: assignedTo,
          createdByUserId: access.user.id,
          dueAt: body.dueAt ? new Date(body.dueAt) : null,
          relatedLeadId: body.relatedLeadId ?? null,
          relatedStudentUserId: body.relatedStudentUserId ?? null,
          relatedApplicationId: body.relatedApplicationId ?? null,
          recurrence: body.recurrence,
        },
      })

      await logTenantAudit({
        institutionId: access.institution.id,
        actorUserId: access.user.id,
        action: "TASK_CREATED",
        entityType: "InstitutionTask",
        entityId: task.id,
        newValue: { title: task.title, priority: task.priority, assignedTo, dueAt: task.dueAt?.toISOString() ?? null },
        ...meta,
      }, tx)

      return NextResponse.json({ task }, { status: 201 })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
