import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { billingErrorResponse } from "@/lib/billing/errors"
import { assignSubscription, listSubscriptions } from "@/lib/billing/subscriptions"

/**
 * GET /api/super-admin/subscriptions?status=&institutionId= — every
 * institution subscription with institution + plan context.
 */
export async function GET(req: Request) {
  try {
    await requireSuperAdmin()
    const url = new URL(req.url)
    const status = url.searchParams.get("status") ?? undefined
    const institutionId = url.searchParams.get("institutionId") ?? undefined
    const subscriptions = await listSubscriptions({ status, institutionId })
    return NextResponse.json({ subscriptions })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * POST /api/super-admin/subscriptions — assign a plan to an institution, or
 * start a free trial of it. Audited via SubscriptionHistory + TenantAuditLog.
 */
export async function POST(req: Request) {
  try {
    const admin = await requireSuperAdmin()
    const body = await req.json().catch(() => null)
    const subscription = await assignSubscription(body, { id: admin.id }, req)
    return NextResponse.json({ subscription }, { status: 201 })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
