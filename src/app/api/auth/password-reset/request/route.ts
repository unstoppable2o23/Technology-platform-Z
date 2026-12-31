// ============================================================================
// PHASE 9 (WP-2) — POST /api/auth/password-reset/request
// ============================================================================
// Anti-enumeration contract: the response is ALWAYS 200 with the byte-
// identical body {"accepted":true} — whether the account exists, whether an
// email was actually sent, or whether no provider is configured. Token
// issuance and delivery happen server-side; nothing about the account's
// existence leaks through status codes, body shape or rate-limit behaviour
// (the per-email limit applies to every submitted address, existing or not).
//
// Rate limits (pluggable Phase 9 store; in-memory default / Upstash shared):
//   • 5 / hour per client IP     → key pwd-reset:ip:<ip>
//   • 5 / hour per email address → key pwd-reset:email:<emailLower>
// Exceeding either returns 429 + Retry-After. This limit runs BEFORE the user
// lookup, so it cannot distinguish existing from non-existing accounts.
// ============================================================================
import { NextRequest, NextResponse } from "next/server"
import { rateLimitAsync } from "@/lib/rate-limit"
import { requestPasswordReset } from "@/lib/security/password-recovery"
import { requestMeta } from "@/lib/tenant/audit"

const RESET_REQUEST_LIMIT = 5
const RESET_REQUEST_WINDOW_MS = 60 * 60 * 1000

export async function POST(req: NextRequest) {
  const { ip, userAgent } = requestMeta(req as unknown as Request)

  let body: { email?: unknown }
  try {
    body = await req.json()
  } catch {
    // Malformed JSON: no email to normalize — answer accepted without doing
    // anything (still byte-identical; nothing about any account is implied).
    return NextResponse.json({ accepted: true })
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""

  // Per-IP AND per-email limits (both fail open with the shared store).
  const [ipResult, emailResult] = await Promise.all([
    ip ? rateLimitAsync(`pwd-reset:ip:${ip}`, RESET_REQUEST_LIMIT, RESET_REQUEST_WINDOW_MS) : null,
    email
      ? rateLimitAsync(`pwd-reset:email:${email}`, RESET_REQUEST_LIMIT, RESET_REQUEST_WINDOW_MS)
      : null,
  ])
  const limited = [ipResult, emailResult].find((r) => r && !r.ok)
  if (limited) {
    const retryAfterSeconds = Math.max(1, Math.ceil(limited.retryAfterMs / 1000))
    console.warn(
      `[auth.password.reset_rate_limited] ip=${ip ?? "unknown"} email=${email ? "submitted" : "absent"} retryAfterSeconds=${retryAfterSeconds} userAgent=${userAgent ?? "unknown"}`,
    )
    return NextResponse.json(
      { error: "Too many reset requests. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
    )
  }

  if (!email) {
    // Nothing to look up — identical accepted answer, no account oracle.
    return NextResponse.json({ accepted: true })
  }

  try {
    // Internal result (delivery/token) is intentionally ignored here: HTTP
    // answers never depend on account existence or delivery outcome.
    await requestPasswordReset({ email, requestIp: ip })
  } catch (err) {
    // Even on unexpected internal errors the response stays identical — the
    // request cannot be used to probe account existence or backend state.
    console.error("[auth.password.reset_requested] internal error:", err)
  }

  return NextResponse.json({ accepted: true })
}
