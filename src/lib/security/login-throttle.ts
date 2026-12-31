// ============================================================================
// PHASE 9 (WP-2) — Per-account login throttling / temporary lockout
// ============================================================================
// Counters live in the Phase 9 pluggable rate-limit store
// (src/lib/rate-limit.ts): in-memory by default, Upstash Redis REST when
// UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are both set. All store
// failures fail OPEN (availability over strictness) with a logged warning.
//
// Design:
//   • Key: `login:acct:<emailLower>` — 8 failures / 15 minutes locks the
//     ACCOUNT (not the IP), because credential stuffing rotates IPs faster
//     than accounts.
//   • The lock check runs BEFORE password verification inside NextAuth's
//     authorize() and returns a GENERIC null — the response for "locked",
//     "unknown account" and "wrong password" is identical (NextAuth null),
//     so account existence/lock state is never revealed to the caller.
//   • A windowed counter is consumed on every RECORDED failure; a successful
//     login clears the account's counter. Failures are recorded ONLY for bad
//     passwords (not for unknown accounts — recording those would let an
//     attacker lock arbitrary victim emails for free; the per-IP throttle in
//     middleware covers the unknown-account flood instead).
//   • Logs use the event names `auth.login.locked` / `auth.login.failure` /
//     `auth.login.lock_cleared` — NEVER any password material.
// ============================================================================

import { peekRateLimit, rateLimitAsync, resetRateLimit } from "@/lib/rate-limit"

export const LOGIN_FAILURE_LIMIT = 8
export const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000

/** Normalized per-account counter key (lowercased + trimmed email). */
function accountKey(email: string): string {
  return `login:acct:${email.trim().toLowerCase()}`
}

/**
 * Inspect the lock state for an account WITHOUT consuming a failure slot.
 * Fails open (never locked) when the shared store is unavailable.
 */
export async function getAccountLockState(email: string): Promise<{
  locked: boolean
  failures: number
  retryAfterMs: number
}> {
  const key = accountKey(email)
  const peek = await peekRateLimit(key, LOGIN_FAILURE_WINDOW_MS)
  return {
    locked: peek.count >= LOGIN_FAILURE_LIMIT,
    failures: peek.count,
    retryAfterMs: peek.retryAfterMs,
  }
}

/**
 * Record one failed credential attempt for the account. Consumes a slot in
 * the 15-minute window; the account locks once the window holds
 * LOGIN_FAILURE_LIMIT failures.
 */
export async function recordLoginFailure(email: string): Promise<void> {
  const key = accountKey(email)
  const result = await rateLimitAsync(key, LOGIN_FAILURE_LIMIT, LOGIN_FAILURE_WINDOW_MS)
  const peek = await peekRateLimit(key, LOGIN_FAILURE_WINDOW_MS)
  if (peek.count >= LOGIN_FAILURE_LIMIT) {
    // Event log for security monitoring — account key only, never passwords.
    console.warn(
      `[auth.login.locked] account=${key} failures=${peek.count} retryAfterMs=${result.retryAfterMs}`,
    )
  }
}

/**
 * Clear the account's failure counter (successful login / completed password
 * reset). Best-effort: fails open with a logged warning.
 */
export async function clearLoginFailures(email: string): Promise<void> {
  const key = accountKey(email)
  await resetRateLimit(key)
  console.info(`[auth.login.lock_cleared] account=${key}`)
}

/** Log one password failure for ops monitoring (no password material). */
export function logLoginFailure(email: string): void {
  console.info(`[auth.login.failure] account=${accountKey(email)}`)
}
