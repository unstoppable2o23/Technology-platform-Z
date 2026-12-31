import { NextResponse } from "next/server"
import { processWebhook } from "@/lib/billing/payments/index"

/**
 * POST /api/payments/webhook/stripe — Stripe payment webhooks.
 *
 * Security pipeline (src/lib/billing/payments/index.ts processWebhook):
 *   1. The stripe-signature header (t=…,v1=…) is verified against the RAW
 *      body with STRIPE_WEBHOOK_SECRET (HMAC-SHA256, 5-minute tolerance —
 *      replay protection). Invalid signatures are rejected and audited.
 *   2. (provider, eventId) uniqueness makes duplicate deliveries no-ops.
 *   3. Subscription activation happens ONLY from verified events.
 *
 * Register in the Stripe dashboard for events: checkout.session.completed,
 * payment_intent.payment_failed, charge.refunded.
 */
export async function POST(req: Request) {
  const rawBody = await req.text()
  const signature = req.headers.get("stripe-signature")
  const outcome = await processWebhook("STRIPE", rawBody, signature)
  return NextResponse.json(
    { result: outcome.result, detail: outcome.detail ?? undefined },
    { status: outcome.httpStatus },
  )
}

export const dynamic = "force-dynamic"
