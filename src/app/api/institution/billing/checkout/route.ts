import { NextResponse } from "next/server"
import { tenantErrorResponse } from "@/lib/tenant/guard"
import { requireBillingAccess } from "@/lib/billing/access"
import { billingErrorResponse } from "@/lib/billing/errors"
import { createCheckoutOrder } from "@/lib/billing/payments/index"
import { isBillableInterval } from "@/lib/billing/plans"

/**
 * POST /api/institution/billing/checkout — create a gateway payment order:
 *   { provider: "RAZORPAY" | "STRIPE", planId, billingInterval } — buy/change plan
 *   { provider, renew: true } — renew the current subscription
 *
 * The institution is resolved from the SESSION. Without gateway credentials
 * this answers 503 PROVIDER_NOT_CONFIGURED (sandbox posture) — the platform
 * never pretends an order was created.
 */
export async function POST(req: Request) {
  try {
    const access = await requireBillingAccess()
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const provider = String(body.provider ?? "")
    if (provider !== "RAZORPAY" && provider !== "STRIPE") {
      return NextResponse.json(
        { error: "INVALID_INPUT", message: 'provider must be "RAZORPAY" or "STRIPE"' },
        { status: 400 },
      )
    }
    const billingInterval =
      body.billingInterval !== undefined && isBillableInterval(body.billingInterval)
        ? body.billingInterval
        : "MONTHLY"

    const { payment, checkout } = await createCheckoutOrder({
      institutionId: access.institution.id,
      provider,
      planId: typeof body.planId === "string" ? body.planId : undefined,
      billingInterval,
      renew: body.renew === true,
      actorUserId: access.user.id,
    })
    return NextResponse.json({ paymentId: payment.id, checkout }, { status: 201 })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
