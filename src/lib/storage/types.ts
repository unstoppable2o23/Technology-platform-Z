// ============================================================================
// PHASE 9 (WP-4) — Storage service: adapter contracts
// ============================================================================
// The storage abstraction is deliberately dependency-free (node builtins
// only) so adapters can be unit/contract-tested without Prisma, Next.js or
// network access to real providers.
//
// SECURITY INVARIANT shared by every adapter:
//   There are NO public document URLs. signedUrl() returns the application's
//   OWN audited route (/api/files/{token}) whose handler re-checks the
//   session, tenant, permissions and writes a DocumentAccessLog row. A bare
//   URL — and in particular any provider-side presigned URL — NEVER grants
//   access by itself.
// ============================================================================

export type StoragePutMeta = {
  /** MIME type of the payload (used by the provider for content-type headers). */
  contentType: string
}

export type SignedUrlResult = {
  /** RELATIVE app route: /api/files/{token} — works behind any gateway. */
  url: string
  token: string
  expiresAt: string
  ttlSeconds: number
}

export type StorageProvider = "LOCAL" | "SUPABASE"

export interface StorageAdapter {
  readonly provider: StorageProvider

  /** Store bytes atomically at `key`. Throws StorageError on any failure. */
  put(key: string, data: Buffer, meta: StoragePutMeta): Promise<{ key: string; sizeBytes: number }>

  /** Read the full object. Throws StorageError (NOT_FOUND) when absent. */
  get(key: string): Promise<Buffer>

  /** Delete the object. Idempotent where the provider allows; best-effort callers. */
  delete(key: string): Promise<void>

  /**
   * Mint the application-level signed download URL. The token binds
   * (key, userId, expiry); the download route STILL requires an
   * authenticated session matching userId and re-runs all permission checks.
   */
  signedUrl(key: string, opts: { ttlSeconds: number; userId: string }): Promise<SignedUrlResult>

  /** Whether the object exists (honest: never guesses). */
  exists(key: string): Promise<boolean>
}

/** Honest status payload consumed by /api/health/ready and system-health. */
export type StorageStatus = {
  configured: boolean
  provider: "LOCAL" | "SUPABASE" | "NOT_CONFIGURED"
  detail: string
}
