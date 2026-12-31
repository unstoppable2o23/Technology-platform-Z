// ============================================================================
// Phase 9 (WP-6) — Automated institution onboarding: the read-model service
// ============================================================================
// The onboarding checklist is a READ MODEL COMPUTED FROM DATABASE REALITY on
// every read. There are NO event hooks into other teams' code (approval,
// subscriptions, branding, domains, modules, imports keep working untouched)
// and therefore the checklist can never lie or go stale: every call walks the
// live tables and answers "what is true right now".
//
// The ONLY persisted state is the OnboardingProgress snapshot row, used for
// cheap dashboards (list pages count 9-step progress without 9 joins). Rules:
//   - ensureAndPersistSnapshot() upserts ONLY steps + completedCount.
//   - isComplete / launchedAt are written EXCLUSIVELY by launchInstitution()
//     (guarded updateMany({ where: { launchedAt: null } }) + a create-path
//     with a unique-race fallback — idempotent under concurrency).
//   - The cached row NEVER overrides computed truth: if data regresses after
//     launch (e.g. the subscription is deleted), the checklist honestly shows
//     the regression while the persisted launch facts (launchedAt) survive.
//
// Every step's truth query is documented inline. Steps:
//   1. registration   — the Institution row itself (at = createdAt)
//   2. approval       — institution.status === "ACTIVE"; timestamp from the
//                       first INSTITUTION_STATUS_CHANGED audit whose newValue
//                       contains the QUOTED "ACTIVE" (so "INACTIVE" can never
//                       false-positive); falls back to institution.updatedAt
//                       when audits were pruned (honest degradation, flagged
//                       in the step detail)
//   3. subscription   — an InstitutionSubscription row exists (ANY status,
//                       incl. TRIALING; at = startedAt)
//   4. admin_invite   — an ACTIVE TenantMembership with roleKey
//                       INSTITUTION_ADMIN exists (at = its createdAt)
//   5. branding       — institution.logoUrl OR any of the exact branding.*
//                       InstitutionSetting keys the Phase 4 white-label
//                       service writes (branding.theme, branding.text,
//                       branding.logo.main, branding.logo.dark,
//                       branding.logo.login, branding.favicon — mirrored from
//                       src/lib/tenant/branding-service.ts / constants.ts;
//                       its reset deletes all six, so presence = configured)
//   6. domain         — an InstitutionDomain row with verifiedAt != null
//                       (real Phase 4 semantics: only VERIFIED domains route;
//                       active is shown as evidence but NOT required)
//   7. modules        — >=1 InstitutionModule row with enabled=true
//                       (at = earliest enabled row's updatedAt)
//   8. users_imported — >=1 ACTIVE non-admin TenantMembership (any roleKey
//                       except INSTITUTION_ADMIN) OR an ImportJob with status
//                       COMPLETED / COMPLETED_WITH_ERRORS (DRAFT / VALIDATED /
//                       RUNNING / FAILED / CANCELLED never count)
//   9. launch         — the persisted launchedAt (only launchInstitution
//                       writes it; a database fact, not a guess)
// ============================================================================

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit } from "@/lib/tenant/audit"
import { INSTITUTION_SETTING_KEYS, TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"

// ---- Public types ------------------------------------------------------------

export type OnboardingStepKey =
  | "registration"
  | "approval"
  | "subscription"
  | "admin_invite"
  | "branding"
  | "domain"
  | "modules"
  | "users_imported"
  | "launch"

/** Canonical order — matches the OnboardingProgress.steps JSON contract. */
export const ONBOARDING_STEP_KEYS: readonly OnboardingStepKey[] = [
  "registration",
  "approval",
  "subscription",
  "admin_invite",
  "branding",
  "domain",
  "modules",
  "users_imported",
  "launch",
]

/** Steps that MUST be done before launchInstitution will run (all but launch). */
export const ONBOARDING_LAUNCH_PRECONDITIONS: readonly OnboardingStepKey[] =
  ONBOARDING_STEP_KEYS.filter((k) => k !== "launch")

export type OnboardingStep = {
  key: OnboardingStepKey
  label: string
  description: string
  /** Deep-link to the settings surface where this step is (or can be) advanced. */
  href: string
  done: boolean
  /** ISO timestamp of the database evidence (when the step became true). */
  at?: string
  /** Human-readable evidence: what exactly was found in the database. */
  detail?: string
}

export type OnboardingStatus = {
  institutionId: string
  institutionName: string
  institutionCode: string
  /** Institution.status — surfaced so UIs can show PENDING/SUSPENDED honestly. */
  status: string
  steps: OnboardingStep[]
  completedCount: number
  /** True only when ALL 9 steps are done against fresh truth. */
  isComplete: boolean
  /** Persisted launch fact — null until launchInstitution succeeds. */
  launchedAt: string | null
}

// ---- Errors -------------------------------------------------------------------

export type OnboardingErrorCode = "INSTITUTION_NOT_FOUND" | "LAUNCH_INCOMPLETE"

export class OnboardingError extends Error {
  code: OnboardingErrorCode
  status: number
  /** For LAUNCH_INCOMPLETE: the canonical keys still missing, in order. */
  missingKeys?: string[]
  constructor(code: OnboardingErrorCode, message: string, missingKeys?: string[]) {
    super(message)
    this.code = code
    this.status = code === "INSTITUTION_NOT_FOUND" ? 404 : 409
    this.missingKeys = missingKeys
  }
}

// ---- Step catalogue -----------------------------------------------------------

/**
 * Static catalogue (labels/descriptions/links). `done/at/detail` are never
 * stored here — they are computed fresh from the database on every read.
 *
 * Deep-link note: institution member management (admin_invite) is currently a
 * platform-side surface (Super Admin institution detail > Users) and the
 * Data imports page ships with the imports work package — the shell nav
 * already points at /institution/settings/imports, so the checklist links
 * there consistently. These are the honest closest surfaces today.
 */
const STEP_CATALOGUE: Record<OnboardingStepKey, { label: string; description: string; href: string }> = {
  registration: {
    label: "Register the institution",
    description: "Institution record created on the platform (self-registration or by a Super Admin).",
    href: "/institution/settings",
  },
  approval: {
    label: "Get approved",
    description: "A platform Super Admin approved the institution (status ACTIVE).",
    href: "/institution/settings",
  },
  subscription: {
    label: "Activate a subscription",
    description: "A plan is assigned — paid or trial (any status, incl. TRIALING).",
    href: "/institution/settings/billing",
  },
  admin_invite: {
    label: "Add an institution admin",
    description: "At least one ACTIVE member with the INSTITUTION_ADMIN role.",
    href: "/institution/settings",
  },
  branding: {
    label: "Configure branding",
    description: "A logo URL or any branding configuration saved in white-label settings.",
    href: "/institution/settings/branding",
  },
  domain: {
    label: "Verify a domain",
    description: "At least one VERIFIED domain (subdomain or custom) for the portal.",
    href: "/institution/settings/domains",
  },
  modules: {
    label: "Enable modules",
    description: "At least one EduCompass module enabled for your members.",
    href: "/institution/settings/modules",
  },
  users_imported: {
    label: "Bring in your people",
    description: "Active non-admin members exist, or a bulk import completed.",
    href: "/institution/settings/imports",
  },
  launch: {
    label: "Launch the institution",
    description: "Go live: validated against the eight pre-steps, persisted and audited.",
    href: "/institution/settings/get-started",
  },
}

// ---- Branding truth (mirrors the Phase 4 white-label service) ------------------
//
// src/lib/tenant/branding-service.ts writes EXACTLY these InstitutionSetting
// keys (theme + text blobs, four logo slots) and resetBranding deletes all of
// them — so "any row with these keys exists" is its definition of configured.

const BRANDING_SETTING_KEYS: string[] = [
  INSTITUTION_SETTING_KEYS.BRANDING_THEME, // branding.theme
  INSTITUTION_SETTING_KEYS.BRANDING_TEXT, // branding.text
  INSTITUTION_SETTING_KEYS.BRANDING_LOGO_MAIN, // branding.logo.main
  INSTITUTION_SETTING_KEYS.BRANDING_LOGO_DARK, // branding.logo.dark
  INSTITUTION_SETTING_KEYS.BRANDING_LOGO_LOGIN, // branding.logo.login
  INSTITUTION_SETTING_KEYS.BRANDING_FAVICON, // branding.favicon
]

// ---- Import statuses that count (schema: DRAFT | VALIDATED | RUNNING |
// COMPLETED | COMPLETED_WITH_ERRORS | FAILED | CANCELLED) -----------------------

const IMPORT_SUCCESS_STATUSES: string[] = ["COMPLETED", "COMPLETED_WITH_ERRORS"]

// ---- Helpers -------------------------------------------------------------------

function iso(d: Date | null | undefined): string | undefined {
  return d ? d.toISOString() : undefined
}

function earlier(a: Date | undefined, b: Date | undefined): Date | undefined {
  if (!a) return b
  if (!b) return a
  return a < b ? a : b
}

// ---- The read-model computation -------------------------------------------------

/**
 * Compute the 9-step onboarding status FRESH from database reality.
 * No caches, no events — every call re-walks the live tables, so the
 * checklist can never lie or go stale. Throws INSTITUTION_NOT_FOUND (404)
 * when the institution does not exist.
 */
/**
 * PHASE 9 (WP-3b) — RLS rewiring: `dbc` (additive, optional last parameter)
 * lets callers propagate the transaction-scoped tenant GUC. The institution
 * routes pass the withUserTransaction client; page/super-admin callers keep
 * the shared-client default (behaviour identical on SQLite).
 */
export async function computeInstitutionOnboarding(
  institutionId: string,
  dbc: Prisma.TransactionClient = db,
): Promise<OnboardingStatus> {
  // 1) The institution row anchors everything (also proves existence).
  const institution = await dbc.institution.findUnique({
    where: { id: institutionId },
    select: { id: true, name: true, code: true, status: true, logoUrl: true, createdAt: true, updatedAt: true },
  })
  if (!institution) {
    throw new OnboardingError("INSTITUTION_NOT_FOUND", "Institution not found")
  }

  // Step 1 — registration: the row itself. at = createdAt (a database fact).
  const registration: OnboardingStep = {
    key: "registration",
    ...STEP_CATALOGUE.registration,
    done: true,
    at: iso(institution.createdAt),
    detail: `Institution ${institution.code} created`,
  }

  // Step 2 — approval: status === "ACTIVE". Timestamp from the FIRST
  // INSTITUTION_STATUS_CHANGED audit whose newValue contains "ACTIVE" —
  // quoted, so a newValue of {"status":"INACTIVE"} can never false-positive
  // (substring "ACTIVE" appears inside "INACTIVE", but the quoted token
  // '"ACTIVE"' does not). Audits are pruned per retention policy, so when no
  // audit survives we fall back to updatedAt and SAY so in the detail.
  let approvalAt: Date | undefined
  let approvalDetail = `Status is ${institution.status}`
  if (institution.status === "ACTIVE") {
    const approvalAudit = await dbc.tenantAuditLog.findFirst({
      where: {
        institutionId,
        action: TENANT_AUDIT_ACTIONS.INSTITUTION_STATUS_CHANGED,
        newValue: { contains: '"ACTIVE"' },
      },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true, newValue: true },
    })
    if (approvalAudit) {
      approvalAt = approvalAudit.createdAt
      approvalDetail = "Approved (audit INSTITUTION_STATUS_CHANGED)"
    } else {
      approvalAt = institution.updatedAt
      approvalDetail = "Status is ACTIVE (approval audit not retained — record update time used)"
    }
  }
  const approval: OnboardingStep = {
    key: "approval",
    ...STEP_CATALOGUE.approval,
    done: institution.status === "ACTIVE",
    at: iso(approvalAt),
    detail: approvalDetail,
  }

  // Step 3 — subscription: any InstitutionSubscription row (incl. TRIALING).
  const subscriptionRow = await dbc.institutionSubscription.findUnique({
    where: { institutionId },
    select: { planName: true, planCode: true, status: true, startedAt: true },
  })
  const subscription: OnboardingStep = {
    key: "subscription",
    ...STEP_CATALOGUE.subscription,
    done: subscriptionRow !== null,
    at: iso(subscriptionRow?.startedAt),
    detail: subscriptionRow ? `${subscriptionRow.planName} (${subscriptionRow.status})` : undefined,
  }

  // Step 4 — admin_invite: an ACTIVE INSTITUTION_ADMIN membership.
  const adminMembership = await dbc.tenantMembership.findFirst({
    where: { institutionId, roleKey: "INSTITUTION_ADMIN", status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true, user: { select: { name: true, email: true } } },
  })
  const adminCount = await dbc.tenantMembership.count({
    where: { institutionId, roleKey: "INSTITUTION_ADMIN", status: "ACTIVE" },
  })
  const adminInvite: OnboardingStep = {
    key: "admin_invite",
    ...STEP_CATALOGUE.admin_invite,
    done: adminCount > 0,
    at: iso(adminMembership?.createdAt),
    detail: adminMembership
      ? `${adminMembership.user.name || adminMembership.user.email}${adminCount > 1 ? ` (+${adminCount - 1} more)` : ""}`
      : undefined,
  }

  // Step 5 — branding: logoUrl OR any of the exact branding.* keys the Phase 4
  // service writes. Earliest matching setting updatedAt = "since when".
  const brandingSettings = await dbc.institutionSetting.findMany({
    where: { institutionId, key: { in: BRANDING_SETTING_KEYS } },
    select: { key: true, updatedAt: true },
    orderBy: { updatedAt: "asc" },
  })
  const hasLogoUrl = typeof institution.logoUrl === "string" && institution.logoUrl.trim().length > 0
  const brandingDone = hasLogoUrl || brandingSettings.length > 0
  const brandingAt = hasLogoUrl
    ? earlier(brandingSettings[0]?.updatedAt, institution.updatedAt)
    : brandingSettings[0]?.updatedAt
  const branding: OnboardingStep = {
    key: "branding",
    ...STEP_CATALOGUE.branding,
    done: brandingDone,
    at: iso(brandingAt),
    detail: brandingDone
      ? hasLogoUrl && brandingSettings.length > 0
        ? `Logo URL set + ${brandingSettings.length} branding configuration(s)`
        : hasLogoUrl
          ? "Logo URL set on the institution record"
          : `${brandingSettings.length} branding configuration(s) saved`
      : undefined,
  }

  // Step 6 — domain: REAL Phase 4 semantics — only verifiedAt != null counts.
  // `active` domains are shown as evidence but activation alone never counts
  // (unverified domains do not route, matching src/lib/tenant/host.ts).
  const domains = await dbc.institutionDomain.findMany({
    where: { institutionId },
    select: { domain: true, verifiedAt: true, active: true },
    orderBy: { verifiedAt: "asc" },
  })
  const verified = domains.filter((d) => d.verifiedAt !== null)
  const domain: OnboardingStep = {
    key: "domain",
    ...STEP_CATALOGUE.domain,
    done: verified.length > 0,
    at: iso(verified[0]?.verifiedAt),
    detail: verified.length
      ? `${verified[0].domain} (verified${verified[0].active ? ", active" : ""})${verified.length > 1 ? ` +${verified.length - 1} more` : ""}`
      : domains.some((d) => d.active)
        ? "An active (but unverified) domain exists — verification still required"
        : undefined,
  }

  // Step 7 — modules: >=1 InstitutionModule row with enabled=true.
  const moduleRows = await dbc.institutionModule.findMany({
    where: { institutionId },
    select: { enabled: true, updatedAt: true },
    orderBy: { updatedAt: "asc" },
  })
  const enabledModules = moduleRows.filter((m) => m.enabled)
  const modules: OnboardingStep = {
    key: "modules",
    ...STEP_CATALOGUE.modules,
    done: enabledModules.length > 0,
    at: iso(enabledModules[0]?.updatedAt),
    detail: moduleRows.length ? `${enabledModules.length}/${moduleRows.length} modules enabled` : undefined,
  }

  // Step 8 — users_imported: active non-admin members OR a completed import.
  // INSTITUTION_ADMIN alone never counts (the admin is the operator, not the
  // imported population); DRAFT/VALIDATED/RUNNING/FAILED/CANCELLED imports
  // never count — only COMPLETED / COMPLETED_WITH_ERRORS are real outcomes.
  const nonAdminMember = await dbc.tenantMembership.findFirst({
    where: { institutionId, status: "ACTIVE", roleKey: { not: "INSTITUTION_ADMIN" } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  })
  const nonAdminCount = await dbc.tenantMembership.count({
    where: { institutionId, status: "ACTIVE", roleKey: { not: "INSTITUTION_ADMIN" } },
  })
  const completedImport = await dbc.importJob.findFirst({
    where: { institutionId, status: { in: IMPORT_SUCCESS_STATUSES } },
    orderBy: { finishedAt: "asc" },
    select: { finishedAt: true, entityType: true, createdCount: true },
  })
  const usersImportedDone = nonAdminCount > 0 || completedImport !== null
  const usersImportedAt = earlier(nonAdminMember?.createdAt, completedImport?.finishedAt ?? undefined)
  const usersImported: OnboardingStep = {
    key: "users_imported",
    ...STEP_CATALOGUE.users_imported,
    done: usersImportedDone,
    at: iso(usersImportedAt),
    detail: usersImportedDone
      ? [
          nonAdminCount > 0 ? `${nonAdminCount} active member(s)` : null,
          completedImport ? `import ${completedImport.entityType} (${completedImport.createdCount} created)` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : undefined,
  }

  // Step 9 — launch: the PERSISTED launchedAt. Only launchInstitution writes
  // it — the checklist never infers launch from other signals.
  const progress = await dbc.onboardingProgress.findUnique({
    where: { institutionId },
    select: { launchedAt: true, isComplete: true },
  })
  const launch: OnboardingStep = {
    key: "launch",
    ...STEP_CATALOGUE.launch,
    done: progress?.launchedAt != null,
    at: iso(progress?.launchedAt),
    detail: progress?.launchedAt ? "Institution launched" : undefined,
  }

  const steps: OnboardingStep[] = [
    registration,
    approval,
    subscription,
    adminInvite,
    branding,
    domain,
    modules,
    usersImported,
    launch,
  ]
  // Defensive: keep the canonical order no matter how the literals above drift.
  steps.sort((a, b) => ONBOARDING_STEP_KEYS.indexOf(a.key) - ONBOARDING_STEP_KEYS.indexOf(b.key))

  const completedCount = steps.filter((s) => s.done).length
  return {
    institutionId: institution.id,
    institutionName: institution.name,
    institutionCode: institution.code,
    status: institution.status,
    steps,
    completedCount,
    // Honest computed completeness: ALL 9 steps true against fresh truth
    // (data can regress after launch — this reflects reality, while the
    // persisted OnboardingProgress.isComplete keeps the launch fact).
    isComplete: steps.every((s) => s.done),
    launchedAt: iso(progress?.launchedAt) ?? null,
  }
}

// ---- Snapshot persistence (cheap dashboards) ------------------------------------

export type OnboardingSnapshotStep = { key: OnboardingStepKey; done: boolean }

/**
 * Lazily upsert the OnboardingProgress snapshot: steps (key+done in canonical
 * order) + completedCount ONLY. On update it NEVER touches isComplete or
 * launchedAt — those belong exclusively to launchInstitution. On create the
 * schema defaults apply (isComplete=false, launchedAt=null), which is sound:
 * launchedAt can only exist on a row that launchInstitution created/updated.
 *
 * The snapshot is a CACHE: it never overrides computed truth (see
 * getOnboardingStatus — callers always get the computed result, and the row
 * is merely refreshed alongside it). Snapshot failures are logged but never
 * break the read, mirroring the codebase's audit philosophy.
 */
export async function ensureAndPersistSnapshot(
  institutionId: string,
  computed: OnboardingStatus,
  dbc: Prisma.TransactionClient = db,
): Promise<void> {
  const snapshotSteps: OnboardingSnapshotStep[] = ONBOARDING_STEP_KEYS.map((key) => ({
    key,
    done: computed.steps.find((s) => s.key === key)?.done ?? false,
  }))
  await dbc.onboardingProgress.upsert({
    where: { institutionId },
    update: {
      steps: JSON.stringify(snapshotSteps),
      completedCount: computed.completedCount,
      // isComplete / launchedAt deliberately NOT updated — launchInstitution's
      // exclusive contract.
    },
    create: {
      institutionId,
      steps: JSON.stringify(snapshotSteps),
      completedCount: computed.completedCount,
    },
  })
}

/**
 * Compute fresh truth + refresh the snapshot cache. The RETURNED value is
 * always the computed truth; the snapshot row is a side-effect for cheap
 * dashboards and never feeds back into the answer.
 */
export async function getOnboardingStatus(
  institutionId: string,
  dbc: Prisma.TransactionClient = db,
): Promise<OnboardingStatus> {
  const computed = await computeInstitutionOnboarding(institutionId, dbc)
  try {
    await ensureAndPersistSnapshot(institutionId, computed, dbc)
  } catch (e) {
    console.error("[onboarding] snapshot persistence failed (read stays honest):", e)
  }
  return computed
}

// ---- Launch ---------------------------------------------------------------------

export type OnboardingActor = { id: string } | null // null = system action (scripts)

/**
 * Launch the institution: validate ALL 8 pre-steps against FRESH truth, then
 * persist launchedAt exclusively, and audit ONBOARDING_LAUNCHED.
 *
 * Idempotency & concurrency:
 *   - already launched (persisted launchedAt)  -> no-op, returns current
 *     truth; NO second audit, launchedAt unchanged.
 *   - race: the guarded updateMany({ where: { id, launchedAt: null } }) lets
 *     exactly ONE caller win; losers read the winner's launchedAt and skip
 *     the audit (the winner audits). The create-path handles a missing row
 *     and falls back to the race winner on a unique violation.
 */
export async function launchInstitution(
  institutionId: string,
  actor: OnboardingActor,
  meta?: { ip?: string | null; userAgent?: string | null },
  dbc: Prisma.TransactionClient = db,
): Promise<OnboardingStatus> {
  // Fresh truth (also 404s unknown institutions).
  const computed = await computeInstitutionOnboarding(institutionId, dbc)

  // Idempotent re-launch: a persisted launch is a database fact — return it
  // unchanged (before validation, so a post-launch data regression cannot
  // make an already-launched institution re-launchable or error out).
  const existing = await dbc.onboardingProgress.findUnique({
    where: { institutionId },
    select: { id: true, launchedAt: true },
  })
  if (existing?.launchedAt) {
    return computed // launch step already true in computed (persisted fact)
  }

  // Validate ALL 8 pre-steps against the fresh computation.
  const missingKeys = computed.steps
    .filter((s) => ONBOARDING_LAUNCH_PRECONDITIONS.includes(s.key) && !s.done)
    .map((s) => s.key)
  if (missingKeys.length > 0) {
    throw new OnboardingError(
      "LAUNCH_INCOMPLETE",
      `Cannot launch: ${missingKeys.length} step(s) incomplete — ${missingKeys.join(", ")}`,
      missingKeys,
    )
  }

  const now = new Date()
  const launchedStepsJson = JSON.stringify(
    ONBOARDING_STEP_KEYS.map((key) => ({ key, done: true })),
  )
  let winnerWritten = false
  let launchedAt = now

  if (existing) {
    // Guarded write: only a caller that flips launchedAt null -> value wins.
    const res = await dbc.onboardingProgress.updateMany({
      where: { id: existing.id, launchedAt: null },
      data: {
        launchedAt: now,
        isComplete: true,
        steps: launchedStepsJson,
        completedCount: ONBOARDING_STEP_KEYS.length,
      },
    })
    if (res.count === 1) {
      winnerWritten = true
    } else {
      // Concurrent winner — adopt their launchedAt, skip the audit.
      const winner = await dbc.onboardingProgress.findUnique({
        where: { institutionId },
        select: { launchedAt: true },
      })
      if (winner?.launchedAt) launchedAt = winner.launchedAt
    }
  } else {
    // Create-path (no row yet).
    try {
      await dbc.onboardingProgress.create({
        data: {
          institutionId,
          steps: launchedStepsJson,
          completedCount: ONBOARDING_STEP_KEYS.length,
          isComplete: true,
          launchedAt: now,
        },
      })
      winnerWritten = true
    } catch (e) {
      // Unique race — another caller created the row first. If they hold a
      // launchedAt, adopt it and skip the audit; otherwise surface the error.
      const winner = await dbc.onboardingProgress.findUnique({
        where: { institutionId },
        select: { launchedAt: true },
      })
      if (winner?.launchedAt) launchedAt = winner.launchedAt
      else throw e
    }
  }

  // Exactly the winner audits (audit failures never block — codebase policy).
  if (winnerWritten) {
    await logTenantAudit({
      institutionId,
      actorUserId: actor?.id ?? null,
      action: TENANT_AUDIT_ACTIONS.ONBOARDING_LAUNCHED,
      entityType: "OnboardingProgress",
      entityId: institutionId,
      oldValue: null,
      newValue: { launchedAt: now.toISOString(), completedCount: ONBOARDING_STEP_KEYS.length },
      ip: meta?.ip ?? null,
      userAgent: meta?.userAgent ?? null,
    }, dbc)
  }

  // Return fresh truth (launch step now done) + refresh the snapshot cache.
  const status = await computeInstitutionOnboarding(institutionId, dbc)
  try {
    await ensureAndPersistSnapshot(institutionId, status, dbc)
  } catch (e) {
    console.error("[onboarding] post-launch snapshot refresh failed:", e)
  }
  return status
}
