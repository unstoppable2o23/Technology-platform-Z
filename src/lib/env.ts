// ============================================================================
// PHASE 9 (WP-4) — Runtime environment validation (honest, names only)
// ============================================================================
// What this module IS:
//   - A single honest statement about which environment variables the
//     deployment REQUIRES and which integrations it can see, exposed as
//     NAMES + BOOLEANS only. Values are never read, logged or returned.
//
// What this module is NOT:
//   - A secret scanner. It never inspects or compares variable values beyond
//     "is a non-empty string present".
//
// Requirement posture:
//   - NEXTAUTH_SECRET, DATABASE_URL, NEXTAUTH_URL are REQUIRED only at
//     PRODUCTION RUNTIME — NODE_ENV === "production" AND NOT inside a build
//     phase (NEXT_PHASE is set by `next build`; requiring secrets at build
//     time broke builds in Phase 8, so the build phase is explicitly exempt).
//   - In development / build phases the same variables are reported as
//     honest WARNINGS, not failures — dev convenience without dishonesty.
//
// Integration groups (names + booleans only):
//   payments | email | sms | whatsapp | storage | monitoring | jobs |
//   sharedRateLimit — each reports configured=true ONLY when the provider's
//   own env names are all present. Absent credentials are honest
//   NOT_CONFIGURED facts; nothing claims an integration "works" merely
//   because a key exists.
// ============================================================================

import { z } from "zod"
import { storageStatus, SUPABASE_ENV_VARS } from "@/lib/storage"
import { isExternalMonitoringConfigured } from "@/lib/observability/logger"

export type IntegrationStatus = {
  /** group key consumed by health surfaces */
  group: string
  /** true only when the group's provider env names are all present */
  configured: boolean
  /** the env variable NAMES inspected (never their values) */
  vars: string[]
  /** honest one-liner for operators */
  note: string
}

export type RuntimeEnvValidation = {
  ok: boolean
  productionRuntime: boolean
  missing: string[]
  warnings: string[]
  integrations: IntegrationStatus[]
  storage: ReturnType<typeof storageStatus>
}

/**
 * Production runtime = NODE_ENV === "production" and NOT a Next.js build
 * phase (NEXT_PHASE is exported by `next build`). Build phases must not
 * require runtime secrets (Phase 8 lesson: builds run without deployment
 * credentials).
 */
export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === "production" && !process.env.NEXT_PHASE
}

const PRODUCTION_REQUIRED_SCHEMA = z.object({
  NEXTAUTH_SECRET: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  NEXTAUTH_URL: z.string().min(1),
})

const PRODUCTION_REQUIRED_VARS = ["NEXTAUTH_SECRET", "DATABASE_URL", "NEXTAUTH_URL"] as const

/** Names + booleans only — group definitions never carry values. */
function integrationGroups(): IntegrationStatus[] {
  const present = (name: string) => Boolean((process.env[name] || "").trim())

  const razorpayReady = present("RAZORPAY_KEY_ID") && present("RAZORPAY_KEY_SECRET")
  const stripeReady = present("STRIPE_SECRET_KEY")
  const smtpReady = present("SMTP_HOST") && present("SMTP_PORT") && (process.env.SMTP_USER ?? "") !== "" && present("SMTP_PASS")
  const resendReady = present("RESEND_API_KEY")
  const twilioReady = present("TWILIO_ACCOUNT_SID") && present("TWILIO_AUTH_TOKEN") && present("TWILIO_FROM_NUMBER")
  const msg91Ready = present("MSG91_AUTH_KEY") && present("MSG91_SENDER_ID")
  const whatsappReady = present("WHATSAPP_PHONE_NUMBER_ID") && present("WHATSAPP_ACCESS_TOKEN")
  const jobsSchedulerReady = present("JOBS_TICK_SECRET")
  const sharedRateLimitReady = present("UPSTASH_REDIS_REST_URL") && present("UPSTASH_REDIS_REST_TOKEN")
  const monitoringReady = isExternalMonitoringConfigured()
  const storage = storageStatus()

  return [
    {
      group: "payments",
      configured: razorpayReady || stripeReady,
      vars: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "STRIPE_SECRET_KEY"],
      note: razorpayReady ? "Razorpay credentials present" : stripeReady ? "Stripe credentials present" : "No payment gateway configured — checkout reports PROVIDER_NOT_CONFIGURED",
    },
    {
      group: "email",
      configured: smtpReady || resendReady,
      vars: ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "RESEND_API_KEY"],
      note: smtpReady ? "SMTP credentials present" : resendReady ? "Resend credentials present" : "No email provider configured",
    },
    {
      group: "sms",
      configured: twilioReady || msg91Ready,
      vars: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER", "MSG91_AUTH_KEY", "MSG91_SENDER_ID"],
      note: twilioReady ? "Twilio credentials present" : msg91Ready ? "MSG91 credentials present" : "No SMS provider configured",
    },
    {
      group: "whatsapp",
      configured: whatsappReady,
      vars: ["WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ACCESS_TOKEN"],
      note: whatsappReady
        ? "WhatsApp Cloud API credentials present (delivery adapter still Phase 9 follow-up)"
        : "No WhatsApp credentials configured — no WhatsApp delivery adapter exists yet",
    },
    {
      group: "storage",
      configured: storage.provider !== "NOT_CONFIGURED",
      vars: [...SUPABASE_ENV_VARS, "DOCUMENT_STORAGE_ROOT", "DOCUMENT_URL_SECRET"],
      note: storage.detail,
    },
    {
      group: "monitoring",
      configured: monitoringReady,
      vars: ["MONITORING_DSN", "SENTRY_DSN", "OTEL_EXPORTER_OTLP_ENDPOINT"],
      note: monitoringReady
        ? "External monitoring sink configured (SDK wiring remains an operator follow-up)"
        : "No external monitoring sink configured — errors are visible only in application logs",
    },
    {
      group: "jobs",
      configured: jobsSchedulerReady,
      vars: ["JOBS_TICK_SECRET"],
      note: jobsSchedulerReady
        ? "External scheduler may POST /api/jobs/tick with the secret"
        : "Job scheduler not configured — platform jobs run only when invoked manually",
    },
    {
      group: "sharedRateLimit",
      configured: sharedRateLimitReady,
      vars: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
      note: sharedRateLimitReady
        ? "Shared rate-limit store coordinates present"
        : "Rate limiting is in-process (single instance) — horizontal scaling needs a shared store",
    },
  ]
}

/**
 * Validate the runtime environment. Never throws; never returns values —
 * only names, booleans and honest human-readable notes.
 */
export function validateRuntimeEnv(): RuntimeEnvValidation {
  const productionRuntime = isProductionRuntime()
  const missing: string[] = []
  const warnings: string[] = []

  const parsed = PRODUCTION_REQUIRED_SCHEMA.safeParse({
    NEXTAUTH_SECRET: (process.env.NEXTAUTH_SECRET || "").trim() || undefined,
    DATABASE_URL: (process.env.DATABASE_URL || "").trim() || undefined,
    NEXTAUTH_URL: (process.env.NEXTAUTH_URL || "").trim() || undefined,
  })
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const name = String(issue.path[0] ?? "")
      if (name && !missing.includes(name)) missing.push(name)
    }
  }

  if (productionRuntime && missing.length > 0) {
    // Production runtime with missing requirements: ok=false. Honest — health
    // surfaces must be able to say "this deployment is not production-ready".
  } else if (!productionRuntime && missing.length > 0) {
    warnings.push(
      `Development/build mode: production-required variables not set (no enforcement outside production runtime): ${missing.join(", ")}`,
    )
  }

  const integrations = integrationGroups()

  // Honest operational warnings (names only, actionable, never values).
  for (const integration of integrations) {
    if (integration.configured) continue
    if (integration.group === "monitoring") {
      warnings.push("monitoring: no external sink configured — set MONITORING_DSN / SENTRY_DSN / OTEL_EXPORTER_OTLP_ENDPOINT; monitoring SDK is NOT installed in this codebase (operator follow-up)")
    }
    if (integration.group === "sharedRateLimit") {
      warnings.push("sharedRateLimit: in-process sliding-window limiter is single-instance; configure a shared store before horizontal scaling")
    }
  }
  const storage = storageStatus()
  if (storage.provider === "LOCAL" && productionRuntime) {
    warnings.push("storage: LOCAL provider active in production runtime — serverless/ephemeral filesystems lose uploaded documents on redeploy; configure Supabase Storage (SUPABASE_URL, SUPABASE_STORAGE_BUCKET, SUPABASE_SERVICE_ROLE_KEY)")
  }
  if (storage.provider === "NOT_CONFIGURED") {
    warnings.push(`storage: ${storage.detail}`)
  }
  if (!productionRuntime && !(process.env.DOCUMENT_URL_SECRET || "").trim() && !(process.env.NEXTAUTH_SECRET || "").trim()) {
    warnings.push("storage: neither DOCUMENT_URL_SECRET nor NEXTAUTH_SECRET is set — signed download token minting will honestly refuse")
  }

  const ok = !(productionRuntime && missing.length > 0)
  return { ok, productionRuntime, missing, warnings, integrations, storage }
}
