// ============================================================================
// Phase 8 — job handler registry
// Phase 9 (WP-3a) — tenant-scoped GUC handling
// ============================================================================
// Built-in handlers wire the job queue to functionality that ALREADY exists in
// the platform (Phase 5 billing sweeps, Phase 6 communications dispatch,
// Phase 8 retention pruning). No duplicate business logic is introduced.
//
// Honest scope note: "CRM follow-ups" and "admission reminders" are produced
// by the Phase 6 workflow engine + communications scheduler respectively;
// the queue provides the reliable execution shell (enqueue
// communications_dispatch per institution on a schedule) rather than
// re-implementing them.
//
// ----------------------------------------------------------------------------
// PHASE 9 (WP-3a) — HOW HANDLERS GET THEIR DATABASE SCOPE
// ----------------------------------------------------------------------------
// The runner (src/lib/jobs/runner.ts) wraps TENANT-scoped jobs (institutionId
// present) in a transaction with app.current_institution_id set and hands the
// transaction client to the handler as ctx.tx. PLATFORM-level jobs (billing_sweep,
// p9_maintenance, db_maintenance) run UNWRAPPED (ctx.tx === undefined) — the
// documented reasons live in the runner header; the one-line summary: db_maintenance
// runs VACUUM (illegal inside a transaction), and under the shipped ENABLE-only
// RLS posture the owner-connection exemption keeps unwrapped platform handlers
// correct until FORCE lands.
//
// Handler convention: `const dbc = ctx.tx ?? db` — tenant-owned queries go
// through ctx.tx (they then flow through the tenant GUC and satisfy the
// phase9 RLS policies on an enforced cluster); platform/catalogue queries
// (policy-free tables) may stay on db, but using dbc is equally correct and
// keeps the handler on a single connection.
//
// HONEST GAPS (tracked in docs/phase9-rls-status.md): calls into services
// (sweepExpiredSubscriptions, dispatchDueCommunications, prepareCommunication,
// getCommunicationConfig, brandingSnapshot, pruneExpiredPasswordResetTokens,
// runRenewalReminderScan) execute on the shared `db` client INSIDE those
// services — the GUC set for ctx.tx does not reach them. Under ENABLE-only
// production RLS the owner-connection exemption keeps them working; under
// FORCE those services must accept a transaction client (service-owner
// change, listed as an explicit prerequisite). enqueueJob calls stay on `db`
// even inside the handler transaction: a P2002 dedup hit aborts an open
// PostgreSQL transaction, and the dedup path is EXPECTED for scheduled
// reminder scans — keep dedupe writes in their own implicit transaction.
// ============================================================================

import type { Prisma, PrismaClient } from "@prisma/client"
import { db } from "@/lib/db"
import { registerJobHandler, enqueueJob } from "@/lib/jobs/runner"
import { sweepExpiredSubscriptions } from "@/lib/billing/subscriptions"
import { runRenewalReminderScan } from "@/lib/billing/notifications"
import {
  dispatchDueCommunications,
  getCommunicationConfig,
  prepareCommunication,
  brandingSnapshot,
  type Recipient,
} from "@/lib/crm/communications"
import { pruneExpiredPasswordResetTokens } from "@/lib/crm/transactional"
import { renderTransactionalTemplate } from "@/lib/tenant/email-templates"
import { INSTITUTION_SETTING_KEYS } from "@/lib/tenant/constants"

/** Any Prisma client able to run model queries (transaction client or root). */
type QueryClient = Prisma.TransactionClient | PrismaClient

// 1. Subscription renewal reminders + expiring subscription checks (Phase 5).
//    PLATFORM-level job (institutionId null => runner executes it unwrapped).
//    The sweep legitimately crosses tenants today; under FORCE it needs the
//    platform transaction + tx-threaded services (tracked prerequisite).
registerJobHandler("billing_sweep", async () => {
  const swept = await sweepExpiredSubscriptions()
  const reminders = await runRenewalReminderScan()
  return { swept: safeJson(swept), remindersCreated: safeJson(reminders) }
})

// 2. Scheduled communications dispatch + appointment reminders (Phase 6),
//    per institution. Honesty preserved by the underlying service: records
//    only claim "SENT" when a real provider dispatch actually happened.
//    TENANT-scoped: the runner sets the institution GUC for this handler's
//    transaction. dispatchDueCommunications is service-bound to `db` — the
//    tx-threading follow-up is tracked (see header).
registerJobHandler("communications_dispatch", async ({ institutionId }) => {
  if (!institutionId) throw new Error("communications_dispatch requires institutionId")
  const summary = await dispatchDueCommunications(institutionId)
  return { summary: safeJson(summary) }
})

// 3. Audit-log retention pruning (Phase 8 privacy operations). Per institution,
//    driven by the privacy.audit_retention_days InstitutionSetting. When the
//    setting is absent NOTHING is deleted (default: retain).
//    TENANT-scoped: both direct queries run on ctx.tx (tenant GUC) so the
//    setting read and the TenantAuditLog prune satisfy the RLS policies.
registerJobHandler("audit_retention_prune", async ({ institutionId, tx }) => {
  if (!institutionId) throw new Error("audit_retention_prune requires institutionId")
  const dbc = tx ?? db
  const setting = await dbc.institutionSetting.findUnique({
    where: { institutionId_key: { institutionId, key: INSTITUTION_SETTING_KEYS.PRIVACY_AUDIT_RETENTION_DAYS } },
  })
  if (!setting) return { pruned: 0, reason: "retention_not_configured" }
  const days = Number(setting.value)
  if (!Number.isFinite(days) || days < 90 || days > 3650) {
    return { pruned: 0, reason: "retention_value_out_of_range" }
  }
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  const res = await dbc.tenantAuditLog.deleteMany({
    where: { institutionId, createdAt: { lt: cutoff } },
  })
  return { pruned: res.count, cutoffDays: days }
})

// 4. Database maintenance (development/SQLite only — VACUUM). On production
//    PostgreSQL maintenance is delegated to the managed provider (Supabase);
//    this handler reports that honestly instead of pretending to run.
//    PLATFORM-level and intentionally UNWRAPPED: VACUUM cannot run inside a
//    transaction block on PostgreSQL or SQLite.
registerJobHandler("db_maintenance", async () => {
  const url = process.env.DATABASE_URL || ""
  if (!url.startsWith("file:")) {
    return { performed: false, reason: "managed_provider_maintenance" }
  }
  await db.$executeRawUnsafe("VACUUM;")
  return { performed: true, operation: "VACUUM" }
})

function safeJson(value: unknown): Record<string, unknown> {
  try {
    const parsed = JSON.parse(JSON.stringify(value ?? {}))
    return typeof parsed === "object" && parsed !== null ? parsed : {}
  } catch {
    return { note: "unserializable summary" }
  }
}

/** Convenience wrappers used by routes and operators. */
export function enqueueBillingSweep(runAt?: Date) {
  return enqueueJob({
    name: "billing_sweep",
    runAt,
    idempotencyKey: `billing_sweep:${(runAt ?? new Date()).toISOString().slice(0, 13)}`,
  })
}

export function enqueueCommunicationsDispatch(institutionId: string, runAt?: Date) {
  return enqueueJob({
    name: "communications_dispatch",
    institutionId,
    runAt,
    idempotencyKey: `comms:${institutionId}:${(runAt ?? new Date()).toISOString().slice(0, 13)}`,
  })
}

export function enqueueAuditRetentionPrune(institutionId: string, runAt?: Date) {
  return enqueueJob({
    name: "audit_retention_prune",
    institutionId,
    runAt,
    idempotencyKey: `retention:${institutionId}:${(runAt ?? new Date()).toISOString().slice(0, 10)}`,
  })
}

// ============================================================================
// Phase 9 — reminder + platform maintenance jobs
// ============================================================================
// All reminder/maintenance execution goes through the persistent job queue
// (platform_jobs) — never browser timers. Every path is IDEMPOTENT:
//   • scan jobs dedupe per institution per day via (name, idempotencyKey),
//   • per-entity sends dedupe via `appt-reminder:<appointmentId>:<dateKey>` /
//     deliveryLog.deliveryMarker record-existence checks, so a runner crash
//     between "sent" and "job marked SUCCEEDED" still cannot double-send.
//
// WP-3a scoping: appointment_reminders / appointment_reminder /
// assessment_reminders are TENANT-scoped (institutionId present) — direct
// queries run on ctx.tx through the tenant GUC. Their enqueueJob dedupe
// writes stay on `db` (P2002 inside an open PostgreSQL transaction would
// abort it — see header). p9_maintenance stays PLATFORM-level + unwrapped;
// moving it into withPlatformJobTx with tx-threaded services is the tracked
// FORCE prerequisite.
//
// Honest scoping notes:
//   • The CounsellingAppointment schema has NO "SCHEDULED" status — the real
//     vocabulary is REQUESTED | CONFIRMED | COMPLETED | CANCELLED | NO_SHOW |
//     RESCHEDULED. Upcoming-appointment reminders therefore scan REQUESTED +
//     CONFIRMED (an appointment that has not started yet), consistent with the
//     existing APPOINTMENT_APPROACHING workflow sweep.
//   • "Assigned tests" do not exist in the schema (only TestPurchase +
//     TestAttempt), so assessment reminders honestly cover PURCHASED tests
//     only and say so in the job result.
// ============================================================================

const APPOINTMENT_REMINDER_SCAN_LIMIT = 100
const ASSESSMENT_REMINDER_LIMIT = 100
const REMINDER_MARKER_SCAN_LIMIT = 300

function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** ISO-8601 week key, e.g. "2027-W01" — idempotency period for assessment reminders. */
function isoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const dayNum = (date.getUTCDay() + 6) % 7 // Mon=0
  date.setUTCDate(date.getUTCDate() - dayNum + 3) // nearest Thursday
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4))
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3)
  const week = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000))
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

function portalUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "https://app.educompass.com"
}

function meetingModeLabel(mode: string): string {
  switch (mode) {
    case "ONLINE": return "online"
    case "PHONE": return "by phone"
    default: return "in person"
  }
}

function formatAppointmentDate(start: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: timezone || "Asia/Kolkata",
    }).format(start)
  } catch {
    return start.toISOString()
  }
}

/**
 * Idempotency guard shared by reminder jobs: proves "a communication carrying
 * THIS deliveryMarker already exists for this institution since `since`" by
 * scanning a bounded window and matching the deliveryLog JSON client-side
 * (SQLite cannot query JSON columns server-side).
 * WP-3a: pass the handler's ctx.tx so the scan runs through the tenant GUC.
 */
async function reminderAlreadySent(
  marker: string,
  opts: { institutionId: string; audienceType?: string; since: Date },
  client: QueryClient = db,
): Promise<boolean> {
  const candidates = await client.communicationRecord.findMany({
    where: {
      institutionId: opts.institutionId,
      ...(opts.audienceType ? { audienceType: opts.audienceType } : {}),
      createdAt: { gte: opts.since },
    },
    select: { id: true, deliveryLog: true },
    orderBy: { createdAt: "desc" },
    take: REMINDER_MARKER_SCAN_LIMIT,
  })
  return candidates.some((c) => {
    try {
      const log = JSON.parse(c.deliveryLog ?? "{}") as { deliveryMarker?: string }
      return log.deliveryMarker === marker
    } catch {
      return false
    }
  })
}

// ---- 5. Appointment reminders (scan → per-appointment send) ------------------

registerJobHandler("appointment_reminders", async ({ institutionId, payload, tx }) => {
  const instId = (typeof payload.institutionId === "string" && payload.institutionId) || institutionId
  if (!instId) throw new Error("appointment_reminders requires institutionId")
  const dbc = tx ?? db // tenant GUC transaction client (tenant-scoped job)

  const config = await getCommunicationConfig(instId)
  const now = new Date()
  const until = new Date(now.getTime() + config.reminderHoursAhead * 3600_000)
  const dateKey = utcDateKey(now)

  // Schema vocabulary (see header note): there is no SCHEDULED status —
  // upcoming means REQUESTED or CONFIRMED.
  const appointments = await dbc.counsellingAppointment.findMany({
    where: {
      institutionId: instId,
      status: { in: ["REQUESTED", "CONFIRMED"] },
      scheduledStart: { gte: now, lte: until },
    },
    select: { id: true },
    orderBy: { scheduledStart: "asc" },
    take: APPOINTMENT_REMINDER_SCAN_LIMIT,
  })

  let enqueued = 0
  let duplicates = 0
  for (const appt of appointments) {
    // Dedupe enqueue stays on `db`: a P2002 dedup hit inside THIS open
    // transaction would abort it on PostgreSQL (expected, normal path).
    const job = await enqueueJob({
      name: "appointment_reminder",
      institutionId: instId,
      payload: { institutionId: instId, appointmentId: appt.id, dateKey },
      runAt: now,
      idempotencyKey: `appt-reminder:${appt.id}:${dateKey}`,
      maxAttempts: 3,
    })
    if (job) enqueued += 1
    else duplicates += 1
  }

  return {
    institutionId: instId,
    reminderHoursAhead: config.reminderHoursAhead,
    appointmentsDue: appointments.length,
    enqueued,
    duplicates,
    dateKey,
  }
})

registerJobHandler("appointment_reminder", async ({ payload, tx }) => {
  const instId = typeof payload.institutionId === "string" ? payload.institutionId : ""
  const appointmentId = typeof payload.appointmentId === "string" ? payload.appointmentId : ""
  const dateKey = typeof payload.dateKey === "string" ? payload.dateKey : utcDateKey(new Date())
  if (!instId || !appointmentId) throw new Error("appointment_reminder requires payload.institutionId + payload.appointmentId")
  const dbc = tx ?? db // tenant GUC transaction client (tenant-scoped job)

  const marker = `appt-reminder:${appointmentId}:${dateKey}`

  // Belt-and-braces idempotency (primary guard: the platform_jobs unique key).
  // Survives a runner crash between "record created" and "job marked done".
  if (await reminderAlreadySent(marker, { institutionId: instId, audienceType: "APPOINTMENT", since: startOfUtcDay(new Date()) }, dbc)) {
    return { appointmentId, dateKey, skipped: "reminder_already_sent" }
  }

  const appointment = await dbc.counsellingAppointment.findUnique({
    where: { id: appointmentId },
    include: {
      counsellor: { select: { id: true, name: true, email: true, phone: true } },
      student: { select: { id: true, name: true, email: true, phone: true } },
    },
  })
  if (!appointment || appointment.institutionId !== instId) {
    return { appointmentId, dateKey, skipped: "appointment_not_found" }
  }
  if (!["REQUESTED", "CONFIRMED"].includes(appointment.status) || appointment.scheduledStart.getTime() <= Date.now()) {
    return { appointmentId, dateKey, skipped: "appointment_no_longer_upcoming" }
  }

  const recipients: Recipient[] = []
  if (appointment.student) {
    recipients.push({
      userId: appointment.student.id,
      email: appointment.student.email,
      phone: appointment.student.phone ?? null,
      label: `Student: ${appointment.student.name}`,
    })
  }
  recipients.push({
    userId: appointment.counsellor.id,
    email: appointment.counsellor.email,
    phone: appointment.counsellor.phone ?? null,
    label: `Counsellor: ${appointment.counsellor.name}`,
  })

  const brand = await brandingSnapshot(instId)
  const appointmentDate = formatAppointmentDate(appointment.scheduledStart, appointment.timezone)
  const rendered = renderTransactionalTemplate("APPOINTMENT_REMINDER", brand, {
    studentName: appointment.student?.name ?? "there",
    institutionName: brand.institutionName,
    appointmentTitle: appointment.title,
    appointmentDate,
    counsellorName: appointment.counsellor.name,
    meetingMode: meetingModeLabel(appointment.meetingMode),
    locationOrLink: appointment.locationOrLink ?? "",
    portalUrl: portalUrl(),
  })

  const config = await getCommunicationConfig(instId)
  const created: Array<{ id: string; channel: string; status: string }> = []

  // IN_PLATFORM always works — the record row IS the delivery.
  const inPlatform = await prepareCommunication({
    institutionId: instId,
    channel: "IN_PLATFORM",
    audienceType: "APPOINTMENT",
    subject: rendered.subject,
    body: rendered.text,
    recipients,
    scheduledFor: null,
    relatedStudentUserId: appointment.studentUserId ?? null,
    createdById: "system",
    templateKey: "APPOINTMENT_REMINDER",
    deliveryMarker: marker,
  })
  created.push({ id: inPlatform.id, channel: "IN_PLATFORM", status: inPlatform.status })

  // EMAIL / SMS / WHATSAPP follow the honest provider + institution-config
  // status: only attempted when sendable (available AND institution-enabled).
  const emailRecipients = recipients.filter((r) => (r.email ?? "").trim())
  if (config.email.sendable && emailRecipients.length > 0) {
    const emailRec = await prepareCommunication({
      institutionId: instId,
      channel: "EMAIL",
      audienceType: "APPOINTMENT",
      subject: rendered.subject,
      body: rendered.text,
      recipients: emailRecipients,
      scheduledFor: null,
      relatedStudentUserId: appointment.studentUserId ?? null,
      createdById: "system",
      templateKey: "APPOINTMENT_REMINDER",
      deliveryMarker: marker,
    })
    created.push({ id: emailRec.id, channel: "EMAIL", status: emailRec.status })
  }
  const phoneRecipients = recipients.filter((r) => (r.phone ?? "").trim())
  if (config.sms.sendable && phoneRecipients.length > 0) {
    const smsRec = await prepareCommunication({
      institutionId: instId,
      channel: "SMS",
      audienceType: "APPOINTMENT",
      subject: rendered.subject,
      body: rendered.text,
      recipients: phoneRecipients,
      scheduledFor: null,
      relatedStudentUserId: appointment.studentUserId ?? null,
      createdById: "system",
      templateKey: "APPOINTMENT_REMINDER",
      deliveryMarker: marker,
    })
    created.push({ id: smsRec.id, channel: "SMS", status: smsRec.status })
  }
  if (config.whatsapp.sendable && phoneRecipients.length > 0) {
    const waRec = await prepareCommunication({
      institutionId: instId,
      channel: "WHATSAPP",
      audienceType: "APPOINTMENT",
      subject: rendered.subject,
      body: rendered.text,
      recipients: phoneRecipients,
      scheduledFor: null,
      relatedStudentUserId: appointment.studentUserId ?? null,
      createdById: "system",
      templateKey: "APPOINTMENT_REMINDER",
      deliveryMarker: marker,
    })
    created.push({ id: waRec.id, channel: "WHATSAPP", status: waRec.status })
  }

  return { appointmentId, dateKey, created }
})

// ---- 6. Assessment reminders --------------------------------------------------

/** Purchases older than this many days without a completed attempt get one weekly reminder. */
const ASSESSMENT_REMINDER_AFTER_DAYS = 7

registerJobHandler("assessment_reminders", async ({ institutionId, payload, tx }) => {
  const instId = (typeof payload.institutionId === "string" && payload.institutionId) || institutionId
  if (!instId) throw new Error("assessment_reminders requires institutionId")
  const dbc = tx ?? db // tenant GUC transaction client (tenant-scoped job)

  const afterDaysRaw = Number(payload.afterDays)
  const afterDays =
    Number.isFinite(afterDaysRaw) && afterDaysRaw >= 1 && afterDaysRaw <= 365
      ? Math.round(afterDaysRaw)
      : ASSESSMENT_REMINDER_AFTER_DAYS

  const now = new Date()
  const cutoff = new Date(now.getTime() - afterDays * 24 * 3600_000)
  const weekKey = isoWeekKey(now)
  const weekStart = startOfUtcDay(now)
  weekStart.setUTCDate(weekStart.getUTCDate() - ((now.getUTCDay() + 6) % 7)) // Monday of this ISO week

  // Tenant-owned membership scan — through the tenant GUC.
  const members = await dbc.tenantMembership.findMany({
    where: { institutionId: instId, status: "ACTIVE", roleKey: "STUDENT" },
    select: { userId: true },
    take: 500,
  })
  const userIds = members.map((m) => m.userId)
  if (userIds.length === 0) {
    return { institutionId: instId, afterDays, weekKey, remindersCreated: 0, reason: "no_active_students" }
  }

  // TestPurchase / TestAttempt are Phase 1 user-owned tables WITHOUT an
  // institutionId column — policy-free platform data; same client for
  // connection economy (dbc), scoping comes from the membership userIds.
  const purchases = await dbc.testPurchase.findMany({
    where: {
      userId: { in: userIds },
      paymentStatus: "PAID",
      purchasedAt: { lte: cutoff },
    },
    include: {
      test: { select: { id: true, name: true } },
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
    orderBy: { purchasedAt: "asc" },
    take: ASSESSMENT_REMINDER_LIMIT * 2,
  })

  // Honest scope note: "assigned tests" are not representable in the schema
  // (no assignment model exists) — only PAID TestPurchases drive reminders.
  const attempts = await dbc.testAttempt.findMany({
    where: { userId: { in: userIds }, testId: { in: [...new Set(purchases.map((p) => p.testId))] } },
    select: { userId: true, testId: true, status: true },
    take: 2000,
  })
  const attempted = new Set(attempts.map((a) => `${a.userId}:${a.testId}`))

  const brand = await brandingSnapshot(instId)
  const candidates = purchases
    .filter((p) => !attempted.has(`${p.userId}:${p.testId}`))
    .slice(0, ASSESSMENT_REMINDER_LIMIT)

  let created = 0
  let duplicates = 0
  const details: Array<{ userId: string; testId: string; status: string }> = []

  for (const p of candidates) {
    const marker = `asmt-reminder:${p.userId}:${p.testId}:${weekKey}`
    if (await reminderAlreadySent(marker, { institutionId: instId, audienceType: "STUDENT", since: weekStart }, dbc)) {
      duplicates += 1
      continue
    }

    const daysPending = Math.max(1, Math.floor((now.getTime() - p.purchasedAt.getTime()) / (24 * 3600_000)))
    const rendered = renderTransactionalTemplate("ASSESSMENT_REMINDER", brand, {
      studentName: p.user.name,
      assessmentName: p.test.name,
      institutionName: brand.institutionName,
      daysPending,
      portalUrl: portalUrl(),
    })

    const recipients: Recipient[] = [
      { userId: p.userId, email: p.user.email, phone: p.user.phone ?? null, label: `Student: ${p.user.name}` },
    ]
    const rec = await prepareCommunication({
      institutionId: instId,
      channel: "IN_PLATFORM",
      audienceType: "STUDENT",
      subject: rendered.subject,
      body: rendered.text,
      recipients,
      scheduledFor: null,
      relatedStudentUserId: p.userId,
      createdById: "system",
      templateKey: "ASSESSMENT_REMINDER",
      deliveryMarker: marker,
    })
    created += 1
    details.push({ userId: p.userId, testId: p.testId, status: rec.status })
  }

  return {
    institutionId: instId,
    afterDays,
    weekKey,
    purchasesScanned: purchases.length,
    remindersCreated: created,
    duplicates,
    details,
  }
})

// ---- 7. Platform maintenance (daily sweep) --------------------------------------
// PLATFORM-level job — the runner executes it UNWRAPPED (no GUC, ctx.tx ===
// undefined): db_maintenance (VACUUM) forbids a blanket platform transaction,
// and under ENABLE-only RLS the owner-connection exemption keeps the
// cross-institution scans below working. Under FORCE this handler MUST move
// into withPlatformJobTx with tx-threaded services (dispatchDueCommunications,
// pruneExpiredPasswordResetTokens) — tracked prerequisite in
// docs/phase9-rls-status.md; until then its cross-tenant queries are correct
// only because of the owner exemption. Honesty first.

registerJobHandler("p9_maintenance", async () => {
  // (a) Dispatch due scheduled/queued communications across institutions.
  //     Bounded: at most 50 institutions per tick; each institution's sweep is
  //     itself bounded by dispatchDueCommunications.
  const dispatchable = await db.communicationRecord.findMany({
    where: {
      OR: [
        { status: "QUEUED" },
        { status: "SCHEDULED", scheduledFor: { lte: new Date() } },
        { status: { in: ["FAILED", "PARTIALLY_SENT"] } },
      ],
    },
    distinct: ["institutionId"],
    select: { institutionId: true },
    take: 50,
  })
  const dispatchOutcomes: Array<{ institutionId: string; dispatched: number; statuses: Array<{ id: string; status: string }> }> = []
  for (const row of dispatchable) {
    const outcomes = await dispatchDueCommunications(row.institutionId)
    dispatchOutcomes.push({ institutionId: row.institutionId, dispatched: outcomes.length, statuses: outcomes })
  }

  // (b) Prune expired password-recovery tokens (Phase 9 security completion).
  const prunedTokens = await pruneExpiredPasswordResetTokens()

  // (c) Enqueue the billing sweep — idempotent per hour via enqueueBillingSweep's
  //     (name, idempotencyKey) uniqueness; null = already scheduled/ran.
  const billingSweep = await enqueueBillingSweep()

  return {
    institutionsWithDueCommunications: dispatchable.length,
    dispatchOutcomes,
    prunedPasswordResetTokens: prunedTokens,
    billingSweepEnqueued: billingSweep ? billingSweep.id : null,
  }
})

/** Enqueue the per-institution appointment-reminder scan (idempotent per day). */
export function enqueueAppointmentReminders(institutionId: string, runAt?: Date) {
  return enqueueJob({
    name: "appointment_reminders",
    institutionId,
    payload: { institutionId },
    runAt,
    idempotencyKey: `appt-reminders-scan:${institutionId}:${utcDateKey(runAt ?? new Date())}`,
  })
}

/** Enqueue the per-institution assessment-reminder scan (idempotent per day). */
export function enqueueAssessmentReminders(institutionId: string, runAt?: Date) {
  return enqueueJob({
    name: "assessment_reminders",
    institutionId,
    payload: { institutionId },
    runAt,
    idempotencyKey: `asmt-reminders-scan:${institutionId}:${utcDateKey(runAt ?? new Date())}`,
  })
}

/** Enqueue the platform-level daily maintenance sweep (idempotent per day). */
export function enqueueP9Maintenance(runAt?: Date) {
  return enqueueJob({
    name: "p9_maintenance",
    institutionId: null,
    runAt,
    idempotencyKey: `p9_maintenance:${utcDateKey(runAt ?? new Date())}`,
  })
}
