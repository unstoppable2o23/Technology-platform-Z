# Phase 8 — Production Deployment Checklist (Vercel + Supabase PostgreSQL)

Pre-flight — only after owner approval. Never run against production without it.

## 1. Environment variables (see phase8-environment-variables.md)

- [ ] `NEXTAUTH_SECRET` set (app refuses to serve production without it — by design)
- [ ] `NEXTAUTH_URL` = production URL
- [ ] `DATABASE_URL` = Supabase Postgres connection string (pooled URL)
- [ ] `SUPER_ADMIN_EMAILS` = operator allowlist (bootstrap only)
- [ ] `TENANT_ROOT_DOMAIN` / `PLATFORM_HOSTS` / `NEXT_PUBLIC_APP_URL` for host resolution
- [ ] `RAZORPAY_WEBHOOK_SECRET` (+ keys when payments go live), `STRIPE_*` when applicable
- [ ] `JOBS_TICK_SECRET` for the scheduler endpoint
- [ ] `DOCUMENT_STORAGE_ROOT` (persistent volume/S3 mount — Vercel serverless FS is ephemeral; see file-storage note)
- [ ] Optional monitoring: `MONITORING_DSN` / `SENTRY_DSN` (status shows NOT CONFIGURED until set)

## 2. Database

- [ ] Backup taken immediately before migration (runbook §restoration)
- [ ] Apply `db/sql/phase2→3→4→5→8-postgres-up.sql` in order, or `prisma db push` from a postgres-provider schema (see migration guide)
- [ ] `npm run tenants:backfill -- --check` then `--apply`
- [ ] `npm run seed:tenant-roles` (InstitutionRole defaults, idempotent)
- [ ] `npm run seed:plans` if plans are not yet seeded
- [ ] RLS: **leave DISABLED** (phase8-rls-status.md) until its preconditions are met

## 3. Build & deploy

- [ ] Branch `phase-8-enterprise-production` merged/selected for deployment **with owner approval** (main remains untouched by this phase)
- [ ] `vercel build` or CI build green (`npm run build` — provider switches to postgresql automatically)
- [ ] Post-deploy: `GET /api/health` → 200, `GET /api/health/ready` → ready:true with DB OK
- [ ] `/super-admin/system-health` shows Database OK, Scheduler per config, gateways as configured/NOT CONFIGURED honestly

## 4. Scheduled work (background jobs)

- [ ] Configure a scheduler (Vercel Cron or external) to `POST /api/jobs/tick` with `x-jobs-tick-secret` every 5–15 min
- [ ] Enqueue/verify `billing_sweep` daily, `communications_dispatch` per institution schedule, `audit_retention_prune` per retention policy

## 5. Domains & SSL

- [ ] Tenant custom domains verified (DNS TXT) — check `/super-admin/tenant-health` per-institution domain counts
- [ ] Vercel-assigned SSL active; HSTS header present (middleware)

## 6. Post-deploy smoke

- [ ] Login (platform admin + institution admin), tenant switch, one CRM lead create → list
- [ ] Admission document upload → secure download (audit row written)
- [ ] Webhook sandbox ping verified by signature test (test vectors, never live money)
- [ ] `/super-admin/system-health` → 0 FAILED jobs after first ticks

## Rollback

See phase8-migration-and-rollback.md. Data-affecting changes are reversible via the `*-down.sql` scripts + pre-migration backup.
