// ============================================================================
// PHASE 9 (WP-8) — Shared API error mapping for the import routes
// ============================================================================
// Every import route answers with HONEST status codes:
//   401 unauthenticated   403 forbidden / not a member   404 foreign job
//   409 immutable job     413 file/row limits            422 validation
//   429 rate limited      500 mid-run failure (job marked FAILED, recoverable)
//   503 storage unavailable (nothing created)
// ============================================================================

import { NextResponse } from "next/server"
import { TenantError, tenantErrorResponse } from "@/lib/tenant/guard"
import { RateLimitExceeded } from "@/lib/rate-limit"
import { ImportValidationError } from "./entity-schemas"
import { ImportError } from "./parse"

export function importApiErrorResponse(e: unknown): NextResponse {
  if (e instanceof TenantError) return tenantErrorResponse(e)
  if (e instanceof ImportError) {
    return NextResponse.json(
      { error: e.code, message: e.message },
      { status: e.status },
    )
  }
  if (e instanceof ImportValidationError) {
    return NextResponse.json(
      { error: e.code, message: e.message, details: e.details ?? null },
      { status: e.status },
    )
  }
  if (e instanceof RateLimitExceeded) {
    return NextResponse.json(
      { error: "RATE_LIMITED", message: e.message, retryAfterMs: e.retryAfterMs },
      { status: 429 },
    )
  }
  console.error("[imports] unexpected error:", e)
  return NextResponse.json({ error: "Server error" }, { status: 500 })
}

export const IMPORT_RATE_LIMITS = {
  /** Upload/parse attempts per user. */
  parse: { limit: 10, windowMs: 10 * 60_000 },
  /** Job creation + validation per user. */
  create: { limit: 10, windowMs: 10 * 60_000 },
  /** Execution runs per user (create + run are separate buckets). */
  run: { limit: 5, windowMs: 10 * 60_000 },
} as const
