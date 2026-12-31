// ============================================================================
// PHASE 5 — Commercialisation constants (single source of truth)
// ============================================================================
// Mirrors the Phase 2 tenant pattern: the Prisma schema is provider-switched
// between SQLite (dev) and PostgreSQL (prod) and SQLite has no Prisma enums,
// so every billing "enum" is a string union validated here.

// ---- Subscription plan statuses ---------------------------------------------

export const PLAN_STATUSES = ["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"] as const
export type PlanStatus = (typeof PLAN_STATUSES)[number]

/** Allowed plan lifecycle transitions (any unlisted transition is rejected). */
export const PLAN_STATUS_TRANSITIONS: Record<PlanStatus, PlanStatus[]> = {
  DRAFT: ["ACTIVE", "ARCHIVED"], // publish | discard
  ACTIVE: ["INACTIVE", "ARCHIVED"], // pause sales | retire
  INACTIVE: ["ACTIVE", "ARCHIVED"], // resume | retire
  ARCHIVED: [], // terminal — history, never assignable again
}

export function isPlanStatus(value: unknown): value is PlanStatus {
  return typeof value === "string" && (PLAN_STATUSES as readonly string[]).includes(value)
}

export function canTransitionPlanStatus(from: PlanStatus, to: PlanStatus): boolean {
  return PLAN_STATUS_TRANSITIONS[from]?.includes(to) ?? false
}

/** Only ACTIVE plans can be assigned / sold to institutions. */
export function isPlanAssignable(status: PlanStatus): boolean {
  return status === "ACTIVE"
}

// ---- Billing intervals ---------------------------------------------------------

export const BILLING_INTERVALS = ["MONTHLY", "ANNUAL"] as const
export type BillingInterval = (typeof BILLING_INTERVALS)[number]

export function isBillingInterval(value: unknown): value is BillingInterval {
  return typeof value === "string" && (BILLING_INTERVALS as readonly string[]).includes(value)
}

/** Months in one billing cycle of the given interval. */
export function intervalMonths(interval: BillingInterval): number {
  return interval === "ANNUAL" ? 12 : 1
}

// ---- Subscription statuses ------------------------------------------------------

export const SUBSCRIPTION_STATUSES = [
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "SUSPENDED",
  "CANCELLED",
  "EXPIRED",
] as const
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number]

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  TRIALING: "Trialing",
  ACTIVE: "Active",
  PAST_DUE: "Past due",
  SUSPENDED: "Suspended",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
}

/**
 * Allowed subscription lifecycle transitions. Anything not listed is
 * rejected by the subscription service (and by the API layer), so commercial
 * history can never be silently corrupted.
 */
export const SUBSCRIPTION_STATUS_TRANSITIONS: Record<SubscriptionStatus, SubscriptionStatus[]> = {
  TRIALING: ["ACTIVE", "CANCELLED", "EXPIRED", "SUSPENDED"], // convert | abort | lapse | hold
  ACTIVE: ["PAST_DUE", "SUSPENDED", "CANCELLED", "EXPIRED"],
  PAST_DUE: ["ACTIVE", "SUSPENDED", "CANCELLED", "EXPIRED"], // recovered | held | churned
  SUSPENDED: ["ACTIVE", "CANCELLED", "EXPIRED"], // restored | churned
  CANCELLED: ["ACTIVE", "TRIALING"], // reactivated (new terms) | re-trial
  EXPIRED: ["ACTIVE", "TRIALING"], // renewed | re-trial
}

export function isSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return typeof value === "string" && (SUBSCRIPTION_STATUSES as readonly string[]).includes(value)
}

export function canTransitionSubscriptionStatus(
  from: SubscriptionStatus,
  to: SubscriptionStatus,
): boolean {
  return SUBSCRIPTION_STATUS_TRANSITIONS[from]?.includes(to) ?? false
}

/** Statuses whose plan entitlements apply to the module engine. */
export function isEntitledSubscriptionStatus(status: SubscriptionStatus): boolean {
  return status === "TRIALING" || status === "ACTIVE" || status === "PAST_DUE"
}

// ---- Payment model ---------------------------------------------------------------

export const PAYMENT_PROVIDERS = ["RAZORPAY", "STRIPE", "MANUAL"] as const
export type PaymentProviderName = (typeof PAYMENT_PROVIDERS)[number]

export function isPaymentProviderName(value: unknown): value is PaymentProviderName {
  return typeof value === "string" && (PAYMENT_PROVIDERS as readonly string[]).includes(value)
}

export const PAYMENT_STATUSES = [
  "CREATED",
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  CREATED: "Created",
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Partially refunded",
}

// ---- Invoice model -----------------------------------------------------------------

export const INVOICE_STATUSES = ["UNPAID", "PAID", "VOID", "REFUNDED"] as const
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  UNPAID: "Unpaid",
  PAID: "Paid",
  VOID: "Void",
  REFUNDED: "Refunded",
}

// ---- Support levels -------------------------------------------------------------------

export const SUPPORT_LEVELS = ["STANDARD", "PRIORITY", "DEDICATED"] as const
export type SupportLevel = (typeof SUPPORT_LEVELS)[number]

export function isSupportLevel(value: unknown): value is SupportLevel {
  return typeof value === "string" && (SUPPORT_LEVELS as readonly string[]).includes(value)
}

export const SUPPORT_LEVEL_LABELS: Record<SupportLevel, string> = {
  STANDARD: "Standard support",
  PRIORITY: "Priority support",
  DEDICATED: "Dedicated support",
}

// ---- Dunning (payment-failure recovery) ---------------------------------------------------

/**
 * Grace period (days) an ACTIVE subscription stays PAST_DUE after a failed
 * renewal payment before the sweep expires it. Reminders fire at days 1/3/6
 * (see runDunningReminderScan); a successful payment restores ACTIVE at any
 * point during the window.
 */
export const PAST_DUE_GRACE_DAYS = 7

/** Grace days on which dunning payment reminders are recorded (same-day idempotent). */
export const DUNNING_REMINDER_GRACE_DAYS = [1, 3, 6] as const

// ---- Subscription history change types ---------------------------------------------------

export const SUBSCRIPTION_CHANGE_TYPES = [
  "ASSIGNED",
  "PLAN_CHANGED",
  "UPGRADED",
  "DOWNGRADED",
  "EXTENDED",
  "RENEWED",
  "TRIAL_STARTED",
  "CANCELLED",
  "SUSPENDED",
  "REACTIVATED",
  "DISCOUNT_APPLIED",
  "RENEWAL_DATE_CHANGED",
  "STATUS_CHANGED",
] as const
export type SubscriptionChangeType = (typeof SUBSCRIPTION_CHANGE_TYPES)[number]

// ---- Notification types ------------------------------------------------------------------

export const SUBSCRIPTION_NOTIFICATION_TYPES = [
  "TRIAL_STARTED",
  "TRIAL_EXPIRY_APPROACHING",
  "SUBSCRIPTION_ACTIVATED",
  "PAYMENT_SUCCESSFUL",
  "PAYMENT_FAILED",
  "DUNNING_REMINDER", // PHASE 9 (WP-5): grace-period payment reminder (days 1/3/6)
  "RENEWAL_APPROACHING",
  "SUBSCRIPTION_EXPIRED",
  "SUBSCRIPTION_SUSPENDED",
  "SUBSCRIPTION_CANCELLED",
] as const
export type SubscriptionNotificationType = (typeof SUBSCRIPTION_NOTIFICATION_TYPES)[number]

export const SUBSCRIPTION_NOTIFICATION_TYPE_LABELS: Record<SubscriptionNotificationType, string> = {
  TRIAL_STARTED: "Trial started",
  TRIAL_EXPIRY_APPROACHING: "Trial expiry approaching",
  SUBSCRIPTION_ACTIVATED: "Subscription activated",
  PAYMENT_SUCCESSFUL: "Payment successful",
  PAYMENT_FAILED: "Payment failed",
  DUNNING_REMINDER: "Dunning payment reminder",
  RENEWAL_APPROACHING: "Renewal approaching",
  SUBSCRIPTION_EXPIRED: "Subscription expired",
  SUBSCRIPTION_SUSPENDED: "Subscription suspended",
  SUBSCRIPTION_CANCELLED: "Subscription cancelled",
}

export function isSubscriptionNotificationType(
  value: unknown,
): value is SubscriptionNotificationType {
  return (
    typeof value === "string" &&
    (SUBSCRIPTION_NOTIFICATION_TYPES as readonly string[]).includes(value)
  )
}

// ---- Platform billing configuration (SystemConfig keys) -------------------------------------

// GST is deliberately NOT hardcoded as a universal rate — Indian GST on
// SaaS depends on place-of-supply rules and must be CONFIGURED (and
// reviewed by the operator's tax advisor) before any invoice is issued.
// Defaults: tax disabled + 0 bps until the platform owner configures it.
export const BILLING_CONFIG_KEYS = {
  GST_ENABLED: "billing.gst.enabled",
  GST_RATE_BPS: "billing.gst.rateBps",
  GSTIN: "billing.gstin",
  INVOICE_PREFIX: "billing.invoice.prefix",
  BILLING_EMAIL: "billing.email",
} as const

export type PlatformBillingConfig = {
  gstEnabled: boolean
  gstRateBps: number // basis points, 1800 = 18.00%
  gstin: string | null
  invoicePrefix: string
  billingEmail: string | null
}

export const DEFAULT_BILLING_CONFIG: PlatformBillingConfig = {
  gstEnabled: false,
  gstRateBps: 0,
  gstin: null,
  invoicePrefix: "INV",
  billingEmail: null,
}

// ---- Usage limit types -----------------------------------------------------------------------

export const USAGE_LIMIT_KINDS = [
  "students",
  "counsellors",
  "admins",
  "storageMb",
  "monthlyAssessments",
] as const
export type UsageLimitKind = (typeof USAGE_LIMIT_KINDS)[number]

export const USAGE_LIMIT_KIND_LABELS: Record<UsageLimitKind, string> = {
  students: "Student accounts",
  counsellors: "Counsellor accounts",
  admins: "Institution administrators",
  storageMb: "Document storage (MB)",
  monthlyAssessments: "Assessments this month",
}

// ---- Renewal reminder scheduling ----------------------------------------------------------------

/** Days before a renewal/trial end that the approaching-reminders are created. */
export const RENEWAL_REMINDER_DAYS = 7
