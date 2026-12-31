import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { getRevenueAnalytics } from "@/lib/billing/revenue"
import { gatewayStatuses } from "@/lib/billing/payments/index"

/**
 * GET /api/super-admin/revenue — commercial analytics from real billing
 * records only. Collected revenue is always distinguished from PROJECTED
 * recurring revenue; zero data renders as zeros, never fabrications.
 * Also reports the honest payment-gateway integration status.
 */
export async function GET() {
  try {
    await requireSuperAdmin()
    const analytics = await getRevenueAnalytics()
    return NextResponse.json({
      ...analytics,
      gatewayStatus: gatewayStatuses(),
      generatedAt: new Date().toISOString(),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
