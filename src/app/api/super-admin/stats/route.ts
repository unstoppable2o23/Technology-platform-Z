import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { INSTITUTION_MODULE_CATALOGUE } from "@/lib/tenant/constants"

/**
 * GET /api/super-admin/stats — central dashboard statistics (PHASE 3).
 *
 * Every number is a live database aggregate — no hardcoded values.
 * All queries run inside withPlatformTransaction so this endpoint keeps
 * working unchanged the moment PostgreSQL RLS is enabled (the platform
 * GUC is the audited cross-tenant path for Super Admin access).
 *
 * Response shape:
 *   institutions: { total, active, pending, suspended, inactive }
 *   users:        { total, students, counsellors, admins (legacy), superAdmins }
 *   tenant:       { activeInstitutionAdmins, activeMemberships }
 *   modules:      { enabledToggles, totalToggles, catalogueSize }
 *   subscriptions: null — no billing data exists yet; the dashboard must
 *                  render "not yet available" instead of a fake number.
 *   recentInstitutions: last 5 created (for the dashboard table)
 *   recentAudit:       last 6 tenant audit entries (for the activity feed)
 */
export async function GET() {
  try {
    await requireSuperAdmin()

    const stats = await withPlatformTransaction(async (tx) => {
      const [
        institutionsByStatus,
        totalInstitutions,
        totalUsers,
        usersByRole,
        superAdminCount,
        activeInstitutionAdmins,
        activeMemberships,
        moduleRows,
        recentInstitutions,
        recentAuditRaw,
      ] = await Promise.all([
        tx.institution.groupBy({ by: ["status"], _count: { _all: true } }),
        tx.institution.count(),
        tx.user.count(),
        tx.user.groupBy({ by: ["role"], _count: { _all: true } }),
        tx.user.count({ where: { isSuperAdmin: true } }),
        tx.tenantMembership.count({
          where: { roleKey: "INSTITUTION_ADMIN", status: "ACTIVE" },
        }),
        tx.tenantMembership.count({ where: { status: "ACTIVE" } }),
        tx.institutionModule.findMany({ select: { moduleKey: true, enabled: true } }),
        tx.institution.findMany({
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true, code: true, name: true, type: true, status: true, createdAt: true,
            _count: { select: { memberships: true, students: true } },
          },
        }),
        tx.tenantAuditLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 6,
          select: {
            id: true, action: true, createdAt: true,
            institution: { select: { id: true, name: true } },
            actor: { select: { name: true, email: true } },
          },
        }),
      ])

      const statusCount = (s: string) =>
        institutionsByStatus.find((r) => r.status === s)?._count._all ?? 0
      const roleCount = (r: string) => usersByRole.find((u) => u.role === r)?._count._all ?? 0

      return {
        institutions: {
          total: totalInstitutions,
          active: statusCount("ACTIVE"),
          pending: statusCount("PENDING"),
          suspended: statusCount("SUSPENDED"),
          inactive: statusCount("INACTIVE"),
        },
        users: {
          total: totalUsers,
          students: roleCount("STUDENT"),
          counsellors: roleCount("COUNSELLOR"),
          admins: roleCount("ADMIN"),
          superAdmins: superAdminCount,
        },
        tenant: {
          activeInstitutionAdmins,
          activeMemberships,
        },
        modules: {
          enabledToggles: moduleRows.filter((m) => m.enabled).length,
          totalToggles: moduleRows.length,
          catalogueSize: INSTITUTION_MODULE_CATALOGUE.length,
        },
        // No subscription/billing model exists in the platform yet — return
        // null explicitly so the UI shows "Not yet available" (never a fake number).
        subscriptions: null,
        recentInstitutions: recentInstitutions.map((i) => ({
          id: i.id,
          code: i.code,
          name: i.name,
          type: i.type,
          status: i.status,
          createdAt: i.createdAt,
          counts: { members: i._count.memberships, students: i._count.students },
        })),
        recentAudit: recentAuditRaw.map((a) => ({
          id: a.id,
          action: a.action,
          createdAt: a.createdAt,
          institution: a.institution ? { id: a.institution.id, name: a.institution.name } : null,
          actor: a.actor ? { name: a.actor.name, email: a.actor.email } : null,
        })),
      }
    })

    return NextResponse.json(stats)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
