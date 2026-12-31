import { NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse } from "@/lib/tenant/guard"
import { requestMeta } from "@/lib/tenant/audit"
import { OnboardingError, launchInstitution } from "@/lib/onboarding/service"
import { withUserTransaction } from "@/lib/tenant/client"

/**
 * POST /api/institution/onboarding/launch — launch the CALLER'S ACTIVE
 * institution. The institution id comes ONLY from the session-resolved tenant
 * context (never from the body) — a caller can only ever launch their own
 * institution.
 *
 * Permission: manage_institution_settings — the strongest settings-mutation
 * permission every other settings API (branding/domains/modules/website)
 * requires via requireActiveInstitution({ permissions: [...] }).
 *
 * Responses (honest JSON per existing conventions):
 *   200 { ok: true, onboarding }            — launched (or idempotent re-launch)
 *   401 { error: "UNAUTHORIZED" }           — no session
 *   403 { error: ... }                      — not an ACTIVE admin / missing permission
 *   404 { error: "INSTITUTION_NOT_FOUND" }  — institution vanished mid-request
 *   409 { error: "LAUNCH_INCOMPLETE", missingKeys } — pre-steps unmet (fresh truth)
 */
export async function POST(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_settings"] })
    // PHASE 9 (WP-3b): the launch path reads the read model and persists the
    // OnboardingProgress launch facts — all inside the tenant transaction.
    const onboarding = await withUserTransaction(access.user.id, access.institution.id, (tx) =>
      launchInstitution(access.institution.id, access.user, requestMeta(req), tx),
    )
    return NextResponse.json({ ok: true, onboarding })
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
