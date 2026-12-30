# EduCompass — Phase 2: Multi-Tenant Architecture Implementation

**Branch:** `phase-2-multi-tenant` (production `main` untouched)
**Status:** Implemented, tested, documented. All Phase 2 acceptance criteria met.
**Scope guard:** Phase 2 ONLY. No Super Admin dashboard UI, no white-label engine, no billing, no extra CMS modules.

---

## 1. Summary

EduCompass is now a multi-tenant SaaS foundation: multiple independent institutions (School A, School B, College A, University A, Education Consultant A …) can exist on the same application and infrastructure, each with its own users, counsellors, configurations and records — and with hard server-side guarantees that one institution can never access another institution's data.

**Verified test results on the local (SQLite) environment:**

| Suite | Command | Result |
|---|---|---|
| Tenancy (DB + guard layer) | `npm run test:tenancy` | **43 passed, 0 failed** |
| Cross-tenant security E2E (live HTTP, real sessions) | `npm run test:tenancy:e2e` | **42 passed, 0 failed** |
| Unified profile (regression) | `npm run test:profile` | **41 passed, 0 failed** |
| All-tools E2E (regression: signup → profile → every tool → every page) | `BASE_URL=http://localhost:3000 npx tsx scripts/test-all-tools-e2e.ts` | **23 passed, 0 failed** |

---

## 2. Database schema changes

Prisma schema: `prisma/schema.prisma` (SQLite dev / PostgreSQL Supabase prod, provider switched by `scripts/switch-provider.js`).

### 2.1 New models (6)

| Model | Purpose | Key constraints |
|---|---|---|
| `Institution` | The tenant. Fields: `code` (unique, non-guessable, e.g. `SCH-7F3K2A`), `name`, `type` (SCHOOL / COLLEGE / UNIVERSITY / EDUCATION_CONSULTANT / CAREER_COUNSELLING_ORG), `email`, `contactPerson`, `phone`, `address`, `website`, `logoUrl` (placeholder), `status` (PENDING / ACTIVE / SUSPENDED / INACTIVE), `statusNote`, timestamps | `@@unique(code)`, `@@index([status])` |
| `TenantMembership` | The user ↔ institution ↔ role mapping ("institution users" / "tenant memberships"). Fields: `roleKey`, `status` (PENDING / ACTIVE / SUSPENDED / REVOKED), `permissions` (JSON override map), `isDefault`, `invitedBy` | `@@unique([userId, institutionId])` — one role per user per institution |
| `InstitutionRole` | Catalogue of the 8 institution roles with default permissions (seeded; runtime falls back to code constants so nothing depends on seeding) | `@@unique(roleKey)` |
| `InstitutionSetting` | Per-institution key-value configuration (modelled on the existing `SystemConfig` pattern) | `@@unique([institutionId, key])` |
| `InstitutionModule` | Per-institution availability toggle for each of the 19 existing EduCompass modules | `@@unique([institutionId, moduleKey])` |
| `TenantAuditLog` | Tenant-scoped audit trail of every administrative action (actor, action, entity, old/new value, ip, user-agent) | indexed on `(institutionId, createdAt)` and `action` |

### 2.2 Extended models (4)

| Model | Change | Backward compatibility |
|---|---|---|
| `User` | + `isSuperAdmin Boolean @default(false)`, + `activeInstitutionId String?` | Both nullable/defaulted; **nobody is auto-promoted**; existing queries unaffected |
| `StudentProfile` | + `institutionId String?` (relation named `tenant` — `institution` was already the free-text college name) | Nullable: existing records untouched until the backfill links them to the default tenant |
| `CounsellorProfile` | + `institutionId String?` | Same — nullable, indexed |
| `Permission` / `AuditLog` | **Unchanged** — the existing per-user feature system keeps working exactly as before | Preserved |

Full forward SQL: `db/sql/phase2-postgres-up.sql`. Reversal: `db/sql/phase2-postgres-down.sql`.

---

## 3. Tenant data isolation (highest-priority requirement)

Isolation is enforced at **three levels**; frontend filtering is never a security boundary.

### 3.1 Application layer (enforced now, tested)

* `src/lib/tenant/guard.ts` — the guard library every tenant-scoped route must call:
  * `requireSuperAdmin()` — platform Super Admin gate (`User.isSuperAdmin` flag or `SUPER_ADMIN_EMAILS` env allowlist — both explicit operator actions).
  * `requireInstitutionAccess(institutionId, { minRole / anyOfRoles / permissions })` — verifies authentication → institution exists (404) → institution ACTIVE (403) → caller has ACTIVE membership (403) → role/permission requirements (403). Returns the institution scope every downstream query must use.
  * `assertRecordTenant()` — anti-IDOR check for routes that receive record ids.
  * `isSameTenant()` — compatibility helper for legacy (null-institution) records.
* **Choke points hardened** (small, surgical changes — no module rebuilds):
  * `verifyCounsellorStudentAccess` (`src/lib/session.ts`) — now also enforces same-institution: a counsellor attached to School A can never read a School B student, even when the client fabricates the student id, and even if a legacy assignment row points across institutions. Every counsellor route (`students`, `students/[id]`, `students/[id]/notes`, `students/[id]/documents`, `notes/[id]`) flows through this single function.
  * `/api/counsellor/students` — the student list is additionally institution-filtered (defense in depth).
  * `/api/profile/link-counsellor` — cross-institution counsellor links are **blocked** (403 `CROSS_TENANT_ACCESS` + platform audit entry); platform-level students inherit the counsellor's ACTIVE institution.
  * `/api/auth/signup` — students signing up through a counsellor's referral URL inherit that counsellor's institution (record discriminator + STUDENT membership); direct signups stay platform-level.
* Student self-access routes (`/api/profile`, `/api/dashboard`, `/api/saved`, `/api/achievements`, …) are keyed on the session's own `userId` — tenant scope travels with the record; no cross-tenant surface exists.

### 3.2 Database layer

* **Structural (applied with the schema):** FKs from `StudentProfile.institutionId` / `CounsellorProfile.institutionId` / `TenantMembership.institutionId` to `Institution` (+ indexes), unique constraints (`Institution.code`, `TenantMembership(userId, institutionId)`, `InstitutionSetting(institutionId, key)`, `InstitutionModule(institutionId, moduleKey)`), membership statuses. Bogus institution references and duplicate memberships are rejected by the database itself (covered by tests).
* **PostgreSQL RLS (evaluated, provided, deliberately NOT yet enabled):** `db/sql/phase2-postgres-rls.sql` contains FORCE ROW LEVEL SECURITY policies on the six tenant-owned tables, driven by the `app.current_institution_id` GUC set transaction-scoped via `withTenantTransaction()` (`src/lib/tenant/client.ts`) using `set_config(..., true)` — the only pooling-safe pattern with Prisma. **Why not enabled in Phase 2:** RLS only pays off once every tenant-scoped query routes through the transaction wrapper; enabling FORCE RLS earlier would return zero rows for legacy queries and break the existing app (a violation of the "don't break existing workflows" rule). The guard layer is the enforced Phase 2 isolation; enabling the RLS script is the explicit, approved Phase 3 hardening step (it is reversible and documented in the file header).

### 3.3 Automated security test layer

`scripts/test-phase2-tenancy.ts` + `scripts/test-phase2-security-e2e.ts` (85 assertions total, all passing) simulate real attacks — see §7.

---

## 4. Roles and permissions

### 4.1 Platform role (not institution-scoped)

`SUPER_ADMIN` — lives on `User.isSuperAdmin` (+ optional `SUPER_ADMIN_EMAILS` env allowlist), granted ONLY via `npm run admin:promote -- <email>` (audited) or the env allowlist. **No migration or backfill grants it to anyone, including the pre-existing ADMIN users** — they keep exactly the legacy `/admin` panel powers they already had and gain nothing new.

### 4.2 Institution roles (8, on `TenantMembership.roleKey`)

`INSTITUTION_ADMIN`, `PRINCIPAL_DIRECTOR`, `ACADEMIC_COORDINATOR`, `COUNSELLOR`, `TEACHER`, `STUDENT`, `PARENT`, `EXTERNAL_CONSULTANT`

* Defaults live in `src/lib/tenant/constants.ts` (`TENANT_ROLE_DEFAULT_PERMISSIONS`); `InstitutionRole` table rows (seeded by `npm run seed:tenant-roles`) override code defaults; `TenantMembership.permissions` JSON overrides per member. Resolution: code defaults ← DB role defaults ← membership overrides.
* **PARENT is deny-by-default in Phase 2** (zero permissions until parent-student links exist in a later phase).
* `EXTERNAL_CONSULTANT` only has the grants key — no blanket student visibility.
* The existing per-user feature system (`Permission` table, student/counsellor feature keys, `src/lib/permissions.ts`) is untouched and continues to gate existing features.

---

## 5. New APIs and endpoints

### 5.1 Public / authenticated user APIs

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /api/institutions/register` | public | Institution registration (STEP 4). Creates a PENDING institution + PENDING `INSTITUTION_ADMIN` membership for the contact person. Logged-in users register under their account; anonymous users must supply a password; existing emails without a session are refused (no account takeover). One PENDING registration per contact email. |
| `GET /api/institutions/me` | session | The caller's memberships (any status) + resolved live tenant context. |
| `POST /api/institutions/switch` | session | Switch active institution (only into an ACTIVE membership of an ACTIVE institution). Effective immediately — tenant scope is resolved from the DB per request, never from the JWT. |

### 5.2 Super Admin foundation APIs (backend only — no dashboard UI in Phase 2)

All gated by `requireSuperAdmin()`.

| Method & path | Purpose |
|---|---|
| `GET /api/super-admin/institutions?status=&type=&q=&page=&pageSize=` | List institutions with member/student/counsellor counts |
| `POST /api/super-admin/institutions` | Create institution (PENDING or born-ACTIVE) with default module rows |
| `GET /api/super-admin/institutions/[id]` | Institution detail + counts |
| `PATCH /api/super-admin/institutions/[id]` | Edit institution information (status changes NOT allowed here) |
| `POST /api/super-admin/institutions/[id]/status` | Lifecycle transitions (approve / suspend / deactivate / reactivate). Validated against the transition matrix; approval also activates the pending admin memberships. |
| `GET /api/super-admin/institutions/[id]/users` | List institution users |
| `POST /api/super-admin/institutions/[id]/users` | Associate an existing user (by email) with the institution; granting `COUNSELLOR` also provisions the full counsellor setup (User.role promotion + CounsellorProfile attached to the institution) |
| `GET`/`PUT /api/super-admin/institutions/[id]/modules` | View / toggle the 19-module availability catalogue |
| `GET`/`PUT /api/super-admin/institutions/[id]/settings` | Per-institution settings KV (validated keys/values) |

Every mutating super-admin call writes a `TenantAuditLog` entry.

---

## 6. Authentication changes

**Nothing in the login flow changed** — NextAuth credentials provider, JWT strategy, signup, password storage and the legacy `STUDENT | ADMIN | COUNSELLOR` platform roles are exactly as before (verified by the regression suites: existing student signup → login → profile → all tools pass).

Additive only:

1. `User.activeInstitutionId` — the user's active tenant pointer. **Tenant context is resolved fresh from the DB on every request** (`src/lib/tenant/context.ts`); the JWT only identifies the user. This means suspending an institution or revoking a membership takes effect immediately, even for live tokens.
2. `User.isSuperAdmin` — platform Super Admin flag, never auto-granted.
3. New optional env var: `SUPER_ADMIN_EMAILS` (comma-separated allowlist — bootstrap path; also treated as an explicit operator action since the operator sets it).

---

## 7. Security test results (STEP 9)

`npm run test:tenancy` — **43/43 passed**:
* Institution status transition matrix (illegal jumps rejected)
* Institution code generation (prefix, uniqueness)
* Tenant permission resolution for all 8 roles (incl. PARENT deny-by-default, membership overrides, counsellor/teacher assigned-only visibility)
* `verifyCounsellorStudentAccess` cross-tenant choke point (same-tenant allowed; cross-tenant **not-assigned** blocked; **assigned-but-cross-tenant blocked** — the IDOR scenario)
* `assertRecordTenant` anti-IDOR guard
* DB unique constraint on `(userId, institutionId)` + FK integrity

`npm run test:tenancy:e2e` — **42/42 passed** (live HTTP, real NextAuth sessions, identifier manipulation):
* Registration → PENDING (inert) → approval activates memberships; duplicate/registration-hijack refused
* **c1** cross-tenant counsellor student read → 404, no data leaked in body; same-tenant control passes
* **c2** cross-tenant counsellor link → 403
* **c3** institution admin of A attacking institution B via super-admin APIs → 403
* **c4** student attacking super-admin APIs → 403
* **c5** unauthenticated super-admin access → 401
* **c6** switching into a non-member institution → 403
* **c7** suspended institution → no live context, switching blocked; reactivation restores access
* **Backward compatibility:** existing student signup/login/profile flow, referral signup, own-profile isolation, public pages and public content APIs all pass

Regression: `test:profile` 41/41 and all-tools E2E 23/23 pass — existing users, modules and public pages remain fully functional.

---

## 8. Existing module compatibility (STEP 7)

Nothing was rebuilt. All 19 existing modules keep their UIs and flows; they are represented in the `InstitutionModule` catalogue (`student_dashboard`, `counsellor_dashboard`, `study_abroad`, `country_explorer`, `university_explorer`, `course_explorer`, `career_match`, `career_predictor`, `ai_course_finder`, `psychometric_assessments`, `scholarships`, `career_library`, `mock_tests`, `learning_roadmap`, `interview_preparation`, `student_portfolio`, `achievements`, `opportunities`, `unified_profile`). Module toggles are **stored but not yet enforced in the student UI** — gating the UI on them is the white-label phase (documented in the route comments). Absence of a row = platform default (enabled), so existing behaviour is unchanged.

Modified files (complete list):

| File | Change |
|---|---|
| `prisma/schema.prisma` | 6 new models, 4 extended models (all additive) |
| `src/lib/session.ts` | same-institution check in `verifyCounsellorStudentAccess` |
| `src/app/api/auth/signup/route.ts` | institution inheritance via counsellor referral |
| `src/app/api/profile/link-counsellor/route.ts` | cross-tenant link block + institution inheritance |
| `src/app/api/counsellor/students/route.ts` | institution-scoped student list |
| `package.json` | test/seed/backup scripts |
| `src/lib/tenant/*` (new) | constants, context, guard, permissions, audit, client |
| `src/app/api/institutions/*` (new) | register / me / switch |
| `src/app/api/super-admin/*` (new) | institutions CRUD + status + users + modules + settings |
| `scripts/*` (new) | roles seed, promote-super-admin, backup, backfill, 2 test suites |
| `db/sql/*` (new) | postgres up/down/RLS scripts |

---

## 9. Migration instructions (STEP 8)

> **No production database has been touched.** Everything below was executed on the local SQLite environment only (backup taken → schema pushed → backfill applied → all tests green). Production deployment requires your explicit approval.

### 9.1 Local / staging (SQLite)

```bash
npx prisma db push                 # additive schema sync (new tables + nullable columns)
npm run seed:tenant-roles          # optional — code defaults work without it
npm run tenants:backfill -- --check # read-only pre-check: data distribution + assumption
npm run tenants:backfill -- --apply # default tenant + memberships + stamps (idempotent)
npm run test:tenancy && npm run test:tenancy:e2e
```

### 9.2 Production (Supabase PostgreSQL)

1. **Backup first:** `pg_dump "$DATABASE_URL" -f pre-phase2-<date>.sql` (or `npm run db:backup` from an environment with pg tools).
2. **Schema:** EITHER run `db/sql/phase2-postgres-up.sql` in the Supabase SQL editor (reviewable, reversible with `phase2-postgres-down.sql`), OR rely on the existing Vercel build step `prisma db push` (the deploy itself applies the same additive schema automatically — that is the repo's pre-existing deployment model; Phase 2 changes are additive-only, so the push is non-destructive).
3. **Backfill (explicit, never auto-run):** point `DATABASE_URL` at a non-production copy first, run `npm run tenants:backfill -- --check`, review the reported data distribution (distinct `CounsellorProfile.organisation` values), then `--apply` on production with approval. The script reports how many users/students/counsellors were linked, creates the `EDUCOMPASS-DEFAULT` tenant, and promotes nobody.
4. **Roles seed (optional):** `npm run seed:tenant-roles` — permission logic falls back to code constants if skipped.
5. **Super Admin bootstrap (explicit):** `npm run admin:promote -- owner@yourdomain.com` (or set `SUPER_ADMIN_EMAILS` in Vercel env vars).
6. **RLS (optional, Phase 3 hardening):** only after the Phase 3 transaction rewiring, apply `db/sql/phase2-postgres-rls.sql`. Read its header first.

**Rollback:** `npm run tenants:backfill -- --rollback` reverses the backfill (clears stamps, keeps the default institution row for audit integrity); `db/sql/phase2-postgres-down.sql` reverses the schema. Restore the pg_dump backup for full point-in-time recovery.

---

## 10. Deployment instructions

1. This branch (`phase-2-multi-tenant`) is **not** deployed; production (`main`) is untouched.
2. Review the diff, then merge to `main` when approved — Vercel auto-deploys from `main` and its build (`switch-provider → prisma db push → seeds → next build`) applies the additive schema automatically (step 9.2.2).
3. Set `SUPER_ADMIN_EMAILS` (or promote via script after deploy) — the new APIs return 403 for everyone until then, which is the safe default.
4. Run the backfill (9.2.3) with approval after the deploy.
5. Post-deploy verification: `BASE_URL=https://technology-platform-z.vercel.app npm run test:tenancy:e2e` (the suite is self-cleaning).

---

## 11. Completed / pending / known limitations

**Completed (Phase 2 acceptance criteria — all met):**
- [x] Multiple institutions can be created (registration + Super Admin APIs)
- [x] Each institution has a unique tenant ID (+ unique non-guessable code)
- [x] Users can be associated with institutions (registration, referral inheritance, Super Admin grants, backfill)
- [x] Institution roles supported (8 roles + platform Super Admin, permission resolution + overrides)
- [x] Tenant data isolation enforced (guards at every choke point + DB constraints)
- [x] Cross-tenant access tests pass (85 tenancy assertions, incl. identifier-manipulation attacks)
- [x] Existing EduCompass users remain functional (backfill + 64 regression assertions green)
- [x] Existing public pages keep working (23/23 all-tools E2E)
- [x] Existing student & counsellor functionality preserved (counsellor provisioning even extends it)
- [x] Database migrations documented and tested (additive SQL up/down + idempotent backfill + backup script)

**Pending (deliberately out of scope for Phase 2 — later phases):**
- Super Admin dashboard UI (backend APIs only this phase)
- White-label engine: branding, custom login pages, subdomains/custom domains, email templates
- Module toggles actually gating the student UI; billing/subscriptions; per-institution content curation
- Parent-student links (PARENT role is deny-by-default until links exist)
- Institution-scoped dashboards for the 6 non-admin roles
- Enabling PostgreSQL RLS (Phase 3 hardening — SQL provided)
- Bulk user import per institution; institution invitation emails (no email infrastructure exists yet)

**Known limitations:**
1. One tenant role per user per institution (multiple memberships across institutions ARE supported).
2. Tenant scope of child records (TestAttempt, SavedItem, …) is inherited via their owner's userId rather than a denormalised `institutionId` column — the tenant discriminator lives on `StudentProfile`/`CounsellorProfile` anchors; Phase 3 can denormalise if query patterns require it.
3. RLS is provided but not enabled (see §3.2) — Phase 2 isolation is guard-layer + DB constraints + tests.
4. No rate limiting on the public registration endpoint (duplicate-email guard only). Recommended follow-up with middleware-level throttling.
5. `SUPER_ADMIN_EMAILS` env allowlist is checked on every request; revocation = removing the email (documented operation).
