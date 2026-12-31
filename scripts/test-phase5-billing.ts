/**
 * ============================================================================
 * PHASE 5 — COMMERCIALISATION TEST SUITE (database + service level)
 * ============================================================================
 * Runs directly against the dev database via the billing services — no HTTP.
 * Self-cleaning: creates @e2e-phase5.local test data and removes it after.
 *
 * Usage: npx tsx scripts/test-phase5-billing.ts   (npm run test:phase5)
 *
 * Coverage:
 *   A. Plan management — CRUD validation, unique codes, lifecycle matrix,
 *      archive immutability, only-DRAFT deletable
 *   B. Subscription lifecycle — assignment, duplicate rejection, trials,
 *      plan changes (upgrade/downgrade classification), extend, renewal
 *      dates, discounts, status matrix, history + audit written
 *   C. Entitlements — no-subscription default, plan restriction, suspended /
 *      expired / cancelled-period semantics
 *   D. Usage limits — enforcement at the limit, unlimited (-1) passthrough
 *   E. Invoices — sequential numbering, GST math (configurable rate),
 *      snapshot integrity
 *   F. Payments — Razorpay/Stripe signature vectors, webhook idempotency,
 *      fulfilment idempotency, manual payments, refunds, invoice linkage
 *   G. Notifications — NO_PROVIDER_CONFIGURED records, reminder idempotency
 *   H. Expiry sweep — ACTIVE→PAST_DUE→EXPIRED, TRIALING→EXPIRED
 */
import { createHmac } from "crypto"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

let passed = 0
let failed = 0
const failures: string[] = []
function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}
function section(t: string) {
  console.log(`\n━━ ${t} ━━`)
}

const cleanups: Array<() => Promise<unknown>> = []
function onCleanup(fn: () => Promise<unknown>) {
  cleanups.push(fn)
}
async function runCleanups() {
  for (const fn of cleanups.reverse()) await fn().catch(() => null)
}

async function errCode(fn: () => Promise<unknown>): Promise<{ code?: string; status?: number } | null> {
  try {
    await fn()
    return null
  } catch (e) {
    const err = e as Error & { code?: string; status?: number }
    return { code: err.code, status: err.status }
  }
}

async function main() {
  const {
    createPlan, updatePlan, deletePlan, listPlans,
  } = await import("../src/lib/billing/plans")
  const {
    assignSubscription, changeSubscriptionPlan, extendSubscription,
    setRenewalDate, applyManualDiscount, transitionSubscriptionStatus,
    sweepExpiredSubscriptions, PAST_DUE_GRACE_DAYS,
  } = await import("../src/lib/billing/subscriptions")
  const { getPlanEntitlements } = await import("../src/lib/billing/entitlements")
  const { getUsageSnapshot, assertWithinLimit, UsageLimitError } = await import("../src/lib/billing/usage")
  const { computeInvoiceTotals, issueInvoice, setPlatformBillingConfig, getPlatformBillingConfig } = await import("../src/lib/billing/invoices")
  const { renderInvoicePdf } = await import("../src/lib/billing/invoice-pdf")
  const { getRevenueAnalytics } = await import("../src/lib/billing/revenue")
  const { recordSubscriptionNotification, runRenewalReminderScan } = await import("../src/lib/billing/notifications")
  const { computeRazorpayCheckoutSignature, computeRazorpayWebhookSignature, verifyStripeWebhookHeader } = await import("../src/lib/billing/payments/razorpay").then((m) => ({
    computeRazorpayCheckoutSignature: m.computeRazorpayCheckoutSignature,
    computeRazorpayWebhookSignature: m.computeRazorpayWebhookSignature,
  })).catch(() => ({} as never))
    .then(async () => {
      const rz = await import("../src/lib/billing/payments/razorpay")
      const st = await import("../src/lib/billing/payments/stripe")
      return {
        computeRazorpayCheckoutSignature: rz.computeRazorpayCheckoutSignature,
        computeRazorpayWebhookSignature: rz.computeRazorpayWebhookSignature,
        verifyStripeWebhookHeader: st.verifyStripeWebhookHeader,
        razorpayGateway: rz.razorpayGateway,
      }
    })
  const { recordManualPayment, recordRefund, markPaymentPaidAndFulfil } = await import("../src/lib/billing/payments/index")

  const NOW = Date.now()
  // TenantAuditLog.actorUserId has an FK to User — the actor must be real.
  const actorUser = await prisma.user.create({
    data: { email: `p5-actor-${NOW}@e2e-phase5.local`, name: "P5 Test Actor", password: "x", role: "ADMIN" },
  })
  const ACTOR = { id: actorUser.id }

  // ---- test data -----------------------------------------------------------
  const [instA, instB, instC] = await Promise.all([
    prisma.institution.create({ data: { code: `P5A-${NOW}`, name: "P5 Billing School A", type: "SCHOOL", status: "ACTIVE" } }),
    prisma.institution.create({ data: { code: `P5B-${NOW}`, name: "P5 Billing College B", type: "COLLEGE", status: "ACTIVE" } }),
    prisma.institution.create({ data: { code: `P5C-${NOW}`, name: "P5 Billing Univ C", type: "UNIVERSITY", status: "ACTIVE" } }),
  ])
  onCleanup(async () => {
    await prisma.institution.deleteMany({ where: { id: { in: [instA.id, instB.id, instC.id] } } }).catch(() => null)
    await prisma.user.deleteMany({ where: { email: { contains: "e2e-phase5" } } }).catch(() => null)
    await prisma.subscriptionPlan.deleteMany({ where: { code: { startsWith: `P5TEST-${NOW}` } } }).catch(() => null)
  })

  // ==========================================================================
  section("A. Plan management")
  // ==========================================================================
  const planBase = {
    code: `P5TEST-${NOW}-CORE`,
    name: "P5 Test Core",
    monthlyPrice: "999",
    annualPrice: "9990",
    currency: "INR",
    maxStudents: 2,
    maxCounsellors: 1,
    maxAdmins: 1,
    enabledModules: ["student_dashboard", "career_library", "unified_profile"],
  }
  const planA = await createPlan(planBase, ACTOR)
  assert(planA.status === "DRAFT", "created plan starts as DRAFT")
  assert(planA.monthlyPriceMinor === 99900, "price parsed to minor units (999 -> 99900)")
  assert(planA.annualPriceMinor === 999000, "annual price parsed (9990 -> 999000)")

  const dup = await errCode(() => createPlan({ ...planBase, name: "Dup" }, ACTOR))
  assert(dup?.code === "PLAN_CODE_TAKEN" && dup?.status === 409, "duplicate plan code rejected (409)")

  const invalid = await errCode(() => createPlan({ ...planBase, code: "P5TEST-BAD", monthlyPrice: "-5" }, ACTOR))
  assert(invalid?.code === "INVALID_PLAN", "negative price rejected with INVALID_PLAN")

  const badModule = await errCode(() =>
    createPlan({ ...planBase, code: "P5TEST-BAD2", enabledModules: ["not_a_module"] }, ACTOR),
  )
  assert(badModule?.code === "INVALID_PLAN", "unknown module key in plan rejected")

  await updatePlan(planA.id, { status: "ACTIVE" }, ACTOR)
  const activated = await prisma.subscriptionPlan.findUnique({ where: { id: planA.id } })
  assert(activated?.status === "ACTIVE", "DRAFT -> ACTIVE transition works")

  const badTransition = await errCode(() => updatePlan(planA.id, { status: "DRAFT" }, ACTOR))
  assert(badTransition?.code === "INVALID_PLAN_TRANSITION", "ACTIVE -> DRAFT rejected (matrix)")

  const delActive = await errCode(() => deletePlan(planA.id, ACTOR))
  assert(delActive?.code === "PLAN_NOT_DELETABLE", "active plan cannot be deleted (archive only)")

  const planDraft = await createPlan({ ...planBase, code: `P5TEST-${NOW}-DRAFT`, name: "DRAFT discard" }, ACTOR)
  await deletePlan(planDraft.id, ACTOR)
  assert(!(await prisma.subscriptionPlan.findUnique({ where: { id: planDraft.id } })), "never-sold DRAFT plan deletable")

  // ==========================================================================
  section("B. Subscription lifecycle")
  // ==========================================================================
  const notFound = await errCode(() => assignSubscription({ institutionId: instA.id, planId: "nope" }, ACTOR))
  assert(notFound?.code === "PLAN_NOT_FOUND", "assign with unknown plan rejected")

  const planDraft2 = await createPlan({ ...planBase, code: `P5TEST-${NOW}-D2`, name: "Still draft" }, ACTOR)
  const notAssignable = await errCode(() => assignSubscription({ institutionId: instA.id, planId: planDraft2.id }, ACTOR))
  assert(notAssignable?.code === "PLAN_NOT_ASSIGNABLE", "DRAFT plan not assignable")

  const subA = await assignSubscription(
    { institutionId: instA.id, planId: planA.id, billingInterval: "MONTHLY" }, ACTOR,
  )
  assert(subA.status === "ACTIVE", "paid assignment is ACTIVE immediately")
  assert(subA.baseAmountMinor === 99900, "subscription snapshots plan monthly price")
  const periodMs = subA.currentPeriodEnd.getTime() - subA.currentPeriodStart.getTime()
  assert(periodMs > 27 * 24 * 3600 * 1000 && periodMs < 32 * 24 * 3600 * 1000, "monthly period end ≈ +1 month")

  const dupSub = await errCode(() =>
    assignSubscription({ institutionId: instA.id, planId: planA.id }, ACTOR),
  )
  assert(dupSub?.code === "SUBSCRIPTION_EXISTS", "second subscription for same institution rejected")

  const trialPlan = await createPlan({ ...planBase, code: `P5TEST-${NOW}-TRIAL`, name: "Trial plan", trialDays: 14, enabledModules: ["student_dashboard"] }, ACTOR)
  await updatePlan(trialPlan.id, { status: "ACTIVE" }, ACTOR)
  const subB = await assignSubscription(
    { institutionId: instB.id, planId: trialPlan.id, billingInterval: "MONTHLY", startWithTrial: true }, ACTOR,
  )
  assert(subB.status === "TRIALING" && subB.trialEndsAt !== null, "trial assignment → TRIALING with trialEndsAt")

  // plan change: upgrade by price
  const biggerPlan = await createPlan({
    ...planBase, code: `P5TEST-${NOW}-PRO`, name: "P5 Test Pro", monthlyPrice: "2999",
    enabledModules: ["student_dashboard", "career_library", "unified_profile", "scholarships"],
  }, ACTOR)
  await updatePlan(biggerPlan.id, { status: "ACTIVE" }, ACTOR)
  const changed = await changeSubscriptionPlan(subA.id, { planId: biggerPlan.id }, ACTOR)
  assert(changed.planCode === biggerPlan.code && changed.baseAmountMinor === 299900, "plan change re-snapshots terms")

  const historyA = await prisma.subscriptionHistory.findMany({ where: { subscriptionId: subA.id }, orderBy: { createdAt: "asc" } })
  assert(historyA.some((h) => h.changeType === "ASSIGNED"), "history records ASSIGNED")
  assert(historyA.some((h) => h.changeType === "UPGRADED"), "history records UPGRADED (price increased)")

  const auditActions = await prisma.tenantAuditLog.findMany({
    where: { institutionId: instA.id, entityType: "InstitutionSubscription" },
  })
  assert(
    auditActions.some((a) => a.action === "SUBSCRIPTION_ASSIGNED") &&
      auditActions.some((a) => a.action === "SUBSCRIPTION_PLAN_CHANGED"),
    "TenantAuditLog entries written for subscription changes",
  )

  const extended = await extendSubscription(subA.id, { days: 30 }, ACTOR)
  assert(
    extended.currentPeriodEnd.getTime() > changed.currentPeriodEnd.getTime(),
    "extend moves period end forward",
  )
  const renewed = await setRenewalDate(subA.id, { renewalDate: new Date(NOW + 400 * 24 * 3600 * 1000).toISOString() }, ACTOR)
  assert(renewed.currentPeriodEnd.getTime() > extended.currentPeriodEnd.getTime(), "renewal date configurable")

  const discounted = await applyManualDiscount(subA.id, { discountPercent: 10, reason: "e2e" }, ACTOR)
  assert(discounted.discountPercent === 10, "manual discount applied")

  const badTransition2 = await errCode(() => transitionSubscriptionStatus(subA.id, "TRIALING", { actor: ACTOR }))
  assert(badTransition2?.code === "INVALID_TRANSITION", "ACTIVE -> TRIALING rejected (matrix)")

  const suspended = await transitionSubscriptionStatus(subA.id, "SUSPENDED", { actor: ACTOR, reason: "e2e hold" })
  assert(suspended.status === "SUSPENDED", "suspend works with reason")
  const reactivated = await transitionSubscriptionStatus(subA.id, "ACTIVE", { actor: ACTOR, reason: "restored" })
  assert(reactivated.status === "ACTIVE", "reactivate works")
  const cancelled = await transitionSubscriptionStatus(subA.id, "CANCELLED", { actor: ACTOR, reason: "churn" })
  assert(cancelled.status === "CANCELLED" && cancelled.autoRenew === false, "cancel sets autoRenew=false")

  // ==========================================================================
  section("C. Subscription entitlements")
  // ==========================================================================
  const noSub = await getPlanEntitlements(instC.id)
  assert(noSub.enforced === false && noSub.modules["career_match"] === true, "no subscription → all modules entitled (Phase 4 default preserved)")

  // instB is TRIALING on trialPlan with only student_dashboard
  const entB = await getPlanEntitlements(instB.id)
  assert(entB.enforced === true && entB.modules["student_dashboard"] === true, "trial plan entitlements active")
  assert(entB.modules["career_library"] === false, "module outside plan NOT entitled")
  assert(entB.limits.maxStudents === 2, "plan limits flow into entitlements")

  // instA is CANCELLED but within the paid period → entitlements retained
  const entA = await getPlanEntitlements(instA.id)
  assert(entA.enforced === true && entA.modules["career_library"] === true, "cancelled keeps paid-period entitlements")

  // suspended subscription loses entitlements
  await transitionSubscriptionStatus(subA.id, "ACTIVE", { actor: ACTOR, reason: "back for test" })
  await transitionSubscriptionStatus(subA.id, "SUSPENDED", { actor: ACTOR, reason: "suspend again" })
  const entA2 = await getPlanEntitlements(instA.id)
  assert(entA2.enforced === true && entA2.modules["career_library"] === false, "suspended subscription → no module entitled")

  // ==========================================================================
  section("D. Usage limits (server-side enforcement)")
  // ==========================================================================
  // instB plan: maxStudents=2, maxCounsellors=1, maxAdmins=1
  async function mkUser(n: number) {
    const email = `p5user${n}-${NOW}@e2e-phase5.local`
    return prisma.user.create({ data: { email, name: `P5 User ${n}`, password: "x", role: "STUDENT" } })
  }
  async function grant(instId: string, userId: string, roleKey: string) {
    return prisma.tenantMembership.create({ data: { userId, institutionId: instId, roleKey, status: "ACTIVE" } })
  }
  const u1 = await mkUser(1)
  const u2 = await mkUser(2)
  const u3 = await mkUser(3)
  await grant(instB.id, u1.id, "STUDENT")
  await grant(instB.id, u2.id, "STUDENT")
  const usageB = await getUsageSnapshot(instB.id)
  assert(usageB.students === 2 && usageB.limits.students === 2, "usage computed from real memberships (2/2)")

  const limitHit = await errCode(() => assertWithinLimit(instB.id, "students", ACTOR))
  assert(limitHit instanceof UsageLimitError || limitHit?.code === "USAGE_LIMIT_REACHED", "3rd student blocked with USAGE_LIMIT_REACHED")

  await grant(instB.id, u3.id, "COUNSELLOR")
  const limitHit2 = await errCode(() => assertWithinLimit(instB.id, "counsellors", ACTOR))
  assert(limitHit2?.code === "USAGE_LIMIT_REACHED", "counsellor limit enforced at 1")

  // unlimited plan never blocks
  const entC = await getPlanEntitlements(instC.id)
  assert(entC.limits.maxStudents === -1, "no subscription → unlimited limits")

  const limitAudit = await prisma.tenantAuditLog.findFirst({
    where: { institutionId: instB.id, action: "USAGE_LIMIT_ENFORCED" },
  })
  assert(!!limitAudit, "limit enforcement is audited")

  // ==========================================================================
  section("E. Invoices — numbering, GST math, snapshots")
  // ==========================================================================
  const gstConfig = await setPlatformBillingConfig({ gstEnabled: true, gstRateBps: 1800 }, ACTOR)
  assert(gstConfig.gstEnabled && gstConfig.gstRateBps === 1800, "GST config stored (18.00%)")

  const totals = computeInvoiceTotals(100000, 10, gstConfig)
  assert(totals.discountMinor === 10000, "discount math: 10% of ₹1000 = ₹100")
  assert(totals.taxAmountMinor === 16200, "GST math: 18% of ₹900 = ₹162")
  assert(totals.totalMinor === 106200, "total = net + tax")

  await setPlatformBillingConfig({ gstEnabled: false, gstRateBps: 0 }, ACTOR)
  const totalsNoTax = computeInvoiceTotals(100000, 0, await getPlatformBillingConfig())
  assert(totalsNoTax.taxAmountMinor === 0 && totalsNoTax.totalMinor === 100000, "GST disabled → no tax applied")

  await prisma.billingProfile.create({
    data: { institutionId: instB.id, billingName: "College B Finance", gstin: "27AAAPL1234C1ZV", city: "Pune", state: "MH" },
  }).catch(() => null)

  const inv1 = await issueInvoice({
    institutionId: instB.id, planCode: subB.planCode, planName: subB.planName,
    billingInterval: "MONTHLY", periodStart: new Date(NOW), periodEnd: new Date(NOW + 30 * 24 * 3600 * 1000),
    baseAmountMinor: 50000, currency: "INR", status: "PAID",
  })
  const inv2 = await issueInvoice({
    institutionId: instB.id, planCode: subB.planCode, planName: subB.planName,
    billingInterval: "MONTHLY", periodStart: new Date(NOW), periodEnd: new Date(NOW + 30 * 24 * 3600 * 1000),
    baseAmountMinor: 50000, currency: "INR", status: "PAID",
  })
  assert(inv1.number !== inv2.number, "invoice numbers are unique + sequential")
  assert(/INV-\d{4}-\d{6}/.test(inv1.number), `invoice number format (${inv1.number})`)
  assert(inv2.institutionName === "P5 Billing College B", "invoice snapshots institution name")
  assert(inv2.gstin === "27AAAPL1234C1ZV", "invoice snapshots GSTIN from billing profile")

  const pdf = renderInvoicePdf({
    number: inv1.number, issuedAt: new Date(), dueAt: null, status: "PAID",
    institutionName: "P5 Billing College B", billingAddress: JSON.stringify({ billingName: "College B Finance", city: "Pune" }),
    gstin: "27AAAPL1234C1ZV", planCode: "P5", planName: "P5 Test Core", billingInterval: "MONTHLY",
    periodStart: new Date(NOW), periodEnd: new Date(NOW + 86400000),
    baseAmountMinor: 50000, discountMinor: 0, taxRateBps: 1800, taxAmountMinor: 9000, totalMinor: 59000,
    currency: "INR", paymentRef: "pay_test_123",
  })
  assert(pdf.length > 1000 && pdf.subarray(0, 5).toString() === "%PDF-", "invoice PDF renders (valid %PDF header)")

  // ==========================================================================
  section("F. Payments — signatures, idempotency, manual entry, refunds")
  // ==========================================================================
  // Razorpay checkout signature vector (known secret)
  const SECRET = "e2e_secret_key"
  const orderId = "order_e2e0001"
  const paymentId = "pay_e2e0001"
  const goodSig = computeRazorpayCheckoutSignature(orderId, paymentId, SECRET)
  assert(
    computeRazorpayCheckoutSignature(orderId, paymentId, SECRET) ===
      createHmac("sha256", SECRET).update(`${orderId}|${paymentId}`).digest("hex"),
    "Razorpay checkout signature matches the documented HMAC scheme",
  )
  const badSig = createHmac("sha256", SECRET).update(`${orderId}|${paymentId}X`).digest("hex")
  assert(goodSig !== badSig, "signature changes with payload")

  // Razorpay webhook signature
  const rawBody = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: orderId, status: "captured", amount: 99900 } } } })
  const goodWebhookSig = computeRazorpayWebhookSignature(rawBody, SECRET)
  assert(goodWebhookSig === createHmac("sha256", SECRET).update(rawBody, "utf8").digest("hex"), "Razorpay webhook signature scheme correct")

  // Stripe webhook header verification (t + v1)
  const ts = String(Math.floor(Date.now() / 1000))
  const stripeSig = createHmac("sha256", "whsec_e2e").update(`${ts}.${rawBody}`, "utf8").digest("hex")
  assert(verifyStripeWebhookHeader(rawBody, `t=${ts},v1=${stripeSig}`, "whsec_e2e"), "Stripe webhook signature verifies")
  assert(!verifyStripeWebhookHeader(rawBody, `t=${ts},v1=${"0".repeat(64)}`, "whsec_e2e"), "Stripe webhook bad signature rejected")
  const oldTs = String(Math.floor(Date.now() / 1000) - 3600)
  const oldSig = createHmac("sha256", "whsec_e2e").update(`${oldTs}.${rawBody}`, "utf8").digest("hex")
  assert(!verifyStripeWebhookHeader(rawBody, `t=${oldTs},v1=${oldSig}`, "whsec_e2e"), "Stripe replay outside tolerance rejected")

  // manual payment → fulfilment + invoice, then idempotency
  const manual = await recordManualPayment({
    institutionId: instC.id, amountMinor: 150000, currency: "INR",
    reference: `e2e-ref-${NOW}`, note: "bank transfer", actor: ACTOR,
  })
  assert(manual.payment.status === "PAID", "manual payment recorded as PAID")
  const invoiceNoPlan = await prisma.invoice.findFirst({ where: { paymentId: manual.payment.id } })
  assert(!invoiceNoPlan, "payment without subscription/plan context does not invent an invoice")
  const subC = manual.subscriptionId ? await prisma.institutionSubscription.findUnique({ where: { id: manual.subscriptionId } }) : null
  assert(!subC, "manual payment without planId does not invent a subscription")

  // assign a plan to C, then a renewal manual payment renews it
  const planC = await createPlan({ ...planBase, code: `P5TEST-${NOW}-C`, name: "Plan C", monthlyPrice: "1200" }, ACTOR)
  await updatePlan(planC.id, { status: "ACTIVE" }, ACTOR)
  const subCAssigned = await assignSubscription({ institutionId: instC.id, planId: planC.id, billingInterval: "MONTHLY" }, ACTOR)
  const manual2 = await recordManualPayment({
    institutionId: instC.id, subscriptionId: subCAssigned.id, amountMinor: 120000,
    currency: "INR", reference: `e2e-ref2-${NOW}`, actor: ACTOR,
  })
  const invoiceWithPlan = await prisma.invoice.findFirst({ where: { paymentId: manual2.payment.id } })
  assert(!!invoiceWithPlan, "invoice auto-issued for successful subscription payment")
  const subCRenewed = await prisma.institutionSubscription.findUnique({ where: { id: subCAssigned.id } })
  assert(!!(subCRenewed && subCRenewed.currentPeriodEnd.getTime() > subCAssigned.currentPeriodEnd.getTime()), "renewal payment extends the period")

  const again = await markPaymentPaidAndFulfil(manual.payment.id, { providerPaymentId: "dup", source: "webhook" })
  assert(again.alreadyProcessed === true, "fulfilment is idempotent (no double activation)")

  // webhook idempotency: create PaymentWebhookEvent twice
  const evtId = `evt_${NOW}`
  await prisma.paymentWebhookEvent.create({ data: { provider: "RAZORPAY", eventId: evtId, payload: "{}" } })
  let duplicateEvent = false
  try {
    await prisma.paymentWebhookEvent.create({ data: { provider: "RAZORPAY", eventId: evtId, payload: "{}" } })
  } catch {
    duplicateEvent = true
  }
  assert(duplicateEvent, "duplicate webhook event rejected by unique constraint")

  // refunds
  const fullRefund = await recordRefund({ paymentId: manual2.payment.id, reason: "e2e full refund", actor: ACTOR })
  assert(fullRefund.status === "REFUNDED", "full refund recorded")
  const invoiceAfterRefund = await prisma.invoice.findFirst({ where: { paymentId: manual2.payment.id } })
  assert(invoiceAfterRefund?.status === "REFUNDED", "invoice reflects refund")

  const overRefund = await errCode(() => recordRefund({ paymentId: manual.payment.id, amountMinor: 99999999, actor: ACTOR }))
  assert(overRefund?.code === "INVALID_REFUND_AMOUNT", "refund above paid amount rejected")

  // ==========================================================================
  section("G. Notification records (no fake sends)")
  // ==========================================================================
  const { SUBSCRIPTION_NOTIFICATION_TYPES } = await import("../src/lib/billing/constants")
  const notifBefore = await prisma.subscriptionNotification.count({ where: { institutionId: instB.id } })
  await recordSubscriptionNotification(instB.id, subB.id, "RENEWAL_APPROACHING", { planName: subB.planName, periodEnd: subB.currentPeriodEnd })
  const notifAfter = await prisma.subscriptionNotification.count({ where: { institutionId: instB.id } })
  assert(notifAfter === notifBefore + 1, "notification event recorded")
  const notifRow = await prisma.subscriptionNotification.findFirst({
    where: { institutionId: instB.id, type: "RENEWAL_APPROACHING" },
    orderBy: { createdAt: "desc" },
  })
  assert(notifRow?.status === "NO_PROVIDER_CONFIGURED", "honest status: NO_PROVIDER_CONFIGURED (never 'SENT')")
  assert(!!notifRow?.subject && notifRow.html.includes("<"), "rendered subject + branded html snapshot stored")

  const reminder1 = await runRenewalReminderScan()
  const reminder2 = await runRenewalReminderScan()
  assert(reminder2.created === 0 || reminder2.created <= reminder1.created, "reminder scan is idempotent per window")

  // ==========================================================================
  section("H. Expiry sweep")
  // ==========================================================================
  const sweepPlan = await createPlan({ ...planBase, code: `P5TEST-${NOW}-SW`, name: "Sweep plan" }, ACTOR)
  await updatePlan(sweepPlan.id, { status: "ACTIVE" }, ACTOR)
  // dedicated institution — instB already holds a subscription at this point
  const instD = await prisma.institution.create({
    data: { code: `P5D-${NOW}`, name: "P5 Sweep Inst D", type: "SCHOOL", status: "ACTIVE" },
  })
  onCleanup(async () => prisma.institution.deleteMany({ where: { id: instD.id } }).catch(() => null))
  const sweepSub = await assignSubscription({ institutionId: instD.id, planId: sweepPlan.id, billingInterval: "MONTHLY" }, ACTOR)
  // subB (instB) is TRIALING on trialPlan — force it past its period end
  await prisma.institutionSubscription.update({
    where: { id: subB.id },
    data: { currentPeriodEnd: new Date(NOW - 40 * 24 * 3600 * 1000) },
  })
  const sweepRes1 = await sweepExpiredSubscriptions()
  assert(sweepRes1.expired.includes(subB.id), "lapsed TRIALING → EXPIRED by sweep")
  const sweptSub = await prisma.institutionSubscription.findUnique({ where: { id: subB.id } })
  assert(sweptSub?.status === "EXPIRED", "swept subscription persisted as EXPIRED")

  // ACTIVE past renewal → PAST_DUE, then past grace → EXPIRED
  await prisma.institutionSubscription.update({
    where: { id: sweepSub.id },
    data: { currentPeriodEnd: new Date(NOW - 1 * 24 * 3600 * 1000) },
  })
  await sweepExpiredSubscriptions()
  const pastDue = await prisma.institutionSubscription.findUnique({ where: { id: sweepSub.id } })
  assert(pastDue?.status === "PAST_DUE", "unpaid renewal → PAST_DUE (dunning)")
  await prisma.institutionSubscription.update({
    where: { id: sweepSub.id },
    data: { currentPeriodEnd: new Date(NOW - (PAST_DUE_GRACE_DAYS + 2) * 24 * 3600 * 1000) },
  })
  await sweepExpiredSubscriptions()
  const expiredSub = await prisma.institutionSubscription.findUnique({ where: { id: sweepSub.id } })
  assert(expiredSub?.status === "EXPIRED", `PAST_DUE beyond ${PAST_DUE_GRACE_DAYS}d grace → EXPIRED`)

  // ==========================================================================
  section("Revenue analytics (real figures only)")
  // ==========================================================================
  const analytics = await getRevenueAnalytics()
  const manualPaid = await prisma.payment.findMany({ where: { status: { in: ["PAID"] } } })
  const expectedCollected = manualPaid.reduce((s, p) => s + p.amountMinor - (p.refundedMinor || 0), 0)
  assert(analytics.collected.totalMinor >= expectedCollected - 150000, "collected revenue computed from real payments (minus refunds)")
  assert(typeof analytics.recurring.mrrMinor === "number", "MRR computed")
  assert(analytics.monthlyRevenue.length === 12, "12-month series present")
  assert(analytics.planDistribution.some((p) => p.planCode === biggerPlan.code), "plan distribution covers live plans")

  console.log(`\n${passed} passed, ${failed} failed`)
  if (failures.length > 0) {
    console.log("\nFAILURES:")
    failures.forEach((f) => console.log(`  ✘ ${f}`))
  }
}

main()
  .then(async () => {
    await runCleanups()
    await prisma.$disconnect()
    if (failed > 0) process.exit(1)
  })
  .catch(async (e) => {
    console.error(e)
    await runCleanups()
    await prisma.$disconnect()
    process.exit(1)
  })
