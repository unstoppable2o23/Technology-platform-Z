// ============================================================================
// PHASE 9 (WP-4) — Storage service: shared error type
// ============================================================================
// Every storage failure surfaces as a StorageError with a machine-readable
// code. Honest failure posture: errors NEVER embed credentials, presigned
// values or full provider response bodies — a truncated, redacted reason is
// enough for operators (the structured logger redacts the rest).
// ============================================================================

export type StorageErrorCode =
  | "INVALID_KEY" // key failed validation (traversal, NUL, bad charset …)
  | "ESCAPE_BLOCKED" // resolved path / realpath escaped the storage root
  | "NOT_FOUND" // object does not exist
  | "SIGNING_UNAVAILABLE" // no HMAC secret configured for download tokens
  | "BAD_TOKEN" // download token malformed / bad signature / expired
  | "PROVIDER_ERROR" // remote provider answered non-2xx
  | "TIMEOUT" // provider request exceeded the timeout budget
  | "NETWORK" // fetch itself failed (DNS, socket …)
  | "MISCONFIGURED" // explicit configuration is incomplete or contradictory

export class StorageError extends Error {
  code: StorageErrorCode
  status?: number
  provider?: "LOCAL" | "SUPABASE"

  constructor(
    message: string,
    opts: { code: StorageErrorCode; status?: number; provider?: "LOCAL" | "SUPABASE" } = { code: "PROVIDER_ERROR" },
  ) {
    super(message)
    this.name = "StorageError"
    this.code = opts.code
    this.status = opts.status
    this.provider = opts.provider
  }
}

/** Error thrown when a signed download token fails verification. */
export class FileTokenError extends StorageError {
  reason: "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" | "NO_SECRET"

  constructor(reason: FileTokenError["reason"], message?: string) {
    super(message || `Download token rejected (${reason})`, { code: "BAD_TOKEN" })
    this.name = "FileTokenError"
    this.reason = reason
  }
}
