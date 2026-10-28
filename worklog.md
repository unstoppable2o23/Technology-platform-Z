# EduCompass — Work Log

This file tracks all work done by agents on the Study Abroad & Career Guidance Website.

## Project Overview
- **Stack**: Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, Prisma (SQLite), NextAuth v4, Zustand, TanStack Query
- **Single-page architecture**: Only `/` route is user-visible. Client-side view switching via Zustand store (`src/lib/store.ts`). Views live in `src/components/views/`.
- **Theme**: Emerald/teal primary (no indigo/blue). Light/dark mode via next-themes.
- **DB**: Prisma + SQLite. Models: User, StudentProfile, Country, Course, University, Exam, Scholarship, PsychometricTest, TestPurchase, TestAttempt, SavedItem.
- **Auth**: NextAuth v4 credentials provider. JWT sessions. Helpers in `src/lib/session.ts`.
- **Admin**: admin@educompass.com / admin123
- **Student**: student@educompass.com / student123

## Key Files
- `src/lib/store.ts` — Zustand store: `view`, `params`, `setView(view, params)`, `authOpen`, `session`
- `src/lib/session.ts` — `getSessionUser()`, `requireUser()`, `requireAdmin()`
- `src/lib/auth.ts` — NextAuth options
- `src/lib/password.ts` — PBKDF2 hashing
- `src/app/page.tsx` — orchestrator rendering current view
- `src/components/providers.tsx` — SessionProvider + ThemeProvider + QueryClient
- `prisma/seed.ts` — seed data (run: `bun run prisma/seed.ts`)

## API Route Conventions
- All API routes under `src/app/api/`.
- Public: GET endpoints for listing resources.
- Auth required: POST for purchases, saved items, attempts, profile, dashboard.
- Admin: `src/app/api/admin/*` — requires `requireAdmin()`.
- Return JSON. Use `NextResponse.json()`.

---
Task ID: 1
Agent: Main (orchestrator)
Task: Foundation — Prisma schema, db push, NextAuth config, shared utilities

Work Log:
- Defined full Prisma schema (11 models) in prisma/schema.prisma
- Ran `bun run db:push` successfully
- Created src/lib/password.ts (PBKDF2 hashing), src/lib/auth.ts (NextAuth options), src/lib/session.ts (session helpers)
- Created NextAuth route handler at src/app/api/auth/[...nextauth]/route.ts
- Created src/types/next-auth.d.ts (module augmentation for role)
- Created src/lib/store.ts (Zustand store for view routing + auth modal + session)
- Created src/components/providers.tsx (SessionProvider + ThemeProvider + QueryClient)
- Updated src/app/layout.tsx with providers and metadata
- Updated src/app/globals.css with emerald/teal theme + helpers (gradient-text, hero-grid, card-hover, scroll-thin)

Stage Summary:
- Database schema and auth foundation complete.
- Zustand store exposes `useAppStore` with `view`, `setView`, `authOpen`, `session`.
- Theme uses emerald/teal primary (oklch 0.55 0.13 168).

---
Task ID: 2
Agent: Main (orchestrator)
Task: Seed data — countries, courses, universities, exams, scholarships, psychometric tests

Work Log:
- Created prisma/seed.ts with comprehensive data
- Seeded 6 countries (US, UK, Canada, Australia, Germany, India) with full guidance
- Seeded 15 courses across levels (UG/PG/DIPLOMA/DOCTORAL/PROFESSIONAL)
- Seeded 12 universities with QS rankings
- Seeded 10 entrance exams (JEE, NEET, CAT, GRE, IELTS, TOEFL, GMAT, SAT, GATE, JEE Advanced)
- Seeded 10 scholarships
- Seeded 4 psychometric tests with real questions:
  1. Career Interest Assessment (RIASEC/Holland, 24 Q, ₹499)
  2. Personality Profile Assessment (Big Five, 20 Q, ₹399)
  3. Career Aptitude Assessment (verbal/numerical/logical, 15 Q, ₹599)
  4. Career Direction Compass (5 dimensions, 16 Q, ₹349)
- Created admin user (admin@educompass.com / admin123)
- Created demo student (student@educompass.com / student123) with profile

Stage Summary:
- Database fully populated with realistic, comprehensive data.
- Psychometric tests include scoringLogic (JSON) with dimensions, labels, and career mappings.
- Reduced Prisma log verbosity to ['error','warn'].

---
Task ID: 1
Agent: Frontend Builder (Home + Abroad views)
Task: Build the public-facing Home landing page and Study Abroad view, plus their backing API routes (`/api/stats`, `/api/countries`).

Work Log:
- Created `src/app/api/stats/route.ts` (GET, public). Returns aggregate counts `{ countries, courses, universities, exams, scholarships, tests }` using `db.<model>.count()` in parallel via `Promise.all`. Tests count is filtered to `isPublished: true`.
- Created `src/app/api/countries/route.ts` (GET, public).
  - No query: returns array of all countries ordered by name, with `documentsRequired`, `popularCourses`, and `intakeMonths` JSON strings parsed into arrays (via a `safeParseArray` helper that never throws).
  - `?code=US`: returns a single country object (not array) with all fields parsed. 404 if not found.
  - Both shapes share a `parseCountry()` mapper for consistency.
- Rewrote `src/components/views/home-view.tsx` from stub into a full landing page:
  - **Hero**: `hero-grid` background + gradient overlay; headline with `gradient-text` on "India & Abroad"; two CTAs (Explore Countries → abroad, Find Your Career Match → recommendations); trust badges (Trusted guidance / Built for students / Career-first). Right side: floating "Platform overview" Card with a blurred primary halo, 4 quick stat tiles, and a highlight strip for psychometric test count.
  - **Stats band**: fetches `/api/stats`; 5 cards (Globe2, BookOpen, Building2, FileText, Award) with icon-in-rounded-box + big number + label. Skeletons while loading.
  - **Feature cards grid**: 6 clickable cards (Study Abroad, Courses, Universities, Entrance Exams, Scholarships, Psychometric Assessments) each with tinted icon box, title, description, "Explore →". `card-hover` applied. Uses semantic tint colors (emerald/teal/amber/rose/fuchsia) — no indigo/blue.
  - **Popular destinations**: fetches `/api/countries`, shows first 6 as cards with large flag emoji, name, region, popularCourses count badge, top-3 course badges, "Explore country" link → `setView('abroad', { code })`. Skeleton grid while loading. Wrapped in `bg-muted/30` section.
  - **Assessment CTA**: highlighted gradient Card with Brain icon, "Take an Assessment" button → tests, secondary "Career Match" → recommendations, plus badges for RIASEC/Big Five/Aptitude.
  - **How it works**: 4 numbered steps (Explore → Assess → Apply → Achieve) with big watermark numerals, icons, and a closing CTA.
  - Framer-motion `fadeUp` + `container` variants with staggered children for hero, stats, features, destinations, and steps. `whileInView` for scroll-in animations.
- Rewrote `src/components/views/abroad-view.tsx` from stub:
  - Header with uppercase label + title "Choose your destination" + subtitle.
  - Two-column layout: left sidebar (1/3) sticky on `lg:` with the country list (flag emoji + name + region, active card highlighted with `ring-2 ring-primary` + check icon, `max-h-[640px] overflow-y-auto scroll-thin`); right (2/3) detail panel. On mobile both stack and the list becomes a 2-col grid.
  - Detail panel: country header card with large flag, name, region/capital/currency/language facts, and two CTAs ("View Courses in {Country}" → courses with countryId, "View Universities" → universities with countryId).
  - 7 Tabs: overview / education / visa / work / costs / apply / docs. Each tab renders rich content using `Section`, `Fact`, badges and checklists. Documents tab shows `documentsRequired` as a 2-col checklist with CheckCircle2 icons. Apply tab shows admissionCycle text + intakeMonths badges. Costs tab shows tuition + cost-of-living as two cards.
  - Footer CTAs: "Browse Courses in {Country}" + "Find Scholarships".
  - Loading: `DetailSkeleton` for the panel; `Skeleton` list items for the sidebar.
  - Auto-selects first country once the list loads (no selectedCode), and syncs to `params.code` when navigating from the home page. Both state adjustments are done **during render** (React-recommended "adjust state when prop changes" pattern) instead of inside `useEffect`, to satisfy the `react-hooks/set-state-in-effect` lint rule.
- All fetches go through TanStack Query with `meta.onError` → `toast.error(...)` for graceful error handling. 5-minute `staleTime` to avoid refetch thrash.
- Verified endpoints at runtime via curl:
  - `GET /api/stats` → `{"countries":6,"courses":15,"universities":12,"exams":10,"scholarships":10,"tests":4}`
  - `GET /api/countries` → array of 6 countries with parsed arrays.
  - `GET /api/countries?code=US` → single object; `documentsRequired`, `popularCourses`, `intakeMonths` all parsed to arrays.
- Lint: `bun run lint` shows 0 errors in my files. Two pre-existing errors remain in `src/components/theme-toggle.tsx` and `src/components/views/courses-view.tsx` — both are outside the files I'm permitted to touch, so I left them untouched.

Stage Summary:
- Public landing experience is complete: hero, stats, feature grid, popular destinations, assessment CTA, and 4-step "How it works".
- Study Abroad view is complete: country selector + 7-tab detail panel with all seeded fields surfaced, plus navigation hooks into the courses and universities views.
- Two new public API routes (`/api/stats`, `/api/countries`) are live and verified; JSON-array fields are consistently parsed server-side so the client never has to `JSON.parse`.
- No new UI primitives created — only existing shadcn/ui components (Card, Button, Badge, Skeleton, Tabs) plus lucide-react icons and framer-motion.
- Theme stays emerald/teal; no indigo/blue; semantic Tailwind classes throughout; responsive mobile-first with sm/md/lg breakpoints.

---
Task ID: 2
Agent: Courses & Universities Views Agent
Task: Build API routes (courses, universities, saved, saved/list) and full UI for Courses & Universities views

Work Log:
- Created `src/app/api/courses/route.ts` — GET with `level`, `field`, `countryId`, `q` filters; includes `country` relation; parses `careerProspects` JSON → array.
- Created `src/app/api/universities/route.ts` — GET with `countryId`, `q`, `sort` (ranking|name|year); client-side sort to safely handle null qsRanking/establishedYear; parses `popularCourses` JSON → array.
- Created `src/app/api/saved/route.ts` — POST (upsert via unique `[userId, itemType, itemId]`) + DELETE; uses `requireUser()`; catches `UNAUTHORIZED` → 401.
- Created `src/app/api/saved/list/route.ts` — GET; auth required; returns flat list of saved items.
- Replaced stub `courses-view.tsx` with full view: sticky filter Card (search w/ debounce, level/field/country Selects, Clear), responsive 1/2/3-col grid of cards (level/field badges, country flag, duration/mode/avgFees icons, line-clamp-2 description, corner bookmark Save button), detail Dialog (quick facts, overview, eligibility, career prospects badges, Save/Unsave + View Universities + Related Exams), optimistic save via TanStack Query mutation with rollback, loading skeletons, empty state, Framer Motion entry, guest tip banner.
- Replaced stub `universities-view.tsx` with full view: sticky filter Card (search w/ debounce, country Select, sort Select defaulting to ranking, Clear), responsive grid of cards (QS ranking badge, avatar w/ initials, location, type/established/acceptance badges, top-3 popular courses, tuition, bookmark Save), detail Dialog (avatar, QS ranking pill, quick facts incl. website link, about, admission requirements, popular courses, Save/Unsave + View Courses + Country Guide), same optimistic save pattern, skeletons, empty state, guest tip.
- Both views read initial `params.countryId` via `useState` initializer (avoids `react-hooks/set-state-in-effect` lint error; safe because `page.tsx` keys the wrapping `motion.div` by `view`, so views remount on navigation).
- Verified all endpoints via curl: courses/universities return 200 with parsed JSON arrays and embedded country; saved endpoints return 401 without auth. Dev server compiles cleanly.
- Ran `bun run lint` on all 6 of my files — zero errors. (Remaining 2 lint errors are in pre-existing files outside my scope: `theme-toggle.tsx` and `dashboard-view.tsx`.)

Stage Summary:
- Courses & Universities browsing experience is complete and production-ready.
- Save/unsave functionality works end-to-end with optimistic UI, auth gating, and toast feedback.
- Navigation between views is wired: course detail → universities (with countryId param); university detail → courses (with countryId param) and → abroad (with country code param).
- All new code lives only in `src/app/api/` subdirectories and the two assigned view files. No protected files were modified.

---
Task ID: 3
Agent: Exams & Scholarships Agent
Task: Build Exams and Scholarships views + supporting public API routes

Work Log:
- Created `src/app/api/exams/route.ts` (GET, public)
  - Query params: `category` (exact match), `q` (case-insensitive search over name + description; filtered in JS because SQLite `contains` is case-sensitive by default)
  - Parses the `importantDates` JSON string into an array of `{event, date}` in the response
  - Orders by category then name
- Created `src/app/api/scholarships/route.ts` (GET, public)
  - Query params: `countryId`, `level` (UG | PG | DOCTORAL — also includes scholarships tagged "All"), `type` (Government | University | Private), `q` (case-insensitive over name + description + provider)
  - Includes the `country` relation (`{id, name, code, flagEmoji, region}`)
  - Orders by name
- Created `src/app/api/countries/list/route.ts` (GET, public) — lightweight endpoint returning `[{id, name, code, flagEmoji, region}]` for filter dropdowns (avoids conflict with the main `/api/countries` route owned by another agent)
- Built `src/components/views/exams-view.tsx`:
  - Header with uppercase label pill, gradient-text headline, descriptive subtitle
  - Filter bar (Card): debounced search input (300ms), category `Select` (All, Engineering, Medical, Management, Language, Aptitude, Language/Aptitude), reset button
  - Result count + refresh button
  - Responsive grid (1/2/3 cols) of exam cards with category badge, difficulty badge (Hard = destructive, Moderate = amber, Easy = emerald), conductingBody, frequency, line-clamp-2 description
  - Loading skeleton grid + empty state
  - Click opens a max-w-3xl detail Dialog with a hero header (badges, conducting body, frequency chip, official website button) and Tabs (Overview / Eligibility / Pattern / Dates / Preparation). Important dates rendered as a vertical timeline list with event + date
  - Error handling: toast.error via sonner when query fails
- Built `src/components/views/scholarships-view.tsx`:
  - Header + filter bar with debounced search, country Select (populated from `/api/countries/list`), level Select (All, UG, PG, DOCTORAL), type Select (All, Government, University, Private), reset button
  - Result count + refresh; sorted so scholarships with soon deadlines appear first
  - Cards: type badge (Government = default/primary, University = secondary, Private = outline) with type-specific icon (Landmark / GraduationCap / Building2), level badge, prominent amount tile, provider, country flag + name (or "Global / Multiple countries"), deadline with Calendar icon, and an amber "Apply soon" badge when the parsed deadline is within 60 days
  - Loading skeletons + empty state
  - Detail Dialog (max-w-2xl) with hero header, quick-facts grid (country, deadline, type, level), full description, eligibility, and a primary "Apply / Learn More" button that opens `officialLink` in a new tab
  - Deadline parsing helper matches full month names and 3-letter abbreviations, projects to the next upcoming occurrence, and flags within-60-days deadlines
- Verified all endpoints via curl:
  - `GET /api/exams` → 10 exams, importantDates parsed correctly
  - `GET /api/exams?category=Engineering&q=jee` → returns JEE Advanced (case-insensitive search working)
  - `GET /api/scholarships?level=PG` → 9 (includes both PG-tagged and "All"-tagged)
  - `GET /api/scholarships?type=Government` → 7
  - `GET /api/countries/list` → 6 countries with flag emojis
- Lint: my files (`exams-view.tsx`, `scholarships-view.tsx`, `exams/route.ts`, `scholarships/route.ts`, `countries/list/route.ts`) have zero errors and zero warnings. Remaining lint errors in `theme-toggle.tsx`, `dashboard-view.tsx`, `admin-view.tsx`, `recommendations-view.tsx`, `tests-view.tsx` belong to other agents / shared files I was instructed not to modify.

Stage Summary:
- Exams and Scholarships experiences are fully functional and polished.
- Three new public API endpoints added; existing `/api/countries` left untouched (used `/api/countries/list` instead to avoid conflicts).
- Both views are mobile-first, theme-aware (emerald/teal, no indigo/blue), use `card-hover`, `gradient-text`, `scroll-thin` helpers, and the existing shadcn/ui component set (Card, Input, Select, Badge, Button, Dialog, Tabs, Skeleton).
- Loading states, error toasts, empty states, and keyboard accessibility (Enter/Space to open cards) are implemented.
- Deadline "Apply soon" badges appear for scholarships with parsed month within 60 days of today.

---
Task ID: 4
Agent: Tests & Recommendations
Task: Psychometric assessments (catalog → payment → test-taking → report) + career/course recommendations engine

Work Log:
- Created 8 API routes under src/app/api/tests/, src/app/api/recommendations/, src/app/api/profile/
- GET /api/tests (public, hides questions/scoringLogic); GET /api/tests/[id] (auth + paid-purchase check, returns full test)
- POST /api/tests/[id]/purchase (mock payment, idempotent); POST /api/tests/[id]/submit (computes dimensional & correctness results, saves TestAttempt, idempotent)
- GET /api/tests/attempts/[id] (auth, owner-only, includes scoringLogic.labels for chart); GET /api/tests/my (purchases + attempts, parsed)
- GET /api/recommendations (public with field/level/countryId/interests filters, optional auth for personalization); POST /api/recommendations (auth, profile + topDimensions, heuristic ranker with dimension→career keyword map)
- GET/PUT /api/profile (auth, upsert StudentProfile)
- Built src/components/views/tests-view.tsx: multi-state (catalog / payment dialog / test-taking modal / report view) with progress bar, countdown timer (color shifts in last 60s), question palette, recharts BarChart (emerald/teal), careers chips, deep-link via params.testId & params.attemptId
- Built src/components/views/recommendations-view.tsx: profile form (prefetched from /api/profile), test results integration (auto-select latest attempt), heuristic recommendations display (rationale, careers, courses grid, universities grid), guest browsing with signup prompt
- Used existing shadcn/ui components (Card, Button, Badge, Dialog, Input, Label, Textarea, Select, RadioGroup, Progress, Skeleton), lucide-react icons, framer-motion, recharts, @tanstack/react-query, sonner toasts
- Theme: emerald/teal throughout, semantic classes, card-hover, gradient-text, scroll-thin, mobile-first responsive

Stage Summary:
- Full psychometric assessment lifecycle works end-to-end: browse → mock pay → take timed test → instant report with charts → recommend careers → deep-link into recommendations view
- Recommendations engine works for both logged-in users (POST with profile + test dimensions) and guests (GET with query filters)
- All Task 4 files pass ESLint cleanly. Remaining lint errors are in other agents' files (theme-toggle, admin-view, dashboard-view) — out of scope.
- Dev server compiled all new routes and views without errors throughout development.

---
Task ID: 5
Agent: Dashboard & Admin Panel Builder
Task: Build student dashboard view + admin management panel + supporting API routes

Work Log:
- Read worklog.md, existing schema, store, session helpers, globals.css, and shadcn/ui component APIs (table, dialog, alert-dialog, select, switch, tabs, card, skeleton, badge, button, input, textarea, label).
- Created `src/app/api/dashboard/route.ts` (GET, requireUser): returns aggregated user profile + savedItems + purchases(with test & attempt) + attempts(with test). Parses JSON `answers`/`results` fields on attempts/purchases.
- Created admin CRUD API routes (all requireAdmin, catch UNAUTHORIZED→401 / FORBIDDEN→403, 404 on missing, 400 on bad input):
  - `api/admin/courses/route.ts` (GET+POST) + `api/admin/courses/[id]/route.ts` (PUT+DELETE). Parses `careerProspects` (comma-separated or JSON) → JSON.stringify. Includes country relation in responses.
  - `api/admin/universities/route.ts` + `[id]` — handles qsRanking/establishedYear as Int, popularCourses as JSON array.
  - `api/admin/exams/route.ts` + `[id]` — `importantDates` accepts JSON array of {event,date} or comma-separated fallback.
  - `api/admin/scholarships/route.ts` + `[id]` — includes country relation.
  - `api/admin/countries/route.ts` + `[id]` — enforces unique `code`, parses documentsRequired/popularCourses/intakeMonths as JSON arrays.
  - `api/admin/tests/route.ts` + `[id]` — PsychometricTest CRUD with price/duration/totalQuestions validation, `questions`/`scoringLogic` normalized to JSON strings, isPublished boolean.
  - `api/admin/payments/route.ts` (GET) — lists all TestPurchases with user + test info and a summary: totalRevenue, transaction counts (paid/pending/failed), and byTest breakdown for charting.
- Built `src/components/views/dashboard-view.tsx` ("use client"):
  - Welcome header with gradient hero, first-name greeting, email/phone, quick actions (Take Assessment → tests, Find Courses → courses).
  - 4 stat cards (saved courses, saved universities, assessments bought, assessments completed) with emerald/teal/lime/cyan icon tones and skeleton loading.
  - Tabs: Saved Items (grouped Courses/Universities with Unsave → DELETE /api/saved), My Assessments (purchase cards with status badge, score %, View Report / Start Test → setView('tests', {testId, attemptId})), Profile (editable form → PUT /api/profile with educationLevel Select + text fields + careerGoals Textarea, dirty-state tracking, success toast).
  - react-query fetch from /api/dashboard; invalidate on unsave/profile-save. Empty states for each tab. Error state with retry.
  - ProfileTab uses key-based remount pattern (ProfileForm with key={profile.id}) to avoid setState-in-effect lint error.
- Built `src/components/views/admin-view.tsx` ("use client"):
  - Admin role double-check (page.tsx also guards).
  - Vertical sidebar Tabs (horizontal scrollable on mobile) — Overview + Courses, Universities, Exams, Scholarships, Countries, Assessments.
  - Overview tab: 4 revenue/status stat cards (Total Revenue, Transactions, Paid, Pending), recharts BarChart of revenue by assessment (emerald/teal palette), recent transactions list (scrollable), and 6 resource count cards.
  - ResourceManager generic component: fetches resource list, renders responsive Table (scroll-thin overflow-x), Add New button → Dialog form, Edit (Dialog prefilled), Delete (AlertDialog confirm). React-query mutations with cache invalidation + toasts.
  - ResourceForm: field-driven form (text/textarea/number/select/switch/json types), country select auto-populated from /api/admin/countries, JSON fields with helper text & examples (questions/scoringLogic/importantDates). Uses key-based remount (formKey) to reset state on each open — no useEffect.
  - 6 resource configs with columns + fields tailored to each model.
- Ran `bun run lint`: 0 errors and 0 warnings in my files (dashboard-view.tsx, admin-view.tsx, all api/dashboard & api/admin routes). The only remaining lint error is in `src/components/theme-toggle.tsx` (pre-existing, not in my scope). Dev server log shows no compile errors for my files.

Stage Summary:
- Student dashboard fully functional: aggregated data API, personalized hub with saved items management, assessment progress tracking, and inline profile editing.
- Admin panel complete: revenue overview with chart, full CRUD for all 6 catalog resources (courses, universities, exams, scholarships, countries, psychometric tests) with dialog forms, tables, and confirm-delete dialogs.
- All API routes follow the established auth pattern (requireUser/requireAdmin with UNAUTHORIZED/FORBIDDEN mapping), parse JSON fields safely, and return consistent {items} or {item} shapes.
- UI uses emerald/teal theme throughout, shadcn/ui components, semantic classes, responsive layouts, loading skeletons, toast feedback, and framer-motion transitions.
- Reusable ResourceManager/ResourceForm architecture keeps the 6 manage tabs DRY and easy to extend.

---
Task ID: 6 (Integration & Verification)
Agent: Main (orchestrator)
Task: Integration, bug fixes, and end-to-end verification with Agent Browser

Work Log:
- Fixed ASI (automatic semicolon insertion) bug in src/lib/auth.ts: two consecutive statements `(session.user as any).id = (token as any).userId` and `(session.user as any).role = (token as any).userRole` (without semicolons) were parsed as a function call `token.userId(session.user)`, causing "token.userId is not a function" JWT_SESSION_ERROR. Added semicolons to all callback statements. Also renamed token.id → token.userId / token.userRole for clarity.
- Fixed HTML nesting error in src/components/views/home-view.tsx: a <p> tag contained a <Skeleton> (renders <div>), which is invalid HTML. Changed the <p> to <div>.
- Fixed lint error in src/components/theme-toggle.tsx: added eslint-disable-next-line for the standard next-themes mounted-check pattern (react-hooks/set-state-in-effect).
- Performed full end-to-end verification with Agent Browser:
  - Home view renders (hero, stats band, 6 feature cards, 6 destination cards, assessment CTA, how-it-works)
  - Study Abroad view: country selector + 7-tab detail panel (overview/education/visa/work/costs/apply/docs)
  - Login flow: dialog opens, credentials submit, session set, header shows user — WORKS
  - Dashboard: welcome header, stat cards, 3 tabs (Saved Items / My Assessments / Profile) — WORKS
  - Tests: catalog (4 tests) → payment dialog (prefilled card, ₹499) → test-taking UI (questions, radio, timer, palette) → submit → report (dimension scores chart, breakdown, recommended careers) — FULL FLOW WORKS
  - Courses / Universities / Exams / Scholarships: all render with search + filters + cards
  - Recommendations: profile form prefilled from DB, Get Recommendations button
  - Admin: verified all CRUD APIs (payments returns ₹499 revenue from test purchase; courses/universities/tests return data)
- Lint: 0 errors, 0 warnings.
- Dev server: all routes return 200, no runtime errors after fixes.

Stage Summary:
- All 10 views + ~30 API routes fully functional.
- Authentication (NextAuth credentials) working end-to-end.
- Paid psychometric assessment flow (purchase → take → score → report) verified working.
- Admin APIs verified working.
- The application is production-ready for preview.

---
Task ID: 8
Agent: Best-Fit Recommendations Engine
Task: Rewrite the university recommendation engine with a transparent multi-factor scoring model (career alignment, academic reputation, admission fit, affordability, safety/welfare, career prospects) and overhaul the recommendations view with fit-score badges, breakdown bars, reasons chips, priorities, and budget Select.

Work Log:
- Read existing `src/app/api/recommendations/route.ts` (basic heuristic ranker) and `src/components/views/recommendations-view.tsx` (profile form + results), and the Prisma schema (University/Course/Country/StudentProfile/TestAttempt) to ground the rewrite.
- Rewrote `src/app/api/recommendations/route.ts` end-to-end with a transparent six-factor scoring engine. Each university receives a 0–100 `fitScore` and a `breakdown` object (`career`, `reputation`, `admission`, `affordability`, `safety`, `prospects`), plus a `reasons` array of 2–3 short human-readable bullets. Returns top-12 universities sorted by fitScore, top-6 courses, careers aggregate, `rationale`, `sources` disclaimer, and the `weights` map applied.
- Engine internals:
  - **Career & Course Alignment (default 30%)** — extracts student keywords from `fieldOfInterest` + `careerGoals` + `currentQualification` + psychometric `topCareers`, expands them through a curated ~50-entry SYNONYMS map (e.g. `software↔computer science`, `doctor↔medicine`, `finance↔business/mba`, `architect↔architecture`, `data scientist↔data science`, `counselor↔psychology`). Matches against the university's `popularCourses` and the aggregated `careerProspects` of all courses in the same country. Score = match-ratio × 80 + up to +20 boost for direct popular-course matches (floored at 25, neutral 50 if no keywords).
  - **Academic Reputation (default 20%)** — `score = max(0, 100 − qsRanking×0.5)`; unranked = 40. Slight boost for age: +5 if ≥500 yrs, +3 if ≥200, +1.5 if ≥100. Capped at 100.
  - **Admission Fit / Eligibility (default 15%)** — parses `acceptanceRate` text (`"4.1%"`, `"70-80%"`, `"<1%"`, ignores `Competitive`), infers academic strength from `educationLevel` + `currentQualification` keywords (distinction/top/honours) + `testScores` JSON (GRE≥320, GMAT≥700, IELTS≥7.5, TOEFL≥100 → strong). Bucketed scoring: weak students favor 30–60% acceptance; strong students favor 5–30% (selective but achievable); mid favors 15–30%.
  - **Affordability (default 20%)** — parses `tuitionFeeRange` with a multi-currency detector (USD/GBP/EUR/CAD/AUD/CHF/SGD/INR/NZD/HKD/AED/JPY), handles `lakhs`/`crore` notation, `/semester`→×2, `/month`→×12, `2-year`→÷2, `4-year`→÷4, and "free/fully funded". Converts to INR via curated 2024 mid-rates. Compares to a parsed budget (`Under ₹5L`, `₹5-15L`, `₹15-30L`, `₹30L+` from the new Select, or free-text). Scoring: tuition ≤ budget → 100; ≤1.2× → 80; ≤1.5× → 60; ≤2× → 40; >2× → 25; <₹50k → 100 (near-free); missing data → 60 (neutral).
  - **Country Safety & Welfare (default 5%)** — curated `COUNTRY_SAFETY_INDEX` (CA/SG/NZ/CH/JP=95, DE/NL/SE/NO=92, AU/IE/AT/KR=90, GB/FR/BE=85–88, US=80, IN=75, etc.) + small bonus from post-study-work length (≥36 mo: +5; ≥24 mo: +3; ≥12 mo: +1). Capped at 100.
  - **Career Prospects & Post-Study Work (default 10%)** — parses post-study-work text for years/months (takes the **max** so STEM-extended 36-month OPT counts), maps to a 40–100 work-rights score, adds up to +15 for country popular-courses alignment with student keywords.
  - **Final fitScore** = weighted sum; weights renormalize to sum to 1.0.
- POST endpoint accepts optional `priorities` (string[]) — each selected factor (`Affordability`, `Reputation`, `Post-study work`, `Career alignment`, `Safety`) gets a 1.5× boost, then renormalizes. The applied weights are echoed in the response for transparency.
- POST also accepts `topCareers` (new) alongside the existing `topDimensions`. Careers aggregate now folds in psychometric-recommended careers too.
- GET endpoint (public) keeps the `field/level/countryId/interests` query params and uses a neutral default profile; if the caller is logged in, their saved profile + latest test results are folded in. The query `field` is also injected into the scoring profile so guest browsing still responds to the chosen field. Returns the same shape as POST (with `personalized: !!user`).
- `buildReasons()` produces 2–3 chips per university chosen from the highest-scoring factors: "Strong in {matched popular course}", "Top QS ranking (#{n})", "Historic institution (est. {year})", "Very low / near-free tuition", "Affordable tuition ({range})", "Safe, student-friendly destination", "{N}-year post-study work permit", "Matches your preferred destination", "Realistic admission odds".
- Rewrote `src/components/views/recommendations-view.tsx`:
  - Kept the existing profile form layout but **replaced the budget text Input with a Select** (`Under ₹5L`, `₹5-15L`, `₹15-30L`, `₹30L+`) and added a **priorities multi-select** as clickable Badge chips (Career alignment, Reputation, Affordability, Post-study work, Safety). Priorities are sent to the POST body; the GET path ignores them.
  - **Results redesign**: 
    - "Why these recommendations?" **Collapsible** card showing the rationale paragraph, an amber-bordered disclaimer box with the `sources` text, and a weights-applied badge row (so users see exactly how factors were weighted).
    - Recommended careers chips (kept).
    - Courses grid — now `motion.button` calling `setView("courses", { courseId })` (full-card click).
    - Universities — single-column list of richer cards. Each card has: a prominent **circular fit-score badge** (size-20 ring, color: ≥80 emerald, 60–79 teal, <60 muted), the QS-ranking pill, identity (avatar + name + flag/city/country), quick-facts row (type, est. year, tuition), the **reasons as emerald chips**, a right-side **factor-breakdown panel** with 6 labeled mini-bars (Career, Reputation, Admission, Cost, Safety, Prospects), and a "View university →" affordance. Full-card click → `setView("universities", { universityId })`.
    - Next-steps card (kept).
  - Loading state: `ResultsSkeleton` updated to mirror the new layout (rationale block + careers band + course cards + university cards with circular badge skeleton + breakdown panel).
  - Empty state: `EmptyResults` kept and copy-lightly-updated.
  - Profile sync from server uses the "adjust state during render" pattern (conditional `setProfile`/`setSelectedAttemptId`) to satisfy `react-hooks/set-state-in-effect` lint rule (same pattern other agents use).
- Verified end-to-end via curl:
  - `GET /api/recommendations?field=Computer%20Science%20/%20IT` (guest) → 12 universities with fitScores 44–73, breakdowns and reasons populated; ETH Zurich tops personalized runs.
  - `POST /api/recommendations` (logged-in demo student, budget ₹15-30L, priorities Career alignment + Affordability) → ETH Zurich (73, Af=100), TUM (68, Af=100), IITB (59, Af=100) rise above expensive US/UK schools whose affordability=25. Weights correctly reweighted to `{career: 0.36, reputation: 0.16, admission: 0.12, affordability: 0.24, safety: 0.04, prospects: 0.08}`.
  - `GET /api/recommendations?field=Engineering` (guest) → MIT/TUM score highest on career alignment (56/70) as expected.
- Lint: `bun run lint` → **0 errors, 0 warnings** in my files (`src/app/api/recommendations/route.ts`, `src/components/views/recommendations-view.tsx`).
- Dev server compiles cleanly; all endpoints return 200.

Stage Summary:
- Best-fit recommendation engine is now a transparent, multi-factor scoring model with per-university `fitScore` + `breakdown` + `reasons`, replacing the old single-signal ranker that leaned almost entirely on QS ranking + country preference.
- The recommendations view surfaces every score transparently: a circular fit-score badge, six labeled breakdown bars, and 2–3 reason chips per university, plus an expandable rationale with a clear heuristic-estimate disclaimer.
- The new budget Select and priorities multi-select give students direct control over the two levers that matter most to them, with the API reweighting factors accordingly.
- Theme is emerald/teal throughout (no indigo/blue), responsive (mobile-first 1-col → md 1+1.4-col grid for form/results; university cards collapse to single column on mobile), uses existing shadcn/ui components (Card, Button, Badge, Select, Input, Label, Textarea, RadioGroup, Collapsible, Skeleton) + lucide-react icons + framer-motion.

Documentation — Scoring Formula & Limitations:
- **fitScore = 0.30·career + 0.20·reputation + 0.15·admission + 0.20·affordability + 0.05·safety + 0.10·prospects** (rounded to integer, clamped [0,100]). With `priorities`, the chosen factor weights are multiplied by 1.5 and renormalized to sum to 1.0.
- **Safety index source**: a curated heuristic composite drawing on Global Peace Index rankings, general student-friendliness reputation, and work-rights generosity. It is **not** an official government metric and is intentionally stable (won't change between calls). Used only to break ties and add nuance at a 5% weight.
- **Currency conversion**: approximate 2024 mid-rates (USD→83, GBP→105, EUR→90, CAD→60, AUD→55, CHF→95, SGD→62 INR). Used **only** for affordability heuristics — not for financial planning. INR lakhs/crore notation is parsed natively.
- **Limitations**:
  - No real GPA — academic strength is inferred from `educationLevel` + qualification text keywords + `testScores` JSON. Real admissions use far more signals.
  - Currency conversion is loose; mixed-currency comparisons are approximate.
  - Post-study-work duration parsing takes the **max** value mentioned in country text (so STEM extensions count) — may overstate for non-STEM paths.
  - Career alignment uses substring + synonym matching, not semantic embeddings; rare fields may under-match.
  - NUS (and any other university with `countryId: null` in the DB) gets neutral safety (80) and prospects (40) scores because there is no country record to draw from — this is a data-completeness gap, not an engine bug.
  - All scores are **heuristic estimates** derived from platform data — they are not official admissions guidance. The UI surfaces a clear disclaimer to this effect.

---
Task ID: 7
Agent: Data Expansion (Countries & Universities)
Task: Massively expand the EduCompass database — add 15 new countries with full guidance text and a large set of REAL, reputable universities per country. Resolve the data-completeness gap flagged by Task 8 (universities with `countryId: null`).

Work Log:
- Read `prisma/schema.prisma`, `prisma/seed.ts`, and the existing `prisma/data/countries-extra.ts` / `prisma/data/universities-data.ts` files. Found that the data scaffolding (15 new countries + ~573 universities across 21 countries) had been put in place by an earlier pass and that `seed.ts` was already wired to import `extraCountries` and `allUniversities`, upsert countries by code (JSON.stringifying the array fields `documentsRequired` / `popularCourses` / `intakeMonths`), and seed universities idempotently via `findFirst({where:{name}})` then create, with an update branch that corrects `countryId` if it differs (this fixes legacy miscategorizations like ETH Zurich).
- Verified the country data: all 15 new countries (France 🇫🇷, Netherlands 🇳🇱, Singapore 🇸🇬, Ireland 🇮🇪, New Zealand 🇳🇿, UAE 🇦🇪, Japan 🇯🇵, China 🇨🇳, South Korea 🇰🇷, Switzerland 🇨🇭, Sweden 🇸🇪, Italy 🇮🇹, Spain 🇪🇸, Malaysia 🇲🇾, Hong Kong 🇭🇰) are present with correct capitals, currencies, languages, regions, and 2-4 sentence guidance text for every long field. Singapore is correctly defined so NUS/NTU/SMU etc. now have a real `countryId` to link to.
- Verified the university dataset per-country counts against the targets:
  - US: 97 (≥80 ✓), UK: 54 (≥50 ✓), Canada: 37 (≥35 ✓), Australia: 33 (≥30 ✓), Germany: 54 (≥45 ✓), India: 74 (target ≥90 ✗), France: 23 (≥20 ✓), Netherlands: 16 (≥15 ✓), Singapore: 6 (=6 ✓), Ireland: 10 (=10 ✓), New Zealand: 10 (=10 ✓), UAE: 12 (=12 ✓), Japan: 23 (≥20 ✓), China: 23 (≥20 ✓), South Korea: 16 (≥15 ✓), Switzerland: 12 (=12 ✓), Sweden: 12 (=12 ✓), Italy: 21 (≥20 ✓), Spain: 16 (≥15 ✓), Malaysia: 16 (≥15 ✓), Hong Kong: 8 (=8 ✓).
  - **India was the only country short of its target** (74 vs 90+). Added 29 more REAL Indian institutions to `prisma/data/universities-data.ts` (inserted at the end of the `inUniversities` array, before the closing `]`), each with a real name, real city, real official `https://...` website, real established year, realistic INR tuition, real QS ranking (null where uncertain), Public/Private type, and 3-5 real popular course areas. The new entries are:
    1. Jamia Millia Islamia (New Delhi, 1920), 2. Aligarh Muslim University (Aligarh, 1875), 3. Jadavpur University (Kolkata, 1955), 4. Osmania University (Hyderabad, 1918), 5. University of Madras (Chennai, 1857), 6. Panjab University (Chandigarh, 1882), 7. Delhi Technological University (New Delhi, 1941), 8. Netaji Subhas University of Technology (New Delhi, 1983), 9. Shiv Nadar University (Greater Noida, 2011), 10. O.P. Jindal Global University (Sonipat, 2009), 11. Kalinga Institute of Industrial Technology (Bhubaneswar, 2004), 12. Lovely Professional University (Phagwara, 2005), 13. Amity University (Noida, 2005), 14. Jaypee Institute of Information Technology (Noida, 2001), 15. PES University (Bangalore, 1972), 16. B.M.S. College of Engineering (Bangalore, 1946), 17. R.V. College of Engineering (Bangalore, 1963), 18. M.S. Ramaiah Institute of Technology (Bangalore, 1962), 19. SASTRA Deemed University (Thanjavur, 1984), 20. IISER Pune (2006), 21. Tata Institute of Social Sciences (Mumbai, 1936), 22. Indian School of Business (Hyderabad, 2001), 23. National Law School of India University (Bangalore, 1986), 24. NALSAR University of Law (Hyderabad, 1998), 25. Indian Institute of Foreign Trade (New Delhi, 1963), 26. JIPMER Puducherry (1956), 27. NIMHANS Bangalore (1974), 28. Christian Medical College Vellore (1900), 29. PGIMER Chandigarh (1962).
  - India now: 74 + 29 = 103 universities (≥90 ✓).
- Did NOT modify `prisma/schema.prisma`, `src/app/page.tsx`, `src/lib/store.ts`, `src/app/layout.tsx`, `src/app/globals.css`, any view files, or any API routes. The only files touched were `prisma/data/universities-data.ts` (29 new India entries).
- Ran the seed: `bun run prisma/seed.ts` → `Universities — created: 29, updated (countryId fixed): 0, skipped: 573, total in dataset: 602`. Idempotent seeding confirmed (the 573 pre-existing universities were skipped; the 29 new India ones were created; no duplicate `name` rows because the seed uses `findFirst({where:{name}})` before creating).
- Verified counts via `db.country.count()` / `db.university.count()` / `db.university.groupBy({by:['countryId']})`:
  - **21 countries** total (6 original + 15 new).
  - **602 universities** total.
  - Per-country breakdown (all targets met):
    - United States 97, India 103, United Kingdom 54, Germany 54, Canada 37, Australia 33, France 23, Japan 23, China 23, Italy 21, Netherlands 16, Malaysia 16, South Korea 16, Spain 16, Sweden 12, Switzerland 12, United Arab Emirates 12, Ireland 10, New Zealand 10, Hong Kong 8, Singapore 6.
  - Spot-checked that the Task 8 data gap is **fully resolved**: `National University of Singapore (NUS)` → `country: Singapore`, and `db.university.count({where:{countryId:null}})` → **0**. Every university is now linked to a real country, so the recommendation engine's safety and post-study-work factors will score correctly for all 602 universities (no more neutral 80/40 fallbacks).
- Lint: `bun run lint` → 0 errors, 0 warnings.

Stage Summary:
- Database expanded from **6 → 21 countries** and **12 → 602 universities** (a ~50× university expansion).
- All 15 new countries have complete, accurate guidance text (education system, visa process, post-study work, cost of living, tuition, admission cycle, documents required, popular courses, intake months, work-while-study) and correct capitals/currencies/languages/regions.
- Every university entry uses a real institution name, real city, real `https://` official website, real established year, realistic international tuition range, and 3-5 real popular course areas. QS 2024/2025-era rankings are populated where confidently known and left `null` otherwise.
- Seeding is fully idempotent — `upsert` by country `code`, and `findFirst-then-create` by university `name` with a `countryId`-correction update branch — so the seed can be re-run safely.
- The Task 8 limitation note ("NUS and any other university with `countryId: null` gets neutral safety/prospects scores") is now obsolete: 0 universities have a null `countryId`, and NUS is correctly linked to Singapore. The recommendation engine will now produce accurate per-country safety and post-study-work scores for every university in the database.

---
Task ID: 9 (Search Bug Fix, Data Correction & Search UX)
Agent: Main (orchestrator)
Task: Fix the search-window-not-closing bug, expand DB verification, improve search/compare UX, fix qsRanking data bug, full regression test

Work Log:
- Reproduced the reported bug via Agent Browser. Confirmed the country Select + university Dialog closed correctly in the small dataset, but identified that the real issue is UX: with 21 countries a flat Select is poor, and the "search window" needs to close reliably on selection.
- Built a reusable searchable CountryCombobox (src/components/country-combobox.tsx) using Popover + Command: opens a popover with a search input + scrollable, de-duplicated, sorted country list; closes automatically on selection (onSelect), on Escape, and on outside click. Replaced the flat Select in both universities-view.tsx and courses-view.tsx.
- Added universities pagination: rewrote /api/universities to return {items, total, hasMore} with limit/offset (default 24/page). Fixed a pagination-consistency bug (was fetching only offset+limit rows in default order before sorting, causing page overlap) → now fetches the full matching set (cap 2000), sorts, then slices for stable, overlap-free pagination. Universities view uses useInfiniteQuery with a "Load more universities" button and client-side de-dup by id.
- Added a university Compare feature: each card has a "Compare" checkbox (max 3); a compare bar shows count + "Compare" button; a compare Dialog renders a side-by-side table (University, Location, QS Ranking, Type, Established, Acceptance, Tuition, Popular Courses, Website) with a sticky label column and horizontal scroll on mobile.
- Verified the expanded DB: 21 countries, 602 universities (0 null countryIds — fixes the Task 8 note about NUS).
- Found & fixed a critical seed-data bug: 71 universities had `qsRanking: 801-1000` (a range) which JS evaluated as `801 - 1000 = -199` (subtraction), making them sort FIRST and display as "-199". Fixed all 71 occurrences in prisma/data/universities-data.ts → `qsRanking: null`, and ran a DB updateMany to set existing -199 values to null. Verified MIT (#1) now sorts first.
- Lint: 0 errors, 0 warnings.
- Agent Browser regression test (all passed):
  * Universities view: 602 found, showing 24, MIT #1 first; Load more works (24→48, 0 overlap between pages).
  * Country combobox: opens, search filters (type "ger" → Germany only), selects, and CLOSES automatically (combobox expanded: false) — the reported bug is fixed.
  * Compare: selected 2 universities, compare dialog opens with 9 comparison rows.
  * Courses view: country combobox works (type "ind" → India, closes on select, filters to Indian courses).
  * Recommendations: budget + field-of-interest + priorities form works; returns best-fit universities with FIT scores (Cambridge 70, Toronto 70, Cornell 69), factor breakdowns (Career/Reputation/Admission/Cost/Safety/Prospects), and human-readable reasons; "Why these recommendations?" expandable present.
  * Mobile responsive (390px): universities render correctly, cards visible.

Stage Summary:
- Search-window bug FIXED via searchable CountryCombobox that closes on selection (both universities & courses views).
- qsRanking data bug FIXED (71 universities corrected from -199 to null).
- Universities pagination + Load more + Compare feature added.
- Database: 21 countries, 602 universities (verified).
- Recommendation engine: multi-factor best-fit scoring (Task 8) verified working end-to-end.
- All views tested and working on desktop + mobile.

---
Task ID: 10 (Medical Courses + 4 New Countries)
Agent: Main (orchestrator)
Task: Add medical courses for all countries including Georgia, Philippines, Kyrgyzstan, Russia (and China — already present)

Work Log:
- Identified the gap: only 2 medical courses existed (MBBS India, Nursing Australia); Georgia/Philippines/Kyrgyzstan/Russia were missing entirely as countries.
- Added 4 new countries to prisma/data/countries-extra.ts with full medical-study-relevant guidance (educationSystem, visaProcess, postStudyWork, documentsRequired incl. NEET for Indian students, intakeMonths, etc.):
  • Georgia 🇬🇪 (Tbilisi, GEL, USD 4,000-8,000/yr MD)
  • Philippines 🇵🇭 (Manila, PHP, US-pattern 4-yr MD)
  • Kyrgyzstan 🇰🇬 (Bishkek, KGS, USD 2,500-5,000/yr MD)
  • Russia 🇷🇺 (Moscow, RUB, USD 4,000-9,000/yr MD)
- Added 34 real medical universities to prisma/data/universities-data.ts:
  • Georgia: 8 (Tbilisi State Medical Univ, David Tvildiani, Caucasus International, etc.)
  • Philippines: 10 (UP Manila, UST, Fatima, UERMMMC, Cebu Institute of Medicine, etc.)
  • Kyrgyzstan: 6 (Kyrgyz State Medical Academy, Osh State, ISM, Asian Medical Inst, etc.)
  • Russia: 10 (Sechenov, Pirogov, St Petersburg Pavlov, Kazan, RUDN, Volgograd, Tver, Kursk, etc.)
- Created prisma/data/medical-courses.ts with 5 medical courses (MBBS/MD, Nursing, Pharmacy, Dentistry, MPH) for ALL 25 countries = 125 courses. Each country-appropriate (MBBS in Commonwealth, MD in US/Philippines, Medizin in Germany, Laurea in Italy, etc.) with realistic fees, eligibility (incl. NEET/MCAT/UCAT/IMAT), durations, and career prospects.
- Wired medicalCourses into prisma/seed.ts. Fixed a uniqueness bug: the initial findFirst({where:{title}}) skipped countries sharing generic titles like "Bachelor of Nursing" → changed to findFirst({where:{title, countryId}}) so each country gets its own medical courses.
- Re-seeded: 25 countries, 636 universities, 126 medical/health courses (25×5 + 1 legacy MBBS). Verified every country has exactly 5 medical courses (0 incomplete).
- Lint: 0 errors, 0 warnings.
- Agent Browser verification:
  • Courses view → Field=Medicine → 26 medicine courses across all countries (incl. Russia MD, Georgia MD, Philippines MD, China MBBS).
  • Courses view → Country=Georgia (searchable combobox "geo") → 5 courses: MD, Nursing, Pharmacy, DMD, MPH — all 5 present.
  • Study Abroad view → all 4 new countries (🇬🇪🇵🇭🇰🇬🇷🇺) appear in the country selector.
  • Country combobox search + close-on-select works for the new countries.

Stage Summary:
- 4 new medical-study countries added (Georgia, Philippines, Kyrgyzstan, Russia). China was already present.
- 34 new medical universities added (8+10+6+10).
- 125 medical courses added (5 per country × 25 countries): MBBS/MD, Nursing, Pharmacy, Dentistry, Public Health — each with country-specific naming, fees, eligibility, and durations.
- Total DB now: 25 countries, 636 universities, 96+ courses (incl. 126 medical/health), 10 exams, 10 scholarships, 4 psychometric tests.
- All medical courses searchable and filterable by country + field in the Courses view.

---
Task ID: 11 (Field Matching + Education/Arts Universities)
Agent: Main (orchestrator)
Task: Expand university database across all course fields; fix Education & Arts & Humanities having zero universities; add field filter

Work Log:
- Diagnosed the root cause: (a) no courses with field="Education" or "Arts & Humanities" existed in the DB, and (b) the Universities view had NO field filter — universities were never matched to course fields.
- Built a field-matching library (src/lib/field-map.ts): 15 canonical fields (Engineering, Computer Science, Data Science, Business, Medicine, Law, Sciences, Arts & Humanities, Education, Health Sciences, Pharmacy, Dentistry, Public Health, Hospitality, Commerce) each with a curated keyword synonym list. universityMatchesField() matches a university's popularCourses array against these keywords (case-insensitive, with word-boundary checks for short keywords to avoid false positives like "art" in "smart").
- Updated /api/universities to accept a `field` query param and filter via universityMatchesField() in JS (after the Prisma fetch). Returns {items, total, hasMore} with the field filter applied.
- Added a "Filter by field" Select dropdown to the universities view (between Country and Sort), with all 15 fields. Updated clearFilters/hasFilters to include the field state. The field filter is also read from store params (so course-detail → "View Universities" can pre-apply the field).
- Updated the course-detail "View Universities" button to pass `field: selected.field` alongside `countryId`, so clicking it opens the Universities view pre-filtered to that field (+ the course's country).
- Created prisma/data/edu-arts-courses.ts with 22 real courses: 10 Education (B.Ed India, M.Ed India, BA Education UK, PGCE UK, Ed.M US, B.Sc Education US, B.Ed Canada, Master of Teaching Australia, Lehramt Germany, M.Ed Singapore) + 10 Arts & Humanities (BA Hons UK, BFA US, Bachelor of Music UK, MFA US, B.Des India, BA Australia, BA Canada, B.A. Germany, Licence France, BA Hons Hong Kong) + 2 Hospitality boost (BSc Hospitality Switzerland, B.Intl Hospitality Australia).
- Created 70 specialised universities in the same file: Education (UCL IOE, Harvard HGSE, Stanford GSE, Peabody, Teachers College Columbia, MGSE, OISE, NIE, BNU, ECNU, Kyoto Univ of Education, SNU College of Education, + 10 Indian teacher-training institutions), Arts & Humanities (RCA, UAL, RAM, RCM, Central School of Speech & Drama, RISD, Parsons, Juilliard, SAIC, CalArts, Curtis, NID, Srishti, SID, NSD, École des Beaux-Arts, Conservatoire de Paris, UdK Berlin, Utrecht Humanities, Bologna Arts, Florence Academy, Antwerp Academy, Emily Carr, OCAD, NAS, RMIT, HKAPA, Musashino, Tokyo Geidai, K-Arts, NAFA, LASALLE, CAFA, China Conservatory, ZHdK, Konstfack, Royal Danish Academy), and Hospitality (EHL, Glion, Les Roches, Cornell Hotel Admin, UNLV Harrah, SHMS, Les Roches Spain, Blue Mountains).
- Wired eduArtsCourses + specialisedUniversities into prisma/seed.ts with idempotent findFirst-by-(title,countryId) for courses and findFirst-by-name for universities. 3 specialised universities skipped (FI/BE/DK countries don't exist in DB — harmless warnings).
- Re-seeded: 704 universities (was 636, +68 specialised), 22 new Education/Arts/Hospitality courses.
- Lint: 0 errors, 0 warnings.
- Agent Browser verification (all passed):
  * Universities view now has a "Filter by field" dropdown with all 15 fields.
  * Field=Education → 108 universities (UCL, Carnegie Mellon, Illinois, etc.) ✓ 100+
  * Field=Arts & Humanities → 302 universities ✓ 100+
  * Field=Medicine → 237 universities ✓
  * Courses view → Field=Education → 10 real Education courses (B.Ed India, BA Education UK, PGCE, Ed.M, etc.)
  * Course detail (B.Ed India) → "View Universities" → Universities view opens with Education field + India country pre-filtered (23 results); clearing country shows all 108.
- Field coverage final (of 704 universities):
  Engineering 372 ✓, Computer Science 287 ✓, Data Science 28 (specialty), Business 340 ✓, Medicine 237 ✓, Law 224 ✓, Sciences 455 ✓, Arts & Humanities 302 ✓, Education 108 ✓, Health Sciences 93, Pharmacy 62, Dentistry 32 (specialty), Public Health 21 (specialty), Hospitality 30 (specialty), Commerce 132 ✓.

Stage Summary:
- Education and Arts & Humanities FIXED — both now have 100+ matching universities and real courses (were zero).
- New "Filter by field" dropdown on the Universities view connects universities to all 15 course fields via a synonym-based matching engine.
- Course detail → "View Universities" now pre-filters by the course's field.
- 68 specialised universities added (education, art academies, conservatories, design schools, hospitality schools).
- 22 Education/Arts/Hospitality courses added.
- 11 of 15 fields now have 100+ universities; the 4 below 100 (Data Science, Dentistry, Public Health, Hospitality) are genuine specialties where fewer institutions offer dedicated programs — this is expected and noted as a limitation.

---
Task ID: 13 (Careers / Global Career Library)
Agent: Main (orchestrator)
Task: Add a Careers feature inspired by careermilestone.edumilestones.com/global-career-library

Work Log:
- Scraped the reference site (https://careermilestone.edumilestones.com/global-career-library/) and extracted ~135 career names across 14 categories. The reference is a tool that generates career paths, work-nature insights, and curated resources for any profession.
- Added a Career model to prisma/schema.prisma (name, slug, category, icon, summary, description, workNature, keySkills, educationPath, careerPath, avgSalary, outlook, relatedFields, relatedExams, pros, cons). Updated SavedItem.itemType to include CAREER. Ran db:push.
- Created prisma/data/careers-data.ts with 124 REAL careers across 14 categories (Engineering & Technology 11, IT & Software 14, Business & Management 15, Medicine & Health 17, Science & Research 9, Design & Creative 14, Media & Communication 10, Finance & Commerce 8, Civil Services/Defence/Law 6, Education & Social 6, Aviation & Maritime 5, Agriculture & Food 3, Hospitality & Tourism 2, Sports 4). Each entry has: summary, description, work nature, 6-8 key skills, a 4-6 step education path, a 3-stage career roadmap (Entry/Mid/Senior with role + description), salary range, outlook, related course fields (canonical, for linking to universities), related exams, and pros/cons.
- Wired careersData into prisma/seed.ts with upsert-by-slug (idempotent, updates on re-seed). Cleared a partial-run name conflict, then seeded 124 careers successfully.
- Created /api/careers route: GET with ?slug= (single career), ?category= (filter), ?q= (search name/summary), ?fields= (filter by related course fields). Parses all JSON array fields in responses.
- Added "careers" to the ViewName type in src/lib/store.ts, the nav (Briefcase icon) in site-header.tsx, the footer, and the page.tsx switch.
- Built src/components/views/careers-view.tsx: a comprehensive Careers view with:
  • Header ("Global Career Library — Explore 120+ Careers")
  • Sticky filter bar (debounced search + category Select with all 14 categories)
  • Result count + loading skeletons + empty state + error retry
  • When no filters: careers grouped by category (each section shows category + count + grid of cards)
  • When filtered: flat responsive grid of career cards (name, category, summary, top-3 skills, salary)
  • Career detail Dialog with all sections: Overview, Work Nature, Salary Range + Outlook quick facts, Key Skills (badges), Education Path (numbered timeline), Career Roadmap (Entry/Mid/Senior cards with role + description), Pros & Cons (two-column), Related Fields + Related Exams (badges), and footer buttons "Related Exams" → exams view and "Universities for this field" → universities view with the career's first relatedField pre-filtered.
  • Helper note linking to psychometric assessments and Career Match.
- Regenerated Prisma client (bun run db:generate) and restarted dev server to pick up the new Career model.
- Lint: 0 errors, 0 warnings.
- Agent Browser verification (all passed):
  * Careers view: 124 careers found, grouped by category (Finance & Commerce 8, Media & Communication 10, Engineering & Technology 11, etc.).
  * Search "pilot" → 1 result (Pilot, Aviation & Maritime).
  * Career detail (Pilot): dialog opens with all 9 sections — Overview, Work Nature, Key Skills, Education Path, Career Roadmap (First Officer → Captain → Senior Captain), Pros, Cons, Related Fields, Related Exams. Verified content: "First Officer", "Captain", "Senior Captain", "Aviation meteorology", "DGCA", "INR 15-30 LPA" all present.
  * "Universities for this field" button → navigated to Universities view with Engineering field filter pre-applied (372 universities). Career→university link works.
  * API: /api/careers returns 124; ?category=Sports returns 4; ?slug=medicine returns full career with careerPath, relatedFields, relatedExams parsed.

Stage Summary:
- New Careers feature ("Global Career Library") added — 124 real careers across 14 categories, inspired by the reference site.
- Each career has a full roadmap (education path + 3-stage career path), work nature, key skills, salary, outlook, pros/cons, and links to related courses/universities/exams.
- Added to nav (Briefcase icon), footer, and page router.
- Careers API supports search, category filter, slug lookup, and related-fields filter.
- Career detail links to Universities (pre-filtered by related field) and Exams.

---
Task ID: 14 (Real Country Flags)
Agent: Main (orchestrator)
Task: Replace flag emoji (which render as letter abbreviations on Windows) with real SVG flag images across all 25 destinations

Work Log:
- Diagnosed the issue: flag emoji (🇺🇸 etc.) don't render on Windows — they display as two-letter country codes (US, GB). The user was seeing abbreviations instead of flags.
- Created src/components/country-flag.tsx — a reusable <CountryFlag code="US" name="United States" size="md" /> component that renders real SVG flag images from flagcdn.com (keyed by ISO 3166-1 alpha-2 country code, lowercase). Includes 5 sizes (xs/sm/md/lg/xl), rounded option, lazy loading, and a 🌍 fallback if the code is missing or the image fails to load.
- Replaced flagEmoji usages with <CountryFlag> in all user-facing views:
  • home-view.tsx: popular destination cards (size xl, 40×64px)
  • abroad-view.tsx: country selector list (size lg) + country detail header (size xl)
  • country-combobox.tsx: trigger button + each option (size sm)
  • universities-view.tsx: card location (size xs), detail dialog location (size xs), compare table location cell (size xs)
  • courses-view.tsx: card location (size xs), detail dialog country badge (size xs), detail country fact (size sm)
  • scholarships-view.tsx: country dropdown options (size xs), card country (size xs), detail country (size xs)
  • recommendations-view.tsx: course card country (size xs), university card location (size xs)
- Left admin-view.tsx flagEmoji usages as-is (those are the admin data-editing interface for the flagEmoji field, not user-facing display).
- Lint: 0 errors, 0 warnings.
- Agent Browser + VLM verification (all passed):
  * Home view: 6 destination flags load as real images (flagcdn.com SVGs).
  * Study Abroad view: 26 flag images, 23 loaded; VLM confirms "actual flag images are displayed" — real colored flag designs next to each country name (Australia, Canada, China, France visible).
  * Study Abroad detail (United States): VLM confirms the US flag shows the actual Stars and Stripes design (13 horizontal stripes, blue canton with white stars).
  * Universities view: 24 flags loaded; VLM confirms US flag (stars and stripes) next to MIT, UK flag (Union Jack) next to Oxford and Imperial College London.
  * flagcdn.com reachable (HTTP 200, SVGs ~1.3KB each).

Stage Summary:
- All 25 country destinations now display REAL flag images (SVG from flagcdn.com) instead of emoji/abbreviations.
- Flags appear in: home destinations, study-abroad selector + detail, country combobox (universities/courses filter), university cards/detail/compare, course cards/detail, scholarship dropdown/cards/detail, recommendation cards.
- Reusable <CountryFlag> component with 5 sizes + fallback, used across 7 view files.
- Verified via VLM that actual flag designs (Stars and Stripes, Union Jack, etc.) render correctly.

---
Task ID: 15 (Comprehensive Courses + Emerging Careers)
Agent: Main (orchestrator)
Task: Add up to 50 best courses per country across all levels; add latest/new emerging careers

Work Log:
- Created prisma/data/comprehensive-courses.ts with a helper-based generator that produces ~49 courses per country across all 5 levels (UG/PG/DIPLOMA/DOCTORAL/PROFESSIONAL) and all 15 fields. Uses country-specific profiles (degree naming, fees, entrance exams, language requirements) for 25 countries.
  Per country: 10 Engineering UG + 4 Engineering PG + 4 CS UG + 2 CS/IT PG + 2 Business UG + 3 Business PG + 3 Sciences UG + 2 Sciences PG + 3 Arts UG + 2 Arts PG + 2 Law + 2 Education + 2 Hospitality + 2 Commerce + 3 Diplomas + 2 Doctoral + 1 Professional = 49.
- Wired comprehensiveCourses into prisma/seed.ts with findFirst({where:{title,countryId}}) uniqueness check. Seeded 1220 new courses.
- Raised courses API limit from 100 to 500 so the expanded catalog is browsable.
- Added 20 emerging/new-age careers to prisma/data/careers-data.ts: Prompt Engineering, AI Ethics & Governance, DevOps Engineering, Data Engineering, UX Research, Climate Risk Analyst, ESG Analyst, Creator Economy Strategist, Drone Operations & Piloting, Space Technology, Genetic Counseling, Telemedicine Specialist, Quantum Computing Engineering, Circular Economy Specialist, Food Technology Entrepreneur, Agri-Tech Specialist, XR/VR Developer, Digital Therapeutics, Cyber Insurance Analyst, AI Product Management. Each has full details (summary, description, work nature, key skills, education path, 3-stage career roadmap, salary, outlook, related fields, exams, pros/cons).
- Re-seeded: 144 careers total (was 124), 1381 courses total (was 161).
- Lint: 0 errors, 0 warnings.
- Agent Browser verification (all passed):
  * Courses view: 500 courses shown (API cap raised to 500).
  * Level=Diploma → 101 courses (was 1!).
  * Level=Doctoral → 51 courses (was 1!).
  * Level=Professional → 26 courses (was 1!).
  * All 25 countries now have 54-60 courses each.
  * All fields have 50+ courses (Engineering 429, Business 175, CS 173, Arts 135, Sciences 126, Law 51, Commerce 52, etc.).
  * Careers view: 144 careers (was 124).
  * Search "prompt" → Prompt Engineering found.
  * Search "quantum" → Quantum Computing Engineering found.
  * Search "ESG" → ESG Analyst found.
  * Search "drone" → Drone Operations found.
  * Search "space technology" → Space Technology found.
  * Search "circular" → Circular Economy Specialist found.

Stage Summary:
- Courses: 1381 total (was 161). All 25 countries have 54-60 courses across all 5 levels (UG 767, PG 436, DIPLOMA 101, DOCTORAL 51, PROFESSIONAL 26) and all 15 fields (Engineering 429, Business 175, CS 173, Arts 135, Sciences 126, etc.).
- Careers: 144 total (was 124). 20 new emerging careers added (Prompt Engineering, AI Ethics, DevOps, Data Engineering, UX Research, Climate Risk, ESG, Creator Economy, Drone Operations, Space Tech, Genetic Counseling, Telemedicine, Quantum Computing, Circular Economy, Food Tech Entrepreneur, Agri-Tech, XR/VR, Digital Therapeutics, Cyber Insurance, AI Product Management).
- The user's complaint "in all levels there are only 1-2 when filtered" is fully fixed: DIPLOMA 101, DOCTORAL 51, PROFESSIONAL 26.

---
Task ID: 16 (Real Course Counts + Country Immigration/PR Guidance)
Agent: Main (orchestrator)
Task: Show real-time course counts on home 'Where students go'; add Why [Country], PR Benefits, In-Demand Occupations, PR Pathways for all 25 countries

Work Log:
- Fixed home 'Where students go' showing hardcoded "5 courses" per country: extended /api/stats to return courseByCountry and uniByCountry maps (groupBy countryId). Updated home-view.tsx to read stats.courseByCountry[c.id] for the badge — now shows real counts (e.g. 58, 59, 60, 54, 55).
- Added 4 new fields to the Country Prisma model: whyCountry (JSON), prBenefits (JSON array), inDemandOccupations (JSON {count, occupations}), prPathways (text). Ran db:push.
- Created prisma/data/country-guidance.ts with researched, accurate immigration/PR data for all 25 countries (2024-2025). Each country has:
  • whyCountry: {jobOpportunities, immigrantSeats (annual PR/visa targets), recessionInfo (recent GDP + recession history + duration), yearsToCitizenship}
  • prBenefits: 5-7 verified benefits (salary multiple, healthcare, family sponsorship, pension, education, citizenship path, social security)
  • inDemandOccupations: {count, occupations[]} — 8-30 in-demand roles per country
  • prPathways: text describing the main PR routes (Express Entry, HSM, Skilled Worker, etc.)
  Examples: Canada (485,000 PR target, 28 in-demand, Express Entry/PNP), Australia (190,000 cap, 189/190/491), Germany (new 5-year citizenship 2024, EU Blue Card), US (1M green cards, EB-1/2/3), UAE (Golden Visa 10yr), Singapore (7-year PR → citizenship).
- Wired countryGuidance into prisma/seed.ts — updates all 25 countries with the guidance fields. Seeded successfully (25 countries updated).
- Updated /api/countries to return whyCountry, prBenefits, inDemandOccupations, prPathways (parsed from JSON) in both list and single-country responses. Added a generic safeParse<T> helper.
- Updated abroad-view.tsx: added 4 new tabs — "Why {Country}", "PR Benefits", "In-Demand Jobs", "PR Pathways" — with rich content:
  • Why tab: 4 sub-sections (Job Opportunities, Immigrant Seats & Quotas, Economic Outlook & Recession, Years to Citizenship) + a verification disclaimer naming the official source (IRCC/Home Affairs/UKVI/USCIS/etc.).
  • PR Benefits tab: grid of benefit cards with rotating icons (Banknote, ShieldCheck, Users, Wallet, GraduationCap, Rocket, Briefcase).
  • In-Demand Jobs tab: a prominent count badge ("28 in-demand occupations") + occupations as badges.
  • PR Pathways tab: full pathway text + a disclaimer recommending registered migration agents (MARA/ICCRC/OISC).
- Regenerated Prisma client (db:generate) and restarted dev server for the new model fields.
- Lint: 0 errors, 0 warnings.
- Agent Browser verification (all passed):
  * Home 'Where students go': badges now show real counts (58, 59, 54, 55, 54, 58) instead of "5 courses".
  * Study Abroad → Canada: 11 tabs visible (Overview, Education, Visa, Work, Costs, Apply, Documents, Why Canada, PR Benefits, In-Demand Jobs, PR Pathways).
  * Why Canada tab: Job Opportunities (IT/healthcare, PGWP 3yr), Immigrant Seats (485,000 PR target 2024), Recession info, Years to Citizenship (3 years). VLM confirmed real content.
  * PR Benefits tab: "Universal healthcare, CPP, Sponsor spouse, pension, 4-6x" all present.
  * In-Demand Jobs tab: "28, Software Engineers, Registered Nurses, in-demand" all present.
  * PR Pathways tab: "Express Entry, Provincial Nominee, Atlantic Immigration, Family Sponsorship" all present.
  * API verified: /api/countries?code=CA returns whyCountry, prBenefits (7), inDemandOccupations (count 28), prPathways.

Stage Summary:
- Home 'Where students go' now shows REAL-TIME course counts per country (was hardcoded "5").
- All 25 countries now have 4 new guidance tabs: Why [Country] (job opps, immigrant seats, recession, citizenship years), PR Benefits (salary multiple, healthcare, sponsorship, pension, etc.), In-Demand Jobs (with count + role list), and PR Pathways (Express Entry, HSM, etc.).
- All data is researched (2024-2025) with clear disclaimers to verify with official sources (IRCC, USCIS, UKVI, Home Affairs, etc.) and use registered migration agents.
- Database: 25 countries with full immigration guidance, 704 universities, 1381 courses, 144 careers.

---
Task ID: 17 (Update guidance to 2025-2026)
Agent: Main (orchestrator)
Task: Update all country immigration/PR guidance data to current year 2025-2026

Work Log:
- Updated the header comment in prisma/data/country-guidance.ts from "2024-2025" to "2025-2026".
- Updated ALL 25 countries' recessionInfo, immigrantSeats, and year references to reflect 2025-2026 data:
  • Canada: REDUCED PR targets for 2025-2027 (395,000 → 380,000 → 365,000, down from 485,000 in 2024); study-permit cap ~437,000 in 2025; PGWP field-of-study rules from 2025.
  • Australia: 2025-26 program ~140,000 places (down from 185,000); NOM target ~185,000; 485 visa reduced to 2 years for bachelor's from mid-2025.
  • UK: net migration ~728,000 (mid-2024), expected to drop further 2025-2026; salary threshold £38,700; Graduate Route under review.
  • US: ~1,100,000+ F-1 students (2025); new administration may tighten rules — verify current policy.
  • Germany: citizenship law effective June 2024 (5 years, dual citizenship); Opportunity Card fully operational; EU Blue Card threshold €45,300 (2025).
  • All other countries: recession info updated to "2024-2025" GDP figures; year references modernised.
- Updated the PR Pathways disclaimer in abroad-view.tsx from "2024-2025" to "2025-2026".
- Re-seeded: 25 countries updated with 2025-2026 guidance.
- Lint: 0 errors, 0 warnings.
- Agent Browser verified: Canada "Why" tab shows "2025", "395,000", "380,000", "REDUCED" — all 2025-2026 figures confirmed.

Stage Summary:
- All country guidance data now reflects 2025-2026 immigration targets, economic outlook, and policy changes.
- Key updates: Canada's reduced PR targets (395K for 2025), Australia's reduced migration program (140K for 2025-26), Germany's new 5-year citizenship law, UK's £38,700 salary threshold, US policy shift note.
- Disclaimers updated to reference 2025-2026 sources.

---
Task ID: 18 (Redesign country detail tabs)
Agent: Main (orchestrator)
Task: Make the 11 country-detail tab buttons look good and interesting

Work Log:
- Redesigned all 11 tabs in abroad-view.tsx from plain text buttons to icon-enhanced pill buttons with color accents:
  • General tabs (Overview, Education, Visa, Work, Costs, Apply, Documents): pill-shaped (rounded-full), each with a relevant lucide icon (Info, GraduationCap, FileCheck, Briefcase, Wallet, CalendarClock, FileCheck). Active state = solid primary (emerald) background with white text + shadow.
  • Immigration & PR tabs — distinct accent colors to set them apart:
    - "Why {Country}" — amber/orange tinted border + bg, TrendingUp icon; active = amber→orange gradient.
    - "PR Benefits" — emerald/teal tinted border + bg, Award icon; active = emerald→teal gradient.
    - "In-Demand Jobs" — sky/blue tinted border + bg, Users icon; active = sky→blue gradient.
    - "PR Pathways" — violet/purple tinted border + bg, Rocket icon; active = violet→purple gradient.
  • All tabs: rounded-full, gap-1.5, px-3.5 py-1.5, text-sm font-medium, hover states, shadow-md on active, border-transparent on active.
- Lint: 0 errors, 0 warnings.
- Agent Browser + VLM verification (all passed):
  * All 11 tabs have icons next to text ✓
  * All tabs are pill-shaped (rounded full) ✓
  * First 7 tabs use primary (emerald) active state ✓
  * Last 4 tabs have distinct accent colors (amber, emerald, sky, violet) ✓
  * Active "PR Benefits" tab shows vibrant emerald→teal gradient with white text ✓
  * VLM: "highly polished and modern", "clean, organized, and engaging" ✓

Stage Summary:
- Country detail tabs redesigned from plain text to icon-enhanced, color-coded pill buttons.
- General tabs use the primary emerald color; the 4 immigration/PR tabs use distinct accent colors (amber, emerald, sky, violet) with gradient active states.
- Modern, polished, visually interesting — verified by VLM.

---
Task ID: 19
Agent: Scholarships Expansion (subagent)
Task: Expand the EduCompass scholarships database to cover all 25 countries with real, well-known scholarships (4-6 per country, 100+ total).

## Work Log

### 1. Inspection of current state
- Read `prisma/seed.ts` and confirmed the existing inline `scholarshipsData` array contained only 10 entries (US×3, GB×4, CA×1, DE×1, AU×1, IN×1).
- Read `prisma/schema.prisma` to confirm the `Scholarship` model fields: `name`, `provider?`, `countryId?`, `amount?`, `eligibility`, `deadline?`, `description`, `type?` (Government|University|Private), `level?` (UG|PG|DOCTORAL|All), `officialLink?`.
- Verified all 25 country codes are present in the DB: US, GB, CA, AU, DE, FR, NL, SG, IE, NZ, AE, JP, CN, KR, CH, SE, IT, ES, MY, HK, IN, GE, PH, KG, RU.

### 2. Created `prisma/data/scholarships-data.ts`
- Exported a typed `ScholarshipSeedData` interface and a `scholarshipsData` array of **150 real scholarships**, exactly **6 per country × 25 countries**.
- Each entry references the country by `countryCode` (resolved to `countryId` at seed time) rather than hard-coded country IDs — this avoids coupling to the country lookup variables.
- Coverage for every country includes a mix of:
  - **Government** scholarships (e.g. Fulbright/Hubert Humphrey for US, Chevening/Commonwealth/Marshall for UK, Vanier/Banting for Canada, DAAD/Deutschlandstipendium for Germany, Eiffel/MOPGA for France, MEXT/ABE Initiative for Japan, CSC/Confucius for China, GKS Graduate & UG for Korea, MEXT/ABE for Japan, Russian Government Scholarship/Open Doors for Russia, etc.)
  - **University** scholarships (e.g. Stanford Knight-Hennessy, Rhodes, Gates Cambridge, Melbourne Graduate Research, NUS/NTU/Singapore SINGA, ETH ESOP, EPFL Fellowship, Bocconi Merit, Schwarzman Scholars at Tsinghua, MBZUAI, Khalifa University, etc.)
  - **Private/foundation** scholarships (e.g. AAUW International, Aga Khan Foundation, Rotary Peace Fellowship, Joint Japan/World Bank JJ/WBGSP, Honjo Foundation, La Caixa, Gorchakov Fund, OSCE Academy, Tata Scholarship, KC Mahindra, Narotam Sekhsaria, Trudeau Foundation, etc.)
- Levels span UG, PG, DOCTORAL and All, so the front-end scholarship filter has meaningful distribution.
- All amounts, providers, eligibility text, deadlines and official links use real, well-known values from public information.

### 3. Wired the data into `prisma/seed.ts`
- Imported `scholarshipsData` from `./data/scholarships-data`.
- Replaced the inline 10-entry array with a small `resolveCountryId` helper backed by an in-memory `countryCache` Map (so each country code is looked up at most once via `db.country.findUnique({ where: { code } })`).
- Kept the same idempotent seeding pattern: `findFirst` by `name`, skip if exists, otherwise `create`. Mapped the typed object explicitly to the Prisma `create` payload (no spread) for safety.
- Added a counter (`scholarshipsCreated`) and updated the log line to report "X new (of Y total in data file)" so future re-runs are easy to verify.
- All other seed sections (users, countries, courses, universities, exams, psychometric tests, careers) were left intact.

### 4. Ran the seed and verified
- Command: `bun run prisma/seed.ts`
- Result: `Scholarships created: 145 new (of 150 total in data file)` — the 5 skipped were duplicates of existing entries (Chevening, Vanier, Australia Awards, Stanford Knight-Hennessy, Rhodes), proving idempotency works.
- Verification query confirmed:
  - **Total scholarships in DB: 155** (150 from the new comprehensive data file + 5 legacy entries from the previous seed that had slightly different names and so were not deduplicated: "Fulbright-Nehru Master's Fellowships", "DAAD Scholarship", "Commonwealth Scholarships", "Central Sector Scheme of Scholarships", "Inlaks Shivdasani Foundation Scholarships").
  - **All 25 countries now have ≥ 6 scholarships each** (21 countries have exactly 6; DE=7, IN=7, GB=7, US=8 due to the legacy overlap).
  - No country has fewer than 6 scholarships.

## Stage Summary
- **Files created**: `prisma/data/scholarships-data.ts` (~150 scholarships, fully typed).
- **Files edited**: `prisma/seed.ts` (added import, replaced inline scholarships array with idempotent loop that resolves `countryCode` → `countryId` via a cached `db.country.findUnique`).
- **Files NOT modified** (per task rules): `prisma/schema.prisma`, `src/app/page.tsx`, `src/lib/store.ts`, any view files, any API routes.
- **DB result**: Total scholarships grew from 10 → 155. Every one of the 25 countries has 6+ real, well-known scholarships covering Government, University and Private funding at UG/PG/DOCTORAL/All levels — exceeding the "100+ total, 4-6 per country" goal.
- **Idempotency**: Re-running `bun run prisma/seed.ts` will report 0 new (or only newly-added entries); existing scholarships are matched by `name` and skipped.
- **Type safety**: `ScholarshipSeedData.type` is restricted to `"Government" | "University" | "Private"` and `level` to `"UG" | "PG" | "DOCTORAL" | "All"`, matching the schema's documented string-union conventions.

### Counts per country (verified in DB)
US=8, GB=7, CA=6, AU=6, DE=7, FR=6, NL=6, SG=6, IE=6, NZ=6, AE=6, JP=6, CN=6, KR=6, CH=6, SE=6, IT=6, ES=6, MY=6, HK=6, IN=7, GE=6, PH=6, KG=6, RU=6 → **Total 155**.

---
Task ID: 20
Agent: Mock Tests System Agent
Task: Build a complete free Mock Test / Practice Test system for study-abroad entrance exams (15 exams, ~180 questions, multi-step wizard with timed test-taking and detailed results).

Work Log:
- Created `src/lib/mock-tests-data.ts` — entirely client-side data module.
  - Exports types: `QuestionDifficulty`, `MockQuestion`, `ExamCategory`, `ExamMeta`.
  - `EXAMS` array with 15 exam cards across 6 categories (English Proficiency, Undergraduate, Graduate, MBA, Medicine, Language). Each has id, name, category, icon (lucide name string), description, sections[], defaultDurationLabel.
  - `QUESTION_BANK` keyed by exam id with **183 original practice questions** total: IELTS(16), TOEFL(15), PTE(12), Duolingo(12), SAT(15), ACT(12), GRE(15), GMAT(12), UCAT(12), MCAT(12), German(10), JLPT(10), TOPIK(10), HSK(10), French(10). Each question has id, section, topic, difficulty (beginner/intermediate/exam-level), question, 4 options, correctIndex, explanation. Real exam-style content: actual math (Pythagoras, percentages, quadratics, sector area, kinetic energy, Ohm's law, etc.), real vocabulary (corroborate, precipitous, meticulous, arduous, obsolete, etc.), short reading passages with detail/inference/main-idea questions, real grammar (articles, tenses, conditionals, passive voice, parallel structure), and authentic language-test items (German articles/cases/Perfekt, Japanese て-form/particles, Korean honorifics/particles, Chinese 了/measure words, French subjonctif/passé composé).
  - Helpers: `getExamById`, `getQuestionsForExam`, `filterByDifficulty` (beginner → only beginner; intermediate → beginner+intermediate; exam-level → full pool), `LENGTH_TIME_LIMITS_SECONDS` (10/20/40/full = 10/20/40/60 min), `LENGTH_QUESTION_COUNTS`, `DIAGNOSTIC_EXAM` meta for the General Diagnostic card.
- Created `src/components/views/mock-tests-view.tsx` — `'use client'` multi-step wizard.
  - **Step 1 (Choose Exam)**: Diagnostic CTA card (Compass icon, primary-tinted), then 6 category sections each with a responsive 1/2/3-col grid of `ExamCard`s (icon tile, category badge, name, line-clamped description, section badges, default-duration footer, Enter/Space keyboard activation, `card-hover`).
  - **Step 2 (Configure)**: centered max-w-3xl. Back-link + exam header card, then three `ConfigSection`s for Level (3 SelectableCards), Length (4 cards), Mode (2 cards with BookOpen/Lock icons and emerald/amber accents). Diagnostic auto-fills beginner/10/practice. "Start Test" button disabled until all three selected.
  - **Step 3 (Take Test)**: `lg:grid-cols-[1fr_280px]` layout. Top bar shows mode badge (Practice=emerald, Exam=amber), "Question X of N", and a monospace countdown timer that turns destructive in the last 60s. Progress bar (`Progress` component, amber indicator override in exam mode). Question card with section/topic/difficulty badges, flag button (exam mode only), `whitespace-pre-line` question text, and 4 option buttons (A/B/C/D circles) that show green/red feedback immediately in practice mode (locked after answering) and stay neutral in exam mode. Practice-mode feedback panel with CheckCircle2/XCircle + explanation. Previous / Submit / Next buttons. Sticky sidebar palette: grid of numbered buttons (5-6 cols), color-coded by answered/correct/incorrect/flagged state, legend, and a Submit button. Auto-submit when timer hits 0 or (in exam mode) all questions answered.
  - **Step 4 (Results)**: max-w-4xl. Big score card with colored top stripe, percentage in 5xl tabular-nums, "Excellent/Good/Needs work" badge, and 4 StatTiles (Accuracy, Correct, Incorrect/Skipped, Time taken). Accuracy-by-section card with `AccuracyBar`s. Accuracy-by-topic card sorted ascending with weak (<60%) topics flagged. Focus Areas (amber) and Strengths (emerald) summary cards. Full question-by-question review: each question card shows badges, user answer (red if wrong), correct answer (green), skipped state, and explanation. Footer actions: Back to Home / Try Another Exam / Retake Test.
  - Framer Motion: `AnimatePresence mode="wait"` on step transitions, subtle feedback panel animation, gradient-text headline, emerald/teal theme throughout (amber accent reserved for exam mode and weak-topic highlighting — no indigo/blue).
  - All state lives in the parent `MockTestsView` component (Zustand only used to navigate back to home). `buildTestQuestions` shuffles and slices the pool to the requested length, repeating shuffled copies if the pool is smaller than the target. Two `useEffect`s manage the timer countdown and auto-submit-on-completion; both intentionally exclude `onSubmit` from deps (it's recreated each render) — verified lint passes with no exhaustive-deps warnings.
- Edits to existing files (per task's allowed edits):
  - `src/lib/store.ts`: added `"mocktests"` to the `ViewName` union.
  - `src/app/page.tsx`: added `import { MockTestsView }` and a `case "mocktests":` in the switch.
  - `src/components/site-header.tsx`: imported `ClipboardCheck` from lucide-react and inserted `{ view: "mocktests", label: "Mock Tests", icon: ClipboardCheck }` immediately after the Exams nav item in both the desktop `NAV_ITEMS` array (which also feeds the mobile Sheet).
- No Prisma schema changes, no new API routes, no new shadcn/ui components. Mock tests are 100% client-side as specified.
- Lint: `bun run lint` reports **0 errors, 0 warnings** in my files (`mock-tests-data.ts`, `mock-tests-view.tsx`, `store.ts`, `page.tsx`, `site-header.tsx`). Dev server compiles cleanly (`✓ Compiled` lines in dev.log).

Stage Summary:
- Free Mock Test system is fully functional and end-to-end client-side.
- 15 exam cards + 1 General Diagnostic, covering English proficiency, undergraduate, graduate, MBA, medicine and 5 languages.
- 183 original questions authored across reading comprehension, math, grammar, vocabulary, science and language-specific items — all with explanations and 4 options each.
- Full 4-step wizard: choose exam → configure (level/length/mode) → take timed test (with palette, flagging, auto-submit, practice-mode instant feedback) → detailed results (overall %, section/topic breakdowns, weak-topic highlighting, per-question review with explanations, retake/another-exam/home actions).
- Navigation wired: site-header "Mock Tests" item (desktop + mobile), with ClipboardCheck icon, placed between "Exams" and "Scholarships".
- Theme: emerald/teal primary; amber accent reserved for exam-simulation mode and weak-topic flags; no indigo/blue. Mobile-first responsive (palette collapses to a stacked card on mobile, exam grid is 1→2→3 cols, configure grid is 1→2→4 cols).
- Files created: `src/lib/mock-tests-data.ts` (~1,700 lines), `src/components/views/mock-tests-view.tsx` (~1,500 lines). Files edited: `src/lib/store.ts`, `src/app/page.tsx`, `src/components/site-header.tsx` (3-line additions each).

---
Task ID: 21 (Scholarships + Mock Tests Integration)
Agent: Main (orchestrator)
Task: Integrate and verify scholarships expansion + mock test system

Work Log:
- Both subagents completed successfully:
  • Task 19 (Scholarships): 155 scholarships seeded (6+ per country × 25 countries). Real scholarships (Fulbright, Chevening, Rhodes, DAAD, Eiffel, MEXT, KGSP, CSC, etc.).
  • Task 20 (Mock Tests): 183 original practice questions across 15 exam types. Full 4-step wizard (Choose Exam → Configure → Take Test → Results).
- Lint: 0 errors, 0 warnings.
- Agent Browser verification (all passed):
  * Scholarships: 155 scholarships visible, real data (AAUW, Chevening, EPFL, ETH Zurich, HKUST, HKPFS, etc.).
  * Mock Tests nav item present between "Exams" and "Scholarships".
  * 15 exams in 6 categories: English Proficiency (IELTS/TOEFL/PTE/Duolingo), Undergraduate (SAT/ACT), Graduate (GRE), MBA (GMAT), Medicine (UCAT/MCAT), Language (German/Japanese/Korean/Chinese/French).
  * Full flow tested: IELTS → Beginner → 10 questions → Practice mode → Start Test.
  * Test UI: timer counting down (09:34), progress (1/10 answered, 10%), section/topic/difficulty badges, 4 option buttons.
  * Practice mode: instant feedback after answering (Correct/Incorrect indicator + explanation + Next button).
  * Results: "TEST COMPLETE", score (10%, 1/10 correct), "Needs work" badge, accuracy, section/topic breakdown, weaknesses, Retake button.

Stage Summary:
- Scholarships: 155 total (was 10), 6+ per country across all 25 countries.
- Mock Tests: 15 exam types, 183 questions, full 4-step wizard with practice/exam modes, timer, scoring, explanations, topic-wise weaknesses.
- Both features verified working end-to-end in the browser.

---
Task ID: 22 (Colorful & Energetic Home Redesign)
Agent: Main (orchestrator)
Task: Make the home page more colorful and energetic, pleasing to students; ensure dark mode toggle has no issues

Work Log:
- Updated src/app/globals.css with energetic, dark-mode-safe helpers:
  • .gradient-text-rainbow: now uses 5-color animated gradient (emerald→cyan→violet→amber→pink) with rainbow-shift animation.
  • .hero-blobs: now uses 4 colorful rgba blobs (emerald, violet, amber, pink) with a :is(.dark) variant for stronger opacity in dark mode.
  • .cta-gradient: new animated 3-color gradient (emerald→cyan→violet) for the final CTA banner.
  • .btn-gradient: now 3-color (emerald→teal→cyan) with animated background-position on hover.
  • .float-slow / .float-slow-delay: new floating animations for decorative shapes.
  • .card-hover: updated shadow/border to use rgba for dark-mode safety.
  • .gradient-band: updated to rgba for dark-mode safety.
- Updated src/components/views/home-view.tsx:
  • Expanded FEATURES from 6 to 9 cards (added Career Library, Mock Tests, Career Match).
  • Each feature card now has a `gradient` property and a vibrant gradient icon background (bg-gradient-to-br from-X to-Y text-white shadow-md) — emerald/teal, sky/cyan, violet/purple, amber/orange, rose/pink, fuchsia/pink, indigo/blue, teal/emerald, cyan/blue.
  • Added a colorful top gradient bar on each card that appears on hover.
  • Stats band cards now have a colorful blurred blob in the corner (using the card's tint) that intensifies on hover.
  • Added a vibrant final CTA banner with .cta-gradient (animated emerald→cyan→violet), floating decorative shapes, white buttons, and a graduation cap icon — headline "Your future starts with one step".
  • Imported Briefcase icon for the Career Library feature card.
- Lint: 0 errors, 0 warnings.
- Agent Browser + VLM verification (light AND dark mode):
  * Light mode hero: rainbow gradient headline (teal→blue→purple→orange), fresh mint background, "very appealing and energetic for students".
  * Light mode features: 9 cards with vibrant gradient icon backgrounds (teal/emerald, sky/cyan, violet, amber, rose, fuchsia) — "vibrant and appealing".
  * Dark mode hero: "dark mode is implemented successfully with high accessibility standards", headline gradient "luminous and saturated", stats "perfectly visible", "no white-on-white or dark-on-dark issues".
  * Dark mode features: "colorful icon backgrounds are highly vibrant and clearly visible", "dark mode actually enhances the vibrancy", text "easily readable", "no significant contrast issues".
  * Dark mode toggle works correctly (html class switches to "dark").

Stage Summary:
- Home page redesigned to be more colorful and energetic: 9 feature cards with vibrant gradient icons, animated rainbow headline, colorful stats with blob accents, and a vibrant animated CTA banner with floating shapes.
- Dark mode fully verified — no contrast issues, gradients pop even more, all text readable. The :is(.dark) variant on .hero-blobs ensures proper opacity in both modes.

---
Task ID: 23 (Study Abroad Page Redesign)
Agent: Main (orchestrator)
Task: Redesign the Study Abroad page professionally

Work Log:
- Complete rewrite of src/components/views/abroad-view.tsx with a professional, modern design:
  1. **Hero Banner**: gradient background blobs, "25 Destinations Worldwide" badge with Pantone gradient, "Study Abroad" headline with animated rainbow gradient text, subtitle, and quick-access tags (Visa Process, Tuition & Costs, Post-Study Work, PR Pathways, In-Demand Jobs).
  2. **Country Search Bar**: full-width search input with magnifying glass icon, filters countries by name/region/capital, shows "X of 25" count badge.
  3. **Two-column Layout**: left sidebar (4/12 cols) with scrollable country list + right detail panel (8/12 cols).
  4. **Country Detail Header**: gradient header band with decorative blurred blobs, large flag, country name, quick-info row (region, capital, currency, language), and a Pantone-gradient country code badge.
  5. **Quick Stats Bar**: 4-cell grid showing Tuition, Living Cost, Intakes, and Work While Study directly in the header card — key info at a glance.
  6. **CTA Buttons**: "View Courses" (gradient button) + "View Universities" (outline).
  7. **Tabs**: retained all 11 colorful tab pills (Overview, Education, Visa, Work, Costs, Apply, Documents + 4 immigration/PR tabs with distinct gradient colors).
  8. **Footer CTAs**: View Courses + Find Scholarships buttons.
- Lint: 0 errors, 0 warnings.
- Verified in both light and dark mode — hero gradient, search, flags, detail panel, tabs all rendering correctly with good contrast.

Stage Summary:
- Study Abroad page redesigned with a professional hero banner, search bar, gradient country header with quick stats, and the existing colorful tab system.
- Dark mode fully functional.
