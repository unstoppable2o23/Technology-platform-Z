# Phase 9 — Repository & Architecture Audit

Audit performed at the start of Phase 9 on branch `phase-9-commercial-launch`
(= Phase 8 tip `036c692`, verified). Every claim below was checked against the
actual repository, not assumed from the prompt.

> NOTE (environment incident, disclosed honestly): mid-phase, the development
> sandbox recycled and restored `/home/z/my-project` to its session-start
> snapshot, erasing the local Phase 9 git objects and working trees. The branch
> was reconstructed from verified on-disk state and re-committed; the original
> per-work-package commit hashes could not be preserved. Milestones are now
> pushed to GitHub immediately after every work package. See
> docs/phase9-final-report.md for the full disclosure.

## 1. Verified starting point

| Item | Finding |
| --- | --- |
| Git branch | `phase-9-commercial-launch` created from `phase-8-enterprise-production` tip `036c692` (not from `main`) |
| Previous branches preserved | `main`, `phase-2-multi-tenant`, `phase-3-super-admin`, `phase-4-white-label`, `phase-5-commercialisation`, `phase-6-education-crm`, `phase-8-enterprise-production` — untouched |
| Dev database | `db/dev-p9.db` copied from Phase 8's `db/dev-p8.db`; pre-modification snapshot saved under `backups/` (local only — never committed, never shipped to GitHub) |
| Schema | 43 models pre-Phase-9: Phase 1 platform + Phase 2 tenancy + Phase 5 billing (8 models) + Phase 6 CRM/operations (14 models) + Phase 8 `PlatformJob` |
| Baseline suites (executed on this machine, SQLite dev DB) | Phase 8 jobs 17/17, Phase 8 security 6/6, Phase 2 tenancy 43/43, Phase 5 billing 77/77 — all green before any Phase 9 change |

## 2. Existing capability map (reused, NOT rebuilt)

- **Auth/session**: NextAuth JWT; tenant identity re-resolved from DB per request
  (`src/lib/session.ts`, `src/lib/auth.ts`). Production refuses to start without
  `NEXTAUTH_SECRET` (Phase 8 guard).
- **Tenant guard chain**: `requireInstitutionAccess` (ACTIVE institution → ACTIVE
  membership → role rank → permission) + `assertRecordTenant` anti-IDOR on `[id]`
  routes (`src/lib/tenant/guard.ts`). Cross-tenant attack matrix suites exist and
  pass.
- **RLS plumbing (disabled by design)**: `withTenantTransaction` /
  `withPlatformTransaction` / `withUserTransaction` set transaction-scoped GUCs
  (`src/lib/tenant/client.ts`); policy SQL for the Phase 2/3 table family in
  `db/sql/phase2-postgres-rls.sql` + `phase3-postgres-rls.sql` (27/27 on embedded
  Postgres). Not all query paths go through the wrappers yet — see §3.
- **Billing**: plans CRUD, subscription assign/plan-change/extend/renew/sweep,
  manual discounts, TRIALING/PAST_DUE/SUSPENDED/EXPIRED lifecycle,
  `SubscriptionHistory` audit, Razorpay + Stripe sandbox gateways with raw-body
  HMAC webhooks and `(provider,eventId)` idempotency, GST-configurable invoices
  (`src/lib/billing/*`).
- **CRM/operations**: leads pipeline, admissions with private-document storage
  (magic-byte validation, access audit), appointments, tasks, parents, workflows,
  analytics, communications centre with honest provider statuses
  (`src/lib/crm/*`).
- **Jobs**: `platform_jobs` table, enqueue/claim/retry/backoff/idempotency runner,
  handlers for `billing_sweep`, `communications_dispatch`,
  `audit_retention_prune`; scheduler endpoint `POST /api/jobs/tick` guarded by
  `JOBS_TICK_SECRET` (`src/lib/jobs/*`).
- **Observability**: structured JSON logger with secret redaction, request-id
  middleware, `/api/health` + `/api/health/ready`, `/super-admin/system-health`
  honest status page.
- **White-label**: branding service, domain verification, host resolution,
  module entitlement catalogue + `guardModuleApi` 403s (Phase 4/5).
- **UI**: Super Admin dashboard (`/super-admin/*`), Institution operations shell
  (`/institution/(operations)/*`), Institution settings (`/institution/settings/*`),
  parent portal.

## 3. Gaps Phase 9 closes (from this audit + Phase 8 outstanding list)

1. **TypeScript**: `tsc --noEmit` = 47 errors (10 in `src/`, 36 in scripts, 2 in
   examples); `next.config.ts` sets `ignoreBuildErrors: true`.
2. **CSP**: no Content-Security-Policy header (documented Phase 8 gap).
3. **Login/password-reset rate limiting**: signup throttle exists; the NextAuth
   `authorize` path has no attempt throttling; self-service password reset does
   not exist (admin-initiated only).
4. **RLS rewiring**: ~161 route files query tenant-owned tables through the
   shared `db` client; billing/CRM/jobs tables have no policy SQL yet; job
   runner handlers bypass GUCs; Super Admin bypass designed but not formally
   tested on the new table family. FORCE RLS must stay disabled until closed.
5. **Storage**: admission documents use a local private directory — Vercel
   serverless FS is ephemeral; no S3/Supabase Storage adapter, no signed-URL
   downloads, no env validation module.
6. **Plans**: only STARTER/PROFESSIONAL/ENTERPRISE seeded as `DRAFT` with zero
   pricing; no PARTNER/CUSTOM plans; trial lifecycle unverified end-to-end; no
   payment-failure dunning beyond `PAST_DUE` transition.
7. **Onboarding**: registration → Super Admin approval exists; no structured
   onboarding pipeline or progress tracking.
8. **Communications**: SMTP/Resend/Twilio/MSG91 statuses are honest but no
   delivery adapters; WhatsApp absent; no retries/idempotency on sweeps; no
   reminders; no self-service recovery email.
9. **Bulk import**: no institution-scoped CSV/XLSX import for
   students/counsellors/teachers/parents.
10. **Shared rate limiting**: in-process memory limiter only.
11. **QA harness**: HTTP e2e suites need a live server; no single runner.

## 4. Phase 9 implementation plan (work packages)

| WP | Scope |
| --- | --- |
| WP-1 | Fix all 47 tsc errors; flip `ignoreBuildErrors` to false; build green |
| WP-2 | Tested CSP + login/password-reset rate limiting + shared rate-limit store + session/hashing review |
| WP-3 | RLS completion: policy family for billing/CRM/jobs tables, tenant-GUC job handlers, query rewiring, Super Admin bypass + pool-isolation tests; FORCE stays off |
| WP-4 | Storage service (local + Supabase adapter, signed downloads) + runtime env validation + honest integration statuses |
| WP-5 | Commercial subscription completion: PARTNER/CUSTOM plans, pricing seeds, price overrides, trials, dunning, upgrade/downgrade |
| WP-6 | Automated institution onboarding (read-model checklist, launch, UI) |
| WP-7 | Communication providers: Resend/SMTP/Twilio/MSG91/WhatsApp adapters, retries + idempotency, reminder jobs, templates |
| WP-8 | Institution-scoped bulk import (CSV/XLSX, mapping, preview, validation, dedupe, batching, history, recovery) |
| WP-9 | Production QA: full regression harness + Phase 9 suites with real counts |
| WP-10 | Documentation (9 required docs) + honest final delivery report |

**Schema changes (additive only, reversible)**: `OnboardingProgress`,
`ImportJob`, `PasswordResetToken` (+ relations on `Institution`/`User`);
PostgreSQL migration `db/sql/phase9-postgres-up.sql` / `phase9-postgres-down.sql`.
No existing column is dropped or retyped; no existing module is rebuilt.
