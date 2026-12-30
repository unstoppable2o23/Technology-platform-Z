// content-phase3.js — Phase 3 implementation report content (7 sections)
// DSL understood by scripts/report/lib.js render()
"use strict"

const S1 = [
  { h1: "1. Executive Summary & Acceptance Criteria" },
  { p: [{ t: "Phase 3 delivers the EduCompass Super Admin dashboard: a premium, enterprise-grade web application mounted at /super-admin that gives the platform operator central management of every institution, user, module and administrative action on the platform. Phase 3 continues directly from the actual Phase 2 implementation (branch phase-2-multi-tenant) — every Phase 2 API, model and guard was reused, nothing was rebuilt, and no duplicate API or authentication system was introduced." }] },
  { p: [{ t: "The dashboard is backed by four new read-only APIs (platform statistics, user directory, audit-log viewer, module catalogue overview), a backward-compatible extension of the institution listing API (sorting + broader search), and two security hardenings to the existing membership endpoint. On the database side Phase 3 makes " }, { t: "zero schema changes", b: true }, { t: " — it is an application and security layer on top of the Phase 2 schema." }] },
  { p: [{ t: "The PostgreSQL Row-Level Security work was approached exactly as instructed: every tenant-scoped query was audited, the supplied Phase 2 RLS script was reviewed rather than blindly executed, two production-breaking defects in it were found and fixed, and the corrected policy set was validated by 27 policy assertions against a real PostgreSQL 19 cluster. RLS remains deliberately NOT enabled on production until the remaining user-facing query rewiring is completed — the guard layer plus database constraints plus the automated test suites remain the enforced isolation boundary, and the remaining work is documented in Section 5." }] },
  { table: { caption: "Verification summary — all suites green", headers: ["Suite", "Command", "Result"], widths: [40, 42, 18], rows: [
    ["Phase 3 Super Admin security (new)", "npm run test:phase3:security", "66 / 66 passed"],
    ["Phase 3 RLS policies (new, real PostgreSQL 19)", "npm run test:phase3:rls", "27 / 27 passed"],
    ["Phase 2 tenancy (regression)", "npm run test:tenancy", "43 / 43 passed"],
    ["Phase 2 cross-tenant E2E (regression)", "npm run test:tenancy:e2e", "42 / 42 passed"],
    ["Unified profile (regression)", "npm run test:profile", "41 / 41 passed"],
    ["All-tools E2E — every page and tool", "BASE_URL=… npx tsx scripts/test-all-tools-e2e.ts", "23 / 23 passed"],
  ] } },
  { p: [{ t: "The production build (next build) passes with all 6 dashboard pages and 10 super-admin API routes compiled; eslint reports no issues on any new or modified file; and every screen was visually verified on desktop and mobile viewports with headless-browser screenshots, including an end-to-end institution approval executed through the real UI with the audit entry confirmed in the Activity tab." }] },
  { h2: "1.1 Acceptance criteria — status" },
  { table: { caption: "Phase 3 acceptance criteria and how each was verified", headers: ["Criterion", "Status", "Verification"], widths: [40, 12, 48], rows: [
    ["Super Admin can access the central dashboard", "Met", "Layout guard + 66-assertion suite A; visual check logged in as super admin"],
    ["Institution statistics come from real database records", "Met", "stats API computes live groupBy/count aggregates; subscriptions returned as null (never a fake number)"],
    ["Institutions can be created and managed", "Met", "Create/edit dialogs wired to POST/PATCH; suite A + browser flow"],
    ["Pending institutions can be approved", "Met", "Approve action with audit note; executed through the UI during visual verification"],
    ["Institutions can be suspended and reactivated", "Met", "Lifecycle actions; suite G (members lose access while suspended, restored on reactivation)"],
    ["Institution detail pages display actual information", "Met", "Overview/Users/Modules/Settings/Activity tabs render real records"],
    ["Institution users can be managed", "Met", "Associate, role change, suspend/revoke via existing endpoint; suite H"],
    ["Institution modules can be configured", "Met", "19 toggles per institution; toggle + save executed through the UI (19 → 18)"],
    ["Audit logs are visible", "Met", "Filtered, sanitised viewer; entries verified after every UI action"],
    ["Existing Phase 2 APIs remain secure", "Met", "42/42 Phase 2 E2E regression + all new 401/403 assertions"],
    ["Cross-tenant security tests pass", "Met", "Sections C–H of the Phase 3 suite (28 cross-tenant / escalation assertions)"],
    ["Existing EduCompass workflows continue functioning", "Met", "43/43 tenancy, 41/41 profile, 23/23 all-tools E2E"],
    ["RLS safely implemented and tested, or documented as pending", "Met", "Corrected policy set tested 27/27 on real PostgreSQL; production enablement documented as pending (Section 5)"],
    ["No production data modified without approval", "Met", "All work on phase-3-super-admin branch; main and production DB untouched"],
  ] } },
  { fact: "Branch discipline: work is committed only on phase-3-super-admin (created from phase-2-multi-tenant). phase-2-multi-tenant is preserved, main was not merged or modified, nothing was pushed, and no deployment was triggered." },
]

const S2 = [
  { h1: "2. Dashboard Screens & Implemented Functionality" },
  { p: "The dashboard uses the existing EduCompass design system (shadcn/ui components on the emerald Pantone-348 palette) and the existing TanStack Query data layer, so it visually belongs to the platform without redesigning a single existing student or counsellor page." },
  { h2: "2.1 Application shell — /super-admin" },
  { p: "A professional responsive layout: a collapsible sidebar (desktop) that becomes a slide-in sheet (mobile), grouped navigation (Overview, Management, Compliance), a sticky top bar with a live-site link, an account block with sign-out, and a server-side access guard that runs on every request. Unauthenticated visitors are redirected to the main app; authenticated non-super-admins receive an explicit access-denigned screen. The guard is defence-in-depth — every API re-checks authorisation independently." },
  { h2: "2.2 Central dashboard" },
  { bullets: [
    "Ten analytics cards, all live database aggregates: total / active / pending / suspended institutions, active subscriptions (rendered as a dash with an honest note — no billing model exists yet), registered users, students, counsellors, active institution administrators, and enabled module toggles.",
    "Newest institutions table with type, student count, registration date and status badge, linking into each detail page.",
    "Recent activity feed built from TenantAuditLog entries (action, institution, actor, timestamp).",
  ] },
  { h2: "2.3 Institution management — /super-admin/institutions" },
  { bullets: [
    "Full listing with search across name, code, email and contact person; status and type filters; column sorting (registered date, name, status, type) with ascending/descending order; and pagination with page-size control.",
    "Creation dialog (all institution fields, type allowlist, optional born-Active for offline onboarding) and edit dialog, both wired to the real APIs.",
    "Lifecycle actions with confirmation dialogs and optional audit note: approve (PENDING→ACTIVE), reject, suspend, deactivate, reactivate — each offering only transitions valid for the current status.",
    "Row-level data: institution name, unique code, type, contact person, email, student / counsellor / user counts, registration date and current status — exactly the fields required by the brief.",
  ] },
  { h2: "2.4 Institution detail — /super-admin/institutions/[id]" },
  { bullets: [
    "A. Overview — institution information grid, registration details, current status with note, and live statistics (members, students, counsellors, audit entries).",
    "B. Users — all institution roles (administrators, principals, counsellors, teachers, students, parents) with associate-user, change-role, suspend, revoke and re-grant actions; granting the COUNSELLOR role provisions the full counsellor setup, as in Phase 2.",
    "C. Modules — the 19-module availability catalogue with per-institution toggles, saved through the existing InstitutionModule APIs, with unconfigured modules clearly marked as following platform defaults.",
    "D. Settings — the per-institution key-value configuration editor with validation matching the API rules.",
    "E. Activity — the institution's TenantAuditLog trail with actor, action, entity and expandable old/new values.",
    "F. Management — the edit form plus lifecycle actions with the same validated transitions and audit notes as the list page.",
  ] },
  { h2: "2.5 User management — /super-admin/users" },
  { p: "A platform-wide directory with search (name, email, phone), filters by institution, platform role and institution role, membership chips per user, and a user detail dialog listing every membership with its role and status. From there the Super Admin can associate the account with another institution, change an institution role, or suspend / revoke / re-grant a membership — all through the existing membership endpoint. Responses are safe projections: passwords, credential material and authentication secrets are never selected or returned, and legacy administrator permissions are not modified." },
  { h2: "2.6 Module management — /super-admin/modules" },
  { p: "The 19 EduCompass modules (Student Dashboard, Counsellor Dashboard, Study Abroad, Country Explorer, University Explorer, Course Explorer, Career Match, Career Predictor, AI Course Finder, Psychometric Assessments, Scholarships, Career Library, Mock Tests, Learning Roadmap, Interview Preparation, Student Portfolio, Achievements, Opportunities, Unified Profile) are shown as a catalogue with platform-wide adoption statistics, followed by an institution picker that loads per-institution availability and saves changes through the existing APIs. Both the page and the API carry the explicit scope notice required by the brief: module availability configuration is not yet equivalent to enforcing module visibility in every existing student workflow — that enforcement ships with the white-label phase." },
  { h2: "2.7 Audit logs — /super-admin/audit-logs" },
  { p: "Administrative activity across the platform: institution created / registered / approved / suspended / reactivated, users associated with institutions, institution settings updated and institution modules changed. Each entry shows date and time, the administrator (or System), the action, the institution, the affected record and expandable action details. Filtering is available by action and institution with actor/institution search and pagination." },
  { h2: "2.8 UX patterns applied" },
  { bullets: [
    "Responsive sidebar and top navigation; mobile verified at 390 px with no horizontal overflow.",
    "Analytics cards, data tables with sticky headers, debounced search, filters, sorting, pagination and page-size controls.",
    "Status indicators with a consistent colour language (pending amber, active emerald, suspended red, inactive neutral).",
    "Confirmation dialogs for every state-changing action, including an optional note stored in the audit trail.",
    "Loading skeletons, error states with retry, toast notifications and purpose-written empty states throughout.",
  ] },
  { note: "Visual QA: every screen was screenshotted (desktop 1440 px and mobile 390 px) and reviewed with a vision model. Two real layout defects it caught — stat-card label truncation and a horizontal page overflow caused by table min-content pushing a flex child wider than the viewport — were fixed and re-verified before delivery." },
]

const S3 = [
  { h1: "3. APIs — New, Extended, Reused" },
  { p: "Phase 3 adds no duplicate of any Phase 2 capability. Four new read APIs power the dashboard; one Phase 2 listing API was extended backward-compatibly; and every management action in the UI calls an existing Phase 2 endpoint." },
  { h2: "3.1 New endpoints" },
  { table: { caption: "New Phase 3 APIs (all gated by requireSuperAdmin and executed inside withPlatformTransaction)", headers: ["Endpoint", "Purpose"], widths: [44, 56], rows: [
    ["GET /api/super-admin/stats", "Live platform aggregates: institutions by status, user counts by platform role, active institution admins and memberships, module toggle statistics, plus the five newest institutions and six latest audit entries. Subscriptions is explicitly null — the UI renders 'not yet available' rather than a fake number."],
    ["GET /api/super-admin/users", "Platform user directory with search and institution / platform-role / institution-role filters, pagination, and each user's memberships. Safe projection only — password hashes and authentication secrets are never selected."],
    ["GET /api/super-admin/audit-logs", "TenantAuditLog viewer with institution, action and actor filters plus pagination. Responses are sanitised: ip and userAgent are never returned; malformed action filters are rejected safely."],
    ["GET /api/super-admin/modules", "The 19-module catalogue with platform-wide adoption counts (enabled / disabled / platform-default per module), the institution list for pickers, and the non-enforcement scope note."],
  ] } },
  { h2: "3.2 Extended endpoint (backward compatible)" },
  { bullets: [
    "GET /api/super-admin/institutions — added sort (allowlisted to name / createdAt / status / type; anything else safely falls back) and order parameters; the q search now matches name, code, email and contact person instead of name only. Default behaviour is unchanged for existing callers.",
  ] },
  { h2: "3.3 Hardened endpoint (defects found by the Phase 3 test suite)" },
  { bullets: [
    "POST /api/super-admin/institutions/[id]/users — duplicate-guard fix: a pure status change of an existing member with an unchanged role (suspend / revoke / reactivate — exactly the dashboard's flow) was wrongly rejected with 409 'already has this membership'. The guard now rejects only true no-ops (same role AND same status).",
    "Same endpoint — membership lifecycle validation: status transitions are now validated against the documented TENANT_MEMBERSHIP_STATUS_TRANSITIONS matrix, so illegal jumps such as PENDING → SUSPENDED are rejected with 400 instead of being silently applied.",
  ] },
  { h2: "3.4 Existing APIs reused unchanged by the dashboard UI" },
  { table: { caption: "Phase 2 endpoints called directly by the dashboard (no duplication)", headers: ["Endpoint", "Used for"], widths: [46, 54], rows: [
    ["GET /api/super-admin/institutions", "Institution list, counts and pagination"],
    ["POST /api/super-admin/institutions", "Institution creation"],
    ["GET /api/super-admin/institutions/[id]", "Detail overview, statistics"],
    ["PATCH /api/super-admin/institutions/[id]", "Edit information (list + Management tab)"],
    ["POST /api/super-admin/institutions/[id]/status", "Approve / suspend / reactivate / deactivate"],
    ["GET / POST /api/super-admin/institutions/[id]/users", "Institution users, association, role changes, membership status"],
    ["GET / PUT /api/super-admin/institutions/[id]/modules", "Module availability view + save"],
    ["GET / PUT /api/super-admin/institutions/[id]/settings", "Institution settings view + save"],
  ] } },
  { h2: "3.5 Authentication changes — additive only" },
  { p: "The NextAuth session now carries isSuperAdmin so the site header can show a 'Platform Admin' link. This flag is for navigation only: server-side authorisation always re-resolves Super Admin status fresh from the database (isPlatformSuperAdmin), never from the token, and existing tokens backfill the flag once from the database without requiring a re-login. Login, signup, password reset and the legacy STUDENT / COUNSELLOR / ADMIN roles are untouched — confirmed by the regression suites." },
]

const S4 = [
  { h1: "4. Security & Permission Testing" },
  { p: "A new 66-assertion suite (scripts/test-phase3-security.ts, npm run test:phase3:security) exercises the required matrix against a live server with real NextAuth sessions. All 66 pass; the four Phase 2 regression suites pass unchanged afterwards." },
  { table: { caption: "Phase 3 security matrix — all green", headers: ["Area", "What is verified", "Result"], widths: [24, 58, 18], rows: [
    ["Super Admin access", "All new APIs return real data; statistics contain live database numbers; subscriptions honestly null; safe user projection; sanitised audit responses; 19-module catalogue with scope note; sorting and search behave; invalid sort column falls back safely", "14 passed"],
    ["Unauthenticated access", "401 on all 10 super-admin API paths; POST status change 401; /super-admin pages redirect to the main app", "12 passed"],
    ["Institution Admin restrictions", "403 on stats, user directory, audit logs, module overview, cross-tenant detail / user management / module management and status changes of other institutions; self-granting membership in another institution 403; PATCH cannot touch super-admin flags; no API path promotes anyone to platform Super Admin; /super-admin pages show access-denied", "12 passed"],
    ["Student restrictions", "403 on the super-admin surface including a self-escalation attempt to INSTITUTION_ADMIN; no promotion side-effects", "4 passed"],
    ["Counsellor restrictions", "403 on directory, cross-tenant detail and audit logs; arbitrary student record reads blocked at the tenant choke point", "4 passed"],
    ["Audit log access & integrity", "Only super admins read logs; lifecycle and membership actions are audited; action filters exact; malformed action (injection attempt) rejected safely", "4 passed"],
    ["Suspended institution", "Members lose their live tenant context and cannot switch in; the Super Admin still manages the suspended institution; reactivation restores access immediately", "5 passed"],
    ["Membership lifecycle", "Same-role suspend now succeeds (fixed defect); no-op repeat 409; reactivation works; illegal PENDING → SUSPENDED 400; unknown account 404; SUPER_ADMIN is not a grantable institution role", "6 passed"],
    ["Legacy admin", "Legacy ADMIN role gains nothing (403s + access-denied pages + no auto-promotion) while its existing /api/admin panel keeps working", "5 passed"],
  ] } },
  { rec: "A normal institution administrator can never gain Super Admin access by manipulating URLs or API requests: page guards resolve status server-side from the database on every request, and every API independently enforces requireSuperAdmin before reading anything." },
  { h2: "4.1 Additional hardening in this phase" },
  { bullets: [
    "Server-side page guard for the entire /super-admin section (src/app/super-admin/layout.tsx) — fresh database check per request, never the JWT.",
    "Audit responses sanitised by construction: ip and userAgent are excluded from the query projection itself.",
    "Membership lifecycle matrix enforced server-side (Section 3.3).",
    "The session's isSuperAdmin flag is display-only; all authorisation re-resolves from the database.",
    "The complete super-admin API surface now runs inside withPlatformTransaction — the audited cross-tenant path that the RLS policies recognise (Section 5).",
  ] },
]

const S5 = [
  { h1: "5. RLS Implementation Status" },
  { rec: "Status: PROVIDED, CORRECTED, AND LOCALLY TESTED — deliberately NOT enabled on production. Full rollout requires rewiring the remaining user-facing queries onto the transaction helpers first; enabling FORCE RLS today would break existing workflows, exactly the production-breaking change this phase was instructed not to make." },
  { h2: "5.1 What the audit of the supplied Phase 2 script found" },
  { p: "Before enabling anything, every tenant-scoped database query in the codebase was audited against the six RLS-protected tables (StudentProfile, CounsellorProfile, TenantMembership, InstitutionSetting, InstitutionModule, TenantAuditLog). The supplied db/sql/phase2-postgres-rls.sql was then reviewed line by line. Two production-breaking defects were identified:" },
  { bullets: [
    "Platform-level rows would vanish. The policy compared current_setting('app.current_institution_id') = \"institutionId\", which evaluates to NULL (invisible) for every legacy row whose institutionId is NULL — i.e. all pre-tenant students, counsellors and platform records. Enabling it would have hidden the entire legacy dataset.",
    "User-owned rows were inexpressible. Students must read their own profile, users must list their own memberships (/api/institutions/me, switch, guards, permission resolution), and counsellors must reach their own profile — regardless of tenant. The Phase 2 policy set could not express any of this and would have broken student self-access.",
  ] },
  { h2: "5.2 What Phase 3 delivered" },
  { bullets: [
    "db/sql/phase3-postgres-rls.sql — the corrected, complete policy set: platform-level (NULL-institution) rows remain visible and writable, matching the guard layer's isSameTenant semantics; user-scoped policies via a new app.current_user_id GUC cover own-profile and own-membership access; audit writes work inside institution-scoped transactions; FORCE ROW LEVEL SECURITY is retained with a full rollback block.",
    "withPlatformTransaction() — the transaction wrapper that sets app.platform_role='super_admin' (the only legitimate cross-tenant path). Every /api/super-admin/* route, including audit writes, now runs inside it.",
    "withUserTransaction() — the wrapper for the future user-facing rewiring (sets user + tenant GUCs). Provided and policy-tested.",
    "Institution registration rewired: the membership and audit writes now run inside withTenantTransaction(newInstitutionId) — the exact pattern the policies expect. Behaviour and data are identical to Phase 2 (regression suites confirm).",
    "logTenantAudit() accepts a transaction client so audit entries inherit the transaction's GUC context.",
  ] },
  { h2: "5.3 Local proof on real PostgreSQL (27/27 assertions)" },
  { p: "scripts/test-phase3-rls.ts boots an isolated embedded PostgreSQL 19 cluster, pushes the real Prisma schema, seeds a two-tenant plus platform-row fixture, applies the corrected policy file, and runs all assertions as a non-superuser application role (mirroring Supabase, where FORCE RLS applies to the Prisma connection role — the first run against the cluster superuser proved that superusers bypass RLS, itself a useful finding). Verified behaviours:" },
  { table: { caption: "RLS policy test coverage (npm run test:phase3:rls)", headers: ["Group", "Verified"], widths: [34, 66], rows: [
    ["A. Enforcement", "ENABLE + FORCE ROW LEVEL SECURITY on all six tenant-owned tables"],
    ["B. No GUC set", "Platform-level rows visible; every membership, setting, module row and audit entry hidden — no cross-tenant leak"],
    ["C. Tenant GUC (institution A)", "A sees its own students/counsellors/memberships/settings/audit plus platform rows, never tenant B; cross-tenant UPDATE blocked by WITH CHECK; forged audit entries for B blocked; own-tenant audit write works (registration pattern); cross-tenant module creation blocked"],
    ["D. User GUC", "Student reads own profile with no institution GUC; user lists own membership (me/switch pattern); counsellor reaches own profile; user scope exposes only own + platform rows"],
    ["E. Platform GUC", "Super admin sees all rows across tenants and can configure any tenant's settings — the explicit audited path"],
    ["F. Pooling safety", "set_config(..., true) GUCs never leak to the next pooled query; plain queries after a tenant transaction still see platform rows only"],
    ["G. Legacy compatibility", "Platform-level (unmigrated) counsellor visible to legacy queries; legacy writes to platform-level student rows still work"],
  ] } },
  { h2: "5.4 Query audit — current rewiring status" },
  { table: { caption: "Every surface that touches the RLS-protected tables", headers: ["Surface", "RLS status"], widths: [64, 36], rows: [
    ["All 10 /api/super-admin/* routes including audit writes", "Rewired — withPlatformTransaction"],
    ["POST /api/institutions/register (membership + audit writes)", "Rewired — withTenantTransaction"],
    ["/api/institutions/me and /switch (own memberships)", "Pending — needs withUserTransaction"],
    ["src/lib/tenant context / guard / permission reads", "Pending — needs withUserTransaction"],
    ["verifyCounsellorStudentAccess choke point (src/lib/session.ts)", "Pending — needs withUserTransaction"],
    ["Student self-access routes (profile, achievements, projects, recommendations, …)", "Pending — own-profile policy exists and is tested"],
    ["Legacy /api/admin/counsellors* (platform-level records)", "NULL-institution rows stay visible under the corrected policy; tenant-attached rows would be hidden — behaviour change to document at rollout"],
  ] } },
  { h2: "5.5 Remaining work before production enablement (approval-gated)" },
  { bullets: [
    "Rewire the pending user-facing routes above onto withUserTransaction (bounded, but touches many files).",
    "Re-run all six suites against a staging PostgreSQL with the script applied.",
    "Take a pg_dump backup, then apply db/sql/phase3-postgres-rls.sql on Supabase.",
    "Post-apply verification: test:tenancy:e2e and test:phase3:security against staging, then production.",
    "Rollback: the DISABLE / DROP block at the bottom of the SQL file.",
  ] },
]

const S6 = [
  { h1: "6. Modified Files, Database Changes & Known Limitations" },
  { h2: "6.1 New files" },
  { bullets: [
    "Backend (4): src/app/api/super-admin/{stats,users,audit-logs,modules}/route.ts",
    "Pages (7): src/app/super-admin/layout.tsx, page.tsx, institutions/page.tsx, institutions/[id]/page.tsx, users/page.tsx, modules/page.tsx, audit-logs/page.tsx",
    "Components (12): src/components/super-admin/ — shell, api, widgets, status-badge, links, institution-form, institutions-view, institution-detail-view, users-view, modules-view, audit-logs-view, dashboard-view",
    "SQL / tests / docs (5): db/sql/phase3-postgres-rls.sql, scripts/test-phase3-security.ts, scripts/test-phase3-rls.ts, scripts/seed-phase3-demo.ts (local demo data only), docs/PHASE3_IMPLEMENTATION.md",
  ] },
  { h2: "6.2 Modified files" },
  { bullets: [
    "src/lib/tenant/client.ts — withPlatformTransaction + withUserTransaction helpers",
    "src/lib/tenant/audit.ts — optional transaction client parameter",
    "src/app/api/super-admin/institutions/route.ts — sorting + broader search + platform transactions",
    "src/app/api/super-admin/institutions/[id]/{route,status,users,modules,settings}/route.ts — platform transactions, membership hardening",
    "src/app/api/institutions/register/route.ts — tenant transaction rewiring (RLS-ready)",
    "src/lib/auth.ts, src/components/providers.tsx, src/lib/store.ts, src/components/site-header.tsx — additive isSuperAdmin session flag + Platform Admin link",
    "package.json — test:phase3:security and test:phase3:rls scripts",
  ] },
  { h2: "6.3 Database changes" },
  { fact: "None. Phase 3 makes zero schema changes and zero migrations. The dashboard and security work are entirely an application layer over the Phase 2 schema, which is why no production database action is required for deployment." },
  { h2: "6.4 Known limitations" },
  { bullets: [
    "RLS is not enabled on production — by design (Section 5). The enforced isolation boundary remains the guard layer plus database constraints plus the automated test suites.",
    "Module availability is stored per institution but is not yet enforced as visibility gating in every existing student workflow; the UI and API both state this explicitly.",
    "The subscriptions statistic renders 'not yet available' — no billing model exists in the platform yet.",
    "One tenant role per user per institution (Phase 2 schema constraint); memberships across multiple institutions are supported.",
    "Directory search uses SQL contains (case-insensitive on SQLite, case-sensitive on PostgreSQL) — consistent with existing Phase 2 behaviour.",
    "Institution pickers list all institutions unpaginated — fine at the current tenant count, worth paginating at scale.",
  ] },
]

const S7 = [
  { h1: "7. Deployment Instructions" },
  { p: "Nothing has been deployed. All work lives on the phase-3-super-admin branch (43 files, +5,893 lines); production deployment waits for explicit approval." },
  { h2: "7.1 Steps once approved" },
  { bullets: [
    "Review the diff on phase-3-super-admin, then merge into main — Vercel auto-deploys from main and the existing build chain is unchanged. No production database change is needed: zero schema delta.",
    "Bootstrap at least one platform Super Admin: npm run admin:promote -- owner@yourdomain.com (audited) or set SUPER_ADMIN_EMAILS in the Vercel environment. Until then every /super-admin route returns 403 / access-denied — the safe default.",
    "Post-deploy verification: BASE_URL=https://technology-platform-z.vercel.app npm run test:tenancy:e2e, then npm run test:phase3:security (both self-cleaning).",
    "RLS enablement is a separate, separately-approved step — follow the runbook in Section 5.5; do not run the RLS SQL before the user-facing rewiring is complete.",
  ] },
  { h2: "7.2 Local reproduction" },
  { bullets: [
    "npm run dev, then npm run test:phase3:security and npm run test:phase3:rls; Phase 2 regressions: npm run test:tenancy && npm run test:tenancy:e2e && npm run test:profile.",
    "Demo data for dashboard screenshots: npx tsx scripts/seed-phase3-demo.ts (local only; self-cleaning).",
  ] },
  { h2: "7.3 Branch state at delivery" },
  { table: { caption: "Branches at handover", headers: ["Branch", "State"], widths: [34, 66], rows: [
    ["main", "Untouched — still at the Phase 1 audit commit; production continues serving from it"],
    ["phase-2-multi-tenant", "Preserved exactly as delivered"],
    ["phase-3-super-admin", "All Phase 3 work committed (43 files, +5,893 / −192); nothing pushed, nothing deployed"],
  ] } },
  { p: "Phase 3 is complete: the dashboard is implemented, secured, tested and visually verified; Phase 2 remains green; RLS is corrected, locally proven and awaiting the documented rewiring. No Phase 4 work was started. Production deployment — and any production database action — awaits explicit approval." },
]

module.exports = { S1, S2, S3, S4, S5, S6, S7 }
