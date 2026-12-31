# Phase 9 (WP-6) — Automated Institution Onboarding Guide

The onboarding pipeline turns a fresh institution into a **launched** tenant in
nine verifiable steps. This document explains the architecture, the exact
truth source of every step, how each existing feature feeds the checklist, the
launch procedure, and a click-by-click operator runbook for onboarding a new
paying institution end-to-end.

**Design invariant:** the checklist is a *read model computed from database
reality on every read*. There are no event hooks into the registration,
approval, billing, branding, domain, module or import code paths — so the
checklist can never lie and can never go stale.

---

## 1. Architecture

```
                     ┌────────────────────────────────────────────────┐
   every read        │  computeInstitutionOnboarding(institutionId)   │
   ────────────────► │  walks the live tables: 9 truth queries        │
                     └───────────────┬────────────────────────────────┘
                                     │ returns fresh truth
              ┌──────────────────────┼───────────────────────────┐
              ▼                      ▼                           ▼
   GET /api/super-admin/…   GET /api/institution/       POST /api/institution/
   /institutions/[id]/      onboarding                  onboarding/launch
   onboarding               (session-resolved tenant)   (session-resolved
   (requireSuperAdmin)      (admin-role members)        tenant; never body)
                                     │
                                     ▼
                     ensureAndPersistSnapshot() — lazily upserts the
                     OnboardingProgress row: steps + completedCount ONLY
                     (a cheap-dashboard cache; isComplete / launchedAt are
                     written EXCLUSIVELY by launchInstitution; the cache
                     NEVER overrides computed truth)
```

Key properties:

- **No event hooks.** Approval, subscription assignment, branding saves,
  domain verification, module toggles and imports keep working untouched;
  the checklist simply *observes* their database effects.
- **The cache never lies.** The `OnboardingProgress` snapshot exists only for
  cheap dashboards. It is refreshed (steps + completedCount) on every read;
  `isComplete`/`launchedAt` are launch facts written only by the launch path.
- **Honest degradation.** Where history may have been pruned (audit
  retention), the step detail *says so* instead of inventing a timestamp.
- **Honest errors.** `401` unauthenticated / `403` guard failure / `404`
  INSTITUTION_NOT_FOUND / `409` LAUNCH_INCOMPLETE with the exact
  `missingKeys` — every response states what actually happened.

Service: `src/lib/onboarding/service.ts`
APIs: `src/app/api/super-admin/institutions/[id]/onboarding/route.ts`,
`src/app/api/institution/onboarding/route.ts`,
`src/app/api/institution/onboarding/launch/route.ts`
UI: `/institution/settings/get-started` (wizard) and the Onboarding card on
`/super-admin/institutions/[id]`.

---

## 2. The 9-step pipeline and their truth sources

| # | Step | Done when (truth query) | `at` (evidence timestamp) | Deep-link |
|---|------|--------------------------|---------------------------|-----------|
| 1 | `registration` | The `Institution` row exists (self-registration or Super Admin creation) | `Institution.createdAt` | `/institution/settings` |
| 2 | `approval` | `Institution.status === "ACTIVE"` | First `TenantAuditLog` with action `INSTITUTION_STATUS_CHANGED` whose `newValue` contains the **quoted** `"ACTIVE"` — `'"ACTIVE"'` — so `{"status":"INACTIVE"}` can never false-positive. If audits were pruned: falls back to `Institution.updatedAt`, flagged in the step detail | `/institution/settings` |
| 3 | `subscription` | An `InstitutionSubscription` row exists — **any** status incl. `TRIALING` | `InstitutionSubscription.startedAt` | `/institution/settings/billing` |
| 4 | `admin_invite` | An **ACTIVE** `TenantMembership` with `roleKey = "INSTITUTION_ADMIN"` exists | Earliest such membership's `createdAt` | `/institution/settings` |
| 5 | `branding` | `Institution.logoUrl` is set **OR** any of the exact `branding.*` `InstitutionSetting` keys the Phase 4 white-label service writes exists: `branding.theme`, `branding.text`, `branding.logo.main`, `branding.logo.dark`, `branding.logo.login`, `branding.favicon` (its reset deletes all six, so presence = configured) | Earliest matching setting `updatedAt` (logo-only: `Institution.updatedAt`) | `/institution/settings/branding` |
| 6 | `domain` | An `InstitutionDomain` row with `verifiedAt != null` — real Phase 4 semantics; `active` is shown as evidence but is NOT required (unverified domains do not route) | Earliest `verifiedAt` | `/institution/settings/domains` |
| 7 | `modules` | ≥ 1 `InstitutionModule` row with `enabled = true` | Earliest enabled row's `updatedAt` | `/institution/settings/modules` |
| 8 | `users_imported` | ≥ 1 **ACTIVE** `TenantMembership` with `roleKey != "INSTITUTION_ADMIN"` **OR** an `ImportJob` with status `COMPLETED` or `COMPLETED_WITH_ERRORS` | Earliest of the two evidences | `/institution/settings/imports` |
| 9 | `launch` | The **persisted** `OnboardingProgress.launchedAt != null` — written only by `launchInstitution`; the checklist never infers launch from anything else | `launchedAt` | `/institution/settings/get-started` |

Why the stricter readings?

- **`admin_invite`**: the pending admin created by self-registration is inert
  until approval (Phase 2 semantics); counting it would lie.
- **`users_imported`**: the `INSTITUTION_ADMIN` is the *operator*, not the
  imported population. Import jobs in `DRAFT` / `VALIDATED` / `RUNNING` /
  `FAILED` / `CANCELLED` are not completed data migrations and never count.
- **`domain`**: only a *verified* domain serves tenant traffic (`host.ts`
  honours `verifiedAt != null`); activation without verification is evidence,
  not capability.

---

## 3. How each feature feeds the checklist

| Platform feature (untouched) | Steps it advances |
|---|---|
| Public institution registration (`INSTITUTION_REGISTERED`) | `registration` |
| Super Admin approval (`POST /api/super-admin/institutions/[id]/status`, `PENDING → ACTIVE`, activates pending memberships, seeds default modules) | `approval`, `admin_invite` (the registering contact becomes an ACTIVE admin), `modules` (default-enabled seeds) |
| Super Admin plan assignment / trial (`SUBSCRIPTION_ASSIGNED`, `SUBSCRIPTION_TRIAL_STARTED`) | `subscription` |
| Institution admin invites / Super Admin user management | `admin_invite`, `users_imported` |
| White-label branding editor (`BRANDING_UPDATED`, `BRANDING_LOGO_SET`) | `branding` |
| Domain setup (subdomain auto-verify, custom DNS TXT verification) | `domain` |
| Modules manager toggles | `modules` |
| Data imports (`ImportJob` → `COMPLETED` / `COMPLETED_WITH_ERRORS`) or any member creation | `users_imported` |
| Launch button (this work package) | `launch` |

---

## 4. Launch procedure

`launchInstitution(institutionId, actor)` — invoked by
`POST /api/institution/onboarding/launch`:

1. **Fresh truth.** Recomputes all 9 steps from the database (also 404s an
   unknown institution).
2. **Idempotence first.** If `OnboardingProgress.launchedAt` is already set,
   returns the current status unchanged — no second audit, no timestamp move.
   (A post-launch data regression can therefore never "un-launch" or re-launch
   an institution.)
3. **Validation.** All 8 pre-steps must be done against fresh truth;
   otherwise the API answers `409 LAUNCH_INCOMPLETE` with the exact
   `missingKeys` in canonical order. Nothing is written on rejection.
4. **Exclusive persisted write.** A guarded
   `updateMany({ where: { id, launchedAt: null }, data: { launchedAt, isComplete: true, … } })`
   — under concurrency exactly one caller wins; losers adopt the winner's
   `launchedAt`. When no row exists yet, a create-path runs with the same
   unique-race fallback. Only the winner audits.
5. **Audit.** One `ONBOARDING_LAUNCHED` `TenantAuditLog` entry
   (`entityType: "OnboardingProgress"`, `newValue: { launchedAt, completedCount: 9 }`).
   Audit failures are logged and never block (codebase-wide policy).
6. **Response.** The freshly recomputed status (9/9, `isComplete: true`).

Permission: `manage_institution_settings` — the same settings-mutation
permission every other settings API requires; the institution id comes **only**
from the session-resolved tenant context, never from the request body, so a
caller can only ever launch their own institution.

### Snapshot-vs-truth semantics after launch

If data regresses after launch (say the subscription is deleted), the computed
checklist honestly shows that step as undone (`completedCount` drops,
`isComplete` becomes false) while the persisted `isComplete`/`launchedAt`
survive as launch facts. The cached snapshot refreshes to the new truth on the
next read. The cache never overrides the answer.

---

## 5. Operator runbook — onboarding a new paying institution, end to end

**Platform side (Super Admin):**

1. **Register / receive the institution** — either the institution
   self-registers (→ `PENDING`) or you create it under
   `/super-admin/institutions`. Step 1 `registration` turns green instantly.
2. **Approve it** — open the institution in `/super-admin/institutions/[id]`,
   use the status action `Approve` (`PENDING → ACTIVE`, optionally with a
   note). The Onboarding card at the top of that page now shows
   `approval` done — with the exact approval timestamp from the audit trail —
   and `admin_invite` done (the registering contact was activated), plus
   `modules` done (default module rows were seeded).
3. **Assign a plan** — assign the paid plan (or start a trial) under
   `/super-admin/subscriptions`. `subscription` turns green; any status
   counts, including `TRIALING`.
4. **Watch progress** — the Onboarding card on the institution detail page
   mirrors every step with evidence; it is read-only (launching is the
   institution's own action, so there is exactly one launch path).

**Institution side (institution admin, `/institution/settings/get-started`):**

5. **Branding** — open *Branding*, save a theme/text change or upload a logo
   (or simply have a logo URL on the record). `branding` turns green.
6. **Domain** — open *Domains*, add a subdomain (auto-verified) or a custom
   domain and publish the DNS TXT record `"<token>"` at
   `_educompass-verify.<domain>`, then press **Verify**. `domain` turns green
   only on `verifiedAt`; an active-but-unverified domain is shown as pending
   evidence.
7. **Modules** — open *Modules* and enable the modules you sell/need (at
   least one `enabled` toggle). `modules` is usually already green from the
   approval seeding; toggling is verified live.
8. **Bring in your people** — invite members (any role other than
   INSTITUTION_ADMIN — counsellors, teachers, students) or run a bulk import
   from *Data imports*; the checklist accepts the import only once it reaches
   `COMPLETED` / `COMPLETED_WITH_ERRORS`. `users_imported` turns green.
9. **Launch** — back on *Get started*, the progress bar shows 9/9 and the
   **Launch institution** button is enabled (it is disabled with a
   `x/8 done` hint until all eight prerequisites verify). Press it, confirm
   in the dialog, and the institution is launched: a `Launched <timestamp>`
   badge appears, the action is audited (`ONBOARDING_LAUNCHED`), and the
   Super Admin Onboarding card shows the launched state immediately (it reads
   the same database truth).

**If the button refuses:** the error panel states exactly which steps are
missing (`missingKeys`) — fix those steps and press it again. Nothing was
written by the failed attempt.

---

## 6. Honest notes & limitations (explicit interpretations)

- **Read-model, not an event log.** Between two reads nothing is recorded;
  the checklist is always recomputed. Dashboards that need list-page counts
  read the snapshot row, which is refreshed on every read and never consulted
  as truth.
- **Approval timestamp fallback.** If `TenantAuditLog` rows were pruned by the
  Phase 8 retention job, the approval step falls back to
  `Institution.updatedAt` and the detail string says the audit was not
  retained — an honest approximation, never a fabricated audit date.
- **`subscription` counts any status.** Per the spec, even `SUSPENDED` /
  `PAST_DUE` subscriptions keep the step green (a commercial relationship
  exists). Billing health is the billing dashboard's job, not onboarding's.
- **Admin-role gating of the institution GET.** `GET /api/institution/onboarding`
  requires an ACTIVE `INSTITUTION_ADMIN` (per spec, "admin-role members");
  launching requires `manage_institution_settings` (what every other settings
  API requires). `INSTITUTION_ADMIN`s hold that permission by default, so an
  admin who can see the wizard can also launch unless a membership override
  removes it — deliberate: launching is a settings-level mutation.
- **Deep links for platform-side steps.** `registration`, `approval` and
  `admin_invite` link to the settings overview because member management and
  lifecycle transitions are platform-side surfaces today; `users_imported`
  links to `/institution/settings/imports`, the same target the settings shell
  nav already uses (the page ships with the imports work package).
- **Route-level HTTP tests.** The DB-level tsx harness cannot execute
  next-auth session resolution (`getServerSession` throws outside a request
  scope — verified). The suite therefore tests the real guard *predicates*
  the routes call (`isPlatformSuperAdmin`, `hasTenantPermission`,
  `resolveTenantContextFor`, `assertRecordTenant`, the `tenantErrorResponse`
  mappings) plus route-module wiring; the routes reuse the exact guard
  patterns of the existing super-admin and settings APIs.
- **`409` for launch-incomplete.** The convention list
  (401/403/404) covers auth/not-found; a failed precondition is honestly a
  `409 CONFLICT` with the payload `missingKeys` — used consistently by the
  service and the API.
- **Test coverage.** `scripts/p9/test-phase9-onboarding.ts` — 114 assertions,
  0 failures, self-cleaning fixtures (`WP6-ONB`, `WP6-ONB-OTHER`,
  `@p9-wp6.example`, `WP6-ONB-PLAN`), idempotent pre-clean for crashed reruns.

```
DATABASE_URL=file:/home/z/my-project/.p9-worktree/.wp6-onboarding/db/dev-wp.db \
  npx tsx scripts/p9/test-phase9-onboarding.ts
```
