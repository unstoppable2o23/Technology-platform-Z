# Phase 9 — Production Deployment Checklist (Vercel + Supabase PostgreSQL)

Pre-flight — only after owner approval. Never run against production without
it. Companion to docs/phase8-deployment-checklist.md (still applies) — this
document lists ONLY the Phase 9 deltas.

## 1. Environment variables (additions; full reference in .env.example)

- [ ] `DOCUMENT_URL_SECRET` (optional — signed local file URLs; falls back to `NEXTAUTH_SECRET`)
- [ ] `SUPABASE_URL` + `SUPABASE_STORAGE_BUCKET` + `SUPABASE_SERVICE_ROLE_KEY` — all three or none (explicit `STORAGE_PROVIDER=SUPABASE` with an incomplete trio FAILS LOUD by design)
- [ ] Communications (all optional, honest NOT CONFIGURED otherwise): `RESEND_API_KEY` or `SMTP_*`; `TWILIO_*` or `MSG91_*`; `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`; `EMAIL_FROM_ADDRESS`
- [ ] `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (shared rate-limit store for multi-instance deploys)
- [ ] Optional monitoring: `MONITORING_DSN` / `SENTRY_DSN` (presence flips honest health status; SDK install is a follow-up)
- [ ] Existing Phase 5/8 vars unchanged: `NEXTAUTH_SECRET` (app refuses production without it), `DATABASE_URL`, `TENANT_ROOT_DOMAIN`/`PLATFORM_HOSTS`, `RAZORPAY_*`/`STRIPE_*` (sandbox), `JOBS_TICK_SECRET`

## 2. Database migration (reversible — see phase9-rollback-guide.md)

- [ ] Backup taken immediately before migration (runbook §restoration; verify restore on a NON-production database first)
- [ ] Apply in order: `phase2→3→4→5→8-postgres-up.sql`, then **`phase9-postgres-up.sql`** (idempotent; creates `password_reset_tokens`, `ImportJob`, `OnboardingProgress`)
- [ ] `prisma db push` from the postgres-provider schema (build switches provider automatically)
- [ ] Seeds (idempotent): `npm run seed:tenant-roles`, `npx tsx scripts/phase5-seed-plans.ts` (five ACTIVE commercial plans)
- [ ] RLS: policy family may be **ENABLED** (`phase2→3→9-postgres-rls.sql`) — FORCE remains DISABLED until the Phase 9 FORCE-prerequisite checklist (docs/phase9-rls-status.md §8) is fully verified with explicit owner approval

## 3. Build & deploy

- [ ] Branch `phase-9-commercial-launch` merged/selected WITH owner approval (main untouched by this phase)
- [ ] Build green with strict type checking (`typescript.ignoreBuildErrors: false` — verified; zero `tsc` errors)
- [ ] Post-deploy: `GET /api/health` → 200; `GET /api/health/ready` → `ready:true`, `storage` + `integrationStatus` + `env` fields present and honest
- [ ] `/super-admin/system-health` → storage adapter correct (LOCAL or SUPABASE), env validation report, 0 FAILED jobs after first ticks

## 4. Scheduled work

- [ ] Scheduler hits `POST /api/jobs/tick` with `x-jobs-tick-secret` every 5–15 min
- [ ] Verify in `/super-admin/system-health` → jobs: `billing_sweep`, `communications_dispatch`, `appointment_reminders`, `assessment_reminders`, `p9_maintenance` registered and succeeding

## 5. Storage

- [ ] Decide LOCAL vs SUPABASE storage (env trio above). LOCAL on Vercel is EPHEMERAL — production MUST use Supabase Storage (or another persistent volume) before admitting real admission documents
- [ ] Signed downloads require an authenticated session matching the token user — smoke-test one upload → download (audit row in DocumentAccessLog)

## 6. Post-deploy smoke (real clicks)

- [ ] Login platform admin + institution admin; tenant switch; CRM lead create → list
- [ ] Super Admin: assign a subscription with an audited price override; assign a trial plan → TRIALING badge
- [ ] Institution admin: `/institution/settings/get-started` shows live checklist; run one small CSV import (dry-run first); launch gate behaves (disabled until 8/9)
- [ ] Password reset: request → honest response (with provider configured: real email + one-time link works)
- [ ] `/super-admin/data-imports` shows the import as aggregate counts only

## 7. Payments (sandbox-only until launch approval)

- [ ] Razorpay/Stripe remain sandbox; webhook URLs registered; signature test vectors pass
- [ ] Dunning smoke: simulate `payment.failed` sandbox webhook → subscription PAST_DUE → day-1 reminder notification recorded
