// ============================================================================
// PHASE 6 — Communication centre (honest delivery status)
// ============================================================================
// PROVIDER REALITY (mirrors the Phase 5 posture): this platform has NO email
// or SMS provider configured. providerStatuses() inspects the actual
// environment; emailStatuses/smsStatuses are only marked configured when the
// corresponding credentials exist. A channel without a provider NEVER reports
// SENT — records stay NO_PROVIDER_CONFIGURED (or SCHEDULED/QUEUED/DRAFT).
//
// In-platform notifications are different: the CommunicationRecord row IS the
// delivery mechanism (it appears in the institution feed), so channel
// IN_PLATFORM is marked SENT with provider=IN_PLATFORM.
//
// Phase 4 branding is snapshotted at compose time (brandSnapshot) so the
// history reflects what the institution actually looked like when composed.
// ============================================================================

import { db } from "@/lib/db"

export type ChannelProviderStatus = {
  channel: "EMAIL" | "SMS"
  configured: boolean
  provider: string | null
  hint: string
}

/**
 * Inspect the REAL environment. Deliberately conservative: a provider counts
 * as configured only when its key env vars are all set.
 */
export function providerStatuses(): ChannelProviderStatus[] {
  const smtpReady = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_PORT && (process.env.SMTP_USER ?? "") !== "" && process.env.SMTP_PASS,
  )
  const resendReady = Boolean(process.env.RESEND_API_KEY)
  const emailConfigured = smtpReady || resendReady

  const twilioReady = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER)
  const msg91Ready = Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_SENDER_ID)
  const smsConfigured = twilioReady || msg91Ready

  return [
    {
      channel: "EMAIL",
      configured: emailConfigured,
      provider: smtpReady ? "SMTP" : resendReady ? "RESEND" : null,
      hint: "Set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS (or RESEND_API_KEY) to enable real email delivery.",
    },
    {
      channel: "SMS",
      configured: smsConfigured,
      provider: twilioReady ? "TWILIO" : msg91Ready ? "MSG91" : null,
      hint: "Set TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER (or MSG91_AUTH_KEY/MSG91_SENDER_ID) to enable real SMS delivery.",
    },
  ]
}

/** Phase 4 branding snapshot for compose-time continuity. */
export async function brandingSnapshot(institutionId: string): Promise<{
  institutionName: string
  logoUrl: string | null
  primaryColor: string | null
}> {
  const inst = await db.institution.findUnique({
    where: { id: institutionId },
    select: { name: true, logoUrl: true },
  })
  const settings = await db.institutionSetting.findMany({
    where: { institutionId, key: { in: ["branding_primary_color", "branding_primaryColor"] } },
    select: { key: true, value: true },
  })
  return {
    institutionName: inst?.name ?? "Institution",
    logoUrl: inst?.logoUrl ?? null,
    primaryColor: settings[0]?.value ?? null,
  }
}

export type Recipient = {
  userId?: string | null
  email?: string | null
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
  /** Machine-readable purpose (system jobs), recorded in the delivery log. */
  templateKey?: string | null
  /** Idempotency marker recorded in the delivery log (reminder jobs). */
  deliveryMarker?: string | null
}

export type PreparedCommunication = {
  id: string
  status: string
  recipientCount: number
  deliveryNote: string
}

/**
 * Prepare + attempt delivery of a communication. Delivery is HONEST:
 *   - EMAIL / SMS without a configured provider → status NO_PROVIDER_CONFIGURED
 *   - EMAIL / SMS with a provider → the provider adapter belongs here; today
 *     no adapter ships (no credentials), so the same honest status applies and
 *     the provider attempt is a documented extension point.
 *   - IN_PLATFORM / ANNOUNCEMENT_* → status SENT, provider=IN_PLATFORM (the
 *     record row is the delivery).
 *   - scheduledFor in the future → status SCHEDULED (a sweep/queued job owns it).
 */
export async function prepareCommunication(
  input: PrepareCommunicationInput,
): Promise<PreparedCommunication> {
  const providers = providerStatuses()
  const providerFor = providers.find((p) => p.channel === input.channel)

  let status: string
  let deliveryNote: string
  let provider: string | null = null

  const isFuture = input.scheduledFor && input.scheduledFor.getTime() > Date.now() + 30_000

  if (isFuture) {
    status = "SCHEDULED"
    deliveryNote = "Scheduled — dispatch happens when the scheduled time arrives."
  } else if (input.channel === "EMAIL" || input.channel === "SMS") {
    if (providerFor?.configured) {
      // Extension point: call the provider adapter here. No credentials exist
      // in any current environment, so this branch stays a documented stub.
      status = "FAILED"
      deliveryNote = `Provider ${providerFor.provider} is configured but no delivery adapter is implemented yet — nothing was sent.`
    } else {
      status = "NO_PROVIDER_CONFIGURED"
      deliveryNote = providerFor?.hint ?? "No provider configured — the message was NOT sent."
    }
  } else {
    status = "SENT"
    provider = "IN_PLATFORM"
    deliveryNote = "Delivered in-platform (visible in the institution communication feed)."
  }

  const brand = await brandingSnapshot(input.institutionId)

  const record = await db.communicationRecord.create({
    data: {
      institutionId: input.institutionId,
      channel: input.channel,
      audienceType: input.audienceType,
      subject: input.subject?.slice(0, 200) ?? null,
      body: input.body.slice(0, 20_000),
      status,
      recipients: JSON.stringify(input.recipients.slice(0, 500)),
      recipientCount: input.recipients.length,
      deliveryLog: JSON.stringify({
        note: deliveryNote,
        // Optional provenance fields for system/reminder jobs — additive keys,
        // consumed by the reminder idempotency scan (reminderAlreadySent).
        ...(input.deliveryMarker ? { deliveryMarker: input.deliveryMarker } : {}),
        ...(input.templateKey ? { templateKey: input.templateKey } : {}),
        perRecipient: input.recipients.slice(0, 500).map((r) => ({
          label: r.label,
          email: r.email ?? null,
          status: status === "SENT" ? "DELIVERED" : status,
        })),
      }),
      provider,
      providerMessageId: null,
      failureReason: status === "FAILED" ? deliveryNote : null,
      scheduledFor: input.scheduledFor ?? null,
      sentAt: status === "SENT" ? new Date() : null,
      relatedStudentUserId: input.relatedStudentUserId ?? null,
      relatedLeadId: input.relatedLeadId ?? null,
      relatedApplicationId: input.relatedApplicationId ?? null,
      brandSnapshot: JSON.stringify(brand),
      createdById: input.createdById,
    },
    select: { id: true, status: true, recipientCount: true },
  })

  return {
    id: record.id,
    status: record.status,
    recipientCount: record.recipientCount,
    deliveryNote,
  }
}

export type CommunicationConfig = {
  /** Reminder scan window in hours — appointments starting inside it get reminders. */
  reminderHoursAhead: number
  email: { sendable: boolean }
  sms: { sendable: boolean }
  whatsapp: { sendable: boolean }
}

/**
 * Phase 9 — communication capability snapshot for background reminder jobs.
 * Values are HONEST and derived from what actually exists:
 *   • EMAIL / SMS are sendable only when a real provider is configured — the
 *     same providerStatuses() check prepareCommunication applies, so a channel
 *     the job skips never produces a record, and one it attempts is still
 *     honestly recorded as NO_PROVIDER_CONFIGURED if delivery cannot happen.
 *   • WHATSAPP is never sendable — no provider adapter exists in this codebase.
 *   • reminderHoursAhead defaults to 24, matching the APPOINTMENT_APPROACHING
 *     workflow sweep default (no per-institution setting exists yet).
 */
export async function getCommunicationConfig(_institutionId: string): Promise<CommunicationConfig> {
  const providers = providerStatuses()
  return {
    reminderHoursAhead: 24,
    email: { sendable: providers.find((p) => p.channel === "EMAIL")?.configured ?? false },
    sms: { sendable: providers.find((p) => p.channel === "SMS")?.configured ?? false },
    whatsapp: { sendable: false },
  }
}

/** Dispatch due scheduled communications (sweep endpoint / cron). */
export async function dispatchDueCommunications(institutionId: string) {
  const due = await db.communicationRecord.findMany({
    where: {
      institutionId,
      status: "SCHEDULED",
      scheduledFor: { lte: new Date() },
    },
    orderBy: { scheduledFor: "asc" },
    take: 50,
  })

  const outcomes: Array<{ id: string; status: string }> = []
  for (const rec of due) {
    const providers = providerStatuses()
    const providerFor = providers.find((p) => p.channel === rec.channel)
    let newStatus: string
    let note: string
    let provider: string | null = null

    if (rec.channel === "EMAIL" || rec.channel === "SMS") {
      newStatus = "NO_PROVIDER_CONFIGURED"
      note = providerFor?.hint ?? "No provider configured — the scheduled message was NOT sent."
    } else {
      newStatus = "SENT"
      provider = "IN_PLATFORM"
      note = "Delivered in-platform on schedule."
    }

    await db.communicationRecord.update({
      where: { id: rec.id },
      data: {
        status: newStatus,
        sentAt: newStatus === "SENT" ? new Date() : null,
        provider,
        failureReason: newStatus === "FAILED" ? note : null,
        deliveryLog: JSON.stringify({ note, dispatchedAt: new Date().toISOString() }),
      },
    })
    outcomes.push({ id: rec.id, status: newStatus })
  }
  return outcomes
}
