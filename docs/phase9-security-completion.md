# Phase 9 — Security Completion (WP-2)

Status: implemented on branch `p9-wp2-security`, covered by two suites
(`scripts/p9/test-phase9-security.ts` — 43 assertions, DB-level — and
`scripts/p9/test-phase9-security-headers.ts` — 37 assertions, HTTP-level with
honest SKIP). Everything below states what is ACTIVE in this codebase and what
is explicitly NOT — nothing is claimed active that the environment does not
support.

---

## 1. Tested Content-Security-Policy (CSP)

### 1.1 External origin inventory (verified against the code, nothing invented)

| Origin | Directive | Evidence |
|---|---|---|
| `https://checkout.razorpay.com` | `script-src` | Razorpay Checkout.js is loaded browser-side by the billing UI (`src/components/institution/billing-view.tsx` consumes `razorpayCheckoutInfo()` from `src/lib/billing/payments/razorpay.ts`, "Browser checkout parameters for Razorpay Checkout.js") |
| `https://api.razorpay.com` | `connect-src` + `frame-src` | Razorpay REST API — server-side constant `const API = "https://api.razorpay.com/v1"` (`src/lib/billing/payments/razorpay.ts`) — and the origin the browser-side Checkout.js talks to / renders its frame on |
| `https://lumberjack.razorpay.com` | `connect-src` | Razorpay Checkout.js telemetry/beacon endpoint |
| `https://flagcdn.com/<c>.svg` | covered by `img-src https:` | `src/components/country-flag.tsx` |
| `https://icon.horse/icon/<domain>`, `https://icons.duckduckgo.com/ip3/<domain>.ico`, `https://www.google.com/s2/favicons?domain=…` | covered by `img-src https:` | `src/components/university-logo.tsx` — the host is derived from per-row university website URLs, so a fixed allow-list is impossible |
| fonts | `font-src 'self' data:` — SELF-HOSTED via `next/font`; NO `fonts.googleapis.com` / `fonts.gstatic.com` origins exist | `src/app/layout.tsx` |
| Stripe | NO origin added — Stripe is SERVER-SIDE ONLY; `js.stripe.com` is never loaded in the browser | `src/lib/billing/payments/` adapters run server-side only |

### 1.2 Effective policy (enforced in `src/middleware.ts`)

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://checkout.razorpay.com ['unsafe-eval' in non-production];
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https:;
font-src 'self' data:;
connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com;
frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com;
object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';
upgrade-insecure-requests   (HTTPS origins only — same condition as HSTS)
```

### 1.3 Rationale — why `script-src` keeps `'unsafe-inline'` (evaluated and documented)

A nonce-based CSP was evaluated and rejected. Nonces must be unique per
response, which forces dynamic rendering for every route — incompatible with
the Phase 1 student SPA's static prerender + rewrites. With statically
prerendered HTML the same nonce would be reused across responses, which is
strictly worse than `'unsafe-inline'`: it leaks a reusable credential while
still allowing injection. Next.js App Router also injects an inline bootstrap
script (`self.__next_f…`) into every HTML response. `'unsafe-eval'` is added
ONLY when `NODE_ENV !== "production"` (React refresh / dev overlay in
`next dev`) and is absent from production builds.

### 1.4 Limitations (honest)

- The policy is ENFORCING (not Report-Only). A new third-party embed without a
  CSP origin update will be blocked — that is the intended failure mode; a
  Report-Only rollout window is a possible future refinement.
- `img-src https:` is wide (all HTTPS hosts) because university logo sources
  are dynamically derived from per-row data. Tightening requires normalizing
  the logo services into a fixed allow-list (follow-up).
- The middleware file convention emits a Next.js deprecation notice
  (`proxy` renaming); it remains functional. Migrating the file is owned by
  the middleware owner, not WP-2.

## 2. Rate-limit architecture (`src/lib/rate-limit.ts`)

- **What is active now**: the in-process memory store (Phase 6 sliding-window
  behaviour, byte-identical for existing synchronous call sites) PLUS the new
  `RateLimitStore` interface with async wrappers (`rateLimitAsync`,
  `peekRateLimit`, `resetRateLimit`). In this dev environment
  `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are NOT configured, so
  every limit below is enforced per-instance in memory.
- **Optional shared store**: when BOTH `UPSTASH_REDIS_REST_URL` and
  `UPSTASH_REDIS_REST_TOKEN` are set, the fetch-based Upstash REST store
  (`UpstashRestRateLimitStore`, INCR + EXPIRE NX + PTTL via `/pipeline`, no
  SDK, edge-runtime compatible) takes over. Multi-instance correctness —
  including Next.js middleware, which runs in its own edge isolate — is only
  guaranteed with this shared store configured. The pipeline payload is
  asserted byte-for-byte in the DB suite (section C).
- **Window semantics**: memory store = sliding window (exact); Upstash store =
  fixed window INCR counter (approximation; boundary documented). Retry hints
  derive from the remaining TTL.
- **Failure posture**: store failures fail OPEN with a rate-limited
  `console.warn` (once per 60 s) — availability over strictness. Reset (clear)
  is best-effort. Fail-open means a down Redis briefly disables throttling; it
  never disables the application.
- **What the counters never contain**: passwords or credential material. Keys
  are `login:acct:<emailLower>` (account throttle), `login:ip:<ip>` (per-IP
  login throttle), `pwd-reset:ip:<ip>` / `pwd-reset:email:<emailLower>` /
  `pwd-confirm:ip:<ip>` (password recovery).

### 2.1 Active limits (this phase)

| Limit | Value | Where |
|---|---|---|
| Per-account login lockout | 8 failures / 15 min, cleared on success | `src/lib/security/login-throttle.ts`, enforced inside NextAuth `authorize` |
| Per-IP login throttle | 20 / 5 min → 429 + `Retry-After`, event `auth.login.throttled` | middleware on POST `/api/auth/callback/credentials`, `/api/auth/signin(/**)` |
| Reset requests | 5 / hour per IP AND per email | `POST /api/auth/password-reset/request` |
| Reset confirms | 10 / hour per IP | `POST /api/auth/password-reset/confirm` |

Logs use event names (`auth.login.throttled`, `auth.login.locked`,
`auth.login.failure`, `auth.login.lock_cleared`,
`auth.password.reset_requested`, `auth.password.reset_completed`) and NEVER
contain password material.

## 3. Self-service password recovery

Flow: `POST /api/auth/password-reset/request` → email with one-time link
`${NEXT_PUBLIC_APP_URL || NEXTAUTH_URL || ''}/login?reset=<token>` → the
`/login` page posts the token to `POST /api/auth/password-reset/confirm`
(frontend wiring of `?reset=` is owned by the login-page owner).

- **Tokens**: 32 CSPRNG bytes (`crypto.randomBytes(32)`, base64url, 43 chars).
  The clear value is NEVER stored — only `sha256(token)` in
  `PasswordResetToken.tokenHash` (unique). 30-minute expiry, single-use
  (`usedAt` inside the same transaction as the password change), `requestIp`
  recorded for forensics. The schema was NOT changed.
- **Delivery honesty**: `sendTransactionalEmail` answers
  `NO_PROVIDER_CONFIGURED` when no email provider exists — the EXPECTED dev
  outcome. In that case NO token row is created and the internal result says
  `NOT_SENT_NO_PROVIDER_CONFIGURED`; nothing is faked. When a provider IS
  configured, the token is issued, the one-time link is emailed, and a failed
  delivery deletes the just-created token row so no undeliverable token
  lingers.
- **Password policy**: minimum 8 characters — identical to the signup route
  (`src/app/api/auth/signup/route.ts`). The new password is re-hashed with the
  existing `hashPassword` (PBKDF2-SHA512, 100k iterations).
- **On success** (one transaction): mark token used → update password →
  invalidate every other pending token of the user → write `AuditLog`
  (`auth.password.reset_completed`, actor = the user) and `TenantAuditLog` in
  the user's tenant context → afterwards the account's login lockout is
  cleared.
- **Expired / used / wrong tokens all return the same generic 400
  `INVALID_OR_EXPIRED_TOKEN`** — no token-state oracle.

### 3.1 Anti-enumeration posture

`POST /api/auth/password-reset/request` answers `200 {"accepted":true}` with a
BYTE-IDENTICAL body whether the account exists or not; the per-email rate
limit applies to every submitted address (existing or not) BEFORE any account
lookup, so neither the body, the status code, nor the throttle behaviour can
distinguish accounts. When the account does not exist nothing else happens.
The confirm endpoint's generic error message completes the posture. Verified
byte-for-byte by the HTTP suite (H6b).

## 4. Session review (facts, not aspirations)

- Strategy: **JWT sessions** (`session: { strategy: "jwt" }`), signed with
  `NEXTAUTH_SECRET` (production refuses the dev fallback secret — Phase 8).
- `maxAge: 30 * 24 * 60 * 60` = **30 days**. There is no server-side session
  table; a JWT cannot be individually revoked before expiry (logout deletes
  the cookie, but a copied token keeps working).
- Consequence (honest): a stolen session token is valid up to 30 days. This
  phase did NOT change session semantics.
- Follow-up (documented, not implemented): shorter enterprise sessions
  (e.g. 1 day for ADMIN/COUNSELLOR roles) + server-side revocation (session
  version field on User checked in the `jwt` callback, or a database session
  strategy). These require a schema/migration decision and are owned as a
  separate follow-up.

## 5. Password hashing review

- **Current**: PBKDF2-HMAC-SHA512, 100 000 iterations, 16-byte random salt,
  64-byte derived key (`src/lib/password.ts`), constant-time comparison via
  `crypto.timingSafeEqual`. **Verdict: acceptable** — OWASP's 2023+ guidance
  for PBKDF2-HMAC-SHA512 is ≥ 600 000 iterations, but 100k SHA-512 iterations
  remain a recognized baseline and GPU acceleration against SHA-512 is
  comparatively harder than SHA-256. The login throttle (8 failures / 15 min
  per account, 20 / 5 min per IP) caps online guessing far below what any
  iteration count would defend against.
- **Follow-up (migration path to argon2id)**: add `@node-rs/argon2`; on login
  success, if `user.password` lacks the `argon2id$` prefix, re-hash with
  argon2id (m=64 MiB, t=3, p=1) and persist (transparent "hash upgrade on
  login" — no forced reset, no schema change); new signups switch directly.
  `verifyPassword` gains a prefix-based algorithm switch. Rollout is
  gradual (users re-hashed as they log in); a one-off rehash script for
  admin accounts can be scheduled after that.

## 6. Test evidence (real counts)

| Suite | Command | Result |
|---|---|---|
| DB-level | `DATABASE_URL=file:…/db/dev-wp.db npx tsx scripts/p9/test-phase9-security.ts` | **43 passed, 0 failed** (lockout at limit / cleared / isolation; hashed-token issue; confirm re-hash; wrong/weak/expired/reused rejection; hashes-only storage; other-token invalidation; audits; Upstash pipeline contract with mocked fetch + fail-open) |
| HTTP-level | `BASE_URL=http://localhost:3011 … npx tsx scripts/p9/test-phase9-security-headers.ts` (server started from this worktree on port 3011) | **37 passed, 0 failed** (CSP directives; Phase 8 headers preserved; real CSRF → credentials login through middleware; 20/5min per-IP 429 + Retry-After; byte-identical no-enumeration reset answers; full E2E reset + login with the new password; per-account lockout via the real authorize path) |
| Honest SKIP | `BASE_URL=http://127.0.0.1:59999 …` (dead URL) | `0 passed, 0 failed (37 skipped)` — suite refuses to fake results |

Fixtures are per-run unique (`*@p9-wp2.example`, unique `10.x.x.x` slots) and
self-cleaning (verified: zero residual rows after runs).

## 7. What this phase deliberately did NOT do

- No schema changes (PasswordResetToken was already defined in the Phase 9
  foundation commit and is used as-is).
- No frontend wiring of `/login?reset=<token>` (login-page owner); the
  endpoint contract is documented above.
- No email provider was configured or simulated — delivery honesty contract
  (`transactional.ts`) is preserved verbatim.
- No session strategy changes (see §4 follow-up).
