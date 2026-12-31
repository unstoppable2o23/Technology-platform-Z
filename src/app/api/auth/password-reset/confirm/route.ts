// ============================================================================
// PHASE 9 (WP-2) — POST /api/auth/password-reset/confirm
// ============================================================================
// Consumes a one-time hashed token and sets a new password.
//
//   • Rate limit: 10 / hour per client IP (pluggable Phase 9 store) →
//     key pwd-confirm:ip:<ip>; exceeding it returns 429 + Retry-After.
//   • Missing / expired / already-used tokens ALL return the same generic
//     400 INVALID_OR_EXPIRED_TOKEN — no token-state oracle.
//   • Password must match the signup policy (>= 8 chars, see
//     src/app/api/auth/signup/route.ts).
//   • On success the endpoint performs, in ONE transaction: mark token used,
//     re-hash the password with the existing PBKDF2-SHA512 (100k) hashPassword,
//     invalidate every other pending token of the user, write AuditLog +
//     TenantAuditLog entries; then clears the account's login lockout and
//     logs `auth.password.reset_completed`. The response never echoes any
//     password material.
// ============================================================================
import { NextRequest, NextResponse } from "next/server"
import { rateLimitAsync } from "@/lib/rate-limit"
import { confirmPasswordReset, PASSWORD_MIN_LENGTH } from "@/lib/security/password-recovery"
import { requestMeta } from "@/lib/tenant/audit"

const RESET_CONFIRM_LIMIT = 10
const RESET_CONFIRM_WINDOW_MS = 60 * 60 * 1000

export async function POST(req: NextRequest) {
  const { ip, userAgent } = requestMeta(req as unknown as Request)

  // Per-IP limit (fails open when the shared store is unavailable).
  const limit = await rateLimitAsync(`pwd-confirm:ip:${ip ?? "unknown"}`, RESET_CONFIRM_LIMIT, RESET_CONFIRM_WINDOW_MS)
  if (!limit.ok) {
    const retryAfterSeconds = Math.max(1, Math.ceil(limit.retryAfterMs / 1000))
    console.warn(`[auth.password.confirm_rate_limited] ip=${ip ?? "unknown"} retryAfterSeconds=${retryAfterSeconds}`)
    return NextResponse.json(
      { error: "Too many attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
    )
  }

  let body: { token?: unknown; newPassword?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "INVALID_OR_EXPIRED_TOKEN" }, { status: 400 })
  }

  const token = typeof body.token === "string" ? body.token : ""
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : ""

  if (!token) {
    return NextResponse.json({ error: "INVALID_OR_EXPIRED_TOKEN" }, { status: 400 })
  }

  try {
    const result = await confirmPasswordReset({
      token,
      newPassword,
      requestIp: ip,
      userAgent,
    })
    if (result.ok) {
      return NextResponse.json({ ok: true })
    }
    if (result.error === "WEAK_PASSWORD") {
      return NextResponse.json(
        { error: "WEAK_PASSWORD", message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` },
        { status: 400 },
      )
    }
    return NextResponse.json({ error: "INVALID_OR_EXPIRED_TOKEN" }, { status: 400 })
  } catch (err) {
    console.error("[auth.password.reset_completed] internal error:", err)
    return NextResponse.json(
      { error: "PASSWORD_RESET_FAILED", message: "Could not complete the reset — please try again." },
      { status: 500 },
    )
  }
}
