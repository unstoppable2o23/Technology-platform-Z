// Phase 8 — readiness probe. Checks what THIS deployment can actually verify:
// database connectivity, private document storage writability, and whether
// external integrations have credentials configured. Unverifiable or absent
// integrations are reported honestly (NOT_CONFIGURED / UNKNOWN) — never as OK.
// PHASE 9 (WP-4) — additive fields only: integrationStatus (names + booleans),
// storage (active provider + honest detail) and env (runtime env validation
// summary). ALL Phase 8 checks and shapes are unchanged.
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { isExternalMonitoringConfigured, type HealthStatus } from "@/lib/observability/logger"
import { validateRuntimeEnv } from "@/lib/env"

export async function GET() {
  const checks: Record<string, { status: HealthStatus; detail?: string }> = {}

  // Database connectivity
  try {
    await db.$queryRaw`SELECT 1`
    checks.database = { status: "OK" }
  } catch {
    checks.database = { status: "DEGRADED", detail: "connectivity check failed" }
  }

  // Private document storage root writable (Phase 6 admission documents)
  try {
    const fs = await import("fs/promises")
    const path = await import("path")
    const root = process.env.DOCUMENT_STORAGE_ROOT || `${process.cwd()}/.private-docs`
    const probe = path.join(root, ".health-probe")
    await fs.writeFile(probe, String(Date.now()))
    await fs.rm(probe)
    checks.documentStorage = { status: "OK" }
  } catch {
    checks.documentStorage = { status: "DEGRADED", detail: "storage root not writable" }
  }

  // External integrations — configuration presence ONLY, never "working".
  checks.paymentGateway = {
    status: process.env.RAZORPAY_KEY_ID || process.env.STRIPE_SECRET_KEY ? "OK" : "NOT_CONFIGURED",
  }
  checks.emailProvider = { status: process.env.SMTP_HOST || process.env.RESEND_API_KEY ? "OK" : "NOT_CONFIGURED" }
  checks.smsProvider = { status: process.env.TWILIO_ACCOUNT_SID || process.env.MSG91_AUTH_KEY ? "OK" : "NOT_CONFIGURED" }
  checks.externalMonitoring = { status: isExternalMonitoringConfigured() ? "OK" : "NOT_CONFIGURED" }

  // Backups: presence of local backup artifacts is a dev-only signal;
  // operational production backups require configured infrastructure.
  try {
    const fs = await import("fs/promises")
    const path = await import("path")
    const dir = path.join(process.cwd(), "db", "backups")
    const files = await fs.readdir(dir)
    if (files.some((f) => f.endsWith(".db"))) {
      checks.backups = { status: "DEGRADED", detail: "local dev backups present only — production backup infrastructure NOT verified" }
    } else {
      checks.backups = { status: "UNKNOWN", detail: "no backup artifacts found" }
    }
  } catch {
    checks.backups = { status: "UNKNOWN", detail: "backup directory not accessible" }
  }

  // PHASE 9 (additive) — honest integration groups (names + booleans, never
  // values), the active storage provider decision, and the runtime env
  // validation summary. These fields do NOT alter the Phase 8 `checks` shape
  // or the readiness semantics below.
  const runtimeEnv = validateRuntimeEnv()
  const integrationStatus = Object.fromEntries(
    runtimeEnv.integrations.map((integration) => [
      integration.group,
      { configured: integration.configured, vars: integration.vars, note: integration.note },
    ]),
  )

  const ready = checks.database.status === "OK"
  return NextResponse.json(
    {
      ready,
      checks,
      integrationStatus,
      storage: runtimeEnv.storage,
      env: {
        ok: runtimeEnv.ok,
        productionRuntime: runtimeEnv.productionRuntime,
        missing: runtimeEnv.missing,
        warnings: runtimeEnv.warnings,
      },
    },
    { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  )
}

export const dynamic = "force-dynamic"
