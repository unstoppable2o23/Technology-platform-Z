// ============================================================================
// PHASE 6 — API response helpers (uniform error mapping for CRM routes)
// ============================================================================

import { NextResponse } from "next/server"
import { TenantError, tenantErrorResponse } from "@/lib/tenant/guard"
import { RateLimitExceeded } from "@/lib/rate-limit"

/**
 * Map a thrown error to a safe JSON response:
 *   RateLimitExceeded      → 429 (+ Retry-After)
 *   TenantError            → Phase 2 guard mapping (401/403/404)
 *   "NOT_FOUND"            → 404 (no information leak)
 *   "VALIDATION: msg"      → 400
 *   "CONFLICT: msg"        → 409
 *   anything else          → 500 (logged, message never leaked)
 */
export function crmErrorResponse(e: unknown): NextResponse {
  if (e instanceof RateLimitExceeded) {
    return NextResponse.json(
      { error: "RATE_LIMITED", message: e.message },
      { status: 429, headers: { "Retry-After": String(Math.ceil(e.retryAfterMs / 1000)) } },
    )
  }
  if (e instanceof TenantError) return tenantErrorResponse(e)
  const msg = e instanceof Error ? e.message : "Server error"
  if (msg === "NOT_FOUND") {
    return NextResponse.json({ error: "NOT_FOUND", message: "Record not found" }, { status: 404 })
  }
  if (msg.startsWith("VALIDATION:")) {
    return NextResponse.json(
      { error: "VALIDATION", message: msg.slice("VALIDATION:".length).trim() },
      { status: 400 },
    )
  }
  if (msg.startsWith("CONFLICT:")) {
    return NextResponse.json(
      { error: "CONFLICT", message: msg.slice("CONFLICT:".length).trim() },
      { status: 409 },
    )
  }
  console.error("[crm] unexpected route error:", e)
  return NextResponse.json({ error: "Server error" }, { status: 500 })
}

/** Parse + clamp a page/pageSize pair for list endpoints. */
export function paginationParams(url: URL, maxPageSize = 100) {
  const page = Math.max(1, Math.min(10_000, Number(url.searchParams.get("page") ?? "1") || 1))
  const pageSize = Math.max(1, Math.min(maxPageSize, Number(url.searchParams.get("pageSize") ?? "20") || 20))
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize }
}

/** Parse an ISO date safely (null when absent/invalid). */
export function parseDate(value: string | null): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}
