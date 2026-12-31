# Phase 9 (WP-3a) — PostgreSQL Row-Level Security Status

**Decision: RLS stays OFF in production. The extended policy family is `ENABLE`-only, verified end-to-end on throwaway embedded clusters, and `FORCE` remains an explicitly approval-gated operator action.**

Status date: phase-9 branch, commits `c5330cb`, `efd8b47`, `f1de6f3` (worktree `.p9-worktree/.wp3a-rls`, branch `p9-wp3a-rls`).

## 1. What this task verified (real numbers, no mocks)

Two independent harnesses ran against real embedded PostgreSQL 19 clusters (binaries from the existing `embedded-postgres` devDependency; clusters live in `/tmp` and are destroyed on exit — nothing production was touched):

| Suite | What it proves | Result |
| --- | --- | --- |
| `scripts/p9/test-phase9-rls.ts` (canonical) | Real Prisma schema pushed to the cluster; real transaction patterns; REAL job runner + public tenant resolution exercised via child processes | **201 passed, 0 failed** |
| `scripts/p9/verify-phase9-rls-minimal.ts` (standalone) | Same 23-table policy family with RAW SQL semantics (explicit `BEGIN` / `set_config(..., true)` / `COMMIT` on one connection); no Prisma schema needed | **186 passed, 0 failed** |

Canonical suite breakdown (per section):

| Section | Count | Content |
| --- | --- | --- |
| A | 5 | 6 phase2/3 tables `ENABLE + FORCE`; all 23 extended tables `ENABLE` with `FORCE` withheld; `PaymentWebhookEvent` policy-free; 4 helper functions present; 23 `tenant_isolation` policies exist |
| B | 161 | Per-table matrix, 7 probes × 23 tables (see §2) |
| B2 | 4 | Tenant-B symmetry spot-checks |
| C | 3 | Legacy parity: NULL-institution `platform_jobs` row visible AND writable without any GUC; `PaymentWebhookEvent` readable (policy-free by design) |
| D | 4 | Super Admin bypass: `withPlatformTransaction` sees/cross-writes; plain transactions see ZERO |
| E1 | 5 | Pool isolation (see §4) |
| E2 | 8 | REAL runner (`src/lib/jobs/runner.ts`) + probe handlers via child process (see §5) |
| E3 | 6 | Public tenant resolution WITHOUT any GUC on the RLS cluster (see §6) |
| G | 5 | Post-ENABLE re-verification + FORCE still withheld |

Gate suites after the changes (SQLite dev DB, worktree-local `db/dev-wp.db`):

| Gate | Result |
| --- | --- |
| `npx tsc --noEmit` | **0 errors** |
| `npx tsx scripts/p8/test-phase8-jobs.ts` | **17 passed, 0 failed** |
| `npx tsx scripts/p9/test-phase9-communications.ts` (dispatch rides the runner) | **133 passed, 0 failed** |

## 2. Policy coverage (per table family)

Applied IN ORDER on the embedded cluster: `db/sql/phase2-postgres-rls.sql` → `db/sql/phase3-postgres-rls.sql` → `db/sql/phase9-postgres-rls.sql`. Every extended table carries the single policy shape `USING/WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"))`.

Per-table matrix probes (section B, 7 per table, 161 total):
1. No GUC → exactly 0 rows visible (`platform_jobs`: exactly 1 — the legacy-parity NULL row).
2. Tenant GUC (institution A) → exactly A's scope (1 row; `platform_jobs`: 2 — own + NULL).
3. First visible row belongs to A's scope.
4. Super Admin GUC → ALL rows (2; `platform_jobs`: 3).
5. Cross-tenant UPDATE rejected (row invisible → Prisma P2025 / 0 rows in raw SQL).
6. Cross-tenant CREATE rejected (WITH CHECK; per-institution-UNIQUE tables target institution C so no UNIQUE violation can mask the policy rejection).
7. Own-row UPDATE succeeds.

| Family | Tables covered (policy `tenant_isolation`) | Verified |
| --- | --- | --- |
| Phase 5 billing | `InstitutionSubscription`, `SubscriptionHistory`, `Payment`, `Invoice`, `BillingProfile`, `SubscriptionNotification` | yes — all 7 probes each |
| Phase 6 CRM | `CRMLead`, `LeadActivity`, `AdmissionApplication`, `AdmissionApplicationEvent`, `AdmissionDocument`, `DocumentAccessLog`, `CounsellingAppointment`, `CounsellingSession`, `InstitutionTask`, `TaskComment`, `CommunicationRecord`, `ParentStudentLink`, `WorkflowDefinition`, `WorkflowExecution` | yes — all 7 probes each |
| Phase 8 jobs | `platform_jobs` (nullable `institutionId`; NULL rows = platform-level, legacy parity) | yes |
| Phase 9 | `ImportJob`, `OnboardingProgress` | yes |
| Phase 2/3 (regression) | `StudentProfile`, `CounsellorProfile`, `TenantMembership`, `InstitutionSetting`, `InstitutionModule`, `TenantAuditLog` — stay `ENABLE + FORCE` | yes (flags + regression through the suite) |

Deliberately NOT covered (documented in the SQL header, asserted in section A):
- `PaymentWebhookEvent` — no tenant attribute (platform-level webhook dedup log); access governed at the API layer. Suite asserts it stays policy-free.
- Platform catalogue / cross-tenant tables (`User`, `Institution`, `InstitutionDomain`, `InstitutionRole`, `SubscriptionPlan`, `PasswordResetToken`, Phase 1 content) — login resolution, white-label routing and the commercial catalogue must never be tenant-filtered.

## 3. Policy SQL + jobs wiring state

- `db/sql/phase9-postgres-rls.sql` needed **no policy bugs fixed** — every failure found during bring-up was in the test harnesses (see §7). ENABLE-only posture verified: policies bind the non-owner `app` role; `relforcerowsecurity = false` asserted on all 23 extended tables at suite start AND after every flow (section G).
- `src/lib/jobs/runner.ts` GUC wiring verified as designed (§5). No changes required.
- `src/lib/jobs/handlers.ts` — convention `const dbc = ctx.tx ?? db` (tenant-owned queries go through `ctx.tx` when the runner provides it). No changes required.

## 4. Pool isolation proof (section E1)

1. Inside a tenant transaction the GUC reads back as the institution id.
2. After the transaction closes, a pooled GUC-less query reads `app.current_institution_id` as empty and still sees 0 tenant rows.
3. **Two sequential `$transaction`s on the same pooled client**: the second transaction reads back ONLY its own GUC (`bGuc === instB.id`) and resolves exactly tenant B's scope (its 2 B-rows: the seed lead + the Super-Admin-bypass lead from section D) — tenant A's rows never appear. This is the `set_config(..., true)` `is_local` semantics the whole design leans on; proven, not assumed.

The standalone harness additionally proves the same on ONE raw connection with explicit `BEGIN`/`COMMIT` pairs (3 assertions in its §E1).

## 5. Job-handler GUC design (verified) and honest gaps

**Design (verified by §E2 with the REAL runner in a child process):**
- Queue bookkeeping (stale recovery, due scan, atomic claim, status writes) runs inside `withPlatformJobTx` — `app.platform_role = 'super_admin'` — because tenant-scoped `platform_jobs` rows are invisible to a GUC-less connection. Verified: the runner claimed and succeeded BOTH probe jobs (`claimed=2, succeeded=2`).
- Tenant-scoped jobs execute inside `withTenantJobTx(institutionId, …)` — `app.current_institution_id` set transaction-locally (120s explicit timeout, not the 5s request default) — and the handler receives that client as `ctx.tx`. Verified with a probe handler reading tenant-owned rows: GUC read-back = institution A; `ownLeads=1`, `ownImportJobs=1`; **`otherLeads=0`, `otherSubs=0`** (the other institution's rows are RLS-filtered through `ctx.tx`).
- Platform-level jobs (NULL `institutionId`: `billing_sweep`, `p9_maintenance`, `db_maintenance`) run UNWRAPPED (`ctx.tx === undefined`). Verified: the platform probe job ran unwrapped and read the 2 policy-free `PaymentWebhookEvent` rows without any GUC. Documented reasons: (a) `db_maintenance` executes `VACUUM`, which PostgreSQL rejects inside a transaction block; (b) under the shipped ENABLE-only posture the production Prisma connection is the table owner and exempt, so unwrapped cross-tenant handler queries remain functionally correct today; (c) under FORCE they must move to `withPlatformJobTx` with the transaction client threaded through their services — an explicit, tracked prerequisite, NOT silently assumed.

**Honest gaps (must be closed before FORCE, not before ENABLE):**
1. **Service calls inside handlers still run on the shared `db` client** — the GUC set for `ctx.tx` does not reach them. Affected today: `dispatchDueCommunications` (called by the tenant-scoped `communications_dispatch` handler AND the `p9_maintenance` platform path), `sweepExpiredSubscriptions` (platform `billing_sweep`). Under ENABLE-only this is harmless (owner exemption); under FORCE these queries would zero-row/break. Fix belongs to the service owners: accept a transaction/`dbc` client and thread it through (the handler convention `const dbc = ctx.tx ?? db` is already in place for direct queries).
2. Platform-level handlers run unwrapped (see above) — under FORCE they need the platform wrapper, except `db_maintenance` which needs a documented non-transactional path.
3. `enqueueJob` runs on the shared `db` client. Under FORCE, callers enqueuing TENANT-scoped jobs must run inside `withTenantTransaction` so the WITH CHECK passes; platform-level jobs keep passing via the legacy-parity branch.
4. The §E2/E3 probes run the real runner/host module as child processes with a temporary tsconfig + a `@/lib/db` shim that maps to the embedded-cluster client (the suite's Prisma client is generated for the embedded cluster). This is harness plumbing, documented here for honesty; it does not affect production code paths.

## 6. Public tenant resolution on an RLS cluster (section E3)

- `Institution` + `InstitutionDomain` are policy-free: GUC-less queries read them (`domains=2, institutions=3`) and `resolveTenantForHostname` resolves the verified+active domain to the correct tenant.
- Branding honestly falls back to the institution name (`"RLS School A"`): `InstitutionSetting` rows are RLS-filtered for GUC-less connections by the phase3 policy (asserted). **Documented prerequisite:** under FORCE, branding reads must run inside the tenant wrapper (or the branding service must accept a transaction client), otherwise every portal loses stored branding.
- Unknown hostname → platform experience; verified domain of a SUSPENDED institution → `tenant_unavailable` (portal parked safely). Both re-verified on the RLS cluster.

## 7. Defects found and fixed during bring-up (all in test harnesses, none in policy SQL or jobs wiring)

- `test-phase9-rls.ts`: child probes were spawned without `P9_RLS_PROBE` (the child would re-enter `main()` and boot a second cluster on the same port); the `@/lib/db` shim tsconfig path pointed at the wrong location; `platform_jobs` expected 0 rows without GUC (wrong — the legacy-parity NULL row is visible by design); cross-tenant CREATE payloads for the per-institution-UNIQUE tables referenced missing institution-C dependencies (a Prisma validation error would have masked the WITH CHECK rejection); `OnboardingProgress` own-row UPDATE passed a string to an `Int` field; E1 extended with the sequential-transaction leak proof.
- `verify-phase9-rls-minimal.ts`: the app-role connection was built by mutating a `pg` `Client`'s `user`/`password` after construction — the startup message comes from the `ConnectionParameters` snapshot, so it silently connected as user `postgres` with the app password and died on authentication (now a dedicated `pg.Client` with the app credentials); `OnboardingProgress` probed an INTEGER column with text literals ("invalid input syntax for type integer" crash); same `platform_jobs` legacy-parity expectation fix as the canonical suite.

## 8. Rewiring status (the remaining documented step)

**NOT DONE — tracked, not assumed.** Roughly 161 route files still query tenant-owned tables directly through the shared `db` client (phase 8 audit figure; re-count before rollout). Until WP-3b/3c rewire institution-scoped API routes through `withTenantTransaction`/`withUserTransaction`/`withPlatformTransaction`:

- RLS must stay `ENABLE`-only in production (the table-owner connection Prisma uses remains exempt — the guard layer remains the enforced isolation, exactly as in phase 8).
- `FORCE` would zero-row every unwrapped query path and break the app.

Job-runner and tenant-resolution compatibility is now PROVEN (§5–6); route rewiring is the remaining prerequisite before any FORCE conversation.

## 9. Production enablement checklist (approval-gated, in order)

1. WP-3b/3c route rewiring landed and regression-tested (see §8).
2. Handler service calls thread the transaction client (`dispatchDueCommunications`, `sweepExpiredSubscriptions`, and any other service bound to the shared `db`); platform-level handlers moved to `withPlatformJobTx` (except the documented `db_maintenance` VACUUM path); tenant-scoped `enqueueJob` callers run inside `withTenantTransaction`.
3. `pg_dump` backup taken and restore-tested.
4. Apply on staging: `phase2` → `phase3` → `phase9` SQL files; re-run `npx tsx scripts/p9/test-phase9-rls.ts` (embedded cluster) and the p8/p9 job + communications suites against staging.
5. Full HTTP e2e battery green on staging with policies applied.
6. **Explicit owner approval** — then, and only then, the commented `FORCE ROW LEVEL SECURITY` block at the bottom of `db/sql/phase9-postgres-rls.sql` is executed by an operator. `ENABLE`/`FORCE` remain DISABLED in production until every prerequisite above is verified with that approval.
7. Rollback: `db/sql/phase9-postgres-rls-down.sql` (drops the 23 policies + disables RLS; keeps the shared helper functions used by phase3's tables) plus the pre-migration backup from step 3.
