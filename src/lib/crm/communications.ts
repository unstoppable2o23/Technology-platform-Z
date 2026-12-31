// ============================================================================
// PHASE 6 — Communication centre (honest delivery status)
// PHASE 9 (WP-7) — REAL provider adapters + shared dispatch core
// ============================================================================
// PROVIDER REALITY: Phase 9 ships real, fetch-based adapters for the channels
// EduCompass documents:
//
//   EMAIL     Resend HTTP API   (RESEND_API_KEY, optional RESEND_BASE_URL
//                                override for contract tests)
//             SMTP via nodemailer (SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS —
//                                lazy import, secure on 465, STARTTLS otherwise)
//             Precedence: SMTP wins when BOTH are configured; an institution
//             setting (comm_email_provider = SMTP|RESEND) overrides env order.
//   SMS       Twilio (form-encoded POST + basic auth) or MSG91 v2.
//             HONEST LIMITATION: MSG91 v2 returns no per-message id, so
//             providerMessageId stays null for MSG91 sends (documented).
//   WHATSAPP  Meta Cloud API POST {graph}/{v}/{PHONE_NUMBER_ID}/messages
//             (WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID). New channel value.
//
// DELIVERY HONESTY CONTRACT (never relaxed):
//   • No credentials in the environment        → NO_PROVIDER_CONFIGURED
//     (terminal — the message was NOT sent and is never retried).
//   • Provider available, institution disabled → FAILED with failureReason
//     "<CHANNEL> channel disabled in institution communication settings"
//     (terminal — an operator decision, not a transient error).
//   • Real provider errors                     → FAILED with SANITIZED provider
//     text (Bearer tokens / keys / long secrets are redacted before anything
//     reaches the database), retried with a 1h → 6h → 24h backoff, max 4
//     attempts (retries live in the deliveryLog JSON).
//   • IN_PLATFORM / ANNOUNCEMENT_*             → the record row IS the
//     delivery; status SENT, provider IN_PLATFORM.
//   • A record only ever says SENT when a real provider delivery happened.
//
// DISPATCH CORE: prepareCommunication() creates immediate sends as QUEUED and
// then dispatches through the same core the sweep uses — a crash between
// "created" and "dispatched" leaves a recoverable QUEUED row (picked up by
// dispatchDueCommunications). Per-recipient deliveryLog entries carry
// {label, to, email, phone, status DELIVERED|FAILED, providerMessageId?,
// error?, attemptedAt?, attempts, nextAttemptAt?}; DELIVERED recipients are
// NEVER re-sent and SENT records are NEVER re-dispatched.
//
// Phase 4 branding is snapshotted at compose time (brandSnapshot) so the
// history — and the outbound email HTML — reflects what the institution
// actually looked like when composed.
// ============================================================================

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { renderBrandedHtml } from "@/lib/tenant/email-templates"
import { INSTITUTION_SETTING_KEYS } from "@/lib/tenant/constants"

// ----------------------------------------------------------------------------
// Provider detection (inspect the REAL environment — deliberately conservative)
// ----------------------------------------------------------------------------

export type ChannelProviderStatus = {
  channel: "EMAIL" | "SMS" | "WHATSAPP"
  configured: boolean
  provider: string | null
  hint: string
}

const EMAIL_HINT =
  "Set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS (or RESEND_API_KEY) to enable real email delivery."
const SMS_HINT =
  "Set TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER (or MSG91_AUTH_KEY/MSG91_SENDER_ID) to enable real SMS delivery."
const WHATSAPP_HINT =
  "Set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID (Meta Cloud API) to enable real WhatsApp delivery."

function smtpEnvReady(): boolean {
  return Boolean(
    process.env.SMTP_HOST && process.env.SMTP_PORT && (process.env.SMTP_USER ?? "") !== "" && process.env.SMTP_PASS,
  )
}
function resendEnvReady(): boolean {
  return Boolean(process.env.RESEND_API_KEY)
}
function twilioEnvReady(): boolean {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER)
}
function msg91EnvReady(): boolean {
  return Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_SENDER_ID)
}
function whatsappEnvReady(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
}

/**
 * EMAIL adapter selection. Precedence: an explicit per-institution preference
 * (comm_email_provider = SMTP|RESEND) wins WHEN that provider is available;
 * otherwise SMTP beats RESEND when both are configured. A preference for a
 * provider with no credentials cannot conjure them — it falls through to the
 * env order (documented).
 */
export function resolveEmailProvider(preference?: string | null): "SMTP" | "RESEND" | null {
  const smtp = smtpEnvReady()
  const resend = resendEnvReady()
  const pref = String(preference ?? "").trim().toUpperCase()
  if (pref === "SMTP" && smtp) return "SMTP"
  if (pref === "RESEND" && resend) return "RESEND"
  if (smtp) return "SMTP"
  if (resend) return "RESEND"
  return null
}

/**
 * Inspect the REAL environment. A provider counts as configured only when its
 * key env vars are all set. WHATSAPP is new in Phase 9; consumers that look
 * up EMAIL/SMS explicitly keep working unchanged.
 */
export function providerStatuses(): ChannelProviderStatus[] {
  const smtpReady = smtpEnvReady()
  const resendReady = resendEnvReady()
  const emailConfigured = smtpReady || resendReady

  const twilioReady = twilioEnvReady()
  const msg91Ready = msg91EnvReady()
  const smsConfigured = twilioReady || msg91Ready

  const whatsappReady = whatsappEnvReady()

  return [
    {
      channel: "EMAIL",
      configured: emailConfigured,
      provider: resolveEmailProvider(null),
      hint: EMAIL_HINT,
    },
    {
      channel: "SMS",
      configured: smsConfigured,
      provider: twilioReady ? "TWILIO" : msg91Ready ? "MSG91" : null,
      hint: SMS_HINT,
    },
    {
      channel: "WHATSAPP",
      configured: whatsappReady,
      provider: whatsappReady ? "META" : null,
      hint: WHATSAPP_HINT,
    },
  ]
}

// ----------------------------------------------------------------------------
// Error sanitization — no Bearer/key patterns ever reach stored text
// ----------------------------------------------------------------------------

const SECRET_REDACTIONS: Array<[RegExp, string]> = [
  [/bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]"],
  [
    /\b(authkey|api[_-]?key|apikey|access[_-]?token|refresh[_-]?token|client[_-]?secret|secret|password|passwd|pwd|token|sid)\s*[:=]\s*["']?[A-Za-z0-9._~+/=-]{6,}/gi,
    "$1=[redacted]",
  ],
  [/sk-[A-Za-z0-9_-]{8,}/g, "[redacted]"],
  [/AC[A-Za-z0-9]{16,}/g, "[redacted]"], // Twilio account SID (URL paths, error echoes)
  [/\b[0-9a-f]{32,}\b/gi, "[redacted]"], // long hex secrets
  [/\b[A-Za-z0-9_-]{48,}\b/g, "[redacted]"], // long base64-ish tokens
]

/** Cap length and redact anything that looks like a credential. */
export function sanitizeProviderError(input: string): string {
  let s = String(input ?? "")
  for (const [re, to] of SECRET_REDACTIONS) s = s.replace(re, to)
  return s.slice(0, 400)
}

// ----------------------------------------------------------------------------
// REAL provider adapters (fetch-based; nodemailer only for SMTP)
// ----------------------------------------------------------------------------

export const PROVIDER_TIMEOUT_MS = 15_000

export type ProviderSendResult = {
  ok: boolean
  providerMessageId?: string | null
  error?: string | null
}

/** RESEND base URL override exists so contract tests can hit a local mock. */
export function resendBaseUrl(): string {
  return (process.env.RESEND_BASE_URL || "https://api.resend.com").replace(/\/+$/, "")
}

/**
 * Sender identity. Documented fallback: Resend's sandbox sender
 * "onboarding@resend.dev" (works for verified test inboxes only — operators
 * should set EMAIL_FROM_ADDRESS in production).
 */
export function emailFromAddress(): string {
  const from = (process.env.EMAIL_FROM_ADDRESS || "").trim()
  return from || "EduCompass <onboarding@resend.dev>"
}

export async function sendEmailViaResend(input: {
  to: string
  subject: string
  text: string
  html?: string | null
}): Promise<ProviderSendResult> {
  const key = (process.env.RESEND_API_KEY || "").trim()
  if (!key) return { ok: false, error: "RESEND_API_KEY is not set" }
  try {
    const res = await fetch(`${resendBaseUrl()}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: emailFromAddress(),
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    })
    const raw = await res.text()
    if (!res.ok) return { ok: false, error: sanitizeProviderError(`HTTP ${res.status} ${raw}`) }
    let id: string | null = null
    try {
      id = (JSON.parse(raw) as { id?: string }).id ?? null
    } catch {
      id = null
    }
    return { ok: true, providerMessageId: id }
  } catch (e) {
    return { ok: false, error: sanitizeProviderError(e instanceof Error ? e.message : String(e)) }
  }
}

export async function sendEmailViaSmtp(input: {
  to: string
  subject: string
  text: string
  html?: string | null
}): Promise<ProviderSendResult> {
  if (!smtpEnvReady()) {
    return { ok: false, error: "SMTP is not fully configured (SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS)" }
  }
  try {
    // Lazy import: nodemailer is only loaded when SMTP is actually used.
    const nodemailer = await import("nodemailer")
    const port = Number(process.env.SMTP_PORT) || 587
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 465 = implicit TLS; otherwise STARTTLS when the server offers it
      auth: { user: process.env.SMTP_USER as string, pass: process.env.SMTP_PASS as string },
      connectionTimeout: PROVIDER_TIMEOUT_MS,
      greetingTimeout: PROVIDER_TIMEOUT_MS,
      socketTimeout: PROVIDER_TIMEOUT_MS,
    })
    try {
      const info = await transport.sendMail({
        from: (process.env.EMAIL_FROM_ADDRESS || "").trim() || "EduCompass <no-reply@educompass.local>",
        to: input.to,
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      })
      return { ok: true, providerMessageId: info?.messageId ?? null }
    } finally {
      transport.close()
    }
  } catch (e) {
    return { ok: false, error: sanitizeProviderError(e instanceof Error ? e.message : String(e)) }
  }
}

export async function sendSmsViaTwilio(input: { to: string; body: string }): Promise<ProviderSendResult> {
  const sid = (process.env.TWILIO_ACCOUNT_SID || "").trim()
  const token = (process.env.TWILIO_AUTH_TOKEN || "").trim()
  const from = (process.env.TWILIO_FROM_NUMBER || "").trim()
  if (!sid || !token || !from) {
    return { ok: false, error: "TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER must all be set" }
  }
  const base = (process.env.TWILIO_API_BASE_URL || "https://api.twilio.com").replace(/\/+$/, "")
  try {
    const form = new URLSearchParams({ To: input.to, From: from, Body: input.body })
    const res = await fetch(`${base}/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    })
    const raw = await res.text()
    if (!res.ok) return { ok: false, error: sanitizeProviderError(`HTTP ${res.status} ${raw}`) }
    let id: string | null = null
    try {
      id = (JSON.parse(raw) as { sid?: string }).sid ?? null
    } catch {
      id = null
    }
    return { ok: true, providerMessageId: id }
  } catch (e) {
    return { ok: false, error: sanitizeProviderError(e instanceof Error ? e.message : String(e)) }
  }
}

export async function sendSmsViaMsg91(input: { to: string; body: string }): Promise<ProviderSendResult> {
  const authkey = (process.env.MSG91_AUTH_KEY || "").trim()
  const sender = (process.env.MSG91_SENDER_ID || "").trim()
  if (!authkey || !sender) return { ok: false, error: "MSG91_AUTH_KEY/MSG91_SENDER_ID must both be set" }
  const base = (process.env.MSG91_BASE_URL || "https://api.msg91.com").replace(/\/+$/, "")
  // HONEST LIMITATION (documented): the MSG91 v2 /sendsms API answers with a
  // batch-level {"type":"success"} and NO per-message id — providerMessageId
  // is therefore always null for MSG91. Delivery is still real when ok=true.
  const msisdn = input.to.replace(/\D/g, "")
  const country = (process.env.MSG91_COUNTRY || (msisdn.length > 10 ? "0" : "91")).trim()
  try {
    const res = await fetch(`${base}/api/v2/sendsms`, {
      method: "POST",
      headers: { authkey: authkey, "Content-Type": "application/json" },
      body: JSON.stringify({
        sender,
        route: (process.env.MSG91_ROUTE || "4").trim(),
        country,
        sms: [{ message: input.body, to: [msisdn] }],
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    })
    const raw = await res.text()
    if (!res.ok) return { ok: false, error: sanitizeProviderError(`HTTP ${res.status} ${raw}`) }
    let type = ""
    try {
      type = (JSON.parse(raw) as { type?: string }).type ?? ""
    } catch {
      type = ""
    }
    if (type && type.toLowerCase() !== "success") {
      return { ok: false, error: sanitizeProviderError(`MSG91 rejected: ${raw}`) }
    }
    return { ok: true, providerMessageId: null } // documented: v2 exposes no per-message id
  } catch (e) {
    return { ok: false, error: sanitizeProviderError(e instanceof Error ? e.message : String(e)) }
  }
}

export async function sendWhatsappViaMeta(input: { to: string; body: string }): Promise<ProviderSendResult> {
  const token = (process.env.WHATSAPP_TOKEN || "").trim()
  const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim()
  if (!token || !phoneId) return { ok: false, error: "WHATSAPP_TOKEN/WHATSAPP_PHONE_NUMBER_ID must both be set" }
  const base = (process.env.WHATSAPP_GRAPH_BASE_URL || "https://graph.facebook.com").replace(/\/+$/, "")
  const version = (process.env.WHATSAPP_API_VERSION || "v19.0").replace(/^\/+/, "").replace(/\/+$/, "")
  try {
    const res = await fetch(`${base}/${version}/${encodeURIComponent(phoneId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: input.to.replace(/\D/g, ""), // digits-only WhatsApp ID (country code incl.)
        type: "text",
        text: { preview_url: false, body: input.body },
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    })
    const raw = await res.text()
    if (!res.ok) return { ok: false, error: sanitizeProviderError(`HTTP ${res.status} ${raw}`) }
    let id: string | null = null
    try {
      id = (JSON.parse(raw) as { messages?: Array<{ id?: string }> }).messages?.[0]?.id ?? null
    } catch {
      id = null
    }
    return { ok: true, providerMessageId: id }
  } catch (e) {
    return { ok: false, error: sanitizeProviderError(e instanceof Error ? e.message : String(e)) }
  }
}

// ----------------------------------------------------------------------------
// Phase 4 branding snapshot (compose-time continuity)
// ----------------------------------------------------------------------------

/** Phase 4 branding snapshot for compose-time continuity. */
export async function brandingSnapshot(
  institutionId: string,
  dbc: Prisma.TransactionClient = db,
): Promise<{
  institutionName: string
  logoUrl: string | null
  primaryColor: string | null
}> {
  const inst = await dbc.institution.findUnique({
    where: { id: institutionId },
    select: { name: true, logoUrl: true },
  })
  const settings = await dbc.institutionSetting.findMany({
    where: { institutionId, key: { in: ["branding_primary_color", "branding_primaryColor", "branding.theme"] } },
    select: { key: true, value: true },
  })
  let primaryColor: string | null = settings[0]?.value ?? null
  const themeRow = settings.find((s) => s.key === "branding.theme")
  if (themeRow) {
    try {
      const parsed = JSON.parse(themeRow.value) as { colors?: { primary?: string } }
      primaryColor = parsed.colors?.primary ?? primaryColor
    } catch {
      /* keep fallback */
    }
  }
  return {
    institutionName: inst?.name ?? "Institution",
    logoUrl: inst?.logoUrl ?? null,
    primaryColor,
  }
}

// ----------------------------------------------------------------------------
// Institution communication configuration (env availability × per-tenant flags)
// ----------------------------------------------------------------------------

export type CommunicationChannelConfig = {
  channel: "EMAIL" | "SMS" | "WHATSAPP"
  /** Platform env credentials exist for some provider on this channel. */
  available: boolean
  /** SMTP | RESEND | TWILIO | MSG91 | META — the adapter that would be used. */
  provider: string | null
  /** Per-institution flag (InstitutionSetting); ABSENCE = enabled (matches InstitutionModule semantics). */
  enabled: boolean
  /** available && enabled — the only state in which real sends are attempted. */
  sendable: boolean
  /** Documented status text when the institution disabled the channel. */
  disabledReason: string | null
  /** Same hint text providerStatuses() reports for unconfigured channels. */
  hint: string
}

export type CommunicationConfig = {
  email: CommunicationChannelConfig
  sms: CommunicationChannelConfig
  whatsapp: CommunicationChannelConfig
  /** Appointment-reminder window in hours (comm_reminder_hours_ahead, default 24, clamp 1–168). */
  reminderHoursAhead: number
  /** Effective EMAIL adapter preference (comm_email_provider setting, else env precedence). */
  emailProviderPreference: "SMTP" | "RESEND"
}

function flagEnabled(value: string | undefined): boolean {
  if (value === undefined || value === null) return true // absence = enabled
  const v = value.trim().toLowerCase()
  if (v === "") return true
  return !(v === "false" || v === "0" || v === "no" || v === "off")
}

/**
 * Merge REAL env availability with per-institution flags. STATUS SEMANTICS:
 *   • no credentials            → available=false, sendable=false
 *                                 (dispatch → NO_PROVIDER_CONFIGURED, terminal)
 *   • credentials + disabled    → sendable=false, disabledReason=
 *                                 "<CHANNEL> channel disabled in institution
 *                                  communication settings" (dispatch → FAILED,
 *                                 terminal — operator decision, no retry)
 *   • credentials + enabled     → sendable=true (real adapter dispatch)
 *
 * PHASE 9 (WP-3b) — RLS rewiring: `dbc` (additive, optional last parameter)
 * propagates the transaction-scoped tenant GUC (InstitutionSetting is an
 * RLS-family table).
 */
export async function getCommunicationConfig(
  institutionId: string,
  dbc: Prisma.TransactionClient = db,
): Promise<CommunicationConfig> {
  const settings = await dbc.institutionSetting.findMany({
    where: {
      institutionId,
      key: {
        in: [
          INSTITUTION_SETTING_KEYS.COMM_EMAIL_ENABLED,
          INSTITUTION_SETTING_KEYS.COMM_SMS_ENABLED,
          INSTITUTION_SETTING_KEYS.COMM_WHATSAPP_ENABLED,
          INSTITUTION_SETTING_KEYS.COMM_REMINDER_HOURS_AHEAD,
          INSTITUTION_SETTING_KEYS.COMM_EMAIL_PROVIDER,
        ],
      },
    },
    select: { key: true, value: true },
  })
  const byKey = new Map(settings.map((s) => [s.key, s.value]))

  const rawHours = byKey.get(INSTITUTION_SETTING_KEYS.COMM_REMINDER_HOURS_AHEAD)
  let reminderHoursAhead = 24
  const parsedHours = Number(rawHours)
  if (Number.isFinite(parsedHours)) reminderHoursAhead = Math.round(Math.min(168, Math.max(1, parsedHours)))

  const emailProvider = resolveEmailProvider(byKey.get(INSTITUTION_SETTING_KEYS.COMM_EMAIL_PROVIDER))

  const build = (
    channel: "EMAIL" | "SMS" | "WHATSAPP",
    provider: string | null,
    available: boolean,
    enabledKey: string,
    hint: string,
  ): CommunicationChannelConfig => {
    const enabled = flagEnabled(byKey.get(enabledKey))
    return {
      channel,
      available,
      provider,
      enabled,
      sendable: available && enabled,
      disabledReason: available && !enabled ? `${channel} channel disabled in institution communication settings` : null,
      hint,
    }
  }

  return {
    email: build("EMAIL", emailProvider, emailProvider !== null, INSTITUTION_SETTING_KEYS.COMM_EMAIL_ENABLED, EMAIL_HINT),
    sms: build(
      "SMS",
      twilioEnvReady() ? "TWILIO" : msg91EnvReady() ? "MSG91" : null,
      twilioEnvReady() || msg91EnvReady(),
      INSTITUTION_SETTING_KEYS.COMM_SMS_ENABLED,
      SMS_HINT,
    ),
    whatsapp: build(
      "WHATSAPP",
      whatsappEnvReady() ? "META" : null,
      whatsappEnvReady(),
      INSTITUTION_SETTING_KEYS.COMM_WHATSAPP_ENABLED,
      WHATSAPP_HINT,
    ),
    reminderHoursAhead,
    emailProviderPreference: emailProvider ?? "SMTP",
  }
}

// ----------------------------------------------------------------------------
// Recipients + prepare
// ----------------------------------------------------------------------------

export type Recipient = {
  userId?: string | null
  email?: string | null
  /** Optional — required in practice for SMS / WHATSAPP delivery. Phase 9 additive field. */
  phone?: string | null
  label: string
}

export type PrepareCommunicationInput = {
  institutionId: string
  channel: string
  audienceType: string
  subject?: string | null
  body: string
  recipients: Recipient[]
  scheduledFor?: Date | null
  relatedStudentUserId?: string | null
  relatedLeadId?: string | null
  relatedApplicationId?: string | null
  createdById: string
  /** Phase 9 additive: machine-readable purpose stored in the delivery log. */
  templateKey?: string | null
  /** Phase 9 additive: idempotency marker stored in the delivery log (reminder jobs). */
  deliveryMarker?: string | null
}

export type PreparedCommunication = {
  id: string
  status: string
  recipientCount: number
  deliveryNote: string
  /** Phase 9 additive: the provider that actually delivered (null when none did). */
  provider?: string | null
  /** Phase 9 additive: first delivered recipient's provider message id, when known. */
  providerMessageId?: string | null
}

// ----------------------------------------------------------------------------
// deliveryLog shape + helpers
// ----------------------------------------------------------------------------

export const DISPATCH_MAX_ATTEMPTS = 4
/** Backoff after the Nth failed attempt: 1h, 6h, 24h; the 4th failure is terminal. */
const RETRY_BACKOFF_MS = [3_600_000, 6 * 3_600_000, 24 * 3_600_000]
/** Another runner's dispatch claim older than this is considered dead. */
const CLAIM_STALE_MS = 5 * 60_000

export type DeliveryLogEntry = {
  label: string
  to: string | null
  email: string | null
  phone: string | null
  status: "DELIVERED" | "FAILED" | "QUEUED" | "NO_PROVIDER_CONFIGURED" | "SKIPPED"
  providerMessageId?: string | null
  error?: string | null
  attemptedAt?: string | null
  attempts: number
  nextAttemptAt?: string | null
}

export type DeliveryLog = {
  note: string
  deliveryMarker?: string
  templateKey?: string
  attemptCount: number
  nextAttemptAt?: string | null
  /** true = never re-dispatch (institution-disabled, exhausted, or terminal status). */
  terminal?: boolean
  dispatchClaimedAt?: string | null
  perRecipient: DeliveryLogEntry[]
}

export function parseDeliveryLog(json: string | null | undefined): DeliveryLog {
  const empty: DeliveryLog = { note: "", attemptCount: 0, perRecipient: [] }
  if (!json) return empty
  try {
    const parsed = JSON.parse(json) as Partial<DeliveryLog>
    return {
      ...empty,
      ...parsed,
      attemptCount: typeof parsed.attemptCount === "number" ? parsed.attemptCount : 0,
      perRecipient: Array.isArray(parsed.perRecipient) ? parsed.perRecipient : [],
    }
  } catch {
    return empty
  }
}

function resolveTo(channel: string, r: Recipient): string | null {
  if (channel === "EMAIL") return (r.email ?? "").trim() || null
  if (channel === "SMS" || channel === "WHATSAPP") return (r.phone ?? "").trim() || null
  return (r.email ?? "").trim() || r.label
}

function backoffAfter(attempts: number): string | null {
  if (attempts >= DISPATCH_MAX_ATTEMPTS) return null // exhausted — terminal for this recipient
  const ms = RETRY_BACKOFF_MS[Math.min(attempts - 1, RETRY_BACKOFF_MS.length - 1)]
  return new Date(Date.now() + ms).toISOString()
}

function earliestRetry(log: DeliveryLog): string | null {
  let earliest: string | null = null
  for (const entry of log.perRecipient) {
    if (entry.status === "FAILED" && entry.nextAttemptAt) {
      if (!earliest || entry.nextAttemptAt < earliest) earliest = entry.nextAttemptAt
    }
  }
  return earliest
}

function isRetryDue(log: DeliveryLog, now: Date): boolean {
  if (log.terminal) return false
  const due = log.nextAttemptAt ?? earliestRetry(log)
  return Boolean(due && new Date(due).getTime() <= now.getTime())
}

/**
 * Optimistic claim so two concurrent sweeps cannot dispatch the same record.
 * The claim lives INSIDE deliveryLog (no schema change): a conditional
 * updateMany on the exact previous JSON wins only once; a crashed runner's
 * claim goes stale after CLAIM_STALE_MS and the row becomes recoverable.
 */
async function claimForDispatch(
  rec: { id: string; status: string; deliveryLog: string | null },
  dbc: Prisma.TransactionClient,
): Promise<DeliveryLog | null> {
  const log = parseDeliveryLog(rec.deliveryLog)
  if (log.dispatchClaimedAt && Date.now() - new Date(log.dispatchClaimedAt).getTime() < CLAIM_STALE_MS) {
    return null // claimed by a live runner
  }
  const claimed: DeliveryLog = { ...log, dispatchClaimedAt: new Date().toISOString() }
  const res = await dbc.communicationRecord.updateMany({
    where: { id: rec.id, status: rec.status, deliveryLog: rec.deliveryLog ?? "" },
    data: { deliveryLog: JSON.stringify(claimed) },
  })
  return res.count === 1 ? log : null
}

// ----------------------------------------------------------------------------
// prepareCommunication — compose + (for immediate sends) real dispatch
// ----------------------------------------------------------------------------

/**
 * Prepare + attempt delivery of a communication. Delivery is HONEST:
 *   - EMAIL / SMS / WHATSAPP without a configured provider → NO_PROVIDER_CONFIGURED
 *   - provider available but institution disabled the channel → FAILED (terminal)
 *   - provider available + enabled → the row is created QUEUED and dispatched
 *     through the SAME core the sweep uses (crash leaves a recoverable QUEUED
 *     row); the returned status is the post-dispatch status.
 *   - IN_PLATFORM / ANNOUNCEMENT_* → SENT, provider=IN_PLATFORM (the record
 *     row is the delivery).
 *   - scheduledFor in the future → SCHEDULED (the sweep owns it).
 */
export async function prepareCommunication(
  input: PrepareCommunicationInput,
  dbc: Prisma.TransactionClient = db,
): Promise<PreparedCommunication> {
  const channel = input.channel
  const isProviderChannel = channel === "EMAIL" || channel === "SMS" || channel === "WHATSAPP"
  const isFuture = Boolean(input.scheduledFor && input.scheduledFor.getTime() > Date.now() + 30_000)
  const recipients = input.recipients.slice(0, 500)

  const config = await getCommunicationConfig(input.institutionId, dbc)
  const channelConfig = isProviderChannel
    ? channel === "EMAIL"
      ? config.email
      : channel === "SMS"
        ? config.sms
        : config.whatsapp
    : null

  let initialStatus: string
  let note: string
  let terminal = false

  if (recipients.length === 0) {
    initialStatus = "FAILED"
    note = "No recipients supplied — nothing to deliver."
    terminal = true
  } else if (isFuture) {
    initialStatus = "SCHEDULED"
    note = "Scheduled — dispatch happens when the scheduled time arrives."
  } else if (!isProviderChannel) {
    initialStatus = "QUEUED"
    note = "In-platform delivery — the record row is the delivery."
  } else if (channelConfig && !channelConfig.available) {
    initialStatus = "NO_PROVIDER_CONFIGURED"
    note = channelConfig.hint
    terminal = true // terminal by definition — no credentials can appear mid-flight
  } else if (channelConfig && !channelConfig.enabled) {
    initialStatus = "FAILED"
    note = channelConfig.disabledReason as string
    terminal = true
  } else {
    initialStatus = "QUEUED"
    note = "Queued for provider dispatch."
  }

  const brand = await brandingSnapshot(input.institutionId, dbc)

  // createdById is a real FK to User. Queue handlers and platform glue pass
  // sentinel ids like "system" — storing them verbatim would violate the FK
  // (P2003). An unknown actor id resolves to NULL (honest: audit row is
  // system-attributed); a real user id is kept.
  let actorId: string | null = input.createdById ?? null
  if (actorId) {
    const actor = await dbc.user.findUnique({ where: { id: actorId }, select: { id: true } })
    if (!actor) actorId = null
  }

  const perRecipient: DeliveryLogEntry[] = recipients.map((r) => ({
    label: r.label,
    to: resolveTo(channel, r),
    email: (r.email ?? "").trim() || null,
    phone: (r.phone ?? "").trim() || null,
    status: initialStatus === "NO_PROVIDER_CONFIGURED" ? "NO_PROVIDER_CONFIGURED" : initialStatus === "FAILED" ? "FAILED" : "QUEUED",
    error: initialStatus === "FAILED" ? note : null,
    attempts: 0,
  }))

  const log: DeliveryLog = {
    note,
    ...(input.templateKey ? { templateKey: input.templateKey } : {}),
    ...(input.deliveryMarker ? { deliveryMarker: input.deliveryMarker } : {}),
    attemptCount: 0,
    nextAttemptAt: null,
    terminal,
    perRecipient,
  }

  const record = await dbc.communicationRecord.create({
    data: {
      institutionId: input.institutionId,
      channel,
      audienceType: input.audienceType,
      subject: input.subject?.slice(0, 200) ?? null,
      body: input.body.slice(0, 20_000),
      status: initialStatus,
      recipients: JSON.stringify(recipients),
      recipientCount: recipients.length,
      deliveryLog: JSON.stringify(log),
      provider: null,
      providerMessageId: null,
      failureReason: initialStatus === "FAILED" ? note : null,
      scheduledFor: input.scheduledFor ?? null,
      sentAt: null,
      relatedStudentUserId: input.relatedStudentUserId ?? null,
      relatedLeadId: input.relatedLeadId ?? null,
      relatedApplicationId: input.relatedApplicationId ?? null,
      brandSnapshot: JSON.stringify(brand),
      createdById: actorId,
    },
    select: { id: true, status: true, recipientCount: true, deliveryLog: true, channel: true },
  })

  // Immediate sends: dispatch NOW through the shared core. If this process
  // crashes mid-dispatch, the row stays QUEUED and the sweep recovers it.
  if (initialStatus === "QUEUED") {
    const result = await dispatchCommunicationRecord({
      id: record.id,
      status: record.status,
      channel: record.channel,
      subject: input.subject?.slice(0, 200) ?? null,
      body: input.body.slice(0, 20_000),
      deliveryLog: record.deliveryLog,
      brandSnapshot: JSON.stringify(brand),
      recipientCount: recipients.length,
    }, dbc)
    return {
      id: record.id,
      status: result.status,
      recipientCount: record.recipientCount,
      deliveryNote: result.note,
      provider: result.provider,
      providerMessageId: result.providerMessageId,
    }
  }

  return {
    id: record.id,
    status: record.status,
    recipientCount: record.recipientCount,
    deliveryNote: note,
    provider: null,
    providerMessageId: null,
  }
}

// ----------------------------------------------------------------------------
// Shared dispatch core (used by prepareCommunication AND the sweep)
// ----------------------------------------------------------------------------

export type DispatchableRecord = {
  id: string
  status: string
  channel: string
  subject: string | null
  body: string
  deliveryLog: string | null
  brandSnapshot: string | null
  recipientCount: number
}

export type DispatchOutcome = {
  id: string
  status: string
  note: string
  provider: string | null
  providerMessageId: string | null
  delivered: number
  failed: number
}

/**
 * Attempt one record's delivery through the honest pipeline. Idempotent and
 * retry-aware: DELIVERED recipients are never re-sent; failed recipients are
 * retried only when their nextAttemptAt has arrived; per-recipient attempts
 * cap at DISPATCH_MAX_ATTEMPTS (1h/6h/24h backoff).
 *
 * PHASE 9 (WP-3b) — RLS rewiring: `dbc` (additive, optional last parameter).
 * When called inside a tenant transaction the CommunicationRecord claim/read/
 * updates inherit the tenant GUC; standalone callers keep the shared default.
 * NOTE: provider I/O (SMTP/Resend/Twilio/Meta) happens inside the caller's
 * transaction when dbc is provided — attempt-capped by design (the delivery
 * honesty contract bounds the work; retryable records are re-claimed by the
 * sweep, so a long dispatch can never block the transaction indefinitely).
 */
export async function dispatchCommunicationRecord(
  rec: DispatchableRecord,
  dbc: Prisma.TransactionClient = db,
): Promise<DispatchOutcome> {
  const noop: DispatchOutcome = {
    id: rec.id, status: rec.status, note: "Not dispatchable", provider: null, providerMessageId: null, delivered: 0, failed: 0,
  }
  // SENT / CANCELLED / NO_PROVIDER_CONFIGURED are terminal — never re-dispatched.
  if (["SENT", "CANCELLED", "NO_PROVIDER_CONFIGURED", "DRAFT"].includes(rec.status)) return noop

  const claimed = await claimForDispatch(rec, dbc)
  if (!claimed) return { ...noop, note: "Claimed by another dispatch run" }

  const log = claimed
  // Read the authoritative recipients snapshot + brand (the claimed snapshot may be stale).
  const fresh = await dbc.communicationRecord.findUnique({
    where: { id: rec.id },
    select: { recipients: true, brandSnapshot: true, subject: true, body: true, status: true, institutionId: true },
  })
  if (!fresh) return noop
  const recipients: Recipient[] = (() => {
    try {
      const parsed = JSON.parse(fresh.recipients ?? "[]") as Recipient[]
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })()

  const brand = (() => {
    try {
      const parsed = JSON.parse(fresh.brandSnapshot ?? "{}") as { institutionName?: string; logoUrl?: string | null; primaryColor?: string | null }
      return {
        institutionName: parsed.institutionName ?? "EduCompass",
        logoUrl: parsed.logoUrl ?? null,
        primaryColor: parsed.primaryColor ?? null,
      }
    } catch {
      return { institutionName: "EduCompass", logoUrl: null, primaryColor: null }
    }
  })()

  const channel = rec.channel
  const isProviderChannel = channel === "EMAIL" || channel === "SMS" || channel === "WHATSAPP"
  const now = new Date()

  // ---- resolve provider posture (re-evaluated at dispatch time) ----------------
  const config = await getCommunicationConfig(fresh.institutionId, dbc)
  const channelConfig = isProviderChannel
    ? channel === "EMAIL"
      ? config.email
      : channel === "SMS"
        ? config.sms
        : config.whatsapp
    : null

  const noteFor = (status: string): string => {
    if (status === "SENT") return "Delivered."
    if (status === "PARTIALLY_SENT") return "Partially delivered — remaining recipients follow the retry backoff."
    if (status === "FAILED") return "Delivery failed — retries follow the documented backoff (1h/6h/24h, max 4 attempts)."
    return ""
  }

  // ---- terminal postures -------------------------------------------------------
  if (isProviderChannel && channelConfig && !channelConfig.available) {
    const note = channelConfig.hint
    const nextLog: DeliveryLog = {
      ...log,
      note,
      attemptCount: log.attemptCount,
      nextAttemptAt: null,
      terminal: true,
      dispatchClaimedAt: null,
      perRecipient: log.perRecipient.map((e) => ({
        ...e,
        status: "NO_PROVIDER_CONFIGURED",
        error: note,
        nextAttemptAt: null,
      })),
    }
    await dbc.communicationRecord.update({
      where: { id: rec.id },
      data: {
        status: "NO_PROVIDER_CONFIGURED",
        sentAt: null,
        provider: null,
        providerMessageId: null,
        failureReason: note,
        deliveryLog: JSON.stringify(nextLog),
      },
    })
    return { id: rec.id, status: "NO_PROVIDER_CONFIGURED", note, provider: null, providerMessageId: null, delivered: 0, failed: 0 }
  }

  if (isProviderChannel && channelConfig && !channelConfig.enabled) {
    const note = channelConfig.disabledReason as string
    const nextLog: DeliveryLog = {
      ...log,
      note,
      attemptCount: log.attemptCount,
      nextAttemptAt: null,
      terminal: true,
      dispatchClaimedAt: null,
      perRecipient: log.perRecipient.map((e) => ({ ...e, status: "FAILED", error: note, nextAttemptAt: null })),
    }
    await dbc.communicationRecord.update({
      where: { id: rec.id },
      data: {
        status: "FAILED",
        sentAt: null,
        provider: null,
        providerMessageId: null,
        failureReason: note,
        deliveryLog: JSON.stringify(nextLog),
      },
    })
    return { id: rec.id, status: "FAILED", note, provider: null, providerMessageId: null, delivered: 0, failed: 0 }
  }

  // ---- IN_PLATFORM / ANNOUNCEMENT_* : the row IS the delivery -------------------
  if (!isProviderChannel) {
    const nextLog: DeliveryLog = {
      ...log,
      note: "Delivered in-platform (visible in the institution communication feed).",
      attemptCount: log.attemptCount + 1,
      nextAttemptAt: null,
      terminal: true,
      dispatchClaimedAt: null,
      perRecipient: log.perRecipient.map((e, i) => ({
        ...e,
        to: e.to ?? resolveTo(channel, recipients[i] ?? { label: e.label }),
        status: "DELIVERED",
        attemptedAt: now.toISOString(),
        attempts: e.attempts + 1,
        error: null,
        providerMessageId: null,
      })),
    }
    await dbc.communicationRecord.update({
      where: { id: rec.id },
      data: {
        status: "SENT",
        sentAt: now,
        provider: "IN_PLATFORM",
        providerMessageId: null,
        failureReason: null,
        deliveryLog: JSON.stringify(nextLog),
      },
    })
    return {
      id: rec.id,
      status: "SENT",
      note: nextLog.note,
      provider: "IN_PLATFORM",
      providerMessageId: null,
      delivered: nextLog.perRecipient.length,
      failed: 0,
    }
  }

  // ---- real provider dispatch (EMAIL / SMS / WHATSAPP) --------------------------
  const subject = fresh.subject ?? `Message from ${brand.institutionName}`
  const html = channel === "EMAIL" ? renderBrandedHtml(brand, subject, fresh.body) : null

  const entries: DeliveryLogEntry[] = log.perRecipient.map((e, i) => ({
    ...e,
    to: e.to ?? resolveTo(channel, recipients[i] ?? { label: e.label }),
  }))

  let provider: string | null = null
  let delivered = 0
  let failed = 0
  let firstDeliveredMessageId: string | null = null

  for (const entry of entries) {
    // NEVER re-send a delivered recipient.
    if (entry.status === "DELIVERED") continue
    // Not eligible yet (retry backoff).
    if (entry.nextAttemptAt && new Date(entry.nextAttemptAt).getTime() > now.getTime()) continue
    // Exhausted.
    if (entry.attempts >= DISPATCH_MAX_ATTEMPTS) continue

    const address = entry.to
    if (!address) {
      entry.status = "FAILED"
      entry.error =
        channel === "EMAIL"
          ? "No email address on file — recipient not reachable on this channel"
          : "No phone number on file — recipient not reachable on this channel"
      entry.attempts = DISPATCH_MAX_ATTEMPTS // terminal: the address can never appear mid-flight
      entry.nextAttemptAt = null
      failed += 1
      continue
    }

    entry.attempts += 1
    entry.attemptedAt = now.toISOString()
    let result: ProviderSendResult
    if (channel === "EMAIL") {
      if (config.email.provider === "SMTP") {
        provider = "SMTP"
        result = await sendEmailViaSmtp({ to: address, subject, text: fresh.body, html })
      } else {
        provider = "RESEND"
        result = await sendEmailViaResend({ to: address, subject, text: fresh.body, html })
      }
    } else if (channel === "SMS") {
      if (config.sms.provider === "TWILIO") {
        provider = "TWILIO"
        result = await sendSmsViaTwilio({ to: address, body: fresh.body })
      } else {
        provider = "MSG91"
        result = await sendSmsViaMsg91({ to: address, body: fresh.body })
      }
    } else {
      provider = "META"
      result = await sendWhatsappViaMeta({ to: address, body: fresh.body })
    }

    if (result.ok) {
      entry.status = "DELIVERED"
      entry.providerMessageId = result.providerMessageId ?? null
      entry.error = null
      entry.nextAttemptAt = null
      delivered += 1
      if (!firstDeliveredMessageId) firstDeliveredMessageId = entry.providerMessageId
    } else {
      entry.status = "FAILED"
      entry.error = result.error ?? "Provider error"
      entry.nextAttemptAt = backoffAfter(entry.attempts)
      failed += 1
    }
  }

  // ---- aggregate record status --------------------------------------------------
  // Cumulative per-recipient state decides the record status: a retry run that
  // recovers the last failed recipient turns a PARTIALLY_SENT record into SENT
  // even though this run itself only delivered one recipient (skipped ones are
  // already DELIVERED from earlier attempts).
  const total = entries.length
  const deliveredTotal = entries.filter((e) => e.status === "DELIVERED").length
  const finalStatus =
    total > 0 && deliveredTotal === total ? "SENT" : deliveredTotal > 0 ? "PARTIALLY_SENT" : "FAILED"
  const nextAttemptAt = finalStatus === "SENT" ? null : earliestRetry({ ...log, perRecipient: entries })
  const terminal = finalStatus !== "SENT" && !nextAttemptAt
  const note =
    noteFor(finalStatus) ||
    (finalStatus === "FAILED" ? "Delivery failed — all recipient attempts are exhausted." : "")

  const nextLog: DeliveryLog = {
    ...log,
    note: `${note} (attempt ${log.attemptCount + 1}: ${delivered} delivered, ${failed} failed/not-eligible of ${total})`,
    attemptCount: log.attemptCount + 1,
    nextAttemptAt,
    terminal,
    dispatchClaimedAt: null,
    perRecipient: entries,
  }

  await dbc.communicationRecord.update({
    where: { id: rec.id },
    data: {
      status: finalStatus,
      sentAt: finalStatus === "SENT" ? now : null,
      provider: deliveredTotal > 0 ? provider : null, // set only when a real provider delivered
      providerMessageId: deliveredTotal > 0 ? firstDeliveredMessageId : null,
      failureReason: finalStatus === "SENT" ? null : note,
      deliveryLog: JSON.stringify(nextLog),
    },
  })

  return {
    id: rec.id,
    status: finalStatus,
    note: nextLog.note,
    provider: delivered > 0 ? provider : null,
    providerMessageId: delivered > 0 ? firstDeliveredMessageId : null,
    delivered,
    failed,
  }
}

// ----------------------------------------------------------------------------
// Sweep — dispatch due scheduled/queued/retryable communications
// ----------------------------------------------------------------------------

/**
 * Dispatch due scheduled communications (sweep endpoint / cron). Picks up:
 *   • SCHEDULED rows whose scheduledFor has arrived,
 *   • QUEUED rows (crash recovery from prepareCommunication),
 *   • FAILED / PARTIALLY_SENT rows whose retry backoff has elapsed.
 * SENT / NO_PROVIDER_CONFIGURED / terminal-FAILED rows are never touched.
 */
export async function dispatchDueCommunications(institutionId: string, dbc: Prisma.TransactionClient = db) {
  const now = new Date()

  const scheduled = await dbc.communicationRecord.findMany({
    where: { institutionId, status: "SCHEDULED", scheduledFor: { lte: now } },
    orderBy: { scheduledFor: "asc" },
    take: 50,
  })
  const queued = await dbc.communicationRecord.findMany({
    where: { institutionId, status: "QUEUED" },
    orderBy: { createdAt: "asc" },
    take: 50,
  })
  // SQLite cannot filter JSON columns server-side — bounded client-side scan.
  const retryCandidates = await dbc.communicationRecord.findMany({
    where: { institutionId, status: { in: ["FAILED", "PARTIALLY_SENT"] } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  })
  const retryable = retryCandidates.filter((r) => isRetryDue(parseDeliveryLog(r.deliveryLog), now))

  const seen = new Set<string>()
  const targets = [...scheduled, ...queued, ...retryable].filter((r) => {
    if (seen.has(r.id)) return false
    seen.add(r.id)
    return true
  })

  const outcomes: Array<{ id: string; status: string }> = []
  for (const rec of targets) {
    const result = await dispatchCommunicationRecord({
      id: rec.id,
      status: rec.status,
      channel: rec.channel,
      subject: rec.subject,
      body: rec.body,
      deliveryLog: rec.deliveryLog,
      brandSnapshot: rec.brandSnapshot,
      recipientCount: rec.recipientCount,
    }, dbc)
    outcomes.push({ id: rec.id, status: result.status })
  }
  return outcomes
}
