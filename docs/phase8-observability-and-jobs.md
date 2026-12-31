# Phase 8 — Observability & Background Jobs

## Structured logging

`src/lib/observability/logger.ts` — JSON lines (`ts, level, event, requestId, …fields`), sensitive keys redacted by pattern (`password|secret|token|authorization|cookie|credential|api key|…`), values truncated at 512 chars. Wired into: tenant access denials (`tenantErrorResponse` path events), signup errors, job lifecycle (claim/retry/fail/stale/success), privacy exports, webhook tick auth denials. Never logs credentials, tokens, payment data or private document contents.

Request correlation: middleware assigns `x-request-id` (request + response header) per request.

## Health endpoints

| Endpoint | Answers | Auth | Honest states |
| --- | --- | --- | --- |
| `GET /api/health` | liveness (process up) | public | static `ok` |
| `GET /api/health/ready` | DB connectivity, document-storage writability, provider configuration presence | public | `OK / DEGRADED / NOT_CONFIGURED / UNKNOWN` — never fake success |

External monitoring (Sentry/OTEL) activates ONLY via env (`MONITORING_DSN` etc.); until then every surface reports **NOT CONFIGURED**. No external monitoring is claimed as active.

## Super Admin Production Health — `/super-admin/system-health`

Verified facts only: uptime, DB connectivity/provider, institutions & subscriptions by status, job queue state (by status, recent failures, registered handlers, scheduler configured?), payment webhooks (24h volume, invalid signatures, processing errors, provider config), domain verification counts, storage consumption, backup artifact presence with an explicit UNKNOWN verification statement.

## Super Admin Tenant Health — `/super-admin/tenant-health`

Per-institution aggregates: status, active users, enabled modules, subscription (plan/status/period end), storage consumption (documents, MB), domain verification, failed jobs & failed communications (7d), last audit action. Aggregates only — no student records, no counselling notes.

## Background jobs (§8) — `PlatformJob` queue

- Model: `platform_jobs` (`@@map`) with `(name, idempotencyKey)` unique, `(status, runAt)` claim index, attempts/maxAttempts, backoff 60s→5m→15m→30m→1h.
- Runner: atomic claim (`updateMany … status=PENDING`), stale-RUNNING recovery (>15 min → requeue/FAIL), execution results stored as JSON, structured logs per transition.
- Entry points: `npm run jobs:tick` (CLI), `POST /api/jobs/tick` (Super Admin session OR `x-jobs-tick-secret`; honest 503 NOT CONFIGURED without either).
- Built-in handlers (reuse existing logic — no duplicate systems):
  - `billing_sweep` → Phase 5 `sweepExpiredSubscriptions` + `runRenewalReminderScan`
  - `communications_dispatch` → Phase 6 `dispatchDueCommunications(institutionId)` (honest provider statuses)
  - `audit_retention_prune` → per-institution retention policy (no-op when unset — nothing deleted silently)
  - `db_maintenance` → SQLite VACUUM in dev; reports `managed_provider_maintenance` honestly on Postgres
- CRM follow-ups / admission reminders are produced by the Phase 6 workflow engine + comms scheduler; the queue is their reliable execution shell (schedule `communications_dispatch` per institution), not a re-implementation.

## Production scheduler

Any cron: `*/10 * * * * curl -s -X POST "$APP/api/jobs/tick" -H "x-jobs-tick-secret: $JOBS_TICK_SECRET"` (Vercel Cron or external). Until configured, system-health shows scheduler NOT CONFIGURED.
