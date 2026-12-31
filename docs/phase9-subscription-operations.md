# Phase 9 — Commercial Subscription Operations (WP-5)

> Branch `p9-wp5-subscriptions` · completes "Phase 9 — commercial subscriptions"
> on the EXISTING Phase 5 billing system (nothing rebuilt). The audit-findings
> section below was committed first (`4d28877`) and states what already existed
> vs what this work package added.

**Test evidence (REAL):** `DATABASE_URL=file:/home/z/my-project/.p9-worktree/.wp5-subscriptions/db/dev-wp.db npx tsx scripts/p9/test-phase9-subscriptions.ts`
→ **87 passed, 0 failed** (self-cleaning, re-runnable — verified green twice in a row,
zero leftover rows, GST config restored).

## Audit findings — what ALREADY existed vs what WP-5 added

WP-5 rebuilds Phase 9's commercial layer **on top of the existing Phase 5 billing
system**; nothing was rebuilt. Verified against the worktree at `0656bbd`:

### Already existed (Phase 5 + Phase 9 WP-7) — NOT touched except where listed

- **`src/lib/billing/subscriptions.ts`** — full lifecycle service:
  `assignSubscription` (incl. `startWithTrial` → `TRIALING` + `trialEndsAt` + `currentPeriodEnd = trial end`),
  `changeSubscriptionPlan` (immediate switch, period restart, upgrade/downgrade classification by price),
  `extendSubscription`, `setRenewalDate`, `applyManualDiscount`, `transitionSubscriptionStatus`
  (matrix-validated, history + audit + notification per mutation), `renewSubscription`
  (re-snapshots plan's CURRENT prices, preserves manual discount), `sweepExpiredSubscriptions`
  (TRIALING lapsed → EXPIRED, ACTIVE lapsed → PAST_DUE, PAST_DUE past grace → EXPIRED),
  `PAST_DUE_GRACE_DAYS = 7`.
- **`src/lib/billing/plans.ts`** — plan CRUD (`createPlan` DRAFT-first, `updatePlan`
  with truly-partial update schema, `deletePlan` never-sold-DRAFT-only, archive
  immutability), module-key validation against `INSTITUTION_MODULE_KEYS`,
  `platformAuditInstitutionId` bootstrap.
- **`src/lib/billing/invoices.ts`** — `getPlatformBillingConfig`/`setPlatformBillingConfig`
  (GST via `SystemConfig` keys `billing.gst.*`, deliberately disabled by default — no
  hardcoded universal rate), sequential invoice numbering with collision retry,
  `computeInvoiceTotals` (discount → GST bps), `issueInvoice` (snapshotting billing
  name/address/GSTIN at issue time, `taxExempt` respected).
- **`src/lib/billing/money.ts`** — integer-minor-units-only helpers
  (`formatMinor`, `parseMajorToMinor`, `applyRateBps`, `applyDiscountPercent`).
- **`src/lib/billing/payments/**`** — Razorpay/Stripe gateways (real REST adapters,
  signature verification: checkout HMAC + webhook HMAC + Stripe `t=…,v1=…` header with
  tolerance), `createCheckoutOrder`, `verifyCheckoutPayment`, `markPaymentPaidAndFulfil`
  (idempotent fulfil → renew/assign inside transaction → invoice), webhook pipeline
  (`processWebhook`: signature-first, `PaymentWebhookEvent` unique (provider,eventId)
  replay protection), manual payments + refunds.
- **`src/lib/billing/usage.ts` / `revenue.ts` / `entitlements.ts`** — live usage
  measurement + 402 enforcement with `planCode` in the error payload; revenue
  analytics from real records only; the plan entitlement layer over the Phase 4
  module engine.
- **`src/lib/billing/notifications.ts`** — `recordSubscriptionNotification` single
  choke point with the Phase 9 WP-7 honest email hook already inside it (one real
  `sendTransactionalEmail` attempt, honest outcome written back; non-blocking),
  `runRenewalReminderScan` (TRIALING/ACTIVE within 7 days, 20h idempotency).
- **`scripts/phase5-seed-plans.ts`** — three example plans (STARTER/PROFESSIONAL/
  ENTERPRISE) seeded as DRAFT with 0 prices ("configure before activation").
- **Super Admin plans/subscriptions** — pages (`/super-admin/plans`,
  `/super-admin/subscriptions`), APIs (`/api/super-admin/plans[/id]`,
  `/api/super-admin/subscriptions[/id]` with the full commercial PATCH toolkit),
  views (`src/components/super-admin/plans-view.tsx`, `subscriptions-view.tsx`).
- **Institution billing** — `/institution/settings/billing` page +
  `src/components/institution/billing-view.tsx` (current plan card, usage bars,
  invoices/payments/notifications, checkout dialog, GSTIN billing-profile form).
- **GST data model** — `BillingProfile.gstin/.pan/.taxExempt`,
  `Invoice.gstin/.taxRateBps/.taxAmountMinor/.totalMinor` all present in
  `prisma/schema.prisma`; GST settings API `/api/super-admin/billing/settings`
  (GET/PUT, audited) present.
- **Entitlement rejection payload** — enabling a module outside the plan returns
  `403 PLAN_NOT_ENTITLED` with `plan: { code, name, status }` from
  `src/lib/tenant/branding-service.ts` (Phase 5).

### Gaps WP-5 closed (added in this work package)

1. **No real commercial catalogue** — the three seeded plans were DRAFT with ₹0
   prices. → Five-plan ACTIVE catalogue (STARTER / PROFESSIONAL / ENTERPRISE /
   PARTNER / CUSTOM) via an extended, idempotent seed.
2. **No configurable pricing at assignment/change time** — `baseAmountMinor` was
   always copied from the plan. → `priceOverrideMinor` + `priceOverrideReason`
   (reason required when the override differs from the plan price) on both assign
   and change; `PRICE_OVERRIDE` history rows; override chip in the UI.
3. **No upgrade proration / scheduled downgrade** — plan changes restarted the
   period with no commercial adjustment. → immediate upgrade + proration invoice
   for the remaining days; downgrades scheduled at period end via a
   `pendingPlanChange` envelope in the subscription `notes` JSON, applied in BOTH
   renewal paths (service `renewSubscription` and the payment pipeline's
   `renewSubscriptionLocal`).
4. **Trials ended in EXPIRED unconditionally** — the sweep never checked for a
   verified payment. → TRIALING past `trialEndsAt` converts to ACTIVE only when a
   PAID payment exists for the period, else EXPIRED; trial badge + days-remaining
   in the Super Admin view; trial countdown in the institution billing view.
5. **Dunning was sweep-only** — the webhook `payment.failed` path recorded the
   failure but did not move an ACTIVE subscription to PAST_DUE, and no payment
   reminders existed. → webhook FAILED dunning hook (ACTIVE → PAST_DUE +
   notification), grace-day reminders at days 1/3/6 (`runDunningReminderScan`,
   same-day idempotent), day-7 sweep expiry (already existed), recovery on payment
   success (already existed via fulfilment).
6. **GST settings UI absent** — the audited API existed but no Super Admin surface
   used it. → "GST & invoicing" settings card in the Super Admin plans view.
7. **No CUSTOM self-serve exclusion** — a quote-based plan would have appeared in
   the institution checkout catalogue. → `CUSTOM` excluded from
   `/api/institution/billing/plans` and rejected at checkout.
8. **No Phase 9 subscription test suite** — → `scripts/p9/test-phase9-subscriptions.ts`.

### Disclosed exceptions taken inside `src/lib/billing/payments/index.ts`

Exactly two surgical edits, documented as allowed by the WP-5 brief:

- **FAILED-webhook dunning hook** — in `processWebhook`'s `event.paymentStatus ===
  "FAILED"` branch, a payment linked to an ACTIVE subscription now transitions the
  subscription to PAST_DUE (matrix-validated, history + audit + notification).
- **Pending-downgrade application in the renewal path** — `renewSubscriptionLocal`
  now consumes the `pendingPlanChange` envelope (via the shared resolver exported
  from `subscriptions.ts`) so gateway renewals and offline renewals behave
  identically.

Everything else in the payment pipeline is untouched.

---

## 1. Plan catalogue + pricing rationale

`scripts/phase5-seed-plans.ts` now seeds the REAL commercial catalogue
(`npx tsx scripts/phase5-seed-plans.ts`, idempotent upserts — re-running resets
the five SYSTEM plan codes to these canonical figures; operator-created plans
are never touched). Resulting rows from the seed run against the dev DB:

| Code | Status | Monthly | Annual | Trial | Students | Modules | Support | Extras |
|---|---|---|---|---|---|---|---|---|
| STARTER | ACTIVE | ₹1,499 | ₹14,999 (10× mo ≈ 2 months free) | 14d | 200 | 10 | Standard | — |
| PROFESSIONAL | ACTIVE | ₹4,999 | ₹49,999 | 14d | 1,500 | 20 | Priority | custom domain · white-label |
| ENTERPRISE | ACTIVE | ₹14,999 | ₹149,999 | 30d | unlimited | all 26 | Dedicated | custom domain · white-label |
| PARTNER | ACTIVE | ₹0 (revenue share) | ₹0 | 0 | 10,000 | all 26 | Dedicated | custom domain · white-label |
| CUSTOM | ACTIVE | ₹0 (quote-based) | ₹0 | 0 | unlimited | all 26 | Dedicated | hidden from self-serve |

Pricing rationale:
- **Annual = 10× monthly** for STARTER (the Phase 9 brief specifies ₹14,999 = 10 × ₹1,499), i.e. ~2 months free — the standard SaaS annual incentive. PROFESSIONAL/ENTERPRISE follow the same shape (₹49,999 / ₹149,999).
- **PARTNER (₹0)** is a revenue-share tier: the partner resells the platform and settles OUTSIDE the payment gateway under the partnership agreement. Checkout of a ₹0 plan is rejected with `PRICE_NOT_CONFIGURED` (Phase 5 guard, kept) — partners are assigned by Super Admins only.
- **CUSTOM (₹0)** is quote-based: terms are negotiated per institution and applied through audited price overrides (below). The `CUSTOM` code is reserved: it is excluded from `/api/institution/billing/plans` and rejected at checkout (`SELF_SERVE_DISABLED`, 409) even when the planId is posted directly.
- All `enabledModules` are validated against `INSTITUTION_MODULE_KEYS` at seed time (a drift fails loudly instead of seeding invalid entitlements).

## 2. Price override policy

`priceOverrideMinor` (integer, 0..1,000,000,000 minor units) + `priceOverrideReason`
(10–500 chars) are accepted by BOTH `POST /api/super-admin/subscriptions` (assign)
and its `change_plan` action:

- An override **equal to the catalogue price** is a no-op (no reason needed, no record).
- An override **differing from the catalogue price** REQUIRES a reason; missing/short → `OVERRIDE_REASON_REQUIRED` (400).
- Applied overrides write `baseAmountMinor` (the commercial snapshot the payment pipeline charges against) **plus** an immutable `SubscriptionHistory` row with `changeType: "PRICE_OVERRIDE"` (`overrideMinor`, `planPriceMinor`, `reason`) plus a TenantAuditLog entry.
- UI: the Super Admin assign dialog has an "Override the catalogue price" switch; the subscriptions table shows an **override chip** whenever a subscription's amount differs from its plan's current catalogue price (the reason lives in the history sheet).

## 3. Trial lifecycle semantics

- Assign with `startWithTrial` on a plan with `trialDays > 0` → `TRIALING`, `trialEndsAt == currentPeriodEnd`.
- Scheduled sweep (`sweepExpiredSubscriptions`, safe to re-run):
  - TRIALING past `trialEndsAt` **with a verified (PAID) payment for the period** → converted via full renewal semantics (ACTIVE, new period, `RENEWED` history) — a payment is never fabricated.
  - TRIALING past `trialEndsAt` **without** a verified payment → `EXPIRED`.
- UI: Super Admin subscriptions view shows a **trial badge with days remaining** (amber when ≤ 3 days); the institution billing view shows a trial countdown banner in the final week + "N days left" on the trial row.

## 4. Upgrade / downgrade semantics

- **Upgrade (new effective amount > current)**: IMMEDIATE. Plan switches, period restarts, and an **UNPAID proration invoice** covers the difference for the remaining days: `fraction = remaining / span`; `due = round(newNet × fraction) − round(oldNet × fraction)` (both net of the carried-over manual discount; same billing interval only — an interval change restarts the period and is not prorated). Worked example from the suite: STARTER ₹1,499 → PROFESSIONAL ₹4,999 at the exact half-point → credit 74,950 + charge 2,49,950 → **due ₹1,750.00**, printed by the test. The invoice is UNPAID on purpose — collect via gateway/manual payment; nothing pretends money arrived. `PRORATION_INVOICED` + `UPGRADED` history rows are written.
- **Downgrade (new effective amount < current)**: SCHEDULED at period end (the paid-for terms are honoured). A `pendingPlanChange` envelope is stored in the subscription `notes` JSON (`{ text, pendingPlanChange }` — plain-text notes keep working for readers unaware of the envelope), with `DOWNGRADE_SCHEDULED` history. `applyImmediately: true` forces an immediate switch.
- **Application at renewal — both paths**: `renewSubscription` (offline) AND the payment pipeline's `renewSubscriptionLocal` (gateway/manual renewals) consume a due envelope (shared `resolvePendingPlanChange`): switch plan + scheduled amount (the agreed commercial term), clear the envelope, write `DOWNGRADED`/`UPGRADED`/`PLAN_CHANGED` history (`via: renewal_pending_change` / `payment_pipeline`). If the scheduled plan is gone or no longer ACTIVE the change is skipped honestly (`PENDING_CHANGE_SKIPPED`) instead of applying stale terms.
- UI: **pending-downgrade chip** ("↓ STARTER at period end") in the Super Admin table; a "Plan change scheduled" banner in the institution billing view.

## 5. Dunning semantics

1. A **signature-verified** `payment.failed` webhook (Razorpay HMAC-SHA256 over the raw body; replay-safe via `PaymentWebhookEvent (provider, eventId)`) on a payment linked to an ACTIVE subscription transitions it **ACTIVE → PAST_DUE** (matrix-validated, history + audit) and records `PAYMENT_FAILED`. This is the disclosed WP-5 edit inside `processWebhook`.
2. **Reminders at grace days 1 / 3 / 6** (`runDunningReminderScan`, wired into `POST /api/super-admin/billing/run-reminders` alongside the sweep and renewal reminders): one `DUNNING_REMINDER` per (subscription, episode, threshold) — the episode anchors at the subscription's `currentPeriodEnd` (the moment it went past due) and the rendered text embeds a deterministic `grace day N` marker, so same-day or repeated scans never duplicate a reminder. Rows carry the REAL email-delivery outcome (WP-7 hook; `NO_PROVIDER_CONFIGURED` without a provider, never a fake `SENT`).
3. **Expiry**: the sweep expires PAST_DUE after `PAST_DUE_GRACE_DAYS = 7` days without payment.
4. **Recovery**: any successful payment (gateway webhook, verified checkout, or recorded manual payment) renews the subscription and restores **ACTIVE** with a fresh period + invoice.

## 6. GST configuration — operator steps

Existing since Phase 5 (verified, not rebuilt): `BillingProfile.gstin/.pan/.taxExempt`, `Invoice.gstin/.taxRateBps/.taxAmountMinor/.totalMinor`, the audited API `/api/super-admin/billing/settings` (GET/PUT), `computeInvoiceTotals` (discount **before** tax), and issue-time snapshotting.

What WP-5 added: the missing Super Admin UI surface — **"GST & invoicing settings" card on /super-admin/plans**.

Operating procedure:
1. Sign in as Super Admin → **Plans** → *GST & invoicing settings*.
2. Set the platform GSTIN, billing email and invoice prefix; toggle **Apply GST on invoices** and enter the rate (e.g. 18 → 1800 bps). Have your tax advisor confirm the applicable treatment first — the platform ships with GST **disabled / 0 bps** and hardcodes no universal rate.
3. Institutions enter their own GSTIN (and tax-exempt flag) under **Billing details** in their billing page; a tax-exempt institution never carries a GSTIN on its invoices.
4. Every change is audited (`BILLING_SETTINGS_UPDATED`); configuration is stored in `SystemConfig` keys `billing.gst.*`. New invoices immediately use the configured terms; issued invoices are never rewritten.
5. Verify with the suite's GST section (18% on ₹4,999 → tax ₹899.82, total ₹5,898.82; 10% discount applies before tax).

## 7. Super Admin operating procedures (quick reference)

- **Assign**: Subscriptions → *Assign plan* (ACTIVE plans only; optional trial; optional audited price override).
- **Upgrade**: row → *Change plan* — applies immediately + proration invoice (UNPAID; collect via checkout or *record a manual payment*).
- **Downgrade**: row → *Change plan* — scheduled automatically; verify the pending-downgrade chip; it lands at renewal whichever path renews.
- **Collections**: revenue view for real collected figures; manual payments under the institution; refunds via the payments console.
- **Billing job**: Billing → run-reminders (sweep + renewal reminders + dunning reminders; all idempotent).
- **Trials**: watch the trial badge; a trial converts automatically ONLY with a verified payment.
- **CUSTOM/PARTNER**: assign from Subscriptions with an override/revenue-share note; they never appear in self-serve checkout.

## 8. Honest limitations (sandbox)

- **No real gateway traffic**: Razorpay/Stripe REST adapters require credentials; in this sandbox `configurationStatus()` is unconfigured, checkout answers 503 `PROVIDER_NOT_CONFIGURED`, and all money-movement tests use signature-verified webhook vectors + recorded manual payments (the Phase 5 posture, unchanged). No payment was collected, refunded or emailed in this environment.
- **Notifications**: records are real; delivery is honest (`NO_PROVIDER_CONFIGURED` unless a provider is configured via WP-7 env).
- **The proration model** is time-fraction based on the current period and only covers same-interval upgrades; interval switches and credits on forced-immediate downgrades are operator-handled (documented above).
- **Dunning reminder timing** is evaluated when the scan runs (cron/`run-reminders`); the platform does not wake itself up — a scheduled job (Phase 8 jobs runner) or the Super Admin button triggers it.
- **GST treatment** (place of supply, registration) is a business/tax decision — the mechanism is configurable; the correct rate for your business is not.
- `DUNNING_REMINDER` type + `PAST_DUE_GRACE_DAYS`/`DUNNING_REMINDER_GRACE_DAYS` moved into `billing/constants.ts` (additive; `subscriptions.ts` re-exports the constant for Phase 5 callers).
