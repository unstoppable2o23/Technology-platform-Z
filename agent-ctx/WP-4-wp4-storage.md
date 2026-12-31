# WP-4 (rebuild) — Phase 9 Production Infrastructure — work record

Agent: wp4-storage (WP-4) · Branch: `p9-wp4-storage` · Worktree: `/home/z/my-project/.p9-worktree/.wp4-storage`

## Summary

Rebuilt Phase 9 WP-4 on top of `bad2d1a` (Phase 9 foundation by WP-3a): storage
service (LOCAL + Supabase adapters), HMAC-signed download route, documents.ts
refactored through the storage facade with plan-limited storage enforcement,
runtime env validation, honest health-surface additions, contract test suite,
and the production-infrastructure doc with the explicit honesty rule.

## Files (ownership respected)

- `src/lib/storage/` (NEW): `errors.ts`, `keys.ts`, `signed.ts`, `local.ts`,
  `supabase.ts`, `types.ts`, `index.ts` — Prisma-free by design (testable
  without DB).
- `src/app/api/files/[token]/route.ts` (NEW) — signed download route.
- `src/lib/crm/documents.ts` (REFACTOR internals only) — exported signatures
  (`saveDocument`, `readDocumentBytes`, `deleteDocumentBytes`,
  `logDocumentAccess`, `documentStorageRoot`, `TenantMeta`,
  `UploadDocumentInput/Result`) and all security behaviour preserved;
  byte transport now routes through `getStorage()`.
- `src/lib/env.ts` (NEW) — zod `validateRuntimeEnv()`, `isProductionRuntime()`.
- `src/app/api/health/ready/route.ts` (EXTEND additive) — `integrationStatus`,
  `storage`, `env`; Phase 8 `checks` + `ready` semantics untouched.
- `src/app/api/super-admin/system-health/route.ts` (READ-ONLY additions) —
  `objectStorage`, `runtimeEnv` payload keys only.
- `scripts/p9/test-phase9-storage.ts` (NEW) — 115 assertions.
- `docs/phase9-production-infrastructure.md` (NEW) + `.env.example` (appenditive
  Phase 9 section).
- NOT touched: communications, billing libs, middleware, auth, WP-3 files,
  the other CRM routes (including the upload route's error mapping — see
  limitation L3).

## Commits (real hashes)

1. `56d8d4c` — feat(phase-9): storage service (local + Supabase adapter, signed downloads)
2. `85c4716` — feat(phase-9): runtime env validation + honest integration statuses
3. `edc242c` — test(phase-9): storage contract suite (includes the
   ancestor-containment fix in `local.ts` found by the suite)
4. docs commit — docs(phase-9): production infrastructure (this file's sibling)

## Test evidence (REAL counts)

`DATABASE_URL=file:/home/z/my-project/.p9-worktree/.wp4-storage/db/dev-wp.db npx tsx scripts/p9/test-phase9-storage.ts`
→ **115 passed, 0 failed, 115 total** (exit 0). Sections:
A LocalDisk roundtrip/permissions/atomicity (11), B traversal/encoding
rejection (20), C symlink-escape (6), D signed tokens verify/expire/tamper/
wrong-user/NO_SECRET (18), E SUPABASE contract vs node:http mock (25,
labelled "contract test — live Supabase NOT tested (no credentials)"),
F env validation (18), G storageStatus/getStorage matrix + env re-read (17).
Suite is self-cleaning (temp roots removed, full `process.env` snapshot
restored — verified the sandbox shell's `DATABASE_URL` is intact afterwards).

`npx tsc --noEmit` → zero errors from WP-4 files. The tree's single error is
the pre-existing `scripts/p9/verify-phase9-rls-minimal.ts(779)` syntax error
(WP-3's file, not mine). NOTE: the "baseline 47 errors" in the brief is stale
— the tree already has only that 1 error before my changes.

`npx eslint` on all WP-4 files → clean.

## Design decisions other agents should know

- `getStorage()` re-reads env per call; provider matrix: Supabase trio
  (SUPABASE_URL + SUPABASE_STORAGE_BUCKET + SUPABASE_SERVICE_ROLE_KEY)
  complete → SUPABASE; partial trio + explicit `STORAGE_PROVIDER=SUPABASE` →
  THROWS (fail loud, no silent downgrade); default → LOCAL.
- Signed download URLs are ALWAYS the app's own `/api/files/{token}` route
  (both providers). Supabase storage-level presigned URLs are validated
  (sign POST) but deliberately DISCARDED — they are bearer credentials that
  would bypass tenant/permission/audit layers.
- Token secret = `DOCUMENT_URL_SECRET || NEXTAUTH_SECRET`; honest refusal
  when neither set. TTL clamp [30 s, 24 h].
- `documents.ts` saveDocument now calls `assertStorageWithinLimit` (Phase 5)
  BEFORE storage put + DB create; unlimited plans return early (unaffected).
- `validateRuntimeEnv()` requires NEXTAUTH_SECRET/DATABASE_URL/NEXTAUTH_URL
  ONLY at production runtime (NODE_ENV=production && !NEXT_PHASE — build
  phases exempt, Phase 8 lesson). Integration groups are names+booleans only.
- `env.ts` reads `WHATSAPP_PHONE_NUMBER_ID`/`WHATSAPP_ACCESS_TOKEN` for the
  whatsapp group (no adapter exists yet) and
  `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` as the sharedRateLimit
  forward-compatibility hook — WP-7/WP-2: if you use different env names,
  update `src/lib/env.ts integrationGroups()` (it is in WP-4 ownership; ping
  me via agent-ctx).

## Honest limitations

1. L1 — Live Supabase Storage NOT tested (no credentials in sandbox). Adapter
   proven against a local node:http mock only.
2. L2 — Backup/PITR NOT verifiable from this sandbox; docs state the explicit
   honesty rule (must not be claimed active). Health surfaces report
   UNKNOWN/NOT_CONFIGURED.
3. L3 — When the plan storage limit is reached, `saveDocument` returns
   `{ ok: false, error: <message + usage JSON> }` instead of throwing
   `UsageLimitError` (the upload route's `crmErrorResponse` maps unknown
   errors to 500; route + `crm/api.ts` are outside WP-4 ownership). The
   enforcement is server-side and unconditional; only the HTTP shape is
   400-with-message rather than 402-with-usage-payload. If a future agent
   owns `crm/api.ts`, add `UsageLimitError` mapping there and re-throw from
   documents.ts for the richer shape.
4. L4 — Plan storage accounting (Phase 5, preserved) measures
   `StudentProfile.academicDocuments.sizeKb`, NOT `AdmissionDocument` —
   documented in docs §4 as an operator/product follow-up; deliberately not
   changed (billing code is not WP-4 scope).
5. L5 — Monitoring SDK not installed (no deps added); health reports
   configuration presence only.
6. L6 — 15 s Supabase timeout is not asserted by the suite (would need a
   15 s-slow mock; contract test keeps runtime short). AbortController wiring
   is exercised by construction (every request passes through it).
7. L7 — `db/dev-wp.db` left untracked (matches WP-3a's choice; binary churn).

## Durability note

Work was committed after each logical group; if the sandbox restores an older
snapshot, re-create from this record + docs/phase9-production-infrastructure.md
§1 table, then re-run the suite (115 expected).
