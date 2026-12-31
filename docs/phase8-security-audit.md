# Phase 8 — Security Audit (EduCompass)

Scope: full codebase audit at `phase-8-enterprise-production` (= Phase 6 tip `dc388d0` + Phase 8 commits).
Method: code review of auth/session/tenant-guard/API surfaces, live cross-tenant attack-matrix suites, new Phase 8 HTTP/DB tests.

## Verified sound (no change required)

| Area | Evidence |
| --- | --- |
| Password storage | PBKDF2-SHA512, 100k iterations, per-user random salt, `timingSafeEqual` compare (`src/lib/password.ts`) |
| Session | NextAuth JWT, httpOnly/SameSite cookie, tenant identity NEVER taken from the JWT — every guard re-resolves memberships from DB |
| Tenant isolation | `requireInstitutionAccess` → institution ACTIVE → ACTIVE membership → role rank → permission; `assertRecordTenant` anti-IDOR on every `[id]` route; P2 e2e 42/42 attack matrix green |
| Cross-tenant IDOR | changing institution/user/student/application/document ids in URLs cannot expose another tenant's data (P2 c1–c8 + P3 A–I + P5 billing-IDOR suites) |
| Super Admin | two explicit operator paths only (`isSuperAdmin` flag via script, `SUPER_ADMIN_EMAILS` allowlist); legacy `ADMIN` role gains nothing on tenant surface (P3 suite) |
| Webhooks | raw-body HMAC (Razorpay/Stripe), 300s Stripe replay tolerance, `(provider, eventId)` idempotency, signature failures audited |
| Document downloads | permission + assigned-scope check, `DocumentAccessLog` audit, `nosniff`, `Cache-Control: private, no-store`, no public URLs (private storage root) |
| SQL injection | Prisma parameterised queries throughout; raw SQL limited to GUC `set_config` with quote-escaped UUIDs |
| Module enforcement | server-side `guardModuleApi` returns 403 `MODULE_DISABLED` (P5 e2e: 403 with plan reason) |

## Gaps found and FIXED in Phase 8

1. **Hardcoded `NEXTAUTH_SECRET` fallback applied in production** → `src/lib/auth.ts` now throws at production *runtime* without `NEXTAUTH_SECRET` (build phase uses a neutral placeholder that never signs tokens).
2. **No security response headers** → new `src/middleware.ts`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, HSTS on HTTPS, `x-request-id` correlation. Verified by test.
3. **No password reset path at all** → admin-initiated reset (`POST /api/super-admin/users/[id]/reset-password`): 24-byte one-time temporary password shown once, audited; old password invalidated. Self-service email reset requires an email provider (outstanding).
4. **Signup weaknesses** → min password 8 chars (was 6), email format validation, per-IP throttle 12/min using the rightmost (edge-set) XFF value; loopback exempt for local e2e, throttle itself exercised via pseudo-IP test.
5. **In-process rate limiter** (per-instance memory) — still true; multi-instance deployments need a shared store (Redis/Upstash). Documented, not rebuilt.

## Outstanding (documented, not silently accepted)

- **No CSP** — the Phase 1 student SPA relies on inline scripts; enabling CSP requires an asset inventory. Track before public launch.
- **No login-attempt rate limit** — NextAuth `authorize` has no IP access; recommend adding a proxy-level limit or migrating to a custom login route.
- **Session maxAge 30 days** — consider shorter sessions + rotation for enterprise customers.
- **PBKDF2 100k iterations** — acceptable; argon2id would be stronger. Migration path documented.
- **Email verification absent** — signup trust model relies on throttling + institution invite flows until an email provider is configured.
- **supabase-seed.sql disables RLS** — legacy bootstrap file predates multi-tenancy; must not be run against the production DB (see RLS status doc).
- **typescript.ignoreBuildErrors stays true** — 10 pre-existing Phase 1 type errors (admin/exams 6, course-finder 4). Phase 8 added **zero** new errors (verified by `tsc --noEmit` count 10 before and after). Fixing the 10 is recommended follow-up work.

## Accessibility (§13) findings

- `html lang` ✓, shadcn sidebar landmarks ✓, emerald palette contrast ✓, responsive tables in operations views ✓.
- Fixed: skip-to-content links in both shells; `aria-label` on calendar prev/next buttons and website paragraph remove buttons; all new Phase 8 views ship with `role`/`aria-label`/`<caption>` and visible focus rings.
- WCAG 2.2 AA: foundations verified by static audit + targeted fixes; a full screen-reader (NVDA/VoiceOver) certification pass is recommended before launch and has NOT been performed in this phase.
