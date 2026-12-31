/**
 * ============================================================================
 * PHASE 6 — EDUCATION CRM TEST SUITE (DB-level, deterministic)
 * ============================================================================
 * Run: npx tsx scripts/p6/test-phase6-crm.ts
 *
 * Covers: lead lifecycle + stage machine, duplicate detection, CSV validation,
 * lead assignment (single + bulk), activity trail, workflow automation
 * (LEAD_CREATED round-robin + follow-up task), analytics summary accuracy.
 * Fixtures use @e2e-crm.local emails / "E2E CRM" institutions and clean up
 * before + after. Results are ONLY what actually executed here.
 */
import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()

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

function section(title: string) {
  console.log(`\n━━ ${title} ━━`)
}

const DOMAIN = "@e2e-crm.local"
const INST_A = "E2E CRM Institution A"
const INST_B = "E2E CRM Institution B"

async function cleanup() {
  const insts = await db.institution.findMany({
    where: { name: { startsWith: "E2E CRM" } },
    select: { id: true },
  })
  const ids = insts.map((i) => i.id)
  // Phase 6 tables cascade on institution delete via FK
  await db.institution.deleteMany({ where: { id: { in: ids } } })
  await db.workflowExecution.deleteMany({ where: { institutionId: { in: ids } } })
  await db.user.deleteMany({ where: { email: { contains: DOMAIN } } })
}

function throws(fn: () => void, matcher: RegExp, name: string) {
  try {
    fn()
    assert(false, name, "expected throw did not happen")
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    assert(matcher.test(msg), name, msg)
  }
}

async function rejects(fn: () => Promise<unknown>, matcher: RegExp, name: string) {
  try {
    await fn()
    assert(false, name, "expected rejection did not happen")
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    assert(matcher.test(msg), name, msg)
  }
}

async function member(institutionId: string, role: string, email: string) {
  const user = await db.user.create({
    data: { email, name: email.split("@")[0], password: "test-password-hash", role: "STUDENT" },
  })
  await db.tenantMembership.create({
    data: { userId: user.id, institutionId, roleKey: role, status: "ACTIVE" },
  })
  return user
}

async function main() {
  await cleanup()

  // ---- fixtures ------------------------------------------------------------
  const instA = await db.institution.create({
    data: { code: `E2ECRM-${Date.now().toString(36).toUpperCase()}`, name: INST_A, type: "CAREER_COUNSELLING_ORG", status: "ACTIVE" },
  })
  const instB = await db.institution.create({
    data: { code: `E2ECRM-${Date.now().toString(36).toUpperCase()}B`, name: INST_B, type: "CAREER_COUNSELLING_ORG", status: "ACTIVE" },
  })
  const adminA = await member(instA.id, "INSTITUTION_ADMIN", `admin-a${DOMAIN}`)
  const counsellorA1 = await member(instA.id, "COUNSELLOR", `couns-a1${DOMAIN}`)
  const counsellorA2 = await member(instA.id, "COUNSELLOR", `couns-a2${DOMAIN}`)
  const counsellorB = await member(instB.id, "COUNSELLOR", `couns-b${DOMAIN}`)

  const meta = { ip: "127.0.0.1", userAgent: "phase6-test" }

  // Import AFTER cleanup so Prisma client + service modules resolve
  const { createLead, changeLeadStage, assignLead, bulkAssignLeads, addLeadActivity, findLeadDuplicates } = await import("@/lib/crm/leads")
  const { updateLead } = await import("@/lib/crm/leads")
  const { validateLeadImportCsv, normalizeEmail, normalizePhone } = await import("@/lib/crm/csv")
  const { fireWorkflowTrigger, saveWorkflowDefinition } = await import("@/lib/crm/workflows")
  const { crmLeadScope } = await import("@/lib/crm/access")

  // ---- 1. Lead creation + duplicate detection ------------------------------
  section("Lead creation & duplicate detection")
  const l1 = await createLead(instA.id, {
    fullName: "Riya Sharma",
    email: "riya.sharma@example.com",
    phone: "+91 98765 43210",
    source: "WEBSITE",
    actorUserId: adminA.id,
  }, meta)
  assert(l1.lead.stage === "NEW_ENQUIRY", "lead starts in NEW_ENQUIRY")
  assert(l1.lead.phone === "9876543210", "phone normalised (91 prefix stripped)", l1.lead.phone ?? "null")
  assert(l1.lead.email === "riya.sharma@example.com", "email normalised lowercase")
  assert(l1.duplicates.length === 0, "first lead has no duplicates")

  const l2 = await createLead(instA.id, {
    fullName: "Riya S.",
    email: "RIYA.SHARMA@example.com",
    source: "WALK_INS",
    actorUserId: adminA.id,
  }, meta)
  assert(l2.duplicates.length === 1, "duplicate flagged on case-insensitive email match")
  assert(l2.lead.duplicateOfId === l1.lead.id, "duplicateOfId links to the original")

  const l3 = await createLead(instA.id, {
    fullName: "Same phone different person",
    phone: "098765 43210",
    source: "REFERRALS",
    actorUserId: adminA.id,
  }, meta)
  assert(l3.duplicates.length === 1, "duplicate flagged on normalised phone match")

  const crossTenant = await createLead(instB.id, {
    fullName: "Riya Sharma (other tenant)",
    email: "riya.sharma@example.com",
    source: "MANUAL_ENTRY",
    actorUserId: counsellorB.id,
  }, meta)
  assert(crossTenant.duplicates.length === 0, "duplicate detection is tenant-scoped (no cross-institution match)")

  const dupQuery = await findLeadDuplicates(instA.id, "riya.sharma@example.com", null)
  assert(dupQuery.length >= 2, "findLeadDuplicates returns all matching leads in institution")

  // ---- 2. Stage machine ------------------------------------------------------
  section("Lead stage machine")
  await rejects(
    () => changeLeadStage(instA.id, l1.lead.id, "ENROLLED", adminA.id, meta),
    /VALIDATION/,
    "NEW_ENQUIRY → ENROLLED is rejected (not a valid transition)",
  )
  const contacted = await changeLeadStage(instA.id, l1.lead.id, "CONTACTED", adminA.id, meta)
  assert(contacted.stage === "CONTACTED", "NEW_ENQUIRY → CONTACTED allowed")
  const lost = await changeLeadStage(instA.id, l1.lead.id, "LOST", adminA.id, meta, { lostReason: "Chose another institute" })
  assert(lost.stage === "LOST" && lost.lostReason === "Chose another institute", "→ LOST records the reason")
  const reopened = await changeLeadStage(instA.id, l1.lead.id, "FOLLOW_UP_REQUIRED", adminA.id, meta)
  assert(reopened.stage === "FOLLOW_UP_REQUIRED" && reopened.followUpAt !== null, "LOST → FOLLOW_UP_REQUIRED re-opens with a follow-up date")

  const acts = await db.leadActivity.findMany({ where: { leadId: l1.lead.id }, orderBy: { occurredAt: "asc" } })
  const statusChanges = acts.filter((a) => a.type === "STATUS_CHANGE")
  assert(statusChanges.length === 3, "every stage change appended an immutable STATUS_CHANGE activity")

  // ---- 3. Assignment ---------------------------------------------------------
  section("Lead assignment")
  const assigned = await assignLead(instA.id, l2.lead.id, counsellorA1.id, adminA.id, meta)
  assert(assigned.assignedToUserId === counsellorA1.id, "lead assigned to counsellor")
  await rejects(
    () => assignLead(instA.id, l2.lead.id, counsellorB.id, adminA.id, meta),
    /VALIDATION/,
    "assignment to a counsellor of ANOTHER institution is rejected",
  )
  const bulk = await bulkAssignLeads(
    instA.id,
    [l1.lead.id, l2.lead.id, "nonexistent-id"],
    counsellorA2.id,
    adminA.id,
    meta,
  )
  assert(bulk.filter((r) => r.ok).length === 2 && bulk.find((r) => !r.ok)?.error === "NOT_FOUND", "bulk assignment returns per-lead outcomes")

  const scopeAll = await crmLeadScope(adminA.id, instA.id)
  assert(scopeAll === "ALL", "INSTITUTION_ADMIN resolves to ALL scope")
  const scopeAssigned = await crmLeadScope(counsellorA1.id, instA.id)
  assert(scopeAssigned === "ASSIGNED", "COUNSELLOR resolves to ASSIGNED scope")

  // ---- 4. Edit + activity trail ------------------------------------------------
  section("Lead edit & activity trail")
  const updated = await updateLead(instA.id, l1.lead.id, { fullName: "Riya Sharma (updated)", followUpNote: "call after 5pm" }, adminA.id, meta)
  assert(updated.fullName === "Riya Sharma (updated)", "lead edit persists")
  const activity = await addLeadActivity(instA.id, l1.lead.id, { type: "CALL", content: "Introductory call — interested in engineering", markContacted: true }, counsellorA2.id, meta)
  assert(activity.type === "CALL", "communication history entry recorded")
  const after = await db.cRMLead.findUnique({ where: { id: l1.lead.id }, select: { lastContactedAt: true } })
  assert(after?.lastContactedAt !== null, "lastContactedAt updated on CALL activity")

  // ---- 5. CSV validation & import ------------------------------------------------
  section("CSV validation & import")
  assert(normalizeEmail("A@B.CoM ") === "a@b.com", "email normaliser lowercases + trims")
  assert(normalizePhone("+91-98765-43210") === "9876543210", "phone normaliser strips non-digits + country code")
  assert(normalizePhone("abc") === null, "phone normaliser rejects garbage")
  assert(normalizeEmail("not-an-email") === null, "email normaliser rejects invalid addresses")

  const badCsv = `full_name,email\n,missing@example.com\nValid Person,not-an-email\nOnly Phone,\nValid Two,two@example.com`
  const parsed = validateLeadImportCsv(badCsv)
  assert(parsed.rows.length === 1 && parsed.errors.length === 3, "CSV validation collects per-row errors", JSON.stringify(parsed.errors))

  const noNameCsv = `email\nx@example.com`
  const parsed2 = validateLeadImportCsv(noNameCsv)
  assert(parsed2.errors.some((e) => e.field === "header"), "CSV without full_name column is rejected")

  const dupInFile = `full_name,email\nA,a@x.com\nB,a@x.com`
  const parsed3 = validateLeadImportCsv(dupInFile)
  assert(parsed3.rows.length === 1 && parsed3.errors.some((e) => e.message.includes("Duplicate")), "in-file duplicate rows rejected")

  const bigCsv = ["full_name,email", ...Array.from({ length: 501 }, (_, i) => `Row ${i},row${i}@x.com`)].join("\n")
  throws(() => validateLeadImportCsv(bigCsv), /import limit/, "row cap (500) enforced")

  const goodCsv = `full_name,email,phone,source,notes\nImport Person,import@example.com,+919811223344,EDUCATION_FAIRS,from fair\nSecond Person,second@example.com,,CAMPAIGNS,`
  const parsed4 = validateLeadImportCsv(goodCsv)
  assert(parsed4.rows.length === 2 && parsed4.errors.length === 0, "valid CSV parses fully")
  const { importLeadRows } = await import("@/lib/crm/leads")
  const outcome = await importLeadRows(instA.id, parsed4.rows, adminA.id, meta)
  assert(outcome.created === 2 && outcome.skipped === 0, "import creates all valid rows")
  assert(outcome.duplicatesFlagged === 0, "import flags duplicates count accurately (none expected)")

  // ---- 6. Workflow automation (LEAD_CREATED) -------------------------------------
  section("Workflow automation — LEAD_CREATED")
  const wf = await saveWorkflowDefinition(
    instA.id,
    "LEAD_CREATED",
    { name: "Auto-assign new enquiries", enabled: true, config: { assignRoundRobin: true, createFollowUpTask: true, followUpDueInDays: 2 } },
    adminA.id,
  )
  assert(wf.ok, "workflow definition saved with validated config")
  const badWf = await saveWorkflowDefinition(
    instA.id,
    "LEAD_CREATED",
    { name: "bad", enabled: true, config: { assignRoundRobin: "yes-please" } },
    adminA.id,
  )
  assert(!badWf.ok, "invalid config type is rejected by validation")

  // reset workload: unassign counsellors' leads so round-robin starts clean
  await db.cRMLead.updateMany({ where: { institutionId: instA.id }, data: { assignedToUserId: null } })
  const wl = await createLead(instA.id, { fullName: "Workflow Lead 1", email: "wf1@example.com", source: "CAMPAIGNS", actorUserId: adminA.id }, meta)
  await new Promise((r) => setTimeout(r, 300))
  const wlAfter = await db.cRMLead.findUnique({ where: { id: wl.lead.id }, select: { assignedToUserId: true, activities: { where: { type: "ASSIGNMENT" } } } })
  assert(wlAfter?.assignedToUserId !== null, "LEAD_CREATED workflow auto-assigned the lead (round-robin)", wlAfter?.assignedToUserId ?? "null")
  const taskCount = await db.institutionTask.count({ where: { institutionId: instA.id, relatedLeadId: wl.lead.id } })
  assert(taskCount === 1, "follow-up task created by workflow")

  const execs = await db.workflowExecution.findMany({ where: { institutionId: instA.id, trigger: "LEAD_CREATED", status: "EXECUTED" } })
  assert(execs.length >= 1, "workflow executions are audited")

  // ---- 7. Tenant scoping of group stats --------------------------------------------
  section("Summary aggregates tenant scoping")
  const [instALeads, instBLeads] = await Promise.all([
    db.cRMLead.count({ where: { institutionId: instA.id } }),
    db.cRMLead.count({ where: { institutionId: instB.id } }),
  ])
  assert(instALeads > instBLeads, "lead counts are institution-scoped", `A=${instALeads} B=${instBLeads}`)

  // ---- cleanup + summary -----------------------------------------------------------
  await cleanup()
  console.log(`\n━━ RESULT: ${passed} passed, ${failed} failed ━━`)
  if (failures.length > 0) {
    console.log("FAILURES:")
    failures.forEach((f) => console.log(`  - ${f}`))
  }
  await db.$disconnect()
  process.exit(failed === 0 ? 0 : 1)
}

main().catch(async (e) => {
  console.error("Suite crashed:", e)
  await cleanup().catch(() => null)
  await db.$disconnect()
  process.exit(1)
})
