# Phase 8 — Environment Variables Reference

Committed reference: `.env.example` (no real secrets). All variables are read server-side unless prefixed `NEXT_PUBLIC_`.

## Required in production

| Variable | Purpose | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Supabase Postgres connection | `postgresql://…` pooled URL; local dev uses `file:` SQLite |
| `NEXTAUTH_SECRET` | Session signing | **App refuses production runtime without it** (Phase 8 guard) |
| `NEXTAUTH_URL` | Canonical app URL | NextAuth |
| `SUPER_ADMIN_EMAILS` | Bootstrap super-admin allowlist | comma-separated; the DB flag (`admin:promote`) is the normal path |
| `TENANT_ROOT_DOMAIN` | Root domain for `<slug>` subdomain resolution | e.g. `educompass.in` |
| `PLATFORM_HOSTS` | Extra hosts that resolve to the platform (not a tenant) | comma-separated; see docs/phase4-domain-setup.md (`TRUST_XFH` for proxy trust) |
| `NEXT_PUBLIC_APP_URL` | Client-side absolute URLs | |
| `JOBS_TICK_SECRET` | Bearer secret for `POST /api/jobs/tick` | unset → endpoint honestly 503s for schedulers |

## Payment providers (Phase 5 — sandbox only until launch approval)

| Variable | Provider | Unset behaviour |
| --- | --- | --- |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay checkout + webhooks | 503 `PROVIDER_NOT_CONFIGURED` (honest) |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook HMAC | webhook signature rejects |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_SUCCESS_URL` / `STRIPE_CANCEL_URL` | Stripe | 503 honest posture |

## Communications providers (honest delivery statuses depend on these)

`SMTP_HOST/PORT/USER/PASS`, `RESEND_API_KEY` (email), `TWILIO_ACCOUNT_SID/AUTH_TOKEN/FROM_NUMBER`, `MSG91_AUTH_KEY/SENDER_ID` (SMS). Unset → communication records never claim "SENT".

## Storage & ops

| Variable | Purpose |
| --- | --- |
| `DOCUMENT_STORAGE_ROOT` | Private admission-document root (default `./.private-docs`, never web-served). **Vercel serverless FS is ephemeral — production needs a persistent volume or object storage before launch.** |
| `DOCUMENT_MAX_SIZE_MB` | Upload cap (default per Phase 6 constants) |
| `MONITORING_DSN` / `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` | External monitoring — presence only flips NOT CONFIGURED → CONFIGURED in health reporting |
| `BASE_URL` | Test harnesses only |
| `VERCEL_URL` | Auto-provided by Vercel; used for host resolution |

Never commit real secrets; never log them (the Phase 8 logger redacts sensitive keys by pattern).
