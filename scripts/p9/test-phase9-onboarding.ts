// ============================================================================
// PHASE 9 (WP-6) — Automated institution onboarding test suite (DB-level)
// ============================================================================
// Run (pin the worktree dev DB — the shell may export a conflicting
// DATABASE_URL):
//   DATABASE_URL=file:/home/z/my-project/.p9-worktree/.wp6-onboarding/db/dev-wp.db \
//     npx tsx scripts/p9/test-phase9-onboarding.ts
//
// Covers (real counts printed at the end):
//   §A  Fresh PENDING institution — truth from scratch: only `registration`
//       done (at = createdAt); completedCount 1; snapshot row lazily created
//       with steps+completedCount ONLY (isComplete=false, launchedAt=null).
//   §B  Approval truth: timestamp from the FIRST INSTITUTION_STATUS_CHANGED
//       audit with QUOTED "ACTIVE" in newValue — an earlier INACTIVE audit
//       (newValue {"status":"INACTIVE"}) can never false-positive, and a
//       later INACTIVE audit does not move the timestamp. Audit-prune
//       fallback: with no audits left, approval stays done and falls back to
//       institution.updatedAt, flagged honestly in the detail.
//   §C  Subscription truth: any status counts (TRIALING asserted); at =
//       startedAt; detail carries the plan snapshot.
//   §D  admin_invite truth: PENDING INSTITUTION_ADMIN membership does NOT
//       count; ACTIVE does (at = membership createdAt, detail carries the
//       admin identity).
//   §E  Branding truth: exact Phase 4 branding.* setting keys count (theme,
//       text, logo slots, favicon — the keys branding-service writes and its
//       reset deletes); the institution.logoUrl path counts on its own.
//   §F  Domain truth (real Phase 4 semantics): an active-but-unverified
//       domain does NOT count (evidence only, flagged in detail);
//       verifiedAt != null does (at = verifiedAt).
//   §G  Modules truth: rows with enabled=false only do NOT count (0/3
//       detail); one enabled=true flips the step (at = that row's updatedAt).
//   §H  users_imported truth: an ACTIVE INSTITUTION_ADMIN alone never counts;
//       ImportJob DRAFT / VALIDATED / RUNNING / FAILED / CANCELLED never
//       count; COMPLETED and COMPLETED_WITH_ERRORS do (at = finishedAt).
//   §I  Launch rejection: launchInstitution refuses with LAUNCH_INCOMPLETE
//       (HTTP 409) carrying the EXACT canonical missingKeys, writes NO
//       launchedAt and NO ONBOARDING_LAUNCHED audit.
//   §J  Launch success: validates all 8 pre-steps, persists launchedAt +
//       isComplete + completedCount 9 exclusively, audits ONBOARDING_LAUNCHED
//       exactly once with the actor; idempotent re-launch keeps launchedAt
//       unchanged and creates NO duplicate audit.
//   §K  Snapshot NEVER overrides truth: after a post-launch regression
//       (subscription deleted) the computed checklist honestly shows the
//       step undone (completedCount 8, isComplete false) while the persisted
//       launch facts survive (row isComplete=true, launchedAt unchanged) and
//       the cached snapshot refreshes to the new truth (completedCount 8).
//   §L  INSTITUTION_NOT_FOUND: compute/get/launch reject unknown ids with
//       404 semantics.
//   §M  Guard predicates (honest 401/403/404 semantics): the exact mappings
//       the APIs rely on (UNAUTHORIZED->401; FORBIDDEN/NOT_A_MEMBER/
//       MISSING_PERMISSION/CROSS_TENANT_ACCESS->403; TENANT_NOT_FOUND->404;
//       OnboardingError 404/409); isPlatformSuperAdmin (super-admin 403
//       predicate); hasTenantPermission manage_institution_settings (launch
//       403 predicate); cross-institution isolation (tenant context never
//       resolves to another institution; assertRecordTenant throws
//       CROSS_TENANT_ACCESS; permissions never leak across institutions).
//   §N  Route wiring: the three new API route modules export the expected
//       handlers wired to the service.
//
// HONEST HARNESS NOTE: the APIs are guarded by next-auth session resolution
// (getServerSession), which throws OUTSIDE a request scope — so full-route
// HTTP invocation is impossible in this DB-level tsx harness (verified; same
// reason the other Phase 9 suites are DB-level). §M therefore tests the REAL
// predicate functions those routes call (requireSuperAdmin ->
// isPlatformSuperAdmin; requireActiveInstitution -> resolveTenantContextFor +
// hasTenantPermission; tenantErrorResponse mappings) and §N proves the route
// modules are wired to the handlers. Route-level behaviour was additionally
// exercised manually against the running dev server.
//
// Fixtures are self-cleaning (institution codes WP6-ONB / WP6-ONB-OTHER,
// users @p9-wp6.example, plan code WP6-ONB-PLAN).
// ============================================================================

import { PrismaClient } from "@prisma/client"

import {
  OnboardingError,
  ONBOARDING_LAUNCH_PRECONDITIONS,
  ONBOARDING_STEP_KEYS,
  computeInstitutionOnboarding,
  getOnboardingStatus,
  launchInstitution,
} from "../../src/lib/onboarding/service"
import { INSTITUTION_SETTING_KEYS, TENANT_AUDIT_ACTIONS } from "../../src/lib/tenant/constants"
import { TenantError, tenantErrorResponse, isPlatformSuperAdmin, assertRecordTenant, isSameTenant } from "../../src/lib/tenant/guard"
import { hasTenantPermission } from "../../src/lib/tenant/permissions"
import { resolveTenantContextFor } from "../../src/lib/tenant/context"

const db = new PrismaClient()

let pass = 0
let fail = 0
const failures: string[] = []

function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    pass++
    console.log(`  ✔ ${name}`)
  } else {
    fail++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}

function section(title: string) {
  console.log(`\n━━ ${title} ━━`)
}

function eq<T>(a: T, b: T): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function stepsOf(status: { steps: Array<{ key: string; done: boolean }> }): Record<string, boolean> {
  return Object.fromEntries(status.steps.map((s) => [s.key, s.done]))
}

// ----------------------------------------------------------------------------
// Fixtures — self-cleaning (WP6-ONB / WP6-ONB-OTHER, @p9-wp6.example)
// ----------------------------------------------------------------------------
const DOMAIN = "@p9-wp6.example"
const INST_CODE = "WP6-ONB"
const OTHER_CODE = "WP6-ONB-OTHER"
const PLAN_CODE = "WP6-ONB-PLAN"
const SUITE_START = new Date()

async function cleanup() {
  for (const code of [INST_CODE, OTHER_CODE]) {
    const inst = await db.institution.findUnique({ where: { code }, select: { id: true } })
    if (inst) await db.institution.delete({ where: { id: inst.id } }) // cascades memberships/settings/modules/domains/audits/progress/subscriptions/importJobs
  }
  await db.user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
  await db.subscriptionPlan.deleteMany({ where: { code: { startsWith: PLAN_CODE } } })
}

function stepOf(status: { steps: Array<{ key: string; at?: string; detail?: string; done: boolean }> }, key: string) {
  return status.steps.find((s) => s.key === key)!
}

async function main() {
  console.log("— Phase 9 (WP-6) onboarding suite —")
  await cleanup() // idempotent pre-clean (rerun after a crashed attempt)

  // ---- fixture users ----------------------------------------------------------
  const platformAdmin = await db.user.create({
    data: { email: `superadmin${DOMAIN}`, name: "WP6 Platform Admin", password: "x", role: "ADMIN", isSuperAdmin: true },
  })
  const plainUser = await db.user.create({
    data: { email: `plain${DOMAIN}`, name: "WP6 Plain User", password: "x", role: "STUDENT", isSuperAdmin: false },
  })
  const adminA = await db.user.create({
    data: { email: `admin${DOMAIN}`, name: "WP6 Admin A", password: "x", role: "ADMIN" },
  })
  const adminB = await db.user.create({
    data: { email: `admin-b${DOMAIN}`, name: "WP6 Admin B", password: "x", role: "ADMIN" },
  })
  const counsellor = await db.user.create({
    data: { email: `counsellor${DOMAIN}`, name: "WP6 Counsellor", password: "x", role: "COUNSELLOR" },
  })
  const student = await db.user.create({
    data: { email: `student${DOMAIN}`, name: "WP6 Student", password: "x", role: "STUDENT" },
  })

  // ==== §A Fresh PENDING institution ==========================================
  section("A. Fresh PENDING institution — truth from scratch")
  const inst = await db.institution.create({
    data: { code: INST_CODE, name: "WP6 Onboarding Suite Institution", type: "SCHOOL", status: "PENDING", email: `admin${DOMAIN}` },
  })
  {
    const status = await getOnboardingStatus(inst.id)
    assert(status.institutionId === inst.id && status.institutionName === "WP6 Onboarding Suite Institution" && status.institutionCode === INST_CODE, "identity fields surfaced", JSON.stringify({ id: status.institutionId, name: status.institutionName }))
    assert(status.status === "PENDING", "institution status surfaced honestly")
    const steps = stepsOf(status)
    assert(steps.registration === true, "registration done (row exists)")
    assert(
      eq(Object.keys(steps), [...ONBOARDING_STEP_KEYS]),
      "9 steps present in canonical order",
      Object.keys(steps).join(","),
    )
    assert(stepOf(status, "registration").at === inst.createdAt.toISOString(), "registration at = createdAt", `${stepOf(status, "registration").at} vs ${inst.createdAt.toISOString()}`)
    assert(steps.approval === false && steps.subscription === false && steps.admin_invite === false && steps.branding === false && steps.domain === false && steps.modules === false && steps.users_imported === false && steps.launch === false, "all other 8 steps not done on a fresh PENDING institution", JSON.stringify(steps))
    assert(status.completedCount === 1, "completedCount = 1", String(status.completedCount))
    assert(status.isComplete === false && status.launchedAt === null, "isComplete false, launchedAt null")
    assert(stepOf(status, "approval").detail === "Status is PENDING", "approval detail honest for PENDING", stepOf(status, "approval").detail ?? "")

    const row = await db.onboardingProgress.findUnique({ where: { institutionId: inst.id } })
    assert(row !== null, "snapshot row lazily created by getOnboardingStatus/compute path")
    const snap = row ? (JSON.parse(row.steps) as Array<{ key: string; done: boolean }>) : []
    assert(row?.completedCount === 1 && row.isComplete === false && row.launchedAt === null, "snapshot carries completedCount 1 / isComplete false / launchedAt null", JSON.stringify({ c: row?.completedCount, ic: row?.isComplete, l: row?.launchedAt }))
    assert(snap.length === 9 && snap.every((s) => !s.done === (s.key !== "registration")) && eq(snap.map((s) => s.key), [...ONBOARDING_STEP_KEYS]), "snapshot steps = canonical key+done projection", JSON.stringify(snap))
  }

  // ==== §B Approval ============================================================
  section("B. Approval — audit-anchored timestamp, INACTIVE never false-positives")
  {
    const t0 = new Date()
    const earlier = new Date(t0.getTime() - 10_000)
    // An INACTIVE audit BEFORE approval (e.g. a rejected-then-reapplied history).
    await db.tenantAuditLog.create({
      data: {
        institutionId: inst.id,
        actorUserId: platformAdmin.id,
        action: TENANT_AUDIT_ACTIONS.INSTITUTION_STATUS_CHANGED,
        entityType: "Institution",
        entityId: inst.id,
        oldValue: JSON.stringify({ status: "PENDING" }),
        newValue: JSON.stringify({ status: "INACTIVE" }), // contains the substring ACTIVE — must NOT match
        createdAt: earlier,
      },
    })
    // The approval audit (what the status route writes).
    const approvalAudit = await db.tenantAuditLog.create({
      data: {
        institutionId: inst.id,
        actorUserId: platformAdmin.id,
        action: TENANT_AUDIT_ACTIONS.INSTITUTION_STATUS_CHANGED,
        entityType: "Institution",
        entityId: inst.id,
        oldValue: JSON.stringify({ status: "PENDING", note: null }),
        newValue: JSON.stringify({ status: "ACTIVE", note: "Welcome aboard" }),
        createdAt: t0,
      },
    })
    await db.institution.update({ where: { id: inst.id }, data: { status: "ACTIVE" } })

    let status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "approval").done === true, "approval done once status ACTIVE")
    assert(stepOf(status, "approval").at === approvalAudit.createdAt.toISOString(), "approval at = first quoted-ACTIVE audit (not the earlier INACTIVE one)", `${stepOf(status, "approval").at} vs ${approvalAudit.createdAt.toISOString()}`)
    assert((stepOf(status, "approval").detail ?? "").includes("audit"), "approval detail cites the audit evidence", stepOf(status, "approval").detail ?? "")

    // A LATER INACTIVE audit must not move the approval timestamp either.
    await db.tenantAuditLog.create({
      data: {
        institutionId: inst.id,
        actorUserId: platformAdmin.id,
        action: TENANT_AUDIT_ACTIONS.INSTITUTION_STATUS_CHANGED,
        entityType: "Institution",
        entityId: inst.id,
        oldValue: JSON.stringify({ status: "ACTIVE" }),
        newValue: JSON.stringify({ status: "INACTIVE" }),
        createdAt: new Date(t0.getTime() + 10_000),
      },
    })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "approval").at === approvalAudit.createdAt.toISOString(), "later INACTIVE audit does not move the approval timestamp", stepOf(status, "approval").at ?? "")

    // Audit-prune fallback: delete ALL status audits — truth (status ACTIVE)
    // survives; timestamp falls back to updatedAt and says so honestly.
    await db.tenantAuditLog.deleteMany({ where: { institutionId: inst.id, action: TENANT_AUDIT_ACTIONS.INSTITUTION_STATUS_CHANGED } })
    const freshInst = await db.institution.findUniqueOrThrow({ where: { id: inst.id }, select: { updatedAt: true } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "approval").done === true, "approval still done with audits pruned")
    assert(stepOf(status, "approval").at === freshInst.updatedAt.toISOString(), "fallback at = institution.updatedAt", `${stepOf(status, "approval").at} vs ${freshInst.updatedAt.toISOString()}`)
    assert((stepOf(status, "approval").detail ?? "").includes("audit not retained"), "fallback detail honest about pruned audit", stepOf(status, "approval").detail ?? "")
  }

  // ==== §C Subscription ========================================================
  section("C. Subscription — any status counts (TRIALING), at = startedAt")
  const plan = await db.subscriptionPlan.create({
    data: { code: PLAN_CODE, name: "WP6 Suite Plan", monthlyPriceMinor: 999, currency: "INR", status: "ACTIVE" },
  })
  {
    let status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "subscription").done === false, "no subscription row → step false")
    const startedAt = new Date(Date.now() - 5000)
    await db.institutionSubscription.create({
      data: {
        institutionId: inst.id,
        planId: plan.id,
        planCode: plan.code,
        planName: plan.name,
        status: "TRIALING",
        startedAt,
        currentPeriodEnd: new Date(Date.now() + 30 * 86400_000),
        trialEndsAt: new Date(Date.now() + 14 * 86400_000),
      },
    })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "subscription").done === true, "TRIALING subscription counts (any status)")
    assert(stepOf(status, "subscription").at === startedAt.toISOString(), "subscription at = startedAt", stepOf(status, "subscription").at ?? "")
    assert((stepOf(status, "subscription").detail ?? "").includes("WP6 Suite Plan") && (stepOf(status, "subscription").detail ?? "").includes("TRIALING"), "detail carries plan snapshot + status", stepOf(status, "subscription").detail ?? "")
  }

  // ==== §D admin_invite ========================================================
  section("D. admin_invite — PENDING admin never counts; ACTIVE does")
  {
    const pendingAdmin = await db.tenantMembership.create({
      data: { userId: adminA.id, institutionId: inst.id, roleKey: "INSTITUTION_ADMIN", status: "PENDING" },
    })
    let status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "admin_invite").done === false, "PENDING INSTITUTION_ADMIN does not count")

    await db.tenantMembership.update({ where: { id: pendingAdmin.id }, data: { status: "ACTIVE" } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "admin_invite").done === true, "ACTIVE INSTITUTION_ADMIN counts")
    assert(stepOf(status, "admin_invite").at === pendingAdmin.createdAt.toISOString(), "admin_invite at = membership createdAt", `${stepOf(status, "admin_invite").at} vs ${pendingAdmin.createdAt.toISOString()}`)
    assert((stepOf(status, "admin_invite").detail ?? "").includes("WP6 Admin A"), "detail carries the admin identity", stepOf(status, "admin_invite").detail ?? "")
  }

  // ==== §E branding ============================================================
  section("E. Branding — exact Phase 4 branding.* keys + logoUrl path")
  {
    let status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "branding").done === false, "no branding evidence → false")

    await db.institutionSetting.create({
      data: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.BRANDING_THEME, value: JSON.stringify({ primary: "#00754a" }) },
    })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "branding").done === true, "branding.theme (exact Phase 4 key) counts")

    await db.institutionSetting.createMany({
      data: [
        { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.BRANDING_TEXT, value: "{}" },
        { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.BRANDING_FAVICON, value: "data:image/png;base64,x" },
      ],
    })
    status = await computeInstitutionOnboarding(inst.id)
    assert((stepOf(status, "branding").detail ?? "").includes("3 branding configuration(s)"), "detail counts saved configurations", stepOf(status, "branding").detail ?? "")

    await db.institutionSetting.deleteMany({ where: { institutionId: inst.id, key: { startsWith: "branding." } } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "branding").done === false, "branding reset (all keys deleted) → false again")

    await db.institution.update({ where: { id: inst.id }, data: { logoUrl: "https://cdn.p9-wp6.example/wp6-logo.png" } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "branding").done === true, "logoUrl path counts (service definition of configured)")
    assert((stepOf(status, "branding").detail ?? "").includes("Logo URL set"), "detail cites the logoUrl evidence", stepOf(status, "branding").detail ?? "")
  }

  // ==== §F domain ==============================================================
  section("F. Domain — real Phase 4 semantics: only VERIFIED counts")
  const domainName = `wp6-${Date.now()}.example.com`
  {
    const dom = await db.institutionDomain.create({
      data: {
        institutionId: inst.id,
        domain: domainName,
        type: "CUSTOM",
        verificationToken: `wp6-verify-${Date.now()}`,
        active: true, // activated but NOT verified — must not count
      },
    })
    let status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "domain").done === false, "active-but-unverified domain does NOT count")
    assert((stepOf(status, "domain").detail ?? "").includes("unverified"), "detail flags the unverified evidence", stepOf(status, "domain").detail ?? "")

    const verifiedAt = new Date()
    await db.institutionDomain.update({ where: { id: dom.id }, data: { verifiedAt } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "domain").done === true, "verifiedAt != null counts")
    assert(stepOf(status, "domain").at === verifiedAt.toISOString(), "domain at = verifiedAt", stepOf(status, "domain").at ?? "")
    assert((stepOf(status, "domain").detail ?? "").includes(domainName) && (stepOf(status, "domain").detail ?? "").includes("active"), "detail cites the domain + active state", stepOf(status, "domain").detail ?? "")
  }

  // ==== §G modules =============================================================
  section("G. Modules — ≥1 enabled=true; disabled-only never counts")
  {
    await db.institutionModule.createMany({
      data: [
        { institutionId: inst.id, moduleKey: "study_abroad", enabled: false },
        { institutionId: inst.id, moduleKey: "career_match", enabled: false },
        { institutionId: inst.id, moduleKey: "mock_tests", enabled: false },
      ],
    })
    let status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "modules").done === false, "rows with enabled=false only do NOT count")
    assert((stepOf(status, "modules").detail ?? "").includes("0/3"), "detail shows 0/3 honestly", stepOf(status, "modules").detail ?? "")

    const target = await db.institutionModule.findUniqueOrThrow({
      where: { institutionId_moduleKey: { institutionId: inst.id, moduleKey: "career_match" } },
    })
    await db.institutionModule.update({ where: { id: target.id }, data: { enabled: true } })
    const after = await db.institutionModule.findUniqueOrThrow({ where: { id: target.id } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "modules").done === true, "one enabled=true flips the step")
    assert((stepOf(status, "modules").detail ?? "").includes("1/3"), "detail shows 1/3", stepOf(status, "modules").detail ?? "")
    assert(stepOf(status, "modules").at === after.updatedAt.toISOString(), "modules at = enabled row's updatedAt", `${stepOf(status, "modules").at} vs ${after.updatedAt.toISOString()}`)
  }

  // ==== §H users_imported ======================================================
  section("H. users_imported — admin alone never counts; import statuses honesty")
  {
    // Right now the ONLY member is the ACTIVE INSTITUTION_ADMIN → must not count.
    let status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "users_imported").done === false, "ACTIVE INSTITUTION_ADMIN alone does not count")

    const m = await db.tenantMembership.create({
      data: { userId: counsellor.id, institutionId: inst.id, roleKey: "COUNSELLOR", status: "ACTIVE" },
    })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "users_imported").done === true, "ACTIVE non-admin membership counts")
    assert(stepOf(status, "users_imported").at === m.createdAt.toISOString(), "at = earliest non-admin membership createdAt")
    await db.tenantMembership.delete({ where: { id: m.id } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "users_imported").done === false, "removing the member → false again")

    const finishedAt = new Date()
    const makeImport = (s: string) =>
      db.importJob.create({
        data: {
          institutionId: inst.id,
          entityType: "STUDENT",
          fileName: `wp6-${s.toLowerCase()}.csv`,
          format: "CSV",
          status: s,
          totalRows: 10,
          createdCount: s === "COMPLETED" || s === "COMPLETED_WITH_ERRORS" ? 10 : 0,
          finishedAt: s === "COMPLETED" || s === "COMPLETED_WITH_ERRORS" ? finishedAt : null,
        },
      })

    for (const never of ["DRAFT", "VALIDATED", "RUNNING", "FAILED", "CANCELLED"]) {
      const job = await makeImport(never)
      status = await computeInstitutionOnboarding(inst.id)
      assert(stepOf(status, "users_imported").done === false, `ImportJob ${never} does NOT count`)
      await db.importJob.delete({ where: { id: job.id } })
    }

    const completed = await makeImport("COMPLETED")
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "users_imported").done === true, "ImportJob COMPLETED counts")
    assert(stepOf(status, "users_imported").at === finishedAt.toISOString(), "at = finishedAt", `${stepOf(status, "users_imported").at} vs ${finishedAt.toISOString()}`)
    assert((stepOf(status, "users_imported").detail ?? "").includes("import STUDENT"), "detail cites the import evidence", stepOf(status, "users_imported").detail ?? "")

    await db.importJob.update({ where: { id: completed.id }, data: { status: "COMPLETED_WITH_ERRORS", errorRows: 2 } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "users_imported").done === true, "ImportJob COMPLETED_WITH_ERRORS counts")
    await db.importJob.deleteMany({ where: { institutionId: inst.id } })
    status = await computeInstitutionOnboarding(inst.id)
    assert(stepOf(status, "users_imported").done === false, "imports removed → false again (setup for §I)")
  }

  // ==== §I Launch rejection — exact missingKeys ================================
  section("I. Launch rejection — exact canonical missingKeys, no writes")
  {
    // Engineer a KNOWN incomplete state: remove subscription, revert the domain
    // to unverified, imports already deleted (§H). Remaining done: registration,
    // approval, admin_invite, branding, modules.
    await db.institutionSubscription.delete({ where: { institutionId: inst.id } })
    await db.institutionDomain.updateMany({ where: { institutionId: inst.id }, data: { verifiedAt: null } })

    let threw: OnboardingError | null = null
    try {
      await launchInstitution(inst.id, { id: adminA.id })
    } catch (e) {
      if (e instanceof OnboardingError) threw = e
      else throw e
    }
    assert(threw !== null, "launchInstitution throws OnboardingError on incomplete pre-steps")
    assert(threw?.code === "LAUNCH_INCOMPLETE", "error code LAUNCH_INCOMPLETE", threw?.code ?? "")
    assert(threw?.status === 409, "HTTP 409 semantics", String(threw?.status))
    assert(
      eq(threw?.missingKeys, ["subscription", "domain", "users_imported"]),
      "missingKeys EXACT + canonical order",
      JSON.stringify(threw?.missingKeys),
    )

    const row = await db.onboardingProgress.findUnique({ where: { institutionId: inst.id } })
    assert(row?.launchedAt === null || row?.launchedAt === undefined, "rejected launch wrote NO launchedAt", String(row?.launchedAt))
    const auditCount = await db.tenantAuditLog.count({ where: { institutionId: inst.id, action: TENANT_AUDIT_ACTIONS.ONBOARDING_LAUNCHED } })
    assert(auditCount === 0, "rejected launch wrote NO ONBOARDING_LAUNCHED audit", String(auditCount))
  }

  // ==== §J Launch success + audit + idempotent re-launch =======================
  section("J. Launch — validated, persisted, audited once; idempotent re-launch")
  let launchedAt: Date | null = null
  {
    // Restore the removed evidence.
    await db.institutionSubscription.create({
      data: {
        institutionId: inst.id,
        planId: plan.id,
        planCode: plan.code,
        planName: plan.name,
        status: "ACTIVE",
        startedAt: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 86400_000),
      },
    })
    await db.institutionDomain.updateMany({ where: { institutionId: inst.id }, data: { verifiedAt: new Date() } })
    await db.importJob.create({
      data: {
        institutionId: inst.id,
        entityType: "STUDENT",
        fileName: "wp6-launch.csv",
        format: "CSV",
        status: "COMPLETED",
        totalRows: 25,
        createdCount: 25,
        finishedAt: new Date(),
      },
    })

    const pre = await computeInstitutionOnboarding(inst.id)
    const missingNow = pre.steps.filter((s) => ONBOARDING_LAUNCH_PRECONDITIONS.includes(s.key as never) && !s.done).map((s) => s.key)
    assert(missingNow.length === 0, "all 8 pre-steps done after restore", JSON.stringify(missingNow))

    const result = await launchInstitution(inst.id, { id: adminA.id })
    assert(result.completedCount === 9, "completedCount = 9 after launch", String(result.completedCount))
    assert(result.isComplete === true, "computed isComplete true")
    assert(typeof result.launchedAt === "string" && result.launchedAt.length > 0, "returned launchedAt set", result.launchedAt ?? "")
    assert(stepOf(result, "launch").done === true && stepOf(result, "launch").at === result.launchedAt, "launch step done with persisted timestamp")

    const row = await db.onboardingProgress.findUniqueOrThrow({ where: { institutionId: inst.id } })
    assert(row.launchedAt !== null && row.isComplete === true && row.completedCount === 9, "OnboardingProgress persisted: launchedAt + isComplete + 9", JSON.stringify({ l: row.launchedAt, ic: row.isComplete, c: row.completedCount }))
    launchedAt = row.launchedAt
    const snapSteps = JSON.parse(row.steps) as Array<{ key: string; done: boolean }>
    assert(snapSteps.every((s) => s.done === true), "launch wrote all-done snapshot steps")

    const audits = await db.tenantAuditLog.findMany({ where: { institutionId: inst.id, action: TENANT_AUDIT_ACTIONS.ONBOARDING_LAUNCHED } })
    assert(audits.length === 1, "exactly ONE ONBOARDING_LAUNCHED audit", String(audits.length))
    assert(audits[0]?.actorUserId === adminA.id, "audit carries the actor", audits[0]?.actorUserId ?? "")
    assert(audits[0]?.entityType === "OnboardingProgress" && audits[0]?.entityId === inst.id, "audit entity = OnboardingProgress/institutionId")
    const newValue = audits[0] ? (JSON.parse(audits[0].newValue ?? "{}") as { launchedAt?: string; completedCount?: number }) : {}
    assert(newValue.completedCount === 9 && typeof newValue.launchedAt === "string", "audit newValue carries launchedAt + completedCount", audits[0]?.newValue ?? "")

    // Idempotent re-launch: unchanged launchedAt, NO duplicate audit.
    await new Promise((r) => setTimeout(r, 20))
    const again = await launchInstitution(inst.id, { id: adminA.id })
    assert(again.launchedAt === result.launchedAt, "re-launch returned the SAME launchedAt", `${again.launchedAt} vs ${result.launchedAt}`)
    const rowAfter = await db.onboardingProgress.findUniqueOrThrow({ where: { institutionId: inst.id } })
    assert(rowAfter.launchedAt?.toISOString() === launchedAt?.toISOString(), "persisted launchedAt unchanged on re-launch")
    const auditsAfter = await db.tenantAuditLog.count({ where: { institutionId: inst.id, action: TENANT_AUDIT_ACTIONS.ONBOARDING_LAUNCHED } })
    assert(auditsAfter === 1, "re-launch created NO duplicate audit", String(auditsAfter))
  }

  // ==== §K Snapshot NEVER overrides truth (post-launch regression) =============
  section("K. Snapshot never overrides truth — post-launch data regression")
  {
    await db.institutionSubscription.delete({ where: { institutionId: inst.id } }) // regression!
    const status = await getOnboardingStatus(inst.id)
    const row = await db.onboardingProgress.findUniqueOrThrow({ where: { institutionId: inst.id } })

    assert(stepOf(status, "subscription").done === false, "computed truth: subscription step honestly NOT done after regression")
    assert(status.completedCount === 8, "computed completedCount = 8", String(status.completedCount))
    assert(status.isComplete === false, "computed isComplete honestly false (all-9 rule)")
    assert(status.launchedAt === launchedAt?.toISOString(), "computed launchedAt survives (persisted launch fact)", `${status.launchedAt} vs ${launchedAt?.toISOString()}`)
    assert(stepOf(status, "launch").done === true, "launch step still done (launchedAt is a database fact)")

    assert(row.isComplete === true, "persisted isComplete still true (written exclusively by launch, untouched by snapshot)")
    assert(row.launchedAt?.toISOString() === launchedAt?.toISOString(), "persisted launchedAt unchanged")
    assert(row.completedCount === 8, "snapshot cached completedCount refreshed to truth (8)", String(row.completedCount))
    const snapSteps = JSON.parse(row.steps) as Array<{ key: string; done: boolean }>
    const subSnap = snapSteps.find((s) => s.key === "subscription")
    assert(subSnap?.done === false, "snapshot steps projection shows subscription false (cache updated, never overrode)")

    // Restore — truth returns to 9/9 without a re-launch.
    await db.institutionSubscription.create({
      data: {
        institutionId: inst.id,
        planId: plan.id,
        planCode: plan.code,
        planName: plan.name,
        status: "ACTIVE",
        startedAt: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 86400_000),
      },
    })
    const restored = await getOnboardingStatus(inst.id)
    assert(restored.completedCount === 9 && restored.isComplete === true, "after restore truth is 9/9 again (no re-launch needed)", JSON.stringify({ c: restored.completedCount, ic: restored.isComplete }))
  }

  // ==== §L INSTITUTION_NOT_FOUND ===============================================
  section("L. INSTITUTION_NOT_FOUND — unknown ids rejected with 404 semantics")
  {
    let err1: OnboardingError | null = null
    try {
      await computeInstitutionOnboarding("wp6-does-not-exist")
    } catch (e) {
      if (e instanceof OnboardingError) err1 = e
      else throw e
    }
    assert(err1?.code === "INSTITUTION_NOT_FOUND" && err1?.status === 404, "computeInstitutionOnboarding → INSTITUTION_NOT_FOUND 404", JSON.stringify({ c: err1?.code, s: err1?.status }))

    let err2: OnboardingError | null = null
    try {
      await getOnboardingStatus("wp6-does-not-exist")
    } catch (e) {
      if (e instanceof OnboardingError) err2 = e
      else throw e
    }
    assert(err2?.code === "INSTITUTION_NOT_FOUND" && err2?.status === 404, "getOnboardingStatus → INSTITUTION_NOT_FOUND 404")

    let err3: OnboardingError | null = null
    try {
      await launchInstitution("wp6-does-not-exist", null)
    } catch (e) {
      if (e instanceof OnboardingError) err3 = e
      else throw e
    }
    assert(err3?.code === "INSTITUTION_NOT_FOUND" && err3?.status === 404, "launchInstitution → INSTITUTION_NOT_FOUND 404")
  }

  // ==== §M Guard predicates (honest 401/403/404 semantics) =====================
  section("M. Guard predicates — the exact 401/403/404 paths the APIs rely on")
  {
    // 401: no session -> requireUser throws UNAUTHORIZED -> the shared mapper.
    const res401 = tenantErrorResponse(new Error("UNAUTHORIZED"))
    assert(res401.status === 401, "UNAUTHORIZED maps to 401 (institution GET/POST without session)", String(res401.status))

    // 403/404 status map (TenantError — the guard vocabulary of every route).
    assert(tenantErrorResponse(new TenantError("FORBIDDEN")).status === 403, "FORBIDDEN → 403")
    assert(tenantErrorResponse(new TenantError("NOT_A_MEMBER")).status === 403, "NOT_A_MEMBER → 403")
    assert(tenantErrorResponse(new TenantError("MISSING_PERMISSION")).status === 403, "MISSING_PERMISSION → 403")
    assert(tenantErrorResponse(new TenantError("CROSS_TENANT_ACCESS")).status === 403, "CROSS_TENANT_ACCESS → 403")
    assert(tenantErrorResponse(new TenantError("TENANT_NOT_FOUND")).status === 404, "TENANT_NOT_FOUND → 404")
    assert(tenantErrorResponse(new TenantError("INSTITUTION_INACTIVE")).status === 403, "INSTITUTION_INACTIVE → 403")

    // Service error contract (mapped by all three new routes).
    assert(new OnboardingError("INSTITUTION_NOT_FOUND", "x").status === 404, "OnboardingError INSTITUTION_NOT_FOUND → 404")
    assert(new OnboardingError("LAUNCH_INCOMPLETE", "x").status === 409, "OnboardingError LAUNCH_INCOMPLETE → 409")

    // Super-admin 403 predicate: requireSuperAdmin throws FORBIDDEN when
    // isPlatformSuperAdmin is false — assert the real predicate both ways.
    assert(await isPlatformSuperAdmin(plainUser) === false, "isPlatformSuperAdmin(regular user) = false → super-admin API 403")
    assert(await isPlatformSuperAdmin(platformAdmin) === true, "isPlatformSuperAdmin(isSuperAdmin=true) = true")

    // Launch-API permission predicate (requireActiveInstitution({permissions:[...]})).
    assert(await hasTenantPermission(adminA.id, inst.id, "manage_institution_settings") === true, "INSTITUTION_ADMIN holds manage_institution_settings (launch allowed)")
    const studentMembership = await db.tenantMembership.create({
      data: { userId: student.id, institutionId: inst.id, roleKey: "STUDENT", status: "ACTIVE" },
    })
    assert(await hasTenantPermission(student.id, inst.id, "manage_institution_settings") === false, "STUDENT lacks manage_institution_settings → launch 403")
    assert(await hasTenantPermission(adminA.id, "wp6-no-such-institution", "manage_institution_settings") === false, "no membership in institution → permission false (NOT_A_MEMBER/403 path)")

    // Cross-institution isolation — the session-resolved tenant context can
    // never point at another admin's institution.
    const other = await db.institution.create({
      data: { code: OTHER_CODE, name: "WP6 Other Institution", type: "COLLEGE", status: "ACTIVE", email: `admin-b${DOMAIN}` },
    })
    await db.tenantMembership.create({
      data: { userId: adminB.id, institutionId: other.id, roleKey: "INSTITUTION_ADMIN", status: "ACTIVE" },
    })
    const ctxA = await resolveTenantContextFor(adminA)
    const ctxB = await resolveTenantContextFor(adminB)
    assert(ctxA.activeInstitutionId === inst.id && ctxA.activeInstitutionId !== other.id, "admin A's context resolves to THEIR institution", `${ctxA.activeInstitutionId}`)
    assert(ctxB.activeInstitutionId === other.id && ctxB.activeInstitutionId !== inst.id, "admin B's context resolves to THEIR institution")
    assert(await hasTenantPermission(adminA.id, other.id, "manage_institution_settings") === false, "admin A has NO permissions in admin B's institution (cross-institution access attempt fails)")
    assert(await hasTenantPermission(adminB.id, inst.id, "manage_institution_settings") === false, "admin B has NO permissions in admin A's institution")

    // Record-level anti-IDOR predicate (used by every tenant-scoped route).
    let crossThrow: TenantError | null = null
    try {
      assertRecordTenant(other.id, inst.id, "OnboardingTarget")
    } catch (e) {
      if (e instanceof TenantError) crossThrow = e
      else throw e
    }
    assert(crossThrow?.code === "CROSS_TENANT_ACCESS" && crossThrow.status === 403, "assertRecordTenant throws CROSS_TENANT_ACCESS (403) for a foreign record id", crossThrow?.code ?? "")
    assert(isSameTenant(inst.id, other.id) === false && isSameTenant(inst.id, inst.id) === true, "isSameTenant distinguishes tenants")

    await db.tenantMembership.delete({ where: { id: studentMembership.id } })
  }

  // ==== §N Route wiring ========================================================
  section("N. Route wiring — the three new API modules export the expected handlers")
  {
    const saRoute = (await import("../../src/app/api/super-admin/institutions/[id]/onboarding/route")) as Record<string, unknown>
    const instRoute = (await import("../../src/app/api/institution/onboarding/route")) as Record<string, unknown>
    const launchRoute = (await import("../../src/app/api/institution/onboarding/launch/route")) as Record<string, unknown>
    assert(typeof saRoute.GET === "function", "super-admin onboarding route exports GET")
    assert(typeof instRoute.GET === "function", "institution onboarding route exports GET")
    assert(typeof launchRoute.POST === "function", "institution launch route exports POST")
    assert(saRoute.POST === undefined && instRoute.POST === undefined, "read-only routes expose no POST (launch is the only writer)")
  }
}

async function run() {
  try {
    await main()
  } finally {
    await cleanup()
    await db.$disconnect()
  }

  console.log("\n" + "=".repeat(64))
  console.log(`PHASE 9 ONBOARDING SUITE RESULT: ${pass} passed, ${fail} failed`)
  if (failures.length > 0) {
    console.log("Failures:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

run().catch((e) => {
  console.error("Suite crashed:", e)
  process.exit(1)
})
