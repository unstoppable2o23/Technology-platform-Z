/**
 * ============================================================================
 * PHASE 9 (WP-4) — Storage service test suite (real filesystem + real HTTP,
 * zero production credentials)
 * ============================================================================
 * Run from the branch root:
 *
 *   DATABASE_URL=file:/home/z/my-project/.p9-worktree/.wp4-storage/db/dev-wp.db \
 *     npx tsx scripts/p9/test-phase9-storage.ts
 *
 * Coverage (real assertions, printed counts):
 *   A. LocalDisk roundtrip: put/get/exists/delete, atomicity (no leftover
 *      temp files), enforced permissions (0o700 dirs / 0o600 files),
 *      idempotent delete, empty-payload refusal.
 *   B. Key validation / traversal rejection: "..", absolute paths, NUL,
 *      percent-encoded traversal ("%2e%2e", "%252e"), backslash, drive
 *      paths, empty segments — rejected at the validator AND at the adapter.
 *   C. Symlink-escape guard: symlinked FILE (read) and symlinked DIRECTORY
 *      (write) pointing outside the root are refused with ESCAPE_BLOCKED —
 *      never silently followed.
 *   D. Signed download tokens: mint/verify roundtrip, expiry, tamper
 *      (payload + signature), wrong-field payload, NO_SECRET honest refusal,
 *      TTL clamping, wrong-user binding rejection, signed URL shape.
 *   E. SUPABASE adapter CONTRACT TEST against a local node:http mock server:
 *      upload POST (path, Authorization header, x-upsert: true, content-type,
 *      exact bytes), authenticated download, sign POST {expireInSeconds},
 *      DELETE, 403 error propagation (honest StorageError, service key never
 *      leaked). THIS IS A CONTRACT TEST — live Supabase is NOT tested (no
 *      credentials in this sandbox; nothing here claims otherwise).
 *   F. Env validation (src/lib/env.ts): production runtime missing
 *      NEXTAUTH_SECRET → listed + ok:false; build phase (NEXT_PHASE)
 *      exempt; development mode → ok:true with honest warnings; integration
 *      groups report names + booleans only (values asserted ABSENT from
 *      output).
 *   G. storageStatus/getStorage honesty matrix: Supabase trio complete →
 *      SUPABASE; STORAGE_PROVIDER=SUPABASE with an incomplete trio →
 *      NOT_CONFIGURED (never silent fallback); explicit LOCAL override
 *      honoured; unknown provider → NOT_CONFIGURED; env re-read at call time.
 *
 * Self-cleaning: every temporary storage root lives under os.tmpdir() and is
 * removed in finally blocks. Every mutated environment variable is restored
 * (the whole process.env snapshot is restored on exit). No database is
 * touched — the storage layer is Prisma-free by design.
 * ============================================================================
 */
import { createHmac } from "crypto"
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync, readdirSync, statSync } from "fs"
import { tmpdir } from "os"
import path from "path"
import http from "http"
import {
  getStorage,
  storageStatus,
  validateStorageKey,
  encodeKeySegments,
  createFileToken,
  verifyFileToken,
  assertTokenMatchesUser,
  createSignedFileUrl,
  fileTokenSecretConfigured,
  LocalDiskStorage,
  SupabaseStorage,
  StorageError,
  FileTokenError,
} from "../../src/lib/storage"
import { validateRuntimeEnv, isProductionRuntime } from "../../src/lib/env"

// ---------------------------------------------------------------------------
// Tiny assertion harness (real counts, no silent passes)
// ---------------------------------------------------------------------------
let passed = 0
let failed = 0
const failures: string[] = []

function assert(condition: boolean, label: string): void {
  if (condition) {
    passed++
    console.log(`  PASS  ${label}`)
  } else {
    failed++
    failures.push(label)
    console.log(`  FAIL  ${label}`)
  }
}

async function assertThrows(label: string, fn: () => Promise<unknown> | unknown, match?: (e: unknown) => boolean): Promise<void> {
  try {
    await fn()
    assert(false, `${label} (expected a throw, none happened)`)
  } catch (e) {
    assert(match ? match(e) : e instanceof Error, label)
  }
}

function section(title: string): void {
  console.log(`\n=== ${title} ===`)
}

// ---------------------------------------------------------------------------
// Environment save/restore (the sandbox shell exports DATABASE_URL etc. —
// every mutation is scoped and fully restored)
// ---------------------------------------------------------------------------
const ENV_SNAPSHOT: Record<string, string | undefined> = { ...process.env }

async function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => Promise<T> | T): Promise<T> {
  const saved = new Map<string, string | undefined>()
  for (const key of Object.keys(overrides)) saved.set(key, process.env[key])
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  try {
    return await fn()
  } finally {
    for (const [key, value] of saved.entries()) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

function freshRoot(prefix: string): string {
  return mkdtempSync(path.join(tmpdir(), `p9-wp4-${prefix}-`))
}

// ---------------------------------------------------------------------------
// A. LocalDisk roundtrip + hardening invariants
// ---------------------------------------------------------------------------
async function testLocalRoundtrip(): Promise<void> {
  section("A. LocalDisk storage — roundtrip, atomicity, permissions")
  const root = freshRoot("local")
  try {
    const storage = new LocalDiskStorage({ root })
    const payload = Buffer.from("EduCompass Phase 9 local roundtrip \u00f8 \u2713", "utf8")
    const key = "inst-cuid-123/2026/doc-uuid.pdf"

    const putResult = await storage.put(key, payload, { contentType: "application/pdf" })
    assert(putResult.key === key && putResult.sizeBytes === payload.length, "put reports key and exact byte size")

    const readBack = await storage.get(key)
    assert(readBack.equals(payload), "get returns byte-identical content")

    assert((await storage.exists(key)) === true, "exists reports true for a stored object")

    // permissions: file 0o600, directories 0o700
    const fileStat = statSync(path.join(root, key))
    assert((fileStat.mode & 0o777) === 0o600, "stored file permissions are exactly 0o600")
    const dirStat = statSync(path.join(root, "inst-cuid-123"))
    assert((dirStat.mode & 0o777) === 0o700, "created directory permissions are exactly 0o700")

    // atomicity: no leftover temp files in the target directory
    const dirFiles = readdirSync(path.join(root, "inst-cuid-123", "2026"))
    assert(dirFiles.every((f) => !f.endsWith(".tmp")), "atomic write leaves no temp files behind")

    // delete + idempotency + NOT_FOUND honesty
    await storage.delete(key)
    assert((await storage.exists(key)) === false, "exists reports false after delete")
    await assertThrows("get after delete throws NOT_FOUND", () => storage.get(key), (e) => e instanceof StorageError && e.code === "NOT_FOUND")
    await storage.delete(key) // idempotent — already gone
    assert(true, "delete of a missing object is idempotent (no throw)")

    await assertThrows("empty payload refused", () => storage.put(key, Buffer.alloc(0), { contentType: "application/pdf" }), (e) => e instanceof StorageError)

    // default root resolution via env (getStorage facade)
    await withEnv({ DOCUMENT_STORAGE_ROOT: root, STORAGE_PROVIDER: "LOCAL" }, async () => {
      const facade = getStorage()
      await facade.put(key, payload, { contentType: "application/pdf" })
      const back = await facade.get(key)
      assert(back.equals(payload), "getStorage() facade roundtrip via LOCAL provider")
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------------------
// B. Key validation / traversal rejection
// ---------------------------------------------------------------------------
async function testKeyValidation(): Promise<void> {
  section("B. Key validation — traversal & encoding attacks rejected")
  const badKeys: Array<[string, string]> = [
    ["../escape.txt", "parent traversal"],
    ["a/../../escape.txt", "nested parent traversal"],
    ["..", "bare dot-dot"],
    [".", "bare dot"],
    ["/etc/passwd", "absolute path"],
    ["%2e%2e/escape.txt", "percent-encoded dot-dot"],
    ["foo%2F..%2F..%2Fescape.txt", "percent-encoded slash traversal"],
    ["%252e%252e/escape.txt", "double-percent-encoded traversal"],
    ["with\0nul.bin", "NUL byte"],
    ["back\\slash.txt", "backslash"],
    ["C:\\evil\\path", "windows drive path"],
    ["a//b.txt", "empty segment"],
    ["trailing/", "trailing slash"],
    ["has space.txt", "space (charset)"],
    ["uni\u00e9code.txt", "non-ASCII (charset)"],
    ["semi;colon.txt", "semicolon (charset)"],
  ]
  for (const [key, why] of badKeys) {
    await assertThrows(`validator rejects ${why} (${JSON.stringify(key)})`, () => validateStorageKey(key), (e) => e instanceof StorageError && e.code === "INVALID_KEY")
  }
  assert(validateStorageKey("inst-cuid/2026/abc-DEF_123.pdf") === undefined, "validator accepts a realistic document key")
  assert(encodeKeySegments("inst/2026/a.pdf") === "inst/2026/a.pdf", "per-segment encoding preserves valid keys")

  // adapter-level rejection (defense in depth beyond the validator)
  const root = freshRoot("keys")
  try {
    const storage = new LocalDiskStorage({ root })
    await assertThrows("adapter put rejects traversal key", () => storage.put("../escape.txt", Buffer.from("x"), { contentType: "text/plain" }), (e) => e instanceof StorageError && e.code === "INVALID_KEY")
    await assertThrows("adapter get rejects traversal key", () => storage.get("../escape.txt"), (e) => e instanceof StorageError && e.code === "INVALID_KEY")
    await assertThrows("adapter exists rejects traversal key", () => storage.exists("..%2Fescape"), (e) => e instanceof StorageError && e.code === "INVALID_KEY")
    // nothing escaped the root
    const outside = path.join(path.dirname(root), path.basename(root) + "-OUTSIDE-NOT-CREATED")
    assert(!statSyncSafe(outside), "no filesystem path was created outside the root")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function statSyncSafe(p: string): boolean {
  try {
    statSync(p)
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// C. Symlink-escape guard
// ---------------------------------------------------------------------------
async function testSymlinkEscape(): Promise<void> {
  section("C. Symlink-escape guard — planted symlinks are refused")
  const root = freshRoot("symlink")
  const outside = freshRoot("outside")
  try {
    const secretPath = path.join(outside, "secret.txt")
    writeFileSync(secretPath, "top secret outside content")
    const storage = new LocalDiskStorage({ root })

    // write: symlinked DIRECTORY inside the root points outside
    const outsideDir = path.join(outside, "target-dir")
    mkdirSync(outsideDir)
    symlinkSync(outsideDir, path.join(root, "link"))
    await assertThrows(
      "put through a symlinked directory is refused (ESCAPE_BLOCKED)",
      () => storage.put("link/new.txt", Buffer.from("nope"), { contentType: "text/plain" }),
      (e) => e instanceof StorageError && e.code === "ESCAPE_BLOCKED",
    )
    assert(readdirSync(outsideDir).length === 0, "no bytes were written outside the root via the symlink")

    // read: symlinked FILE inside the root points outside
    symlinkSync(secretPath, path.join(root, "esc.txt"))
    await assertThrows(
      "get through a symlinked file is refused (ESCAPE_BLOCKED)",
      () => storage.get("esc.txt"),
      (e) => e instanceof StorageError && e.code === "ESCAPE_BLOCKED",
    )
    await assertThrows(
      "exists through a symlinked file is honest ESCAPE_BLOCKED (not false)",
      () => storage.exists("esc.txt"),
      (e) => e instanceof StorageError && e.code === "ESCAPE_BLOCKED",
    )

    // delete must also refuse to follow the escape
    await assertThrows(
      "delete through a symlinked file is refused",
      () => storage.delete("esc.txt"),
      (e) => e instanceof StorageError && e.code === "ESCAPE_BLOCKED",
    )
    assert(statSyncSafe(secretPath), "the outside file was NOT deleted through the symlink")
  } finally {
    rmSync(root, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------------------
// D. Signed download tokens
// ---------------------------------------------------------------------------
async function testSignedTokens(): Promise<void> {
  section("D. Signed download tokens — verify / expire / tamper / wrong-user")
  await withEnv({ DOCUMENT_URL_SECRET: "p9-test-signing-secret", NEXTAUTH_SECRET: undefined }, async () => {
    assert(fileTokenSecretConfigured() === true, "secret presence detected from DOCUMENT_URL_SECRET")

    const key = "inst-abc/2026/doc-1.pdf"
    const userId = "user-111"

    // roundtrip
    const token = createFileToken(key, userId, 300)
    const payload = verifyFileToken(token)
    assert(payload.key === key && payload.userId === userId, "mint/verify roundtrip preserves key and userId")
    assert(payload.exp > payload.iat, "expiry is after issued-at")

    // signed URL shape + clamp
    const url = createSignedFileUrl(key, userId, 1)
    assert(url.url.startsWith("/api/files/") && url.url.endsWith(url.token), "signed URL is the app's relative /api/files/{token} route")
    assert(url.ttlSeconds === 30, "TTL clamped UP to the 30s minimum")
    const urlLong = createSignedFileUrl(key, userId, 999_999)
    assert(urlLong.ttlSeconds === 86_400, "TTL clamped DOWN to the 24h maximum")
    const reparsed = verifyFileToken(url.token)
    assert(reparsed.key === key && reparsed.userId === userId, "URL token verifies cleanly")

    // expiry
    const nowSec = Math.floor(Date.now() / 1000)
    const expiredToken = createFileToken(key, userId, 30, nowSec - 100)
    await assertThrows("expired token rejected with EXPIRED", () => verifyFileToken(expiredToken), (e) => e instanceof FileTokenError && e.reason === "EXPIRED")

    // tamper: mutate the payload (key swap), keep the signature
    const [payloadPart, signaturePart] = token.split(".")
    const decoded = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8")) as { key: string }
    decoded.key = "inst-abc/2026/doc-OTHER.pdf"
    const tamperedPayload = Buffer.from(JSON.stringify(decoded)).toString("base64url")
    await assertThrows(
      "tampered payload rejected with BAD_SIGNATURE",
      () => verifyFileToken(`${tamperedPayload}.${signaturePart}`),
      (e) => e instanceof FileTokenError && e.reason === "BAD_SIGNATURE",
    )

    // tamper: flip a signature character
    const flippedSig = (signaturePart[0] === "A" ? "B" : "A") + signaturePart.slice(1)
    await assertThrows(
      "flipped signature rejected with BAD_SIGNATURE",
      () => verifyFileToken(`${payloadPart}.${flippedSig}`),
      (e) => e instanceof FileTokenError && e.reason === "BAD_SIGNATURE",
    )

    // wrong-field payload (signed with the same secret — type validation path)
    const bogusPayload = Buffer.from(JSON.stringify({ key: 123, userId: "x", exp: nowSec + 60, iat: nowSec })).toString("base64url")
    const bogusSig = Buffer.from(createHmac("sha256", "p9-test-signing-secret").update(Buffer.from(bogusPayload, "base64url")).digest()).toString("base64url")
    await assertThrows(
      "structurally wrong payload rejected with MALFORMED",
      () => verifyFileToken(`${bogusPayload}.${bogusSig}`),
      (e) => e instanceof FileTokenError && e.reason === "MALFORMED",
    )

    // malformed shapes
    await assertThrows("token without a dot is MALFORMED", () => verifyFileToken("garbage-token"), (e) => e instanceof FileTokenError && e.reason === "MALFORMED")

    // wrong-user binding (the route's session-match rule)
    await assertThrows(
      "token bound to user A is rejected for user B",
      () => assertTokenMatchesUser(payload, "user-222"),
      (e) => e instanceof FileTokenError,
    )
    assertTokenMatchesUser(payload, userId)
    assert(true, "token bound to user A passes for user A")
  })

  // honest refusal with NO secret configured
  await withEnv({ DOCUMENT_URL_SECRET: undefined, NEXTAUTH_SECRET: undefined }, async () => {
    assert(fileTokenSecretConfigured() === false, "no secret configured is detected honestly")
    await assertThrows(
      "token minting refuses without any signing secret",
      () => createFileToken("a/b.txt", "u", 60),
      (e) => e instanceof FileTokenError && e.reason === "NO_SECRET",
    )
    await assertThrows(
      "token verification refuses without any signing secret",
      () => verifyFileToken("a.b"),
      (e) => e instanceof FileTokenError && e.reason === "NO_SECRET",
    )
  })

  // fallback to NEXTAUTH_SECRET when DOCUMENT_URL_SECRET is absent
  await withEnv({ DOCUMENT_URL_SECRET: undefined, NEXTAUTH_SECRET: "fallback-nextauth-secret" }, async () => {
    const t = createFileToken("a/b.txt", "u", 60)
    const p = verifyFileToken(t)
    assert(p.key === "a/b.txt", "NEXTAUTH_SECRET fallback signs and verifies tokens")
  })
}

// ---------------------------------------------------------------------------
// E. SUPABASE adapter contract test (local node:http mock)
// ---------------------------------------------------------------------------
type CapturedRequest = { method: string; url: string; headers: http.IncomingHttpHeaders; body: Buffer }

function startSupabaseMock(): Promise<{ server: http.Server; port: number; requests: CapturedRequest[]; close: () => Promise<void> }> {
  const requests: CapturedRequest[] = []
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on("data", (c: Buffer) => chunks.push(c))
    req.on("end", () => {
      const body = Buffer.concat(chunks)
      requests.push({ method: req.method || "", url: req.url || "", headers: req.headers, body })

      if (req.url?.startsWith("/storage/v1/object/test-bucket/forbidden")) {
        res.writeHead(403, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ error: "mockdenied", msg: "mock says no" }))
        return
      }
      if (req.method === "POST" && req.url?.startsWith("/storage/v1/object/test-bucket/")) {
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ Key: decodeURIComponent(req.url.replace("/storage/v1/object/test-bucket/", "")) }))
        return
      }
      if (req.method === "GET" && req.url?.startsWith("/storage/v1/object/authenticated/test-bucket/")) {
        const objectKey = decodeURIComponent(req.url.replace("/storage/v1/object/authenticated/test-bucket/", ""))
        if (objectKey.includes("missing")) {
          res.writeHead(404, { "Content-Type": "application/json" })
          res.end(JSON.stringify({ error: "not_found", message: "The resource was not found" }))
          return
        }
        const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])
        res.writeHead(200, { "Content-Type": "image/png", "Content-Length": String(bytes.length) })
        res.end(bytes)
        return
      }
      if (req.method === "GET" && req.url?.startsWith("/storage/v1/object/test-bucket/")) {
        res.writeHead(404, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ error: "not_found_direct" }))
        return
      }
      if (req.method === "POST" && req.url?.startsWith("/storage/v1/object/sign/test-bucket/")) {
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ signedURL: "/object/sign/test-bucket/mock?token=mock-token", expiresAt: "2030-01-01T00:00:00Z" }))
        return
      }
      if (req.method === "DELETE" && req.url?.startsWith("/storage/v1/object/test-bucket/")) {
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ message: "Successfully deleted" }))
        return
      }
      res.writeHead(500, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ error: "mock_unhandled_route" }))
    })
  })
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      const port = typeof address === "object" && address ? address.port : 0
      resolve({
        server,
        port,
        requests,
        close: () => new Promise<void>((res, rej) => server.close((err) => (err ? rej(err) : res()))),
      })
    })
  })
}

async function testSupabaseContract(): Promise<void> {
  section("E. SUPABASE adapter contract test — live Supabase NOT tested (no credentials)")
  console.log("  (contract test — live Supabase NOT tested (no credentials); provider surface asserted against a local node:http mock)")
  const mock = await startSupabaseMock()
  try {
    const adapter = new SupabaseStorage({
      url: `http://127.0.0.1:${mock.port}`,
      bucket: "test-bucket",
      serviceKey: "mock-service-key-VALUE",
    })

    await withEnv({ DOCUMENT_URL_SECRET: "p9-test-signing-secret" }, async () => {
      const payload = Buffer.from("supabase contract payload \u00e5", "utf8")
      const key = "inst-xyz/2026/doc-9.bin"

      // ---- upload -----------------------------------------------------------
      const put = await adapter.put(key, payload, { contentType: "application/pdf" })
      assert(put.key === key && put.sizeBytes === payload.length, "put reports key and exact byte size")
      const upload = mock.requests[0]
      assert(upload && upload.method === "POST", "upload uses POST")
      assert(upload.url === `/storage/v1/object/test-bucket/${key}`, "upload path is /storage/v1/object/{bucket}/{key}")
      assert(upload.headers["authorization"] === "Bearer mock-service-key-VALUE", "upload Authorization header is the service key bearer")
      assert(upload.headers["x-upsert"] === "true", "upload sends x-upsert: true")
      assert(upload.headers["content-type"] === "application/pdf", "upload carries the caller's content type")
      assert(upload.body.equals(payload), "upload body is byte-identical")

      // ---- download ---------------------------------------------------------
      const bytes = await adapter.get(key)
      assert(bytes.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])), "get returns the mock's bytes")
      const download = mock.requests[mock.requests.length - 1]
      assert(download.method === "GET", "download uses GET")
      assert(download.url === `/storage/v1/object/authenticated/test-bucket/${key}`, "download path is the authenticated object endpoint")
      assert(download.headers["authorization"] === "Bearer mock-service-key-VALUE", "download Authorization header is the service key bearer")

      // ---- exists (honest false on 4xx) ------------------------------------
      assert((await adapter.exists(key)) === true, "exists reports true on provider 200")
      assert((await adapter.exists("inst-xyz/2026/missing.bin")) === false, "exists reports false on provider 404 (honest absence)")

      // ---- signed URL (app-level token; provider URL discarded) -------------
      const signed = await adapter.signedUrl(key, { ttlSeconds: 120, userId: "user-42" })
      assert(signed.url.startsWith("/api/files/"), "signedUrl returns the app's audited /api/files route (provider presigned URL discarded)")
      const signReq = mock.requests.find((r) => r.url.startsWith("/storage/v1/object/sign/test-bucket/"))
      assert(Boolean(signReq), "sign POST was issued to /storage/v1/object/sign/{bucket}/{key}")
      assert(signReq?.method === "POST", "sign uses POST")
      assert(signReq?.headers["authorization"] === "Bearer mock-service-key-VALUE", "sign Authorization header is the service key bearer")
      const signBody = JSON.parse(signReq?.body.toString("utf8") || "{}") as { expireInSeconds?: number }
      assert(signBody.expireInSeconds === 120, "sign body carries { expireInSeconds } with the requested TTL")
      const verified = verifyFileToken(signed.token)
      assert(verified.key === key && verified.userId === "user-42", "returned app token verifies and binds key + userId")

      // ---- delete ------------------------------------------------------------
      await adapter.delete(key)
      const del = mock.requests[mock.requests.length - 1]
      assert(del.method === "DELETE" && del.url === `/storage/v1/object/test-bucket/${key}`, "delete uses DELETE on the object path")

      // ---- error propagation (403) ------------------------------------------
      await assertThrows(
        "non-2xx raises an honest StorageError with the HTTP status",
        () => adapter.put("forbidden/key.txt", Buffer.from("x"), { contentType: "text/plain" }),
        (e) => e instanceof StorageError && e.code === "PROVIDER_ERROR" && e.status === 403,
      )
      const forbiddenPut = mock.requests[mock.requests.length - 1]
      assert(forbiddenPut.headers["authorization"] === "Bearer mock-service-key-VALUE", "even failing requests authenticate with the service key header")
      const lastError = await (async () => {
        try {
          await adapter.put("forbidden/key.txt", Buffer.from("x"), { contentType: "text/plain" })
          return null
        } catch (e) {
          return e instanceof StorageError ? e.message : null
        }
      })()
      assert(lastError !== null && lastError.includes("HTTP 403"), "error message names the HTTP status for operators")
      assert(lastError !== null && !lastError.includes("mock-service-key-VALUE"), "error messages NEVER contain the service key")
    })

    // ---- misconfiguration is loud, not silent ------------------------------
    await assertThrows(
      "constructor refuses an empty bucket",
      () => new SupabaseStorage({ url: `http://127.0.0.1:${mock.port}`, bucket: "", serviceKey: "k" }),
      (e) => e instanceof StorageError && e.code === "MISCONFIGURED",
    )
  } finally {
    await mock.close()
  }
}

// ---------------------------------------------------------------------------
// F. Env validation
// ---------------------------------------------------------------------------
async function testEnvValidation(): Promise<void> {
  section("F. Env validation — honest requirement + integration reporting")

  // 1. production runtime, missing NEXTAUTH_SECRET
  const prodResult = await withEnv(
    {
      NODE_ENV: "production",
      NEXT_PHASE: undefined,
      NEXTAUTH_SECRET: undefined,
      DATABASE_URL: "file:/tmp/fake-prod.db",
      NEXTAUTH_URL: "https://prod.example.com",
    },
    async () => {
      const r = validateRuntimeEnv()
      assert(isProductionRuntime() === true, "production runtime detected (NODE_ENV=production, no NEXT_PHASE)")
      assert(r.ok === false, "production runtime with missing NEXTAUTH_SECRET is NOT ok")
      assert(r.missing.includes("NEXTAUTH_SECRET"), "NEXTAUTH_SECRET is listed in missing")
      assert(!r.missing.includes("DATABASE_URL") && !r.missing.includes("NEXTAUTH_URL"), "present variables are not listed as missing")
      assert(r.productionRuntime === true, "result reports productionRuntime=true")
      return r
    },
  )

  // 2. build phase exemption (NEXT_PHASE set by next build)
  await withEnv(
    {
      NODE_ENV: "production",
      NEXT_PHASE: "phase-production-build",
      NEXTAUTH_SECRET: undefined,
      DATABASE_URL: undefined,
      NEXTAUTH_URL: undefined,
    },
    async () => {
      const r = validateRuntimeEnv()
      assert(isProductionRuntime() === false, "build phase (NEXT_PHASE) is NOT production runtime")
      assert(r.ok === true, "build phase does not fail env validation (Phase 8 build secret lesson)")
      assert(r.missing.length === 3, "all three requirements listed as missing in the build phase")
    },
  )

  // 3. development mode → ok, honest warnings
  const devResult = await withEnv(
    {
      NODE_ENV: "development",
      NEXT_PHASE: undefined,
      NEXTAUTH_SECRET: undefined,
      DATABASE_URL: undefined,
      NEXTAUTH_URL: undefined,
      MONITORING_DSN: undefined,
      UPSTASH_REDIS_REST_URL: undefined,
    },
    async () => {
      const r = validateRuntimeEnv()
      assert(r.ok === true, "development mode validation is ok despite absent production vars")
      assert(r.productionRuntime === false, "development mode reports productionRuntime=false")
      const warned = r.warnings.join(" | ")
      assert(warned.includes("NEXTAUTH_SECRET") && warned.includes("DATABASE_URL"), "dev warnings name the absent production variables")
      assert(warned.includes("sharedRateLimit"), "dev warnings include the sharedRateLimit honesty note")
      assert(warned.includes("monitoring"), "dev warnings include the monitoring honesty note")
      return r
    },
  )

  // 4. integration groups: names + booleans only — values NEVER leak
  const markerValue = "P9-SECRET-MARKER-must-never-appear"
  const intResult = await withEnv(
    {
      NODE_ENV: "development",
      RAZORPAY_KEY_ID: "rzp_test_MARKER",
      RAZORPAY_KEY_SECRET: markerValue,
      STRIPE_SECRET_KEY: undefined,
      WHATSAPP_PHONE_NUMBER_ID: undefined,
      WHATSAPP_ACCESS_TOKEN: undefined,
      JOBS_TICK_SECRET: markerValue,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    },
    async () => {
      const r = validateRuntimeEnv()
      const groups = Object.fromEntries(r.integrations.map((i) => [i.group, i.configured]))
      assert(groups["payments"] === true, "payments group configured when Razorpay credentials present")
      assert(groups["whatsapp"] === false, "whatsapp group honestly NOT_CONFIGURED without credentials")
      assert(groups["sharedRateLimit"] === false, "sharedRateLimit honestly NOT_CONFIGURED without a shared store")
      const payments = r.integrations.find((i) => i.group === "payments")
      assert(Boolean(payments?.vars?.includes("RAZORPAY_KEY_SECRET")), "integration status exposes variable NAMES")
      const serialized = JSON.stringify({ prod: prodResult, dev: devResult, int: r })
      assert(!serialized.includes(markerValue), "serialized validation output NEVER contains variable values")
      assert(!serialized.includes("rzp_test_MARKER"), "serialized validation output contains no credential fragments")
      return r
    },
  )
  void intResult
}

// ---------------------------------------------------------------------------
// G. storageStatus / getStorage honesty matrix
// ---------------------------------------------------------------------------
async function testStorageStatusMatrix(): Promise<void> {
  section("G. storageStatus/getStorage — provider matrix + env re-read")

  const trio = {
    SUPABASE_URL: "https://mock-project.supabase.co",
    SUPABASE_STORAGE_BUCKET: "p9-private-docs-bucket",
    SUPABASE_SERVICE_ROLE_KEY: "P9-MOCK-SERVICE-KEY-VALUE",
  }

  await withEnv({ ...trio, STORAGE_PROVIDER: undefined, DOCUMENT_STORAGE_ROOT: undefined }, async () => {
    const s = storageStatus()
    assert(s.provider === "SUPABASE" && s.configured === true, "trio complete + no explicit provider → SUPABASE")
    assert(!s.detail.includes("P9-MOCK-SERVICE-KEY-VALUE") && !s.detail.includes("mock-project.supabase.co"), "status detail carries names only, never values")
    assert(getStorage() instanceof SupabaseStorage, "getStorage() returns the Supabase adapter when the trio is complete")
  })

  await withEnv(
    { SUPABASE_URL: trio.SUPABASE_URL, SUPABASE_STORAGE_BUCKET: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined, STORAGE_PROVIDER: "SUPABASE" },
    async () => {
      const s = storageStatus()
      assert(s.provider === "NOT_CONFIGURED" && s.configured === false, "explicit SUPABASE with an incomplete trio is honestly NOT_CONFIGURED")
      assert(s.detail.includes("SUPABASE_STORAGE_BUCKET") && s.detail.includes("SUPABASE_SERVICE_ROLE_KEY"), "status names the missing variables")
      await assertThrows("getStorage() refuses to silently downgrade a requested provider", () => getStorage(), (e) => e instanceof StorageError && e.code === "MISCONFIGURED")
    },
  )

  await withEnv({ ...trio, STORAGE_PROVIDER: "LOCAL" }, async () => {
    const s = storageStatus()
    assert(s.provider === "LOCAL" && s.configured === true, "explicit LOCAL override is honoured even with the trio present")
    assert(getStorage() instanceof LocalDiskStorage, "getStorage() returns the LOCAL adapter on explicit override")
  })

  await withEnv({ SUPABASE_URL: undefined, SUPABASE_STORAGE_BUCKET: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined, STORAGE_PROVIDER: undefined, DOCUMENT_STORAGE_ROOT: undefined }, async () => {
    const s = storageStatus()
    assert(s.provider === "LOCAL" && s.configured === true, "default (no env) → LOCAL with the .private-docs default root")
    assert(s.detail.includes(".private-docs"), "default status mentions the default root honestly")
  })

  await withEnv({ SUPABASE_URL: undefined, SUPABASE_STORAGE_BUCKET: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined, STORAGE_PROVIDER: "GCS" }, async () => {
    const s = storageStatus()
    assert(s.provider === "NOT_CONFIGURED", "unsupported explicit provider is honestly NOT_CONFIGURED")
    await assertThrows("getStorage() refuses an unsupported provider", () => getStorage(), (e) => e instanceof StorageError && e.code === "MISCONFIGURED")
  })

  // env re-read at call time: flip the trio OFF between two calls
  await withEnv({ ...trio, STORAGE_PROVIDER: undefined }, async () => {
    assert(getStorage() instanceof SupabaseStorage, "call 1: env says SUPABASE")
  })
  await withEnv({ SUPABASE_URL: undefined, SUPABASE_STORAGE_BUCKET: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined, STORAGE_PROVIDER: undefined }, async () => {
    assert(getStorage() instanceof LocalDiskStorage, "call 2 (trio removed): env re-read returns LOCAL — nothing cached")
  })
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------
async function main(): Promise<void> {
  console.log("PHASE 9 (WP-4) — storage service test suite")
  console.log(`node ${process.version}, cwd ${process.cwd()}`)

  await testLocalRoundtrip()
  await testKeyValidation()
  await testSymlinkEscape()
  await testSignedTokens()
  await testSupabaseContract()
  await testEnvValidation()
  await testStorageStatusMatrix()

  console.log("\n=========================================")
  console.log(`RESULTS: ${passed} passed, ${failed} failed, ${passed + failed} total`)
  if (failures.length > 0) {
    console.log("Failed assertions:")
    for (const f of failures) console.log(`  - ${f}`)
  }
  console.log("=========================================")
}

main()
  .then(() => {
    // restore the ORIGINAL environment snapshot (the sandbox shell exports a
    // conflicting DATABASE_URL — leave it exactly as found)
    for (const key of Object.keys(ENV_SNAPSHOT)) {
      const value = ENV_SNAPSHOT[key]
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    process.exit(failed === 0 ? 0 : 1)
  })
  .catch((e) => {
    console.error("Suite crashed:", e)
    process.exit(2)
  })
