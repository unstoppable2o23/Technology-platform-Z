// ============================================================================
// PHASE 5 — Subscription plan management service (Super Admin)
// ============================================================================
// Validation + persistence for the plan catalogue. Everything a plan can do
// is configured here and editable from /super-admin/plans — the three
// seeded example plans are CONFIGURABLE DATA, not hardcoded restrictions.

import { z } from "zod"
import { db } from "@/lib/db"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import {
  BILLING_INTERVALS,
  SUPPORT_LEVELS,
  canTransitionPlanStatus,
  isPlanStatus,
  type PlanStatus,
} from "@/lib/billing/constants"
import { parseMajorToMinor } from "@/lib/billing/money"
import {
  INSTITUTION_MODULE_KEYS,
  isInstitutionModuleKey,
} from "@/lib/tenant/constants"

const MODULE_KEYS = INSTITUTION_MODULE_KEYS as readonly string[]

/** -1 (unlimited) or a positive integer. */
const limitSchema = z
  .number({ error: "Limit must be a number" })
  .int("Limit must be a whole number")
  .refine((v) => v === -1 || v >= 0, "Limit must be -1 (unlimited) or a positive number")

const priceSchema = z
  .union([z.number(), z.string()])
  .transform((v, ctx) => {
    const minor = parseMajorToMinor(v)
    if (minor === null) {
      ctx.addIssue({ code: "custom", message: "Invalid price value" })
      return z.NEVER
    }
    return minor
  })

export const subscriptionPlanInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, "Plan code must be UPPERCASE letters, digits, - or _")
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(2000).optional().nullable(),
  monthlyPrice: priceSchema.optional().default(0),
  annualPrice: priceSchema.optional().default(0),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z]{3}$/.test(v), "Currency must be a 3-letter ISO code (INR initially)")
    .default("INR"), // INR is the initial default; other currencies supported
  trialDays: z
    .number()
    .int()
    .min(0)
    .max(365)
    .optional()
    .default(0),
  maxStudents: limitSchema.optional().default(-1),
  maxCounsellors: limitSchema.optional().default(-1),
  maxAdmins: limitSchema.optional().default(-1),
  maxStorageMb: limitSchema.optional().default(-1),
  maxMonthlyAssessments: limitSchema.optional().default(-1),
  enabledModules: z
    .array(z.string())
    .transform((mods, ctx) => {
      const invalid = mods.filter((m) => !isInstitutionModuleKey(m))
      if (invalid.length > 0) {
        ctx.addIssue({
          code: "custom",
          message: `Unknown module keys: ${invalid.join(", ")}`,
        })
        return z.NEVER
      }
      return MODULE_KEYS.filter((k) => mods.includes(k))
    })
    .optional()
    .default([]),
  supportLevel: z.enum(SUPPORT_LEVELS).optional().default("STANDARD"),
  customDomainAllowed: z.boolean().optional().default(false),
  whiteLabelAllowed: z.boolean().optional().default(false),
  displayOrder: z.number().int().min(0).max(9999).optional().default(0),
})

export type SubscriptionPlanInput = z.infer<typeof subscriptionPlanInputSchema>

/**
 * UPDATE schema — deliberately NOT `subscriptionPlanInputSchema.partial()`:
 * in zod v4, .partial() on fields carrying .default() still materialises the
 * default for MISSING keys, which would silently reset unspecified fields to
 * their defaults (prices -> 0, limits -> -1, modules -> []). This schema is
 * truly partial: an absent key stays absent and is never written.
 */
const optionalPriceSchema = z
  .union([z.number(), z.string()])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined || v === null) return undefined
    const minor = parseMajorToMinor(v)
    if (minor === null) {
      ctx.addIssue({ code: "custom", message: "Invalid price value" })
      return z.NEVER
    }
    return minor
  })

const optionalModulesSchema = z
  .array(z.string())
  .optional()
  .transform((mods, ctx) => {
    if (mods === undefined) return undefined
    const invalid = mods.filter((m) => !isInstitutionModuleKey(m))
    if (invalid.length > 0) {
      ctx.addIssue({ code: "custom", message: `Unknown module keys: ${invalid.join(", ")}` })
      return z.NEVER
    }
    return MODULE_KEYS.filter((k) => mods.includes(k))
  })

export const planUpdateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, "Plan code must be UPPERCASE letters, digits, - or _")
    .transform((v) => v.toUpperCase())
    .optional(),
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  monthlyPrice: optionalPriceSchema,
  annualPrice: optionalPriceSchema,
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z]{3}$/.test(v), "Currency must be a 3-letter ISO code (INR initially)")
    .optional(),
  trialDays: z.number().int().min(0).max(365).optional(),
  maxStudents: limitSchema.optional(),
  maxCounsellors: limitSchema.optional(),
  maxAdmins: limitSchema.optional(),
  maxStorageMb: limitSchema.optional(),
  maxMonthlyAssessments: limitSchema.optional(),
  enabledModules: optionalModulesSchema,
  supportLevel: z.enum(SUPPORT_LEVELS).optional(),
  customDomainAllowed: z.boolean().optional(),
  whiteLabelAllowed: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(9999).optional(),
  status: z
    .string()
    .refine(isPlanStatus, "Invalid plan status")
    .optional(),
})

export type PlanUpdateInput = z.infer<typeof planUpdateSchema>

export class PlanServiceError extends Error {
  status: number
  code: string
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

export function planToApi(plan: {
  id: string
  code: string
  name: string
  description: string | null
  monthlyPriceMinor: number
  annualPriceMinor: number
  currency: string
  trialDays: number
  maxStudents: number
  maxCounsellors: number
  maxAdmins: number
  maxStorageMb: number
  maxMonthlyAssessments: number
  enabledModules: string
  supportLevel: string
  customDomainAllowed: boolean
  whiteLabelAllowed: boolean
  status: string
  displayOrder: number
  isSystemPlan: boolean
  createdAt: Date
  updatedAt: Date
}) {
  let modules: string[] = []
  try {
    const parsed = JSON.parse(plan.enabledModules)
    if (Array.isArray(parsed)) modules = parsed.filter((m) => typeof m === "string")
  } catch {
    modules = []
  }
  return {
    ...plan,
    enabledModules: modules,
    monthlyPriceMinor: plan.monthlyPriceMinor,
    annualPriceMinor: plan.annualPriceMinor,
  }
}

export type SubscriptionPlanApi = ReturnType<typeof planToApi>

/** All plans (incl. archived) with live subscriber counts. */
export async function listPlans() {
  const plans = await db.subscriptionPlan.findMany({
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { subscriptions: true } } },
  })
  return plans.map((p) => ({
    ...planToApi(p),
    subscriptionCount: p._count.subscriptions,
  }))
}

export async function getPlanById(id: string) {
  const plan = await db.subscriptionPlan.findUnique({
    where: { id },
    include: { _count: { select: { subscriptions: true } } },
  })
  if (!plan) throw new PlanServiceError("PLAN_NOT_FOUND", "Subscription plan not found", 404)
  return { ...planToApi(plan), subscriptionCount: plan._count.subscriptions }
}

export async function createPlan(
  input: unknown,
  actor: { id: string },
  req?: Request,
) {
  const parsed = subscriptionPlanInputSchema.safeParse(input)
  if (!parsed.success) {
    throw new PlanServiceError(
      "INVALID_PLAN",
      parsed.error.issues.map((i) => `${i.path.join(".") || "plan"}: ${i.message}`).join("; "),
    )
  }
  const data = parsed.data

  const existing = await db.subscriptionPlan.findUnique({ where: { code: data.code } })
  if (existing) {
    throw new PlanServiceError("PLAN_CODE_TAKEN", `Plan code ${data.code} already exists`, 409)
  }

  const plan = await db.subscriptionPlan.create({
    data: {
      code: data.code,
      name: data.name,
      description: data.description ?? null,
      monthlyPriceMinor: data.monthlyPrice,
      annualPriceMinor: data.annualPrice,
      currency: data.currency,
      trialDays: data.trialDays,
      maxStudents: data.maxStudents,
      maxCounsellors: data.maxCounsellors,
      maxAdmins: data.maxAdmins,
      maxStorageMb: data.maxStorageMb,
      maxMonthlyAssessments: data.maxMonthlyAssessments,
      enabledModules: JSON.stringify(data.enabledModules),
      supportLevel: data.supportLevel,
      customDomainAllowed: data.customDomainAllowed,
      whiteLabelAllowed: data.whiteLabelAllowed,
      displayOrder: data.displayOrder,
      status: "DRAFT", // plans always start as DRAFT; activation is explicit
    },
  })

  await logTenantAudit({
    institutionId: await platformAuditInstitutionId(),
    actorUserId: actor.id,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_PLAN_CREATED,
    entityType: "SubscriptionPlan",
    entityId: plan.id,
    newValue: {
      code: plan.code,
      name: plan.name,
      monthlyPriceMinor: plan.monthlyPriceMinor,
      annualPriceMinor: plan.annualPriceMinor,
      currency: plan.currency,
      status: plan.status,
    },
    ...(req ? requestMeta(req) : {}),
  })

  return planToApi(plan)
}

export async function updatePlan(
  id: string,
  input: unknown,
  actor: { id: string },
  req?: Request,
) {
  const parsed = planUpdateSchema.safeParse(input)
  if (!parsed.success) {
    throw new PlanServiceError(
      "INVALID_PLAN",
      parsed.error.issues.map((i) => `${i.path.join(".") || "plan"}: ${i.message}`).join("; "),
    )
  }
  const data = parsed.data

  const existing = await db.subscriptionPlan.findUnique({ where: { id } })
  if (!existing) throw new PlanServiceError("PLAN_NOT_FOUND", "Subscription plan not found", 404)
  if (existing.status === "ARCHIVED") {
    throw new PlanServiceError(
      "PLAN_ARCHIVED",
      "Archived plans are immutable commercial history — create a new plan instead",
      409,
    )
  }

  // Status change requests are validated against the lifecycle matrix and
  // handled separately from content edits.
  if (data.status && data.status !== existing.status) {
    if (!canTransitionPlanStatus(existing.status as PlanStatus, data.status)) {
      throw new PlanServiceError(
        "INVALID_PLAN_TRANSITION",
        `Illegal plan status transition: ${existing.status} -> ${data.status}`,
        409,
      )
    }
  }

  if (data.code && data.code !== existing.code) {
    const clash = await db.subscriptionPlan.findUnique({ where: { code: data.code } })
    if (clash) throw new PlanServiceError("PLAN_CODE_TAKEN", `Plan code ${data.code} already exists`, 409)
  }

  const plan = await db.subscriptionPlan.update({
    where: { id },
    data: {
      ...(data.code !== undefined ? { code: data.code } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description ?? null } : {}),
      ...(data.monthlyPrice !== undefined ? { monthlyPriceMinor: data.monthlyPrice } : {}),
      ...(data.annualPrice !== undefined ? { annualPriceMinor: data.annualPrice } : {}),
      ...(data.currency !== undefined ? { currency: data.currency } : {}),
      ...(data.trialDays !== undefined ? { trialDays: data.trialDays } : {}),
      ...(data.maxStudents !== undefined ? { maxStudents: data.maxStudents } : {}),
      ...(data.maxCounsellors !== undefined ? { maxCounsellors: data.maxCounsellors } : {}),
      ...(data.maxAdmins !== undefined ? { maxAdmins: data.maxAdmins } : {}),
      ...(data.maxStorageMb !== undefined ? { maxStorageMb: data.maxStorageMb } : {}),
      ...(data.maxMonthlyAssessments !== undefined
        ? { maxMonthlyAssessments: data.maxMonthlyAssessments }
        : {}),
      ...(data.enabledModules !== undefined
        ? { enabledModules: JSON.stringify(data.enabledModules) }
        : {}),
      ...(data.supportLevel !== undefined ? { supportLevel: data.supportLevel } : {}),
      ...(data.customDomainAllowed !== undefined
        ? { customDomainAllowed: data.customDomainAllowed }
        : {}),
      ...(data.whiteLabelAllowed !== undefined ? { whiteLabelAllowed: data.whiteLabelAllowed } : {}),
      ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    },
  })

  await logTenantAudit({
    institutionId: await platformAuditInstitutionId(),
    actorUserId: actor.id,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_PLAN_UPDATED,
    entityType: "SubscriptionPlan",
    entityId: plan.id,
    oldValue: {
      name: existing.name,
      monthlyPriceMinor: existing.monthlyPriceMinor,
      annualPriceMinor: existing.annualPriceMinor,
      enabledModules: existing.enabledModules,
      status: existing.status,
    },
    newValue: {
      name: plan.name,
      monthlyPriceMinor: plan.monthlyPriceMinor,
      annualPriceMinor: plan.annualPriceMinor,
      enabledModules: plan.enabledModules,
      status: plan.status,
      requestedTransition: data.status ?? null,
    },
    ...(req ? requestMeta(req) : {}),
  })

  return planToApi(plan)
}

/**
 * Delete a plan — only ever allowed for DRAFT plans that were never sold
 * (no subscriptions reference them). Everything else is archived instead:
 * commercial history is never hard-deleted.
 */
export async function deletePlan(id: string, actor: { id: string }, req?: Request) {
  const existing = await db.subscriptionPlan.findUnique({
    where: { id },
    include: { _count: { select: { subscriptions: true } } },
  })
  if (!existing) throw new PlanServiceError("PLAN_NOT_FOUND", "Subscription plan not found", 404)
  if (existing.status !== "DRAFT" || existing._count.subscriptions > 0) {
    throw new PlanServiceError(
      "PLAN_NOT_DELETABLE",
      "Only never-sold DRAFT plans can be deleted — archive the plan instead to preserve commercial history",
      409,
    )
  }
  await db.subscriptionPlan.delete({ where: { id } })
  await logTenantAudit({
    institutionId: await platformAuditInstitutionId(),
    actorUserId: actor.id,
    action: TENANT_AUDIT_ACTIONS.SUBSCRIPTION_PLAN_UPDATED,
    entityType: "SubscriptionPlan",
    entityId: id,
    oldValue: { code: existing.code, name: existing.name, status: existing.status },
    newValue: { deleted: true },
    ...(req ? requestMeta(req) : {}),
  })
  return { ok: true }
}

/**
 * TenantAuditLog.institutionId is NOT NULL — platform-level actions (plan
 * catalogue management) are attributed to the platform's own audit
 * institution, resolved from env with a bootstrap fallback.
 */
let cachedPlatformAuditInstitutionId: string | null = null
export async function platformAuditInstitutionId(): Promise<string> {
  if (cachedPlatformAuditInstitutionId) return cachedPlatformAuditInstitutionId
  const envId = process.env.PLATFORM_AUDIT_INSTITUTION_ID
  if (envId) {
    const exists = await db.institution.findUnique({ where: { id: envId }, select: { id: true } })
    if (exists) {
      cachedPlatformAuditInstitutionId = envId
      return envId
    }
  }
  // Fall back to the OLDEST institution (platform bootstrap institution in
  // every environment this repo has been deployed to); if none exists yet,
  // create a dedicated internal audit institution.
  const oldest = await db.institution.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } })
  if (oldest) {
    cachedPlatformAuditInstitutionId = oldest.id
    return oldest.id
  }
  const created = await db.institution.create({
    data: {
      code: "PLATFORM-0001",
      name: "EduCompass Platform (internal)",
      type: "EDUCATION_CONSULTANT",
      status: "ACTIVE",
      statusNote: "Internal audit anchor for platform-level billing actions (Phase 5)",
    },
  })
  cachedPlatformAuditInstitutionId = created.id
  return created.id
}

/** Interval validation used by subscription + checkout code paths. */
export function isBillableInterval(value: unknown): value is (typeof BILLING_INTERVALS)[number] {
  return typeof value === "string" && (BILLING_INTERVALS as readonly string[]).includes(value)
}
