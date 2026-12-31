// ============================================================================
// PHASE 9 — Transactional communication glue (platform-level entry point)
// ============================================================================
// Single, well-typed entry point for PLATFORM transactional messages that must
// reach a real out-of-band channel when a provider is configured:
//
//   • self-service password recovery (Phase 9 security completion)
//   • payment notifications (Phase 5 billing notifications)
//   • subscription lifecycle alerts
//   • institution onboarding invitations (Phase 9)
//
// Delivery honesty contract (never relaxed):
//   • No provider configured  → CommunicationRecord status NO_PROVIDER_CONFIGURED,
//     result.ok = false, and the caller must treat the message as NOT SENT.
//   • Provider configured     → the provider adapter in
//     src/lib/crm/communications.ts performs the real delivery (RESEND HTTP
//     API / SMTP via nodemailer / Meta WhatsApp Cloud API). Failures are
//     recorded and returned — never swallowed, never faked.
//   • Every attempt (successful or not) leaves a CommunicationRecord audit row
//     with the per-recipient delivery log.
//
// Tenant scoping: institutionId is ALWAYS supplied by trusted server code (a
// session-derived institution, or null for platform-level flows, which record
// against the internal platform audit institution — never against a real
// tenant). Institution ids coming from the browser are never trusted here.
// ============================================================================

import { db } from "@/lib/db"
import { platformAuditInstitutionId } from "@/lib/billing/plans"
import { prepareCommunication, type Recipient } from "@/lib/crm/communications"

export type TransactionalEmailInput = {
  /** null = platform-level flow (password recovery, platform billing alerts). */
  institutionId: string | null
  to: string
  toLabel?: string
  userId?: string | null
  subject: string
  /** Plain-text body; the email template engine wraps it with branding when the institution has one. */
  body: string
  /** Machine-readable purpose, e.g. PASSWORD_RECOVERY | PAYMENT_RECEIPT | SUBSCRIPTION_ALERT | ONBOARDING_INVITE. */
  templateKey: string
  audienceType?: string
  relatedStudentUserId?: string | null
  /** Actor for the audit row (null = system). */
  createdById?: string | null
}

export type TransactionalSendResult = {
  ok: boolean
  status: string
  provider: string | null
  recordId: string | null
  note: string
}

/**
 * Send one transactional email through the Phase 6 communication pipeline.
 * Returns an honest result the caller MUST surface (e.g. the password-recovery
 * endpoint answers "reset email NOT sent — no email provider configured" rather
 * than pretending success).
 */
export async function sendTransactionalEmail(
  input: TransactionalEmailInput,
): Promise<TransactionalSendResult> {
  const email = String(input.to ?? "").trim()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      status: "FAILED",
      provider: null,
      recordId: null,
      note: "Invalid recipient email — nothing was sent.",
    }
  }

  const recipient: Recipient = {
    userId: input.userId ?? null,
    email,
    label: input.toLabel?.slice(0, 120) || email,
  }

  const result = await prepareCommunication({
    institutionId: input.institutionId ?? (await platformAuditInstitutionId()),
    channel: "EMAIL",
    audienceType: input.audienceType ?? "STAFF",
    subject: input.subject.slice(0, 200),
    body: `[${input.templateKey}] ${input.body}`.slice(0, 20_000),
    recipients: [recipient],
    scheduledFor: null,
    relatedStudentUserId: input.relatedStudentUserId ?? null,
    createdById: input.createdById ?? "system",
  })

  return {
    ok: result.status === "SENT",
    status: result.status,
    provider: null,
    recordId: result.id,
    note: result.deliveryNote,
  }
}

/**
 * Prune expired password-recovery tokens. Wired into the daily platform
 * maintenance tick so the table cannot grow unbounded.
 */
export async function pruneExpiredPasswordResetTokens(): Promise<number> {
  const gone = await db.passwordResetToken.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  })
  return gone.count
}
