# Task ID: 2 — Courses & Universities Views Agent

## Task
Build API routes for courses, universities, and saved items, plus full UI for the Courses and Universities views (with filtering, search, detail dialogs, and save functionality).

## Work Log
- Read prior worklog and explored project structure (store, session, db, schema, existing API routes, shadcn/ui components, providers).
- Confirmed seeded DB has 15 courses, 12 universities, 6 countries — all with proper JSON string fields (`careerProspects`, `popularCourses`).
- Created 4 API route files under `src/app/api/`:
  - `courses/route.ts` — GET with `level`, `field`, `countryId`, `q` filters; includes `country` relation; parses `careerProspects` JSON → array.
  - `universities/route.ts` — GET with `countryId`, `q`, `sort` (ranking|name|year); sorts client-side to safely handle nulls; parses `popularCourses` JSON → array.
  - `saved/route.ts` — POST (upsert via unique `[userId, itemType, itemId]`) and DELETE; uses `requireUser()`; catches `UNAUTHORIZED` → 401.
  - `saved/list/route.ts` — GET; auth required; returns flat list of saved items.
- Replaced stub `src/components/views/courses-view.tsx` with full implementation:
  - Sticky filter Card (search with debounce, level/field/country Selects, Clear button).
  - Reads initial `params.countryId` from store via `useState` initializer (avoids the `react-hooks/set-state-in-effect` lint error).
  - Responsive 1/2/3-column grid of course cards with level Badge (secondary), field Badge (outline), country flag, duration/mode/avgFees icons, line-clamp-2 description, and a bookmark Save button in the corner.
  - Detail Dialog with quick-facts grid, overview, eligibility, career prospects badges, and Save/Unsave + "View Universities" + "Related Exams" actions.
  - Optimistic save/unsave via TanStack Query `useMutation` + `onMutate` cache update; rolls back on error.
  - Loading skeleton grid, empty state with reset, animated card entry via Framer Motion, login tip banner for guests.
- Replaced stub `src/components/views/universities-view.tsx` with full implementation:
  - Sticky filter Card (search with debounce, country Select, sort Select defaulting to ranking, Clear button).
  - Reads initial `params.countryId` from store via `useState` initializer.
  - Responsive grid of university cards with QS ranking badge (top-left), avatar with initials, name, location, type/established/acceptance badges, top-3 popular courses, tuition, and bookmark Save button.
  - Detail Dialog with avatar, QS ranking pill, quick-facts grid (established, tuition, acceptance, ranking, type, website link), about, admission requirements, popular courses badges, and Save/Unsave + "View Courses" + "Country Guide" actions.
  - Same optimistic save pattern; loading skeletons; empty state; Framer Motion entry; guest tip banner.
- Ran `bun run lint` — all 6 of my files pass with zero errors. Remaining 2 lint errors are in files outside my scope (`theme-toggle.tsx`, `dashboard-view.tsx`) and were pre-existing.

## Verification
- `GET /api/courses?level=UG` → 200, returns courses with parsed `careerProspects` arrays and embedded `country` objects.
- `GET /api/universities?sort=ranking` → 200, MIT (QS #1) returned first; `popularCourses` parsed.
- `GET /api/saved/list` (no auth) → 401 `{error:"Unauthorized"}`.
- `POST /api/saved` (no auth) → 401.
- `DELETE /api/saved` (no auth) → 401.
- Dev server (port 3000) compiles cleanly, no runtime errors.

## Files Created
- `src/app/api/courses/route.ts`
- `src/app/api/universities/route.ts`
- `src/app/api/saved/route.ts`
- `src/app/api/saved/list/route.ts`

## Files Edited
- `src/components/views/courses-view.tsx` (stub → full view)
- `src/components/views/universities-view.tsx` (stub → full view)

## Issues / Notes
- SQLite's Prisma `contains` filter is case-insensitive for ASCII (uses LIKE), so search works as expected without `mode: "insensitive"`.
- Sort with `nulls: 'last'` is not reliably supported on SQLite in all Prisma versions, so ranking/year sorts are done client-side with a `Number.MAX_SAFE_INTEGER` fallback for nulls.
- Pre-filter initialization uses a `useState` initializer reading `params.countryId` once at mount — safe because the page uses `key={view}` on the wrapping `motion.div`, so view components remount on navigation.
- Save mutation rolls back optimistic state on auth failure and opens the login dialog with a toast, matching the auth pattern.
- Did NOT touch any of the protected files (`page.tsx`, `store.ts`, `layout.tsx`, `globals.css`, `schema.prisma`, `providers.tsx`, `site-header.tsx`, `site-footer.tsx`, `auth-dialog.tsx`).
