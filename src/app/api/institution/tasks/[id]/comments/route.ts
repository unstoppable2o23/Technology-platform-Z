// ============================================================================
// PHASE 6 — Task comments
// POST /api/institution/tasks/[id]/comments
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireTasksAccess } from "@/lib/crm/access"
import { requestMeta } from "@/lib/tenant/audit"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({ content: z.string().min(1).max(2000) })

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireTasksAccess()
    const { id } = await params
    const meta = requestMeta(req)
    assertRateLimit(`task-comment:${access.user.id}`, 40, 60_000)

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const task = await tx.institutionTask.findUnique({ where: { id } })
      if (!task) throw new Error("NOT_FOUND")
      if (task.institutionId !== access.institution.id) {
        return NextResponse.json({ error: "CROSS_TENANT_ACCESS" }, { status: 403 })
      }

      const canManage = await hasTenantPermission(access.user.id, access.institution.id, "tasks_manage")
      const isAssignee = task.assignedToUserId === access.user.id
      const isCreator = task.createdByUserId === access.user.id
      if (!canManage && !isAssignee && !isCreator) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const body = schema.parse(await req.json())
      const comment = await tx.taskComment.create({
        data: {
          institutionId: access.institution.id,
          taskId: task.id,
          authorUserId: access.user.id,
          content: body.content,
        },
        include: { author: { select: { id: true, name: true } } },
      })
      return NextResponse.json({ comment }, { status: 201 })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
