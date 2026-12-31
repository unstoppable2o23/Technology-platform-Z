# EduCompass — Phase 5: Commercialisation, Subscription & Billing Management

**Branch:** `phase-5-commercialisation` (from `phase-4-white-label`)
**Status:** complete on the development environment; production deployment intentionally NOT performed (see §12).

---

## 1. Executive summary

Phase 5 turns EduCompass into a commercially licensable multi-tenant SaaS:

- **Subscription plans** — an unlimited, fully configurable plan catalogue (`/super-admin/plans`) with pricing (INR default, multi-currency), billing intervals, trial lengths, usage limits, module entitlements, support levels, custom-domain / white-label availability and a DRAFT → ACTIVE → INACTIVE → ARCHIVED lifecycle.
- **Institution subscriptions** — assignment, trials, upgrades/downgrades, extensions, renewal dates, manual discounts, cancel/suspend/reactivate/expire, all validated against a documented status matrix and preserved immutably in `SubscriptionHistory` + `TenantAuditLog`.
- **Payments** — a provider abstraction with REAL Razorpay (primary, India) and Stripe (international) integrations: server-side signature verification, webhook signature verification with replay protection, idempotent fulfilment, refund recording. **No payment is claimed or activated without server-side verification.** Without credentials the platform runs an explicitly labelled sandbox configuration (503 on checkout) and Super Admins can record manual (offline) payments end-to-end.
- **Invoices** — automatic issuance for successful payments with sequential numbering (`INV-YYYY-NNNNNN`), configurable GST (disabled by default — rates must be set by the operator's tax advisor), billing-profile snapshots and a dependency-free PDF renderer.
- **Institution billing dashboard** — `/institution/settings/billing`: subscription status, live usage vs plan limits, invoices (PDF download/print), payment history, notification records, billing/GST profile and plan selection.
- **Subscription-based module control** — the Phase 4 module engine is preserved intact; a new entitlement layer intersects **platform policy ∩ institution toggle ∩ subscription plan**, with clear per-module explanations (`reason: PLAN`) and 403 `PLAN_NOT_ENTITLED` on illegal activation attempts.
- **Usage limits** — server-side enforcement for students, counsellors, institution admins, document storage and monthly assessments, computed from live database records, with a 402 response carrying actual usage and an upgrade hint. Existing users/data are never blocked.
- **Revenue analytics** — `/super-admin/revenue` with collected revenue always separated from projected MRR/ARR, plan distribution, renewal pipeline, monthly series and payment outcomes — all computed from real records; zeros when no data exists.
- **Notifications** — 9 subscription notification event types rendered with institution branding and stored as previewable records. **No email is ever claimed as sent** (no delivery provider is integrated; status stays `NO_PROVIDER_CONFIGURED`).

## 2. Database schema changes

New models (all money as **integer minor units** — paise/cents; no floats, no provider-specific column types, identical on SQLite dev / PostgreSQL prod):

| Model | Purpose |
|---|---|
| `SubscriptionPlan` | plan catalogue (unique `code`, prices, limits, `enabledModules` JSON, status, display order) |
| `InstitutionSubscription` | the CURRENT subscription per institution (`institutionId` unique → races are hard errors) with commercial snapshot fields |
| `SubscriptionHistory` | immutable audit of every commercial change |
| `Payment` | orders/attempts; provider refs; `idempotencyKey` unique; `@@unique([provider, providerPaymentId])`; NO card data (PCI posture) |
| `Invoice` | issued invoices with snapshotted billing data, unique `number`, unique `paymentId` |
| `BillingProfile` | per-institution GST/billing details |
| `PaymentWebhookEvent` | `@@unique([provider, eventId])` — replay/duplicate protection with payload snapshots |
| `SubscriptionNotification` | notification event records with rendered snapshots |

No existing model was duplicated or structurally changed — `Institution` only gained relations. Reversible PostgreSQL migration: `db/sql/phase5-postgres-up.sql` + `phase5-postgres-down.sql` (**provided, NOT applied** — production migrations are an explicit approval step). The dev SQLite database was backed up before the change (`db/backups/pre-phase2-2026-12-31T04-51-17.db`) and pushed with `prisma db push`.

> Note discovered during review: `db/sql/phase4-postgres-up.sql` creates `institution_domains` (snake_case), while the Prisma model table is `InstitutionDomain` (CamelCase, as verified in the dev DB). Production must reconcile that mismatch before applying Phase 5 SQL; documented here for the operator.

## 3. The three example plans

Seeded by `npm run seed:plans` (idempotent; re-runs preserve configured prices):

- **STARTER** — 200 students / 5 counsellors / 3 admins / 2 GB / 200 assessments/mo; 10 core modules; standard support.
- **PROFESSIONAL** — 1,500 / 25 / 8, 20 GB, 2,000 assessments/mo; 16 modules incl. psychometric assessments, university exploration, career guidance; priority support; custom domain + white-label.
- **ENTERPRISE** — unlimited limits; all 19 modules; dedicated support; custom domain + white-label.

All three are seeded as **DRAFT with price 0** — they are configurable examples, not invented pricing. The platform operator must set real prices and activate them in `/super-admin/plans` before anything can be sold.

## 4. Money handling

- Stored: integer minor units (`amountMinor`, `baseAmountMinor`, `totalMinor`).
- Parsed: user input ("₹1,499.50" / "1499") → minor units via `parseMajorToMinor` (never silently coerces).
- Displayed: `formatMinor` (₹ with en-IN grouping); PDFs use ASCII-safe `formatMinorAscii` ("INR 1,499.00") because the PDF base-14 fonts have no ₹ glyph.
- GST: configurable via SystemConfig (`billing.gst.enabled`, `billing.gst.rateBps` — basis points, 1800 = 18.00%). **Disabled by default; no tax rate is hardcoded as universal.**

## 5. Entitlement layer (how it integrates with Phase 4)

```
effective availability = platform policy (config.platformEnabled)
                      ∩ institution toggle (InstitutionModule.enabled)
                      ∩ subscription plan (SubscriptionPlan.enabledModules)
```

- No subscription → **no plan layer**; the Phase 4 default environment is fully preserved (regression-tested).
- `TRIALING` / `ACTIVE` / `PAST_DUE` → plan entitlements in force.
- `CANCELLED` → entitlements retained until the end of the paid period.
- `SUSPENDED` / `EXPIRED` → no module entitled (students keep their data — access to existing data is never blocked, only subscription-gated modules).
- `guardModuleApi` denials now include `reason` (`PLATFORM` | `INSTITUTION` | `PLAN`) and plan context; `PLAN` denials are audited as `MODULE_PLAN_ENTITLEMENT_DENIED`.
- Enabling a not-entitled module via `PUT /api/institution/modules` → `403 PLAN_NOT_ENTITLED` with an upgrade hint.
- The plan layer can only REMOVE modules — never re-enable something withdrawn by the platform.

## 6. Payment integration status (honest)

| Gateway | Code | Credentials | Status |
|---|---|---|---|
| Razorpay | real REST + HMAC verification (`orders` API, checkout signature `HMAC(order_id|payment_id, secret)`, webhook `HMAC(rawBody, webhookSecret)`) | `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | **SANDBOX / NOT CONFIGURED** — checkout answers 503 |
| Stripe | real REST + verification (hosted Checkout Session, server-side session retrieval for verify, `t=…,v1=…` webhook signature with 5-min replay tolerance) | `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` (+ optional SUCCESS/CANCEL URLs) | **SANDBOX / NOT CONFIGURED** — checkout answers 503 |
| Manual | offline payments recorded by Super Admins (bank transfer / UPI / cheque) with reference + note | — | **OPERATIONAL** — records payment, activates/renews subscription, issues invoice |

**Remaining steps to go live** (documented, not faked):
1. Create gateway accounts (test mode first) and set the env variables above.
2. Register webhooks: `payment.captured` / `payment.failed` / `refund.processed` → `/api/payments/webhook/razorpay`; `checkout.session.completed` / `payment_intent.payment_failed` / `charge.refunded` → `/api/payments/webhook/stripe`.
3. Re-run `npm run test:phase5` (signature schemes are unit-tested) and exercise one test transaction end to end.
4. Only then present checkout as operational.

Security invariants: card data never touches the platform; browser success claims are never trusted; every activation path requires server-side signature verification or an audited Super Admin action; webhook duplicates/replays are no-ops (`(provider, eventId)` unique); fulfilment is idempotent (payment status guards).

## 7. Usage limits & enforcement

Limits per plan: `maxStudents`, `maxCounsellors`, `maxAdmins` (admin-flavoured roles), `maxStorageMb` (sum of `AcademicDocument.sizeKb` of the institution's students), `maxMonthlyAssessments` (TestAttempt count in the current month).

Enforcement points (server-side):
- `POST /api/super-admin/institutions/[id]/users` — grant/activation of accounts (runs BEFORE the platform transaction; existing members are unaffected).
- `POST /api/tests/[id]/submit` — new assessment submissions by institution members.
- `POST /api/profile/documents` — new document uploads (storage).
- Response: **402** `{ error: "USAGE_LIMIT_REACHED", kind, planCode, usage, upgradeHint }`.

## 8. APIs added

Super Admin (`requireSuperAdmin`):
`GET/POST /api/super-admin/plans` · `GET/PATCH/DELETE /api/super-admin/plans/[id]` ·
`GET/POST /api/super-admin/subscriptions` · `GET/PATCH /api/super-admin/subscriptions/[id]` (actions: `change_plan`, `extend`, `set_renewal`, `discount`, `cancel`, `suspend`, `reactivate`, `expire`, `mark_past_due`) ·
`GET/POST /api/super-admin/payments` (manual recording) · `POST /api/super-admin/payments/[id]/refund` ·
`GET /api/super-admin/invoices` · `GET /api/super-admin/revenue` ·
`GET/PUT /api/super-admin/billing/settings` (GST etc.) · `POST /api/super-admin/billing/run-reminders`

Institution (session-resolved tenant + `manage_institution_billing` or INSTITUTION_ADMIN):
`GET /api/institution/billing` · `GET/PUT /api/institution/billing/profile` ·
`GET /api/institution/billing/invoices/[id]` (`?format=pdf[&download=1]`) ·
`GET /api/institution/billing/plans` · `POST /api/institution/billing/checkout` · `POST /api/institution/billing/checkout/verify` · `GET /api/institution/billing/notifications`

Public webhooks (signature-verified): `POST /api/payments/webhook/razorpay` · `POST /api/payments/webhook/stripe`

Modified: `GET /api/modules/me` (+ `reasons`, `plan`), `GET /api/institution/modules` (+ `planEntitled`, `subscriptionPlan`), `PUT /api/institution/modules` (rejects `PLAN_NOT_ENTITLED`), `GET /api/super-admin/stats` (real subscription figures), `POST /api/super-admin/institutions/[id]/users` (usage limits), `POST /api/tests/[id]/submit` (assessment limit), `POST /api/profile/documents` (storage limit).

## 9. Screens

Super Admin (existing shell, new "Commercialisation" nav group): `/super-admin/plans`, `/super-admin/subscriptions`, `/super-admin/revenue` (+ dashboard subscription card now real).
Institution (existing shell, new "Commercialisation" group): `/institution/settings/billing`; the modules manager shows a "Not in plan" state for non-entitled modules.

## 10. Permission model

- New tenant permission key: **`manage_institution_billing`** — default for `INSTITUTION_ADMIN` (code constants + `scripts/seed-institution-roles.ts` upsert; **re-run `npm run seed:tenant-roles` on environments seeded before Phase 5**).
- Billing routes accept `manage_institution_billing` **or** the INSTITUTION_ADMIN owner role (documented resilience against pre-Phase-5 role rows), resolved from the authenticated session — client-supplied institution ids are never trusted (Phase 2 rule).
- Plan catalogue / revenue / platform payments remain Super Admin only.

## 11. Testing (all executed)

| Suite | Command | Result |
|---|---|---|
| Phase 5 billing (service/DB level) | `npm run test:phase5` | **77 passed, 0 failed** |
| Phase 5 security & isolation (live HTTP) | `npm run test:phase5:e2e` (server started with `RAZORPAY_WEBHOOK_SECRET=… TENANT_ROOT_DOMAIN=testroot.local npm run dev`) | **49 passed, 0 failed** |
| Phase 2 tenancy regression | `npm run test:tenancy` | **43 passed, 0 failed** |
| Phase 2 security regression | `npm run test:tenancy:e2e` | **42 passed, 0 failed** |
| Phase 4 white-label regression | `npx tsx scripts/test-phase4-whitelabel.ts` | **92 passed, 0 failed** |
| TypeScript | `npx tsc --noEmit` | 45 pre-existing errors — identical count on the Phase 4 baseline; **0 new** |
| ESLint | `npm run lint` | 2 pre-existing errors (Phase 3/4 files untouched by Phase 5); Phase 5 files clean |
| Production build | `npx next build` | ✓ compiled, 89 routes, standalone output |

Bugs the new suites caught and fixed during development (kept for the record): a zod-v4 `.partial()` default-wipe on plan updates; a nested-transaction timeout in the payment pipeline; the invoice not linked to its payment; usage-limit enforcement originally inside the platform transaction.

## 12. Deployment & production approval requirements

Work happened only on `phase-5-commercialisation`; `main` is untouched (nothing pushed). Before production:

1. **Database:** review + apply `db/sql/phase5-postgres-up.sql` on production PostgreSQL (reversible via the down file) after taking a production backup; reconcile the phase-4 `institution_domains` naming mismatch noted in §2.
2. **Role seed:** run `npm run seed:tenant-roles` (adds `manage_institution_billing`).
3. **Plans:** review the three DRAFT example plans, set real pricing, activate.
4. **Payments:** complete the gateway onboarding checklist in §6 — until then the platform correctly shows the sandbox banner and answers 503 on checkout.
5. **Tax:** have the operator's tax advisor configure GST (`/api/super-admin/billing/settings`) — no rate is hardcoded.
6. **Scheduler:** run `POST /api/super-admin/billing/run-reminders` (expiry sweep + reminder records) periodically — cron recommendation: daily 06:00 IST.
7. RLS remains DISABLED (unchanged Phase 3/4 posture); billing tables are enforced at the API guard layer and are documented for the future RLS policy family (`institutionId = app.current_institution_id OR app.platform_role = 'super_admin'`).

## 13. Known limitations

- No operational email delivery — notification records are stored and previewable; the delivery seam (`deliverNotification`) returns `NO_PROVIDER_CONFIGURED` (by design, honest).
- Refunds are RECORDED (and reflected in payment/invoice state); pushing refunds to the gateway API automatically is future work once credentials exist.
- Razorpay Checkout.js opens only from the browser when `RAZORPAY_KEY_ID` exists; the institutional UI currently surfaces the sandbox state honestly.
- One plan change applies immediately and restarts the period (no automated proration — Super Admins use audited manual discounts/extensions for commercial adjustments).
