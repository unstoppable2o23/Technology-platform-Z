import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { tenantErrorResponse } from "@/lib/tenant/guard"
import { requireBillingAccess } from "@/lib/billing/access"
import { billingErrorResponse } from "@/lib/billing/errors"
import { verifyCheckoutPayment } from "@/lib/billing/payments/index"
import { withUserTransaction } from "@/lib/tenant/client"

/**
 * POST /api/institution/billing/checkout/verify — server-side verification
 * of a completed gateway checkout:
 *   { paymentId, providerOrderId, providerPaymentId, signature }
 *
 * SECURITY: the browser claiming success is NEVER trusted — the signature is
 * verified server-side against the gateway secret (Razorpay HMAC) or via
 * Stripe's server-side session retrieval. The payment must belong to the
 * CALLER'S institution (anti-IDOR). Subscription activation + invoicing
 * happen ONLY after verification succeeds.
 */
export async function POST(req: Request) {
  try {
    const access = await requireBillingAccess()
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const paymentId = String(body.paymentId ?? "")
    const providerOrderId = String(body.providerOrderId ?? "")
    const providerPaymentId = String(body.providerPaymentId ?? "")
    const signature = String(body.signature ?? "")

    if (!paymentId || !providerOrderId || !providerPaymentId) {
      return NextResponse.json(
        { error: "INVALID_INPUT", message: "paymentId, providerOrderId and providerPaymentId are required" },
        { status: 400 },
      )
    }

    // Anti-IDOR: the payment must belong to the caller's own institution.
    // PHASE 9 (WP-3b): Payment is an RLS-family table — the ownership check
    // runs on the tenant transaction client. verifyCheckoutPayment (payments
    // module, outside this task's ownership) keeps the shared client.
    const payment = await withUserTransaction(access.user.id, access.institution.id, (tx) =>
      tx.payment.findUnique({ where: { id: paymentId } }),
    )
    if (!payment || payment.institutionId !== access.institution.id) {
      return NextResponse.json({ error: "PAYMENT_NOT_FOUND" }, { status: 404 })
    }

    const result = await verifyCheckoutPayment({
      paymentId,
      providerOrderId,
      providerPaymentId,
      signature,
    })
    return NextResponse.json({
      ok: true,
      alreadyProcessed: result.alreadyProcessed,
      subscriptionId: result.subscriptionId,
    })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
