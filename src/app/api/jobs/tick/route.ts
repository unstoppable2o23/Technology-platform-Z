// Phase 8 — cron entry point for the job runner.
// POST /api/jobs/tick
// Auth, in priority order:
//   1. Platform Super Admin session (manual "run now" from the dashboard)
//   2. JOBS_TICK_SECRET header (x-jobs-tick-secret) for external schedulers
// When JOBS_TICK_SECRET is unset and the caller is not a Super Admin the
// endpoint answers 503 NOT CONFIGURED — honest posture, never a fake 200.
import { NextRequest, NextResponse } from "next/server"
import { timingSafeEqual } from "crypto"
import { isPlatformSuperAdmin } from "@/lib/tenant/guard"
import { getSessionUser } from "@/lib/session"
import { runDueJobs, listRegisteredHandlers } from "@/lib/jobs/runner"
import "@/lib/jobs/handlers" // register built-in handlers
import { logger } from "@/lib/observability/logger"

function secretMatches(provided: string, expected: string): boolean {
  if (!provided || provided.length !== expected.length) return false
  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  const secret = process.env.JOBS_TICK_SECRET
  const sessionUser = await getSessionUser()
  const isSuper = Boolean(sessionUser && (await isPlatformSuperAdmin(sessionUser)))

  let via = ""
  if (isSuper) {
    via = "super_admin_session"
  } else if (secret) {
    const provided = req.headers.get("x-jobs-tick-secret") || ""
    if (!secretMatches(provided, secret)) {
      logger.warn("jobs.tick_auth_denied", { reason: "bad_secret" })
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 })
    }
    via = "cron_secret"
  } else {
    return NextResponse.json(
      {
        error: "NOT_CONFIGURED",
        message: "Set JOBS_TICK_SECRET to allow external schedulers, or sign in as a Platform Super Admin.",
      },
      { status: 503 },
    )
  }

  try {
    const limit = Number(req.nextUrl.searchParams.get("limit") || 10)
    const summary = await runDueJobs({ limit: Number.isFinite(limit) ? limit : 10 })
    return NextResponse.json(
      { via, registeredHandlers: listRegisteredHandlers(), summary },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (e) {
    logger.error("jobs.tick_error", { error: e instanceof Error ? e.message : String(e) })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export const dynamic = "force-dynamic"
export const maxDuration = 60
