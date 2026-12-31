# Phase 9 — Rollback Guide

Everything Phase 9 added to the database is ADDITIVE and REVERSIBLE. No
existing column was dropped or retyped; no Phase 1–8 table was modified.
Rollback is ordered: stop the new code first, then the schema.

## 0. Golden rules

- NEVER run destructive SQL against production without a fresh pre-migration
  backup and owner approval.
- The database is the authoritative record for payments and subscriptions —
  billing/CRM history is never "rolled back" silently; only schema objects are.
- Data-affecting changes are reversible via the `*-down.sql` scripts plus the
  pre-migration backup (see docs/phase8-backup-recovery-runbook.md and
  scripts/phase8-restore-db.ts for restore mechanics).

## 1. Code rollback (Vercel)

- Vercel dashboard → the project → Deployments → promote the LAST GOOD
  deployment (the pre-Phase-9 build from the approved Phase 8 branch), or
  `vercel rollback <deployment-url>`.
- Alternatively: `git checkout main` (unchanged by Phase 9) → redeploy. The
  `phase-9-commercial-launch` branch is never merged to main without explicit
  owner approval, so main remains a safe rollback target.
- After rollback, Phase 9 API routes disappear; Phase 9 TABLES may safely remain
  (they are unused by Phase 8 code).

## 2. Schema rollback (only if truly required)

```sql
-- Reversible: drops ONLY the three Phase 9 tables (cascade removes their rows).
-- Order: phase9 first, then any earlier phase script being unwound.
\i db/sql/phase9-postgres-down.sql
```

- `OnboardingProgress`, `ImportJob`, `password_reset_tokens` are dropped with
  their data — acceptable: onboarding state is recomputable (read model), import
  history is operational, reset tokens are ephemeral security state.
- Phase 8 rollback (if unwinding further): `phase8-postgres-down.sql` drops
  `platform_jobs` (job history lost — operational state, not financial records).
- Continue with `phase5/4/3/2-postgres-down.sql` ONLY if unwinding those phases
  too — each has its own down script and data-loss note.

## 3. RLS rollback

- Policies can be dropped independently of code:
  ```sql
  \i db/sql/phase9-postgres-rls-down.sql   -- removes the extended policy family
  ```
- If RLS was ENABLED and something breaks: disable per table or drop the
  policies — ENABLE-only RLS is exempt for the table owner (the Supabase
  service role Prisma connects as), so breakage under ENABLE-only indicates a
  non-owner role connecting; re-check `GRANT`s first.
- FORCE ROW LEVEL SECURITY must never be enabled until docs/phase9-rls-status.md
  §8 checklist is fully verified with owner approval. If FORCE was somehow
  enabled and the app zero-rows: `ALTER TABLE <t> NO FORCE ROW LEVEL SECURITY;`
  per affected table (list in the policy files), then investigate.

## 4. Seeds & configuration rollback

- Plans: `phase5-seed-plans.ts` is an UPSERT seed — rollback = `UPDATE
  "SubscriptionPlan" SET status='DRAFT' WHERE code IN ('STARTER',
  'PROFESSIONAL','ENTERPRISE','PARTNER','CUSTOM');` (rows stay for history;
  subscriptions referencing them are untouched).
- Communication provider env vars: removing them flips statuses to
  NO_PROVIDER_CONFIGURED (no data loss; queued records stay QUEUED and are
  honestly terminal).
- Institution toggles: `comm_*` InstitutionSetting keys can be deleted —
  absence re-enables channels (documented semantics).

## 5. Verification after rollback

- `GET /api/health` → 200; `GET /api/health/ready` → ready:true
- Login (platform admin + institution admin) works; tenant switch works
- One CRM lead create → list; one admission document download
- `/super-admin/system-health` → Database OK, honest NOT CONFIGURED entries
- Cross-tenant suite against a non-production DB:
  `DATABASE_URL=<staging> npx tsx scripts/test-phase2-tenancy.ts` → 43/43

## 6. What rollback does NOT undo

- Payments already captured through gateways (real money) — reconcile manually.
- Invoices already issued (financial records of authority).
- `SubscriptionHistory` / `TenantAuditLog` entries (append-only audit).
- Institution data, students, counsellors, CRM records.
