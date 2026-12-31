# Phase 9 — Commercial Subscription Operations (WP-5)

> Status: work-in-progress scaffolding — the full operations guide is completed in the
> `docs(phase-9): subscription operations` commit. Audit findings below are already final.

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
