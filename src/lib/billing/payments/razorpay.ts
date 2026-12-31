// ============================================================================
// PHASE 5 — Razorpay gateway adapter (PRIMARY — India)
// ============================================================================
// Real REST integration against https://api.razorpay.com/v1 using
// RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET.
//
// REMAINING INTEGRATION STEPS (documented, not faked):
//   1. Create a Razorpay account and generate API keys (Test mode first).
//   2. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET.
//   3. Register the webhook https://<platform-host>/api/payments/webhook/razorpay
//      for events: payment.captured, payment.failed, refund.processed.
//   4. Run `npm run test:phase5` — the signature unit tests use the same
//      HMAC scheme Razorpay documents.
// Until then configurationStatus().configured === false and the platform
// answers 503 PROVIDER_NOT_CONFIGURED for order creation (sandbox posture).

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

const API = "https://api.razorpay.com/v1"

export const RAZORPAY_ENV_KEYS = {
  keyId: "RAZORPAY_KEY_ID",
  keySecret: "RAZORPAY_KEY_SECRET",
  webhookSecret: "RAZORPAY_WEBHOOK_SECRET",
} as const

export function razorpayCredentials() {
  return {
    keyId: process.env.RAZORPAY_KEY_ID?.trim() || null,
    keySecret: process.env.RAZORPAY_KEY_SECRET?.trim() || null,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || null,
  }
}

function authHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`
}

/** timing-safe string compare (signature checks must never be `===`). */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length || bufA.length === 0) return false
  return timingSafeEqual(bufA, bufB)
}

/**
 * Razorpay checkout signature: HMAC-SHA256 over `${order_id}|${payment_id}`
 * with the key secret. Exposed for the automated test suite.
 */
export function computeRazorpayCheckoutSignature(
  orderId: string,
  paymentId: string,
  keySecret: string,
): string {
  return createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex")
}

/** Razorpay webhook signature: HMAC-SHA256 over the RAW body with the webhook secret. */
export function computeRazorpayWebhookSignature(rawBody: string, webhookSecret: string): string {
  return createHmac("sha256", webhookSecret).update(rawBody, "utf8").digest("hex")
}

type RazorpayOrder = {
  id: string
  amount: number
  currency: string
  receipt?: string
  status: string
}

export const razorpayGateway: PaymentGateway = {
  name: "RAZORPAY",

  configurationStatus() {
    const creds = razorpayCredentials()
    const missingEnv: string[] = []
    if (!creds.keyId) missingEnv.push(RAZORPAY_ENV_KEYS.keyId)
    if (!creds.keySecret) missingEnv.push(RAZORPAY_ENV_KEYS.keySecret)
    if (!creds.webhookSecret) missingEnv.push(RAZORPAY_ENV_KEYS.webhookSecret)
    return { configured: missingEnv.length === 0, missingEnv }
  },

  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    const { keyId, keySecret } = razorpayCredentials()
    if (!keyId || !keySecret) {
      throw new PaymentGatewayError(
        "PROVIDER_NOT_CONFIGURED",
        "Razorpay credentials are not configured (set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)",
        503,
      )
    }
    const res = await fetch(`${API}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader(keyId, keySecret),
      },
      body: JSON.stringify({
        amount: Math.round(input.amountMinor), // Razorpay amounts are already paise
        currency: input.currency,
        receipt: input.receipt.slice(0, 40),
        notes: input.notes ?? {},
        payment_capture: 1,
      }),
    })
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok || !body.id) {
      throw new PaymentGatewayError(
        "GATEWAY_ORDER_FAILED",
        `Razorpay order creation failed (${res.status}): ${JSON.stringify(body).slice(0, 300)}`,
      )
    }
    return { orderId: body.id as string, rawResponse: body as RazorpayOrder }
  },

  async verifyCheckout(input: VerifyCheckoutInput) {
    const { keySecret } = razorpayCredentials()
    if (!keySecret) return { valid: false }
    const expected = computeRazorpayCheckoutSignature(input.orderId, input.paymentId, keySecret)
    return { valid: safeEqual(expected, (input.signature || "").toLowerCase()) }
  },

  verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
    const { webhookSecret } = razorpayCredentials()
    if (!webhookSecret || !signature) return false
    const expected = computeRazorpayWebhookSignature(rawBody, webhookSecret)
    return safeEqual(expected, signature.toLowerCase())
  },

  extractWebhookEvent(payload: unknown): WebhookExtract {
    const p = payload as {
      event?: string
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; amount?: number; status?: string; error_description?: string } }
        refund?: { entity?: { id?: string; payment_id?: string } }
      }
    }
    const payment = p.payload?.payment?.entity
    const refund = p.payload?.refund?.entity
    const event = p.event ?? "unknown"

    let paymentStatus: WebhookExtract["paymentStatus"] = "UNKNOWN"
    if (event === "payment.captured" || payment?.status === "captured") paymentStatus = "PAID"
    else if (event === "payment.failed") paymentStatus = "FAILED"
    else if (event === "refund.processed") paymentStatus = "REFUNDED"

    return {
      eventId: `${event}:${payment?.id ?? refund?.id ?? Math.random().toString(36).slice(2)}`,
      eventType: event,
      orderId: payment?.order_id ?? null,
      paymentId: payment?.id ?? refund?.payment_id ?? null,
      refundId: refund?.id ?? null,
      paymentStatus,
      amountMinor: payment?.amount ?? null,
      failureReason: payment?.error_description ?? null,
    }
  },
}

/** Browser checkout parameters for Razorpay Checkout.js (publishable key only). */
export function razorpayCheckoutInfo(input: {
  orderId: string
  amountMinor: number
  currency: string
}): BrowserCheckoutInfo & { razorpayKeyId: string } {
  const { keyId } = razorpayCredentials()
  if (!keyId) {
    throw new PaymentGatewayError(
      "PROVIDER_NOT_CONFIGURED",
      "Razorpay credentials are not configured",
      503,
    )
  }
  return {
    provider: "RAZORPAY",
    orderId: input.orderId,
    amountMinor: input.amountMinor,
    currency: input.currency,
    razorpayKeyId: keyId,
  }
}
