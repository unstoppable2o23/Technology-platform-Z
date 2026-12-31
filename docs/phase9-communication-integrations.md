# Phase 9 — Communication Integrations

All delivery is HONEST: a message is marked SENT only when a real provider
confirmed it. Without credentials everything records `NO_PROVIDER_CONFIGURED`
(terminal — never retried). Institution-level toggles live in Institution
Settings → Communication (keys `comm_email_enabled`, `comm_sms_enabled`,
`comm_whatsapp_enabled`, `comm_reminder_hours_ahead`, `comm_email_provider`).

## Channels & providers

| Channel | Provider | Env vars | Status when unset |
| --- | --- | --- | --- |
| EMAIL | SMTP (nodemailer) | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | NO_PROVIDER_CONFIGURED |
| EMAIL | Resend HTTP API | `RESEND_API_KEY`, optional `EMAIL_FROM_ADDRESS`, `RESEND_BASE_URL` (self-host/test) | NO_PROVIDER_CONFIGURED |
| SMS | Twilio | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | NO_PROVIDER_CONFIGURED |
| SMS | MSG91 v2 | `MSG91_AUTH_KEY`, `MSG91_SENDER_ID` | NO_PROVIDER_CONFIGURED (v2 returns no message id — recorded honestly) |
| WHATSAPP | Meta Cloud API v19 | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | NO_PROVIDER_CONFIGURED |

Precedence: SMTP wins over Resend when both are configured; an institution can
force one with `comm_email_provider` = `SMTP` | `RESEND`. Sender identity:
`EMAIL_FROM_ADDRESS` or the documented fallback `EduCompass <onboarding@resend.dev>`.

## Delivery semantics (implemented in `src/lib/crm/communications.ts`)

- Per-recipient `deliveryLog` entries: `{label, to, status: DELIVERED|FAILED,
  providerMessageId?, error?, attempts, attemptedAt, nextAttemptAt}`.
- Record status: SENT (all delivered) / PARTIALLY_SENT / FAILED. A retry run
  that recovers the last failed recipient moves a PARTIALLY_SENT record to SENT.
- Retries: 1h → 6h → 24h backoff, max 4 attempts (fields live in deliveryLog —
  no schema change). Delivered recipients are NEVER re-sent (per-recipient
  idempotency). Provider errors are sanitized (no Bearer/keys in stored text).
- Optimistic dispatch claim inside deliveryLog prevents two concurrent sweeps
  from double-sending; a crashed runner's claim goes stale and self-recovers.
- Institution disables a channel → record FAILED with reason
  "`<CHANNEL>` channel disabled in institution communication settings" (terminal).
- Provider configured but the platform record was created without one → QUEUED
  and recovered by the sweep (crash-safe).

## Templates (Phase 4 branded engine, `src/lib/tenant/email-templates.ts`)

`PASSWORD_RECOVERY`, `APPOINTMENT_REMINDER`, `ASSESSMENT_REMINDER`,
`PAYMENT_RECEIPT`, `SUBSCRIPTION_ALERT`, `ONBOARDING_INVITE` — plain text +
branded HTML (institution name/colour/logo from the compose-time brand
snapshot). Every `{{token}}` is substituted (missing → "") and HTML-escaped.

## Automated flows wired through the job queue (no browser timers)

| Flow | Trigger | Idempotency |
| --- | --- | --- |
| Scheduled communications | `communications_dispatch` sweep per institution | per-recipient delivered-check + claim |
| Appointment reminders | `appointment_reminders` scan → per-appointment jobs | key `appt-reminder:<appointmentId>:<dateKey>` + delivery marker |
| Assessment reminders | `assessment_reminders` (paid, un-attempted > 7 days) | one per (student, test, ISO-week) |
| Payment receipts / subscription alerts | `recordSubscriptionNotification` hook | one email per notification record |
| Password recovery | `POST /api/auth/password-reset/request` | single-use hashed token, 30 min |
| Platform maintenance | `p9_maintenance` daily | ≤ 50 institutions/tick; token prune; billing_sweep enqueue dedup |

## Verification (real, executed)

- 133 assertions in `scripts/p9/test-phase9-communications.ts` (provider
  honesty, RESEND/WhatsApp contract tests against local mock servers with ZERO
  live network calls, sweep idempotency, retry backoff, recovery to SENT,
  reminders, maintenance prune, template rendering, billing hooks).
- Live provider calls were NOT made — no credentials exist in this environment.
  The adapters are proven by contract tests; live credentials are a deployment
  step (set env vars → `/institution/communications` flips to CONFIGURED →
  first real delivery visible in the delivery log).

## Operator checklist (when credentials arrive)

1. Set the env vars for the chosen providers (secrets never committed).
2. Restart/redeploy; `GET /api/health/ready` → `integrationStatus.email/sms/whatsapp: true`.
3. Send one test communication per channel from
   `/institution/communications` → verify the per-recipient delivery log shows
   DELIVERED with a real providerMessageId.
4. Confirm reminder jobs fire by scheduling `/api/jobs/tick` (Phase 8 doc).
