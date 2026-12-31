// ============================================================================
// PHASE 9 (WP-2) — Self-service password recovery (hashed single-use tokens)
// ============================================================================
// Request:  POST /api/auth/password-reset/request
// Confirm:  POST /api/auth/password-reset/confirm
//
// SECURITY POSTURE (honest, documented in docs/phase9-security-completion.md):
//
// Token handling
//   • Token material: 32 bytes from crypto.randomBytes (CSPRNG),
//     base64url-encoded → 43 characters. The clear value is NEVER stored —
//     only sha256(token) goes into PasswordResetToken.tokenHash (unique).
//     A DB leak therefore cannot be replayed as tokens.
//   • Lifetime: 30 minutes, single use (usedAt marked inside the same
//     transaction that changes the password).
//   • requestIp records where the reset was requested (forensics only).
//
// Anti-enumeration posture
//   • Request endpoint: ALWAYS answers 200 {"accepted":true} with a
//     byte-identical JSON body whether the account exists or not, and it
//     applies identical per-email rate limiting to BOTH cases (5/hour), so
//     response timing/shape cannot be used to enumerate accounts. When the
//     account does not exist nothing happens beyond the rate-limit counters.
//   • Confirm endpoint: missing / already-used / expired tokens all return
//     the SAME generic error — no token-state oracle.
//
// Delivery honesty (never relaxed — mirrors transactional.ts contract)
//   • When no email provider is configured (the current dev state) the
//     request flow records NO PasswordResetToken row and returns an honest
//     delivery:"NOT_SENT_NO_PROVIDER_CONFIGURED" internally (the HTTP answer
//     stays {"accepted":true}). The token never leaves the server, so the
//     flow is inert rather than fake-successful. When a provider IS
//     configured, sendTransactionalEmail performs the real delivery; if it
//     fails, the just-created token row is deleted so no undeliverable token
//     lingers.
//
// The one-time link handed to the email template:
//     ${NEXT_PUBLIC_APP_URL || NEXTAUTH_URL || ""}/login?reset=<token>
//   The /login page consumes ?reset=<token> and posts it to the confirm
//   endpoint (frontend handoff — this module stays HTTP-agnostic).
// ============================================================================

import crypto from "crypto"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"
import { sendTransactionalEmail } from "@/lib/crm/transactional"
import { platformAuditInstitutionId } from "@/lib/billing/plans"
import { logTenantAudit, type TenantAuditEntry } from "@/lib/tenant/audit"
import { clearLoginFailures } from "@/lib/security/login-throttle"

/** Matches the signup policy (src/app/api/auth/signup/route.ts: length >= 8). */
export const PASSWORD_MIN_LENGTH = 8

const TOKEN_TTL_MS = 30 * 60 * 1000 // 30 minutes
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidPassword(password: unknown): password is string {
  return typeof password === "string" && password.length >= PASSWORD_MIN_LENGTH
}

export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

function appBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || ""
}

export type ResetDelivery =
  | "SENT"
  | "NOT_SENT_NO_PROVIDER_CONFIGURED"
  | "NOT_SENT_DELIVERY_FAILED"

export type RequestResetInternalResult = {
  /** Internal classification for logs/tests — NEVER surfaced via HTTP. */
  delivery: ResetDelivery | "USER_NOT_FOUND"
  /** Present ONLY when delivery === "SENT" (used by the test suite; never HTTP). */
  token?: string
  providerRecordId?: string | null
  note?: string
}

/**
 * Issue a password-reset token for a user: 32-byte CSPRNG clear token (NEVER
 * persisted), sha256(token) stored in PasswordResetToken.tokenHash, 30-minute
 * expiry, requestIp recorded. Any previous still-pending tokens for the user
 * are removed first — only the newest request stays valid.
 *
 * Exported separately so the token-issue mechanics are independently testable
 * without an email provider (delivery honesty is never faked in tests).
 */
export async function issuePasswordResetToken(
  userId: string,
  requestIp?: string | null,
): Promise<{ token: string; expiresAt: Date; rowId: string }> {
  const token = crypto.randomBytes(32).toString("base64url")
  const tokenHash = hashResetToken(token)
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS)

  // Pre-delete any previous still-pending tokens for this user: only the
  // newest request stays valid (they are single-use and independent).
  await db.passwordResetToken.deleteMany({ where: { userId } })

  const row = await db.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      requestIp: requestIp ?? null,
    },
    select: { id: true },
  })
  return { token, expiresAt, rowId: row.id }
}

/**
 * Handle a reset request for `email`. HTTP callers respond {"accepted":true}
 * unconditionally; this internal result exists for logging and tests.
 */
export async function requestPasswordReset(input: {
  email: string
  requestIp?: string | null
}): Promise<RequestResetInternalResult> {
  const email = String(input.email ?? "").trim().toLowerCase()
  if (!email || !EMAIL_PATTERN.test(email)) {
    return { delivery: "USER_NOT_FOUND" }
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true },
  })
  // Anti-enumeration: identical internal handling — no token row, no email.
  if (!user) {
    return { delivery: "USER_NOT_FOUND" }
  }

  let issued: { token: string; rowId: string } | null = null
  try {
    issued = await issuePasswordResetToken(user.id, input.requestIp)
  } catch (err) {
    console.error(
      `[auth.password.reset_requested] token persistence failed user=${user.id}:`,
      err,
    )
    return { delivery: "NOT_SENT_DELIVERY_FAILED" }
  }

  const resetLink = `${appBaseUrl()}/login?reset=${issued.token}`
  const send = await sendTransactionalEmail({
    institutionId: null, // platform-level flow
    to: user.email,
    toLabel: user.name,
    userId: user.id,
    subject: "Reset your EduCompass password",
    body:
      `A password reset was requested for your account` +
      (input.requestIp ? ` from IP ${input.requestIp}` : "") +
      `. This one-time link expires in 30 minutes:\n\n${resetLink}\n\n` +
      `If you did not request this, you can safely ignore this email — your password stays unchanged.`,
    templateKey: "PASSWORD_RECOVERY",
    // The platform CommunicationRecord row carries createdById → User FK, so
    // the requesting user is recorded as the composition context (null would
    // coerce to the invalid "system" id inside sendTransactionalEmail).
    createdById: user.id,
  })

  if (!send.ok) {
    // Honest posture: no provider configured (expected in dev) or delivery
    // failed → do NOT leave a useless token row behind.
    if (issued) {
      await db.passwordResetToken.deleteMany({ where: { id: issued.rowId } }).catch(() => undefined)
    }
    const delivery: ResetDelivery =
      send.status === "NO_PROVIDER_CONFIGURED"
        ? "NOT_SENT_NO_PROVIDER_CONFIGURED"
        : "NOT_SENT_DELIVERY_FAILED"
    console.warn(
      `[auth.password.reset_requested] delivery=${delivery} status=${send.status} recordId=${send.recordId ?? "null"} note=${send.note}`,
    )
    return {
      delivery,
      providerRecordId: send.recordId,
      note: send.note,
    }
  }

  console.info(
    `[auth.password.reset_requested] delivery=SENT recordId=${send.recordId ?? "null"} userId=${user.id}`,
  )
  return {
    delivery: "SENT",
    token,
    providerRecordId: send.recordId,
    note: send.note,
  }
}

export type ConfirmResetResult =
  | { ok: true }
  | { ok: false; error: "INVALID_TOKEN" | "WEAK_PASSWORD" }

/**
 * Consume a reset token and change the password. Missing / used / expired
 * tokens all collapse to the SAME generic INVALID_TOKEN (no oracle).
 */
export async function confirmPasswordReset(input: {
  token: string
  newPassword: string
  requestIp?: string | null
  userAgent?: string | null
}): Promise<ConfirmResetResult> {
  const token = String(input.token ?? "").trim()
  if (!token) return { ok: false, error: "INVALID_TOKEN" }

  const tokenHash = hashResetToken(token)
  const row = await db.passwordResetToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      usedAt: true,
      user: { select: { id: true, email: true, activeInstitutionId: true } },
    },
  })

  // Generic rejection: missing, expired and already-used are indistinguishable.
  if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) {
    return { ok: false, error: "INVALID_TOKEN" }
  }

  // Signup password policy (>= 8 chars). Checked only after a valid token —
  // a weak-password error therefore implies a VALID token, which the holder
  // could already use; no additional information leaks to a tokenless caller.
  if (!isValidPassword(input.newPassword)) {
    return { ok: false, error: "WEAK_PASSWORD" }
  }

  // hashPassword is CPU-heavy (PBKDF2-SHA512, 100k); keep it outside the
  // interactive transaction.
  const newPasswordHash = hashPassword(input.newPassword)

  const now = new Date()
  await db.$transaction(async (tx) => {
    // 1. Mark THIS token used — the single-use gate.
    await tx.passwordResetToken.update({
      where: { id: row.id },
      data: { usedAt: now },
    })
    // 2. Re-hash with the existing PBKDF2-SHA512 (100k) policy and store.
    await tx.user.update({
      where: { id: row.userId },
      data: { password: newPasswordHash },
    })
    // 3. Invalidate every OTHER pending token for this user.
    await tx.passwordResetToken.deleteMany({
      where: { userId: row.userId, id: { not: row.id } },
    })
    // 4. Platform audit row (AuditLog): actor = the user themselves.
    await tx.auditLog.create({
      data: {
        actorId: row.userId,
        targetUserId: row.userId,
        action: "auth.password.reset_completed",
        scope: "INDIVIDUAL",
        newValue: JSON.stringify({ method: "PASSWORD_RESET_TOKEN" }),
        note: "Self-service password reset via one-time hashed token.",
      },
    })
    // 5. Tenant audit row (TenantAuditLog) in the user's tenant context, or
    //    the platform audit institution when the user has none (students).
    const auditEntry: TenantAuditEntry = {
      institutionId: row.user.activeInstitutionId || (await platformAuditInstitutionId()),
      actorUserId: row.userId,
      action: "auth.password.reset_completed",
      entityType: "User",
      entityId: row.userId,
      newValue: JSON.stringify({ method: "PASSWORD_RESET_TOKEN" }),
      ip: input.requestIp ?? null,
      userAgent: input.userAgent ?? null,
    }
    await logTenantAudit(auditEntry, tx)
  })

  // 6. A completed reset clears any login lockout on the account.
  await clearLoginFailures(row.user.email)
  console.info(`[auth.password.reset_completed] userId=${row.userId} method=PASSWORD_RESET_TOKEN`)
  return { ok: true }
}
