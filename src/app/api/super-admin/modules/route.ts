import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { INSTITUTION_MODULE_CATALOGUE } from "@/lib/tenant/constants"

/**
 * GET /api/super-admin/modules — platform module catalogue overview (PHASE 3).
 *
 * Returns the 19-module EduCompass catalogue with platform-wide adoption
 * statistics, plus the institution list for the picker.
 *
 * Per-institution viewing and toggling is NOT duplicated here — the UI uses
 * the existing Phase 2 endpoints:
 *   GET /api/super-admin/institutions/[id]/modules
 *   PUT /api/super-admin/institutions/[id]/modules
 *
 * HONEST SCOPE NOTE (surfaced to the UI): module availability configuration
 * is stored per institution but is NOT yet enforced as visibility gating in
 * every existing student workflow — enforcement is the white-label phase.
 */
export async function GET() {
  try {
    await requireSuperAdmin()

    const data = await withPlatformTransaction(async (tx) => {
      const [moduleRows, institutions, totalInstitutions] = await Promise.all([
        tx.institutionModule.groupBy({
          by: ["moduleKey", "enabled"],
          _count: { _all: true },
        }),
        tx.institution.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true, code: true, type: true, status: true },
        }),
        tx.institution.count(),
      ])
      return { moduleRows, institutions, totalInstitutions }
    })

    const countFor = (key: string, enabled: boolean) =>
      data.moduleRows
        .filter((r) => r.moduleKey === key && r.enabled === enabled)
        .reduce((sum, r) => sum + r._count._all, 0)

    return NextResponse.json({
      institutionCount: data.totalInstitutions,
      institutions: data.institutions,
      modules: INSTITUTION_MODULE_CATALOGUE.map((m) => {
        const enabledCount = countFor(m.key, true)
        const disabledCount = countFor(m.key, false)
        return {
          moduleKey: m.key,
          label: m.label,
          platformDefault: m.defaultEnabled,
          enabledCount,
          disabledCount,
          // Institutions with no row run on the platform default.
          unconfiguredCount: Math.max(
            0,
            data.totalInstitutions - enabledCount - disabledCount,
          ),
        }
      }),
      scopeNote:
        "Module availability is stored per institution but not yet enforced as visibility gating in every existing student workflow. Enforcement ships with the white-label phase.",
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
