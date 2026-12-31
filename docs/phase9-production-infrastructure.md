# Phase 9 — Production Infrastructure (WP-4: storage, env validation, honest statuses)

Work package: **WP-4 (rebuild)** — Phase 9 production infrastructure.
Branch: `p9-wp4-storage`. Companion suites: `scripts/p9/test-phase9-storage.ts`
(115/115 assertions green at delivery), Phase 8 docs
(`docs/phase8-backup-recovery-runbook.md`, `docs/phase8-observability-and-jobs.md`,
`docs/phase8-environment-variables.md`).

---

## 0. The honesty rule (read this first)

> **Nothing in this document may be claimed "active" unless it was verifiably
> exercised from this sandbox.** Concretely:
>
> - **No backup / PITR is verifiable from this sandbox.** Supabase backups and
>   point-in-time recovery are plan-level features of a configured Supabase
>   project. No production Supabase project is configured here, no WAL
>   archive, no snapshot, and no restore drill against a real managed
>   instance was possible. Backup/PITR therefore MUST NOT be described as
>   active anywhere — not in UI copy, health surfaces, commit messages,
>   sales material or this document. The operator runbook below describes how
>   to make it real; until an operator executes it, backups are
>   **NOT_CONFIGURED / UNKNOWN** (exactly what `/api/health/ready` reports).
> - **Live Supabase Storage was NOT tested** — no credentials exist in this
>   sandbox. The Supabase adapter is covered by a **contract test against a
>   local `node:http` mock** (`scripts/p9/test-phase9-storage.ts`, section E)
>   asserting the exact REST surface. The suite output says this explicitly.
> - **The monitoring SDK is NOT installed.** No Sentry/OTEL client is in
>   `package.json`. `MONITORING_DSN`/`SENTRY_DSN`/`OTEL_EXPORTER_OTLP_ENDPOINT`
>   are detected as *configuration presence* only. See §7 for the operator
>   follow-up.

Every health surface in this phase reports by that rule: what is verifiable is
`OK`; what is configured-but-unverifiable is `UNKNOWN`; what lacks
configuration is `NOT_CONFIGURED`. Nothing is optimistic.

---

## 1. What WP-4 delivered

| Piece | Files | Status |
| --- | --- | --- |
| Storage service facade (`getStorage()`, `storageStatus()`) | `src/lib/storage/index.ts`, `types.ts` | Implemented + tested (115/115 incl. provider matrix) |
| LOCAL disk adapter (atomic writes, 0o600/0o700, traversal + symlink-escape guards) | `src/lib/storage/local.ts`, `keys.ts`, `errors.ts` | Implemented + tested on the real filesystem |
| SUPABASE Storage adapter (pure fetch, zero new deps) | `src/lib/storage/supabase.ts` | Implemented; **contract test only — live Supabase NOT tested (no credentials)** |
| Signed download tokens (HMAC-SHA256, constant-time) | `src/lib/storage/signed.ts` | Implemented + tested (verify/expire/tamper/wrong-user/NO_SECRET) |
| Signed download route | `src/app/api/files/[token]/route.ts` | Implemented (mirrors Phase 6 permission checks exactly) |
| `documents.ts` routed through the facade + plan-limited storage enforcement | `src/lib/crm/documents.ts` | Implemented; exported signatures and security behaviour preserved |
| Runtime env validation | `src/lib/env.ts` | Implemented + tested (production enforcement, build-phase exemption, honest warnings) |
| Readiness + system-health additive fields | `src/app/api/health/ready/route.ts`, `src/app/api/super-admin/system-health/route.ts` | Additive only; Phase 8 shapes untouched |
| Test suite | `scripts/p9/test-phase9-storage.ts` | 115 passed / 0 failed |

Commits (this branch): `56d8d4c` storage service + signed downloads,
`85c4716` env validation + honest integration statuses, `edc242c` storage
contract suite, and the docs commit containing this file.

---

## 2. Storage service — LOCAL vs SUPABASE

### 2.1 Provider selection matrix (env re-read at every `getStorage()` call)

`STORAGE_PROVIDER` is optional. Supabase trio = `SUPABASE_URL` +
`SUPABASE_STORAGE_BUCKET` + `SUPABASE_SERVICE_ROLE_KEY` (ALL three required —
a partial trio is `NOT_CONFIGURED`, never "SUPABASE").

| STORAGE_PROVIDER | Supabase trio | Effective adapter | `storageStatus()` |
| --- | --- | --- | --- |
| unset | complete | **SUPABASE** | `{ configured: true, provider: "SUPABASE" }` |
| unset | incomplete/partial | **LOCAL** | `{ configured: true, provider: "LOCAL" }` |
| `SUPABASE` | complete | **SUPABASE** | `{ configured: true, provider: "SUPABASE" }` |
| `SUPABASE` | incomplete | **throws** (`MISCONFIGURED`) | `{ configured: false, provider: "NOT_CONFIGURED", detail: names missing vars }` |
| `LOCAL` | (any) | **LOCAL** | `{ configured: true, provider: "LOCAL" }` |
| anything else | (any) | **throws** (`MISCONFIGURED`) | `{ configured: false, provider: "NOT_CONFIGURED" }` |

The deliberate asymmetry: when the operator **explicitly requests** Supabase
and the configuration is incomplete, the app fails loud instead of silently
downgrading to an ephemeral local disk (a silent fallback would lose documents
on the next serverless redeploy while every health page said "OK").

### 2.2 Env matrix — LOCAL

| Variable | Required | Meaning |
| --- | --- | --- |
| `DOCUMENT_STORAGE_ROOT` | optional | Private root for admission documents. Default: `./.private-docs` under the working directory. Never web-served (outside `public/`, no static route). |
| `DOCUMENT_URL_SECRET` | optional (recommended in production) | HMAC secret for signed download tokens. Falls back to `NEXTAUTH_SECRET` when unset; **refuses honestly** when neither is set. |
| `STORAGE_PROVIDER` | optional | `LOCAL` forces the disk adapter even when the Supabase trio is present. |

LOCAL hardening (all enforced in code, all covered by tests):
strict key validation (traversal, NUL, percent-encoded traversal, backslash,
drive paths, bad charset rejected), resolved-path containment,
`fs.realpath` symlink-escape guard on reads AND writes, atomic writes
(unique temp file + fsync + rename), directories `0o700`, files `0o600`
(forced via `chmod` regardless of umask).

### 2.3 Env matrix — SUPABASE

| Variable | Required | Meaning |
| --- | --- | --- |
| `SUPABASE_URL` | yes (for SUPABASE) | Project URL, e.g. `https://<ref>.supabase.co`. |
| `SUPABASE_STORAGE_BUCKET` | yes (for SUPABASE) | **Private** bucket (never public-read, never web-served). |
| `SUPABASE_SERVICE_ROLE_KEY` | yes (for SUPABASE) | Service-role key. Server-side ONLY: travels exclusively in the `Authorization` header of server→Supabase calls; never in URLs, errors, logs or client bundles. |

REST surface implemented with **zero new dependencies** (plain `fetch`):

| Operation | Call |
| --- | --- |
| Upload | `POST {url}/storage/v1/object/{bucket}/{key}` — header `x-upsert: true`, caller's content-type |
| Download | `GET {url}/storage/v1/object/authenticated/{bucket}/{key}` |
| Sign | `POST {url}/storage/v1/object/sign/{bucket}/{key}` — body `{ "expireInSeconds": n }` |
| Delete | `DELETE {url}/storage/v1/object/{bucket}/{key}` |

Keys are validated and percent-encoded **per segment**. Non-2xx answers raise
`StorageError(code: PROVIDER_ERROR, status)` with a truncated, JWT-scrubbed
body snippet. Every request carries a **15 s `AbortController` timeout**
(`TIMEOUT` on abort). `exists()` reports honest `false` only on provider 4xx;
network/5xx failures propagate (never guessed).

**Operator setup (when credentials are available):**
1. Create a **private** bucket (Supabase dashboard → Storage → New bucket →
   *Private*). Record the name into `SUPABASE_STORAGE_BUCKET`.
2. Copy the project URL and the **service_role** key into the deployment's
   environment (Vercel/Supabase secrets). Never commit them; never use the
   anon key — it cannot bypass the bucket's RLS policies.
3. Set `DOCUMENT_URL_SECRET` to a fresh random value (`openssl rand -hex 32`).
   Setting it (rather than reusing `NEXTAUTH_SECRET`) allows rotation without
   invalidating login sessions.
4. Deploy, then verify `GET /api/health/ready` → `storage.provider === "SUPABASE"`,
   and `GET /api/super-admin/system-health` → `objectStorage.provider`.
5. Upload one admission document end-to-end and download it; confirm the row
   in `DocumentAccessLog` and the object under `{institutionId}/{year}/…` in
   the bucket.

### 2.4 Migration note (LOCAL → SUPABASE)

Existing LOCAL objects are keyed `{institutionId}/{year}/{uuid}.{ext}` — the
same key layout the Supabase adapter expects. Migration = copy files into the
bucket under identical keys (any bulk tool; verify with `exists()`), then flip
`STORAGE_PROVIDER`/trio. No DB column changes, no `storageKey` rewrites, no
call-site changes.

---

## 3. Signed-download security design

Load-bearing rule: **a signed URL alone NEVER grants access.**

Token format: `base64url(JSON payload) + "." + base64url(HMAC-SHA256(payload))`
where payload = `{ key, userId, exp, iat }` (epoch seconds). Secret =
`DOCUMENT_URL_SECRET || NEXTAUTH_SECRET`; when neither is set, minting and
verifying **refuse** (no silent dev fallback — a predictable secret would turn
the token into a capability URL). Signature comparison is constant-time (both
sides hashed to a fixed 32-byte digest before `timingSafeEqual`, so a length
mismatch cannot short-circuit). TTL clamped to `[30 s, 24 h]`.

`/api/files/[token]` walks the full gauntlet in order:

1. Verify signature + expiry (invalid → `403 INVALID_TOKEN`, no internals leaked).
2. Authenticated session via the **same** Phase 6 guard chain
   (`requireDocumentsAccess` → `requireActiveInstitution` → module gate → permissions).
3. Token↔session binding: `token.userId` MUST equal the session user id — a
   forwarded, scraped or sold link is inert for anyone else.
4. Tenant-scoped resolution: the `AdmissionDocument` is resolved **by
   storageKey within the caller's institution** — a valid token for another
   tenant's key does not resolve (404, anti-IDOR).
5. The SAME permission + assigned-scope checks the Phase 6 download route
   performs (`admissionsScope` + counsellor-assignment match), mirrored
   exactly, with the same `DOWNLOAD_DENIED` audit action on refusal.
6. `DocumentAccessLog("DOWNLOAD")` — every byte leaving storage is audited.
7. Stream with `X-Content-Type-Options: nosniff`,
   `Cache-Control: private, no-store`, and the Phase 6 disposition policy
   (`inline` only for PDFs; everything else forces `attachment` so
   HTML/SVG can never render inline).

Why `signedUrl()` does **not** return Supabase presigned URLs: a storage-level
signed URL is a bearer credential that would bypass tenant checks, permission
checks and the access audit. The adapter's `signedUrl()` validates provider
signability (which also fails early for missing objects) and then returns the
app's audited `/api/files/{token}` route. The provider URL is discarded.

---

## 4. Storage accounting (honest statement)

- **Plan enforcement** (`assertStorageWithinLimit`, Phase 5) is now wired into
  `saveDocument` for institutions with an enforced subscription. Institutions
  WITHOUT an enforced plan (unlimited storage entitlement) are unaffected —
  the check returns early when the plan limit is `-1`. When a limit is
  reached, `saveDocument` returns the existing `{ ok: false, error }` shape
  with the honest message + usage snapshot embedded (the HTTP mapping stays
  400 VALIDATION because the upload route's `crmErrorResponse` mapping is
  outside WP-4's file ownership; the enforcement itself is server-side and
  unconditional).
- **What the accounting measures today**: `getUsageSnapshot` sums
  `StudentProfile.academicDocuments.sizeKb` — i.e. student academic documents
  (base64-in-DB payloads), NOT `AdmissionDocument` rows. Admission document
  bytes are aggregated separately in `system-health`
  (`storage.documents` / `storage.sizeKb`). This is the pre-existing Phase 5
  accounting and was deliberately left untouched (billing code is not WP-4
  scope). **Follow-up for the platform team:** either include
  `AdmissionDocument` size in `getUsageSnapshot` or document the two ledgers
  separately in the plan definitions — do not silently change enforcement
  semantics.
- **What the numbers do NOT claim**: nothing reports "storage backed up",
  "storage replicated" or "provider verified" — `storageStatus()` states the
  active provider and its configuration basis, nothing more.

---

## 5. Supabase backup / PITR — operator runbook (NOT active; do not claim otherwise)

Status: **NOT_CONFIGURED** in this deployment. `/api/health/ready` reports
`checks.backups` as `DEGRADED` (local dev artifacts only) or `UNKNOWN`, and
`system-health` reports backup verification as
`UNKNOWN — automated backup verification is not configured`. That wording is
intentional and must survive until an operator completes the steps below.

### 5.1 Make backups real (operator, one-time)

1. Supabase Dashboard → **Database → Backups**. Choose the plan that provides
   daily backups + PITR (WAL retention) — this is a **plan-level feature**;
   without the plan there is no backup and no PITR, and nothing in the app
   can substitute for it.
2. Confirm the backup schedule is visible in the dashboard (daily backup
   listed). Screenshot/export the schedule into the ops log — the app cannot
   verify it remotely.
3. Set an explicit retention expectation (e.g. ≥ 7 daily + PITR window) and
   record it in the ops log.
4. Add a monthly full logical export (`pg_dump`) stored OFF-repo (operator
   storage). Supabase backups + your own dump = belt and braces.

### 5.2 Restore procedure (PostgreSQL/Supabase)

For SQLite development restores, use the tested script:

```bash
# verify first — never blind-restore (integrity_check + table counts vs live)
npx tsx scripts/phase8-restore-db.ts --verify-only --from db/backups/<file>.db

# guarded development restore (requires --force on purpose)
npx tsx scripts/phase8-restore-db.ts --from db/backups/<file>.db --force
```

For production PostgreSQL:

1. **Stop writes** (or accept a window) and identify the target point in time
   (for logical errors, PITR to the minute *before* the error).
2. Supabase Dashboard → Database → Backups → **Point-in-time recovery** (or
   restore the chosen daily backup) into a **staging** instance first.
3. Run the e2e battery against staging: tenancy suite, Phase 5 billing, Phase
   6 institutional ops, Phase 8 jobs suites; spot-check
   `DocumentAccessLog`/`TenantAuditLog` continuity.
4. Swap `DATABASE_URL` (and `DIRECT_URL` if set) on the deployment → redeploy
   → verify `/api/health` (200), `/api/health/ready` (`ready: true`,
   `checks.database.status === "OK"`).
5. Only with owner approval: promote staging to production or re-point the
   deployment. **Never restore directly over production without approval.**
6. Record the drill (date, RPO achieved, RTO achieved, issues) in the ops log.

### 5.3 RPO / RTO targets

| Parameter | Dev (current, real) | Production target (requires operator setup) |
| --- | --- | --- |
| RPO | commit-time snapshots (git) + on-demand `db:backup` before migrations | ≤ 24 h (daily backups + PITR window per plan) |
| RTO | minutes (file restore, exercised in Phase 8) | ≤ 2 h (PITR/restore + redeploy + smoke suites) |
| Frequency | before every schema migration & test battery | daily automated + pre-migration manual |
| Retention | `db/backups/` local, keep ≥ 5, gitignored | per Supabase plan + monthly `pg_dump` archive OFF-repo |
| Verification | `db:restore:verify` (integrity + counts), exercised | monthly verify + quarterly full DR drill into staging |

### 5.4 Backup/PITR verification checklist (operator)

- [ ] Backup schedule visible in Supabase dashboard (plan supports it)
- [ ] One manual PITR executed into staging, smoke suites pass
- [ ] Monthly `pg_dump` archive exists outside the repo
- [ ] `db:restore:verify --verify-only` against the newest local artifact ran clean this month
- [ ] Ops log entry records RPO/RTO achieved by the latest drill
- [ ] After ALL of the above: update this document's status line from
      NOT_CONFIGURED to ACTIVE-AS-OF-<date>, with the drill evidence. Until
      then, every surface keeps reporting UNKNOWN/NOT_CONFIGURED.

---

## 6. Runtime env validation (`src/lib/env.ts`)

`validateRuntimeEnv()` → `{ ok, productionRuntime, missing[], warnings[],
integrations[], storage }`. **Names + booleans only — values are never read,
logged or returned** (asserted by the test suite: serialized output contains
no credential fragments).

- **Required at production runtime only** (`NODE_ENV === "production"` and NOT
  a `next build` phase — `NEXT_PHASE` is exempt, the Phase 8
  build-without-secrets lesson): `NEXTAUTH_SECRET`, `DATABASE_URL`,
  `NEXTAUTH_URL`. In dev/build phases the same names are honest **warnings**,
  not failures.
- **Integration groups** (names + booleans): `payments`, `email`, `sms`,
  `whatsapp`, `storage`, `monitoring`, `jobs`, `sharedRateLimit`. Each is
  `configured` only when that provider's own env names are all present.
  `whatsapp` reports honestly that no delivery adapter exists yet;
  `sharedRateLimit` reports honestly that the limiter is in-process and
  single-instance (names `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`
  are the forward-compatibility hook — reconcile with WP-2's shared store
  when it lands).
- Warnings are actionable and name-only, e.g. LOCAL provider in production
  runtime ("serverless filesystems lose uploaded documents — configure
  Supabase Storage"), missing monitoring sink, missing token signing secret.

Surfaces wired **additively** (Phase 8 shapes unchanged):
- `/api/health/ready` → new `integrationStatus`, `storage`, `env` fields.
- `/api/super-admin/system-health` → new `objectStorage`, `runtimeEnv` fields.

---

## 7. Monitoring — SDK not installed (operator follow-up)

Honest state: `isExternalMonitoringConfigured()` detects DSN-style variables,
and health surfaces report `NOT_CONFIGURED` without them — but **no
monitoring/error-tracking SDK is in `package.json` and no code ships events**.
Operator follow-up:

1. Choose the sink (Sentry or OTEL collector), add the SDK dependency, init
   server-side only (never in client bundles), wire `logger.error` events
   (`src/lib/observability/logger.ts` already emits redacted JSON lines).
2. Set the DSN env var for the deployment; `checks.externalMonitoring` flips
   to `OK` only because a sink is then genuinely configured.
3. Until then: errors are visible ONLY in application logs (`dev.log` /
   platform log drain). Do not claim error tracking anywhere.

---

## 8. Jobs recap (pointers, no rebuild)

The Phase 8 job infrastructure is unchanged by WP-4 and remains the single
scheduler story:

- Runner + handlers: `src/lib/jobs/runner.ts`, `src/lib/jobs/handlers.ts`
  (`billing_sweep`, `communications_dispatch`, `audit_retention_prune`).
- External scheduler: `POST /api/jobs/tick` guarded by `JOBS_TICK_SECRET`
  (group `jobs` in `integrationStatus`; "NOT_CONFIGURED" means platform jobs
  run only when invoked manually).
- Full runbook: `docs/phase8-observability-and-jobs.md`; backup/DR
  interplay: `docs/phase8-backup-recovery-runbook.md`.

---

## 9. Verification checklist for THIS work package (what was really run)

- [x] `DATABASE_URL=file:…/db/dev-wp.db npx tsx scripts/p9/test-phase9-storage.ts`
      → **115 passed, 0 failed, 115 total** (exit 0; environment fully
      restored afterwards — the sandbox shell's `DATABASE_URL` is untouched)
- [x] `npx tsc --noEmit` → zero new errors from WP-4 files (the only error in
      the tree is the pre-existing `scripts/p9/verify-phase9-rls-minimal.ts`
      syntax error owned by WP-3)
- [x] `npx eslint` on all WP-4 files → clean
- [x] Supabase adapter exercised against a local `node:http` mock only —
      **live Supabase NOT tested (no credentials)**
- [ ] Operator: real Supabase bucket + service key → flip provider, re-verify
      health surfaces (§2.3 steps)
- [ ] Operator: backup/PITR checklist §5.4 before claiming any backup exists
