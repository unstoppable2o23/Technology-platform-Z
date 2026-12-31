// ============================================================================
// PHASE 5 — Payment provider abstraction
// ============================================================================
// The gateway integrations are REAL implementations (fetch + crypto), but
// they only ever activate when the matching credentials exist in the
// environment. Without credentials the platform runs in an explicitly
// labelled SANDBOX/test configuration:
//   - order creation answers 503 { error: "PROVIDER_NOT_CONFIGURED", ... }
//   - webhook signature verification rejects (no secret => nothing validates)
//   - Super Admin can still record MANUAL payments (bank transfer / UPI etc.)
//     so commercial operations work end-to-end before gateway onboarding.
//
// Security invariants enforced by every implementation:
//   - card numbers / CVV are NEVER received, stored or logged (PCI: the
//     hosted-checkout model keeps them inside the gateway),
//   - success is ONLY trusted from server-side signature verification
//     (checkout verify) or provider webhooks — never from the browser,
//   - webhook secrets live in env vars, never in the client bundle.

export type GatewayName = "RAZORPAY" | "STRIPE"

export type CreateOrderInput = {
  amountMinor: number
  currency: string
  receipt: string // our Payment id / invoice number reference
  notes?: Record<string, string>
}

export type CreateOrderResult = {
  orderId: string // gateway order / checkout session id
  rawResponse: unknown // JSON snapshot (never contains card data)
}

export type BrowserCheckoutInfo = {
  provider: GatewayName
  orderId: string
  amountMinor: number
  currency: string
  /** Razorpay Checkout.js key id (publishable, safe for the browser). */
  razorpayKeyId?: string
  /** Stripe hosted checkout URL (no secret involved). */
  stripeCheckoutUrl?: string
}

export type WebhookExtract = {
  eventId: string
  eventType: string
  orderId: string | null
  paymentId: string | null
  refundId: string | null
  /** Our canonical Payment status derived from the provider event. */
  paymentStatus: "PAID" | "FAILED" | "REFUNDED" | "UNKNOWN"
  amountMinor: number | null
  failureReason?: string | null
}

export type VerifyCheckoutInput = {
  orderId: string
  paymentId: string
  signature: string
}

export interface PaymentGateway {
  readonly name: GatewayName
  /** Human-facing status for the sandbox/test-mode banner + docs. */
  configurationStatus(): { configured: boolean; missingEnv: string[] }
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>
  /** Razorpay: HMAC(order_id|payment_id, secret). Stripe: server-side session retrieve. */
  verifyCheckout(input: VerifyCheckoutInput): Promise<{ valid: boolean; raw?: unknown }>
  verifyWebhookSignature(rawBody: string, signature: string | null): boolean
  extractWebhookEvent(payload: unknown): WebhookExtract
}

export class PaymentGatewayError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status = 502) {
    super(message)
    this.code = code
    this.status = status
  }
}
