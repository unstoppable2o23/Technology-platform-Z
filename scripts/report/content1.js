// content1.js — Sections 1-4: Executive Summary, Method, Stack, Architecture & Security
"use strict"

const S1 = [
  { h1: "1. Executive Summary" },
  { p: [{ t: "This document reports the completed read-only technical audit of the EduCompass platform and presents a full implementation proposal for its transformation into an enterprise-grade, multi-tenant, white-label Education Technology SaaS platform, in the commercial mould of Univariety CMS. " }, { t: "No source files were modified, no database migrations were executed, and no deployments were changed during this audit.", b: true }, { t: " Every code-level claim in this report is backed by a verifiable file reference in the connected repository." }] },
  { p: [{ t: "The audit confirms that EduCompass is a substantially complete, single-tenant monolith with strong foundations. The application is built on Next.js 16 (App Router) with React 19 and TypeScript, styled with Tailwind CSS 4 and shadcn/ui, backed by Prisma 6 over a dual-provider database (SQLite in development, Supabase PostgreSQL in production) and authenticated through NextAuth v4 with credentials login and JWT sessions. The codebase contains 79 API route handlers, 36 Prisma data models, and 24 user-facing view modules totalling approximately 30,000 lines of view code. Verified content inventory: 721 universities, 1,381 courses, 210 careers, 155 scholarships, 43 entrance exams, 25 country guides, 180 interview questions across 12 categories, 194 catalogued skills, and 4 psychometric assessments." }] },
  { p: [{ t: "Assessment verdict: the platform can be evolved into a multi-tenant SaaS without a rewrite.", b: true }, { t: " Three existing design decisions make this feasible. First, the unified student profile service already centralises student data behind one API boundary, which is exactly where a tenant discriminator can be attached. Second, a per-user permission system (Permission JSON maps, an audit log, and share-consent flags) already exists and can be extended to institution-scoped permissions. Third, the single-page architecture with server-enforced route guards means tenant context can be propagated from one place — the session — to every guard." }] },
  { p: [{ t: "The audit also surfaced issues that must be corrected before multi-tenancy work begins, because they are amplified by it: the production build script runs " }, { t: "prisma db push --accept-data-loss", b: true }, { t: " and four seed scripts on every Vercel build; the NextAuth secret has a hardcoded fallback; payments are explicitly simulated; there is no email or notification infrastructure; and there is no automated test suite. Chapter 4 lists all verified security findings with severity ratings." }] },
  { p: [{ t: "The proposed transformation is organised into the 13 phases requested by the product owner, from foundation hardening through multi-tenant architecture, super-admin dashboard, white-label engine, role-based portals, CMS/CRM, AI guidance, alumni network, communication, billing, and final security testing. Estimated effort is " }, { t: "42-56 engineering weeks end-to-end", b: true }, { t: ", with Phases 1-2 gating everything downstream. Per the owner's instruction, this document is a specification and approval request only — implementation begins only after explicit written approval." }] },
]

const S2 = [
  { h1: "2. Audit Scope, Method and Fact-Verification Convention" },
  { h2: "2.1 Scope and Method" },
  { p: "The audit covered the entire connected repository at the time of inspection (2026-12-31), including: package.json and all build tooling; prisma/schema.prisma in full (832 lines, 36 models); every one of the 79 API route handlers under src/app/api; all 24 view components under src/components/views; the application shell, navigation, authentication, onboarding, and guest-access components; the core service libraries (student-profile-service.ts, profile-signals.ts, permissions.ts, session.ts, auth.ts, counsellor.ts, audit.ts, guest-access.ts, education-systems.ts); deployment configuration (vercel.json, next.config.ts); and the project's own engineering logs (AGENTS.md, worklog.md), which were used only as corroboration, never as primary evidence." },
  { p: "Database content counts were verified by direct query against the local development database using a read-only count script (scripts/report/verify-counts.js, retained in the repository). Structural findings (models, guards, relations) were verified by reading the schema and route source code." },
  { h2: "2.2 Fact-Verification Convention" },
  { p: [{ t: "Chapters 3-5 report " }, { t: "verified facts", b: true }, { t: " — statements confirmed by reading code, with file paths as evidence. Chapters 6-11 report " }, { t: "recommendations", b: true }, { t: " — proposed designs that do not yet exist in the codebase. Inline callouts labelled VERIFIED and RECOMMENDATION mark the distinction, and the basis of every material claim is stated. Where something could not be verified (for example, production Supabase row counts), the report says so explicitly rather than estimating." }] },
  { h2: "2.3 What This Audit Did Not Do" },
  { bullets: [
    "No source files were modified, created, or deleted (the only files added are this report's generation scripts under scripts/report/ and the report itself).",
    "No database migrations were executed and no data was written, except read-only count queries against the development database.",
    "No deployment configuration, environment variables, or production settings were changed.",
    "No load testing, penetration testing, or live-traffic analysis was performed; the security findings in Chapter 4 are static code findings.",
  ] },
]

const S3 = [
  { h1: "3. Verified Technology Stack (Task 1)" },
  { p: "The following stack was verified directly from package.json, configuration files, and source imports. No layer is assumed or inferred from documentation." },
  { table: { caption: "Table 1: Verified technology stack",
    headers: ["Layer", "Technology (verified)", "Key evidence"],
    widths: [22, 40, 38],
    rows: [
      ["Frontend framework", "Next.js 16.1.1, App Router, single-client-page architecture (output: standalone)", "package.json; next.config.ts; src/app/page.tsx"],
      ["UI layer", "React 19, shadcn/ui over 45+ Radix primitives, Tailwind CSS 4 (dual v3/v4 config), lucide icons", "src/components/ui/*; tailwind.config.ts; src/app/globals.css"],
      ["Client state / data", "Zustand 5 (app store), TanStack Query 5 (server cache), TanStack Table 8, react-hook-form 7 + Zod 4", "src/lib/store.ts; view components"],
      ["Backend", "Next.js API route handlers (79 route.ts files), Node.js/bun runtime; rule-based engines, no external AI", "src/app/api/**/*"],
      ["Database / ORM", "Prisma 6.11.1; 36 models; SQLite locally (db/custom.db), PostgreSQL (Supabase) on Vercel", "prisma/schema.prisma; scripts/switch-provider.js; src/lib/db.ts"],
      ["Authentication", "NextAuth v4.24.11, credentials provider, JWT sessions (30 days), PBKDF2-SHA512 password hashing (Node crypto)", "src/lib/auth.ts; src/lib/password.ts"],
      ["Authorization", "Role strings (STUDENT | ADMIN | COUNSELLOR) + per-user Permission JSON maps + per-student share-consent flags", "src/lib/permissions.ts; src/lib/session.ts; prisma/schema.prisma (Permission, ProfileShareConsent)"],
      ["API architecture", "REST-style route handlers with per-route guards (requireUser / requireAdmin / requireCounsellor); no middleware.ts exists", "src/lib/session.ts; all 79 routes audited"],
      ["Routing", "One client page with 22 URL rewrites (all resolve to /) + one dynamic server route /counsellor/[counsellorId]", "next.config.ts; vercel.json; src/lib/url-sync.ts"],
      ["Hosting / CI", "Vercel auto-deploy from main; build script = provider switch, prisma db push --accept-data-loss, 4 seed scripts, then next build", "package.json build script; vercel.json"],
      ["File / document storage", "Base64 payloads inside the AcademicDocument table (3 MB cap, PDF/PNG/JPG/WEBP allow-list); no S3, no filesystem", "prisma/schema.prisma; src/app/api/profile/documents/route.ts"],
      ["External integrations", "None. Zero server-side calls to external APIs; no email, payment gateway, or AI SDK in use (next-intl and z-ai-web-dev-sdk are installed but never imported)", "verified by repo-wide import scan; src/lib/db.ts comment confirms Supabase"],
      ["Analytics / monitoring", "None beyond a read-only /api/stats content-count endpoint and admin revenue aggregation over TestPurchase", "src/app/api/stats/route.ts; src/app/api/admin/payments/route.ts"],
    ] } },
  { h2: "3.1 Database Models (36, verified)" },
  { p: "The schema is organised into four domains. This inventory matters for tenancy design because each model must later be classified as global content or tenant-scoped data (Chapter 6)." },
  { table: { caption: "Table 2: Prisma models grouped by domain",
    headers: ["Domain", "Models (count)", "Tenancy relevance"],
    widths: [22, 50, 28],
    rows: [
      ["Identity and access (5)", "User, CounsellorProfile, Permission, AuditLog, ProfileShareConsent", "Must gain institution scope"],
      ["Student profile (12)", "StudentProfile, AcademicRecord, AcademicDocument, SkillCategory, Skill, StudentSkill, StudentInterest, StudentGoal, CareerAssessment, CareerRecommendation, CourseRecommendation, StudentActivity", "Core tenant data"],
      ["Content catalog (10)", "Country, Course, University, UniversityCourse, Exam, Scholarship, Career, PsychometricTest, InterviewQuestion, ExternalResource", "Candidates for global (shared) content"],
      ["Transactions and misc (9)", "TestPurchase, TestAttempt, SavedItem, Achievement, Certification, Project, InterviewPractice, CounsellingNote, SystemConfig", "Tenant data except SystemConfig (platform KV)"],
    ] } },
  { note: "Verified observation: the UniversityCourse junction table and the StudentInterest and StudentGoal models exist in the schema but are referenced by no API route — dormant structures, likely future-facing." },
  { h2: "3.2 Existing Dashboards (verified)" },
  { table: { caption: "Table 3: Verified dashboards",
    headers: ["Dashboard", "Location", "Role gate", "Contents"],
    widths: [20, 30, 16, 34],
    rows: [
      ["Student dashboard", "dashboard-view.tsx (1,872 lines)", "Any logged-in user", "Profile completion, next steps, 4 stat cards, 5 tabs: Smart Matches, Career Pathways, Saved Items, My Assessments, Profile"],
      ["Counsellor dashboard", "counsellor-dashboard-view.tsx (2,394 lines)", "COUNSELLOR or ADMIN", "Stats, referral URL, follow-up agenda, student roster with filters, 6-tab student detail incl. document verification and notes"],
      ["Admin panel", "admin-view.tsx (1,682 lines)", "ADMIN only", "Revenue overview, 7-resource CRUD manager, recommendation-weight tuning"],
      ["User management", "user-management-view.tsx (1,370 lines)", "ADMIN only", "Counsellor lifecycle, student list, per-user permissions, bulk permissions, audit log"],
    ] } },
  { h2: "3.3 Existing Roles and Permission System (verified)" },
  { p: "The platform has exactly three roles stored as free strings on User.role: STUDENT, ADMIN, COUNSELLOR (prisma/schema.prisma line 17; signup hardcodes STUDENT). Fine-grained control exists as a per-user JSON map of feature keys in the Permission table — 7 student features and 6 counsellor features catalogued in src/lib/permissions.ts — managed by the Super Admin with every change written to AuditLog. Counsellor visibility of student data is further gated per-student by ProfileShareConsent (four toggles, all default-on). This layered design is the strongest existing foundation for the proposed institution-scoped RBAC." },
  { h2: "3.4 Guest Funnel (verified)" },
  { p: "Unauthenticated visitors get a 100-second exploration window (GUEST_EXPLORE_SECONDS, persisted in sessionStorage with hidden-tab time excluded), after which every navigation attempt opens the signup dialog. Three tools additionally cap guest results at 3 items (GUEST_PREVIEW_LIMIT): AI Course Finder, Career Predictor, Interview Preparation. Interview Preparation persists guest practice records in localStorage with the same shape as the server model." },
]

const S4 = [
  { h1: "4. Current Architecture and Security Assessment" },
  { h2: "4.1 Application Architecture (verified)" },
  { p: "EduCompass is a single-page application inside Next.js: one client component (src/app/page.tsx, 264 lines) renders one of 24 views selected through a Zustand store, with the URL kept in sync by pushState and 22 rewrite rules that map friendly paths back to /. Session bootstrap fetches /api/auth/session once on load (providers.tsx) and writes {id, email, name, role} into the store. There is no middleware.ts; all authorisation happens inside each API route through guard helpers, and client-side view gating (admin/counsellor/dashboard views) is enforced again at the server by role checks in the corresponding APIs. The counsellor referral system resolves a non-guessable 96-bit slug (/counsellor/c-<24hex>) via a dedicated server-rendered dynamic route with per-counsellor metadata." },
  { p: "The data architecture follows an enter-once, use-everywhere pattern: a 60-field unified student profile (StudentProfile plus multi-record AcademicRecord history) is written through one service (student-profile-service.ts) and read by every tool, either directly or through derived signals (profile-signals.ts) consumed by six views via the useStudentProfile hook. The international education-system catalogue (education-systems.ts, 1,145 lines) covers 109 countries, 6 fully configured education systems with a generic fallback, 13 grading systems, and ISCED-informed standardisation." },
  { h2: "4.2 Verified Security Findings" },
  { p: "All findings below were confirmed in code. Severity reflects risk if the platform is operated as a commercial multi-institution SaaS; several are acceptable for a demo but not for paid tenants." },
  { table: { caption: "Table 4: Verified security findings",
    headers: ["Sev.", "Finding (evidence)", "Impact / required fix"],
    widths: [10, 48, 42],
    rows: [
      ["HIGH", "Production build runs prisma db push --accept-data-loss plus 4 seed scripts on every Vercel build (package.json build script)", "Schema drift risk; any accidental schema edit can silently drop production columns. Fix in Phase 1: adopt prisma migrate with versioned migrations and move seeding to an explicit job."],
      ["HIGH", "Hardcoded NextAuth secret fallback: process.env.NEXTAUTH_SECRET || \"studyabroad-career-dev-secret-key-2024\" (src/lib/auth.ts:55)", "If the env var is unset in any environment, tokens are signed with a public string — full session forgery. Fix: fail startup when the secret is missing."],
      ["MED", "No email verification, no rate limiting, no password-reset flow on signup (src/app/api/auth/signup/route.ts)", "Account spam and credential-stuffing exposure; blocks notification features and parent accounts. Fix in Phases 6/11."],
      ["MED", "No middleware.ts — guards live per-route; one verified inconsistency: /api/counsellor/students checks only counsellor isActive and skips the student_management feature flag that sibling routes enforce", "Inconsistent enforcement as routes multiply. Fix: centralise tenant/role checks in one middleware + shared guard with tests."],
      ["MED", "Documents stored as base64 in the database (AcademicDocument.data, 3 MB cap)", "DB bloat and slow backups at institutional volume; Supabase row limits. Fix: move to object storage (Supabase Storage / S3) with signed URLs."],
      ["MED", "No automated test suite — only manual tsx scripts and shell harnesses in scripts/ and tests/", "Regression risk multiplies across 13 phases. Fix: Phase 1 adds Vitest/Playwright CI gate."],
      ["LOW", "Payments are simulated: purchase route fabricates TXN ids and marks PAID immediately; UI pre-fills test card 4242 (src/app/api/tests/[id]/purchase/route.ts; tests-view.tsx:455-600)", "Intentional sandbox — must be replaced by a real gateway before Phase 12 billing."],
      ["LOW", "Unused dependencies installed (next-intl, z-ai-web-dev-sdk) — never imported anywhere in src/", "Supply-chain surface and install time. Remove or wire up deliberately."],
      ["INFO", "AuditLog exists but records only permission and counsellor-lifecycle actions; failures are swallowed (.catch(() => {}))", "Extend action vocabulary and institution scope; keep audit failures non-blocking but logged."],
    ] } },
  { h2: "4.3 Verified Positive Controls" },
  { bullets: [
    [{ t: "Every one of the 79 API routes was individually audited; no unguarded mutation endpoint was found." }],
    [{ t: "Counsellor access to student data is verified server-side in one function (verifyCounsellorStudentAccess, src/lib/session.ts) and called by every counsellor route — a single choke point that a tenant check can extend." }],
    [{ t: "Passwords use PBKDF2-SHA512 with 100,000 iterations and timing-safe comparison (src/lib/password.ts); no plaintext or reversible storage." }],
    [{ t: "Deactivated counsellors are blocked at login and their referral URLs stop resolving." }],
    [{ t: "The permission + consent + role triple gate (counsellor permission AND student permission AND student consent) is already enforced per data block in the counsellor API." }],
  ] },
]

module.exports = { S1, S2, S3, S4 }
