# Phase 8 — Database Migration & Rollback Guide

## Context

The project develops on SQLite (`db/custom.db`, now `db/dev-p8.db` via `.env`) and deploys to Supabase Postgres. `package.json build` runs `switch-provider.js postgresql && prisma db push --accept-data-loss` **on Vercel** — acceptable while the schema is additive, but dangerous for production once destructive changes occur. The `--accept-data-loss` flag is acceptable ONLY for additive phases; production schema changes should move to the SQL migration path below.

## SQL migration files (reversible, production-Postgres)

| File | Content | Down |
| --- | --- | --- |
| `db/sql/phase2-postgres-up.sql` | tenant tables + institution columns | `phase2-postgres-down.sql` |
| `db/sql/phase2-postgres-rls.sql` / `phase3-postgres-rls.sql` | RLS policies — **do not apply yet** (phase8-rls-status.md) | rollback embedded |
| `db/sql/phase4-postgres-up.sql` | `InstitutionDomain` table (naming mismatch with Prisma `InstitutionDomain` noted) | `phase4-postgres-down.sql` |
| `db/sql/phase5-postgres-up.sql` | 8 billing tables | `phase5-postgres-down.sql` |
| `db/sql/phase8-postgres-up.sql` | `platform_jobs` queue table + indexes (idempotent, FK-guarded) | `phase8-postgres-down.sql` |

## Applying Phase 8 on production (approved procedure)

1. `npm run db:backup` (dev) / Supabase backup (prod) — never skip.
2. `psql "$DATABASE_URL" -f db/sql/phase8-postgres-up.sql` (idempotent; safe to re-run).
3. `npx prisma generate` + deploy — Prisma introspects the table via `@@map("platform_jobs")`.
4. Verify: `GET /api/health/ready` → DB OK; enqueue a test job; `POST /api/jobs/tick` processes it.

## Rollback

1. Stop schedulers (`JOBS_TICK_SECRET` revocation is instant).
2. `psql "$DATABASE_URL" -f db/sql/phase8-postgres-down.sql` (drops `platform_jobs`; queue history is operational state, not records of authority — billing truth remains in the Phase 5 tables).
3. Redeploy the previous Git revision on Vercel (instant rollback of application code).
4. For data loss beyond the queue: restore from the pre-migration backup (runbook).

## Development DB relocation note (Phase 8)

The live dev database moved to `db/dev-p8.db` (untracked, referenced by `.env`) so that git branch switches cannot swap the running database. The tracked `db/custom.db` remains a committed snapshot of the current state per the repo's `db(phase-x)` convention.
