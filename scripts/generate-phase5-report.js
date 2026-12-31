// ============================================================================
// EduCompass — Phase 5 Commercialisation Implementation Report (.docx)
// Same generation approach as the Phase 3/4 reports (docx, R1 cover recipe).
// ============================================================================
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, BorderStyle, WidthType, ShadingType,
  TableLayoutType, PageBreak, Header, Footer, NumberFormat, PageNumber,
  TableOfContents,
} = require("docx")
const fs = require("fs")

const P = {
  accent: "0F766E", accentBright: "10B981", titleColor: "FFFFFF",
  heading: "0F3B46", text: "1A2426", muted: "5A6B70",
  table: { headerBg: "0F766E", headerText: "FFFFFF", innerLine: "C8DDE2", surface: "EDF3F5" },
}
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }

function h1(t) { return new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 320, after: 140 }, children: [new TextRun({ text: t, bold: true, size: 30, color: P.heading })] }) }
function h2(t) { return new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 100 }, children: [new TextRun({ text: t, bold: true, size: 24, color: P.accent })] }) }
function para(t, o = {}) {
  return new Paragraph({
    spacing: { after: 120, line: 300 }, alignment: AlignmentType.JUSTIFIED,
    ...o,
    children: [new TextRun({ text: t, size: 21, color: P.text })],
  })
}
function bullet(t, bold = "") {
  return new Paragraph({
    bullet: { level: 0 }, spacing: { after: 80 },
    children: [
      ...(bold ? [new TextRun({ text: bold, bold: true, size: 21, color: P.text })] : []),
      new TextRun({ text: t, size: 21, color: P.text }),
    ],
  })
}
function mono(t) {
  return new Paragraph({
    spacing: { after: 60 }, indent: { left: 360 },
    children: [new TextRun({ text: t, font: "Courier New", size: 18, color: P.accent })],
  })
}
function table(headers, rows, widths) {
  const cell = (t, opts = {}) =>
    new TableCell({
      shading: opts.header ? { fill: P.table.headerBg } : undefined,
      width: opts.header ? undefined : undefined,
      margins: { top: 60, bottom: 60, left: 120, right: 120 },
      children: String(t).split("\n").map((line) =>
        new Paragraph({
          children: [new TextRun({
            text: line, size: 18,
            bold: !!opts.header,
            color: opts.header ? P.table.headerText : P.text,
          })],
        })),
    })
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: P.accent },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: P.accent },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((x) => cell(x, { header: true })) }),
      ...rows.map((r, i) => new TableRow({
        children: r.map((x) => cell(x)),
        ...(i % 2 ? [{ children: r.map((x) => cell(x)) }] : []),
      })),
    ],
  })
}
function afterTable() { return new Paragraph({ spacing: { after: 160 }, children: [] }) }

const cover = [
  new Paragraph({ spacing: { before: 2400 }, children: [] }),
  new Paragraph({ alignment: AlignmentType.LEFT, children: [new TextRun({ text: "EduCompass", bold: true, size: 60, color: P.heading })] }),
  new Paragraph({ spacing: { before: 80 }, children: [new TextRun({ text: "Phase 5 — Commercialisation, Subscription & Billing Management", size: 32, color: P.accent })] }),
  new Paragraph({ spacing: { before: 600 }, children: [new TextRun({ text: "Implementation Report", size: 44, bold: true, color: P.heading })] }),
  new Paragraph({ spacing: { before: 1600 }, children: [new TextRun({ text: "Branch:  phase-5-commercialisation  (from phase-4-white-label)", size: 22, color: P.muted })] }),
  new Paragraph({ children: [new TextRun({ text: "Repository:  unstoppable2o23/Technology-platform-Z", size: 22, color: P.muted })] }),
  new Paragraph({ children: [new TextRun({ text: "Date:  31 December 2026", size: 22, color: P.muted })] }),
  new Paragraph({ spacing: { before: 600 }, children: [new TextRun({ text: "Production main untouched · no deployment performed · no live payment credentials configured", size: 20, color: P.muted })] }),
]

const sections = []

// ---- 1. Executive summary ----
sections.push(h1("1. Executive Summary"))
sections.push(para("Phase 5 completes EduCompass's transformation into a commercially licensable, multi-tenant, white-label SaaS platform. The platform operator can now create unlimited subscription plans with configurable pricing (INR default, multi-currency support), usage limits and per-module entitlements; sell or assign them to schools, colleges and universities; run trials, upgrades, downgrades, extensions and discounts; manage invoices and payments with GST configuration; monitor collected versus projected recurring revenue; and suspend or restrict service for expired subscriptions — while institutions self-serve their subscription, usage, invoices and billing details from their own branded dashboard."))
sections.push(para("The implementation extends the actual Phase 4 codebase: no authentication, tenant, membership, institution or module-management system was rebuilt. The Phase 4 white-label engine, branded login, tenant isolation and all 19 module guards continue to work unchanged (regression-verified). Payment gateways (Razorpay primary, Stripe international) are implemented as real integrations behind a provider abstraction but remain in an explicitly labelled sandbox configuration until credentials and webhooks are provisioned — no payment, revenue or subscription figure is fabricated anywhere in the platform."))

// ---- 2. Features ----
sections.push(h1("2. Features Implemented"))
for (const [b, t] of [
  ["Subscription plan management — ", "unlimited plans with unique codes, monthly/annual pricing in integer minor units, currency, trial length, student/counsellor/admin/storage/assessment limits, module entitlements, support level, custom-domain and white-label availability, display order and a DRAFT → ACTIVE → INACTIVE → ARCHIVED lifecycle. Only never-sold DRAFT plans are deletable; sold plans are archived as commercial history."],
  ["Institution subscriptions — ", "assignment, free trials, plan changes with automatic upgrade/downgrade classification, period extensions, explicit renewal dates, manual discounts, cancel/suspend/reactivate/expire and a documented status matrix (TRIALING, ACTIVE, PAST_DUE, SUSPENDED, CANCELLED, EXPIRED). Every change writes immutable SubscriptionHistory rows and TenantAuditLog entries."],
  ["Payment abstraction layer — ", "Razorpay and Stripe adapters with server-side order creation, checkout signature verification, webhook signature verification with replay tolerance, idempotent fulfilment and refund recording. Manual (offline) payments are fully operational for Super Admins."],
  ["Invoice engine — ", "sequential numbering (INV-YYYY-NNNNNN), configurable GST (basis points, disabled by default), billing-profile snapshots, payment linkage and a dependency-free PDF renderer (base-14 fonts, ASCII-safe money)."],
  ["Institution billing dashboard — ", "subscription status and dates, live usage bars against plan limits, invoice list with PDF download/print, payment history, notification records, GST billing profile editor and a plan-selection dialog with honest gateway status."],
  ["Subscription-based module control — ", "the effective module set is now platform policy ∩ institution toggle ∩ subscription plan. Non-entitled modules show a clear 'not in plan' explanation, their APIs return 403 MODULE_DISABLED with reason PLAN, and institution admins cannot enable them (403 PLAN_NOT_ENTITLED)."],
  ["Usage limits — ", "server-side enforcement for students, counsellors, institution administrators, document storage and monthly assessments, computed from live database records; responses carry actual usage plus an upgrade hint; existing data is never blocked."],
  ["Revenue dashboard — ", "collected revenue (paid minus refunds) clearly separated from projected MRR/ARR, subscription status distribution, renewal pipeline (60 days), plan distribution, 12-month collection series, payment outcomes and gateway status — zero, never fabricated, when no data exists."],
  ["Notifications — ", "nine subscription notification types rendered with institution branding and stored as previewable records with honest NO_PROVIDER_CONFIGURED status; a delivery seam is prepared for the future email provider."],
  ["Scheduled billing jobs — ", "expiry sweep (ACTIVE → PAST_DUE after a 7-day grace → EXPIRED; lapsed trials → EXPIRED) and renewal/trial reminder scanning, exposed via POST /api/super-admin/billing/run-reminders."],
]) sections.push(bullet(t, b))

// ---- 3. Screens ----
sections.push(h1("3. Screens and Navigation"))
sections.push(para("All new screens follow the existing EduCompass design system (shadcn/ui components, emerald palette, responsive sidebar, tables, status badges, loading skeletons, confirmation toasts) and are server-guarded; the API layer re-checks every permission independently."))
sections.push(table(["Area", "Screen", "Purpose"], [
  ["Super Admin", "/super-admin/plans", "Plan catalogue: create/edit dialog (pricing, limits, 19-module entitlement grid, support level), activate / pause / archive / delete actions"],
  ["Super Admin", "/super-admin/subscriptions", "All institution subscriptions: assign dialog (plan + interval + trial), change plan, extend, set renewal date, discount, cancel/suspend/reactivate, history sheet"],
  ["Super Admin", "/super-admin/revenue", "KPI cards (collected vs projected), monthly revenue chart, plan distribution pie, payment outcome chart, renewal pipeline table, gateway status banner"],
  ["Super Admin", "Dashboard card", "Active subscriptions + trialing count + collected revenue (previously a 'not yet available' placeholder)"],
  ["Institution", "/institution/settings/billing", "Subscription card, usage bars, invoices with PDF, payment history, notification records, upgrade dialog, GST billing profile"],
  ["Institution", "Modules manager", "New 'Not in plan' locked state for modules outside the current subscription"],
]))
sections.push(afterTable())
sections.push(para("Navigation: the Super Admin shell gains a 'Commercialisation' group (Plans, Subscriptions, Revenue); the institution settings shell gains 'Billing & Plan'."))

// ---- 4. Database ----
sections.push(h1("4. Database Schema Changes"))
sections.push(para("Eight new models were added; no existing model was duplicated or structurally altered (Institution only gained relations). All money is stored as integer minor units (paise/cents) — decimal-safe and identical on SQLite (dev) and PostgreSQL (production), with no provider-specific column types."))
sections.push(table(["Model", "Key properties"], [
  ["SubscriptionPlan", "unique code; monthlyPriceMinor / annualPriceMinor; currency (INR default); trialDays; maxStudents / maxCounsellors / maxAdmins / maxStorageMb / maxMonthlyAssessments (-1 = unlimited); enabledModules JSON; supportLevel; customDomainAllowed; whiteLabelAllowed; status; displayOrder"],
  ["InstitutionSubscription", "institutionId UNIQUE (one current subscription; races are hard errors); commercial snapshot (planCode, planName, baseAmountMinor, discountPercent); status; period bounds; trialEndsAt; autoRenew"],
  ["SubscriptionHistory", "immutable change log: changeType, previous/new status + plan, actor, details JSON"],
  ["Payment", "provider (RAZORPAY | STRIPE | MANUAL); providerOrderId / providerPaymentId / providerRefundId; amountMinor; status; idempotencyKey UNIQUE; @@unique(provider, providerPaymentId); verifiedAt; raw order/verify/webhook snapshots — never card data"],
  ["Invoice", "number UNIQUE (INV-YYYY-NNNNNN); paymentId UNIQUE; snapshot fields (institutionName, billingAddress, gstin); base/discount/tax/total in minor units; status"],
  ["BillingProfile", "institutionId UNIQUE; GSTIN / PAN / tax-exempt / postal address"],
  ["PaymentWebhookEvent", "@@unique(provider, eventId) — replay and duplicate delivery protection; payload snapshots"],
  ["SubscriptionNotification", "type; subject; rendered text + branded html snapshot; honest status; recipient"],
]))
sections.push(afterTable())
sections.push(para("A development backup was taken before the change (db/backups/pre-phase2-2026-12-31T04-51-17.db), the SQLite database was extended with prisma db push, and reversible PostgreSQL migrations are provided in db/sql/phase5-postgres-up.sql + phase5-postgres-down.sql — NOT applied to production (explicit approval step). Reviewers should also reconcile a pre-existing inconsistency found during this phase: phase4-postgres-up.sql names the domain table 'institution_domains' while the Prisma model table is 'InstitutionDomain'."))

// ---- 5/6. APIs ----
sections.push(h1("5. New APIs"))
sections.push(table(["Endpoint", "Access", "Purpose"], [
  ["GET/POST /api/super-admin/plans", "Super Admin", "List / create plans (validation, unique codes, DRAFT start)"],
  ["GET/PATCH/DELETE /api/super-admin/plans/[id]", "Super Admin", "Detail; edit + lifecycle transitions; delete only never-sold DRAFTs"],
  ["GET/POST /api/super-admin/subscriptions", "Super Admin", "List (filters) / assign plan or start trial"],
  ["GET/PATCH /api/super-admin/subscriptions/[id]", "Super Admin", "Detail + history; actions: change_plan, extend, set_renewal, discount, cancel, suspend, reactivate, expire, mark_past_due"],
  ["GET/POST /api/super-admin/payments", "Super Admin", "Ledger with honest gateway status; record manual payments"],
  ["POST /api/super-admin/payments/[id]/refund", "Super Admin", "Record partial/full refunds (payment + invoice state)"],
  ["GET /api/super-admin/invoices", "Super Admin", "Platform invoice ledger"],
  ["GET /api/super-admin/revenue", "Super Admin", "Analytics + charts data + gateway status"],
  ["GET/PUT /api/super-admin/billing/settings", "Super Admin", "Platform billing configuration (GST, prefixes)"],
  ["POST /api/super-admin/billing/run-reminders", "Super Admin", "Expiry sweep + reminder notification records"],
  ["GET /api/institution/billing", "Billing permission", "Own dashboard payload (subscription, usage, payments, invoices, notifications)"],
  ["GET/PUT /api/institution/billing/profile", "Billing permission", "Own GST / billing details (validated, audited)"],
  ["GET /api/institution/billing/invoices/[id]", "Billing permission", "Own invoice JSON or PDF (?format=pdf[&download=1]); foreign ids → 404"],
  ["GET /api/institution/billing/plans", "Billing permission", "ACTIVE plans for selection"],
  ["POST /api/institution/billing/checkout", "Billing permission", "Create gateway order (503 sandbox when unconfigured)"],
  ["POST /api/institution/billing/checkout/verify", "Billing permission", "Server-side signature verification + fulfilment"],
  ["GET /api/institution/billing/notifications", "Billing permission", "Own notification records + previews"],
  ["POST /api/payments/webhook/razorpay", "Public (signature)", "Verified webhook processing, idempotent"],
  ["POST /api/payments/webhook/stripe", "Public (signature)", "Verified webhook processing, idempotent"],
]))
sections.push(afterTable())
sections.push(h1("6. Modified APIs (integration points)"))
sections.push(bullet("module state now includes reasons (PLATFORM / INSTITUTION / PLAN) and plan context; guard denials explain why.", "GET /api/modules/me — "))
sections.push(bullet("exposes per-module planEntitled + subscriptionPlan for the 'Not in plan' UI.", "GET /api/institution/modules — "))
sections.push(bullet("rejects enabling non-entitled modules with 403 PLAN_NOT_ENTITLED.", "PUT /api/institution/modules — "))
sections.push(bullet("usage-limit enforcement on grants/activations (402 + usage payload); check runs before the platform transaction.", "POST /api/super-admin/institutions/[id]/users — "))
sections.push(bullet("monthly assessment limit for institution members; platform users unaffected.", "POST /api/tests/[id]/submit — "))
sections.push(bullet("storage limit on new document uploads (existing documents unaffected).", "POST /api/profile/documents — "))
sections.push(bullet("returns real subscription figures and collected revenue instead of null.", "GET /api/super-admin/stats — "))

// ---- 7. Payment status ----
sections.push(h1("7. Payment Gateway Integration Status"))
sections.push(para("STATUS: IMPLEMENTED, NOT OPERATIONAL — honest sandbox configuration. Razorpay (primary, India) and Stripe (international) are real REST integrations: order creation via the gateway APIs, checkout signature verification (Razorpay HMAC-SHA256 of order_id|payment_id; Stripe server-side session retrieval), and webhook verification (Razorpay HMAC of the raw body; Stripe t/v1 scheme with a 5-minute replay tolerance). The signature schemes are unit-tested."))
sections.push(para("No provider credentials exist in the environment yet, so: checkout endpoints answer 503 PROVIDER_NOT_CONFIGURED with the exact missing env vars; the UI shows a sandbox banner; webhook verification rejects everything unsigned; and Super Admins can record manual (offline) payments end-to-end — which records the payment, renews or assigns the subscription and issues the invoice through the same audited pipeline. Remaining steps to go live: create gateway accounts (test mode), set the env variables, register the webhook endpoints, and exercise one test transaction — then, and only then, present checkout as operational. Card numbers and CVV never touch the platform (hosted-checkout model); the browser's success claim is never trusted; refunds are recorded, not invented."))

// ---- 8. Security ----
sections.push(h1("8. Security Implementation"))
for (const [b, t] of [
  ["Least privilege — ", "plan, subscription, payment, revenue and billing-settings APIs require the platform Super Admin flag; institution billing APIs require manage_institution_billing (or the INSTITUTION_ADMIN owner role), resolved fresh from the authenticated session — client-supplied institution ids are never trusted."],
  ["Isolation — ", "every billing query is scoped to the session institution; foreign invoice/payment ids return 404 with no information leak; the e2e suite verifies both directions."],
  ["Payment integrity — ", "activation only via server-side signature verification or audited Super Admin action; idempotency keys and (provider, eventId) uniqueness make replays, duplicates and double-submissions no-ops; invalid webhook signatures are rejected (400) and audited."],
  ["Entitlement enforcement — ", "the plan layer only removes modules; a withdrawn-by-platform module can never be re-enabled through a plan; PLAN denials are audited (MODULE_PLAN_ENTITLEMENT_DENIED)."],
  ["Usage enforcement — ", "server-side only (frontend hiding is never the boundary); 402 responses carry real usage; existing data never blocked."],
  ["Audit trail — ", "22 new audit actions cover plans, subscriptions, payments, refunds, webhooks, invoices, billing settings, profiles, limit enforcement and entitlement denials — complementing TenantAuditLog (unchanged)."],
  ["RLS posture — ", "PostgreSQL RLS remains deliberately DISABLED (Phase 3/4 posture). Billing tables are guarded at the API layer; the future RLS policy family is documented (institutionId = app.current_institution_id OR app.platform_role = 'super_admin')."],
]) sections.push(bullet(t, b))

// ---- 9/10. Tests ----
sections.push(h1("9. Automated Test Results (Phase 5 suites)"))
sections.push(table(["Suite", "Command", "Result"], [
  ["Billing (service/DB level)", "npm run test:phase5", "77 passed, 0 failed"],
  ["Security & isolation (live HTTP)", "npm run test:phase5:e2e", "49 passed, 0 failed"],
]))
sections.push(afterTable())
sections.push(para("Coverage includes: plan CRUD validation and lifecycle matrix; subscription assignment, duplicates, trials, upgrade/downgrade classification, extensions, renewal dates, discounts, the status matrix, history and audit writes; entitlement semantics (including cancelled-within-period, suspended, expired); usage-limit enforcement from real membership counts; invoice numbering, GST math and snapshots; Razorpay/Stripe signature vectors and replay rejection; webhook duplicate protection; fulfilment idempotency; manual payments, refunds and invoice linkage; notification honesty (NO_PROVIDER_CONFIGURED); the expiry sweep; and revenue analytics from real records."))
sections.push(para("The suites caught and fixed four real bugs during development: a zod-v4 partial() default-wipe on plan updates, a nested-transaction timeout in the payment pipeline, a missing payment–invoice link, and usage-limit enforcement originally placed inside a 5-second interactive transaction."))
sections.push(h1("10. Regression Test Results"))
sections.push(table(["Suite", "Result"], [
  ["Phase 2 tenancy (test:tenancy)", "43 passed, 0 failed"],
  ["Phase 2 security e2e (test:tenancy:e2e)", "42 passed, 0 failed"],
  ["Phase 4 white-label (test-phase4-whitelabel)", "92 passed, 0 failed"],
  ["TypeScript (tsc --noEmit)", "0 new errors (45 pre-existing on the Phase 4 baseline — unchanged count)"],
  ["ESLint (npm run lint)", "0 issues in Phase 5 files (2 pre-existing errors in untouched Phase 3/4 files)"],
  ["Production build (next build)", "Compiled successfully — 89 routes incl. all new screens; standalone output"],
]))
sections.push(afterTable())
sections.push(para("Existing student and counsellor workflows, white-label branding, branded login and tenant isolation are verified by the passing Phase 2/4 suites."))

// ---- 11. Files ----
sections.push(h1("10. Files Created and Modified"))
sections.push(para("26 focused commits on phase-5-commercialisation; 54 new files, 17 modified files, ~9,800 insertions. New files (excluding the idempotent scripts/p5 patch utilities):"))
const created = [
  "db/sql/phase5-postgres-up.sql · phase5-postgres-down.sql (reversible migrations)",
  "docs/PHASE5_IMPLEMENTATION.md · .env.example",
  "scripts/phase5-seed-plans.ts · test-phase5-billing.ts · test-phase5-security-e2e.ts",
  "src/lib/billing/* (14 modules: constants, money, plans, subscriptions, entitlements, usage, invoices, invoice-pdf, notifications, revenue, errors, access, payments/{types,razorpay,stripe,index})",
  "19 API routes (super-admin plans/subscriptions/payments/invoices/revenue/billing; institution billing suite; payment webhooks)",
  "4 pages (super-admin plans/subscriptions/revenue; institution settings/billing) + 5 view components (plans-view, subscriptions-view, revenue-view, billing-view, billing-bits)",
]
for (const c of created) sections.push(bullet(c))
sections.push(para("Modified: prisma/schema.prisma, package.json (npm scripts), db/custom.db (dev), and 12 source files (module-guard, branding-service, tenant constants, both shells, dashboard view, modules-manager, modules/me, institution/modules, stats, users, tests-submit, profile-documents)."))

// ---- 12. Env vars ----
sections.push(h1("12. Environment Variables Required"))
sections.push(table(["Variable", "Purpose"], [
  ["RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET", "Razorpay API credentials (checkout + verification)"],
  ["RAZORPAY_WEBHOOK_SECRET", "Webhook signature verification (payment.captured / payment.failed / refund.processed)"],
  ["STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET", "Stripe credentials (checkout.session.completed / payment_intent.payment_failed / charge.refunded)"],
  ["STRIPE_SUCCESS_URL / STRIPE_CANCEL_URL (optional)", "Hosted-checkout redirects"],
  ["PLATFORM_AUDIT_INSTITUTION_ID (optional)", "Audit anchor institution for platform-level billing actions (defaults to the oldest institution)"],
]))
sections.push(afterTable())
sections.push(para("Pre-existing variables (DATABASE_URL, SUPER_ADMIN_EMAILS, TENANT_ROOT_DOMAIN, PLATFORM_HOSTS) are unchanged; the full reference ships in .env.example. No secret is ever exposed to the browser — the Razorpay key id and Stripe hosted URL are publishable by design."))

// ---- 13. Deployment ----
sections.push(h1("13. Deployment Instructions"))
for (const [b, t] of [
  ["Branch — ", "phase-5-commercialisation (main untouched; all phase branches preserved). Merge to main only after production approval."],
  ["Database — ", "backup production, review and apply db/sql/phase5-postgres-up.sql (reversible with the down file); reconcile the phase-4 institution_domains naming mismatch first."],
  ["Seeds — ", "run npm run seed:tenant-roles (adds manage_institution_billing) and npm run seed:plans (three DRAFT example plans)."],
  ["Plans — ", "set real pricing and activate plans in /super-admin/plans before selling anything (seeded prices are deliberately 0)."],
  ["Payments — ", "complete the gateway checklist in §7 before presenting checkout as operational."],
  ["Tax — ", "have the operator's tax advisor configure GST in /api/super-admin/billing/settings (no rate is hardcoded)."],
  ["Scheduler — ", "invoke POST /api/super-admin/billing/run-reminders daily (e.g. cron 06:00 IST) for the expiry sweep and reminder records."],
]) sections.push(bullet(t, b))

// ---- 14/15 ----
sections.push(h1("14. Outstanding Limitations"))
sections.push(bullet("No operational email delivery — notification records are stored and previewable; the delivery seam returns NO_PROVIDER_CONFIGURED (by design; no email is ever claimed as sent)."))
sections.push(bullet("Refunds are recorded (and reflected in payment/invoice state) — pushing refunds to the gateway API automatically is future work once credentials exist."))
sections.push(bullet("Plan changes apply immediately and restart the period; no automated proration (Super Admins use audited manual discounts/extensions for commercial adjustments)."))
sections.push(bullet("PostgreSQL RLS remains disabled (unchanged Phase 3/4 posture); the documented query-rewiring work before enabling it is unchanged."))
sections.push(h1("15. Production Approval Requirements"))
sections.push(para("This phase intentionally performed NO production deployment, NO production database migration, NO DNS change and NO live payment credential configuration. Before go-live, the platform owner must approve: applying the Phase 5 PostgreSQL migration (after backup), re-running the role seed, configuring real plan pricing, completing gateway onboarding (credentials + webhook registration + a verified test transaction), configuring GST with tax advice, and scheduling the billing job. All figures shown in the revenue dashboard are computed from live records — until real payments exist, the platform honestly shows zeros."))

const doc = new Document({
  styles: { default: { document: { run: { font: "Calibri", size: 21, color: P.text } } } },
  features: { updateFields: true },
  numbering: { config: [] },
  sections: [
    {
      properties: {},
      children: [
        ...cover,
        new PageBreak(),
        new Paragraph({ children: [new TextRun({ text: "Contents", bold: true, size: 30, color: P.heading })] }),
        new TableOfContents("Table of contents", { hyperlink: true, headingStyleRange: "1-2" }),
        new PageBreak(),
        ...sections,
      ],
    },
  ],
})

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync("download/EduCompass_Phase5_Commercialisation_Implementation_Report.docx", buf)
  console.log("docx written:", buf.length, "bytes")
})
