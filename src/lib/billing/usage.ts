// ============================================================================
// PHASE 5 — Usage measurement + server-side limit enforcement
// ============================================================================
// Usage is ALWAYS computed from live database records — never stored counters
// that can drift, never fabricated statistics.
//
// Enforcement posture (per the Phase 5 brief):
//   - LIMIT REACHED blocks the CREATION of new accounts/resources,
//   - it NEVER blocks access to existing data,
//   - the blocked caller gets a machine-readable error + the actual usage
//     numbers + an upgrade hint.

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import { getPlanEntitlements } from "@/lib/billing/entitlements"
import type { UsageLimitKind } from "@/lib/billing/constants"

export type UsageSnapshot = {
  students: number
  counsellors: number
  admins: number
  storageKb: number
  monthlyAssessments: number
  limits: {
    students: number // -1 = unlimited
    counsellors: number
    admins: number
    storageMb: number
    monthlyAssessments: number
  }
}

export class UsageLimitError extends Error {
  code = "USAGE_LIMIT_REACHED"
  status = 402
  kind: UsageLimitKind
  usage: UsageSnapshot
  planCode: string | null

  constructor(kind: UsageLimitKind, usage: UsageSnapshot, planCode: string | null) {
    const label: Record<UsageLimitKind, string> = {
      students: "student accounts",
      counsellors: "counsellor accounts",
      admins: "institution administrator accounts",
      storageMb: "document storage",
      monthlyAssessments: "monthly assessments",
    }
    super(
      `Your institution's plan limit for ${label[kind]} has been reached. ` +
        `Contact your platform operator or upgrade the subscription to add more. (Current usage and limits are included in the response.)`,
    )
    this.kind = kind
    this.usage = usage
    this.planCode = planCode
  }
}

/** Count ACTIVE memberships per role group (institution admins = admin-flavoured roles). */
export async function getUsageSnapshot(
  institutionId: string,
  dbc: Prisma.TransactionClient = db,
): Promise<UsageSnapshot> {
  const startOfMonth = new Date()
  startOfMonth.setDate(1)
  startOfMonth.setHours(0, 0, 0, 0)

  const [students, counsellors, admins, assessments] = await Promise.all([
    dbc.tenantMembership.count({
      where: { institutionId, status: "ACTIVE", roleKey: "STUDENT" },
    }),
    dbc.tenantMembership.count({
      where: { institutionId, status: "ACTIVE", roleKey: "COUNSELLOR" },
    }),
    dbc.tenantMembership.count({
      where: {
        institutionId,
        status: "ACTIVE",
        roleKey: { in: ["INSTITUTION_ADMIN", "PRINCIPAL_DIRECTOR", "ACADEMIC_COORDINATOR"] },
      },
    }),
    dbc.testAttempt.count({
      where: {
        user: {
          tenantMemberships: { some: { institutionId, status: "ACTIVE" } },
        },
        startedAt: { gte: startOfMonth },
      },
    }),
  ])

  // Storage: sum AcademicDocument.sizeKb across the institution's students.
  const docs = await dbc.studentProfile.findMany({
    where: { institutionId },
    select: { academicDocuments: { select: { sizeKb: true } } },
  })
  const storageKb = docs.reduce(
    (sum, p) => sum + p.academicDocuments.reduce((s, d) => s + (d.sizeKb || 0), 0),
    0,
  )

  const entitlements = await getPlanEntitlements(institutionId)
  // NOTE (WP-3b ownership): getPlanEntitlements lives in entitlements.ts which is
  // OUTSIDE this task's ownership — it still reads InstitutionSubscription via
  // the shared client. On SQLite behaviour is identical; under PostgreSQL FORCE
  // RLS its plan lookup would degrade to "not enforced" until WP-3c rewires it.

  return {
    students,
    counsellors,
    admins,
    storageKb,
    monthlyAssessments: assessments,
    limits: {
      students: entitlements.limits.maxStudents,
      counsellors: entitlements.limits.maxCounsellors,
      admins: entitlements.limits.maxAdmins,
      storageMb: entitlements.limits.maxStorageMb,
      monthlyAssessments: entitlements.limits.maxMonthlyAssessments,
    },
  }
}

function isWithinLimit(current: number, limit: number): boolean {
  return limit === -1 || current < limit
}

/**
 * Server-side enforcement check: does granting ONE more unit of `kind` stay
 * inside the institution's plan? Throws UsageLimitError (402) when not.
 * Institutions WITHOUT a subscription have unlimited limits (Phase 4 default
 * environment preserved) — enforcement only ever applies to plan limits.
 */
/**
 * Storage-specific check: does uploading `additionalKb` MORE stay inside the
 * plan's storage limit? Same enforcement posture as assertWithinLimit.
 */
export async function assertStorageWithinLimit(
  institutionId: string,
  additionalKb: number,
  actor?: { id: string } | null,
  dbc: Prisma.TransactionClient = db,
): Promise<void> {
  const usage = await getUsageSnapshot(institutionId, dbc)
  const limitMb = usage.limits.storageMb
  if (limitMb === -1) return
  const totalKbAfter = usage.storageKb + Math.max(0, Math.round(additionalKb))
  if (Math.ceil(totalKbAfter / 1024) > limitMb) {
    await logTenantAudit({
      institutionId,
      actorUserId: actor?.id ?? null,
      action: TENANT_AUDIT_ACTIONS.USAGE_LIMIT_ENFORCED,
      entityType: "InstitutionSubscription",
      entityId: institutionId,
      newValue: { kind: "storageMb", usage, additionalKb },
    }, dbc)
    const entitlements = await getPlanEntitlements(institutionId)
    throw new UsageLimitError("storageMb", usage, entitlements.planCode)
  }
}

export async function assertWithinLimit(
  institutionId: string,
  kind: UsageLimitKind,
  actor?: { id: string } | null,
  dbc: Prisma.TransactionClient = db,
): Promise<void> {
  const usage = await getUsageSnapshot(institutionId, dbc)
  let within = true
  switch (kind) {
    case "students":
      within = isWithinLimit(usage.students, usage.limits.students)
      break
    case "counsellors":
      within = isWithinLimit(usage.counsellors, usage.limits.counsellors)
      break
    case "admins":
      within = isWithinLimit(usage.admins, usage.limits.admins)
      break
    case "storageMb":
      within = isWithinLimit(Math.ceil(usage.storageKb / 1024), usage.limits.storageMb)
      break
    case "monthlyAssessments":
      within = isWithinLimit(usage.monthlyAssessments, usage.limits.monthlyAssessments)
      break
  }
  if (!within) {
    // Audited enforcement event (non-blocking write failure, like all audits).
    await logTenantAudit({
      institutionId,
      actorUserId: actor?.id ?? null,
      action: TENANT_AUDIT_ACTIONS.USAGE_LIMIT_ENFORCED,
      entityType: "InstitutionSubscription",
      entityId: institutionId,
      newValue: { kind, usage },
    }, dbc)
    const entitlements = await getPlanEntitlements(institutionId)
    throw new UsageLimitError(kind, usage, entitlements.planCode)
  }
}
