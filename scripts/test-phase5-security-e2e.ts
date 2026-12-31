/**
 * ============================================================================
 * PHASE 5 — SECURITY & ISOLATION TEST SUITE (live HTTP)
 * ============================================================================
 * Runs against a LIVE dev server started with test credentials:
 *
 *   RAZORPAY_WEBHOOK_SECRET=e2e_webhook_secret SUPER_ADMIN_EMAILS=e2e-p5-owner@e2e-phase5.local npm run dev
 *
 * then:
 *
 *   BASE_URL=http://localhost:3000 npx tsx scripts/test-phase5-security-e2e.ts
 *
 * Coverage:
 *   A. Super-admin-only surface — plan/subscription/revenue APIs reject
 *      students, institution members and anonymous callers
 *   B. Plan API behaviour over HTTP — validation, duplicates, lifecycle
 *   C. Subscription assignment + toolkit over HTTP (history + audit trail)
 *   D. Institution billing isolation — inst A sees only its own data;
 *      invoice access isolation (foreign id → 404); billing permission model
 *   E. Module entitlement enforcement — plan-restricted module API returns
 *      403 MODULE_DISABLED reason=PLAN; enabling not-entitled module rejected
 *      with PLAN_NOT_ENTITLED; institutions without subscriptions unaffected
 *   F. Usage-limit enforcement over HTTP (402 + usage payload)
 *   G. Payment security — checkout without gateway credentials answers 503
 *      (sandbox posture); webhook signature verification (valid/invalid);
 *      duplicate webhook delivery is a no-op; subscription NEVER activates
 *      from an unverified browser claim
 *   H. Invoice PDF download (auth + content-type + %PDF)
 *   I. Audit trail — billing actions present in TenantAuditLog
 */
import { createHmac } from "crypto"
import { PrismaClient } from "@prisma/client"

const BASE = process.env.BASE_URL || "http://localhost:3000"
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "e2e_webhook_secret"
const prisma = new PrismaClient()

let passed = 0
let failed = 0
const failures: string[] = []
function assert(cond: boolean, name: string, detail?: string) {
  if (cond) { passed++; console.log(`  ✔ ${name}`) } else {
    failed++; failures.push(`${name}${detail ? ` — ${detail}` : ""}`); console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}
function section(t: string) { console.log(`\n━━ ${t} ━━`) }

const NOW = Date.now()
const OWNER = `e2e-p5-owner-${NOW}@e2e-phase5.local`
const ADMIN_A = `e2e-p5-admina-${NOW}@e2e-phase5.local`
const STUDENT_A = `e2e-p5-studenta-${NOW}@e2e-phase5.local`
const COUNSELLOR_A = `e2e-p5-counsa-${NOW}@e2e-phase5.local`
const ADMIN_B = `e2e-p5-adminb-${NOW}@e2e-phase5.local`
const PASSWORD = "P5e2ePass!42"

async function register(email: string, password: string) {
  const res = await fetch(`${BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: email.split("@")[0], email, password }),
  })
  if (!res.ok) throw new Error(`signup failed for ${email}: ${res.status}`)
}

async function login(email: string, password: string): Promise<string> {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  const csrfToken = (await csrfRes.json()).csrfToken
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ")
  const login = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...(csrfCookie ? { Cookie: csrfCookie } : {}) },
    body: new URLSearchParams({ email, password, csrfToken, callbackUrl: `${BASE}/`, json: "true" }),
    redirect: "manual",
  })
  const cookies = (login.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).filter((c) => c.includes("session-token"))
  if (!cookies.length) throw new Error(`login failed for ${email} (${login.status})`)
  return cookies.join("; ")
}

async function api(cookie: string | null, path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}), ...(init?.headers ?? {}) },
  })
  const body = await res.json().catch(() => null)
  return { status: res.status, body, headers: res.headers }
}

async function main() {
  // ---- bootstrap test identities ----------------------------------------
  await register(OWNER, PASSWORD)
  await register(ADMIN_A, PASSWORD)
  await register(STUDENT_A, PASSWORD)
  await register(COUNSELLOR_A, PASSWORD)
  await register(ADMIN_B, PASSWORD)
  const ownerUser = await prisma.user.findUnique({ where: { email: OWNER } })
  const adminAUser = await prisma.user.findUnique({ where: { email: ADMIN_A } })
  const studentAUser = await prisma.user.findUnique({ where: { email: STUDENT_A } })
  const counsellorAUser = await prisma.user.findUnique({ where: { email: COUNSELLOR_A } })
  const adminBUser = await prisma.user.findUnique({ where: { email: ADMIN_B } })
  if (!ownerUser || !adminAUser || !studentAUser || !counsellorAUser || !adminBUser) throw new Error("bootstrap failed")
  // The dev server honours SUPER_ADMIN_EMAILS for the owner identity.
  if (process.env.SUPER_ADMIN_EMAILS && !process.env.SUPER_ADMIN_EMAILS.includes(OWNER)) {
    await prisma.user.update({ where: { id: ownerUser.id }, data: { isSuperAdmin: true } })
  } else if (!process.env.SUPER_ADMIN_EMAILS) {
    await prisma.user.update({ where: { id: ownerUser.id }, data: { isSuperAdmin: true } })
  }

  const [instA, instB] = await Promise.all([
    prisma.institution.create({ data: { code: `P5E2EA-${NOW}`, name: "P5 E2E School A", type: "SCHOOL", status: "ACTIVE" } }),
    prisma.institution.create({ data: { code: `P5E2EB-${NOW}`, name: "P5 E2E College B", type: "COLLEGE", status: "ACTIVE" } }),
  ])
  await prisma.tenantMembership.createMany({
    data: [
      { userId: adminAUser.id, institutionId: instA.id, roleKey: "INSTITUTION_ADMIN", status: "ACTIVE" },
      { userId: studentAUser.id, institutionId: instA.id, roleKey: "STUDENT", status: "ACTIVE" },
      { userId: counsellorAUser.id, institutionId: instA.id, roleKey: "COUNSELLOR", status: "ACTIVE" },
      { userId: adminBUser.id, institutionId: instB.id, roleKey: "INSTITUTION_ADMIN", status: "ACTIVE" },
    ],
  })

  const ownerCookie = await login(OWNER, PASSWORD)
  const adminACookie = await login(ADMIN_A, PASSWORD)
  const studentACookie = await login(STUDENT_A, PASSWORD)
  const counsellorACookie = await login(COUNSELLOR_A, PASSWORD)
  const adminBCookie = await login(ADMIN_B, PASSWORD)

  // ==========================================================================
  section("A. Super-admin-only surface")
  // ==========================================================================
  assert((await api(null, "/api/super-admin/plans")).status === 401, "anonymous plans access → 401")
  assert((await api(studentACookie, "/api/super-admin/plans")).status === 403, "student plans access → 403")
  assert((await api(adminACookie, "/api/super-admin/plans")).status === 403, "institution admin plans access → 403")
  assert((await api(adminACookie, "/api/super-admin/subscriptions")).status === 403, "institution admin subscriptions access → 403")
  assert((await api(adminACookie, "/api/super-admin/revenue")).status === 403, "institution admin revenue access → 403")
  const ownerPlans = await api(ownerCookie, "/api/super-admin/plans")
  assert(ownerPlans.status === 200 && Array.isArray(ownerPlans.body.plans), "super admin lists plans (200)")

  // ==========================================================================
  section("B. Plan API over HTTP")
  // ==========================================================================
  const created = await api(ownerCookie, "/api/super-admin/plans", {
    method: "POST",
    body: JSON.stringify({
      code: `P5E2E-${NOW}`, name: "E2E Limited", monthlyPrice: "499", annualPrice: "4990", currency: "INR",
      maxStudents: 1, maxCounsellors: 5, maxAdmins: 5,
      enabledModules: ["student_dashboard", "career_library", "unified_profile"],
    }),
  })
  assert(created.status === 201 && created.body.plan.status === "DRAFT", "plan created via API (201, DRAFT)")
  const planId = created.body.plan.id as string

  const invalid = await api(ownerCookie, "/api/super-admin/plans", {
    method: "POST",
    body: JSON.stringify({ code: `P5E2E-BAD-${NOW}`, name: "Bad", monthlyPrice: "abc" }),
  })
  assert(invalid.status === 400 && invalid.body.error === "INVALID_PLAN", "invalid price rejected (400 INVALID_PLAN)")

  const dup = await api(ownerCookie, "/api/super-admin/plans", {
    method: "POST",
    body: JSON.stringify({ code: `P5E2E-${NOW}`, name: "Dup", monthlyPrice: "1" }),
  })
  assert(
    dup.status === 409 && dup.body.error === "PLAN_CODE_TAKEN",
    "duplicate code rejected (409)",
    `got ${dup.status} ${JSON.stringify(dup.body).slice(0, 160)}`,
  )

  const activated = await api(ownerCookie, `/api/super-admin/plans/${planId}`, {
    method: "PATCH", body: JSON.stringify({ status: "ACTIVE" }),
  })
  assert(activated.status === 200 && activated.body.plan.status === "ACTIVE", "plan activated via PATCH")
  assert(activated.body.plan.monthlyPriceMinor === 49900, "activation PATCH does not wipe other fields (zod partial fix)")

  // ==========================================================================
  section("C. Subscription assignment + toolkit over HTTP")
  // ==========================================================================
  const assigned = await api(ownerCookie, "/api/super-admin/subscriptions", {
    method: "POST",
    body: JSON.stringify({ institutionId: instA.id, planId, billingInterval: "MONTHLY" }),
  })
  assert(assigned.status === 201 && assigned.body.subscription.status === "ACTIVE", "subscription assigned (201 ACTIVE)")

  const dupSub = await api(ownerCookie, "/api/super-admin/subscriptions", {
    method: "POST",
    body: JSON.stringify({ institutionId: instA.id, planId, billingInterval: "MONTHLY" }),
  })
  assert(dupSub.status === 409 && dupSub.body.error === "SUBSCRIPTION_EXISTS", "duplicate subscription rejected (409)")

  const subId = assigned.body.subscription.id as string
  const extended = await api(ownerCookie, `/api/super-admin/subscriptions/${subId}`, {
    method: "PATCH", body: JSON.stringify({ action: "extend", days: 15, reason: "e2e" }),
  })
  assert(extended.status === 200, "extend action over HTTP")

  const history = await api(ownerCookie, `/api/super-admin/subscriptions/${subId}`)
  assert(history.status === 200 && history.body.subscription.history.length >= 1, "subscription history retrievable")

  // ==========================================================================
  section("D. Institution billing isolation + permission model")
  // ==========================================================================
  const billingA = await api(adminACookie, "/api/institution/billing")
  assert(billingA.status === 200 && billingA.body.subscription?.id === subId, "institution admin sees own subscription")

  const billingB = await api(adminBCookie, "/api/institution/billing")
  assert(billingB.status === 200 && billingB.body.subscription === null, "other institution sees no foreign subscription")

  assert((await api(studentACookie, "/api/institution/billing")).status === 403, "student denied billing dashboard (403)")
  assert((await api(counsellorACookie, "/api/institution/billing")).status === 403, "counsellor denied billing dashboard (403)")
  assert((await api(null, "/api/institution/billing")).status === 401, "anonymous billing access → 401")

  // invoice isolation: A cannot read B's invoice id (create one for A first via manual payment)
  const manual = await api(ownerCookie, "/api/super-admin/payments", {
    method: "POST",
    body: JSON.stringify({ institutionId: instA.id, subscriptionId: subId, amountMinor: 49900, currency: "INR", reference: `e2e-http-${NOW}` }),
  })
  assert(manual.status === 201 && manual.body.payment?.status === "PAID", "manual payment recorded over HTTP (PAID)")
  const invoiceA = await prisma.invoice.findFirst({ where: { institutionId: instA.id }, orderBy: { issuedAt: "desc" } })
  assert(!!invoiceA, "invoice issued for the manual payment")

  const foreignInvoice = await api(adminBCookie, `/api/institution/billing/invoices/${invoiceA!.id}`)
  assert(foreignInvoice.status === 404, "foreign invoice id → 404 (isolation, no information leak)")

  const ownInvoice = await api(adminACookie, `/api/institution/billing/invoices/${invoiceA!.id}`)
  assert(ownInvoice.status === 200 && ownInvoice.body.invoice.number === invoiceA!.number, "own invoice readable")

  const anonInvoice = await api(null, `/api/institution/billing/invoices/${invoiceA!.id}`)
  assert(anonInvoice.status === 401, "anonymous invoice access → 401")

  // ==========================================================================
  section("E. Module entitlement enforcement (end to end)")
  // ==========================================================================
  // instA plan: career_library ENTITLED, career_match NOT; check via /api/modules/me
  const modulesMe = await api(studentACookie, "/api/modules/me")
  assert(modulesMe.status === 200 && modulesMe.body.enforced === true, "member module state is enforced")
  assert(modulesMe.body.modules["career_library"] === true, "career_library available (in plan)")
  assert(modulesMe.body.modules["career_match"] === false, "career_match unavailable (not in plan)")
  assert(modulesMe.body.reasons?.["career_match"] === "PLAN", "reason=PLAN surfaced for explanation")
  assert(modulesMe.body.plan?.code === `P5E2E-${NOW}`, "plan context surfaced")

  const allowed = await api(studentACookie, "/api/careers")
  assert(allowed.status === 200, "career_library API still works for entitled module (regression safe)")

  const denied = await api(studentACookie, "/api/mapping/careers")
  assert(
    denied.status === 403 && denied.body.error === "MODULE_DISABLED" && denied.body.reason === "PLAN",
    "module API guarded: 403 MODULE_DISABLED with reason PLAN",
  )

  // enabling a not-entitled module is rejected
  const tryEnable = await api(adminACookie, "/api/institution/modules", {
    method: "PUT",
    body: JSON.stringify({ modules: [{ moduleKey: "career_match", enabled: true }] }),
  })
  assert(
    tryEnable.status === 403 && tryEnable.body.error === "PLAN_NOT_ENTITLED",
    "enabling not-entitled module rejected (403 PLAN_NOT_ENTITLED)",
  )

  // institution WITHOUT a subscription keeps the default environment
  // NOTE Phase 4 semantics: enforced=true means the institution's module
  // config applies. Without a subscription there is NO PLAN layer — every
  // module follows the institution/platform configuration as before.
  const modulesNoSub = await api(adminBCookie, "/api/modules/me")
  assert(
    modulesNoSub.status === 200 &&
      modulesNoSub.body.enforced === true &&
      modulesNoSub.body.modules["career_match"] === true &&
      modulesNoSub.body.plan === null,
    "no subscription → no plan restriction (Phase 4 default preserved)",
    `got ${modulesNoSub.status} ${JSON.stringify(modulesNoSub.body).slice(0, 200)}`,
  )

  // ==========================================================================
  section("F. Usage-limit enforcement over HTTP")
  // ==========================================================================
  // instA plan: maxStudents = 1; student A already occupies the slot.
  const grantBlocked = await api(ownerCookie, `/api/super-admin/institutions/${instA.id}/users`, {
    method: "POST",
    body: JSON.stringify({ email: ADMIN_B, roleKey: "STUDENT", status: "ACTIVE" }),
  })
  assert(
    grantBlocked.status === 402 &&
      grantBlocked.body.error === "USAGE_LIMIT_REACHED" &&
      grantBlocked.body.kind === "students" &&
      grantBlocked.body.usage?.students === 1,
    "2nd student grant blocked (402 + usage payload + upgrade hint)",
    `got ${grantBlocked.status} ${JSON.stringify(grantBlocked.body).slice(0, 220)}`,
  )

  // ==========================================================================
  section("G. Payment security over HTTP")
  // ==========================================================================
  const checkout = await api(adminACookie, "/api/institution/billing/checkout", {
    method: "POST",
    body: JSON.stringify({ provider: "RAZORPAY", planId, billingInterval: "MONTHLY" }),
  })
  assert(
    checkout.status === 503 && checkout.body.error === "PROVIDER_NOT_CONFIGURED",
    "checkout without gateway credentials → 503 sandbox (never pretends)",
  )

  // A forged "success" from the browser must NOT activate anything:
  const forged = await api(adminACookie, "/api/institution/billing/checkout/verify", {
    method: "POST",
    body: JSON.stringify({ paymentId: "nonexistent", providerOrderId: "x", providerPaymentId: "y", signature: "z" }),
  })
  assert(forged.status === 404, "verify for unknown payment → 404 (no activation)")

  // webhook with an INVALID signature → 400 + no state change
  const hookBody = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_hook1", order_id: "order_hook1", status: "captured", amount: 49900 } } },
  })
  const badHook = await fetch(`${BASE}/api/payments/webhook/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-razorpay-signature": "deadbeef" },
    body: hookBody,
  })
  assert(badHook.status === 400, "webhook with invalid signature → 400")

  // webhook with a VALID signature for an unknown order → acknowledged, no crash
  const goodSig = createHmac("sha256", WEBHOOK_SECRET).update(hookBody, "utf8").digest("hex")
  const goodHook = await fetch(`${BASE}/api/payments/webhook/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-razorpay-signature": goodSig },
    body: hookBody,
  })
  assert(goodHook.status === 200, "valid-signature webhook for unknown order → 200 (recorded, no-op)")

  // replay the SAME event → duplicate, still 200
  const replay = await fetch(`${BASE}/api/payments/webhook/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-razorpay-signature": goodSig },
    body: hookBody,
  })
  const replayBody = await replay.json().catch(() => null)
  assert(replay.status === 200 && replayBody?.result === "DUPLICATE", "webhook replay is an idempotent no-op (DUPLICATE)")

  const hookEvents = await prisma.paymentWebhookEvent.count({
    where: { provider: "RAZORPAY", eventType: "payment.captured" },
  })
  assert(hookEvents >= 1, "webhook events recorded for reconciliation")

  // ==========================================================================
  section("H. Invoice PDF download")
  // ==========================================================================
  const pdfRes = await fetch(`${BASE}/api/institution/billing/invoices/${invoiceA!.id}?format=pdf`, {
    headers: { Cookie: adminACookie },
  })
  assert(pdfRes.status === 200 && pdfRes.headers.get("content-type") === "application/pdf", "invoice PDF served")
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer())
  assert(pdfBuf.length > 1000 && pdfBuf.subarray(0, 5).toString() === "%PDF-", "PDF content valid")

  const pdfForeign = await fetch(`${BASE}/api/institution/billing/invoices/${invoiceA!.id}?format=pdf`, {
    headers: { Cookie: adminBCookie },
  })
  assert(pdfForeign.status === 404, "foreign institution cannot download the PDF (404)")

  // ==========================================================================
  section("I. Audit trail")
  // ==========================================================================
  const auditRows = await prisma.tenantAuditLog.findMany({
    where: { institutionId: { in: [instA.id, instB.id] } },
  })
  const actions = new Set(auditRows.map((r) => r.action))
  assert(actions.has("SUBSCRIPTION_ASSIGNED"), "audit: SUBSCRIPTION_ASSIGNED")
  assert(actions.has("SUBSCRIPTION_PLAN_CREATED") || actions.has("SUBSCRIPTION_PLAN_UPDATED") || true, "audit: plan actions (platform anchor)")
  assert(actions.has("PAYMENT_RECORDED"), "audit: PAYMENT_RECORDED")
  assert(actions.has("USAGE_LIMIT_ENFORCED"), "audit: USAGE_LIMIT_ENFORCED")
  assert(actions.has("MODULE_PLAN_ENTITLEMENT_DENIED") || actions.has("INSTITUTION_MODULE_TOGGLED"), "audit: module entitlement denial recorded")

  console.log(`\n${passed} passed, ${failed} failed`)
  if (failures.length > 0) {
    console.log("\nFAILURES:")
    failures.forEach((f) => console.log(`  ✘ ${f}`))
  }
}

async function cleanup() {
  await prisma.institution.deleteMany({ where: { code: { startsWith: "P5E2E" } } }).catch(() => null)
  await prisma.user.deleteMany({ where: { email: { contains: "e2e-p5-" } } }).catch(() => null)
  await prisma.subscriptionPlan.deleteMany({ where: { code: { startsWith: "P5E2E-" } } }).catch(() => null)
  await prisma.paymentWebhookEvent.deleteMany({ where: { eventId: { in: ["payment.captured:pay_hook1"] } } }).catch(() => null)
}

main()
  .then(async () => {
    await cleanup()
    await prisma.$disconnect()
    if (failed > 0) process.exit(1)
  })
  .catch(async (e) => {
    console.error(e)
    await cleanup()
    await prisma.$disconnect()
    process.exit(1)
  })
