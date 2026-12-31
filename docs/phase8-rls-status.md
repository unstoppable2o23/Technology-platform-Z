# Phase 8 — PostgreSQL Row-Level Security Status

**Decision: RLS remains DISABLED on production.** No incomplete configuration was enabled.

## What exists

- `db/sql/phase2-postgres-rls.sql` + `phase3-postgres-rls.sql`: policies for `StudentProfile, CounsellorProfile, TenantMembership, InstitutionSetting, InstitutionModule, TenantAuditLog` driven by the `app.current_institution_id` / `app.platform_role` / `app.current_user_id` GUCs; `NULL` institution rows remain visible to all (legacy parity). Proven 27/27 against embedded Postgres (`scripts/test-phase3-rls.ts`).
- `src/lib/tenant/client.ts`: `withTenantTransaction`, `withPlatformTransaction`, `withUserTransaction` set the GUCs transaction-scoped (`set_config(..., true)`) — pooling-safe.

## Phase 8 audit result (why RLS stays off)

The precondition — "all user-facing queries touching tenant-owned tables run inside `withUserTransaction`/`withTenantTransaction`" — is **still unmet**:

1. ~161 route files query tenant-scoped tables directly through the shared `db` client; only institution registration and some Super Admin aggregates use the wrappers. Rewiring every read path is a full-phase effort on its own.
2. Enabling FORCE RLS today would zero-row every unwrapped query (policies require the GUC), breaking login resolution (`TenantMembership`), counsellor–student access checks, and all Phase 6 CRM lists.
3. Phase 5 billing tables and Phase 6 CRM tables are **not covered by any policy file yet** — a rollout must first extend the policy family (e.g. a `phase8-postgres-rls.sql` adding CRM/billing tables) *after* the query rewiring.
4. `platform_jobs` (Phase 8) is platform-level; tenant-scoped job inspection should join the policy family at rollout time.

## Exact outstanding work to enable RLS (in order)

1. Extend the policy SQL to Phase 5 billing + Phase 6 CRM tables + `platform_jobs`.
2. Rewire all institution-scoped API routes through `withUserTransaction` (start with Phase 6 CRM reads/writes, then Phase 4 settings, then legacy student/counsellor surfaces).
3. Verify background jobs: the runner must set the institution GUC for tenant-scoped handlers (currently direct `db` access — acceptable only while RLS is off).
4. Verify public tenant resolution (`resolveTenantFromHost`) reads only non-RLS tables or uses the platform wrapper.
5. Re-run `scripts/test-phase3-rls.ts` extended to the new tables, then the full HTTP e2e battery.
6. Only then, with explicit owner approval: `ENABLE`/`FORCE ROW LEVEL SECURITY` on production, keeping the phase2/3 rollback scripts ready.
