-- ============================================================================
-- PHASE 5 — COMMERCIALISATION: PostgreSQL schema extension
-- ============================================================================
-- STATUS: PROVIDED, NOT AUTO-APPLIED to production. This is the reversible
-- companion of the `prisma db push` already applied to the dev SQLite
-- database (backup: db/backups/pre-phase2-2026-12-31T04-51-17.db).
--
-- WHAT IT DOES
--   Adds the eight Phase 5 commercialisation tables:
--     subscription_plans        — platform plan catalogue (Super Admin)
--     institution_subscriptions — the CURRENT subscription per institution
--     subscription_histories    — immutable commercial change history
--     payments                  — payment orders/attempts (no card data)
--     invoices                  — issued invoices (snapshotted billing data)
--     billing_profiles          — per-institution GST/billing details
--     payment_webhook_events    — webhook replay/duplicate protection
--     subscription_notifications— notification event records (no provider yet)
--
-- MONEY
--   All monetary columns are INTEGER minor units (paise/cents) — no floats,
--   no decimals, provider-agnostic (SQLite dev + PostgreSQL prod identical).
--
-- NAMING NOTE
--   Table names match the Prisma client expectations EXACTLY (CamelCase
--   model names, like every other table in this project — see phase2-
--   postgres-up.sql). NOTE: phase4-postgres-up.sql used the snake_case name
--   "institution_domains" which does NOT match the Prisma model table
--   "InstitutionDomain"; production must reconcile that before this file is
--   applied (documented in docs/PHASE5_IMPLEMENTATION.md).
--
-- REVERSIBILITY
--   db/sql/phase5-postgres-down.sql reverses this file completely.
--
-- RLS NOTE
--   RLS remains DISABLED (unchanged Phase 3/4 posture — see the Phase 5
--   report's security section). These tables are enforced at the API guard
--   layer; when the RLS rollout happens, subscription/invoice/payment rows
--   are institution-scoped by "institutionId" and should join the tenant
--   policy family with institution_id = app.current_institution_id OR
--   app.platform_role = 'super_admin'.
-- ============================================================================

CREATE TABLE IF NOT EXISTS "SubscriptionPlan" (
    "id"                      TEXT NOT NULL PRIMARY KEY,
    "code"                    TEXT NOT NULL,
    "name"                    TEXT NOT NULL,
    "description"             TEXT,
    "monthlyPriceMinor"       INTEGER NOT NULL DEFAULT 0,
    "annualPriceMinor"        INTEGER NOT NULL DEFAULT 0,
    "currency"                TEXT NOT NULL DEFAULT 'INR',
    "trialDays"               INTEGER NOT NULL DEFAULT 0,
    "maxStudents"             INTEGER NOT NULL DEFAULT -1,
    "maxCounsellors"          INTEGER NOT NULL DEFAULT -1,
    "maxAdmins"               INTEGER NOT NULL DEFAULT -1,
    "maxStorageMb"            INTEGER NOT NULL DEFAULT -1,
    "maxMonthlyAssessments"   INTEGER NOT NULL DEFAULT -1,
    "enabledModules"          TEXT NOT NULL DEFAULT '[]',
    "supportLevel"            TEXT NOT NULL DEFAULT 'STANDARD',
    "customDomainAllowed"     BOOLEAN NOT NULL DEFAULT false,
    "whiteLabelAllowed"       BOOLEAN NOT NULL DEFAULT false,
    "status"                  TEXT NOT NULL DEFAULT 'DRAFT',
    "displayOrder"            INTEGER NOT NULL DEFAULT 0,
    "isSystemPlan"            BOOLEAN NOT NULL DEFAULT false,
    "createdAt"               TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"               TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "SubscriptionPlan_code_key" ON "SubscriptionPlan"("code");
CREATE INDEX IF NOT EXISTS "SubscriptionPlan_status_displayOrder_idx" ON "SubscriptionPlan"("status", "displayOrder");

CREATE TABLE IF NOT EXISTS "InstitutionSubscription" (
    "id"                 TEXT NOT NULL PRIMARY KEY,
    "institutionId"      TEXT NOT NULL,
    "planId"             TEXT NOT NULL,
    "planCode"           TEXT NOT NULL,
    "planName"           TEXT NOT NULL,
    "billingInterval"    TEXT NOT NULL DEFAULT 'MONTHLY',
    "currency"           TEXT NOT NULL DEFAULT 'INR',
    "baseAmountMinor"    INTEGER NOT NULL DEFAULT 0,
    "discountPercent"    INTEGER NOT NULL DEFAULT 0,
    "status"             TEXT NOT NULL DEFAULT 'ACTIVE',
    "startedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currentPeriodEnd"   TIMESTAMP(3) NOT NULL,
    "trialEndsAt"        TIMESTAMP(3),
    "cancelledAt"        TIMESTAMP(3),
    "expiredAt"          TIMESTAMP(3),
    "cancelReason"       TEXT,
    "autoRenew"          BOOLEAN NOT NULL DEFAULT true,
    "notes"              TEXT,
    "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InstitutionSubscription_institutionId_fkey"
        FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "InstitutionSubscription_planId_fkey"
        FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "InstitutionSubscription_institutionId_key" ON "InstitutionSubscription"("institutionId");
CREATE INDEX IF NOT EXISTS "InstitutionSubscription_status_idx" ON "InstitutionSubscription"("status");
CREATE INDEX IF NOT EXISTS "InstitutionSubscription_planId_status_idx" ON "InstitutionSubscription"("planId", "status");
CREATE INDEX IF NOT EXISTS "InstitutionSubscription_currentPeriodEnd_idx" ON "InstitutionSubscription"("currentPeriodEnd");

CREATE TABLE IF NOT EXISTS "SubscriptionHistory" (
    "id"               TEXT NOT NULL PRIMARY KEY,
    "subscriptionId"   TEXT NOT NULL,
    "institutionId"    TEXT NOT NULL,
    "actorUserId"      TEXT,
    "changeType"       TEXT NOT NULL,
    "previousStatus"   TEXT,
    "newStatus"        TEXT,
    "previousPlanCode" TEXT,
    "newPlanCode"      TEXT,
    "details"          TEXT,
    "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionHistory_subscriptionId_fkey"
        FOREIGN KEY ("subscriptionId") REFERENCES "InstitutionSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SubscriptionHistory_institutionId_fkey"
        FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "SubscriptionHistory_subscriptionId_createdAt_idx" ON "SubscriptionHistory"("subscriptionId", "createdAt");
CREATE INDEX IF NOT EXISTS "SubscriptionHistory_institutionId_createdAt_idx" ON "SubscriptionHistory"("institutionId", "createdAt");

CREATE TABLE IF NOT EXISTS "Payment" (
    "id"                 TEXT NOT NULL PRIMARY KEY,
    "institutionId"      TEXT NOT NULL,
    "subscriptionId"     TEXT,
    "provider"           TEXT NOT NULL,
    "providerOrderId"    TEXT,
    "providerPaymentId"  TEXT,
    "providerRefundId"   TEXT,
    "amountMinor"        INTEGER NOT NULL,
    "currency"           TEXT NOT NULL DEFAULT 'INR',
    "status"             TEXT NOT NULL DEFAULT 'CREATED',
    "failureReason"      TEXT,
    "refundedMinor"      INTEGER NOT NULL DEFAULT 0,
    "refundReason"       TEXT,
    "invoiceId"          TEXT,
    "idempotencyKey"     TEXT,
    "verifiedAt"         TIMESTAMP(3),
    "webhookProcessedAt" TIMESTAMP(3),
    "rawOrder"           TEXT,
    "rawVerify"          TEXT,
    "rawWebhook"         TEXT,
    "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_institutionId_fkey"
        FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_subscriptionId_fkey"
        FOREIGN KEY ("subscriptionId") REFERENCES "InstitutionSubscription"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_provider_providerPaymentId_key" ON "Payment"("provider", "providerPaymentId");
CREATE INDEX IF NOT EXISTS "Payment_institutionId_createdAt_idx" ON "Payment"("institutionId", "createdAt");
CREATE INDEX IF NOT EXISTS "Payment_status_idx" ON "Payment"("status");
CREATE INDEX IF NOT EXISTS "Payment_subscriptionId_idx" ON "Payment"("subscriptionId");

CREATE TABLE IF NOT EXISTS "Invoice" (
    "id"               TEXT NOT NULL PRIMARY KEY,
    "number"           TEXT NOT NULL,
    "institutionId"    TEXT NOT NULL,
    "subscriptionId"   TEXT,
    "paymentId"        TEXT,
    "planCode"         TEXT NOT NULL,
    "planName"         TEXT NOT NULL,
    "billingInterval"  TEXT NOT NULL,
    "periodStart"      TIMESTAMP(3) NOT NULL,
    "periodEnd"        TIMESTAMP(3) NOT NULL,
    "baseAmountMinor"  INTEGER NOT NULL,
    "discountMinor"    INTEGER NOT NULL DEFAULT 0,
    "taxRateBps"       INTEGER NOT NULL DEFAULT 0,
    "taxAmountMinor"   INTEGER NOT NULL DEFAULT 0,
    "totalMinor"       INTEGER NOT NULL,
    "currency"         TEXT NOT NULL DEFAULT 'INR',
    "status"           TEXT NOT NULL DEFAULT 'UNPAID',
    "issuedAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt"            TIMESTAMP(3),
    "paidAt"           TIMESTAMP(3),
    "institutionName"  TEXT NOT NULL,
    "billingAddress"   TEXT,
    "gstin"            TEXT,
    "paymentRef"        TEXT,
    "notes"            TEXT,
    "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_institutionId_fkey"
        FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Invoice_subscriptionId_fkey"
        FOREIGN KEY ("subscriptionId") REFERENCES "InstitutionSubscription"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_number_key" ON "Invoice"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_paymentId_key" ON "Invoice"("paymentId");
CREATE INDEX IF NOT EXISTS "Invoice_institutionId_issuedAt_idx" ON "Invoice"("institutionId", "issuedAt");
CREATE INDEX IF NOT EXISTS "Invoice_status_idx" ON "Invoice"("status");

CREATE TABLE IF NOT EXISTS "BillingProfile" (
    "id"            TEXT NOT NULL PRIMARY KEY,
    "institutionId" TEXT NOT NULL,
    "billingName"   TEXT,
    "billingEmail"  TEXT,
    "phone"         TEXT,
    "addressLine1"  TEXT,
    "addressLine2"  TEXT,
    "city"          TEXT,
    "state"         TEXT,
    "postalCode"    TEXT,
    "country"       TEXT NOT NULL DEFAULT 'IN',
    "gstin"         TEXT,
    "pan"           TEXT,
    "taxExempt"     BOOLEAN NOT NULL DEFAULT false,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingProfile_institutionId_fkey"
        FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "BillingProfile_institutionId_key" ON "BillingProfile"("institutionId");

CREATE TABLE IF NOT EXISTS "PaymentWebhookEvent" (
    "id"              TEXT NOT NULL PRIMARY KEY,
    "provider"        TEXT NOT NULL,
    "eventId"         TEXT NOT NULL,
    "eventType"       TEXT,
    "signatureValid"  BOOLEAN NOT NULL DEFAULT false,
    "payload"         TEXT NOT NULL,
    "paymentId"       TEXT,
    "processedAt"     TIMESTAMP(3),
    "processingError" TEXT,
    "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentWebhookEvent_provider_eventId_key" ON "PaymentWebhookEvent"("provider", "eventId");

CREATE TABLE IF NOT EXISTS "SubscriptionNotification" (
    "id"                TEXT NOT NULL PRIMARY KEY,
    "institutionId"     TEXT NOT NULL,
    "subscriptionId"    TEXT,
    "type"              TEXT NOT NULL,
    "subject"           TEXT NOT NULL,
    "text"              TEXT NOT NULL,
    "html"              TEXT NOT NULL,
    "status"            TEXT NOT NULL DEFAULT 'PENDING',
    "recipientEmail"    TEXT,
    "provider"          TEXT,
    "providerMessageId" TEXT,
    "failureReason"     TEXT,
    "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt"            TIMESTAMP(3),

    CONSTRAINT "SubscriptionNotification_institutionId_fkey"
        FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "SubscriptionNotification_institutionId_createdAt_idx" ON "SubscriptionNotification"("institutionId", "createdAt");
CREATE INDEX IF NOT EXISTS "SubscriptionNotification_type_status_idx" ON "SubscriptionNotification"("type", "status");
