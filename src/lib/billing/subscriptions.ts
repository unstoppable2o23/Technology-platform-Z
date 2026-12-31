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
  PAST_DUE_GRACE_DAYS,
  SUBSCRIPTION_STATUS_LABELS,
  canTransitionSubscriptionStatus,
  intervalMonths,
  isSubscriptionStatus,
  type BillingInterval,
  type SubscriptionStatus,
} from "@/lib/billing/constants"
import { planToApi, platformAuditInstitutionId } from "@/lib/billing/plans"
import { issueInvoice } from "@/lib/billing/invoices"
import { recordSubscriptionNotification } from "@/lib/billing/notifications"

/** Dunning grace period: ACTIVE subscriptions past their renewal date become
 * PAST_DUE first, and only EXPIRED after this many days without payment.
 * Defined in billing/constants.ts (single source of truth) and re-exported
 * here for the Phase 5 callers/tests that import it from the service. */
export { PAST_DUE_GRACE_DAYS }

/** Hard cap for operator price overrides (₹1 crore in paise) — an input bound,
 * not a business rule. */
export const PRICE_OVERRIDE_MAX_MINOR = 1_000_000_000

/**
 * Scheduled plan change envelope stored INSIDE the subscription `notes` column
 * (JSON): the notes field holds `{ text: <free text>, pendingPlanChange: {...} }`
 * when a change is pending, or the original free text when it is not. This
 * preserves the Phase 5 "notes is free text" contract for every reader that
 * does not know about the envelope.
 */
export type PendingPlanChange = {
  planId: string
  planCode: string
  planName: string
  billingInterval: BillingInterval
  /** Agreed (possibly overridden) amount for the NEW plan at scheduling time. */
  baseAmountMinor: number
  currency: string
  scheduledAt: string // ISO instant the change takes effect (period end)
  scheduledBy: string | null
  reason: string | null
}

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
  /** PHASE 9: operator-negotiated price for THIS subscription (minor units).
   * When it differs from the plan's interval price, priceOverrideReason is
   * REQUIRED (see validatePriceOverride). */
  priceOverrideMinor: z.number().int().min(0).max(PRICE_OVERRIDE_MAX_MINOR).optional(),
  priceOverrideReason: z.string().trim().min(10).max(500).optional().nullable(),
})

export const changePlanSchema = z.object({
  planId: z.string().min(1),
  billingInterval: z.enum(BILLING_INTERVALS).optional(),
  reason: z.string().trim().max(1000).optional().nullable(),
  /** PHASE 9: force an immediate switch even for a downgrade (default:
   * downgrades are scheduled at period end, upgrades are immediate). */
  applyImmediately: z.boolean().optional(),
  priceOverrideMinor: z.number().int().min(0).max(PRICE_OVERRIDE_MAX_MINOR).optional(),
  priceOverrideReason: z.string().trim().min(10).max(500).optional().nullable(),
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

function planPriceForInterval(plan: { monthlyPriceMinor: number; annualPriceMinor: number }, interval: BillingInterval): number {
  return interval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor
}

/**
 * PHASE 9 — price override validation. An override that EQUALS the plan price
 * is a no-op (returns null). An override that DIFFERS from the plan price
 * requires a reason of 10–500 characters — an unexplained deviation from the
 * published catalogue is rejected (OVERRIDE_REASON_REQUIRED).
 */
export function validatePriceOverride(
  plan: { monthlyPriceMinor: number; annualPriceMinor: number; code: string },
  interval: BillingInterval,
  overrideMinor: number | undefined,
  reason: string | null | undefined,
): { overrideMinor: number; planPriceMinor: number; reason: string } | null {
  if (overrideMinor === undefined) return null
  const planPriceMinor = planPriceForInterval(plan, interval)
  if (overrideMinor === planPriceMinor) return null
  const cleaned = (reason ?? "").trim()
  if (cleaned.length < 10 || cleaned.length > 500) {
    throw new SubscriptionServiceError(
      "OVERRIDE_REASON_REQUIRED",
      `A price override that differs from the ${plan.code} plan price requires a documented reason ` +
        `(10–500 characters). Overrides are commercial decisions and must be auditable.`,
      400,
    )
  }
  return { overrideMinor, planPriceMinor, reason: cleaned }
}

// ---- notes envelope (free text + pendingPlanChange) -------------------------

export function parseSubscriptionNotes(notes: string | null): {
  text: string
  pendingPlanChange: PendingPlanChange | null
} {
  if (!notes) return { text: "", pendingPlanChange: null }
  try {
    const parsed = JSON.parse(notes) as unknown
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "pendingPlanChange" in parsed) {
      const envelope = parsed as { text?: unknown; pendingPlanChange?: unknown }
      const pending =
        envelope.pendingPlanChange && typeof envelope.pendingPlanChange === "object"
          ? (envelope.pendingPlanChange as PendingPlanChange)
          : null
      return { text: typeof envelope.text === "string" ? envelope.text : "", pendingPlanChange: pending }
    }
  } catch {
    // not JSON — Phase 5 free text
  }
  return { text: notes, pendingPlanChange: null }
}

export function serializeSubscriptionNotes(
  text: string,
  pendingPlanChange: PendingPlanChange | null,
): string {
  if (!pendingPlanChange) return text
  return JSON.stringify({ text, pendingPlanChange })
}

/**
 * The subscription's pending plan change, if one is scheduled to take effect
 * at or before `at` (default: now). Pure — no DB access, no writes.
 */
export function resolvePendingPlanChange(
  sub: { notes: string | null },
  at: Date = new Date(),
): PendingPlanChange | null {
  const { pendingPlanChange } = parseSubscriptionNotes(sub.notes)
  if (!pendingPlanChange) return null
  const scheduledAt = new Date(pendingPlanChange.scheduledAt)
  if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() > at.getTime()) return null
  return pendingPlanChange
}

/**
 * PHASE 9 — upgrade proration math (printed by the test suite).
 *   fraction    = remaining time in the current period (clamped 0..1)
 *   oldNet/new  = plan amounts net of the subscription's manual discount
 *   creditMinor = oldNet × fraction   (unused value of what was paid)
 *   chargeMinor = newNet × fraction   (value of the new plan for the same days)
 *   dueMinor    = max(0, chargeMinor − creditMinor)  → invoiced as UNPAID
 * Same-interval upgrades only (an interval change restarts the period — no
 * proration is invented for a different billing cadence).
 */
export function computeUpgradeProration(params: {
  baseAmountMinor: number
  discountPercent: number
  newAmountMinor: number
  periodStart: Date
  periodEnd: Date
  now: Date
}): {
  fraction: number
  creditMinor: number
  chargeMinor: number
  dueMinor: number
} {
  const spanMs = params.periodEnd.getTime() - params.periodStart.getTime()
  const remainingMs = params.periodEnd.getTime() - params.now.getTime()
  const fraction = spanMs > 0 ? Math.min(1, Math.max(0, remainingMs / spanMs)) : 0
  const d = Math.min(100, Math.max(0, Math.round(params.discountPercent)))
  const oldNet = Math.round(params.baseAmountMinor * (1 - d / 100))
  const newNet = Math.round(params.newAmountMinor * (1 - d / 100))
  const creditMinor = Math.round(oldNet * fraction)
  const chargeMinor = Math.round(newNet * fraction)
  return { fraction, creditMinor, chargeMinor, dueMinor: Math.max(0, chargeMinor - creditMinor) }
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
  const { institutionId, planId, billingInterval, startWithTrial, notes, priceOverrideMinor, priceOverrideReason } = parsed.data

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
  const override = validatePriceOverride(plan, billingInterval as BillingInterval, priceOverrideMinor, priceOverrideReason)
  const now = new Date()
  const isTrial = startWithTrial && plan.trialDays > 0
  const cataloguePriceMinor =
    billingInterval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor
  // PHASE 9: an operator override replaces the catalogue price for this
  // subscription (baseAmountMinor is the commercial snapshot the subscription
  // is sold on — same column the payment pipeline charges against).
  const baseAmountMinor = override ? override.overrideMinor : cataloguePriceMinor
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
  if (override) {
    // PHASE 9: the override is its own immutable commercial record.
    await writeHistory({
      subscriptionId: subscription.id,
      institutionId,
      actorUserId: actor?.id ?? null,
      changeType: "PRICE_OVERRIDE",
      previousStatus: subscription.status,
      newStatus: subscription.status,
      newPlanCode: plan.code,
      details: {
        overrideMinor: override.overrideMinor,
        planPriceMinor: override.planPriceMinor,
        reason: override.reason,
        billingInterval,
      },
    })
  }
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
 * Change an institution's plan (upgrade or downgrade, classified by the NEW
 * effective amount vs the current one).
 *
 * PHASE 9 semantics:
 * - UPGRADE (more expensive): takes effect IMMEDIATELY — plan switches, the
 *   period restarts, and a PRORATION INVOICE covers the difference for the
 *   remaining days of the old period (see computeUpgradeProration; same
 *   interval only). The invoice is UNPAID — money is collected separately
 *   (gateway/manual), never fabricated.
 * - DOWNGRADE (cheaper): SCHEDULED at the end of the current paid period —
 *   the paid-for terms are honoured until then. The change is stored as a
 *   `pendingPlanChange` envelope in the subscription notes JSON and applied
 *   by BOTH renewal paths (renewSubscription here, renewSubscriptionLocal in
 *   the payment pipeline). applyImmediately:true forces an immediate switch.
 * - A price override on the new plan requires a reason (see
 *   validatePriceOverride); an override that equals the catalogue price is a
 *   no-op.
 * Every path writes SubscriptionHistory + TenantAuditLog entries.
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
  const { planId, billingInterval, reason, applyImmediately, priceOverrideMinor, priceOverrideReason } = parsed.data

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
  const override = validatePriceOverride(plan, interval, priceOverrideMinor, priceOverrideReason)
  const cataloguePriceMinor = planPriceForInterval(plan, interval)
  const newAmountMinor = override ? override.overrideMinor : cataloguePriceMinor
  const isUpgrade = newAmountMinor > sub.baseAmountMinor
  const isDowngrade = newAmountMinor < sub.baseAmountMinor
  const now = new Date()

  // Downgrades are scheduled at period end (the paid-for terms are honoured),
  // unless the operator forces an immediate switch.
  const scheduleDowngrade = isDowngrade && !applyImmediately

  if (scheduleDowngrade) {
    const pending: PendingPlanChange = {
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      billingInterval: interval,
      baseAmountMinor: newAmountMinor,
      currency: plan.currency,
      scheduledAt: sub.currentPeriodEnd.toISOString(),
      scheduledBy: actor?.id ?? null,
      reason: reason ?? null,
    }
    const { text } = parseSubscriptionNotes(sub.notes)
    const updated = await db.institutionSubscription.update({
      where: { id: subscriptionId },
      data: { notes: serializeSubscriptionNotes(text, pending) },
    })
    await writeHistory({
      subscriptionId,
      institutionId: sub.institutionId,
      actorUserId: actor?.id ?? null,
      changeType: "DOWNGRADE_SCHEDULED",
      previousStatus: sub.status,
      newStatus: updated.status,
      previousPlanCode: sub.planCode,
      newPlanCode: plan.code,
      details: {
        reason: reason ?? null,
        scheduledFor: pending.scheduledAt,
        currentAmountMinor: sub.baseAmountMinor,
        scheduledAmountMinor: newAmountMinor,
        ...(override ? { overrideMinor: override.overrideMinor, planPriceMinor: override.planPriceMinor, overrideReason: override.reason } : {}),
      },
    })
    if (override) {
      await writeHistory({
        subscriptionId,
        institutionId: sub.institutionId,
        actorUserId: actor?.id ?? null,
        changeType: "PRICE_OVERRIDE",
        previousStatus: sub.status,
        newStatus: updated.status,
        previousPlanCode: sub.planCode,
        newPlanCode: plan.code,
        details: {
          overrideMinor: override.overrideMinor,
          planPriceMinor: override.planPriceMinor,
          reason: override.reason,
          billingInterval: interval,
          scheduled: true,
        },
      })
    }
    await auditSubscription({
      institutionId: sub.institutionId,
      actorUserId: actor?.id ?? null,
      action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_PLAN_CHANGED,
      entityId: subscriptionId,
      oldValue: { planCode: sub.planCode, baseAmountMinor: sub.baseAmountMinor, billingInterval: sub.billingInterval },
      newValue: {
        classification: "downgrade_scheduled",
        scheduledPlanCode: plan.code,
        scheduledAmountMinor: newAmountMinor,
        effectiveAt: pending.scheduledAt,
      },
      req,
    })
    return updated
  }

  // ---- immediate switch (upgrades, equal-price changes, forced downgrades) --
  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: {
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      billingInterval: interval,
      currency: plan.currency,
      baseAmountMinor: newAmountMinor,
      currentPeriodStart: now,
      currentPeriodEnd: addMonths(now, intervalMonths(interval)),
      // plan change keeps any manual discount — it is an explicit commercial term
      // A pending change to the SAME plan is superseded by the immediate switch.
      ...((): { notes: string } => {
        const pending = parseSubscriptionNotes(sub.notes)
        return {
          notes: serializeSubscriptionNotes(
            pending.text,
            pending.pendingPlanChange && pending.pendingPlanChange.planId === plan.id
              ? null
              : pending.pendingPlanChange,
          ),
        }
      })(),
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
      newAmountMinor,
      billingInterval: interval,
      ...(override ? { overrideMinor: override.overrideMinor, planPriceMinor: override.planPriceMinor, overrideReason: override.reason } : {}),
    },
  })
  if (override) {
    // PHASE 9: the override is its own immutable commercial record on the
    // change path too (same as assign).
    await writeHistory({
      subscriptionId,
      institutionId: sub.institutionId,
      actorUserId: actor?.id ?? null,
      changeType: "PRICE_OVERRIDE",
      previousStatus: sub.status,
      newStatus: updated.status,
      previousPlanCode: sub.planCode,
      newPlanCode: plan.code,
      details: {
        overrideMinor: override.overrideMinor,
        planPriceMinor: override.planPriceMinor,
        reason: override.reason,
        billingInterval: interval,
      },
    })
  }

  // PHASE 9: proration invoice for same-interval upgrades of PAID periods.
  // The invoice is UNPAID — the amount due is real, the collection is not
  // pretended (collect via gateway checkout or a recorded manual payment).
  let prorationInvoice: Awaited<ReturnType<typeof issueInvoice>> | null = null
  const prorateEligible =
    isUpgrade &&
    interval === sub.billingInterval &&
    (sub.status === "ACTIVE" || sub.status === "PAST_DUE")
  if (prorateEligible) {
    const proration = computeUpgradeProration({
      baseAmountMinor: sub.baseAmountMinor,
      discountPercent: sub.discountPercent,
      newAmountMinor,
      periodStart: sub.currentPeriodStart,
      periodEnd: sub.currentPeriodEnd,
      now,
    })
    if (proration.dueMinor > 0) {
      prorationInvoice = await issueInvoice({
        institutionId: sub.institutionId,
        subscriptionId,
        planCode: plan.code,
        planName: plan.name,
        billingInterval: interval,
        periodStart: now,
        periodEnd: sub.currentPeriodEnd,
        // Net of the carried-over discount already (computeUpgradeProration
        // applied discountPercent to both sides) — never discounted twice.
        baseAmountMinor: proration.dueMinor,
        discountPercent: 0,
        currency: sub.currency,
        status: "UNPAID",
        notes:
          `Proration for upgrade ${sub.planCode} → ${plan.code}: ` +
          `new plan ${proration.chargeMinor} − unused credit ${proration.creditMinor} ` +
          `over ${Math.round(proration.fraction * 1000) / 10}% of the remaining period. ` +
          (reason ? `Reason: ${reason}.` : ""),
        actorUserId: actor?.id ?? null,
      })
      await writeHistory({
        subscriptionId,
        institutionId: sub.institutionId,
        actorUserId: actor?.id ?? null,
        changeType: "PRORATION_INVOICED",
        previousStatus: sub.status,
        newStatus: updated.status,
        details: {
          invoiceId: prorationInvoice.id,
          invoiceNumber: prorationInvoice.number,
          dueMinor: proration.dueMinor,
          creditMinor: proration.creditMinor,
          chargeMinor: proration.chargeMinor,
          fraction: proration.fraction,
        },
      })
    }
  }

  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_PLAN_CHANGED,
    entityId: subscriptionId,
    oldValue: { planCode: sub.planCode, baseAmountMinor: sub.baseAmountMinor, billingInterval: sub.billingInterval },
    newValue: {
      planCode: plan.code,
      baseAmountMinor: newAmountMinor,
      billingInterval: interval,
      classification: isUpgrade ? "upgrade" : isDowngrade ? "downgrade_immediate" : "plan_change",
      prorationInvoiceId: prorationInvoice?.id ?? null,
    },
    req,
  })

  return { ...updated, prorationInvoice }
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
 * offline renewals).
 *
 * PHASE 9: if a pendingPlanChange (scheduled downgrade) is due, it is applied
 * HERE — the subscription switches to the scheduled plan and the pending
 * envelope is cleared, so gateway renewals (renewSubscriptionLocal) and
 * offline renewals behave identically. The scheduled amount is the agreed
 * commercial term; without a pending change the plan's CURRENT prices are
 * used (the operator may have changed them since the last cycle) and the
 * manual discount is preserved.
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

  // ---- PHASE 9: apply a due pending plan change -----------------------------
  const pending = resolvePendingPlanChange(sub)
  let effectivePlanId = sub.planId
  let pendingAmountMinor: number | null = null
  let pendingSkippedReason: string | null = null
  if (pending) {
    const pendingPlan = await db.subscriptionPlan.findUnique({ where: { id: pending.planId } })
    if (pendingPlan && pendingPlan.status === "ACTIVE") {
      effectivePlanId = pendingPlan.id
      pendingAmountMinor = pending.baseAmountMinor
    } else {
      // The scheduled plan disappeared or was archived — never apply stale
      // terms silently: keep the current plan, record the skip.
      pendingSkippedReason = !pendingPlan
        ? "scheduled plan no longer exists"
        : `scheduled plan is ${pendingPlan.status}`
      await writeHistory({
        subscriptionId,
        institutionId: sub.institutionId,
        actorUserId: actor?.id ?? null,
        changeType: "PENDING_CHANGE_SKIPPED",
        details: { scheduledPlanCode: pending.planCode, reason: pendingSkippedReason },
      })
    }
  }

  const plan = await db.subscriptionPlan.findUnique({ where: { id: effectivePlanId } })
  if (!plan) {
    throw new SubscriptionServiceError("PLAN_NOT_FOUND", "The subscription's plan no longer exists", 409)
  }

  const now = new Date()
  const baseFrom = sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now
  const interval = (pending && pendingAmountMinor !== null ? pending.billingInterval : sub.billingInterval) as BillingInterval
  const baseAmountMinor = pendingAmountMinor ?? (interval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor)
  const pendingApplied = pendingAmountMinor !== null

  const { text } = parseSubscriptionNotes(sub.notes)
  const updated = await db.institutionSubscription.update({
    where: { id: subscriptionId },
    data: {
      status: "ACTIVE",
      currentPeriodStart: baseFrom,
      currentPeriodEnd: addMonths(baseFrom, intervalMonths(interval)),
      billingInterval: interval,
      baseAmountMinor,
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      currency: plan.currency,
      expiredAt: null,
      cancelledAt: null,
      notes: serializeSubscriptionNotes(text, null), // pending change consumed
    },
  })
  await writeHistory({
    subscriptionId,
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    changeType: pendingApplied
      ? baseAmountMinor < sub.baseAmountMinor
        ? "DOWNGRADED"
        : baseAmountMinor > sub.baseAmountMinor
          ? "UPGRADED"
          : "PLAN_CHANGED"
      : "RENEWED",
    previousStatus: sub.status,
    newStatus: "ACTIVE",
    previousPlanCode: sub.planCode,
    newPlanCode: plan.code,
    details: {
      paymentId: options.paymentId ?? null,
      baseAmountMinor,
      ...(pendingApplied ? { via: "renewal_pending_change", scheduledFor: pending!.scheduledAt } : {}),
    },
  })
  await auditSubscription({
    institutionId: sub.institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_RENEWED,
    entityId: subscriptionId,
    oldValue: { status: sub.status, periodEnd: sub.currentPeriodEnd, baseAmountMinor: sub.baseAmountMinor },
    newValue: { status: "ACTIVE", periodEnd: updated.currentPeriodEnd, baseAmountMinor, planCode: plan.code },
    req: options.req,
  })

  if (pendingApplied && baseAmountMinor !== sub.baseAmountMinor) {
    await recordSubscriptionNotification(sub.institutionId, subscriptionId, "SUBSCRIPTION_ACTIVATED", {
      planCode: plan.code,
      planName: plan.name,
      periodEnd: updated.currentPeriodEnd,
    })
  }
  return updated
}

/**
 * Scheduled sweep (system): transitions subscriptions whose period has ended.
 *   TRIALING past trial end        -> ACTIVE **only if** a verified (PAID)
 *                                     payment exists for the period, else
 *                                     EXPIRED — a payment is never fabricated
 *   ACTIVE past renewal, autoRenew -> PAST_DUE (dunning)
 *   PAST_DUE past grace days       -> EXPIRED
 * Returns the ids that changed. Pure function of the DB — safe to re-run.
 */
export async function sweepExpiredSubscriptions() {
  const now = new Date()
  const changed: Record<string, string[]> = { expired: [], pastDue: [], converted: [] }

  // PHASE 9 trial-end rule: a trial that ran out converts to ACTIVE only when
  // the institution actually paid for the period (a PAID payment recorded on
  // or after the period start). Nothing else converts a lapsed trial — the
  // service never fabricates payment evidence.
  const trialLapsed = await db.institutionSubscription.findMany({
    where: { status: "TRIALING", currentPeriodEnd: { lt: now } },
    select: { id: true, currentPeriodStart: true },
  })
  for (const s of trialLapsed) {
    const verifiedPayment = await db.payment.findFirst({
      where: {
        subscriptionId: s.id,
        status: "PAID",
        createdAt: { gte: s.currentPeriodStart },
      },
      select: { id: true },
    })
    if (verifiedPayment) {
      // The verified payment pays for a REAL period — apply full renewal
      // semantics (status ACTIVE + period extended forward + RENEWED history),
      // not just a status flip (which would leave a lapsed ACTIVE row that the
      // next sweep branch would immediately dunn).
      await renewSubscription(s.id, null, { req: undefined })
      changed.converted.push(s.id)
    } else {
      await transitionSubscriptionStatus(s.id, "EXPIRED", { actor: null, reason: "Trial ended without payment (scheduled sweep)" })
      changed.expired.push(s.id)
    }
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
