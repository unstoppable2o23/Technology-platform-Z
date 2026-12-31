// ============================================================================
// PHASE 5 — Stripe gateway adapter (INTERNATIONAL)
// ============================================================================
// Real REST integration against https://api.stripe.com/v1 using
// STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET. Checkout uses Stripe's hosted
// Checkout Session (mode=payment) — the browser is only ever handed the
// hosted URL, never the secret key, and card data stays inside Stripe.
//
// REMAINING INTEGRATION STEPS (documented, not faked):
//   1. Create a Stripe account (test mode first), grab the secret key.
//   2. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.
//   3. Register the webhook https://<platform-host>/api/payments/webhook/stripe
//      for events: checkout.session.completed, payment_intent.payment_failed,
//      charge.refunded.
//   4. Verify with `npm run test:phase5` (signature scheme unit-tested).
// Until then configurationStatus().configured === false and order creation
// answers 503 PROVIDER_NOT_CONFIGURED (sandbox posture).

import { createHmac, timingSafeEqual } from "crypto"
import {
  PaymentGatewayError,
  type BrowserCheckoutInfo,
  type CreateOrderInput,
  type CreateOrderResult,
  type PaymentGateway,
  type VerifyCheckoutInput,
  type WebhookExtract,
} from "@/lib/billing/payments/types"

const API = "https://api.stripe.com/v1"
const WEBHOOK_TOLERANCE_SECONDS = 300

export const STRIPE_ENV_KEYS = {
  secretKey: "STRIPE_SECRET_KEY",
  webhookSecret: "STRIPE_WEBHOOK_SECRET",
} as const

export function stripeCredentials() {
  return {
    secretKey: process.env.STRIPE_SECRET_KEY?.trim() || null,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || null,
  }
}

function authHeader(secretKey: string): string {
  return `Bearer ${secretKey}`
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length || bufA.length === 0) return false
  return timingSafeEqual(bufA, bufB)
}

/**
 * Stripe webhook signature header: "t=<ts>,v1=<hmac>" where the HMAC is
 * SHA256(`${t}.${rawBody}`) with the webhook secret. Exposed for tests.
 */
export function computeStripeWebhookSignature(rawBody: string, timestamp: string, secret: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex")
}

export function verifyStripeWebhookHeader(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false
  const parts = header.split(",").map((p) => p.trim().split("="))
  const ts = parts.find((p) => p[0] === "t")?.[1]
  const v1 = parts.find((p) => p[0] === "v1")?.[1]
  if (!ts || !v1) return false
  const age = Math.abs(Date.now() / 1000 - Number(ts))
  if (!Number.isFinite(age) || age > WEBHOOK_TOLERANCE_SECONDS) return false // replay protection
  return safeEqual(computeStripeWebhookSignature(rawBody, ts, secret), v1)
}

type StripeSession = {
  id: string
  url?: string
  payment_intent?: string
  amount_total?: number
  status?: string
  payment_status?: string
  metadata?: Record<string, string>
}

export const stripeGateway: PaymentGateway = {
  name: "STRIPE",

  configurationStatus() {
    const creds = stripeCredentials()
    const missingEnv: string[] = []
    if (!creds.secretKey) missingEnv.push(STRIPE_ENV_KEYS.secretKey)
    if (!creds.webhookSecret) missingEnv.push(STRIPE_ENV_KEYS.webhookSecret)
    return { configured: missingEnv.length === 0, missingEnv }
  },

  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    const { secretKey } = stripeCredentials()
    if (!secretKey) {
      throw new PaymentGatewayError(
        "PROVIDER_NOT_CONFIGURED",
        "Stripe credentials are not configured (set STRIPE_SECRET_KEY)",
        503,
      )
    }
    // Stripe Checkout Session — form-encoded per the Stripe API.
    const form = new URLSearchParams()
    form.set("mode", "payment")
    form.set("success_url", process.env.STRIPE_SUCCESS_URL || "https://example.invalid/success")
    form.set("cancel_url", process.env.STRIPE_CANCEL_URL || "https://example.invalid/cancel")
    form.set("client_reference_id", input.receipt)
    form.set("metadata[receipt]", input.receipt)
    form.set("line_items[0][quantity]", "1")
    form.set("line_items[0][price_data][currency]", input.currency.toLowerCase())
    form.set("line_items[0][price_data][unit_amount]", String(Math.round(input.amountMinor)))
    form.set("line_items[0][price_data][product_data][name]", "EduCompass subscription")

    const res = await fetch(`${API}/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: authHeader(secretKey),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    })
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & StripeSession
    if (!res.ok || !body.id) {
      throw new PaymentGatewayError(
        "GATEWAY_ORDER_FAILED",
        `Stripe checkout session creation failed (${res.status}): ${JSON.stringify(body).slice(0, 300)}`,
      )
    }
    return { orderId: body.id, rawResponse: body }
  },

  /**
   * Stripe checkout verification is server-side session retrieval — the
   * browser's word is never trusted. payment_status=paid is the only
   * success signal we accept from Stripe.
   */
  async verifyCheckout(input: VerifyCheckoutInput) {
    const { secretKey } = stripeCredentials()
    if (!secretKey) return { valid: false }
    const res = await fetch(`${API}/checkout/sessions/${encodeURIComponent(input.orderId)}`, {
      headers: { Authorization: authHeader(secretKey) },
    })
    if (!res.ok) return { valid: false }
    const session = (await res.json()) as StripeSession
    const paid = session.payment_status === "paid"
    return {
      valid: paid,
      raw: { session_id: session.id, payment_status: session.payment_status, payment_intent: session.payment_intent ?? null },
    }
  },

  verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
    const { webhookSecret } = stripeCredentials()
    if (!webhookSecret) return false
    return verifyStripeWebhookHeader(rawBody, signature, webhookSecret)
  },

  extractWebhookEvent(payload: unknown): WebhookExtract {
    const p = payload as {
      id?: string
      type?: string
      data?: {
        object?: {
          id?: string
          client_reference_id?: string
          payment_intent?: string
          amount_total?: number
          payment_status?: string
          status?: string
        }
      }
    }
    const obj = p.data?.object ?? {}
    const event = p.type ?? "unknown"

    let paymentStatus: WebhookExtract["paymentStatus"] = "UNKNOWN"
    if (event === "checkout.session.completed" && obj.payment_status === "paid") paymentStatus = "PAID"
    else if (event === "payment_intent.payment_failed") paymentStatus = "FAILED"
    else if (event === "charge.refunded") paymentStatus = "REFUNDED"

    return {
      eventId: p.id ?? `${event}:${obj.id ?? Math.random().toString(36).slice(2)}`,
      eventType: event,
      // Stripe sessions: our Payment id travels via client_reference_id.
      orderId: obj.client_reference_id ?? obj.id ?? null,
      paymentId: obj.payment_intent ?? obj.id ?? null,
      refundId: event === "charge.refunded" ? (obj.id ?? null) : null,
      paymentStatus,
      amountMinor: obj.amount_total ?? null,
      failureReason: null,
    }
  },
}

/** Browser checkout parameters for Stripe (hosted URL only — no secret). */
export function stripeCheckoutInfo(input: {
  orderId: string
  amountMinor: number
  currency: string
  checkoutUrl: string
}): BrowserCheckoutInfo {
  return {
    provider: "STRIPE",
    orderId: input.orderId,
    amountMinor: input.amountMinor,
    currency: input.currency,
    stripeCheckoutUrl: input.checkoutUrl,
  }
}
