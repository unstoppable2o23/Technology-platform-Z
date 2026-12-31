import { NextResponse } from "next/server"
import { getModuleStateForSession } from "@/lib/tenant/module-guard"
import { INSTITUTION_MODULE_CATALOGUE } from "@/lib/tenant/constants"

/**
 * GET /api/modules/me — the caller's effective module state.
 *
 * Guests and platform-level users (no active institution) receive
 * { enforced: false } — the default EduCompass environment where every
 * module is available. Institution members receive their institution's
 * resolved availability. The frontend uses this to hide navigation/cards;
 * the security boundary is the server-side guardModuleApi in each route.
 */
export async function GET() {
  try {
    const state = await getModuleStateForSession()
    return NextResponse.json({
      enforced: state.enforced,
      institutionId: state.institutionId,
      modules: state.modules,
      // PHASE 5: per-module unavailability reason (PLATFORM | INSTITUTION |
      // PLAN) + the subscription plan context, so the frontend can explain
      // WHY a module is off and offer an upgrade path.
      reasons: state.reasons ?? {},
      plan: state.plan ?? null,
      catalogue: INSTITUTION_MODULE_CATALOGUE.map((m) => ({ key: m.key, label: m.label })),
    })
  } catch (e) {
    console.error("GET /api/modules/me error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
