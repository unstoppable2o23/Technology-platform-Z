// ============================================================================
// PHASE 9 (WP-4) — Signed download tokens (HMAC-SHA256, constant-time verify)
// ============================================================================
// SECURITY DESIGN (the load-bearing rule for document downloads):
//
//   A signed URL alone NEVER grants access.
//
// The token binds (storageKey, userId, expiry) with HMAC-SHA256. The
// /api/files/[token] route verifies the token AND then requires an
// authenticated session whose user id matches the token's userId AND re-runs
// the full Phase 6 permission + assigned-scope checks + DocumentAccessLog
// audit before any byte leaves storage. A leaked link is therefore inert for
// anyone but the named user, and even for them it re-enters the audited,
// permission-checked download path.
//
// Token format:  base64url(JSON payload) "." base64url(HMAC-SHA256(payload))
// Payload:       { key, userId, exp, iat }   (exp/iat are epoch seconds)
//
// Secret resolution: DOCUMENT_URL_SECRET first, then NEXTAUTH_SECRET. When
// NEITHER is set the helpers REFUSE (throw) — they never fall back to a
// default dev secret, because a predictable secret would silently turn the
// token into a capability URL.
//
// Signature comparison is constant-time: both sides are hashed to a fixed
// 32-byte digest before timingSafeEqual, so a length mismatch cannot short-
// circuit either.
// ============================================================================

import { createHash, createHmac, timingSafeEqual } from "crypto"
import { FileTokenError } from "./errors"
import { validateStorageKey } from "./keys"

export type FileTokenPayload = {
  /** storage object key this token may download */
  key: string
  /** user id the token was minted for — the route requires a session match */
  userId: string
  /** expiry, epoch seconds */
  exp: number
  /** issued-at, epoch seconds */
  iat: number
}

export const FILE_TOKEN_MIN_TTL_SECONDS = 30
export const FILE_TOKEN_MAX_TTL_SECONDS = 86_400 // 24 h

function base64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url")
}

/** Resolve the token-signing secret WITHOUT ever exposing its value. */
export function fileTokenSecretConfigured(): boolean {
  return Boolean((process.env.DOCUMENT_URL_SECRET || "").trim() || (process.env.NEXTAUTH_SECRET || "").trim())
}

function signingSecret(): string {
  const secret = (process.env.DOCUMENT_URL_SECRET || "").trim() || (process.env.NEXTAUTH_SECRET || "").trim()
  if (!secret) {
    // Honest refusal — no silent dev fallback. Operators must set
    // DOCUMENT_URL_SECRET (or reuse NEXTAUTH_SECRET) explicitly.
    throw new FileTokenError(
      "NO_SECRET",
      "No download-token signing secret is configured. Set DOCUMENT_URL_SECRET (or NEXTAUTH_SECRET) before minting or verifying signed file URLs.",
    )
  }
  return secret
}

function sign(payloadJson: string): Buffer {
  return createHmac("sha256", signingSecret()).update(payloadJson).digest()
}

/** Constant-time equality: hash both sides to a fixed length first. */
function constantTimeEqual(a: Buffer, b: Buffer): boolean {
  const da = createHash("sha256").update(a).digest()
  const db = createHash("sha256").update(b).digest()
  return timingSafeEqual(da, db)
}

/** Clamp a requested TTL into the supported window. */
export function clampFileTokenTtl(ttlSeconds: number): number {
  if (!Number.isFinite(ttlSeconds)) return FILE_TOKEN_MIN_TTL_SECONDS
  return Math.min(FILE_TOKEN_MAX_TTL_SECONDS, Math.max(FILE_TOKEN_MIN_TTL_SECONDS, Math.round(ttlSeconds)))
}

/** Mint a signed token for (key, userId). Throws FileTokenError without a secret. */
export function createFileToken(key: string, userId: string, ttlSeconds: number, now = Math.floor(Date.now() / 1000)): string {
  signingSecret() // throws NO_SECRET when unconfigured — honest refusal, no dev fallback
  validateStorageKey(key)
  if (!userId || typeof userId !== "string") throw new FileTokenError("MALFORMED", "userId is required for a file token")
  const ttl = clampFileTokenTtl(ttlSeconds)
  const payload: FileTokenPayload = { key, userId, exp: now + ttl, iat: now }
  const payloadJson = JSON.stringify(payload)
  const signature = sign(payloadJson)
  return `${base64Url(payloadJson)}.${base64Url(signature)}`
}

/** Verify signature + expiry; throws FileTokenError with a precise reason. */
export function verifyFileToken(token: string, now = Math.floor(Date.now() / 1000)): FileTokenPayload {
  signingSecret() // throws NO_SECRET when unconfigured — honest
  if (typeof token !== "string" || token.length === 0) throw new FileTokenError("MALFORMED", "token missing")
  const parts = token.split(".")
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new FileTokenError("MALFORMED", "token is not in payload.signature form")
  }
  let payloadJson: string
  try {
    payloadJson = Buffer.from(parts[0], "base64url").toString("utf8")
  } catch {
    throw new FileTokenError("MALFORMED", "token payload is not valid base64url")
  }
  let expected: Buffer
  try {
    expected = Buffer.from(parts[1], "base64url")
  } catch {
    throw new FileTokenError("MALFORMED", "token signature is not valid base64url")
  }
  const actual = sign(payloadJson)
  if (!constantTimeEqual(actual, expected)) {
    throw new FileTokenError("BAD_SIGNATURE", "token signature does not match")
  }
  let payload: unknown
  try {
    payload = JSON.parse(payloadJson)
  } catch {
    throw new FileTokenError("MALFORMED", "token payload is not valid JSON")
  }
  const p = payload as Partial<FileTokenPayload>
  if (
    typeof p.key !== "string" ||
    typeof p.userId !== "string" ||
    typeof p.exp !== "number" ||
    typeof p.iat !== "number"
  ) {
    throw new FileTokenError("MALFORMED", "token payload fields are missing or of the wrong type")
  }
  validateStorageKey(p.key)
  if (p.exp <= now) {
    throw new FileTokenError("EXPIRED", `token expired at epoch ${p.exp}`)
  }
  return { key: p.key, userId: p.userId, exp: p.exp, iat: p.iat }
}

/**
 * Route-level guard: the authenticated session user MUST be the user the
 * token was minted for. A token forwarded, sold or scraped by anyone else is
 * rejected here — the URL alone never grants access.
 */
export function assertTokenMatchesUser(payload: FileTokenPayload, sessionUserId: string): void {
  if (!sessionUserId || payload.userId !== sessionUserId) {
    throw new FileTokenError("BAD_SIGNATURE", "download token was issued to a different user")
  }
}

/**
 * Mint the application-level signed download URL for a document key.
 * BOTH providers return the app's own route (/api/files/{token}) — the route
 * re-checks session, tenant, permissions and writes the access audit. The
 * URL returned is RELATIVE so it works behind any host/gateway unchanged.
 */
export function createSignedFileUrl(
  key: string,
  userId: string,
  ttlSeconds: number,
  now = Math.floor(Date.now() / 1000),
): { url: string; token: string; expiresAt: string; ttlSeconds: number } {
  const ttl = clampFileTokenTtl(ttlSeconds)
  const token = createFileToken(key, userId, ttl, now)
  return {
    url: `/api/files/${token}`,
    token,
    expiresAt: new Date((now + ttl) * 1000).toISOString(),
    ttlSeconds: ttl,
  }
}
