// ============================================================================
// PHASE 6 — Super Admin CRM adoption metrics (platform aggregates ONLY)
// GET /api/super-admin/crm-metrics
// Aggregated, platform-management-level numbers. Deliberately EXCLUDES
// individual student records and counselling notes (privacy by design).
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin } from "@/lib/tenant/guard"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    await requireSuperAdmin()

    const [
      institutionsTotal,
      crmAdopters,
      leadVolumesByInstitution,
      applicationVolumesByInstitution,
      activeCrmUsers,
      crmModuleUsage,
      planDistribution,
    ] = await Promise.all([
      db.institution.count({ where: { status: "ACTIVE" } }),
      db.cRMLead.groupBy({ by: ["institutionId"], _count: { _all: true } }),
      db.cRMLead.groupBy({
        by: ["institutionId"],
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      db.admissionApplication.groupBy({
        by: ["institutionId"],
        _count: { _all: true },
        _max: { createdAt: true },
      }),
      db.leadActivity.groupBy({
        by: ["actorUserId"],
        where: { actorUserId: { not: null } },
        _count: { _all: true },
      }),
      db.institutionModule.groupBy({
        by: ["moduleKey"],
        where: {
          moduleKey: {
            in: ["education_crm", "admission_management", "advanced_analytics", "communication_centre", "workflow_automation", "parent_engagement", "advanced_documents"],
          },
          enabled: true,
        },
        _count: { _all: true },
      }),
      db.institutionSubscription.groupBy({ by: ["planCode", "status"], _count: { _all: true } }),
    ])

    const institutionNames = await db.institution.findMany({
      select: { id: true, name: true, code: true, status: true },
    })
    const nameById = new Map(institutionNames.map((i) => [i.id, i]))

    const totalLeads = leadVolumesByInstitution.reduce((s, r) => s + r._count._all, 0)
    const totalApplications = applicationVolumesByInstitution.reduce((s, r) => s + r._count._all, 0)

    return NextResponse.json({
      adoption: {
        institutionsTotal,
        institutionsUsingCrm: crmAdopters.length,
        adoptionRate: institutionsTotal === 0 ? null : Math.round((crmAdopters.length / institutionsTotal) * 1000) / 10,
        activeCrmUsers: activeCrmUsers.filter((r) => r._count._all > 0).length,
      },
      volumes: {
        totalLeads,
        totalApplications,
        perInstitution: institutionNames
          .map((inst) => ({
            institutionId: inst.id,
            name: inst.name,
            code: inst.code,
            status: inst.status,
            leads: leadVolumesByInstitution.find((r) => r.institutionId === inst.id)?._count._all ?? 0,
            applications: applicationVolumesByInstitution.find((r) => r.institutionId === inst.id)?._count._all ?? 0,
            lastLeadAt: leadVolumesByInstitution.find((r) => r.institutionId === inst.id)?._max.createdAt ?? null,
          }))
          .sort((a, b) => b.leads - a.leads),
      },
      crmModuleUsage: Object.fromEntries(crmModuleUsage.map((r) => [r.moduleKey, r._count._all])),
      planDistribution: Object.fromEntries(
        planDistribution.map((r) => [`${r.planCode}:${r.status}`, r._count._all]),
      ),
      privacyNote: "Aggregated platform management metrics only — no individual student records or counselling notes are included.",
    })
  } catch (e) {
    const { tenantErrorResponse } = await import("@/lib/tenant/guard")
    return tenantErrorResponse(e)
  }
}
