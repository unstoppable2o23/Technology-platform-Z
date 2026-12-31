// Phase 8 — liveness probe. Deliberately DB-free and auth-free: it answers
// "is the process up?" only. Readiness (DB, storage, integrations) lives in
// /api/health/ready. No sensitive information is exposed.
import { NextResponse } from "next/server"

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "EduCompass",
      time: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}

export const dynamic = "force-dynamic"
