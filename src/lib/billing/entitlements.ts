// ============================================================================
// PHASE 5 — Subscription entitlement layer (sits ON TOP of Phase 4 modules)
// ============================================================================
// The Phase 4 module engine (platform policy ∩ institution toggle) stays
// INTACT and untouched in behaviour. This layer adds the third input:
//
//   effective availability = platform policy ∩ institution toggle ∩ PLAN
//
// Rules:
//   - Institution WITHOUT a subscription → NO plan restriction (backward
//     compatible: the pre-Phase-5 default environment is preserved).
//   - Subscription in TRIALING / ACTIVE / PAST_DUE → modules restricted to
//     the plan's enabledModules entitlement set.
//   - CANCELLED subscriptions keep entitlements until the end of the paid
//     period; SUSPENDED / EXPIRED (and cancelled past the period) lose them.
//   - The result can NEVER be more permissive than the platform policy or
//     the institution's own toggle — the plan layer only REMOVES modules.
// ============================================================================

import { db } from "@/lib/db"
import { INSTITUTION_MODULE_KEYS } from "@/lib/tenant/constants"
import type { InstitutionModuleKey } from "@/lib/tenant/constants"

export type PlanEntitlements = {
  /** false = institution has no (enforced) subscription — no plan layer. */
  enforced: boolean
  planCode: string | null
  planName: string | null
  status: string | null
  /** Module -> entitled by the plan. Only meaningful when enforced=true. */
  modules: Record<string, boolean>
  limits: {
    maxStudents: number
    maxCounsellors: number
    maxAdmins: number
    maxStorageMb: number
    maxMonthlyAssessments: number
  }
  customDomainAllowed: boolean
  whiteLabelAllowed: boolean
}

const UNLIMITED = -1

function allModules(value: boolean): Record<string, boolean> {
  return Object.fromEntries(INSTITUTION_MODULE_KEYS.map((k) => [k, value]))
}

/** Parse a plan's enabledModules JSON safely (unknown keys dropped). */
export function parsePlanModules(enabledModulesJson: string): string[] {
  try {
    const parsed = JSON.parse(enabledModulesJson)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (m): m is InstitutionModuleKey =>
        typeof m === "string" && (INSTITUTION_MODULE_KEYS as readonly string[]).includes(m),
    )
  } catch {
    return []
  }
}

/**
 * Is the subscription's entitlement layer currently in force?
 * (CANCELLED keeps the paid period; SUSPENDED / EXPIRED lose everything.)
 */
export function isEntitlementActive(sub: {
  status: string
  currentPeriodEnd: Date
}): boolean {
  if (sub.status === "TRIALING" || sub.status === "ACTIVE" || sub.status === "PAST_DUE") {
    return true
  }
  if (sub.status === "CANCELLED") {
    return sub.currentPeriodEnd.getTime() > Date.now()
  }
  return false
}

/** Resolve the plan entitlements of an institution (null plan = not enforced). */
export async function getPlanEntitlements(institutionId: string): Promise<PlanEntitlements> {
  const notEnforced: PlanEntitlements = {
    enforced: false,
    planCode: null,
    planName: null,
    status: null,
    modules: allModules(true),
    limits: {
      maxStudents: UNLIMITED,
      maxCounsellors: UNLIMITED,
      maxAdmins: UNLIMITED,
      maxStorageMb: UNLIMITED,
      maxMonthlyAssessments: UNLIMITED,
    },
    customDomainAllowed: true,
    whiteLabelAllowed: true,
  }

  const sub = await db.institutionSubscription.findUnique({
    where: { institutionId },
    include: { plan: true },
  })
  if (!sub) return notEnforced

  const entitlementActive = isEntitlementActive(sub)
  if (!entitlementActive) {
    // Suspended / expired / lapsed-cancelled: plan still identifies limits,
    // but NO module is entitled (students keep their data; modules gate).
    return {
      enforced: true,
      planCode: sub.planCode,
      planName: sub.planName,
      status: sub.status,
      modules: allModules(false),
      limits: {
        maxStudents: 0,
        maxCounsellors: 0,
        maxAdmins: 0,
        maxStorageMb: 0,
        maxMonthlyAssessments: 0,
      },
      customDomainAllowed: false,
      whiteLabelAllowed: false,
    }
  }

  const plan = sub.plan
  const entitledKeys = parsePlanModules(plan.enabledModules)
  const modules: Record<string, boolean> = {}
  for (const key of INSTITUTION_MODULE_KEYS) {
    modules[key] = entitledKeys.includes(key)
  }

  return {
    enforced: true,
    planCode: sub.planCode,
    planName: sub.planName,
    status: sub.status,
    modules,
    limits: {
      maxStudents: plan.maxStudents,
      maxCounsellors: plan.maxCounsellors,
      maxAdmins: plan.maxAdmins,
      maxStorageMb: plan.maxStorageMb,
      maxMonthlyAssessments: plan.maxMonthlyAssessments,
    },
    customDomainAllowed: plan.customDomainAllowed,
    whiteLabelAllowed: plan.whiteLabelAllowed,
  }
}
