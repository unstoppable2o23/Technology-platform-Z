import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { OnboardingError, getOnboardingStatus } from "@/lib/onboarding/service"

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET /api/super-admin/institutions/[id]/onboarding — the 9-step onboarding
 * read model for ANY institution, computed fresh from database reality on
 * every call (and lazily refreshing the OnboardingProgress snapshot row).
 *
 * Guard: the exact platform Super Admin guard every /api/super-admin route
 * uses (requireSuperAdmin -> 401 unauthenticated / 403 non-super-admin).
 * Unknown institution -> honest 404 INSTITUTION_NOT_FOUND.
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const onboarding = await getOnboardingStatus(id)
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
