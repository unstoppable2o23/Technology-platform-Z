// ============================================================================
// PHASE 6 — Team workload (tasks_manage)
// GET /api/institution/tasks/workload
// Real per-member open-task counts — no fabricated metrics.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireTasksAccess } from "@/lib/crm/access"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const access = await requireTasksAccess()
    const canManage = await hasTenantPermission(access.user.id, access.institution.id, "tasks_manage")
    if (!canManage) {
      return NextResponse.json({ error: "MISSING_PERMISSION", message: "Workload view requires the tasks_manage permission" }, { status: 403 })
    }

    const institutionId = access.institution.id
    // PHASE 9 (WP-3b): the workload aggregation runs on the tenant transaction
    // client (TenantMembership + InstitutionTask are RLS-family tables).
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const members = await tx.tenantMembership.findMany({
        where: {
          institutionId,
          status: "ACTIVE",
          roleKey: { in: ["INSTITUTION_ADMIN", "PRINCIPAL_DIRECTOR", "ACADEMIC_COORDINATOR", "COUNSELLOR"] },
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      })

      const now = new Date()
      const workload = await Promise.all(
        members.map(async (m) => {
          const [open, inProgress, overdue, completedThisWeek] = await Promise.all([
            tx.institutionTask.count({ where: { institutionId, assignedToUserId: m.userId, status: "OPEN" } }),
            tx.institutionTask.count({ where: { institutionId, assignedToUserId: m.userId, status: "IN_PROGRESS" } }),
            tx.institutionTask.count({
              where: { institutionId, assignedToUserId: m.userId, status: "OPEN", dueAt: { lt: now } },
            }),
            tx.institutionTask.count({
              where: {
                institutionId,
                assignedToUserId: m.userId,
                status: "COMPLETED",
                completedAt: { gte: new Date(now.getTime() - 7 * 24 * 3600_000) },
              },
            }),
          ])
          return {
            userId: m.userId,
            name: m.user.name,
            email: m.user.email,
            roleKey: m.roleKey,
            open,
            inProgress,
            overdue,
            completedThisWeek,
          }
        }),
      )

      return NextResponse.json({ workload })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
