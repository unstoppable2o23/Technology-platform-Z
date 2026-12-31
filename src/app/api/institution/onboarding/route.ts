import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { OnboardingError, getOnboardingStatus } from "@/lib/onboarding/service"
import { withUserTransaction } from "@/lib/tenant/client"

/**
 * GET /api/institution/onboarding — the 9-step onboarding read model for the
 * CALLER'S ACTIVE institution (resolved from the session/DB, never from the
 * body or URL). Access: institution-role admins (ACTIVE membership in an
 * ACTIVE institution) — the same population the settings shell serves; the
 * settings layout additionally gates the UI on manage_institution_settings.
 */
export async function GET() {
  try {
    const access = await requireActiveInstitution({ anyOfRoles: ["INSTITUTION_ADMIN"] })
    // PHASE 9 (WP-3b): the read model walks RLS-family tables
    // (TenantAuditLog/InstitutionSubscription/TenantMembership/
    // InstitutionSetting/InstitutionModule/ImportJob/OnboardingProgress) —
    // every query runs on the tenant transaction client.
    const onboarding = await withUserTransaction(access.user.id, access.institution.id, (tx) =>
      getOnboardingStatus(access.institution.id, tx),
    )
    return NextResponse.json(onboarding)
  } catch (e) {
    if (e instanceof OnboardingError) {
      return NextResponse.json(
        { error: e.code, message: e.message, ...(e.missingKeys ? { missingKeys: e.missingKeys } : {}) },
        { status: e.status },
      )
    }
    return tenantErrorResponse(e)
  }
}
