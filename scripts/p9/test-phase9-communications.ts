// ============================================================================
// PHASE 9 (WP-7) — Communication provider test suite (DB-level, deterministic)
// ============================================================================
// Run (pin the worktree dev DB — the shell may export a conflicting
// DATABASE_URL):
//   DATABASE_URL=file:/home/z/my-project/.p9-worktree/.wp7-comms/db/dev-wp.db \
//     npx tsx scripts/p9/test-phase9-communications.ts
//
// Covers (real counts printed at the end):
//   §A providerStatuses honesty — no env → NOT configured (EMAIL/SMS/WHATSAPP);
//      in-process fake RESEND_API_KEY → configured RESEND; SMTP precedence;
//      WHATSAPP likewise (partial creds → not configured).
//   §B RESEND adapter contract test vs a LOCAL node:http mock — POST path,
//      Authorization header, JSON body (from/to/subject/text/html) asserted;
//      every request provably hit 127.0.0.1 (live network: zero).
//   §C WhatsApp (Meta Cloud API) contract test vs a local Graph-API mock —
//      path /v19.0/<PHONE_ID>/messages, bearer header, message payload; error
//      path sanitized (no token material in stored text).
//   §D sanitizeProviderError — Bearer / key / sk- / long-hex redaction.
//   §E getCommunicationConfig — env availability × institution flags,
//      absence=enabled, reminder-hours clamp, email-provider preference.
//   §F dispatch sweep honesty — queued EMAIL unconfigured → terminal
//      NO_PROVIDER_CONFIGURED (no retry); mocked provider → SENT with
//      providerMessageId; second sweep does NOT re-send (mock hit count);
//      retry backoff 1h/6h/24h with max 4 attempts (attemptCount +
//      nextAttemptAt asserted; not eligible before nextAttemptAt);
//      PARTIALLY_SENT recovery without re-sending DELIVERED recipients;
//      institution-disabled channel → terminal FAILED with the documented
//      reason.
//   §G appointment_reminders job → IN_PLATFORM communication with the
//      deliveryMarker; idempotent re-run creates NO duplicate.
//   §H assessment_reminders job → one IN_PLATFORM reminder per
//      (student, test, ISO-week); idempotent re-run.
//   §I p9_maintenance — prunes expired PasswordResetToken fixtures, enqueues
//      billing_sweep idempotently, sweeps due communications.
//   §J transactional templates — all six render with branding fields, no
//      leftover {{placeholders}}, values fully escaped.
//   §K billing hook — recordSubscriptionNotification writes the honest email
//      outcome onto the SubscriptionNotification row (NO_PROVIDER_CONFIGURED
//      without a provider; SENT + providerMessageId against the mock;
//      PAYMENT_RECEIPT mapping for PAYMENT_SUCCESSFUL; no double-send).
//
// Fixtures are self-cleaning (institution code WP7-COMMS, users @p9-wp7.example).
//
// HONEST SQLite NOTE: the runner wraps tenant-scoped jobs in a transaction,
// and rollback-journal SQLite serialises cross-connection writes (the handlers
// call enqueueJob/prepareCommunication on the shared `db` client by design —
// the documented WP-3a gap). On SQLite these suite jobs are therefore
// enqueued PLATFORM-level (payload.institutionId carries the tenant; the
// handler reads it first) and the per-appointment child job is flipped to
// platform-level before its tick. The tenant-GUC path is exercised on
// PostgreSQL by scripts/p9/test-phase9-rls.ts (WP-3a).
// ============================================================================
import * as http from "node:http"
import { AddressInfo } from "node:net"
import { PrismaClient } from "@prisma/client"

import {
  providerStatuses,
  prepareCommunication,
  dispatchDueCommunications,
  getCommunicationConfig,
  sendEmailViaResend,
  sendWhatsappViaMeta,
  sanitizeProviderError,
  parseDeliveryLog,
  type DeliveryLog,
} from "../../src/lib/crm/communications"
import { sendTransactionalEmail } from "../../src/lib/crm/transactional"
import { enqueueJob, runDueJobs } from "../../src/lib/jobs/runner"
import "../../src/lib/jobs/handlers" // register built-in handlers
import {
  TRANSACTIONAL_TEMPLATE_KEYS,
  TRANSACTIONAL_TEMPLATES,
  renderTransactionalTemplate,
} from "../../src/lib/tenant/email-templates"
import { recordSubscriptionNotification } from "../../src/lib/billing/notifications"
import { INSTITUTION_SETTING_KEYS } from "../../src/lib/tenant/constants"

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

// ----------------------------------------------------------------------------
// Environment hygiene — provider env vars are snapshotted, wiped for the
// honesty sections, overridden per contract test, and restored at the end.
// ----------------------------------------------------------------------------
const PROVIDER_ENV_KEYS = [
  "RESEND_API_KEY", "RESEND_BASE_URL",
  "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM_ADDRESS",
  "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER", "TWILIO_API_BASE_URL",
  "MSG91_AUTH_KEY", "MSG91_SENDER_ID", "MSG91_BASE_URL", "MSG91_COUNTRY", "MSG91_ROUTE",
  "WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_GRAPH_BASE_URL", "WHATSAPP_API_VERSION",
] as const

const envBackup = new Map<string, string | undefined>()
function remember(k: string) {
  if (!envBackup.has(k)) envBackup.set(k, process.env[k])
}
function setEnv(k: string, v: string) {
  remember(k)
  process.env[k] = v
}
function delEnv(k: string) {
  remember(k)
  delete process.env[k]
}
function clearProviderEnv() {
  for (const k of PROVIDER_ENV_KEYS) delEnv(k)
}
function restoreEnv() {
  for (const [k, v] of envBackup) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  envBackup.clear()
}

// ----------------------------------------------------------------------------
// Local node:http mock — records every request (method, path, headers, body).
// All adapter traffic in this suite is asserted to land on 127.0.0.1.
// ----------------------------------------------------------------------------
type RecordedRequest = { method: string; path: string; host: string | undefined; headers: http.IncomingHttpHeaders; body: string }
type MockResponder = (req: http.IncomingMessage, body: string) => { status: number; payload: unknown; contentType?: string }
type Mock = { requests: RecordedRequest[]; baseUrl: string; close: () => Promise<void> }

async function startMock(responder: MockResponder): Promise<Mock> {
  const requests: RecordedRequest[] = []
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on("data", (c: Buffer) => chunks.push(c))
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8")
      requests.push({
        method: req.method ?? "",
        path: req.url ?? "",
        host: req.headers.host,
        headers: req.headers,
        body,
      })
      const r = responder(req, body)
      const payload = typeof r.payload === "string" ? r.payload : JSON.stringify(r.payload)
      res.writeHead(r.status, { "Content-Type": r.contentType ?? "application/json" })
      res.end(payload)
    })
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const port = (server.address() as AddressInfo).port
  return {
    requests,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve, reject) => server.close(() => resolve())),
  }
}

// ----------------------------------------------------------------------------
// Foreign-job suspension — runDueJobs scans the WHOLE queue; dev-DB jobs that
// belong to other suites/operators are pushed 30 days out and restored after.
// ----------------------------------------------------------------------------
let suspended: Array<{ id: string; runAt: Date }> = []
const myJobIds = new Set<string>()

async function suspendForeignJobs() {
  const due = await db.platformJob.findMany({
    where: { status: "PENDING", runAt: { lte: new Date() } },
    select: { id: true, runAt: true },
  })
  const foreign = due.filter((j) => !myJobIds.has(j.id))
  suspended = foreign
  for (const j of foreign) {
    await db.platformJob.update({ where: { id: j.id }, data: { runAt: new Date(Date.now() + 30 * 24 * 3600 * 1000) } })
  }
}

async function restoreForeignJobs() {
  for (const j of suspended) {
    await db.platformJob.update({ where: { id: j.id }, data: { runAt: j.runAt } })
  }
  suspended = []
}

// ----------------------------------------------------------------------------
// Fixtures — self-cleaning (@p9-wp7.example / WP7-COMMS)
// ----------------------------------------------------------------------------
const DOMAIN = "@p9-wp7.example"
const INST_CODE = "WP7-COMMS"
const INST_NAME = "WP7 Comms Suite Institution"
const SUITE_START = new Date()

async function cleanup() {
  const inst = await db.institution.findUnique({ where: { code: INST_CODE }, select: { id: true } })
  if (inst) await db.institution.delete({ where: { id: inst.id } }) // cascades comms/settings/memberships/appointments/notifications/jobs
  await db.user.deleteMany({ where: { email: { endsWith: DOMAIN } } })
  await db.psychometricTest.deleteMany({ where: { name: { startsWith: "WP7" } } })
  await db.platformJob.deleteMany({
    where: {
      OR: [
        { idempotencyKey: { startsWith: "wp7" } },
        { name: { in: ["appointment_reminders", "appointment_reminder", "assessment_reminders", "p9_maintenance", "billing_sweep"] }, createdAt: { gte: SUITE_START } },
      ],
    },
  })
}

async function main() {
  console.log("— Phase 9 (WP-7) communication provider suite —")
  await cleanup() // idempotent pre-clean (rerun after a crashed attempt)
  clearProviderEnv()

  // ---- fixture institution + users -------------------------------------------
  const inst = await db.institution.create({
    data: { code: INST_CODE, name: INST_NAME, type: "EDUCATION_CONSULTANT", status: "ACTIVE", email: `admin${DOMAIN}` },
  })
  const admin = await db.user.create({ data: { email: `admin${DOMAIN}`, name: "WP7 Admin", password: "x", role: "ADMIN" } })
  const counsellor = await db.user.create({ data: { email: `counsellor${DOMAIN}`, name: "WP7 Counsellor", password: "x", role: "COUNSELLOR", phone: "+919000000002" } })
  const student = await db.user.create({ data: { email: `student${DOMAIN}`, name: "WP7 Student", password: "x", role: "STUDENT", phone: "+919000000001" } })
  await db.tenantMembership.createMany({
    data: [
      { userId: counsellor.id, institutionId: inst.id, roleKey: "COUNSELLOR", status: "ACTIVE" },
      { userId: student.id, institutionId: inst.id, roleKey: "STUDENT", status: "ACTIVE" },
    ],
  })

  // ==== §A providerStatuses honesty ===========================================
  section("A. providerStatuses honesty (real environment inspection)")
  {
    let statuses = providerStatuses()
    assert(statuses.map((s) => s.channel).sort().join(",") === "EMAIL,SMS,WHATSAPP", "three channels reported incl. WHATSAPP", statuses.map((s) => s.channel).join(","))
    assert(statuses.every((s) => s.configured === false && s.provider === null), "no env credentials → every channel NOT configured")

    setEnv("RESEND_API_KEY", "re_wp7_fake_key_in_process")
    statuses = providerStatuses()
    const email = statuses.find((s) => s.channel === "EMAIL")!
    assert(email.configured === true && email.provider === "RESEND", "in-process RESEND_API_KEY → EMAIL configured via RESEND", JSON.stringify(email))

    setEnv("SMTP_HOST", "smtp.p9-wp7.example")
    setEnv("SMTP_PORT", "587")
    setEnv("SMTP_USER", "wp7")
    setEnv("SMTP_PASS", "wp7-secret")
    statuses = providerStatuses()
    assert(statuses.find((s) => s.channel === "EMAIL")!.provider === "SMTP", "SMTP wins over RESEND when both configured")

    setEnv("WHATSAPP_TOKEN", "EAAG-wp7-test-token")
    setEnv("WHATSAPP_PHONE_NUMBER_ID", "123456789012345")
    statuses = providerStatuses()
    const wa = statuses.find((s) => s.channel === "WHATSAPP")!
    assert(wa.configured === true && wa.provider === "META", "WHATSAPP_TOKEN + PHONE_NUMBER_ID → WHATSAPP configured via META", JSON.stringify(wa))

    delEnv("WHATSAPP_PHONE_NUMBER_ID")
    statuses = providerStatuses()
    assert(statuses.find((s) => s.channel === "WHATSAPP")!.configured === false, "partial WHATSAPP creds → NOT configured (honest)")

    delEnv("RESEND_API_KEY")
    assert(providerStatuses().find((s) => s.channel === "EMAIL")!.provider === "SMTP", "RESEND removed → still SMTP via SMTP_* vars")
    clearProviderEnv()
  }

  // ==== §B RESEND adapter contract (local mock, zero live network) ============
  section("B. RESEND adapter contract vs local node:http mock")
  {
    const mock = await startMock(() => ({ status: 200, payload: { id: "res-wp7-mock-1" } }))
    setEnv("RESEND_BASE_URL", mock.baseUrl)
    setEnv("RESEND_API_KEY", "re_wp7_contract_key")
    setEnv("EMAIL_FROM_ADDRESS", "WP7 Sender <wp7-sender@p9-wp7.example>")

    const result = await sendEmailViaResend({
      to: `student${DOMAIN}`,
      subject: "WP7 contract test",
      text: "plain body",
      html: "<p>html body</p>",
    })
    assert(result.ok === true && result.providerMessageId === "res-wp7-mock-1", "RESEND adapter maps the provider id", JSON.stringify(result))
    assert(mock.requests.length === 1, "exactly one request hit the local mock")
    const req = mock.requests[0]
    assert(req.method === "POST" && req.path === "/emails", "POST path /emails", `${req.method} ${req.path}`)
    assert((req.headers.authorization ?? "") === "Bearer re_wp7_contract_key", "Authorization: Bearer <key> header")
    assert((req.headers.host ?? "").startsWith("127.0.0.1:"), "request host is loopback (live network: zero)")
    const body = JSON.parse(req.body)
    assert(body.from === "WP7 Sender <wp7-sender@p9-wp7.example>", "from honours EMAIL_FROM_ADDRESS", body.from)
    assert(Array.isArray(body.to) && body.to[0] === `student${DOMAIN}`, "to is the recipient array")
    assert(body.subject === "WP7 contract test" && body.text === "plain body" && body.html === "<p>html body</p>", "subject/text/html carried in the JSON body")

    delEnv("EMAIL_FROM_ADDRESS")
    await sendEmailViaResend({ to: `student${DOMAIN}`, subject: "fallback", text: "x" })
    assert(JSON.parse(mock.requests[1].body).from === "EduCompass <onboarding@resend.dev>", "documented fallback sender EduCompass <onboarding@resend.dev>", mock.requests[1].body)

    await mock.close()
    clearProviderEnv()
  }

  // ==== §C WhatsApp (Meta Cloud API) contract =================================
  section("C. WhatsApp Meta Cloud API contract vs local Graph mock")
  {
    const mock = await startMock((req) =>
      (req.headers.authorization ?? "").includes("EAAG-wp7-test-token")
        ? { status: 200, payload: { messaging_product: "whatsapp", contacts: [{ input: "+919000000001", wa_id: "919000000001" }], messages: [{ id: "wamid.wp7mock1" }] } }
        : { status: 401, payload: { error: { message: "Invalid OAuth access token", type: "OAuthException", fbtraceId: "AbCdEf" } } },
    )
    setEnv("WHATSAPP_GRAPH_BASE_URL", mock.baseUrl)
    setEnv("WHATSAPP_TOKEN", "EAAG-wp7-test-token")
    setEnv("WHATSAPP_PHONE_NUMBER_ID", "123456789012345")
    delete process.env.WHATSAPP_API_VERSION

    const ok = await sendWhatsappViaMeta({ to: "+91 90000 00001", body: "WP7 WhatsApp contract test" })
    assert(ok.ok === true && ok.providerMessageId === "wamid.wp7mock1", "WhatsApp adapter maps messages[0].id", JSON.stringify(ok))
    const req = mock.requests[0]
    assert(req.method === "POST" && req.path === "/v19.0/123456789012345/messages", "POST /v19.0/<PHONE_NUMBER_ID>/messages", `${req.method} ${req.path}`)
    assert((req.headers.authorization ?? "") === "Bearer EAAG-wp7-test-token", "Authorization: Bearer <token>")
    assert((req.headers.host ?? "").startsWith("127.0.0.1:"), "request host is loopback (live network: zero)")
    const body = JSON.parse(req.body)
    assert(body.messaging_product === "whatsapp" && body.type === "text", "messaging_product + type in payload")
    assert(body.to === "919000000001", "recipient normalised to digits", body.to)
    assert(body.text?.body === "WP7 WhatsApp contract test", "text body carried")

    const bad = await sendWhatsappViaMeta({ to: "+919000000001", body: "nope" })
    setEnv("WHATSAPP_TOKEN", "EAAG-wp7-wrong-token")
    const bad2 = await sendWhatsappViaMeta({ to: "+919000000001", body: "nope" })
    assert(bad2.ok === false, "401 from Graph → ok=false")
    assert((bad2.error ?? "").startsWith("HTTP 401"), "sanitized error carries the status", bad2.error ?? "")
    assert(!(bad2.error ?? "").includes("EAAG-wp7-wrong-token") && !(bad2.error ?? "").includes("Bearer EAAG"), "no token material in stored error text", bad2.error ?? "")
    void bad

    await mock.close()
    clearProviderEnv()
  }

  // ==== §D sanitizeProviderError ==============================================
  section("D. Provider error sanitization")
  {
    const raw = 'fetch failed: POST https://api/x Authorization: Bearer abc.def.ghi authkey=1234567890abcdef sk-live-wp7secret deadbeefdeadbeefdeadbeefdeadbeef'
    const clean = sanitizeProviderError(raw)
    assert(!clean.includes("abc.def.ghi") && clean.includes("Bearer [redacted]"), "Bearer token redacted", clean)
    assert(!clean.includes("1234567890abcdef"), "authkey value redacted", clean)
    assert(!clean.includes("sk-live-wp7secret"), "sk- key redacted", clean)
    assert(!/deadbeef/i.test(clean), "long hex secret redacted", clean)
    assert(sanitizeProviderError("x".repeat(1000)).length <= 400, "errors capped at 400 chars")
  }

  // ==== §E getCommunicationConfig =============================================
  section("E. getCommunicationConfig (env × institution flags)")
  {
    const cfg = await getCommunicationConfig(inst.id)
    assert(cfg.email.available === false && cfg.email.enabled === true && cfg.email.sendable === false, "no env + no settings → email unavailable but ENABLED (absence=enabled)")
    assert(cfg.reminderHoursAhead === 24, "reminder window defaults to 24h", String(cfg.reminderHoursAhead))
    assert(cfg.whatsapp.available === false && cfg.whatsapp.sendable === false, "whatsapp unavailable without creds")

    setEnv("RESEND_API_KEY", "re_wp7_cfg")
    const cfg2 = await getCommunicationConfig(inst.id)
    assert(cfg2.email.available === true && cfg2.email.provider === "RESEND" && cfg2.email.sendable === true, "credentials → email sendable")

    await db.institutionSetting.create({ data: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_EMAIL_ENABLED, value: "false" } })
    const cfg3 = await getCommunicationConfig(inst.id)
    assert(cfg3.email.sendable === false && cfg3.email.enabled === false, "institution flag disables the channel")
    assert(cfg3.email.disabledReason === "EMAIL channel disabled in institution communication settings", "documented disabled reason", cfg3.email.disabledReason ?? "")
    await db.institutionSetting.delete({ where: { institutionId_key: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_EMAIL_ENABLED } } })

    await db.institutionSetting.create({ data: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_REMINDER_HOURS_AHEAD, value: "72" } })
    assert((await getCommunicationConfig(inst.id)).reminderHoursAhead === 72, "comm.reminder_hours_ahead=72 honoured")
    await db.institutionSetting.update({ where: { institutionId_key: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_REMINDER_HOURS_AHEAD } }, data: { value: "9999" } })
    assert((await getCommunicationConfig(inst.id)).reminderHoursAhead === 168, "reminder window clamped to 168")
    await db.institutionSetting.update({ where: { institutionId_key: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_REMINDER_HOURS_AHEAD } }, data: { value: "0" } })
    assert((await getCommunicationConfig(inst.id)).reminderHoursAhead === 1, "reminder window clamped to 1")
    await db.institutionSetting.delete({ where: { institutionId_key: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_REMINDER_HOURS_AHEAD } } })

    setEnv("SMTP_HOST", "smtp.p9-wp7.example")
    setEnv("SMTP_PORT", "465")
    setEnv("SMTP_USER", "wp7")
    setEnv("SMTP_PASS", "wp7-secret")
    assert((await getCommunicationConfig(inst.id)).emailProviderPreference === "SMTP", "env precedence SMTP when both configured")
    await db.institutionSetting.create({ data: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_EMAIL_PROVIDER, value: "resend" } })
    assert((await getCommunicationConfig(inst.id)).emailProviderPreference === "RESEND", "comm.email_provider overrides env precedence")
    await db.institutionSetting.update({ where: { institutionId_key: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_EMAIL_PROVIDER } }, data: { value: "postmark" } })
    assert((await getCommunicationConfig(inst.id)).emailProviderPreference === "SMTP", "unknown preference falls back to env precedence")
    await db.institutionSetting.delete({ where: { institutionId_key: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_EMAIL_PROVIDER } } })
    clearProviderEnv()
  }

  // ==== §F dispatch sweep honesty =============================================
  section("F. Dispatch sweep: honest statuses, retries, idempotency")
  {
    // F1 — no provider → terminal NO_PROVIDER_CONFIGURED, never retried
    const f1 = await prepareCommunication({
      institutionId: inst.id, channel: "EMAIL", audienceType: "STAFF",
      subject: "F1 no provider", body: "must never send",
      recipients: [{ email: `student${DOMAIN}`, label: "WP7 Student" }],
      createdById: admin.id,
    })
    assert(f1.status === "NO_PROVIDER_CONFIGURED", "EMAIL without provider → NO_PROVIDER_CONFIGURED", f1.status)
    const f1row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f1.id } })
    const f1log = parseDeliveryLog(f1row.deliveryLog)
    assert(f1log.terminal === true && f1log.attemptCount === 0, "NO_PROVIDER record terminal with zero attempts")
    const swept1 = await dispatchDueCommunications(inst.id)
    assert(!swept1.some((o) => o.id === f1.id), "sweep never touches NO_PROVIDER_CONFIGURED records")
    assert((await db.communicationRecord.findUniqueOrThrow({ where: { id: f1.id } })).status === "NO_PROVIDER_CONFIGURED", "status unchanged after sweep")

    // F2 — mocked provider → SENT with providerMessageId; second sweep no re-send
    let mockOkCounter = 0
    const mockOk = await startMock(() => {
      mockOkCounter += 1
      return { status: 200, payload: { id: `res-wp7-${mockOkCounter}` } }
    })
    setEnv("RESEND_BASE_URL", mockOk.baseUrl)
    setEnv("RESEND_API_KEY", "re_wp7_sweep")
    const f2 = await prepareCommunication({
      institutionId: inst.id, channel: "EMAIL", audienceType: "STAFF",
      subject: "F2 real dispatch", body: "WP7 dispatch body",
      recipients: [{ email: `student${DOMAIN}`, label: "WP7 Student" }],
      createdById: admin.id,
    })
    assert(f2.status === "SENT", "mocked provider → SENT", f2.status)
    assert(f2.provider === "RESEND" && (f2.providerMessageId ?? "").startsWith("res-wp7-"), "provider + providerMessageId reported", JSON.stringify({ p: f2.provider, id: f2.providerMessageId }))
    const f2row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f2.id } })
    const f2log = parseDeliveryLog(f2row.deliveryLog)
    assert(f2log.attemptCount === 1 && f2log.perRecipient[0]?.status === "DELIVERED" && f2row.sentAt !== null, "deliveryLog: 1 attempt, recipient DELIVERED, sentAt set")
    const hitsAfterSend = mockOk.requests.length
    await dispatchDueCommunications(inst.id)
    assert(mockOk.requests.length === hitsAfterSend, "second sweep does NOT re-send (mock hit count unchanged)", `${hitsAfterSend} → ${mockOk.requests.length}`)
    assert((await db.communicationRecord.findUniqueOrThrow({ where: { id: f2.id } })).status === "SENT", "record stays SENT")

    // F3 — retry backoff: 1h/6h/24h, max 4 attempts, not eligible before nextAttemptAt
    const mockFail = await startMock(() => ({ status: 500, payload: { message: "simulated provider outage wp7" } }))
    setEnv("RESEND_BASE_URL", mockFail.baseUrl)
    const f3 = await prepareCommunication({
      institutionId: inst.id, channel: "EMAIL", audienceType: "STAFF",
      subject: "F3 retries", body: "WP7 retry body",
      recipients: [{ email: `student${DOMAIN}`, label: "WP7 Student" }],
      createdById: admin.id,
    })
    assert(f3.status === "FAILED", "failing provider → FAILED", f3.status)
    let f3row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f3.id } })
    let f3log = parseDeliveryLog(f3row.deliveryLog)
    const entry0 = f3log.perRecipient[0]
    assert(entry0.attempts === 1 && entry0.status === "FAILED", "first attempt recorded on the recipient entry")
    assert((entry0.error ?? "").includes("simulated provider outage"), "sanitized provider error stored on the entry")
    const na1 = entry0.nextAttemptAt ? new Date(entry0.nextAttemptAt).getTime() : 0
    assert(na1 > Date.now() + 55 * 60_000 && na1 < Date.now() + 65 * 60_000, "backoff after attempt 1 ≈ 1h", entry0.nextAttemptAt ?? "none")

    await dispatchDueCommunications(inst.id)
    assert(mockFail.requests.length === 1, "NOT eligible before nextAttemptAt — sweep did not re-attempt", String(mockFail.requests.length))

    async function forceRetryDue(recordId: string) {
      const row = await db.communicationRecord.findUniqueOrThrow({ where: { id: recordId } })
      const log = parseDeliveryLog(row.deliveryLog)
      const past = new Date(Date.now() - 1000).toISOString()
      log.nextAttemptAt = past
      log.perRecipient = log.perRecipient.map((e) => (e.status === "FAILED" ? { ...e, nextAttemptAt: past } : e))
      await db.communicationRecord.update({ where: { id: recordId }, data: { deliveryLog: JSON.stringify(log) } })
    }

    await forceRetryDue(f3.id)
    await dispatchDueCommunications(inst.id)
    f3row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f3.id } })
    f3log = parseDeliveryLog(f3row.deliveryLog)
    assert(f3log.perRecipient[0].attempts === 2, "retry attempt 2 executed when due", String(f3log.perRecipient[0].attempts))
    const na2 = f3log.perRecipient[0].nextAttemptAt ? new Date(f3log.perRecipient[0].nextAttemptAt).getTime() : 0
    assert(na2 > Date.now() + 5 * 3600_000 && na2 < Date.now() + 7 * 3600_000, "backoff after attempt 2 ≈ 6h", f3log.perRecipient[0].nextAttemptAt ?? "none")

    await forceRetryDue(f3.id)
    await dispatchDueCommunications(inst.id)
    await forceRetryDue(f3.id)
    await dispatchDueCommunications(inst.id)
    f3row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f3.id } })
    f3log = parseDeliveryLog(f3row.deliveryLog)
    assert(f3log.perRecipient[0].attempts === 4, "max 4 attempts", String(f3log.perRecipient[0].attempts))
    assert(f3row.status === "FAILED" && f3log.terminal === true && !f3log.nextAttemptAt && !f3log.perRecipient[0].nextAttemptAt, "exhausted → terminal FAILED with no nextAttemptAt")
    const hitsF3 = mockFail.requests.length
    await dispatchDueCommunications(inst.id)
    assert(mockFail.requests.length === hitsF3, "terminal FAILED records are never re-attempted")
    assert(mockFail.requests.length === 4, "exactly 4 provider calls total (1 initial + 3 retries)", String(mockFail.requests.length))

    // F4 — PARTIALLY_SENT: delivered recipient never re-sent
    // The mock fails the FIRST attempt for the bounce address, succeeds on later
    // attempts — so the retry sweep can honestly recover the record to SENT.
    let bounceAttempts = 0
    const mockPartial = await startMock((req, body) => {
      const parsed = JSON.parse(body) as { to: string[] }
      if (parsed.to[0]?.includes("bounce")) {
        bounceAttempts += 1
        if (bounceAttempts === 1) return { status: 500, payload: { message: "hard bounce wp7" } }
        return { status: 200, payload: { id: `res-wp7-bounce-ok-${bounceAttempts}` } }
      }
      return { status: 200, payload: { id: `res-wp7-partial-${mockPartial.requests.length + 1}` } }
    })
    setEnv("RESEND_BASE_URL", mockPartial.baseUrl)
    const f4 = await prepareCommunication({
      institutionId: inst.id, channel: "EMAIL", audienceType: "STAFF",
      subject: "F4 partial", body: "WP7 partial body",
      recipients: [
        { email: `student${DOMAIN}`, label: "WP7 Student" },
        { email: `bounce${DOMAIN}`, label: "Bouncer" },
      ],
      createdById: admin.id,
    })
    assert(f4.status === "PARTIALLY_SENT", "mixed delivery → PARTIALLY_SENT", f4.status)
    const f4row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f4.id } })
    const f4log = parseDeliveryLog(f4row.deliveryLog)
    const good = f4log.perRecipient[0]
    const bad = f4log.perRecipient[1]
    assert(good.status === "DELIVERED" && bad.status === "FAILED", "per-recipient DELIVERED / FAILED statuses")
    assert(f4.provider === "RESEND" && f4.providerMessageId === good.providerMessageId, "record provider/messageId reflect the real delivery")
    const hitsF4 = mockPartial.requests.length
    await forceRetryDue(f4.id)
    await dispatchDueCommunications(inst.id)
    assert(mockPartial.requests.length === hitsF4 + 1, "retry attempted ONLY for the failed recipient (one new provider call)", `${hitsF4} → ${mockPartial.requests.length}`)
    const f4row2 = await db.communicationRecord.findUniqueOrThrow({ where: { id: f4.id } })
    const f4log2 = parseDeliveryLog(f4row2.deliveryLog)
    assert(f4row2.status === "SENT", "recovered to SENT after the failed recipient delivered")
    assert(f4log2.perRecipient[0].attempts === 1 && f4log2.perRecipient[0].providerMessageId === good.providerMessageId, "DELIVERED recipient was NOT re-sent (attempts + id unchanged)")
    assert(f4log2.perRecipient[1].attempts === 2 && f4log2.perRecipient[1].status === "DELIVERED", "failed recipient retried and delivered on attempt 2")

    // F5 — institution-disabled channel → terminal FAILED, documented reason
    await db.institutionSetting.create({ data: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_EMAIL_ENABLED, value: "false" } })
    const f5 = await prepareCommunication({
      institutionId: inst.id, channel: "EMAIL", audienceType: "STAFF",
      subject: "F5 disabled", body: "must not send",
      recipients: [{ email: `student${DOMAIN}`, label: "WP7 Student" }],
      createdById: admin.id,
    })
    assert(f5.status === "FAILED", "provider configured but channel disabled → FAILED", f5.status)
    assert(f5.deliveryNote === "EMAIL channel disabled in institution communication settings", "documented disabled reason", f5.deliveryNote)
    const f5row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f5.id } })
    assert(parseDeliveryLog(f5row.deliveryLog).terminal === true, "disabled-channel record is terminal")
    const hitsF5 = mockPartial.requests.length
    await dispatchDueCommunications(inst.id)
    assert(mockPartial.requests.length === hitsF5, "disabled-channel record never reaches the provider")
    await db.institutionSetting.delete({ where: { institutionId_key: { institutionId: inst.id, key: INSTITUTION_SETTING_KEYS.COMM_EMAIL_ENABLED } } })

    // F6 — sendTransactionalEmail honesty through the same pipeline
    const f6 = await sendTransactionalEmail({
      institutionId: inst.id, to: `student${DOMAIN}`, subject: "F6 transactional", body: "WP7 transactional body",
      templateKey: "ONBOARDING_INVITE",
    })
    assert(f6.ok === true && f6.status === "SENT" && f6.provider === "RESEND", "sendTransactionalEmail delivers via the real adapter when configured", JSON.stringify(f6))
    const f6row = await db.communicationRecord.findUniqueOrThrow({ where: { id: f6.recordId! } })
    const f6log = parseDeliveryLog(f6row.deliveryLog)
    assert(f6log.templateKey === "ONBOARDING_INVITE", "templateKey recorded in the delivery log", f6log.templateKey ?? "")
    clearProviderEnv()
    await mockOk.close()
    await mockFail.close()
    await mockPartial.close()
  }

  // ==== §G appointment_reminders ==============================================
  section("G. appointment_reminders job (IN_PLATFORM + idempotent re-run)")
  {
    const now = new Date()
    const appt = await db.counsellingAppointment.create({
      data: {
        institutionId: inst.id,
        counsellorUserId: counsellor.id,
        studentUserId: student.id,
        requestedByUserId: counsellor.id,
        title: "WP7 Career Chat",
        purpose: "Phase 9 reminder fixture",
        scheduledStart: new Date(now.getTime() + 2 * 3600_000),
        scheduledEnd: new Date(now.getTime() + 3 * 3600_000),
        status: "CONFIRMED",
        meetingMode: "ONLINE",
        timezone: "Asia/Kolkata",
      },
    })
    const before = await db.communicationRecord.count({ where: { institutionId: inst.id, audienceType: "APPOINTMENT" } })

    const scan = await enqueueJob({
      name: "appointment_reminders",
      institutionId: null, // platform-level on SQLite (see header note); payload carries the tenant
      payload: { institutionId: inst.id },
      idempotencyKey: `wp7-apptscan-1-${now.getTime()}`,
    })
    if (scan) myJobIds.add(scan.id)
    await runDueJobs({ limit: 25 })

    // The scan enqueues the per-appointment child job TENANT-scoped; on
    // rollback-journal SQLite the tenant transaction would serialise the
    // child's cross-connection writes (documented WP-3a gap) — flip it to
    // platform-level so the suite can execute the handler logic honestly.
    const child = await db.platformJob.findFirst({
      where: { name: "appointment_reminder", idempotencyKey: { startsWith: "appt-reminder:" }, payload: { contains: inst.id } },
      orderBy: { createdAt: "desc" },
    })
    assert(!!child, "scan enqueued the per-appointment child job")
    if (child) {
      myJobIds.add(child.id)
      await db.platformJob.update({ where: { id: child.id }, data: { institutionId: null } })
    }
    await runDueJobs({ limit: 25 })

    const records = await db.communicationRecord.findMany({ where: { institutionId: inst.id, audienceType: "APPOINTMENT" } })
    assert(records.length === before + 1, "exactly ONE appointment communication created", `${before} → ${records.length}`)
    const rec = records.find((r) => r.body.includes("WP7 Career Chat"))
    assert(!!rec && rec.channel === "IN_PLATFORM" && rec.status === "SENT" && rec.provider === "IN_PLATFORM", "IN_PLATFORM reminder delivered (row = feed)", JSON.stringify({ ch: rec?.channel, st: rec?.status }))
    const recLog = rec ? parseDeliveryLog(rec.deliveryLog) : null
    assert(recLog?.deliveryMarker === `appt-reminder:${appt.id}:${now.toISOString().slice(0, 10)}`, "deliveryMarker appt-reminder:<id>:<dateKey> stored", recLog?.deliveryMarker ?? "")
    const recipients = rec ? (JSON.parse(rec.recipients ?? "[]") as Array<{ label: string }>) : []
    assert(recipients.some((r) => r.label.includes("Student")) && recipients.some((r) => r.label.includes("Counsellor")), "both student and counsellor are recipients")

    // Idempotent re-run: fresh scan (new key) → child enqueue hits the unique
    // (name, idempotencyKey) guard → no duplicate communication.
    await db.platformJob.deleteMany({ where: { idempotencyKey: { startsWith: "wp7-apptscan-1" } } })
    const scan2 = await enqueueJob({
      name: "appointment_reminders",
      institutionId: null,
      payload: { institutionId: inst.id },
      idempotencyKey: `wp7-apptscan-2-${now.getTime()}`,
    })
    if (scan2) myJobIds.add(scan2.id)
    await runDueJobs({ limit: 25 })
    const scan2after = scan2 ? await db.platformJob.findUniqueOrThrow({ where: { id: scan2.id } }) : null
    const scan2result = scan2after?.result ? JSON.parse(scan2after.result) as { enqueued?: number; duplicates?: number } : {}
    assert(scan2result.enqueued === 0 && scan2result.duplicates === 1, "re-run: child enqueue deduplicated (no new job)", JSON.stringify(scan2result))
    const after = await db.communicationRecord.count({ where: { institutionId: inst.id, audienceType: "APPOINTMENT" } })
    assert(after === before + 1, "idempotent re-run created NO duplicate", `${records.length} → ${after}`)
  }

  // ==== §H assessment_reminders ===============================================
  section("H. assessment_reminders job (PAID purchase, no attempt, ISO-week idempotency)")
  {
    const test = await db.psychometricTest.create({
      data: {
        name: "WP7 Assessment Fixture",
        description: "Phase 9 assessment reminder fixture",
        category: "Interest",
        price: 0,
        currency: "INR",
        duration: 20,
        totalQuestions: 0,
        questions: "[]",
        scoringLogic: "{}",
      },
    })
    await db.testPurchase.create({
      data: { userId: student.id, testId: test.id, amount: 0, currency: "INR", paymentStatus: "PAID", purchasedAt: new Date(Date.now() - 10 * 24 * 3600_000) },
    })
    const before = await db.communicationRecord.count({ where: { institutionId: inst.id, audienceType: "STUDENT" } })

    const scan = await enqueueJob({
      name: "assessment_reminders",
      institutionId: null, // platform-level on SQLite (see header note)
      payload: { institutionId: inst.id },
      idempotencyKey: `wp7-asmtscan-1-${Date.now()}`,
    })
    if (scan) myJobIds.add(scan.id)
    await runDueJobs({ limit: 25 })

    const records = await db.communicationRecord.findMany({ where: { institutionId: inst.id, audienceType: "STUDENT" } })
    assert(records.length === before + 1, "exactly ONE assessment reminder created", `${before} → ${records.length}`)
    const rec = records.find((r) => r.subject?.includes("WP7 Assessment Fixture") || r.body.includes("WP7 Assessment Fixture"))
    const recLog = rec ? parseDeliveryLog(rec.deliveryLog) : null
    assert(!!rec && rec.channel === "IN_PLATFORM" && rec.status === "SENT", "IN_PLATFORM assessment reminder delivered")
    assert((recLog?.deliveryMarker ?? "").startsWith(`asmt-reminder:${student.id}:${test.id}:`), "deliveryMarker keyed by student+test+ISO-week", recLog?.deliveryMarker ?? "")

    const scan2 = await enqueueJob({
      name: "assessment_reminders",
      institutionId: null,
      payload: { institutionId: inst.id },
      idempotencyKey: `wp7-asmtscan-2-${Date.now()}`,
    })
    if (scan2) myJobIds.add(scan2.id)
    await runDueJobs({ limit: 25 })
    const scan2after = scan2 ? await db.platformJob.findUniqueOrThrow({ where: { id: scan2.id } }) : null
    const scan2result = scan2after?.result ? JSON.parse(scan2after.result) as { remindersCreated?: number; duplicates?: number } : {}
    assert(scan2result.remindersCreated === 0 && scan2result.duplicates === 1, "re-run: ISO-week marker deduplicated", JSON.stringify(scan2result))
    const after = await db.communicationRecord.count({ where: { institutionId: inst.id, audienceType: "STUDENT" } })
    assert(after === before + 1, "no duplicate assessment reminder on re-run")
  }

  // ==== §J transactional templates ============================================
  section("J. Transactional templates (branded, substituted, escaped)")
  {
    const brand = { institutionName: "WP7 Branded Academy", logoUrl: null as string | null, primaryColor: "#00754a" }
    const values = {
      studentName: "Priya <script>alert(1)</script>",
      resetUrl: "https://portal/reset?token=abc123",
      expiryMinutes: 15,
      appointmentTitle: "WP7 Chat <b>bold</b>",
      appointmentDate: "Mon, 5 Jan 2027 4:00 PM",
      counsellorName: "Dr. Meera",
      meetingMode: "online",
      locationOrLink: "https://meet.example/wp7",
      assessmentName: "WP7 Assessment",
      daysPending: 9,
      planName: "Growth Plan",
      amount: "INR 499.00",
      periodEnd: "30 Feb 2027",
      paymentRef: "pay_wp7_1",
      invoiceUrl: "https://billing/invoice/1",
      inviteeName: "Sam",
      roleLabel: "Counsellor",
      inviteUrl: "https://portal/invite/xyz",
      expiryDays: 7,
      statusReason: "Payment failed: insufficient funds",
    }
    for (const key of TRANSACTIONAL_TEMPLATE_KEYS) {
      const rendered = renderTransactionalTemplate(key, brand, values)
      const noLeftovers = [rendered.subject, rendered.text, rendered.html].every((s) => !s.includes("{{"))
      assert(noLeftovers, `${key}: every {{token}} substituted (no leftovers)`)
      assert(rendered.html.includes("WP7 Branded Academy") && rendered.html.includes("Powered by EduCompass"), `${key}: branding fields present`)
      assert(rendered.html.includes('background:#00754a'), `${key}: Phase 4 primary colour in the header bar`)
      // Escaping is asserted on templates that actually carry the scripted value.
      if (TRANSACTIONAL_TEMPLATES[key].tokens.includes("studentName")) {
        assert(rendered.html.includes("&lt;script&gt;"), `${key}: values HTML-escaped`)
      }
      assert(!rendered.html.includes("<script>"), `${key}: no raw script tag in HTML`)
    }
    const pwd = renderTransactionalTemplate("PASSWORD_RECOVERY", brand, { studentName: "Priya", resetUrl: "https://portal/reset?token=abc123", expiryMinutes: 15 })
    assert(pwd.subject === "Reset your WP7 Branded Academy password", "PASSWORD_RECOVERY subject substituted", pwd.subject)
    assert(pwd.text.includes("https://portal/reset?token=abc123") && pwd.text.includes("15 minutes"), "PASSWORD_RECOVERY text carries resetUrl + expiry")
    const sparse = renderTransactionalTemplate("APPOINTMENT_REMINDER", brand, {})
    assert(sparse.subject === "Reminder:  — ", "missing values substitute empty strings", sparse.subject)
    assert(sparse.text.includes("WP7 Branded Academy"), "institutionName falls back to the brand snapshot")
    void sparse
  }

  // ==== §K billing hook ========================================================
  section("K. Billing hooks (honest email outcome on SubscriptionNotification)")
  {
    // K1 — no provider configured
    await recordSubscriptionNotification(inst.id, null, "RENEWAL_APPROACHING", { planName: "WP7 Plan", periodEnd: new Date(Date.now() + 30 * 24 * 3600_000) })
    const k1 = await db.subscriptionNotification.findFirstOrThrow({
      where: { institutionId: inst.id, type: "RENEWAL_APPROACHING" },
      orderBy: { createdAt: "desc" },
    })
    assert(k1.status === "NO_PROVIDER_CONFIGURED" && k1.provider === null && !k1.sentAt, "no provider → row stays NO_PROVIDER_CONFIGURED (never SENT)", k1.status)
    assert(!!k1.failureReason, "honest failure reason recorded", k1.failureReason ?? "")

    // K2 — mocked provider → SENT + providerMessageId + PAYMENT_RECEIPT mapping, no double-send
    let billingCounter = 0
    const mock = await startMock(() => {
      billingCounter += 1
      return { status: 200, payload: { id: `res-wp7-billing-${billingCounter}` } }
    })
    setEnv("RESEND_BASE_URL", mock.baseUrl)
    setEnv("RESEND_API_KEY", "re_wp7_billing")
    await recordSubscriptionNotification(inst.id, null, "PAYMENT_SUCCESSFUL", { planName: "WP7 Plan", amountMinor: 49900, paymentRef: "wp7-pay-1", periodEnd: new Date(Date.now() + 30 * 24 * 3600_000) })
    const k2 = await db.subscriptionNotification.findFirstOrThrow({
      where: { institutionId: inst.id, type: "PAYMENT_SUCCESSFUL" },
      orderBy: { createdAt: "desc" },
    })
    assert(k2.status === "SENT" && k2.provider === "RESEND" && k2.sentAt !== null, "PAYMENT_SUCCESSFUL email actually delivered (row updated honestly)", JSON.stringify({ s: k2.status, p: k2.provider }))
    assert(!!k2.providerMessageId, "providerMessageId carried onto the billing row", k2.providerMessageId ?? "")
    assert(!k2.failureReason, "no failureReason on success")
    const billingRecords = await db.communicationRecord.findMany({
      where: { institutionId: inst.id, createdAt: { gte: SUITE_START } },
      orderBy: { createdAt: "desc" },
      take: 30,
    })
    const receiptRecords = billingRecords.filter((r) => (parseDeliveryLog(r.deliveryLog).templateKey ?? "") === "PAYMENT_RECEIPT")
    assert(receiptRecords.length === 1, "exactly ONE PAYMENT_RECEIPT communication (no double-send)", String(receiptRecords.length))
    assert(receiptRecords[0]?.subject === k2.subject, "email subject matches the rendered billing snapshot")
    const sentEmailBodies = mock.requests.map((r) => JSON.parse(r.body) as { to: string[] })
    assert(sentEmailBodies.every((b) => b.to[0] === `admin${DOMAIN}`), "emails addressed to the billing recipient")
    clearProviderEnv()
    await mock.close()
  }

  // ==== §I p9_maintenance ======================================================
  section("I. p9_maintenance (token prune + dispatch sweep + billing_sweep enqueue)")
  {
    const expiredToken = await db.passwordResetToken.create({
      data: { userId: student.id, tokenHash: `wp7-expired-${Date.now()}`, expiresAt: new Date(Date.now() - 3600_000) },
    })
    const validToken = await db.passwordResetToken.create({
      data: { userId: student.id, tokenHash: `wp7-valid-${Date.now()}`, expiresAt: new Date(Date.now() + 3600_000) },
    })
    const maint = await enqueueJob({ name: "p9_maintenance", institutionId: null, idempotencyKey: `wp7-maint-${Date.now()}` })
    if (maint) myJobIds.add(maint.id)
    await runDueJobs({ limit: 25 })
    const maintAfter = maint ? await db.platformJob.findUniqueOrThrow({ where: { id: maint.id } }) : null
    assert(maintAfter?.status === "SUCCEEDED", "p9_maintenance job succeeded", maintAfter?.lastError ?? "")
    const result = maintAfter?.result ? JSON.parse(maintAfter.result) as { prunedPasswordResetTokens?: number; billingSweepEnqueued?: string | null; institutionsWithDueCommunications?: number } : {}
    assert(typeof result.prunedPasswordResetTokens === "number" && result.prunedPasswordResetTokens >= 1, "expired token prune counted in the result", JSON.stringify(result))
    assert((await db.passwordResetToken.findUnique({ where: { id: expiredToken.id } })) === null, "expired PasswordResetToken pruned")
    assert((await db.passwordResetToken.findUnique({ where: { id: validToken.id } })) !== null, "valid PasswordResetToken kept")
    assert(typeof result.institutionsWithDueCommunications === "number", "dispatch sweep summary present")
    if (result.billingSweepEnqueued) myJobIds.add(result.billingSweepEnqueued)
    const secondMaint = await enqueueJob({ name: "p9_maintenance", institutionId: null, idempotencyKey: `wp7-maint-2-${Date.now()}` })
    if (secondMaint) myJobIds.add(secondMaint.id)
    await runDueJobs({ limit: 25 })
    const secondResult = secondMaint ? JSON.parse((await db.platformJob.findUniqueOrThrow({ where: { id: secondMaint.id } })).result ?? "{}") as { billingSweepEnqueued?: string | null } : {}
    assert(secondResult.billingSweepEnqueued === null, "billing_sweep enqueue idempotent within the hour (null on re-run)", JSON.stringify(secondResult))
  }
}

async function run() {
  await suspendForeignJobs()
  try {
    await main()
  } finally {
    await restoreForeignJobs()
    restoreEnv()
    await cleanup()
    await db.$disconnect()
  }

  console.log("\n" + "=".repeat(64))
  console.log(`PHASE 9 COMMUNICATION PROVIDER SUITE RESULT: ${pass} passed, ${fail} failed`)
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
