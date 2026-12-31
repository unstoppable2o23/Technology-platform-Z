// ============================================================================
// PHASE 6 — Task detail + lifecycle
// GET   /api/institution/tasks/[id] — detail + comments
// PATCH /api/institution/tasks/[id] — status/priority/reassign/due changes
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes (InstitutionTask,
// TaskComment, TenantMembership) run on the withUserTransaction client so the
// tenant GUC is set; guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireTasksAccess } from "@/lib/crm/access"
import { requestMeta, logTenantAudit } from "@/lib/tenant/audit"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_TRANSITIONS, type TaskStatus } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

async function loadTask(tx: Prisma.TransactionClient, id: string, institutionId: string) {
  const task = await tx.institutionTask.findUnique({
    where: { id },
    include: {
      assignedTo: { select: { id: true, name: true } },
      relatedLead: { select: { id: true, fullName: true } },
    },
  })
  if (!task) throw new Error("NOT_FOUND")
  if (task.institutionId !== institutionId) {
    throw new Error("CROSS_TENANT_ACCESS")
  }
  return task
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireTasksAccess()
    const { id } = await params

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const task = await loadTask(tx, id, access.institution.id)

      const canManage = await hasTenantPermission(access.user.id, access.institution.id, "tasks_manage")
      const isAssignee = task.assignedToUserId === access.user.id
      const isCreator = task.createdByUserId === access.user.id
      if (!canManage && !isAssignee && !isCreator) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const comments = await tx.taskComment.findMany({
        where: { taskId: task.id, institutionId: access.institution.id },
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, name: true } } },
      })
      return NextResponse.json({ task, comments, allowedTransitions: TASK_STATUS_TRANSITIONS[task.status as TaskStatus] })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const schema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignedToUserId: z.string().optional().nullable(),
  dueAt: z.string().datetime().optional().nullable(),
  title: z.string().min(1).max(160).optional(),
  description: z.string().max(4000).optional().nullable(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireTasksAccess()
    const { id } = await params
    const meta = requestMeta(req)

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const task = await loadTask(tx, id, access.institution.id)

      const canManage = await hasTenantPermission(access.user.id, access.institution.id, "tasks_manage")
      const isAssignee = task.assignedToUserId === access.user.id
      const isCreator = task.createdByUserId === access.user.id
      if (!canManage && !isAssignee && !isCreator) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const body = schema.parse(await req.json())
      const data: Record<string, unknown> = {}
      const changes: Record<string, { from: unknown; to: unknown }> = {}

      if (body.status && body.status !== task.status) {
        const allowed = TASK_STATUS_TRANSITIONS[task.status as TaskStatus] ?? []
        if (!allowed.includes(body.status)) {
          return NextResponse.json({ error: "VALIDATION", message: `Cannot move task from ${task.status} to ${body.status}` }, { status: 400 })
        }
        data.status = body.status
        changes.status = { from: task.status, to: body.status }
        if (body.status === "COMPLETED") data.completedAt = new Date()
      }
      if (body.priority && body.priority !== task.priority) {
        if (!canManage && !isAssignee && !isCreator) {
          return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
        }
        data.priority = body.priority
        changes.priority = { from: task.priority, to: body.priority }
      }
      if (body.assignedToUserId !== undefined && body.assignedToUserId !== task.assignedToUserId) {
        if (!canManage) {
          return NextResponse.json({ error: "MISSING_PERMISSION", message: "Reassigning tasks requires the tasks_manage permission" }, { status: 403 })
        }
        if (body.assignedToUserId) {
          const m = await tx.tenantMembership.findUnique({
            where: { userId_institutionId: { userId: body.assignedToUserId, institutionId: access.institution.id } },
            select: { status: true },
          })
          if (!m || m.status !== "ACTIVE") {
            return NextResponse.json({ error: "VALIDATION", message: "Assignee is not an active member" }, { status: 400 })
          }
        }
        data.assignedToUserId = body.assignedToUserId
        changes.assignedToUserId = { from: task.assignedToUserId, to: body.assignedToUserId }
      }
      if (body.dueAt !== undefined) {
        data.dueAt = body.dueAt ? new Date(body.dueAt) : null
        changes.dueAt = { from: task.dueAt?.toISOString() ?? null, to: data.dueAt ?? null }
      }
      if (body.title) data.title = body.title
      if (body.description !== undefined) data.description = body.description

      if (Object.keys(data).length === 0) {
        return NextResponse.json({ task })
      }

      const updated = await tx.institutionTask.update({ where: { id: task.id }, data })

      // recurring task completed → spawn the next occurrence (audited)
      if (data.status === "COMPLETED" && task.recurrence !== "NONE" && task.dueAt) {
        const next = new Date(task.dueAt)
        if (task.recurrence === "DAILY") next.setDate(next.getDate() + 1)
        if (task.recurrence === "WEEKLY") next.setDate(next.getDate() + 7)
        if (task.recurrence === "MONTHLY") next.setMonth(next.getMonth() + 1)
        await tx.institutionTask.create({
          data: {
            institutionId: task.institutionId,
            title: task.title,
            description: task.description,
            priority: task.priority,
            status: "OPEN",
            assignedToUserId: task.assignedToUserId,
            createdByUserId: task.createdByUserId,
            dueAt: next,
            relatedLeadId: task.relatedLeadId,
            relatedStudentUserId: task.relatedStudentUserId,
            relatedApplicationId: task.relatedApplicationId,
            recurrence: task.recurrence,
          },
        })
      }

      await logTenantAudit({
        institutionId: access.institution.id,
        actorUserId: access.user.id,
        action: "TASK_UPDATED",
        entityType: "InstitutionTask",
        entityId: task.id,
        oldValue: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.from])),
        newValue: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.to])),
        ...meta,
      }, tx)

      return NextResponse.json({ task: updated })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
