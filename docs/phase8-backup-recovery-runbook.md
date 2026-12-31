# Phase 8 — Backup & Disaster Recovery Runbook

## Honest status

- **Development (this repo):** `npm run db:backup` (SQLite `VACUUM INTO` + raw copy into `db/backups/`, gitignored) — OPERATIONAL, exercised in Phase 8.
- **Production PostgreSQL (Supabase):** backups/PITR are a **Supabase plan-level feature** — they become operational only when configured with project credentials in the Supabase dashboard. NOT configured in this phase; nothing here claims otherwise.
- Restore verification script: `npm run db:restore:verify -- --verify-only --from <file>` — opens the backup with an isolated Prisma client, runs `PRAGMA integrity_check`, counts key tables, compares with the live DB, **modifies nothing**. Tested for real (integrity OK).

## Objectives (development / target production)

| Parameter | Dev (current) | Production target (requires Supabase config) |
| --- | --- | --- |
| RPO | commit-time snapshots (`db(phase-x)` commits + on-demand backups) | ≤ 24 h with daily backups + PITR (Supabase WAL) |
| RTO | minutes (file restore, tested) | ≤ 2 h (restore + redeploy + smoke tests) |
| Frequency | before every schema migration & test battery | daily automated + pre-migration manual |
| Retention | `db/backups/` local, keep ≥ 5 | Supabase retention per plan; export monthly archive OFF-repo |
| Storage | local disk only (never committed) | managed provider storage; **never in the public GitHub repo** |

## Restoration procedure — SQLite (development)

1. Stop the dev server.
2. Verify first (never blind-restore): `npx tsx scripts/phase8-restore-db.ts --verify-only --from db/backups/<file>.db`
3. Restore (guarded by `--force`): `npx tsx scripts/phase8-restore-db.ts --from db/backups/<file>.db --force`
4. `npx prisma db push` (schema sync), restart, run `npm run test:tenancy` as a smoke check.

## Restoration procedure — PostgreSQL/Supabase (production, when configured)

1. Confirm backup exists (Supabase dashboard → Database → Backups, or `pg_dump` artifact).
2. Prefer Supabase **point-in-time recovery** for logical errors; full restore for loss.
3. Restore into a STAGING database first; run the e2e battery (`test:tenancy:e2e`, P5/P6 suites) against staging.
4. Swap `DATABASE_URL` on Vercel → redeploy → verify `/api/health/ready`.
5. Never restore directly over production without owner approval.

## Integrity & drill cadence

- Monthly: run `db:restore:verify` against the newest backup; record the result in the ops log.
- Quarterly: full restore into staging + smoke suites (DR drill).
- Phase 8 executed one real verification drill (2026-12-31): integrity OK, counts compared, no files modified.
