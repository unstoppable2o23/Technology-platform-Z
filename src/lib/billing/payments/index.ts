// ============================================================================
// PHASE 5 — Payment pipeline (order → verify → fulfil → invoice)
// ============================================================================
// The single server-side authority for money state. NOTHING here trusts the
// browser: a subscription is only ever activated by
//   (a) a server-side signature verification of the gateway checkout, or
//   (b) a signature-verified provider webhook, or
//   (c) a Super Admin recording a MANUAL payment (audited).
// Every step is idempotent (unique keys + status guards) so duplicate
// webhooks, double-submitted verifies and replays are all safe no-ops.

import { db } from "@/lib/db"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import {
  PaymentGatewayError,
  type GatewayName,
  type PaymentGateway,
} from "@/lib/billing/payments/types"
import { razorpayGateway, razorpayCheckoutInfo } from "@/lib/billing/payments/razorpay"
import { stripeGateway, stripeCheckoutInfo } from "@/lib/billing/payments/stripe"
import { recordSubscriptionNotification } from "@/lib/billing/notifications"
import {
  computeInvoiceTotals,
  getPlatformBillingConfig,
} from "@/lib/billing/invoices"
import { platformAuditInstitutionId } from "@/lib/billing/plans"
import type { BillingInterval } from "@/lib/billing/constants"
// PHASE 9 (WP-5, disclosed exception): shared pending-plan-change resolver +
// matrix-validated transition so the payment pipeline's renewal path honours
// scheduled downgrades and the FAILED-webhook dunning hook behave exactly
// like the offline service paths.
import {
  resolvePendingPlanChange,
  transitionSubscriptionStatus,
} from "@/lib/billing/subscriptions"

export class PaymentServiceError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

export { PaymentGatewayError }

// ---- registry -------------------------------------------------------------------

const GATEWAYS: Record<GatewayName, PaymentGateway> = {
  RAZORPAY: razorpayGateway,
  STRIPE: stripeGateway,
}

export function getGateway(name: string): PaymentGateway | null {
  if (name !== "RAZORPAY" && name !== "STRIPE") return null
  return GATEWAYS[name]
}

/** Sandbox/production status of every gateway (drives the honest UI banners). */
export function gatewayStatuses() {
  return (Object.keys(GATEWAYS) as GatewayName[]).map((name) => {
    const status = GATEWAYS[name].configurationStatus()
    return {
      provider: name,
      configured: status.configured,
      missingEnv: status.missingEnv,
      mode: status.configured ? "LIVE_CONFIG_PRESENT" : "SANDBOX_NOT_CONFIGURED",
    }
  })
}

// ---- order creation (institution checkout) ---------------------------------------------

export type CreateCheckoutInput = {
  institutionId: string
  provider: string
  /** Buy this plan now (new subscription / plan change). */
  planId?: string
  billingInterval?: BillingInterval
  /** Renew the CURRENT subscription for another period. */
  renew?: boolean
  actorUserId: string
}

export async function createCheckoutOrder(input: CreateCheckoutInput) {
  const gateway = getGateway(input.provider)
  if (!gateway) throw new PaymentServiceError("UNKNOWN_PROVIDER", `Unknown payment provider: ${input.provider}`)

  const status = gateway.configurationStatus()
  if (!status.configured) {
    throw new PaymentServiceError(
      "PROVIDER_NOT_CONFIGURED",
      `${input.provider} is not configured on this platform (missing env: ${status.missingEnv.join(", ")}). ` +
        `Checkout is running in SANDBOX/test configuration — no real order can be created. ` +
        `Super Admins can record manual payments meanwhile; see docs/PHASE5_IMPLEMENTATION.md.`,
      503,
    )
  }

  let amountMinor: number
  let plan: {
    id: string; code: string; name: string; status: string
    monthlyPriceMinor: number; annualPriceMinor: number; currency: string
  } | null = null
  let subscriptionId: string | null = null
  let discountPercent = 0
  let billingInterval: BillingInterval = input.billingInterval ?? "MONTHLY"
  let currency = "INR"

  if (input.renew) {
    const sub = await db.institutionSubscription.findUnique({
      where: { institutionId: input.institutionId },
    })
    if (!sub) {
      throw new PaymentServiceError("NO_SUBSCRIPTION", "No subscription to renew", 409)
    }
    subscriptionId = sub.id
    discountPercent = sub.discountPercent
    billingInterval = sub.billingInterval as BillingInterval
    currency = sub.currency
    amountMinor =
      billingInterval === "ANNUAL"
        ? (await db.subscriptionPlan.findUnique({ where: { id: sub.planId } }))!.annualPriceMinor
        : (await db.subscriptionPlan.findUnique({ where: { id: sub.planId } }))!.monthlyPriceMinor
    plan = await db.subscriptionPlan.findUnique({ where: { id: sub.planId } })
  } else {
    if (!input.planId) throw new PaymentServiceError("INVALID_INPUT", "planId is required")
    plan = await db.subscriptionPlan.findUnique({ where: { id: input.planId } })
    if (!plan) throw new PaymentServiceError("PLAN_NOT_FOUND", "Subscription plan not found", 404)
    if (plan.status !== "ACTIVE") {
      throw new PaymentServiceError("PLAN_NOT_ASSIGNABLE", `Plan ${plan.code} is not ACTIVE`, 409)
    }
    currency = plan.currency
    amountMinor = billingInterval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor
    const existing = await db.institutionSubscription.findUnique({
      where: { institutionId: input.institutionId },
    })
    if (existing) {
      discountPercent = existing.discountPercent
      subscriptionId = existing.id
    }
  }

  if (!plan) throw new PaymentServiceError("PLAN_NOT_FOUND", "Subscription plan not found", 404)
  if (amountMinor <= 0) {
    throw new PaymentServiceError(
      "PRICE_NOT_CONFIGURED",
      `Plan ${plan.code} has no price configured for the ${billingInterval} interval — the platform operator must set pricing before checkout`,
      409,
    )
  }

  // The CHARGED amount matches the invoice total (base - discount + tax).
  const gst = await getPlatformBillingConfig()
  const totals = computeInvoiceTotals(amountMinor, discountPercent, gst)
  const chargeAmount = totals.totalMinor

  const payment = await db.payment.create({
    data: {
      institutionId: input.institutionId,
      subscriptionId,
      provider: gateway.name,
      amountMinor: chargeAmount,
      currency,
      status: "CREATED",
      rawOrder: JSON.stringify({ phase: "checkout_requested", planId: plan.id, billingInterval, baseAmountMinor: amountMinor, totals }),
    },
  })

  const order = await gateway.createOrder({
    amountMinor: chargeAmount,
    currency,
    receipt: payment.id,
    notes: { institutionId: input.institutionId, planCode: plan.code },
  })

  const stored = await db.payment.update({
    where: { id: payment.id },
    data: {
      providerOrderId: order.orderId,
      idempotencyKey: order.orderId,
      rawOrder: JSON.stringify({ phase: "order_created", request: { amountMinor: chargeAmount, currency }, response: order.rawResponse }),
    },
  })

  let checkout
  if (gateway.name === "RAZORPAY") {
    checkout = razorpayCheckoutInfo({ orderId: order.orderId, amountMinor: chargeAmount, currency })
  } else {
    const raw = order.rawResponse as { url?: string }
    if (!raw.url) throw new PaymentServiceError("GATEWAY_ORDER_FAILED", "Stripe checkout session returned no URL")
    checkout = stripeCheckoutInfo({ orderId: order.orderId, amountMinor: chargeAmount, currency, checkoutUrl: raw.url })
  }

  return { payment: stored, checkout }
}

// ---- checkout verification (server-side signature — never the browser) ------------------

export async function verifyCheckoutPayment(params: {
  paymentId: string
  providerOrderId: string
  providerPaymentId: string
  signature: string
}) {
  const payment = await db.payment.findUnique({ where: { id: params.paymentId } })
  if (!payment) throw new PaymentServiceError("PAYMENT_NOT_FOUND", "Payment not found", 404)

  const gateway = getGateway(payment.provider)
  if (!gateway) throw new PaymentServiceError("UNKNOWN_PROVIDER", `Unknown provider: ${payment.provider}`)

  // The verified order MUST be the one we created for THIS payment.
  if (payment.providerOrderId !== params.providerOrderId) {
    throw new PaymentServiceError("ORDER_MISMATCH", "Gateway order does not match this payment", 400)
  }

  // Stripe verification is server-side session retrieval (no signature).
  const result = await gateway.verifyCheckout({
    orderId: params.providerOrderId,
    paymentId: params.providerPaymentId,
    signature: params.signature,
  })

  if (!result.valid) {
    await db.payment.update({
      where: { id: payment.id },
      data: {
        status: payment.status === "CREATED" ? "FAILED" : payment.status,
        failureReason: "Checkout signature verification failed",
        rawVerify: JSON.stringify({ phase: "verify_failed", ...params }),
      },
    })
    throw new PaymentServiceError(
      "SIGNATURE_INVALID",
      "Payment signature verification failed — the subscription has NOT been activated. " +
        "Only signature-verified payments (or provider webhooks) can activate a subscription.",
      400,
    )
  }

  const fulfilled = await markPaymentPaidAndFulfil(payment.id, {
    providerPaymentId: params.providerPaymentId,
    source: "checkout_verify",
    rawSnapshot: JSON.stringify({ phase: "verify_succeeded", ...params, gatewayRaw: result.raw ?? null }),
  })
  return fulfilled
}

// ---- fulfilment (idempotent) ---------------------------------------------------------------

export async function markPaymentPaidAndFulfil(
  paymentId: string,
  opts: {
    providerPaymentId?: string | null
    source: "checkout_verify" | "webhook" | "manual"
    rawSnapshot?: string | null
  },
) {
  return db.$transaction(
    async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId } })
    if (!payment) throw new PaymentServiceError("PAYMENT_NOT_FOUND", "Payment not found", 404)

    // Idempotency: an already-PAID payment is never fulfilled twice.
    if (payment.status === "PAID" || payment.status === "REFUNDED" || payment.status === "PARTIALLY_REFUNDED") {
      return { payment, alreadyProcessed: true, subscriptionId: payment.subscriptionId }
    }

    const updated = await tx.payment.update({
      where: { id: paymentId },
      data: {
        status: "PAID",
        providerPaymentId: opts.providerPaymentId ?? payment.providerPaymentId,
        verifiedAt: opts.source === "checkout_verify" ? new Date() : payment.verifiedAt,
        webhookProcessedAt: opts.source === "webhook" ? new Date() : payment.webhookProcessedAt,
        ...(opts.rawSnapshot ? { rawVerify: opts.rawSnapshot } : {}),
      },
    })

    // ---- activate / renew the subscription ------------------------------------
    let subscription = payment.subscriptionId
      ? await tx.institutionSubscription.findUnique({ where: { id: payment.subscriptionId } })
      : null

    let rawOrder: { planId?: string; billingInterval?: string } = {}
    try {
      rawOrder = payment.rawOrder ? JSON.parse(payment.rawOrder) : {}
    } catch {
      rawOrder = {}
    }

    if (subscription) {
      // Renewal (or paid plan change) — renewSubscriptionLocal re-snapshots
      // terms INSIDE this transaction (no nested db.$transaction — that
      // deadlocks the outer one against the connection pool).
      subscription = await renewSubscriptionLocal(tx, subscription.id)
    } else if (rawOrder.planId) {
      // First purchase — assign the plan as a PAID subscription (no trial).
      subscription = await assignSubscriptionLocal(tx, payment.institutionId, rawOrder.planId, rawOrder.billingInterval as BillingInterval)
    }

    // ---- invoice (always for a PAID payment) -----------------------------------
    if (subscription) {
      const gst = await getPlatformBillingConfig()
      const totals = computeInvoiceTotals(subscription.baseAmountMinor, subscription.discountPercent, gst)
      const invoice = await tx.invoice.findFirst({ where: { paymentId: payment.id } })
      if (!invoice) {
        const createdInvoice = await tx.invoice.create({
          data: {
            number: await allocateInvoiceNumber(gst.invoicePrefix),
            institutionId: payment.institutionId,
            subscriptionId: subscription.id,
            paymentId: payment.id,
            planCode: subscription.planCode,
            planName: subscription.planName,
            billingInterval: subscription.billingInterval,
            periodStart: subscription.currentPeriodStart,
            periodEnd: subscription.currentPeriodEnd,
            baseAmountMinor: payment.amountMinor - totals.taxAmountMinor, // net charged base
            discountMinor: totals.discountMinor,
            taxRateBps: totals.taxRateBps,
            taxAmountMinor: totals.taxAmountMinor,
            totalMinor: payment.amountMinor,
            currency: payment.currency,
            status: "PAID",
            paidAt: new Date(),
            institutionName: (await tx.institution.findUnique({ where: { id: payment.institutionId } }))!.name,
            billingAddress: await billingAddressSnapshot(tx, payment.institutionId),
            gstin: await gstinSnapshot(tx, payment.institutionId),
            paymentRef: opts.providerPaymentId ?? payment.id,
          },
        })
        // Link payment -> invoice (one invoice per payment; refunds follow it).
        await tx.payment.update({ where: { id: payment.id }, data: { invoiceId: createdInvoice.id } })
      }
    }

    return { payment: updated, alreadyProcessed: false, subscriptionId: subscription?.id ?? null }
    },
    // The pipeline issues several dependent queries (renewal + invoice
    // allocation + snapshots); give interactive transactions comfortable room.
    { timeout: 20_000 },
  )
}

// Local (transaction-scoped) helpers — reuse the audited services' logic via
// direct writes so the payment pipeline stays atomic.
async function renewSubscriptionLocal(tx: any, subscriptionId: string) {
  const sub = await tx.institutionSubscription.findUnique({ where: { id: subscriptionId } })

  // PHASE 9 (WP-5, disclosed exception): a scheduled downgrade that has come
  // due is applied at renewal — identical semantics to renewSubscription. The
  // scheduled amount is the agreed commercial term; if the scheduled plan is
  // gone/inactive the change is skipped and the envelope cleared.
  const pending = resolvePendingPlanChange(sub)
  let effectivePlanId = sub.planId
  let pendingAmountMinor: number | null = null
  let pendingInterval: BillingInterval | null = null
  if (pending) {
    const pendingPlan = await tx.subscriptionPlan.findUnique({ where: { id: pending.planId } })
    if (pendingPlan && pendingPlan.status === "ACTIVE") {
      effectivePlanId = pendingPlan.id
      pendingAmountMinor = pending.baseAmountMinor
      pendingInterval = pending.billingInterval
    } else {
      await tx.subscriptionHistory.create({
        data: {
          subscriptionId,
          institutionId: sub.institutionId,
          actorUserId: null,
          changeType: "PENDING_CHANGE_SKIPPED",
          details: JSON.stringify({
            scheduledPlanCode: pending.planCode,
            reason: !pendingPlan ? "scheduled plan no longer exists" : `scheduled plan is ${pendingPlan.status}`,
          }),
        },
      })
    }
  }

  const plan = await tx.subscriptionPlan.findUnique({ where: { id: effectivePlanId } })
  const intervalMonths = pendingInterval
    ? pendingInterval === "ANNUAL" ? 12 : 1
    : sub.billingInterval === "ANNUAL" ? 12 : 1
  const baseFrom = sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : new Date()
  const periodEnd = new Date(baseFrom)
  periodEnd.setMonth(periodEnd.getMonth() + intervalMonths)

  let pendingNotesText: string | null = null
  try {
    const parsed = sub.notes ? JSON.parse(sub.notes) : null
    if (parsed && typeof parsed === "object" && typeof parsed.text === "string") pendingNotesText = parsed.text
  } catch {
    pendingNotesText = sub.notes
  }

  const updated = await tx.institutionSubscription.update({
    where: { id: subscriptionId },
    data: {
      status: "ACTIVE",
      currentPeriodStart: baseFrom,
      currentPeriodEnd: periodEnd,
      baseAmountMinor: pendingAmountMinor ?? (sub.billingInterval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor),
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      currency: plan.currency,
      expiredAt: null,
      cancelledAt: null,
      notes: pendingNotesText ?? null, // pending envelope consumed
    },
  })
  await tx.subscriptionHistory.create({
    data: {
      subscriptionId,
      institutionId: sub.institutionId,
      actorUserId: null,
      changeType:
        pendingAmountMinor !== null && pendingAmountMinor < sub.baseAmountMinor
          ? "DOWNGRADED"
          : pendingAmountMinor !== null && pendingAmountMinor > sub.baseAmountMinor
            ? "UPGRADED"
            : pendingAmountMinor !== null
              ? "PLAN_CHANGED"
              : "RENEWED",
      previousStatus: sub.status,
      newStatus: "ACTIVE",
      previousPlanCode: sub.planCode,
      newPlanCode: plan.code,
      details: JSON.stringify({
        via: "payment_pipeline",
        ...(pendingAmountMinor !== null ? { scheduledFor: pending!.scheduledAt, appliedAmountMinor: pendingAmountMinor } : {}),
      }),
    },
  })
  return updated
}

async function assignSubscriptionLocal(
  tx: any,
  institutionId: string,
  planId: string,
  billingInterval: BillingInterval,
) {
  const plan = await tx.subscriptionPlan.findUnique({ where: { id: planId } })
  const now = new Date()
  const periodEnd = new Date(now)
  periodEnd.setMonth(periodEnd.getMonth() + (billingInterval === "ANNUAL" ? 12 : 1))

  const sub = await tx.institutionSubscription.create({
    data: {
      institutionId,
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      billingInterval,
      currency: plan.currency,
      baseAmountMinor: billingInterval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor,
      status: "ACTIVE",
      startedAt: now,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
    },
  })
  await tx.subscriptionHistory.create({
    data: {
      subscriptionId: sub.id,
      institutionId,
      actorUserId: null,
      changeType: "ASSIGNED",
      newStatus: "ACTIVE",
      newPlanCode: plan.code,
      details: JSON.stringify({ via: "payment_pipeline", billingInterval }),
    },
  })
  return sub
}

async function allocateInvoiceNumber(prefix: string): Promise<string> {
  const year = new Date().getFullYear()
  for (let attempt = 0; attempt < 25; attempt++) {
    const last = await db.invoice.findFirst({
      where: { number: { startsWith: `${prefix}-${year}-` } },
      orderBy: { number: "desc" },
      select: { number: true },
    })
    const seq = (last ? Number(last.number.split("-")[2]) : 0) + 1 + attempt
    const candidate = `${prefix}-${year}-${String(seq).padStart(6, "0")}`
    if (!(await db.invoice.findUnique({ where: { number: candidate } }))) return candidate
  }
  throw new PaymentServiceError("INVOICE_NUMBER_EXHAUSTED", "Could not allocate an invoice number", 500)
}

async function billingAddressSnapshot(tx: any, institutionId: string) {
  const institution = await tx.institution.findUnique({ where: { id: institutionId } })
  const profile = await tx.billingProfile.findUnique({ where: { institutionId } })
  return JSON.stringify({
    billingName: profile?.billingName ?? institution?.name ?? "",
    addressLine1: profile?.addressLine1 ?? institution?.address ?? null,
    addressLine2: profile?.addressLine2 ?? null,
    city: profile?.city ?? null,
    state: profile?.state ?? null,
    postalCode: profile?.postalCode ?? null,
    country: profile?.country ?? "IN",
    phone: profile?.phone ?? institution?.phone ?? null,
    email: profile?.billingEmail ?? institution?.email ?? null,
  })
}

async function gstinSnapshot(tx: any, institutionId: string) {
  const profile = await tx.billingProfile.findUnique({ where: { institutionId } })
  return profile && !profile.taxExempt ? profile.gstin : null
}

// ---- manual payments (Super Admin, offline collection) ------------------------------------

export async function recordManualPayment(params: {
  institutionId: string
  subscriptionId?: string | null
  planId?: string | null
  billingInterval?: BillingInterval
  amountMinor: number
  currency?: string
  reference: string
  note?: string | null
  actor: { id: string }
  req?: Request
}) {
  if (params.amountMinor <= 0) {
    throw new PaymentServiceError("INVALID_INPUT", "amountMinor must be positive")
  }
  const payment = await db.payment.create({
    data: {
      institutionId: params.institutionId,
      subscriptionId: params.subscriptionId ?? null,
      provider: "MANUAL",
      amountMinor: params.amountMinor,
      currency: params.currency ?? "INR",
      status: "PENDING",
      providerPaymentId: params.reference,
      idempotencyKey: `manual:${params.actor.id}:${Date.now()}`,
      rawOrder: JSON.stringify({ phase: "manual", note: params.note ?? null, reference: params.reference, planId: params.planId ?? null, billingInterval: params.billingInterval ?? null }),
    },
  })

  await logTenantAudit({
    institutionId: params.institutionId,
    actorUserId: params.actor.id,
    action: TENANT_AUDIT_ACTIONS.PAYMENT_RECORDED,
    entityType: "Payment",
    entityId: payment.id,
    newValue: {
      provider: "MANUAL",
      amountMinor: params.amountMinor,
      currency: payment.currency,
      reference: params.reference,
      note: params.note ?? null,
    },
    ...(params.req ? requestMeta(params.req) : {}),
  })

  const fulfilled = await markPaymentPaidAndFulfil(payment.id, {
    providerPaymentId: params.reference,
    source: "manual",
  })

  await recordSubscriptionNotification(params.institutionId, fulfilled.subscriptionId, "PAYMENT_SUCCESSFUL", {
    amountMinor: params.amountMinor,
    paymentRef: params.reference,
  })

  return fulfilled
}

// ---- refunds (recorded — never invented) ---------------------------------------------------

export async function recordRefund(params: {
  paymentId: string
  amountMinor?: number | null
  reason?: string | null
  providerRefundId?: string | null
  actor?: { id: string } | null
  req?: Request
}) {
  const payment = await db.payment.findUnique({ where: { id: params.paymentId } })
  if (!payment) throw new PaymentServiceError("PAYMENT_NOT_FOUND", "Payment not found", 404)
  if (payment.status !== "PAID" && payment.status !== "PARTIALLY_REFUNDED") {
    throw new PaymentServiceError("NOT_REFUNDABLE", `Payment is ${payment.status} — only paid payments can be refunded`, 409)
  }

  const total = params.amountMinor ?? payment.amountMinor
  if (total <= 0 || total > payment.amountMinor - payment.refundedMinor) {
    throw new PaymentServiceError(
      "INVALID_REFUND_AMOUNT",
      `Refund must be between 1 and ${payment.amountMinor - payment.refundedMinor} (unrefunded minor units)`,
    )
  }

  const refundedMinor = payment.refundedMinor + total
  const fullyRefunded = refundedMinor >= payment.amountMinor
  const updated = await db.payment.update({
    where: { id: params.paymentId },
    data: {
      refundedMinor,
      refundReason: params.reason ?? payment.refundReason,
      providerRefundId: params.providerRefundId ?? payment.providerRefundId,
      status: fullyRefunded ? "REFUNDED" : "PARTIALLY_REFUNDED",
    },
  })

  // Keep the invoice aligned with the payment state.
  if (payment.invoiceId) {
    await db.invoice.update({
      where: { id: payment.invoiceId },
      data: { status: fullyRefunded ? "REFUNDED" : "PAID" },
    })
  }

  await logTenantAudit({
    institutionId: payment.institutionId,
    actorUserId: params.actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.PAYMENT_REFUND_RECORDED,
    entityType: "Payment",
    entityId: params.paymentId,
    oldValue: { status: payment.status, refundedMinor: payment.refundedMinor },
    newValue: {
      status: updated.status,
      refundedMinor,
      refundAmountMinor: total,
      reason: params.reason ?? null,
      providerRefundId: params.providerRefundId ?? null,
    },
    ...(params.req ? requestMeta(params.req) : {}),
  })

  return updated
}

// ---- webhook processing (signature + duplicate/replay safe) ----------------------------------

export type WebhookOutcome = {
  httpStatus: number
  result: "PROCESSED" | "DUPLICATE" | "SIGNATURE_INVALID" | "PAYMENT_NOT_FOUND" | "IGNORED_EVENT"
  detail?: string
}

export async function processWebhook(provider: string, rawBody: string, signature: string | null): Promise<WebhookOutcome> {
  const gateway = getGateway(provider)
  if (!gateway) {
    return { httpStatus: 400, result: "IGNORED_EVENT", detail: "Unknown provider" }
  }

  // 1. Signature FIRST — an unsigned/spoofed webhook is rejected outright.
  if (!gateway.verifyWebhookSignature(rawBody, signature)) {
    await db.paymentWebhookEvent.create({
      data: {
        provider: gateway.name,
        eventId: `invalid-signature:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`,
        eventType: null,
        signatureValid: false,
        payload: rawBody.slice(0, 10000),
        processingError: "Webhook signature verification failed",
      },
    }).catch(() => null)
    await logTenantAudit({
      institutionId: await platformAuditInstitutionId(),
      actorUserId: null,
      action: TENANT_AUDIT_ACTIONS.PAYMENT_SIGNATURE_REJECTED,
      entityType: "PaymentWebhookEvent",
      entityId: gateway.name,
      newValue: { provider: gateway.name, reason: "invalid signature" },
    })
    return { httpStatus: 400, result: "SIGNATURE_INVALID", detail: "Webhook signature verification failed" }
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return { httpStatus: 400, result: "IGNORED_EVENT", detail: "Malformed JSON body" }
  }

  const event = gateway.extractWebhookEvent(payload)

  // 2. Duplicate delivery protection — unique (provider, eventId).
  try {
    await db.paymentWebhookEvent.create({
      data: {
        provider: gateway.name,
        eventId: event.eventId,
        eventType: event.eventType,
        signatureValid: true,
        payload: rawBody.slice(0, 10000),
      },
    })
  } catch {
    // Unique violation => already received (replay/duplicate) — acknowledge.
    return { httpStatus: 200, result: "DUPLICATE", detail: `Event ${event.eventId} already received` }
  }

  // 3. Resolve our Payment row.
  const payment = event.orderId
    ? await db.payment.findUnique({ where: { idempotencyKey: event.orderId } })
    : null
  if (!payment) {
    await db.paymentWebhookEvent.update({
      where: { provider_eventId: { provider: gateway.name, eventId: event.eventId } },
      data: { processedAt: new Date(), processingError: "Payment not found for this webhook event" },
    })
    // Acknowledge so the provider stops retrying — record kept for reconciliation.
    return { httpStatus: 200, result: "PAYMENT_NOT_FOUND" }
  }

  // 4. Apply the event (idempotently).
  if (event.paymentStatus === "PAID") {
    const fulfilled = await markPaymentPaidAndFulfil(payment.id, {
      providerPaymentId: event.paymentId,
      source: "webhook",
      rawSnapshot: rawBody.slice(0, 10000),
    })
    await recordSubscriptionNotification(payment.institutionId, fulfilled.subscriptionId, "PAYMENT_SUCCESSFUL", {
      amountMinor: payment.amountMinor,
      paymentRef: event.paymentId,
    })
  } else if (event.paymentStatus === "FAILED") {
    if (payment.status === "CREATED" || payment.status === "PENDING") {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED", failureReason: event.failureReason ?? "Gateway reported failure", rawWebhook: rawBody.slice(0, 10000) },
      })
      await recordSubscriptionNotification(payment.institutionId, payment.subscriptionId, "PAYMENT_FAILED", {
        amountMinor: payment.amountMinor,
        reason: event.failureReason ?? null,
      })
      // PHASE 9 (WP-5, disclosed exception) — dunning hook: a failed renewal
      // payment on an ACTIVE subscription starts the dunning clock
      // (ACTIVE → PAST_DUE; the sweep expires it after PAST_DUE_GRACE_DAYS
      // without payment; a later successful payment restores ACTIVE).
      if (payment.subscriptionId) {
        const sub = await db.institutionSubscription.findUnique({
          where: { id: payment.subscriptionId },
          select: { id: true, status: true },
        })
        if (sub && sub.status === "ACTIVE") {
          await transitionSubscriptionStatus(sub.id, "PAST_DUE", {
            actor: null,
            reason: `Payment failed (${event.eventType ?? "gateway failure"}) — dunning started`,
          })
        }
      }
    }
  } else if (event.paymentStatus === "REFUNDED" && event.refundId) {
    await recordRefund({
      paymentId: payment.id,
      reason: "Gateway webhook refund",
      providerRefundId: event.refundId,
      actor: null, // system (webhook) action
    }).catch(() => null)
  }
  // UNKNOWN events: recorded (step 2) but no state change — safe default.

  await db.paymentWebhookEvent.update({
    where: { provider_eventId: { provider: gateway.name, eventId: event.eventId } },
    data: { processedAt: new Date(), paymentId: payment.id },
  })
  await logTenantAudit({
    institutionId: payment.institutionId,
    actorUserId: null,
    action: TENANT_AUDIT_ACTIONS.PAYMENT_WEBHOOK_PROCESSED,
    entityType: "Payment",
    entityId: payment.id,
    newValue: { provider: gateway.name, eventType: event.eventType, eventId: event.eventId },
  })

  return { httpStatus: 200, result: "PROCESSED" }
}
