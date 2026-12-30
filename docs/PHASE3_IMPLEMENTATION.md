# EduCompass — Phase 3: Super Admin Dashboard & Central Platform Management

**Branch:** `phase-3-super-admin` (created from `phase-2-multi-tenant`; production `main` untouched)
**Status:** Implemented, tested, visually verified. No production data modified, no production deploy.
**Scope guard:** Phase 3 ONLY — Super Admin dashboard, institution/user/module/audit management, RLS hardening groundwork. No Phase 4 (white-label engine, billing, custom domains).

---

## 1. Summary

Phase 3 turns the Phase 2 Super Admin *APIs* into a complete, premium **web dashboard** at `/super-admin`, adds the read APIs the dashboard needs (platform statistics, user directory, audit log viewer, module catalogue overview), hardens two Phase 2 endpoint behaviours found during testing, and delivers a **corrected, locally-tested PostgreSQL RLS policy set** with the super-admin surface rewired onto the RLS-ready transaction pattern.

**Verified test results (local environment):**

| Suite | Command | Result |
|---|---|---|
| **Phase 3 Super Admin security** (NEW) | `npm run test:phase3:security` | **66 passed, 0 failed** |
| **Phase 3 RLS policies** (NEW — real embedded PostgreSQL 19) | `npm run test:phase3:rls` | **27 passed, 0 failed** |
| Phase 2 tenancy (regression) | `npm run test:tenancy` | **43 passed, 0 failed** |
| Phase 2 cross-tenant E2E (regression) | `npm run test:tenancy:e2e` | **42 passed, 0 failed** |
| Unified profile (regression) | `npm run test:profile` | **41 passed, 0 failed** |
| All-tools E2E (regression: every page + tool) | `BASE_URL=http://localhost:3000 npx tsx scripts/test-all-tools-e2e.ts` | **23 passed, 0 failed** |

Production build (`npx next build`) passes; eslint clean on all new/modified files; every dashboard screen visually verified (desktop + mobile) with headless-browser screenshots reviewed by an image model, including an end-to-end institution approval exercised through the real UI.

---

## 2. Dashboard screens

| Route | Screen |
|---|---|
| `/super-admin` | Central dashboard — 10 live analytics cards (institutions by status, subscriptions placeholder, registered users, students, counsellors, institution admins, enabled modules), newest institutions table, recent activity feed |
| `/super-admin/institutions` | Institution management — search (name/code/email/contact), status + type filters, column sorting (name/registered/status/type), pagination, create/edit dialogs, lifecycle actions with confirmation + audit note |
| `/super-admin/institutions/[id]` | Institution detail — tabs: **Overview** (info + registration details + statistics), **Users** (all institution roles, associate/change role/suspend/revoke), **Modules** (19 toggles), **Settings** (KV editor), **Activity** (audit trail), **Management** (edit form + lifecycle actions) |
| `/super-admin/users` | Platform user directory — search, filter by institution / platform role / institution role, membership chips, user detail dialog with per-membership actions, associate-with-institution dialog |
| `/super-admin/modules` | 19-module catalogue with platform-wide adoption stats + per-institution availability configuration (reuses existing InstitutionModule APIs) + explicit non-enforcement scope notice |
| `/super-admin/audit-logs` | Platform audit trail — filters by action + institution, actor/institution search, expandable old/new value diffs, pagination |

Design: existing EduCompass design system (shadcn/ui on the emerald Pantone-348 palette), responsive collapsible sidebar (desktop) / sheet (mobile), toast notifications, loading skeletons, error states, empty states, destructive-action confirmations. No existing student/counsellor page was redesigned; the only touch on the existing UI is an additive "Platform Admin" link in the site header for super admins.

---

## 3. New APIs (Phase 3)

All gated by `requireSuperAdmin()` and executed inside `withPlatformTransaction()` (RLS-ready):

| Method & path | Purpose |
|---|---|
| `GET /api/super-admin/stats` | Live platform aggregates — institution counts by status, user counts by role, active institution admins/memberships, module toggle stats, recent institutions + recent audit entries. `subscriptions: null` — honestly reported as not-yet-available (no fake numbers) |
| `GET /api/super-admin/users?q=&institutionId=&role=&membershipRole=&page=&pageSize=` | Platform user directory with memberships. Safe projection only — password hashes and auth secrets are never selected |
| `GET /api/super-admin/audit-logs?institutionId=&action=&q=&page=&pageSize=` | TenantAuditLog viewer. Response sanitised: `ip` and `userAgent` are never returned; malformed action filter rejected safely |
| `GET /api/super-admin/modules` | 19-module catalogue + platform-wide adoption counts + institution list (for pickers) + scope note |

### Existing APIs extended (backward compatible)

- `GET /api/super-admin/institutions` — **+ `sort` (allowlisted: name/createdAt/status/type) and `order` params**; `q` search broadened from name-only to name/code/email/contactPerson
- `POST /api/super-admin/institutions/[id]/users` — two Phase 3 hardenings (both found by the Phase 3 test suite):
  1. **Duplicate-guard fix:** a pure status change (suspend/revoke/reactivate an existing member with an unchanged role) was wrongly rejected with 409 "already has this membership". The guard now rejects only true no-ops (same role AND same status).
  2. **Lifecycle validation:** membership status transitions are now validated against `TENANT_MEMBERSHIP_STATUS_TRANSITIONS` (e.g. PENDING → SUSPENDED is rejected with 400).

### APIs reused unchanged by the dashboard UI (no duplication)

`GET/POST /api/super-admin/institutions` · `GET/PATCH /api/super-admin/institutions/[id]` · `POST .../status` · `GET/POST .../users` · `GET/PUT .../modules` · `GET/PUT .../settings` — the dashboard calls these exact endpoints for every management action.

---

## 4. Security improvements

1. **Server-side page guard** — `src/app/super-admin/layout.tsx` verifies Super Admin status fresh from the database on every request (unauthenticated → redirect; authenticated non-super-admin → explicit access-denied screen). Client rendering is never the security boundary; every API re-checks independently.
2. **All Phase 3 endpoints enforce `requireSuperAdmin()`** — verified by 66 security assertions including unauthenticated 401s, institution-admin/student/counsellor 403s, cross-tenant detail/user/module management attempts, audit-log access control, suspended-institution behaviour and no-escalation-by-URL-manipulation.
3. **Membership lifecycle matrix enforced server-side** (see §3) — illegal transitions are rejected, not silently applied.
4. **Audit responses sanitised** — no IP addresses or user agents in any client-facing audit payload.
5. **Session flag is UI-only** — `isSuperAdmin` is now surfaced in the NextAuth session *for navigation only*. Server-side authorisation always re-resolves the flag fresh from the database (`isPlatformSuperAdmin`), so a stale/edited token can never elevate anyone.
6. **RLS groundwork rewired** (below) — the entire `/api/super-admin/*` surface plus the public registration flow now run inside the transaction patterns that the RLS policies require.

---

## 5. RLS implementation status

**Provided, corrected, locally tested on real PostgreSQL 19 — deliberately NOT enabled on production.** Enabling FORCE RLS before every user-facing query is rewired onto the transaction helpers would break existing workflows (exactly the failure mode the Phase 3 brief warned about), so the remaining work is documented below instead of shipping a production-breaking change.

### What changed in Phase 3

1. **Corrected policy set** — `db/sql/phase3-postgres-rls.sql` (supersedes `db/sql/phase2-postgres-rls.sql`):
   - **Platform-level rows (NULL `institutionId`) are visible/writable** — the Phase 2 draft's `current_setting(...) = "institutionId"` comparison evaluated NULL → invisible for every legacy pre-tenant student/counsellor row. This was a production-breaking bug.
   - **User-scoped policies via a new `app.current_user_id` GUC** — students can read their own profile, users can list their own memberships (`/api/institutions/me`), counsellors reach their own profile. The Phase 2 policy set could not express any of this and would have broken student self-access.
   - **Audit writes work inside tenant transactions** — registration writes its own audit entry via the institution-scoped GUC.
2. **`withPlatformTransaction()`** (`src/lib/tenant/client.ts`) — sets `app.platform_role='super_admin'` transaction-scoped; the ONLY policy path that legitimately crosses tenants. **Every `/api/super-admin/*` route (including audit writes) now runs inside it.**
3. **`withUserTransaction()`** — helper for the future user-facing rewiring (sets user + tenant GUCs). Provided and policy-tested; not yet applied to user-facing routes.
4. **Registration flow rewired** (`/api/institutions/register`) — membership + audit writes now run inside `withTenantTransaction(newInstitutionId)`, the exact pattern the policies expect. Behaviour and data identical to Phase 2 (regression suites confirm).
5. **`logTenantAudit()` accepts a transaction client** so audit entries inherit the transaction's GUC context.

### Query audit — who touches the RLS-protected tables (StudentProfile, CounsellorProfile, TenantMembership, InstitutionSetting, InstitutionModule, TenantAuditLog)

| Surface | RLS status |
|---|---|
| All 10 `/api/super-admin/*` routes + audit writes | ✅ Rewired (`withPlatformTransaction`) — RLS-ready |
| `POST /api/institutions/register` (membership + audit writes) | ✅ Rewired (`withTenantTransaction`) — RLS-ready |
| `/api/institutions/me` + `/switch` (own memberships) | ⏳ Needs `withUserTransaction` — user-scope policy exists & tested |
| `src/lib/tenant/context.ts`, `guard.ts`, `permissions.ts` (membership reads) | ⏳ Needs `withUserTransaction` |
| `src/lib/session.ts` `verifyCounsellorStudentAccess` (counsellor→student choke point) | ⏳ Needs `withUserTransaction` |
| Student self-access routes (`/api/profile*`, achievements, projects, recommendations…) | ⏳ Needs `withUserTransaction` (own-profile policy exists & tested) |
| Legacy `/api/admin/counsellors*` (platform-level records) | ✅ NULL-institution rows stay visible under the corrected policy; tenant-attached rows would be hidden (behaviour change to document at rollout) |

### Locally proven (27/27 assertions, `npm run test:phase3:rls`)

Boots an isolated embedded PostgreSQL 19, pushes the real Prisma schema, seeds a two-tenant + platform-row fixture, applies `phase3-postgres-rls.sql` as a **non-superuser role** (mirroring Supabase, where FORCE RLS applies to the Prisma role), then verifies:

- ENABLE + FORCE RLS on all 6 tables
- No GUC: platform rows visible, every tenant row hidden (no leak)
- Tenant GUC A: A rows + platform rows visible; B hidden; cross-tenant UPDATE blocked (WITH CHECK); forged audit entries and cross-tenant module writes blocked; own-tenant writes work
- User GUC: own membership/profile visible without any institution GUC (student self-access pattern); other tenants' rows hidden
- Platform GUC: full visibility + cross-tenant configuration works
- **Pooling safety:** GUCs set with `is_local=true` never leak to the next pooled query
- Legacy/platform-level rows remain readable and writable

### Remaining work to enable RLS on production (explicit approval required)

1. Rewire the ⏳ routes above onto `withUserTransaction` (bounded but touches many files).
2. Re-run all suites against a staging PostgreSQL with the script applied.
3. `pg_dump` backup, then apply `db/sql/phase3-postgres-rls.sql` on Supabase.
4. Post-apply: re-run `test:tenancy:e2e` + `test:phase3:security` against staging, then production.
5. Rollback: the DISABLE/DROP block is at the bottom of the SQL file.

---

## 6. Modified & new files

**New — backend (4):** `src/app/api/super-admin/{stats,users,audit-logs,modules}/route.ts`
**New — pages (6):** `src/app/super-admin/layout.tsx`, `page.tsx`, `institutions/page.tsx`, `institutions/[id]/page.tsx`, `users/page.tsx`, `modules/page.tsx`, `audit-logs/page.tsx`
**New — components (10):** `src/components/super-admin/{shell,api,widgets,status-badge,links,institution-form,institutions-view,institution-detail-view,users-view,modules-view,audit-logs-view,dashboard-view}.tsx(x)`
**New — SQL/test/docs (4):** `db/sql/phase3-postgres-rls.sql`, `scripts/test-phase3-security.ts`, `scripts/test-phase3-rls.ts`, `scripts/seed-phase3-demo.ts` (local demo data), `docs/PHASE3_IMPLEMENTATION.md`
**Modified (11):**
- `src/lib/tenant/client.ts` — `withPlatformTransaction` + `withUserTransaction`
- `src/lib/tenant/audit.ts` — optional transaction client parameter
- `src/app/api/super-admin/institutions/route.ts` — sort/search extension + platform transactions
- `src/app/api/super-admin/institutions/[id]/route.ts`, `.../status/route.ts`, `.../users/route.ts`, `.../modules/route.ts`, `.../settings/route.ts` — platform transactions + membership hardening
- `src/app/api/institutions/register/route.ts` — tenant transaction rewiring (RLS-ready)
- `src/lib/auth.ts`, `src/components/providers.tsx`, `src/lib/store.ts`, `src/components/site-header.tsx` — additive `isSuperAdmin` session flag + "Platform Admin" nav link
- `package.json` — `test:phase3:security`, `test:phase3:rls` scripts

**Database changes: NONE.** No schema changes, no migrations — Phase 3 is an application layer on top of the Phase 2 schema.

---

## 7. Known limitations

1. **RLS not enabled on production** — by design (see §5). Guard-layer isolation remains the enforced boundary; the corrected policy set is tested locally and ready for the approval-gated rollout.
2. **Module availability ≠ enforced module visibility** — stated in the UI and API; enforcement ships with the white-label engine (later phase).
3. Subscriptions statistic renders "—" — no billing model exists yet (explicitly honest, never a fake number).
4. One tenant role per user per institution (Phase 2 schema constraint).
5. Institution/user directory search uses SQL `contains` (case-insensitive on SQLite; case-sensitive on PostgreSQL) — consistent with the existing Phase 2 behaviour.
6. Institution picker lists are unpaginated (all institutions) — fine for the current tenant count, worth paginating at scale.

---

## 8. Deployment instructions (requires explicit approval)

1. **No production database change is needed** — zero schema delta.
2. Review the diff on `phase-3-super-admin`; merge to `main` when approved (Vercel auto-deploys and its existing build chain is unchanged).
3. Bootstrap at least one Super Admin on production: `npm run admin:promote -- owner@yourdomain.com` (audited) or set `SUPER_ADMIN_EMAILS` in Vercel env vars. Until then all `/super-admin` routes return 403/deny — the safe default.
4. Post-deploy verification: `BASE_URL=https://technology-platform-z.vercel.app npm run test:tenancy:e2e` and `npm run test:phase3:security` (both self-cleaning).
5. **RLS enablement is a separate, explicitly approved step** — follow §5 "Remaining work". Do not run the RLS SQL before the rewiring is complete.
