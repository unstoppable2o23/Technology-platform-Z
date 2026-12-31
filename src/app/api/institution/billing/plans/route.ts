import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { tenantErrorResponse } from "@/lib/tenant/guard"
import { requireBillingAccess } from "@/lib/billing/access"

/**
 * GET /api/institution/billing/plans — ACTIVE plans the institution can
 * select for purchase/upgrade. Public commercial terms only (no internal
 * notes); archived/draft plans are never exposed.
 *
 * PHASE 9 (WP-5): the CUSTOM code is the reserved quote-based tier — terms
 * are negotiated with the platform operator and applied via audited price
 * overrides, so it is excluded from the self-serve catalogue entirely.
 */
const SELF_SERVE_EXCLUDED_CODES = ["CUSTOM"] as const

export async function GET() {
  try {
    await requireBillingAccess()
    const plans = await db.subscriptionPlan.findMany({
      where: { status: "ACTIVE", code: { notIn: [...SELF_SERVE_EXCLUDED_CODES] } },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true, code: true, name: true, description: true,
        monthlyPriceMinor: true, annualPriceMinor: true, currency: true,
        trialDays: true, maxStudents: true, maxCounsellors: true, maxAdmins: true,
        maxStorageMb: true, maxMonthlyAssessments: true,
        enabledModules: true, supportLevel: true,
        customDomainAllowed: true, whiteLabelAllowed: true, displayOrder: true,
      },
    })
    return NextResponse.json({
      plans: plans.map((p) => ({ ...p, enabledModules: JSON.parse(p.enabledModules) })),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
