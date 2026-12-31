import { NextResponse } from "next/server"
import { processWebhook } from "@/lib/billing/payments/index"

/**
 * POST /api/payments/webhook/razorpay — Razorpay payment webhooks.
 *
 * Security pipeline (src/lib/billing/payments/index.ts processWebhook):
 *   1. x-razorpay-signature verified against the RAW body via HMAC-SHA256
 *      with RAZORPAY_WEBHOOK_SECRET — invalid signatures are rejected (400)
 *      and audited.
 *   2. (provider, eventId) uniqueness makes replays/duplicates no-ops.
 *   3. Subscription activation happens ONLY from these verified events (or
 *      the equally verified checkout endpoint) — never from the browser.
 *
 * Register in the Razorpay dashboard for events: payment.captured,
 * payment.failed, refund.processed.
 */
export async function POST(req: Request) {
  const rawBody = await req.text()
  const signature = req.headers.get("x-razorpay-signature")
  const outcome = await processWebhook("RAZORPAY", rawBody, signature)
  return NextResponse.json(
    { result: outcome.result, detail: outcome.detail ?? undefined },
    { status: outcome.httpStatus },
  )
}

export const dynamic = "force-dynamic"
