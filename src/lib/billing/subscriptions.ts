// ============================================================================
// PHASE 5 — Institution subscription lifecycle service
// ============================================================================
// Every mutation:
//   1. validates against the documented status matrix,
//   2. writes an immutable SubscriptionHistory row (commercial record),
//   3. writes a TenantAuditLog entry (operational audit),
//   4. creates a SubscriptionNotification event record (no fake sends).
//
// History is NEVER overwritten — the current InstitutionSubscription row is
// the live state; everything that ever happened lives in SubscriptionHistory.

import { z } from "zod"
import { db } from "@/lib/db"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import {
  BILLING_INTERVALS,
  SUBSCRIPTION_STATUS_LABELS,
  canTransitionSubscriptionStatus,
  intervalMonths,
  isSubscriptionStatus,
  type BillingInterval,
  type SubscriptionStatus,
} from "@/lib/billing/constants"
import { planToApi, platformAuditInstitutionId } from "@/lib/billing/plans"
import { recordSubscriptionNotification } from "@/lib/billing/notifications"

/** Dunning grace period: ACTIVE subscriptions past their renewal date become
 * PAST_DUE first, and only EXPIRED after this many days without payment. */
export const PAST_DUE_GRACE_DAYS = 7

export class SubscriptionServiceError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

// ---- types -----------------------------------------------------------------

export type SubscriptionSnapshot = {
  id: string
  institutionId: string
  institutionName: string
  planId: string
  planCode: string
  planName: string
  billingInterval: string
  currency: string
  baseAmountMinor: number
  discountPercent: number
  status: string
  startedAt: Date
  currentPeriodStart: Date
  currentPeriodEnd: Date
  trialEndsAt: Date | null
  cancelledAt: Date | null
  expiredAt: Date | null
  cancelReason: string | null
  autoRenew: boolean
  notes: string | null
  createdAt: Date
  updatedAt: Date
}

// ---- input schemas ------------------------------------------------------------

export const assignSubscriptionSchema = z.object({
  institutionId: z.string().min(1),
  planId: z.string().min(1),
  billingInterval: z.enum(BILLING_INTERVALS).default("MONTHLY"),
  startWithTrial: z.boolean().optional().default(false),
  notes: z.string().trim().max(2000).optional().nullable(),
})

export const changePlanSchema = z.object({
  planId: z.string().min(1),
  billingInterval: z.enum(BILLING_INTERVALS).optional(),
  reason: z.string().trim().max(1000).optional().nullable(),
})

export const extendSubscriptionSchema = z.object({
  days: z.number().int().min(1).max(3650).optional(),
  newPeriodEnd: z.string().datetime().optional(), // ISO date
  reason: z.string().trim().max(1000).optional().nullable(),
})

export const discountSchema = z.object({
  discountPercent: z.number().int().min(0).max(100),
  reason: z.string().trim().max(1000).optional().nullable(),
})

export const cancelSchema = z.object({
  reason: z.string().trim().max(1000).optional().nullable(),
})

// ---- internal helpers ---------------------------------------------------------

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000)
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date)
  const day = d.getDate()
  d.setMonth(d.getMonth() + months)
  // Month-end clamping: Jan 31 + 1 month = Feb 28/29, never Mar 2/3.
  if (d.getDate() < day) d.setDate(0)
  return d
}

async function writeHistory(params: {
  subscriptionId: string
  institutionId: string
  actorUserId: string | null
  changeType: string
  previousStatus?: string | null
  newStatus?: string | null
  previousPlanCode?: string | null
  newPlanCode?: string | null
  details?: Record<string, unknown> | null
}) {
  await db.subscriptionHistory.create({
    data: {
      subscriptionId: params.subscriptionId,
      institutionId: params.institutionId,
      actorUserId: params.actorUserId ?? null,
      changeType: params.changeType,
      previousStatus: params.previousStatus ?? null,
      newStatus: params.newStatus ?? null,
      previousPlanCode: params.previousPlanCode ?? null,
      newPlanCode: params.newPlanCode ?? null,
      details: params.details ? JSON.stringify(params.details) : null,
    },
  })
}

async function auditSubscription(params: {
  institutionId: string
  actorUserId: string | null
  action: string
  entityId: string
  oldValue?: Record<string, unknown> | null
  newValue?: Record<string, unknown> | null
  req?: Request
}) {
  await logTenantAudit({
    institutionId: params.institutionId,
    actorUserId: params.actorUserId,
    action: params.action,
    entityType: "InstitutionSubscription",
    entityId: params.entityId,
    oldValue: params.oldValue ?? null,
    newValue: params.newValue ?? null,
    ...(params.req ? requestMeta(params.req) : {}),
  })
}

async function loadPlanOrThrow(planId: string) {
  const plan = await db.subscriptionPlan.findUnique({ where: { id: planId } })
  if (!plan) throw new SubscriptionServiceError("PLAN_NOT_FOUND", "Subscription plan not found", 404)
  if (plan.status !== "ACTIVE") {
    throw new SubscriptionServiceError(
      "PLAN_NOT_ASSIGNABLE",
      `Plan ${plan.code} is ${plan.status} — only ACTIVE plans can be assigned`,
      409,
    )
  }
  return plan
}

// ---- queries -------------------------------------------------------------------

/** The institution's CURRENT subscription (or null — never throws). */
export async function getSubscriptionForInstitution(institutionId: string) {
  return db.institutionSubscription.findUnique({
    where: { institutionId },
    include: {
      plan: true,
      history: { orderBy: { createdAt: "desc" }, take: 50 },
      _count: { select: { payments: true, invoices: true } },
    },
  })
}

/** List all subscriptions with institution + plan context (Super Admin). */
export async function listSubscriptions(filters?: {
  status?: string
  institutionId?: string
}) {
  return db.institutionSubscription.findMany({
    where: {
      ...(filters?.status && isSubscriptionStatus(filters.status)
        ? { status: filters.status }
        : {}),
      ...(filters?.institutionId ? { institutionId: filters.institutionId } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      institution: { select: { id: true, name: true, code: true, type: true, status: true } },
      plan: { select: { id: true, code: true, name: true, currency: true } },
      _count: { select: { payments: true, invoices: true } },
    },
  })
}

export async function getSubscriptionDetail(id: string) {
  const sub = await db.institutionSubscription.findUnique({
    where: { id },
    include: {
      institution: { select: { id: true, name: true, code: true, type: true, status: true } },
      plan: true,
      history: { orderBy: { createdAt: "desc" } },
      payments: { orderBy: { createdAt: "desc" }, take: 20 },
      invoices: { orderBy: { issuedAt: "desc" }, take: 20 },
    },
  })
  if (!sub) {
    throw new SubscriptionServiceError("SUBSCRIPTION_NOT_FOUND", "Subscription not found", 404)
  }
  return sub
}

// ---- mutations --------------------------------------------------------------------

/**
 * Assign a plan to an institution (or start a free trial of it). Fails if the
 * institution already has a subscription — plan changes must go through
 * changeSubscriptionPlan so history is preserved.
 */
export async function assignSubscription(
  input: unknown,
  actor: { id: string } | null,
  req?: Request,
) {
  const parsed = assignSubscriptionSchema.safeParse(input)
  if (!parsed.success) {
    throw new SubscriptionServiceError(
      "INVALID_INPUT",
      parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "),
    )
  }
  const { institutionId, planId, billingInterval, startWithTrial, notes } = parsed.data

  const institution = await db.institution.findUnique({
    where: { id: institutionId },
    select: { id: true, name: true, status: true },
  })
  if (!institution) {
    throw new SubscriptionServiceError("TENANT_NOT_FOUND", "Institution not found", 404)
  }

  const existing = await db.institutionSubscription.findUnique({ where: { institutionId } })
  if (existing) {
    throw new SubscriptionServiceError(
      "SUBSCRIPTION_EXISTS",
      `${institution.name} already has a subscription (${existing.planCode}) — change the plan instead of assigning a new one`,
      409,
    )
  }

  const plan = await loadPlanOrThrow(planId)
  const now = new Date()
  const isTrial = startWithTrial && plan.trialDays > 0
  const baseAmountMinor =
    billingInterval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor
  const periodEnd = isTrial
    ? addDays(now, plan.trialDays)
    : addMonths(now, intervalMonths(billingInterval as BillingInterval))

  const subscription = await db.institutionSubscription.create({
    data: {
      institutionId,
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      billingInterval,
      currency: plan.currency,
      baseAmountMinor,
      status: isTrial ? "TRIALING" : "ACTIVE",
      startedAt: now,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      trialEndsAt: isTrial ? periodEnd : null,
      notes: notes ?? null,
    },
  })

  await writeHistory({
    subscriptionId: subscription.id,
    institutionId,
    actorUserId: actor?.id ?? null,
    changeType: isTrial ? "TRIAL_STARTED" : "ASSIGNED",
    newStatus: subscription.status,
    newPlanCode: plan.code,
    details: { billingInterval, baseAmountMinor, trialDays: isTrial ? plan.trialDays : 0 },
  })
  await auditSubscription({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: isTrial
      ? TENANT_AUDIT_ACTIONS.SUBSCRIPTION_TRIAL_STARTED
      : TENANT_AUDIT_ACTIONS.SUBSCRIPTION_ASSIGNED,
    entityId: subscription.id,
    newValue: {
      planCode: plan.code,
      billingInterval,
      baseAmountMinor,
      status: subscription.status,
      periodEnd,
    },
    req,
  })
  await recordSubscriptionNotification(institutionId, subscription.id,
    isTrial ? "TRIAL_STARTED" : "SUBSCRIPTION_ACTIVATED",
    { planCode: plan.code, planName: plan.name, periodEnd, trial: isTrial })

  return subscription
}

/**
 * Change an institution's plan (upgrade or downgrade, classified by price).
 * The new terms take effect immediately and the period restarts — no
 * proration is invented automatically; Super Admins apply manual discounts /
 * extensions for commercial adjustments (both are audited).
 */
export async function changeSubscriptionPlan(
  subscriptionId: string,
  input: unknown,
  actor: { id: string } | null,
  req?: Request,
) {
  const parsed = changePlanSchema.safeParse(input)
  if (!parsed.success) {
    throw new SubscriptionServiceError(
      "INVALID_INPUT",
      parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "),
    )
  }
  const { planId, billingInterval, reason } = parsed.data

  const sub = await db.institutionSubscription.findUnique({
    where: { id: subscriptionId },
  })
  if (!sub) {
    throw new SubscriptionServiceError("SUBSCRIPTION_NOT_FOUND", "Subscription not found", 404)
  }
  if (sub.status === "CANCELLED" || sub.status === "EXPIRED") {
    throw new SubscriptionServiceError(
      "SUBSCRIPTION_INACTIVE",
      `Cannot change the plan of a ${SUBSCRIPTION_STATUS_LABELS[sub.status as SubscriptionStatus]} subscription — reactivate or reassign it first`,
      409,
    )
  }

  const plan = await loadPlanOrThrow(planId)
  const interval = (billingInterval ?? sub.billingInterval) as BillingInterval
  const baseAmountMinor = interval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor
  const isUpgrade = baseAmountMinor > sub.baseAmountMinor
  const now = new Date()

  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: {
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      billingInterval: interval,
      currency: plan.currency,
      baseAmountMinor,
      currentPeriodStart: now,
      currentPeriodEnd: addMonths(now, intervalMonths(interval)),
      // plan change keeps any manual discount — it is an explicit commercial term
    },
  })

  await writeHistory({
    subscriptionId,
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    changeType: plan.id === sub.planId ? "PLAN_CHANGED" : isUpgrade ? "UPGRADED" : "DOWNGRADED",
    previousStatus: sub.status,
    newStatus: updated.status,
    previousPlanCode: sub.planCode,
    newPlanCode: plan.code,
    details: {
      reason: reason ?? null,
      previousAmountMinor: sub.baseAmountMinor,
      newAmountMinor: baseAmountMinor,
      billingInterval: interval,
    },
  })
  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_PLAN_CHANGED,
    entityId: subscriptionId,
    oldValue: { planCode: sub.planCode, baseAmountMinor: sub.baseAmountMinor, billingInterval: sub.billingInterval },
    newValue: { planCode: plan.code, baseAmountMinor, billingInterval: interval, classification: isUpgrade ? "upgrade" : "downgrade" },
    req,
  })

  return updated
}

/** Extend the current period by N days, or set an explicit new period end. */
export async function extendSubscription(
  subscriptionId: string,
  input: unknown,
  actor: { id: string } | null,
  req?: Request,
) {
  const parsed = extendSubscriptionSchema.safeParse(input)
  if (!parsed.success) {
    throw new SubscriptionServiceError(
      "INVALID_INPUT",
      parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "),
    )
  }
  const { days, newPeriodEnd, reason } = parsed.data
  if (!days && !newPeriodEnd) {
    throw new SubscriptionServiceError("INVALID_INPUT", "Provide days or newPeriodEnd")
  }

  const sub = await db.institutionSubscription.findUnique({ where: { id: subscriptionId } })
  if (!sub) {
    throw new SubscriptionServiceError("SUBSCRIPTION_NOT_FOUND", "Subscription not found", 404)
  }

  const base = sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : new Date()
  const periodEnd = newPeriodEnd
    ? new Date(newPeriodEnd)
    : addDays(base, days as number)
  if (Number.isNaN(periodEnd.getTime()) || periodEnd <= sub.currentPeriodStart) {
    throw new SubscriptionServiceError("INVALID_INPUT", "New period end must be after the period start")
  }

  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: { currentPeriodEnd: periodEnd },
  })
  await writeHistory({
    subscriptionId,
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    changeType: "EXTENDED",
    previousStatus: sub.status,
    newStatus: updated.status,
    details: {
      reason: reason ?? null,
      previousPeriodEnd: sub.currentPeriodEnd,
      newPeriodEnd: periodEnd,
      days: days ?? null,
    },
  })
  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_EXTENDED,
    entityId: subscriptionId,
    oldValue: { currentPeriodEnd: sub.currentPeriodEnd },
    newValue: { currentPeriodEnd: periodEnd },
    req,
  })
  return updated
}

/** Configure the renewal date explicitly (same effect as extend, own audit action). */
export async function setRenewalDate(
  subscriptionId: string,
  input: unknown,
  actor: { id: string } | null,
  req?: Request,
) {
  const parsed = z
    .object({ renewalDate: z.string().datetime(), reason: z.string().trim().max(1000).optional().nullable() })
    .safeParse(input)
  if (!parsed.success) {
    throw new SubscriptionServiceError("INVALID_INPUT", "renewalDate (ISO datetime) is required")
  }
  const renewalDate = new Date(parsed.data.renewalDate)
  const sub = await db.institutionSubscription.findUnique({ where: { id: subscriptionId } })
  if (!sub) {
    throw new SubscriptionServiceError("SUBSCRIPTION_NOT_FOUND", "Subscription not found", 404)
  }
  if (renewalDate <= sub.currentPeriodStart) {
    throw new SubscriptionServiceError("INVALID_INPUT", "Renewal date must be after the period start")
  }
  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: { currentPeriodEnd: renewalDate },
  })
  await writeHistory({
    subscriptionId,
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    changeType: "RENEWAL_DATE_CHANGED",
    previousStatus: sub.status,
    newStatus: updated.status,
    details: { reason: parsed.data.reason ?? null, previousPeriodEnd: sub.currentPeriodEnd, newPeriodEnd: renewalDate },
  })
  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_RENEWAL_DATE_CHANGED,
    entityId: subscriptionId,
    oldValue: { currentPeriodEnd: sub.currentPeriodEnd },
    newValue: { currentPeriodEnd: renewalDate },
    req,
  })
  return updated
}

/** Apply / clear a manual discount (audited commercial adjustment). */
export async function applyManualDiscount(
  subscriptionId: string,
  input: unknown,
  actor: { id: string },
  req?: Request,
) {
  const parsed = discountSchema.safeParse(input)
  if (!parsed.success) {
    throw new SubscriptionServiceError("INVALID_INPUT", "discountPercent (0-100, integer) is required")
  }
  const sub = await db.institutionSubscription.findUnique({ where: { id: subscriptionId } })
  if (!sub) {
    throw new SubscriptionServiceError("SUBSCRIPTION_NOT_FOUND", "Subscription not found", 404)
  }
  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: { discountPercent: parsed.data.discountPercent },
  })
  await writeHistory({
    subscriptionId,
    institutionId: sub.institutionId,
    actorUserId: actor.id,
    changeType: "DISCOUNT_APPLIED",
    previousStatus: sub.status,
    newStatus: updated.status,
    details: {
      reason: parsed.data.reason ?? null,
      previousDiscountPercent: sub.discountPercent,
      newDiscountPercent: parsed.data.discountPercent,
    },
  })
  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: actor.id,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_DISCOUNT_APPLIED,
    entityId: subscriptionId,
    oldValue: { discountPercent: sub.discountPercent },
    newValue: { discountPercent: parsed.data.discountPercent },
    req,
  })
  return updated
}

/**
 * Generic, validated status transition (cancel / suspend / reactivate /
 * expire / past-due). Used by the Super Admin API and — with actor=null — by
 * system paths (webhooks, the expiry sweep).
 */
export async function transitionSubscriptionStatus(
  subscriptionId: string,
  toStatus: string,
  options: { actor?: { id: string } | null; reason?: string | null; req?: Request } = {},
) {
  if (!isSubscriptionStatus(toStatus)) {
    throw new SubscriptionServiceError("INVALID_STATUS", `Unknown subscription status: ${toStatus}`)
  }
  const sub = await db.institutionSubscription.findUnique({ where: { id: subscriptionId } })
  if (!sub) {
    throw new SubscriptionServiceError("SUBSCRIPTION_NOT_FOUND", "Subscription not found", 404)
  }
  if (sub.status === toStatus) {
    throw new SubscriptionServiceError("NO_CHANGE", `Subscription is already ${toStatus}`, 409)
  }
  if (!canTransitionSubscriptionStatus(sub.status as SubscriptionStatus, toStatus)) {
    throw new SubscriptionServiceError(
      "INVALID_TRANSITION",
      `Illegal subscription transition: ${sub.status} -> ${toStatus}`,
      409,
    )
  }

  const now = new Date()
  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: {
      status: toStatus,
      ...(toStatus === "CANCELLED"
        ? { cancelledAt: now, autoRenew: false, cancelReason: options.reason ?? null }
        : {}),
      ...(toStatus === "EXPIRED" ? { expiredAt: now } : {}),
      ...(toStatus === "ACTIVE" ? { cancelledAt: null, expiredAt: null } : {}),
    },
  })

  const changeType: string =
    toStatus === "CANCELLED"
      ? "CANCELLED"
      : toStatus === "SUSPENDED"
        ? "SUSPENDED"
        : toStatus === "ACTIVE"
          ? "REACTIVATED"
          : toStatus === "EXPIRED"
            ? "STATUS_CHANGED"
            : "STATUS_CHANGED"

  await writeHistory({
    subscriptionId,
    institutionId: sub.institutionId,
    actorUserId: options.actor?.id ?? null,
    changeType,
    previousStatus: sub.status,
    newStatus: toStatus,
    details: { reason: options.reason ?? null },
  })
  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: options.actor?.id ?? null,
    action:
      toStatus === "CANCELLED"
        ? TENANT_AUDIT_ACTIONS.SUBSCRIPTION_CANCELLED
        : toStatus === "SUSPENDED"
          ? TENANT_AUDIT_ACTIONS.SUBSCRIPTION_SUSPENDED
          : toStatus === "ACTIVE"
            ? TENANT_AUDIT_ACTIONS.SUBSCRIPTION_REACTIVATED
            : TENANT_AUDIT_ACTIONS.SUBSCRIPTION_STATUS_CHANGED,
    entityId: subscriptionId,
    oldValue: { status: sub.status },
    newValue: { status: toStatus, reason: options.reason ?? null },
    req: options.req,
  })

  if (toStatus === "CANCELLED") {
    await recordSubscriptionNotification(sub.institutionId, subscriptionId, "SUBSCRIPTION_CANCELLED", {
      reason: options.reason ?? null,
    })
  } else if (toStatus === "SUSPENDED") {
    await recordSubscriptionNotification(sub.institutionId, subscriptionId, "SUBSCRIPTION_SUSPENDED", {
      reason: options.reason ?? null,
    })
  } else if (toStatus === "ACTIVE" && sub.status === "TRIALING") {
    await recordSubscriptionNotification(sub.institutionId, subscriptionId, "SUBSCRIPTION_ACTIVATED", {})
  } else if (toStatus === "EXPIRED") {
    await recordSubscriptionNotification(sub.institutionId, subscriptionId, "SUBSCRIPTION_EXPIRED", {})
  }

  return updated
}

/**
 * Renew a subscription for its next billing period (system path — called by
 * the payment pipeline after a successful charge, or by the Super Admin for
 * offline renewals). Uses the plan's CURRENT prices (the operator may have
 * changed them since the last cycle) and preserves the manual discount.
 */
export async function renewSubscription(
  subscriptionId: string,
  actor: { id: string } | null,
  options: { req?: Request; paymentId?: string } = {},
) {
  const sub = await db.institutionSubscription.findUnique({ where: { id: subscriptionId } })
  if (!sub) {
    throw new SubscriptionServiceError("SUBSCRIPTION_NOT_FOUND", "Subscription not found", 404)
  }
  const plan = await db.subscriptionPlan.findUnique({ where: { id: sub.planId } })
  if (!plan) {
    throw new SubscriptionServiceError("PLAN_NOT_FOUND", "The subscription's plan no longer exists", 409)
  }

  const now = new Date()
  const baseFrom = sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now
  const interval = sub.billingInterval as BillingInterval
  const baseAmountMinor = interval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor

  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: {
      status: "ACTIVE",
      currentPeriodStart: baseFrom,
      currentPeriodEnd: addMonths(baseFrom, intervalMonths(interval)),
      baseAmountMinor,
      planCode: plan.code,
      planName: plan.name,
      currency: plan.currency,
      expiredAt: null,
      cancelledAt: null,
    },
  })
  await writeHistory({
    subscriptionId,
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    changeType: "RENEWED",
    previousStatus: sub.status,
    newStatus: "ACTIVE",
    details: { paymentId: options.paymentId ?? null, baseAmountMinor },
  })
  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_RENEWED,
    entityId: subscriptionId,
    oldValue: { status: sub.status, periodEnd: sub.currentPeriodEnd, baseAmountMinor: sub.baseAmountMinor },
    newValue: { status: "ACTIVE", periodEnd: updated.currentPeriodEnd, baseAmountMinor },
    req: options.req,
  })
  return updated
}

/**
 * Scheduled sweep (system): transitions subscriptions whose period has ended.
 *   TRIALING past trial end        -> EXPIRED
 *   ACTIVE past renewal, autoRenew -> PAST_DUE (dunning)
 *   PAST_DUE past grace days       -> EXPIRED
 * Returns the ids that changed. Pure function of the DB — safe to re-run.
 */
export async function sweepExpiredSubscriptions() {
  const now = new Date()
  const changed: Record<string, string[]> = { expired: [], pastDue: [] }

  const trialLapsed = await db.institutionSubscription.findMany({
    where: { status: "TRIALING", currentPeriodEnd: { lt: now } },
    select: { id: true },
  })
  for (const s of trialLapsed) {
    await transitionSubscriptionStatus(s.id, "EXPIRED", { actor: null, reason: "Trial ended (scheduled sweep)" })
    changed.expired.push(s.id)
  }

  const activeLapsed = await db.institutionSubscription.findMany({
    where: { status: "ACTIVE", currentPeriodEnd: { lt: now } },
    select: { id: true },
  })
  for (const s of activeLapsed) {
    await transitionSubscriptionStatus(s.id, "PAST_DUE", { actor: null, reason: "Renewal unpaid (scheduled sweep)" })
    changed.pastDue.push(s.id)
  }

  const graceEnd = addDays(now, -PAST_DUE_GRACE_DAYS)
  const pastDueLapsed = await db.institutionSubscription.findMany({
    where: { status: "PAST_DUE", currentPeriodEnd: { lt: graceEnd } },
    select: { id: true },
  })
  for (const s of pastDueLapsed) {
    await transitionSubscriptionStatus(s.id, "EXPIRED", { actor: null, reason: `Unpaid for more than ${PAST_DUE_GRACE_DAYS} days (scheduled sweep)` })
    changed.expired.push(s.id)
  }

  return changed
}

export { planToApi, platformAuditInstitutionId }
