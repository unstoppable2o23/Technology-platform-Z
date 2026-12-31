// ============================================================================
// PHASE 5 — Shared billing-service error → HTTP response mapping
// ============================================================================
import { NextResponse } from "next/server"

/** Services mark their domain errors with code + status — mirror them out. */
export function billingErrorResponse(e: unknown): NextResponse {
  if (e instanceof Error && "code" in e && "status" in e) {
    const err = e as Error & { code: string; status: number }
    if (typeof err.code === "string" && typeof err.status === "number") {
      return NextResponse.json(
        { error: err.code, message: e.message },
        { status: err.status },
      )
    }
  }
  if (e instanceof Error && (e.message === "UNAUTHORIZED" || e.message === "FORBIDDEN")) {
    return NextResponse.json({ error: e.message }, { status: e.message === "UNAUTHORIZED" ? 401 : 403 })
  }
  console.error("[billing] Unexpected error:", e)
  return NextResponse.json({ error: "Server error" }, { status: 500 })
}
