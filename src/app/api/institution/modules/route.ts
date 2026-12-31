import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { setInstitutionModules } from "@/lib/tenant/branding-service"
import { withUserTransaction } from "@/lib/tenant/client"
import { INSTITUTION_MODULE_CATALOGUE } from "@/lib/tenant/constants"

/**
 * GET /api/institution/modules — this institution's module availability
 * (catalogue + per-institution state + platform policy).
 */
export async function GET() {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    // PHASE 9 (WP-3b): InstitutionModule is an RLS-family table — read on the
    // tenant transaction client. (getPlanEntitlements lives in a module outside
    // this task's ownership and keeps the shared client — see WP-3b report.)
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const rows = await tx.institutionModule.findMany({ where: { institutionId: access.institution.id } })
      const byKey = new Map(rows.map((r) => [r.moduleKey, r]))

      // PHASE 5 — the subscription entitlement layer: which modules the
      // institution's plan includes. Without a subscription every module is
      // entitled (Phase 4 default environment preserved).
      const { getPlanEntitlements } = await import("@/lib/billing/entitlements")
      const entitlements = await getPlanEntitlements(access.institution.id)

      return NextResponse.json({
        subscriptionPlan: entitlements.enforced
          ? { code: entitlements.planCode, name: entitlements.planName, status: entitlements.status }
          : null,
        modules: INSTITUTION_MODULE_CATALOGUE.map((m) => {
          const row = byKey.get(m.key)
          let config: { platformEnabled?: boolean } = {}
          try {
            config = row?.config ? JSON.parse(row.config) : {}
          } catch {
            config = {}
          }
          return {
            moduleKey: m.key,
            label: m.label,
            platformDefault: m.defaultEnabled,
            enabled: row ? row.enabled : m.defaultEnabled,
            // Platform-level permission: when false the institution CANNOT
            // enable this module (Super Admin policy lever).
            platformAllowed: config.platformEnabled !== false,
            // PHASE 5: when false the current subscription plan does not
            // include this module — enabling it is rejected (403 PLAN_NOT_ENTITLED).
            planEntitled: !entitlements.enforced || entitlements.modules[m.key] === true,
            planName: entitlements.enforced ? entitlements.planName : null,
            configured: !!row,
          }
        }),
      })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * PUT /api/institution/modules — set this institution's module availability.
 * Body: { modules: [{ moduleKey, enabled }] }
 * Enabling a platform-withdrawn module is rejected with 403 PLATFORM_DISABLED.
 */
export async function PUT(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    const body = await req.json().catch(() => null)
    return await setInstitutionModules(
      access.institution.id,
      access.user,
      req,
      (body?.modules ?? []) as Array<{ moduleKey: string; enabled: boolean }>,
    )
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
