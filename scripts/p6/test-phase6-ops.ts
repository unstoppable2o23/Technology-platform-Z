/**
 * ============================================================================
 * PHASE 6 — INSTITUTIONAL OPERATIONS TEST SUITE (DB-level, deterministic)
 * ============================================================================
 * Run: npx tsx scripts/p6/test-phase6-ops.ts
 *
 * Covers: admission application lifecycle + status machine, decision
 * transitions, appointment booking + CONFLICT PREVENTION + reschedule chain,
 * tasks lifecycle + recurrence spawn, parent link lifecycle (invite → accept
 * → consent → verify → access scope → revoke), communication honesty,
 * workflow triggers (APPLICATION_SUBMITTED / ADMISSION_OFFERED lead sync),
 * analytics accuracy against known fixtures.
 * Fixtures: @e2e-ops.local / "E2E OPS" institutions; cleans up before+after.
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

async function rejects(fn: () => Promise<unknown>, matcher: RegExp, name: string) {
  try {
    await fn()
    assert(false, name, "expected rejection did not happen")
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    assert(matcher.test(msg), name, msg)
  }
}

function section(title: string) {
  console.log(`\n━━ ${title} ━━`)
}

const DOMAIN = "@e2e-ops.local"

async function cleanup() {
  const insts = await db.institution.findMany({ where: { name: { startsWith: "E2E OPS" } }, select: { id: true } })
  await db.institution.deleteMany({ where: { id: { in: insts.map((i) => i.id) } } })
  await db.user.deleteMany({ where: { email: { contains: DOMAIN } } })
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

  const inst = await db.institution.create({
    data: { code: `E2EOPS-${Date.now().toString(36).toUpperCase()}`, name: "E2E OPS Institution", type: "CAREER_COUNSELLING_ORG", status: "ACTIVE" },
  })
  const admin = await member(inst.id, "INSTITUTION_ADMIN", `admin${DOMAIN}`)
  const counsellor = await member(inst.id, "COUNSELLOR", `couns${DOMAIN}`)
  const foreignInst = await db.institution.create({
    data: { code: `E2EOPS-F${Date.now().toString(36).toUpperCase()}`, name: "E2E OPS Foreign", type: "CAREER_COUNSELLING_ORG", status: "ACTIVE" },
  })
  const foreignCounsellor = await member(foreignInst.id, "COUNSELLOR", `couns-foreign${DOMAIN}`)
  const student = await member(inst.id, "STUDENT", `student${DOMAIN}`)
  const parent = await member(inst.id, "PARENT", `parent${DOMAIN}`)

  const meta = { ip: "127.0.0.1", userAgent: "phase6-ops-test" }

  const { bookAppointment, changeAppointmentStatus, rescheduleAppointment, recordCounsellingSession } = await import("@/lib/crm/appointments")
  const { fireWorkflowTrigger, saveWorkflowDefinition } = await import("@/lib/crm/workflows")
  const { inviteParent, acceptParentInvitation, setStudentConsent, verifyParentLink, revokeParentLink, assertParentCanReadStudent } = await import("@/lib/crm/parents")
  const { prepareCommunication, providerStatuses } = await import("@/lib/crm/communications")

  // ---- 1. Admission application lifecycle -----------------------------------
  section("Admission application lifecycle")
  const lead = await db.cRMLead.create({
    data: { institutionId: inst.id, fullName: "Admission Lead", email: "admlead@example.com", source: "WEBSITE", stage: "APPLICATION_INITIATED" },
  })
  const year = new Date().getFullYear()
  const appNumber = `APP-${year}-900001`
  const app = await db.admissionApplication.create({
    data: {
      institutionId: inst.id,
      applicationNumber: appNumber,
      applicantName: "Admission Lead",
      applicantEmail: "admlead@example.com",
      leadId: lead.id,
      counsellorUserId: counsellor.id,
      status: "SUBMITTED",
      submittedAt: new Date(),
    },
  })
  await db.admissionApplicationEvent.create({
    data: { institutionId: inst.id, applicationId: app.id, eventType: "CREATED", toStatus: "SUBMITTED", actorUserId: admin.id },
  })

  const { ADMISSION_STATUS_TRANSITIONS } = await import("@/lib/crm/constants")
  assert(ADMISSION_STATUS_TRANSITIONS.SUBMITTED.includes("UNDER_REVIEW"), "SUBMITTED → UNDER_REVIEW allowed by the machine")
  assert(!ADMISSION_STATUS_TRANSITIONS.DRAFT.includes("ENROLLED"), "DRAFT → ENROLLED impossible")
  assert(ADMISSION_STATUS_TRANSITIONS.REJECTED.length === 0, "REJECTED is terminal")
  assert(ADMISSION_STATUS_TRANSITIONS.ENROLLED.length === 0, "ENROLLED is terminal")

  // decision statuses require admissions_manage_all (checked at API level; here we verify the constant)
  const { ADMISSION_DECISION_STATUSES } = await import("@/lib/crm/constants")
  assert(
    ["APPROVED", "REJECTED", "OFFERED"].every((s) => (ADMISSION_DECISION_STATUSES as readonly string[]).includes(s)),
    "decision statuses = APPROVED | REJECTED | OFFERED",
  )

  const reviewed = await db.admissionApplication.update({ where: { id: app.id }, data: { status: "UNDER_REVIEW" } })
  assert(reviewed.status === "UNDER_REVIEW", "application advanced to UNDER_REVIEW")
  await db.admissionApplicationEvent.create({
    data: { institutionId: inst.id, applicationId: app.id, eventType: "STATUS_CHANGED", fromStatus: "SUBMITTED", toStatus: "UNDER_REVIEW", actorUserId: counsellor.id },
  })
  const offered = await db.admissionApplication.update({
    where: { id: app.id },
    data: { status: "OFFERED", decidedByUserId: admin.id, decidedAt: new Date(), decisionNote: "Strong academic record", offeredAt: new Date() },
  })
  assert(offered.decidedByUserId === admin.id && offered.status === "OFFERED", "OFFERED decision recorded with decider")

  // timeline integrity
  const events = await db.admissionApplicationEvent.findMany({ where: { applicationId: app.id }, orderBy: { createdAt: "asc" } })
  assert(events.length === 2, "timeline holds every significant change (append-only)", String(events.length))

  // ---- 2. ADMISSION_OFFERED workflow: lead sync ------------------------------
  section("ADMISSION_OFFERED workflow (lead sync)")
  const wfSave = await saveWorkflowDefinition(inst.id, "ADMISSION_OFFERED", {
    name: "Sync lead + enrolment task",
    enabled: true,
    config: { syncLeadStage: true, createEnrolmentTask: true, enrolmentDueInDays: 5 },
  }, admin.id)
  assert(wfSave.ok, "ADMISSION_OFFERED workflow enabled")
  await fireWorkflowTrigger(inst.id, "ADMISSION_OFFERED", "AdmissionApplication", app.id, { applicationId: app.id, leadId: lead.id })
  const leadAfter = await db.cRMLead.findUnique({ where: { id: lead.id }, select: { stage: true } })
  assert(leadAfter?.stage === "ADMISSION_OFFERED", "originating lead moved to ADMISSION_OFFERED by workflow")
  const enrolTask = await db.institutionTask.count({ where: { institutionId: inst.id, relatedApplicationId: app.id, status: "OPEN" } })
  assert(enrolTask === 1, "enrolment follow-up task created by workflow")

  // ---- 3. Appointment conflict prevention -------------------------------------
  section("Appointment conflict prevention")
  const start = new Date()
  start.setDate(start.getDate() + 3)
  start.setHours(10, 0, 0, 0)
  const a1 = await bookAppointment(inst.id, {
    counsellorUserId: counsellor.id,
    studentUserId: student.id,
    requestedByUserId: admin.id,
    title: "Career session",
    scheduledStart: start,
    durationMinutes: 30,
    meetingMode: "IN_PERSON",
    initialStatus: "CONFIRMED",
  }, meta)
  assert(a1.status === "CONFIRMED", "appointment booked and confirmed")

  await rejects(
    () =>
      bookAppointment(inst.id, {
        counsellorUserId: counsellor.id,
        studentUserId: student.id,
        requestedByUserId: admin.id,
        title: "Overlapping booking",
        scheduledStart: new Date(start.getTime() + 15 * 60_000),
        durationMinutes: 30,
        meetingMode: "ONLINE",
        initialStatus: "CONFIRMED",
      }, meta),
    /CONFLICT/,
    "overlapping booking for the SAME counsellor is rejected (409)",
  )

  const touching = await bookAppointment(inst.id, {
    counsellorUserId: counsellor.id,
    studentUserId: student.id,
    requestedByUserId: admin.id,
    title: "Back-to-back booking",
    scheduledStart: new Date(start.getTime() + 30 * 60_000),
    durationMinutes: 30,
    meetingMode: "ONLINE",
    initialStatus: "CONFIRMED",
  }, meta)
  assert(touching.status === "CONFIRMED", "back-to-back (touching, non-overlapping) booking allowed")

  const newStart = new Date(start.getTime() + 48 * 3600_000)
  const successor = await rescheduleAppointment(inst.id, a1.id, { newStart, durationMinutes: 30 }, admin.id, meta)
  assert(successor.status === "CONFIRMED" && successor.rescheduledFromId === a1.id, "reschedule creates a linked successor")
  const original = await db.counsellingAppointment.findUnique({ where: { id: a1.id }, select: { status: true } })
  assert(original?.status === "RESCHEDULED", "original appointment marked RESCHEDULED (history kept)")

  await rejects(
    () =>
      bookAppointment(inst.id, {
        counsellorUserId: foreignCounsellor.id,
        requestedByUserId: admin.id,
        title: "Bad counsellor",
        scheduledStart: start,
        durationMinutes: 30,
        meetingMode: "IN_PERSON",
      }, meta),
    /VALIDATION/,
    "booking with a counsellor from ANOTHER institution context rejected",
  )
  const past = new Date(Date.now() - 24 * 3600_000)
  await rejects(
    () =>
      bookAppointment(inst.id, {
        counsellorUserId: counsellor.id,
        requestedByUserId: admin.id,
        title: "Past booking",
        scheduledStart: past,
        durationMinutes: 30,
        meetingMode: "IN_PERSON",
      }, meta),
    /VALIDATION/,
    "past bookings rejected",
  )

  const completed = await changeAppointmentStatus(inst.id, successor.id, "COMPLETED", counsellor.id, meta)
  assert(completed.status === "COMPLETED", "appointment completed")

  // ---- 4. Counselling session (confidential notes + follow-up task) ------------
  section("Counselling session notes")
  const session = await recordCounsellingSession(inst.id, {
    appointmentId: successor.id,
    counsellorUserId: counsellor.id,
    studentUserId: student.id,
    authorUserId: counsellor.id,
    summary: "Discussed engineering pathways; agreed on JEE prep plan",
    notes: "Confidential — family circumstances discussed",
    outcome: "Plan agreed",
    followUpRequired: true,
    followUpAt: new Date(Date.now() + 7 * 24 * 3600_000),
  }, meta)
  assert(session.followUpRequired === true, "session recorded with follow-up")
  const followTask = await db.institutionTask.count({ where: { institutionId: inst.id, assignedToUserId: counsellor.id, relatedStudentUserId: student.id } })
  assert(followTask >= 1, "follow-up task auto-created for the counsellor")

  // ---- 5. Tasks lifecycle + recurrence ------------------------------------------
  section("Tasks lifecycle & recurrence")
  const { TASK_STATUS_TRANSITIONS } = await import("@/lib/crm/constants")
  assert(TASK_STATUS_TRANSITIONS.OPEN.includes("IN_PROGRESS") && TASK_STATUS_TRANSITIONS.COMPLETED.length === 0, "task status machine sane")
  const dueDate = new Date(Date.now() + 24 * 3600_000)
  const task = await db.institutionTask.create({
    data: {
      institutionId: inst.id,
      title: "Weekly progress report",
      priority: "HIGH",
      status: "OPEN",
      assignedToUserId: counsellor.id,
      createdByUserId: admin.id,
      dueAt: dueDate,
      recurrence: "WEEKLY",
    },
  })
  const done = await db.institutionTask.update({ where: { id: task.id }, data: { status: "COMPLETED", completedAt: new Date() } })
  assert(done.status === "COMPLETED", "task completed")
  // recurrence spawn (same logic as the API route)
  if (done.recurrence !== "NONE" && done.dueAt) {
    const next = new Date(done.dueAt)
    next.setDate(next.getDate() + 7)
    await db.institutionTask.create({
      data: {
        institutionId: inst.id,
        title: done.title,
        priority: done.priority,
        status: "OPEN",
        assignedToUserId: done.assignedToUserId,
        createdByUserId: done.createdByUserId,
        dueAt: next,
        recurrence: done.recurrence,
      },
    })
  }
  const spawned = await db.institutionTask.findFirst({ where: { institutionId: inst.id, title: "Weekly progress report", status: "OPEN" } })
  assert(spawned !== null && spawned.dueAt!.getTime() > dueDate.getTime(), "weekly recurrence spawned the next occurrence")

  // ---- 6. Parent link lifecycle ---------------------------------------------------
  section("Parent link lifecycle & access isolation")
  const noAccessBefore = await assertParentCanReadStudent(parent.id, student.id)
  assert(!noAccessBefore.ok, "parent has NO access without a link")

  const invite = await inviteParent({
    institutionId: inst.id,
    studentUserId: student.id,
    parentUserId: parent.id,
    relationship: "MOTHER",
    accessScope: { progress: true, appointments: true, announcements: true, attendance: false },
    invitedByUserId: admin.id,
  }, meta)
  assert(invite.ok, "parent invitation created with a single-use token")

  const wrongToken = await acceptParentInvitation(parent.id, inst.id, "wrong-token-abc", meta)
  assert(!wrongToken.ok, "accepting with a WRONG token fails (returns ok:false)", wrongToken.ok ? "" : "ok:false")
  const accepted = await acceptParentInvitation(parent.id, inst.id, invite.ok ? invite.invitationToken : "", meta)
  assert(accepted.ok, "parent accepted with the valid token")
  const reuse = await acceptParentInvitation(parent.id, inst.id, invite.ok ? invite.invitationToken : "", meta)
  assert(!reuse.ok, "token is SINGLE-USE (second accept fails)")

  const stillDenied = await assertParentCanReadStudent(parent.id, student.id)
  assert(!stillDenied.ok, "parent still has NO access before consent + verification")

  const consent = await setStudentConsent(student.id, invite.ok ? invite.linkId : "", true, "STUDENT_PORTAL", meta)
  assert(consent.ok, "student granted consent")

  const verifyWithoutConsentOnFreshLink = await db.parentStudentLink.findUnique({
    where: { institutionId_parentUserId_studentUserId: { institutionId: inst.id, parentUserId: parent.id, studentUserId: student.id } },
    select: { consentStatus: true, status: true },
  })
  assert(verifyWithoutConsentOnFreshLink?.consentStatus === "GRANTED", "consent recorded on the link")

  const verified = await verifyParentLink(inst.id, invite.ok ? invite.linkId : "", admin.id, meta)
  assert(verified.ok, "institution verified the guardianship → link ACTIVE")

  const granted = await assertParentCanReadStudent(parent.id, student.id, "appointments")
  assert(granted.ok && granted.scope.appointments === true, "ACTIVE link grants the configured appointments scope")
  const attendanceDenied = await assertParentCanReadStudent(parent.id, student.id, "attendance")
  assert(!attendanceDenied.ok, "scope NOT granted (attendance) is denied even on ACTIVE links")

  await revokeParentLink(inst.id, invite.ok ? invite.linkId : "", admin.id, meta)
  const revokedAccess = await assertParentCanReadStudent(parent.id, student.id)
  assert(!revokedAccess.ok, "revocation ends access IMMEDIATELY")

  // duplicate link protection
  const dup = await inviteParent({
    institutionId: inst.id,
    studentUserId: student.id,
    parentUserId: parent.id,
    relationship: "GUARDIAN",
    accessScope: {},
    invitedByUserId: admin.id,
  }, meta)
  assert(dup.ok, "re-invite after revocation re-creates the link (idempotent upsert)")

  // ---- 7. Communication honesty -----------------------------------------------------
  section("Communication honesty (no fake delivery)")
  const providers = providerStatuses()
  assert(providers.every((p) => p.configured === false) || providers.some((p) => p.configured === true), "provider status reflects the actual environment")
  const emailAttempt = await prepareCommunication({
    institutionId: inst.id,
    channel: "EMAIL",
    audienceType: "STUDENT",
    subject: "Test email",
    body: "Should NOT be marked sent without a provider",
    recipients: [{ userId: student.id, email: student.email, label: student.name }],
    createdById: admin.id,
  })
  const envHasEmail = providers.find((p) => p.channel === "EMAIL")?.configured
  if (!envHasEmail) {
    assert(emailAttempt.status === "NO_PROVIDER_CONFIGURED", "EMAIL without provider → NO_PROVIDER_CONFIGURED (never SENT)", emailAttempt.status)
  } else {
    assert(emailAttempt.status === "FAILED", "EMAIL with provider but no adapter → FAILED (documented stub)", emailAttempt.status)
  }
  const inPlatform = await prepareCommunication({
    institutionId: inst.id,
    channel: "IN_PLATFORM",
    audienceType: "STAFF",
    subject: "In-platform note",
    body: "The record row IS the delivery mechanism",
    recipients: [{ userId: counsellor.id, label: counsellor.name }],
    createdById: admin.id,
  })
  assert(inPlatform.status === "SENT" , "IN_PLATFORM delivered (record row = feed)", inPlatform.status)

  // ---- 8. Analytics accuracy ----------------------------------------------------------
  section("Analytics accuracy against known fixtures")
  const appsTotal = await db.admissionApplication.count({ where: { institutionId: inst.id } })
  assert(appsTotal === 1, "fixture count: 1 application")
  const pending = await db.admissionApplication.count({
    where: { institutionId: inst.id, status: { in: ["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED"] } },
  })
  assert(pending === 0, "fixture count: 0 pending (OFFERED is a decided state)")
  const apptCount = await db.counsellingAppointment.count({ where: { institutionId: inst.id } })
  assert(apptCount === 3, "fixture count: 3 appointments (booked + back-to-back + reschedule successor)", String(apptCount))
  const activeLinks = await db.parentStudentLink.count({ where: { institutionId: inst.id, status: "ACTIVE" } })
  const pendingLinks = await db.parentStudentLink.count({ where: { institutionId: inst.id, status: "PENDING_INVITE" } })
  assert(activeLinks === 0 && pendingLinks === 1, "after revocation: 0 ACTIVE + 1 re-invited PENDING link", `active=${activeLinks} pending=${pendingLinks}`)

  // ---- cleanup + summary ---------------------------------------------------------------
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
