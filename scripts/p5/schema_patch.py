#!/usr/bin/env python3
"""
PHASE 5 — Prisma schema extension (idempotent patcher).

Adds the commercialisation models to prisma/schema.prisma:
  SubscriptionPlan, InstitutionSubscription, SubscriptionHistory, Payment,
  Invoice, BillingProfile, PaymentWebhookEvent, SubscriptionNotification
plus the reverse relations on Institution.

Design decisions (documented in docs/PHASE5_IMPLEMENTATION.md):
  - Money is stored as INTEGER MINOR UNITS (paise/cents) on every billing
    model — decimal-safe, float-free and identical on SQLite (dev) and
    PostgreSQL (prod). The schema is provider-switched, so no @db.* attrs.
  - All enums stay string unions (SQLite has no Prisma enums) — the vocab
    lives in src/lib/billing/constants.ts, mirroring the Phase 2 pattern.
  - No existing model (Institution, User, TenantMembership,
    InstitutionModule, TenantAuditLog) is duplicated or modified beyond
    adding relations.
"""
import sys

SCHEMA = "prisma/schema.prisma"

RELATION_ANCHOR = """  domains         InstitutionDomain[]
  tenantAuditLogs TenantAuditLog[]
"""

RELATION_ADDITION = """  domains         InstitutionDomain[]
  tenantAuditLogs TenantAuditLog[]
  // ---- Phase 5: commercialisation relations ----
  subscription      InstitutionSubscription?
  billingProfile    BillingProfile?
  payments          Payment[]
  invoices          Invoice[]
  subscriptionHistory SubscriptionHistory[]
  subscriptionNotifications SubscriptionNotification[]
"""

MODELS = '''
// ============================================================================
// PHASE 5 — COMMERCIALISATION: subscription plans, billing & payments
// ============================================================================
// Money convention: EVERY amount on these models is an INTEGER in minor
// units (paise for INR, cents for USD — amountMinor fields), never a float
// and never a decimal string. This is decimal-safe and works identically on
// SQLite (dev) and PostgreSQL (prod) with zero provider-specific attributes.
//
// Enum values are string unions documented in src/lib/billing/constants.ts
// (same pattern as the Phase 2 tenant models, because SQLite has no enums).

// Platform catalogue of subscription plans, configured by the Super Admin
// in /super-admin/plans. The three seeded example plans (STARTER,
// PROFESSIONAL, ENTERPRISE) are CONFIGURABLE EXAMPLES, not hardcoded
// commercial restrictions — prices default to 0 and must be set by the
// platform operator before any paid subscription is sold.
model SubscriptionPlan {
  id                 String   @id @default(cuid())
  code               String   @unique // uppercase plan code, e.g. STARTER
  name               String
  description        String?
  // Prices in minor units per billing interval. 0 = not yet configured.
  monthlyPriceMinor  Int      @default(0)
  annualPriceMinor   Int      @default(0)
  currency           String   @default("INR") // ISO-4217; INR initially
  trialDays          Int      @default(0) // free trial length when assigned
  // Usage limits. -1 = unlimited (Enterprise-style custom terms).
  maxStudents        Int      @default(-1)
  maxCounsellors     Int      @default(-1)
  maxAdmins          Int      @default(-1)
  maxStorageMb       Int      @default(-1)
  maxMonthlyAssessments Int  @default(-1)
  // JSON array of InstitutionModuleKeys this plan ENTITLES (Phase 5
  // entitlement layer on top of the Phase 4 module engine).
  enabledModules     String   @default("[]")
  supportLevel       String   @default("STANDARD") // STANDARD | PRIORITY | DEDICATED
  customDomainAllowed Boolean @default(false)
  whiteLabelAllowed  Boolean  @default(false)
  status             String   @default("DRAFT") // DRAFT | ACTIVE | INACTIVE | ARCHIVED
  displayOrder       Int      @default(0)
  isSystemPlan       Boolean  @default(false) // seeded example plan
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  subscriptions      InstitutionSubscription[]

  @@index([status, displayOrder])
}

// The CURRENT subscription of an institution (one row per institution —
// the unique constraint makes races produce a hard error instead of silent
// duplicates). Historical commercial terms are preserved in
// SubscriptionHistory rows, never overwritten.
model InstitutionSubscription {
  id                 String   @id @default(cuid())
  institutionId      String   @unique
  planId             String
  // Commercial snapshot at assignment time — a plan may later change, the
  // subscription keeps the terms it was sold on (renewals re-snapshot).
  planCode           String
  planName           String
  billingInterval    String   @default("MONTHLY") // MONTHLY | ANNUAL
  currency           String   @default("INR")
  baseAmountMinor    Int      @default(0) // plan price for the chosen interval
  discountPercent    Int      @default(0) // manual discount, 0-100
  // TRIALING | ACTIVE | PAST_DUE | SUSPENDED | CANCELLED | EXPIRED
  status             String   @default("ACTIVE")
  startedAt          DateTime @default(now())
  currentPeriodStart DateTime @default(now())
  currentPeriodEnd   DateTime // renewal / expiry date of the current period
  trialEndsAt        DateTime?
  cancelledAt        DateTime?
  expiredAt          DateTime?
  cancelReason       String?
  autoRenew         Boolean  @default(true)
  notes              String?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  institution        Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  plan               SubscriptionPlan @relation(fields: [planId], references: [id], onDelete: Restrict)
  payments           Payment[]
  invoices           Invoice[]
  history            SubscriptionHistory[]

  @@index([status])
  @@index([planId, status])
  @@index([currentPeriodEnd])
}

// Immutable commercial audit of every subscription change (who changed
// what, from which terms to which terms). Complements TenantAuditLog.
model SubscriptionHistory {
  id               String   @id @default(cuid())
  subscriptionId   String
  institutionId    String
  actorUserId      String? // null = system (webhook, scheduled job)
  // ASSIGNED | PLAN_CHANGED | UPGRADED | DOWNGRADED | EXTENDED | RENEWED |
  // TRIAL_STARTED | CANCELLED | SUSPENDED | REACTIVATED | DISCOUNT_APPLIED |
  // RENEWAL_DATE_CHANGED | STATUS_CHANGED
  changeType       String
  previousStatus   String?
  newStatus        String?
  previousPlanCode String?
  newPlanCode      String?
  details          String? // JSON: periods, amounts, reason…
  createdAt        DateTime @default(now())

  subscription     InstitutionSubscription @relation(fields: [subscriptionId], references: [id], onDelete: Cascade)
  institution      Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)

  @@index([subscriptionId, createdAt])
  @@index([institutionId, createdAt])
}

// One row per payment attempt/order. NEVER stores card data (PCI): only
// provider references, server-verified signatures state and JSON snapshots
// of the order/verify/webhook payloads (which themselves never contain
// card numbers or CVV — gateways never return them).
model Payment {
  id                String   @id @default(cuid())
  institutionId     String
  subscriptionId    String?
  provider          String // RAZORPAY | STRIPE | MANUAL
  providerOrderId   String? // gateway order / checkout-session id
  providerPaymentId String? // gateway payment intent id
  providerRefundId  String?
  amountMinor       Int // amount being collected, minor units
  currency          String   @default("INR")
  // CREATED | PENDING | FAILED | REFUNDED | PARTIALLY_REFUNDED
  status            String   @default("CREATED")
  failureReason     String?
  refundedMinor     Int      @default(0)
  refundReason      String?
  invoiceId         String? // set once an invoice was issued for this payment
  idempotencyKey    String?  @unique // order id / client key — duplicate protection
  verifiedAt        DateTime? // server-side signature verification time
  webhookProcessedAt DateTime?
  rawOrder          String? // JSON snapshot of creation request/response
  rawVerify         String? // JSON snapshot of verification request (no card data)
  rawWebhook        String? // JSON snapshot of the webhook event
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  subscription      InstitutionSubscription? @relation(fields: [subscriptionId], references: [id], onDelete: SetNull)

  @@unique([provider, providerPaymentId])
  @@index([institutionId, createdAt])
  @@index([status])
  @@index([subscriptionId])
}

// Invoice issued for a successful subscription payment (or created as
// UNPAID for manual/offline collection). Billing-name/address/GSTIN are
// SNAPSHOTTED at issue time so later profile edits never rewrite history.
model Invoice {
  id               String   @id @default(cuid())
  number           String   @unique // INV-YYYY-NNNNNN
  institutionId    String
  subscriptionId   String?
  paymentId        String?  @unique
  planCode         String
  planName         String
  billingInterval  String
  periodStart      DateTime
  periodEnd        DateTime
  baseAmountMinor  Int
  discountMinor    Int      @default(0)
  taxRateBps       Int      @default(0) // basis points: 1800 = 18.00% (configurable GST)
  taxAmountMinor   Int      @default(0)
  totalMinor       Int
  currency         String   @default("INR")
  // UNPAID | PAID | VOID | REFUNDED
  status           String   @default("UNPAID")
  issuedAt         DateTime @default(now())
  dueAt            DateTime?
  paidAt           DateTime?
  institutionName  String // billing snapshot
  billingAddress   String? // JSON snapshot of the BillingProfile at issue time
  gstin            String?
  paymentRef       String?
  notes            String?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  institution      Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  subscription     InstitutionSubscription? @relation(fields: [subscriptionId], references: [id], onDelete: SetNull)

  @@index([institutionId, issuedAt])
  @@index([status])
}

// GST / billing details of an institution (editable by institution admins
// with the billing permission; used to populate invoices).
model BillingProfile {
  id            String   @id @default(cuid())
  institutionId String   @unique
  billingName   String?
  billingEmail  String?
  phone         String?
  addressLine1  String?
  addressLine2  String?
  city          String?
  state         String?
  postalCode    String?
  country       String   @default("IN")
  gstin         String?
  pan           String?
  taxExempt     Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  institution   Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
}

// Webhook replay / duplicate-delivery protection: every incoming webhook is
// recorded here BEFORE processing; the unique (provider, eventId) makes a
// replay a no-op. Payload snapshots are kept for reconciliation.
model PaymentWebhookEvent {
  id              String   @id @default(cuid())
  provider        String // RAZORPAY | STRIPE
  eventId         String // provider event id (or synthetic id when absent)
  eventType       String?
  signatureValid  Boolean  @default(false)
  payload         String // JSON body snapshot
  paymentId       String? // resolved Payment
  processedAt     DateTime?
  processingError String?
  createdAt       DateTime @default(now())

  @@unique([provider, eventId])
}

// Subscription notification event records (Phase 5). The platform has NO
// operational email provider yet, so status stays PENDING /
// NO_PROVIDER_CONFIGURED — recorded and previewable, never faked as sent.
model SubscriptionNotification {
  id              String   @id @default(cuid())
  institutionId   String
  subscriptionId  String?
  // TRIAL_STARTED | TRIAL_EXPIRY_APPROACHING | SUBSCRIPTION_ACTIVATED |
  // PAYMENT_SUCCESSFUL | PAYMENT_FAILED | RENEWAL_APPROACHING |
  // SUBSCRIPTION_EXPIRED | SUBSCRIPTION_SUSPENDED | SUBSCRIPTION_CANCELLED
  type            String
  subject         String
  text           String // rendered body snapshot
  html           String
  status          String   @default("PENDING") // PENDING | NO_PROVIDER_CONFIGURED | SENT | FAILED
  recipientEmail  String?
  provider        String? // filled only when a real provider exists
  providerMessageId String?
  failureReason   String?
  createdAt       DateTime @default(now())
  sentAt          DateTime?

  institution     Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)

  @@index([institutionId, createdAt])
  @@index([type, status])
}
'''


def main() -> int:
    with open(SCHEMA, "r", encoding="utf-8") as fh:
        schema = fh.read()

    changed = False

    if "model SubscriptionPlan" not in schema:
        if RELATION_ANCHOR not in schema:
            print("FATAL: Institution relation anchor not found", file=sys.stderr)
            return 1
        schema = schema.replace(RELATION_ANCHOR, RELATION_ADDITION, 1)
        if not schema.endswith("\n"):
            schema += "\n"
        schema += MODELS
        changed = True
        print("schema: Phase 5 models + relations appended")
    elif "subscriptionNotifications SubscriptionNotification[]" not in schema:
        print("FATAL: models exist but Institution relations are missing — inconsistent state",
              file=sys.stderr)
        return 1
    else:
        print("schema: Phase 5 models already present — no change")

    if changed:
        with open(SCHEMA, "w", encoding="utf-8") as fh:
            fh.write(schema)
    return 0


if __name__ == "__main__":
    sys.exit(main())
