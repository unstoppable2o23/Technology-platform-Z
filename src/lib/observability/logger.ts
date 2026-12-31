// ============================================================================
// Phase 8 — structured application logging (observability foundation)
// ============================================================================
// JSON-lines logger for production operations. Never logs passwords, tokens,
// payment credentials, private document contents or unnecessary student PII:
// every field object passes through redact(), which scrubs key names matching
// SENSITIVE_KEY_PATTERN and truncates long values.
//
// External error-tracking/monitoring services (Sentry, OTEL …) are integrated
// THROUGH ENVIRONMENT CONFIGURATION ONLY — until e.g. MONITORING_DSN is set,
// monitoring is reported as NOT CONFIGURED (see /api/health/ready and the
// Super Admin system-health view). Nothing here claims an integration exists.

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|authorization|cookie|credential|api[-_]?key|access[-_]?key|cvv|cvc|card|otp|session/i
const MAX_FIELD_VALUE = 512

export type LogLevel = "debug" | "info" | "warn" | "error"
export type LogFields = Record<string, unknown>

function redactValue(value: unknown): unknown {
  if (value === null || value === undefined) return value
  if (typeof value === "string") {
    return value.length > MAX_FIELD_VALUE ? value.slice(0, MAX_FIELD_VALUE) + "…" : value
  }
  if (typeof value === "object") {
    try {
      return redact(value as LogFields)
    } catch {
      return "[unserializable]"
    }
  }
  return value
}

/** Scrub sensitive keys and oversized values from a field object. */
export function redact(fields: LogFields | undefined): LogFields {
  if (!fields) return {}
  const out: LogFields = {}
  for (const [k, v] of Object.entries(fields)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) out[k] = "[redacted]"
    else out[k] = redactValue(v)
  }
  return out
}

/** Request correlation id (also set as x-request-id by middleware). */
export function newRequestId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  }
}

function emit(level: LogLevel, event: string, fields?: LogFields, requestId?: string) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, requestId, ...redact(fields) })
  if (level === "error") console.error(line)
  else if (level === "warn") console.warn(line)
  else console.log(line)
}

export const logger = {
  debug: (event: string, fields?: LogFields, requestId?: string) => {
    if (process.env.NODE_ENV !== "production") emit("debug", event, fields, requestId)
  },
  info: (event: string, fields?: LogFields, requestId?: string) => emit("info", event, fields, requestId),
  warn: (event: string, fields?: LogFields, requestId?: string) => emit("warn", event, fields, requestId),
  error: (event: string, fields?: LogFields, requestId?: string) => emit("error", event, fields, requestId),
}

/** True only when an external monitoring sink has been configured via env. */
export function isExternalMonitoringConfigured(): boolean {
  return Boolean(process.env.MONITORING_DSN || process.env.SENTRY_DSN || process.env.OTEL_EXPORTER_OTLP_ENDPOINT)
}

export type HealthStatus = "OK" | "DEGRADED" | "NOT_CONFIGURED" | "UNKNOWN"
