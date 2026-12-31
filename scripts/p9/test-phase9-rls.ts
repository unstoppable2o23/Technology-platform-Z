/**
 * ============================================================================
 * PHASE 9 — PostgreSQL RLS policy test suite (real database, no mocks)
 * ============================================================================
 * Boots an ISOLATED embedded PostgreSQL cluster (binaries from the existing
 * `embedded-postgres` devDependency), pushes the real Prisma schema, seeds
 * tenant data across EVERY policy-covered family (Phase 5 billing, Phase 6
 * CRM, Phase 8 platform_jobs, Phase 9 imports/onboarding), applies the
 * phase2 + phase3 + phase9 policy SQL IN ORDER and validates every policy
 * behaviour — including the exact transaction patterns the app uses
 * (withTenantTransaction / withPlatformTransaction semantics, replicated per
 * scripts/test-phase3-rls.ts).
 *
 *   npx tsx scripts/p9/test-phase9-rls.ts        (run from the branch root)
 *
 * Coverage (real assertions, printed counts):
 *   A. RLS flags: phase2/3 tables ENABLE+FORCE; the extended family ENABLED
 *      but NOT FORCED (FORCE stays a production operator action — asserted).
 *   B. Per-table matrix over all 23 policy-covered tables: no GUC => 0 rows;
 *      tenant GUC => own rows only; platform GUC => all rows; cross-tenant
 *      UPDATE rejected (invisible row => Prisma P2025); cross-tenant CREATE
 *      rejected (WITH CHECK — cross-target institution chosen so no UNIQUE
 *      constraint can mask the policy rejection); own-row write succeeds.
 *   B2. Tenant-B symmetry spot-checks.
 *   C. Legacy parity: platform_jobs NULL-institution rows visible AND
 *      writable without any GUC; PaymentWebhookEvent policy-free (documented).
 *   D. Super Admin bypass: the ONLY legit cross-tenant read/write path.
 *   E1. Connection-pool isolation: transaction-scoped GUC never leaks to the
 *       next borrower on the same pooled connection.
 *   E2. Jobs (child process): the REAL runner (src/lib/jobs/runner.ts) runs a
 *       tenant-scoped probe handler whose ctx.tx carries the tenant GUC — it
 *       sees its own institution's rows and ZERO rows of the other
 *       institution, while the platform-level probe handler runs unwrapped.
 *       Run as a child process because the suite's Prisma client is generated
 *       for the embedded cluster and must back BOTH the runner's "@/lib/db"
 *       import and this file (a temporary tsconfig + db shim wires that).
 *   E3. Public tenant resolution (child process): resolveTenantForHostname
 *       (src/lib/tenant/host.ts) resolves Institution/InstitutionDomain —
 *       policy-free — WITHOUT any GUC on the RLS-enabled cluster; branding
 *       honestly falls back to defaults because InstitutionSetting rows are
 *       RLS-filtered for GUC-less connections (documented prerequisite).
 *   G. Post-ENABLE re-verification of critical flows + FORCE withheld.
 *
 * Nothing production touches anything: the cluster lives in /tmp and is
 * destroyed on exit. PRODUCTION enablement of RLS (and especially FORCE) is
 * a separate, approval-gated operator step (docs/phase9-rls-status.md).
 * ============================================================================
 */
import { execSync } from "child_process"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "fs"
import { join } from "path"
import EmbeddedPostgres from "embedded-postgres"

/** Minimal pg Client shape (the `pg` package ships no type declarations). */
type PgClient = {
  connect: () => Promise<void>
  end: () => Promise<void>
  query: <R = any>(sql: string, values?: unknown[]) => Promise<{ rows: R[]; rowCount: number | null }>
}

const WORK = "/tmp/phase9-rls"
const PORT = 5433
const DB = "rls_test_phase9"
const DATABASE_URL = `postgres://postgres:postgres@localhost:${PORT}/${DB}`
const APP_URL = `postgres://app:app@localhost:${PORT}/${DB}`

const FORCED_PHASE23_TABLES = [
  "StudentProfile",
  "CounsellorProfile",
  "TenantMembership",
  "InstitutionSetting",
  "InstitutionModule",
  "TenantAuditLog",
]

/** Extended family: physical table name + Prisma delegate + family + update field. */
type TableSpec = {
  table: string
  label: string
  family: "billing" | "crm" | "phase9" | "jobs"
  updateField: string
  updateValue: string | number
  /** Rows visible to a tenant with the matching GUC (platform_jobs also sees NULL rows). */
  expectedOwn?: number
  /** Rows visible to the platform role (platform_jobs has a NULL row too). */
  expectedAll?: number
  /**
   * Institution used as the cross-tenant CREATE target. Defaults to B; tables
   * with a per-institution UNIQUE constraint (InstitutionSubscription,
   * BillingProfile, OnboardingProgress, WorkflowDefinition, ParentStudentLink)
   * target C (which has no rows) so a UNIQUE violation can never mask the
   * WITH CHECK policy rejection being tested.
   */
  crossTarget?: "B" | "C"
  /**
   * Rows visible to a GUC-less connection. Every family is fully hidden
   * EXCEPT platform_jobs, whose NULL-institution rows are legacy-parity
   * visible (phase3 parity rule).
   */
  expectedPlain?: number
}

const EXTENDED_TABLES: TableSpec[] = [
  { table: "InstitutionSubscription", label: "institutionSubscription", family: "billing", updateField: "status", updateValue: "PAST_DUE", crossTarget: "C" },
  { table: "SubscriptionHistory", label: "subscriptionHistory", family: "billing", updateField: "changeType", updateValue: "NOTE" },
  { table: "Payment", label: "payment", family: "billing", updateField: "status", updateValue: "PENDING" },
  { table: "Invoice", label: "invoice", family: "billing", updateField: "notes", updateValue: "rls-probe" },
  { table: "BillingProfile", label: "billingProfile", family: "billing", updateField: "billingName", updateValue: "RLS Probe Co", crossTarget: "C" },
  { table: "SubscriptionNotification", label: "subscriptionNotification", family: "billing", updateField: "subject", updateValue: "rls-probe" },
  { table: "CRMLead", label: "cRMLead", family: "crm", updateField: "stage", updateValue: "CONTACTED" },
  { table: "LeadActivity", label: "leadActivity", family: "crm", updateField: "type", updateValue: "NOTE" },
  { table: "AdmissionApplication", label: "admissionApplication", family: "crm", updateField: "status", updateValue: "UNDER_REVIEW" },
  { table: "AdmissionApplicationEvent", label: "admissionApplicationEvent", family: "crm", updateField: "eventType", updateValue: "NOTE" },
  { table: "AdmissionDocument", label: "admissionDocument", family: "crm", updateField: "title", updateValue: "rls-probe doc" },
  { table: "DocumentAccessLog", label: "documentAccessLog", family: "crm", updateField: "action", updateValue: "VIEW_METADATA" },
  { table: "CounsellingAppointment", label: "counsellingAppointment", family: "crm", updateField: "title", updateValue: "rls-probe appt" },
  { table: "CounsellingSession", label: "counsellingSession", family: "crm", updateField: "summary", updateValue: "rls-probe session" },
  { table: "InstitutionTask", label: "institutionTask", family: "crm", updateField: "title", updateValue: "rls-probe task" },
  { table: "TaskComment", label: "taskComment", family: "crm", updateField: "content", updateValue: "rls-probe comment" },
  { table: "CommunicationRecord", label: "communicationRecord", family: "crm", updateField: "subject", updateValue: "rls-probe comms" },
  { table: "ParentStudentLink", label: "parentStudentLink", family: "crm", updateField: "status", updateValue: "PENDING_CONSENT", crossTarget: "C" },
  { table: "WorkflowDefinition", label: "workflowDefinition", family: "crm", updateField: "name", updateValue: "rls-probe flow", crossTarget: "C" },
  { table: "WorkflowExecution", label: "workflowExecution", family: "crm", updateField: "status", updateValue: "SKIPPED" },
  { table: "ImportJob", label: "importJob", family: "phase9", updateField: "status", updateValue: "VALIDATED" },
  { table: "OnboardingProgress", label: "onboardingProgress", family: "phase9", updateField: "completedCount", updateValue: 3, crossTarget: "C" },
  { table: "platform_jobs", label: "platformJob", family: "jobs", updateField: "lastError", updateValue: "rls-probe", expectedOwn: 2, expectedAll: 3 },
]

let passed = 0
let failed = 0
const failures: string[] = []
function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}
function section(t: string) {
  console.log(`\n━━ ${t} ━━`)
}

/** Loose per-model access used by the table-driven matrix (typed at the boundary). */
type ModelLike = {
  count: (args?: unknown) => Promise<number>
  findFirst: (args?: unknown) => Promise<{ id: string } | null>
  update: (args: unknown) => Promise<unknown>
  create: (args: unknown) => Promise<{ id: string }>
}
type DbLike = Record<string, ModelLike>

function model(db: DbLike, label: string): ModelLike {
  const m = db[label]
  if (!m) throw new Error(`Prisma delegate "${label}" not found — check the generated client`)
  return m
}

async function runProbe(kind: "jobs" | "resolve", env: Record<string, string>): Promise<{ ok: boolean; json: Record<string, unknown> | null; raw: string }> {
  const cmd = `npx tsx --tsconfig ${join("tsconfig.phase9-rls.json")} ${join("scripts", "p9", "test-phase9-rls.ts")}`
  let stdout = ""
  let stderr = ""
  let ok = true
  try {
    stdout = execSync(cmd, {
      cwd: process.cwd(),
      // P9_RLS_PROBE selects the child mode — without it the child would
      // re-run main() and boot a second embedded cluster on the same port.
      env: { ...process.env, P9_RLS_PROBE: kind, ...env },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 120_000,
    }).toString()
  } catch (e) {
    ok = false
    const err = e as { stdout?: Buffer; stderr?: Buffer; message?: string }
    stdout = err.stdout?.toString() ?? ""
    stderr = err.stderr?.toString() ?? err.message ?? ""
  }
  const line = stdout.split("\n").find((l) => l.startsWith("##PROBE_JSON##"))
  const json = line ? (JSON.parse(line.slice("##PROBE_JSON##".length)) as Record<string, unknown>) : null
  return { ok, json, raw: stdout + "\n---stderr---\n" + stderr }
}

// ============================================================================
// CHILD PROBE MODES (executed via `npx tsx --tsconfig tsconfig.phase9-rls.json`
// with a temporary "@/lib/db" shim mapping to the embedded-cluster client).
// The parent (main()) writes the tsconfig + shim, spawns this file with
// P9_RLS_PROBE set, parses ##PROBE_JSON## and asserts on the results.
// ============================================================================

async function jobsProbe() {
  const instA = process.env.P9_PROBE_INST_A as string
  const instB = process.env.P9_PROBE_INST_B as string
  // Both resolve through the temporary tsconfig → the embedded-cluster client
  // (non-owner `app` role — RLS genuinely applies).
  const { db } = await import("@/lib/db")
  const { registerJobHandler, runDueJobs } = await import("../../src/lib/jobs/runner")

  const asPlatform = async <T>(fn: (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<T>): Promise<T> =>
    db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SELECT set_config('app.platform_role', 'super_admin', true)`)
      return fn(tx)
    })

  registerJobHandler("p9_rls_probe", async ({ institutionId, tx }) => {
    if (!tx) return { hadTx: false, error: "runner did not provide ctx.tx for a tenant-scoped job" }
    if (institutionId !== instA) return { hadTx: true, error: `unexpected institutionId ${institutionId}` }
    const gucRows = (await tx.$queryRawUnsafe(`SELECT current_setting('app.current_institution_id', true) AS v`)) as Array<{ v: string | null }>
    const guc = gucRows[0]?.v ?? ""
    const ownLeads = await tx.cRMLead.count()
    const otherLeads = await tx.cRMLead.count({ where: { institutionId: instB } })
    const otherSubs = await tx.institutionSubscription.count({ where: { institutionId: instB } })
    const ownImportJobs = await tx.importJob.count()
    return { hadTx: true, guc, ownLeads, otherLeads, otherSubs, ownImportJobs }
  })

  registerJobHandler("p9_rls_platform_probe", async ({ institutionId, tx }) => {
    return {
      hadTx: tx !== undefined,
      institutionId,
      // PaymentWebhookEvent is policy-free (documented) — readable without any GUC.
      webhookEvents: await db.paymentWebhookEvent.count(),
    }
  })

  // Park the seed jobs outside the due window so the tick only processes the
  // two probe jobs (platform-scoped write: tenant rows need the GUC).
  await asPlatform(async (tx) => {
    await tx.platformJob.updateMany({
      where: { name: { startsWith: "p9_rls_seed" } },
      data: { runAt: new Date(Date.now() + 3600_000) },
    })
  })

  // Tenant-scoped enqueue MUST happen inside a tenant transaction on an
  // enforced cluster (WITH CHECK) — mirrors what FORCE-ready route code does.
  await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SELECT set_config('app.current_institution_id', '${instA}', true)`)
    await tx.platformJob.create({
      data: { name: "p9_rls_probe", institutionId: instA, payload: JSON.stringify({ institutionId: instA }), status: "PENDING" },
    })
  })
  // Platform-level job (NULL institution) — legacy parity passes without GUC.
  await db.platformJob.create({ data: { name: "p9_rls_platform_probe", payload: "{}", status: "PENDING" } })

  const summary = await runDueJobs({ limit: 10 })
  // Job rows of tenant A are invisible to a GUC-less connection — read them
  // back through the platform role (the runner's own bookkeeping scope).
  const tenantJob = await asPlatform((tx) => tx.platformJob.findFirst({ where: { name: "p9_rls_probe" } }))
  const platformJob = await asPlatform((tx) => tx.platformJob.findFirst({ where: { name: "p9_rls_platform_probe" } }))
  const out = {
    summary: { claimed: summary.claimed, succeeded: summary.succeeded, failed: summary.failed, details: summary.details },
    tenantJob: { status: tenantJob?.status, result: tenantJob?.result ? JSON.parse(tenantJob.result) : null, lastError: tenantJob?.lastError },
    platformJob: { status: platformJob?.status, result: platformJob?.result ? JSON.parse(platformJob.result) : null, lastError: platformJob?.lastError },
  }
  console.log("##PROBE_JSON##" + JSON.stringify(out))
  await db.$disconnect()
  process.exit(0)
}

async function resolveProbe() {
  process.env.TENANT_ROOT_DOMAIN = "testroot.local"
  const { db } = await import("@/lib/db")
  const { resolveTenantForHostname } = await import("../../src/lib/tenant/host")

  const a = await resolveTenantForHostname("portal-a.testroot.local")
  const unknownHost = await resolveTenantForHostname("nope.testroot.local")
  const suspendedHost = await resolveTenantForHostname("portal-c.testroot.local")
  // Raw policy-free queries without any GUC — the resolution data path.
  const domains = await db.institutionDomain.count()
  const institutions = await db.institution.count()
  const aBrand = a.status === "tenant" ? { institutionId: a.brand.institutionId, displayName: a.brand.displayName } : null
  const out = {
    a: { status: a.status, brand: aBrand },
    unknownHost: { status: unknownHost.status },
    suspendedHost: { status: suspendedHost.status },
    counts: { domains, institutions },
  }
  console.log("##PROBE_JSON##" + JSON.stringify(out))
  await db.$disconnect()
  process.exit(0)
}

// ============================================================================

async function main() {
  // ---- 0. Clean temp artifacts from any crashed earlier run ----------------
  rmSync(WORK, { recursive: true, force: true })
  mkdirSync(WORK, { recursive: true })
  for (const tmp of ["tsconfig.phase9-rls.json", "prisma/schema.phase9-rls.prisma", "scripts/p9/.tmp-phase9-rls-db-shim.ts"]) {
    rmSync(tmp, { force: true })
  }

  // ---- 1. Embedded cluster --------------------------------------------------
  console.log("Booting embedded PostgreSQL…")
  const pg = new EmbeddedPostgres({
    databaseDir: join(WORK, "data"),
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: false,
  })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase(DB)
  // The `pg` package ships no type declarations, so getPgClient() is untyped
  // and per-call query generics would be silently ignored — annotate with a
  // minimal local client shape to restore inference.
  const client: PgClient = pg.getPgClient(DB)
  await client.connect()

  try {
    // ---- 2. Push the real Prisma schema against the cluster ---------------
    const schema = readFileSync("prisma/schema.prisma", "utf8")
      .replace('provider = "sqlite"', 'provider = "postgresql"')
      .replace(
        "generator client {\n  provider = \"prisma-client-js\"\n}",
        `generator client {\n  provider = "prisma-client-js"\n  output   = "${join(WORK, "client")}"\n}`,
      )
    const schemaPath = "prisma/schema.phase9-rls.prisma" // project root — Prisma needs it
    writeFileSync(schemaPath, schema)
    console.log("Pushing Prisma schema to embedded PostgreSQL…")
    execSync(`npx prisma db push --skip-generate --schema ${schemaPath} --accept-data-loss`, {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL },
    })
    execSync(`npx prisma generate --schema ${schemaPath}`, {
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, DATABASE_URL },
    })

    // The generated client is plain JS — require it from the temp output dir.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaClient } = require(join(WORK, "client")) as typeof import("@prisma/client")
    // SUPERUSER client — seeding only (superusers bypass RLS by definition).
    const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } })
    // APPLICATION role client — mirrors the production setup where Prisma
    // connects as a NON-superuser role. RLS genuinely applies to this
    // connection, which is what we are testing.
    const app = new PrismaClient({ datasources: { db: { url: APP_URL } } })
    const appDb = app as unknown as DbLike

    // ---- 3. Seed tenant data (BEFORE RLS is applied) ----------------------
    console.log("Seeding…")
    const instA = await prisma.institution.create({ data: { code: "RLS9-A", name: "RLS School A", type: "SCHOOL", status: "ACTIVE" } })
    const instB = await prisma.institution.create({ data: { code: "RLS9-B", name: "RLS School B", type: "SCHOOL", status: "ACTIVE" } })
    const instC = await prisma.institution.create({ data: { code: "RLS9-C", name: "RLS School C (suspended)", type: "SCHOOL", status: "SUSPENDED" } })

    const adminA = await prisma.user.create({ data: { email: "admin-a@rls9.local", name: "Admin A", password: "x", role: "STUDENT" } })
    const counsA = await prisma.user.create({ data: { email: "couns-a@rls9.local", name: "Counsellor A", password: "x", role: "COUNSELLOR" } })
    const studA = await prisma.user.create({ data: { email: "stud-a@rls9.local", name: "Student A", password: "x", role: "STUDENT" } })
    const parA = await prisma.user.create({ data: { email: "par-a@rls9.local", name: "Parent A", password: "x", role: "STUDENT" } })
    const adminB = await prisma.user.create({ data: { email: "admin-b@rls9.local", name: "Admin B", password: "x", role: "STUDENT" } })
    const counsB = await prisma.user.create({ data: { email: "couns-b@rls9.local", name: "Counsellor B", password: "x", role: "COUNSELLOR" } })
    const studB = await prisma.user.create({ data: { email: "stud-b@rls9.local", name: "Student B", password: "x", role: "STUDENT" } })
    const parB = await prisma.user.create({ data: { email: "par-b@rls9.local", name: "Parent B", password: "x", role: "STUDENT" } })
    // Institution C dependency users (see the deps.C note below) — no profiles,
    // no memberships: C owns no business rows.
    const studC = await prisma.user.create({ data: { email: "stud-c@rls9.local", name: "Student C", password: "x", role: "STUDENT" } })
    const parC = await prisma.user.create({ data: { email: "par-c@rls9.local", name: "Parent C", password: "x", role: "STUDENT" } })

    // Phase 2 family (phase3 policies — kept green by this suite as regression).
    await prisma.studentProfile.create({ data: { userId: studA.id, institutionId: instA.id } })
    await prisma.studentProfile.create({ data: { userId: studB.id, institutionId: instB.id } })
    await prisma.tenantMembership.create({ data: { userId: studA.id, institutionId: instA.id, roleKey: "STUDENT", status: "ACTIVE" } })
    await prisma.tenantMembership.create({ data: { userId: studB.id, institutionId: instB.id, roleKey: "STUDENT", status: "ACTIVE" } })

    // Public tenant resolution fixtures (policy-free tables; §E3).
    await prisma.institutionDomain.create({
      data: { institutionId: instA.id, domain: "portal-a.testroot.local", type: "SUBDOMAIN", verificationToken: "tok-a", verifiedAt: new Date(), active: true, isPrimary: true },
    })
    await prisma.institutionDomain.create({
      data: { institutionId: instC.id, domain: "portal-c.testroot.local", type: "SUBDOMAIN", verificationToken: "tok-c", verifiedAt: new Date(), active: true },
    })
    // An InstitutionSetting row for A — without a GUC the phase3 policy makes
    // it invisible, which is exactly what the §E3 branding fallback proves.
    await prisma.institutionSetting.create({ data: { institutionId: instA.id, key: "branding.text", value: JSON.stringify({ displayName: "Branded A Display", tagline: "Branded tagline" }) } })

    // Platform catalogue (policy-free).
    const plan = await prisma.subscriptionPlan.create({ data: { code: "RLS-PRO", name: "RLS Pro Plan", monthlyPriceMinor: 99900, status: "ACTIVE" } })

    // ---- Per-family rows for institutions A and B --------------------------
    const deps: Record<"A" | "B" | "C", Record<string, string>> = { A: {}, B: {}, C: {} }
    const seedIds: Record<string, { A: string; B: string }> = {}
    for (const spec of EXTENDED_TABLES) seedIds[spec.table] = { A: "", B: "" }
    // Institution C has NO business rows (it is only a cross-create target),
    // but the cross-create payloads for the per-institution-UNIQUE tables must
    // reference VALID dependencies — otherwise a Prisma validation error would
    // mask the WITH CHECK policy rejection the probe is testing.
    deps.C.planId = plan.id
    deps.C.parentId = parC.id
    deps.C.studentId = studC.id
    const periodEnd = new Date(Date.now() + 30 * 24 * 3600 * 1000)
    for (const [key, instId, adminId, counsId, studId, parId] of [
      ["A", instA.id, adminA.id, counsA.id, studA.id, parA.id],
      ["B", instB.id, adminB.id, counsB.id, studB.id, parB.id],
    ] as Array<["A" | "B", string, string, string, string, string]>) {
      deps[key].adminId = adminId
      deps[key].counsellorId = counsId
      deps[key].studentId = studId
      deps[key].parentId = parId
      deps[key].planId = plan.id

      const sub = await prisma.institutionSubscription.create({
        data: { institutionId: instId, planId: plan.id, planCode: plan.code, planName: plan.name, currentPeriodEnd: periodEnd, status: "ACTIVE" },
      })
      seedIds.InstitutionSubscription[key] = sub.id
      const hist = await prisma.subscriptionHistory.create({ data: { subscriptionId: sub.id, institutionId: instId, changeType: "ASSIGNED" } })
      seedIds.SubscriptionHistory[key] = hist.id
      deps[key].subscriptionId = sub.id
      const pay = await prisma.payment.create({ data: { institutionId: instId, provider: "RAZORPAY", amountMinor: 99900, providerOrderId: `order_${key}`, providerPaymentId: `pay_${key}`, status: "CREATED" } })
      seedIds.Payment[key] = pay.id
      const inv = await prisma.invoice.create({
        data: { number: `INV-RLS9-${key}-000001`, institutionId: instId, planCode: plan.code, planName: plan.name, billingInterval: "MONTHLY", periodStart: new Date(), periodEnd: periodEnd, baseAmountMinor: 99900, totalMinor: 99900, institutionName: key === "A" ? "RLS School A" : "RLS School B" },
      })
      seedIds.Invoice[key] = inv.id
      const bp = await prisma.billingProfile.create({ data: { institutionId: instId, billingName: `Billing ${key}` } })
      seedIds.BillingProfile[key] = bp.id
      const notif = await prisma.subscriptionNotification.create({ data: { institutionId: instId, type: "SUBSCRIPTION_ACTIVATED", subject: "activated", text: "t", html: "h" } })
      seedIds.SubscriptionNotification[key] = notif.id

      const lead = await prisma.cRMLead.create({ data: { institutionId: instId, fullName: `Lead ${key}` } })
      seedIds.CRMLead[key] = lead.id
      deps[key].leadId = lead.id
      const act = await prisma.leadActivity.create({ data: { institutionId: instId, leadId: lead.id, type: "CALL" } })
      seedIds.LeadActivity[key] = act.id
      const application = await prisma.admissionApplication.create({ data: { institutionId: instId, applicationNumber: `APP-RLS9-${key}-000001`, applicantName: `Applicant ${key}` } })
      seedIds.AdmissionApplication[key] = application.id
      deps[key].applicationId = application.id
      const evt = await prisma.admissionApplicationEvent.create({ data: { institutionId: instId, applicationId: application.id, eventType: "CREATED" } })
      seedIds.AdmissionApplicationEvent[key] = evt.id
      const doc = await prisma.admissionDocument.create({ data: { institutionId: instId, category: "IDENTITY", title: `Doc ${key}`, fileName: "doc.pdf", mimeType: "application/pdf", sizeKb: 12, storageKey: `private/rls9/${key}/doc.pdf` } })
      seedIds.AdmissionDocument[key] = doc.id
      deps[key].documentId = doc.id
      const accessLog = await prisma.documentAccessLog.create({ data: { institutionId: instId, documentId: doc.id, accessedByUserId: adminId, action: "VIEW_METADATA" } })
      seedIds.DocumentAccessLog[key] = accessLog.id
      const appt = await prisma.counsellingAppointment.create({
        data: { institutionId: instId, counsellorUserId: counsId, requestedByUserId: adminId, studentUserId: studId, title: `Appt ${key}`, scheduledStart: new Date(Date.now() + 3600_000), scheduledEnd: new Date(Date.now() + 7200_000) },
      })
      seedIds.CounsellingAppointment[key] = appt.id
      deps[key].appointmentId = appt.id
      const session = await prisma.counsellingSession.create({ data: { institutionId: instId, counsellorUserId: counsId, studentUserId: studId, summary: `Session ${key}` } })
      seedIds.CounsellingSession[key] = session.id
      const task = await prisma.institutionTask.create({ data: { institutionId: instId, title: `Task ${key}`, createdByUserId: adminId } })
      seedIds.InstitutionTask[key] = task.id
      deps[key].taskId = task.id
      const comment = await prisma.taskComment.create({ data: { institutionId: instId, taskId: task.id, authorUserId: adminId, content: `Comment ${key}` } })
      seedIds.TaskComment[key] = comment.id
      const comms = await prisma.communicationRecord.create({ data: { institutionId: instId, channel: "EMAIL", audienceType: "STUDENT", subject: `Comms ${key}`, body: "b" } })
      seedIds.CommunicationRecord[key] = comms.id
      const link = await prisma.parentStudentLink.create({ data: { institutionId: instId, parentUserId: parId, studentUserId: studId } })
      seedIds.ParentStudentLink[key] = link.id
      const wf = await prisma.workflowDefinition.create({ data: { institutionId: instId, trigger: "LEAD_CREATED", name: `Flow ${key}` } })
      seedIds.WorkflowDefinition[key] = wf.id
      deps[key].workflowId = wf.id
      const exec = await prisma.workflowExecution.create({ data: { institutionId: instId, workflowId: wf.id, trigger: "LEAD_CREATED" } })
      seedIds.WorkflowExecution[key] = exec.id

      const importJob = await prisma.importJob.create({ data: { institutionId: instId, entityType: "STUDENT", fileName: `students-${key}.csv`, format: "CSV" } })
      seedIds.ImportJob[key] = importJob.id
      const onb = await prisma.onboardingProgress.create({ data: { institutionId: instId, steps: "[]", completedCount: 2 } })
      seedIds.OnboardingProgress[key] = onb.id
    }

    // platform_jobs: one tenant row per institution + one platform-level NULL row.
    const jobA = await prisma.platformJob.create({ data: { name: "p9_rls_seed_A", institutionId: instA.id, payload: "{}" } })
    const jobB = await prisma.platformJob.create({ data: { name: "p9_rls_seed_B", institutionId: instB.id, payload: "{}" } })
    const jobNull = await prisma.platformJob.create({ data: { name: "p9_rls_seed_null", payload: "{}" } })
    seedIds.platform_jobs = { A: jobA.id, B: jobB.id }
    // PaymentWebhookEvent: platform-level by design — NO policy (documented).
    await prisma.paymentWebhookEvent.create({ data: { provider: "RAZORPAY", eventId: "evt_rls9_1", payload: "{}" } })
    await prisma.paymentWebhookEvent.create({ data: { provider: "RAZORPAY", eventId: "evt_rls9_2", payload: "{}" } })

    // ---- 4. Apply the policy SQL family in order --------------------------
    // Create the non-superuser application role first and grant table access
    // (Prisma db push created everything owned by the postgres superuser).
    await client.query(`CREATE ROLE app LOGIN PASSWORD 'app'`)
    await client.query(`GRANT CONNECT ON DATABASE "${DB}" TO app`)
    await client.query(`GRANT USAGE ON SCHEMA public TO app`)
    await client.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app`)
    await client.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app`)
    await client.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app`)

    for (const file of ["db/sql/phase2-postgres-rls.sql", "db/sql/phase3-postgres-rls.sql", "db/sql/phase9-postgres-rls.sql"]) {
      console.log(`Applying ${file} …`)
      await client.query(readFileSync(file, "utf8"))
    }

    // ---- 5. Section A: RLS flags ------------------------------------------
    const flags = await client.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
       WHERE relname = ANY($1)`,
      [[...FORCED_PHASE23_TABLES, ...EXTENDED_TABLES.map((t) => t.table), "PaymentWebhookEvent"]],
    )
    const flagByName = new Map(flags.rows.map((r) => [r.relname, r] as const))
    section("A. RLS flags: phase2/3 ENABLE+FORCE; extended family ENABLE-only; webhook log policy-free")
    assert(
      FORCED_PHASE23_TABLES.every((t) => flagByName.get(t)?.relrowsecurity && flagByName.get(t)?.relforcerowsecurity),
      "all 6 phase2/3 tables have ENABLE + FORCE ROW LEVEL SECURITY",
    )
    assert(
      EXTENDED_TABLES.every((t) => flagByName.get(t.table)?.relrowsecurity && !flagByName.get(t.table)?.relforcerowsecurity),
      "all 23 extended tables have ENABLE ROW LEVEL SECURITY and FORCE deliberately WITHHELD",
    )
    assert(
      !flagByName.get("PaymentWebhookEvent")?.relrowsecurity,
      "PaymentWebhookEvent stays policy-free (platform-level webhook dedup log — documented)",
    )
    const fns = await client.query<{ proname: string }>(
      `SELECT proname FROM pg_proc WHERE proname IN ('app_is_superadmin','app_tenant_matches','app_user_matches','app_tenant_or_superadmin')`,
    )
    assert(fns.rows.length === 4, "policy helper functions present (phase2 + phase3 definitions)")
    const policyCount = await client.query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM pg_policies WHERE policyname = 'tenant_isolation' AND tablename = ANY($1)`,
      [EXTENDED_TABLES.map((t) => t.table)],
    )
    assert(policyCount.rows[0]?.c === "23", "23 tenant_isolation policies exist on the extended family", `saw ${policyCount.rows[0]?.c}`)

    // ---- 6. Transaction helpers (replicating src/lib/tenant/client.ts) ----
    type AppTx = Parameters<Parameters<typeof app.$transaction>[0]>[0]
    async function asTenant<T>(institutionId: string, fn: (tx: AppTx) => Promise<T>): Promise<T> {
      return app.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.current_institution_id', '${institutionId.replace(/'/g, "''")}', true)`)
        return fn(tx)
      })
    }
    async function asPlatform<T>(fn: (tx: AppTx) => Promise<T>): Promise<T> {
      return app.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.platform_role', 'super_admin', true)`)
        return fn(tx)
      })
    }
    async function asPlain<T>(fn: (tx: AppTx) => Promise<T>): Promise<T> {
      return app.$transaction(async (tx) => fn(tx))
    }
    const txFn = (tx: AppTx) => tx as unknown as DbLike

    // ---- 7. Per-table policy matrix ----------------------------------------
    section("B. Per-table policy matrix (23 tables)")
    for (const spec of EXTENDED_TABLES) {
      const m = model(appDb, spec.label)
      const expectedOwn = spec.expectedOwn ?? 1
      const expectedAll = spec.expectedAll ?? 2
      const rowA = seedIds[spec.table].A
      const rowB = seedIds[spec.table].B
      const famTag = `[${spec.family}] ${spec.table}`

      // platform_jobs NULL-institution rows are legacy-parity VISIBLE to a
      // GUC-less connection (phase3 parity rule) — every other family is
      // fully hidden without any GUC.
      const expectedPlain = spec.expectedPlain ?? (spec.family === "jobs" ? 1 : 0)
      const plain = await m.count()
      assert(plain === expectedPlain, `${famTag}: exactly ${expectedPlain} row(s) visible without any GUC`, `saw ${plain}`)

      const own = await asTenant(instA.id, (tx) => model(txFn(tx), spec.label).count())
      assert(own === expectedOwn, `${famTag}: tenant A sees exactly its own scope (=${expectedOwn})`, `saw ${own}`)
      const ownRow = await asTenant(instA.id, (tx) => model(txFn(tx), spec.label).findFirst())
      assert(!!ownRow && (ownRow.id === rowA || spec.family === "jobs"), `${famTag}: tenant A's first visible row belongs to its scope`)

      const all = await asPlatform((tx) => model(txFn(tx), spec.label).count())
      assert(all === expectedAll, `${famTag}: super admin sees ALL ${expectedAll} rows`, `saw ${all}`)

      let crossUpdateBlocked = false
      try {
        await asTenant(instA.id, (tx) => model(txFn(tx), spec.label).update({ where: { id: rowB }, data: { [spec.updateField]: spec.updateValue } }))
      } catch {
        crossUpdateBlocked = true
      }
      assert(crossUpdateBlocked, `${famTag}: cross-tenant UPDATE rejected (row invisible => P2025)`)

      let crossCreateBlocked = false
      try {
        const target = spec.crossTarget === "C" ? instC.id : instB.id
        await asTenant(instA.id, (tx) =>
          model(txFn(tx), spec.label).create({ data: crossCreateData(spec, target, deps[spec.crossTarget === "C" ? "C" : "B"], "xcreate") }),
        )
      } catch {
        crossCreateBlocked = true
      }
      assert(crossCreateBlocked, `${famTag}: cross-tenant CREATE rejected (WITH CHECK)`)

      let ownUpdateOk = false
      try {
        await asTenant(instA.id, (tx) =>
          model(txFn(tx), spec.label).update({ where: { id: rowA }, data: { [spec.updateField]: spec.updateValue } }),
        )
        ownUpdateOk = true
      } catch {
        ownUpdateOk = false
      }
      assert(ownUpdateOk, `${famTag}: own-row UPDATE succeeds`)
    }

    // Tenant-B view (symmetry spot-checks, one per family).
    section("B2. Tenant-B symmetry spot-checks")
    for (const label of ["institutionSubscription", "cRMLead", "importJob", "platformJob"]) {
      const spec = EXTENDED_TABLES.find((t) => t.label === label)!
      const seen = await asTenant(instB.id, (tx) => model(txFn(tx), spec.label).count())
      const expected = label === "platformJob" ? 2 : 1 // B row + platform-level NULL row
      assert(seen === expected, `[${spec.family}] ${spec.table}: tenant B sees exactly its own scope (=${expected})`, `saw ${seen}`)
    }

    // ---- 8. Legacy parity + policy-free tables -----------------------------
    section("C. Legacy parity (platform_jobs NULL rows) + policy-free tables")
    {
      const plainJobs = await app.platformJob.count()
      assert(plainJobs === 1, "platform-level (NULL institution) job visible without any GUC", `saw ${plainJobs}`)
      let legacyWriteOk = true
      try {
        await app.platformJob.update({ where: { id: jobNull.id }, data: { lastError: "legacy tooling write" } })
      } catch {
        legacyWriteOk = false
      }
      assert(legacyWriteOk, "legacy GUC-less write to a NULL-institution job row still works (phase3 parity)")
      const webhookEvents = await app.paymentWebhookEvent.count()
      assert(webhookEvents === 2, "PaymentWebhookEvent rows readable without any GUC (no policy by design)")
    }

    // ---- 9. Super Admin bypass ----------------------------------------------
    section("D. Platform Super Admin bypass (the ONLY legit cross-tenant path)")
    {
      const crossPayment = await asPlatform((tx) =>
        tx.payment.create({ data: { institutionId: instB.id, provider: "MANUAL", amountMinor: 12345, status: "CREATED" } }),
      )
      assert(!!crossPayment.id, "super admin CAN write another institution's billing row (explicit audited path)")
      const plainAfter = await asPlain((tx) => txFn(tx).payment.count())
      assert(plainAfter === 0, "plain transactions still see ZERO payment rows (no bypass without the GUC)")
      const superCount = await asPlatform((tx) => txFn(tx).payment.count())
      assert(superCount === 3, "super admin sees all 3 payment rows across tenants", `saw ${superCount}`)
      const crossCRM = await asPlatform((tx) =>
        txFn(tx).cRMLead.create({ data: { institutionId: instB.id, fullName: "Super Admin Lead" } }),
      )
      assert(!!crossCRM.id, "super admin CAN write another institution's CRM row")
    }

    // ---- 10. Pooling safety --------------------------------------------------
    section("E1. Pool isolation — transaction-scoped GUC never leaks")
    {
      await asTenant(instA.id, async (tx) => {
        const inside = (await tx.$queryRawUnsafe(`SELECT current_setting('app.current_institution_id', true) AS v`)) as Array<{ v: string }>
        assert(inside[0]?.v === instA.id, "inside the tenant transaction the GUC is set")
        return inside
      })
      const after = (await app.$queryRawUnsafe(`SELECT current_setting('app.current_institution_id', true) AS v`)) as Array<{ v: string }>
      assert(!after[0]?.v || after[0].v === "", "transaction-scoped GUC does NOT leak to the next pooled query", `GUC=${JSON.stringify(after[0]?.v)}`)
      const leaked = await app.cRMLead.count()
      assert(leaked === 0, "plain queries after a tenant transaction still see zero tenant rows")

      // Two SEQUENTIAL $transactions borrowing the same pooled client: tx B
      // must observe ONLY its own GUC (set_config(..., true) is_local
      // semantics) — tx A's institution scope must not bleed into tx B.
      const bGuc = await asTenant(instB.id, async (tx) => {
        const rows = (await tx.$queryRawUnsafe(`SELECT current_setting('app.current_institution_id', true) AS v`)) as Array<{ v: string }>
        return rows[0]?.v ?? ""
      })
      assert(bGuc === instB.id, "second sequential transaction sees ONLY its own institution GUC (no A-to-B leak)", `GUC=${JSON.stringify(bGuc)}`)
      const bScope = await asTenant(instB.id, (tx) => txFn(tx).cRMLead.count())
      // B's scope = its seeded lead + the Super-Admin-bypass lead created in
      // section D (both institution B) — but NEVER tenant A's lead.
      assert(bScope === 2, "second sequential transaction resolves exactly tenant B's scope (A's rows stay hidden)", `saw ${bScope}`)
    }

    // ---- 11. Jobs (real runner, child process) -------------------------------
    section("E2. Jobs — real runner executes tenant-scoped handlers with the tenant GUC")
    {
      writeFileSync("tsconfig.phase9-rls.json", JSON.stringify(probeTsconfig(), null, 2))
      writeFileSync(
        "scripts/p9/.tmp-phase9-rls-db-shim.ts",
        `// TEMPORARY file — created and removed by scripts/p9/test-phase9-rls.ts.
// Maps "@/lib/db" to the EMBEDDED-cluster Prisma client so the real runner
// (src/lib/jobs/runner.ts) and this suite share one non-owner connection.
/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require("${join(WORK, "client").replace(/\\/g, "\\\\")}") as typeof import("@prisma/client")
export const db = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } })
`,
      )
      const { ok, json, raw } = await runProbe("jobs", {
        DATABASE_URL: APP_URL,
        P9_PROBE_INST_A: instA.id,
        P9_PROBE_INST_B: instB.id,
      })
      if (!ok || !json) {
        assert(false, "jobs probe child process produced ##PROBE_JSON##", raw.slice(-2000))
      } else {
        const tenant = json.tenantJob as { status?: string; result?: Record<string, unknown>; lastError?: string | null }
        const platform = json.platformJob as { status?: string; result?: Record<string, unknown>; lastError?: string | null }
        const summary = json.summary as { claimed?: number; succeeded?: number; failed?: number }
        assert(summary.claimed === 2 && summary.succeeded === 2, "runner claimed and succeeded BOTH probe jobs (platform-scoped bookkeeping works under RLS)", JSON.stringify(summary))
        const res = tenant.result as { hadTx?: boolean; guc?: string; ownLeads?: number; otherLeads?: number; otherSubs?: number; ownImportJobs?: number; error?: string } | null
        assert(tenant.status === "SUCCEEDED" && !!res && !res.error, "tenant-scoped probe job SUCCEEDED", tenant.lastError ?? "")
        assert(!!res?.hadTx, "runner handed the handler a transaction client (ctx.tx)")
        assert(res?.guc === instA.id, "handler executed with app.current_institution_id set to the job's institution", `GUC=${JSON.stringify(res?.guc)}`)
        assert(res?.ownLeads === 1 && res?.ownImportJobs === 1, "handler sees its OWN institution's CRM/import rows")
        assert(res?.otherLeads === 0 && res?.otherSubs === 0, "handler sees ZERO rows of the other institution (RLS-filtered)")
        const pres = platform.result as { hadTx?: boolean; webhookEvents?: number } | null
        assert(platform.status === "SUCCEEDED" && pres?.hadTx === false, "platform-level probe job ran UNWRAPPED (no tx) as documented")
        assert(pres?.webhookEvents === 2, "platform handler reads policy-free webhook events without a GUC")
      }
    }

    // ---- 12. Public tenant resolution ---------------------------------------
    section("E3. Public tenant resolution works on the RLS cluster WITHOUT any GUC")
    {
      // The phase3 policy makes InstitutionSetting rows invisible GUC-less:
      const settingsVisible = await app.institutionSetting.count()
      assert(settingsVisible === 0, "InstitutionSetting rows are RLS-filtered for GUC-less connections (phase3 policy)")
      const { ok, json, raw } = await runProbe("resolve", {
        DATABASE_URL: APP_URL,
        TENANT_ROOT_DOMAIN: "testroot.local",
      })
      if (!ok || !json) {
        assert(false, "resolve probe child process produced ##PROBE_JSON##", raw.slice(-2000))
      } else {
        const a = json.a as { status: string; brand: { institutionId: string; displayName: string } | null }
        const unknownHost = json.unknownHost as { status: string }
        const suspendedHost = json.suspendedHost as { status: string }
        const counts = json.counts as { domains: number; institutions: number }
        assert(counts.domains === 2 && counts.institutions === 3, "InstitutionDomain/Institution (policy-free) readable GUC-less on the RLS cluster", JSON.stringify(counts))
        assert(a.status === "tenant" && a.brand?.institutionId === instA.id, "verified + active domain resolves to the correct tenant")
        assert(!!a.brand && a.brand.displayName === "RLS School A", "branding falls back to the institution name (settings rows are RLS-filtered GUC-less — honest, documented)")
        assert(unknownHost.status === "platform", "unknown hostname falls back to the platform experience")
        assert(suspendedHost.status === "tenant_unavailable", "verified domain of a SUSPENDED institution parks the portal safely")
      }
    }

    // ---- 13. Post-ENABLE re-verification + FORCE still withheld --------------
    section("G. Post-ENABLE re-verification of critical flows (FORCE still withheld)")
    {
      for (const label of ["institutionSubscription", "cRMLead", "importJob", "platformJob"]) {
        const spec = EXTENDED_TABLES.find((t) => t.label === label)!
        const m = model(appDb, spec.label)
        const rowA = seedIds[spec.table].A
        const rowB = seedIds[spec.table].B
        const own = await asTenant(instA.id, (tx) => model(txFn(tx), spec.label).count())
        let cross = false
        try {
          await asTenant(instA.id, (tx) => model(txFn(tx), spec.label).update({ where: { id: rowB }, data: { [spec.updateField]: spec.updateValue } }))
        } catch {
          cross = true
        }
        const all = await asPlatform((tx) => model(txFn(tx), spec.label).count())
        assert(own >= 1 && cross && all >= 2, `[re-run] ${spec.table}: tenant read OK / cross write rejected / platform bypass OK`)
      }
      const flags2 = await client.query<{ relname: string; relforcerowsecurity: boolean }>(
        `SELECT relname, relforcerowsecurity FROM pg_class WHERE relname = ANY($1)`,
        [EXTENDED_TABLES.map((t) => t.table)],
      )
      assert(flags2.rows.length === 23 && flags2.rows.every((r) => !r.relforcerowsecurity), "FORCE ROW LEVEL SECURITY remains WITHHELD on the extended family (operator action)")
    }

    await prisma.$disconnect()
    await app.$disconnect()
  } finally {
    // ---- 14. Teardown ------------------------------------------------------
    try {
      await client.end()
    } catch {}
    await pg.dropDatabase(DB).catch(() => {})
    await pg.stop().catch(() => {})
    for (const tmp of ["tsconfig.phase9-rls.json", "prisma/schema.phase9-rls.prisma", "scripts/p9/.tmp-phase9-rls-db-shim.ts"]) {
      try {
        rmSync(tmp, { force: true })
      } catch {}
    }
    rmSync(WORK, { recursive: true, force: true })
  }

  console.log("\n" + "=".repeat(60))
  console.log(`PHASE 9 RLS POLICY TEST RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length) {
    console.log("Failures:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

// ---- cross-tenant CREATE payloads (required fields only, unique-safe) --------

function crossCreateData(spec: TableSpec, targetInstId: string, dep: Record<string, string>, suffix: string): Record<string, unknown> {
  const rnd = `${suffix}-${Math.random().toString(36).slice(2, 8)}`
  switch (spec.table) {
    case "InstitutionSubscription":
      return { institutionId: targetInstId, planId: dep.planId, planCode: "RLS-PRO", planName: "RLS Pro Plan", currentPeriodEnd: new Date(Date.now() + 86400_000) }
    case "SubscriptionHistory":
      return { subscriptionId: dep.subscriptionId, institutionId: targetInstId, changeType: "NOTE" }
    case "Payment":
      return { institutionId: targetInstId, provider: "MANUAL", amountMinor: 100, providerOrderId: rnd, providerPaymentId: rnd }
    case "Invoice":
      return { number: `INV-RLS9-${rnd}`, institutionId: targetInstId, planCode: "RLS-PRO", planName: "RLS Pro Plan", billingInterval: "MONTHLY", periodStart: new Date(), periodEnd: new Date(Date.now() + 86400_000), baseAmountMinor: 100, totalMinor: 100, institutionName: "Cross Target" }
    case "BillingProfile":
      return { institutionId: targetInstId }
    case "SubscriptionNotification":
      return { institutionId: targetInstId, type: "SUBSCRIPTION_ACTIVATED", subject: rnd, text: "t", html: "h" }
    case "CRMLead":
      return { institutionId: targetInstId, fullName: rnd }
    case "LeadActivity":
      return { institutionId: targetInstId, leadId: dep.leadId, type: "NOTE" }
    case "AdmissionApplication":
      return { institutionId: targetInstId, applicationNumber: `APP-RLS9-${rnd}`, applicantName: rnd }
    case "AdmissionApplicationEvent":
      return { institutionId: targetInstId, applicationId: dep.applicationId, eventType: "NOTE" }
    case "AdmissionDocument":
      return { institutionId: targetInstId, category: "OTHER", title: rnd, fileName: rnd, mimeType: "text/plain", sizeKb: 1, storageKey: `private/rls9/${rnd}` }
    case "DocumentAccessLog":
      return { institutionId: targetInstId, documentId: dep.documentId, accessedByUserId: dep.adminId, action: "VIEW_METADATA" }
    case "CounsellingAppointment":
      return { institutionId: targetInstId, counsellorUserId: dep.counsellorId, requestedByUserId: dep.adminId, title: rnd, scheduledStart: new Date(Date.now() + 86400_000), scheduledEnd: new Date(Date.now() + 90000_000) }
    case "CounsellingSession":
      return { institutionId: targetInstId, counsellorUserId: dep.counsellorId, studentUserId: dep.studentId, summary: rnd }
    case "InstitutionTask":
      return { institutionId: targetInstId, title: rnd, createdByUserId: dep.adminId }
    case "TaskComment":
      return { institutionId: targetInstId, taskId: dep.taskId, authorUserId: dep.adminId, content: rnd }
    case "CommunicationRecord":
      return { institutionId: targetInstId, channel: "EMAIL", audienceType: "STUDENT", subject: rnd, body: "b" }
    case "ParentStudentLink":
      return { institutionId: targetInstId, parentUserId: dep.parentId, studentUserId: dep.studentId }
    case "WorkflowDefinition":
      return { institutionId: targetInstId, trigger: "LEAD_CREATED", name: rnd }
    case "WorkflowExecution":
      return { institutionId: targetInstId, workflowId: dep.workflowId, trigger: "LEAD_CREATED" }
    case "ImportJob":
      return { institutionId: targetInstId, entityType: "STUDENT", fileName: rnd, format: "CSV" }
    case "OnboardingProgress":
      return { institutionId: targetInstId, steps: "[]" }
    case "platform_jobs":
      return { name: `p9_rls_${rnd}`, institutionId: targetInstId, payload: "{}" }
    default:
      throw new Error(`No cross-create payload for ${spec.table}`)
  }
}

function probeTsconfig(): Record<string, unknown> {
  let compilerOptions: Record<string, unknown>
  let paths: Record<string, string[]>
  try {
    const base = JSON.parse(readFileSync("tsconfig.json", "utf8")) as { compilerOptions?: Record<string, unknown> }
    compilerOptions = { ...(base.compilerOptions ?? {}) }
    delete compilerOptions.include
    delete compilerOptions.exclude
    delete compilerOptions.files
    paths = {}
    const basePaths = (compilerOptions.paths ?? {}) as Record<string, string[]>
    for (const [key, value] of Object.entries(basePaths)) {
      if (key === "@/lib/db") continue // overridden by the shim mapping
      paths[key] = value
    }
  } catch {
    compilerOptions = { esModuleInterop: true, skipLibCheck: true, module: "commonjs" }
    paths = { "@/lib/*": ["./src/lib/*"] }
  }
  return {
    compilerOptions: {
      ...compilerOptions,
      baseUrl: ".", // unambiguous paths resolution for tsx (shim + @/* mapping)
      paths: { "@/lib/db": ["./scripts/p9/.tmp-phase9-rls-db-shim.ts"], ...paths },
    },
  }
}

// ============================================================================
// Entry: probe modes run as children (spawned by main()); otherwise run main().
// ============================================================================

if (process.env.P9_RLS_PROBE === "jobs") {
  jobsProbe().catch((e) => {
    console.error("jobs probe crashed:", e)
    process.exit(1)
  })
} else if (process.env.P9_RLS_PROBE === "resolve") {
  resolveProbe().catch((e) => {
    console.error("resolve probe crashed:", e)
    process.exit(1)
  })
} else {
  main().catch((e) => {
    console.error("RLS test runner crashed:", e)
    process.exit(1)
  })
}
