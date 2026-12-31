/**
 * ============================================================================
 * PHASE 9 (WP-2) — Security completion DB-level test suite
 * ============================================================================
 * Real database (db/dev-wp.db via the pinned DATABASE_URL), no mocks for the
 * DB paths. Self-cleaning: every fixture uses per-run unique
 * `@p9-wp2.example` addresses / institution code and is deleted afterwards
 * (users cascade PasswordResetToken + AuditLog rows; the tenant-audit rows and
 * the fixture institution are removed explicitly; CommunicationRecords are
 * matched by the fixture recipient address).
 *
 *   DATABASE_URL=file:/home/z/.../db/dev-wp.db npx tsx scripts/p9/test-phase9-security.ts
 *
 * Coverage:
 *   A. Per-account login lockout — locks at the limit (8 failures / 15 min),
 *      cleared on success, per-account isolation.
 *   B. Password recovery — honest no-provider delivery (NO token row),
 *      hashed-token issue (sha256-only storage, 30-min expiry, requestIp),
 *      wrong / weak-password / expired / reused token rejection, confirm
 *      changes the password (old no longer verifies via verifyPassword),
 *      other-token invalidation, AuditLog + TenantAuditLog written, login
 *      lockout cleared by a completed reset.
 *   C. Upstash REST store contract with MOCKED fetch — the /pipeline payload
 *      (INCR + EXPIRE NX + PTTL / GET + PTTL / DEL) is asserted byte-for-byte,
 *      plus fail-open behaviour when the store errors.
 *
 * NOTE on honest delivery: sendTransactionalEmail answers
 * NO_PROVIDER_CONFIGURED when no email provider is configured — the expected
 * dev outcome. The suite NEVER fakes delivery; the token-issue mechanics are
 * exercised through the real issuePasswordResetToken() production function.
 * ============================================================================
 */
import crypto from "crypto"
import { PrismaClient } from "@prisma/client"
import { hashPassword, verifyPassword } from "../../src/lib/password"
import {
  LOGIN_FAILURE_LIMIT,
  LOGIN_FAILURE_WINDOW_MS,
  getAccountLockState,
  recordLoginFailure,
  clearLoginFailures,
} from "../../src/lib/security/login-throttle"
import {
  issuePasswordResetToken,
  requestPasswordReset,
  confirmPasswordReset,
  hashResetToken,
  PASSWORD_MIN_LENGTH,
} from "../../src/lib/security/password-recovery"
import {
  UpstashRestRateLimitStore,
  rateLimitAsync,
  peekRateLimit,
  resetRateLimit,
} from "../../src/lib/rate-limit"

const db = new PrismaClient()

const RUN = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`
const EMAIL_DOMAIN = "p9-wp2.example"
const RUN_IP_BASE = `10.207.${(parseInt(RUN.slice(0, 4), 36) % 200) + 10}`

let pass = 0
let fail = 0
const failures: string[] = []

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    pass++
    console.log(`  ok    ${name}`)
  } else {
    fail++
    failures.push(detail ? `${name} — ${detail}` : name)
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`)
  }
}

function emailFor(label: string): string {
  return `wp2-${label}-${RUN}@${EMAIL_DOMAIN}`
}

function ipFor(slot: number): string {
  return `${RUN_IP_BASE}.${slot}`
}

// ---------------------------------------------------------------------------
// A. Per-account login lockout (shared rate-limit store, in-memory default)
// ---------------------------------------------------------------------------
async function testAccountLockout() {
  console.log("\nA. Per-account login lockout (8 failures / 15 min, keyed login:acct:<emailLower>)")
  const acctA = emailFor("lockA")
  const acctB = emailFor("lockB")
  const keyA = `login:acct:${acctA}`
  const keyB = `login:acct:${acctB}`

  try {
    const fresh = await getAccountLockState(acctA)
    check("A1 fresh account is not locked (failures=0)", !fresh.locked && fresh.failures === 0)

    // 8 recorded failures within the 15-minute window → locked.
    for (let i = 0; i < LOGIN_FAILURE_LIMIT; i++) await recordLoginFailure(acctA)
    const locked = await getAccountLockState(acctA)
    check(
      `A2 lockout engages AT the limit (${LOGIN_FAILURE_LIMIT} failures)`,
      locked.locked && locked.failures === LOGIN_FAILURE_LIMIT,
      `locked=${locked.locked} failures=${locked.failures}`,
    )
    check("A3 lock window is 15 minutes", LOGIN_FAILURE_WINDOW_MS === 15 * 60 * 1000)
    check(
      "A4 retryAfterMs points inside the 15-min window",
      locked.retryAfterMs > 0 && locked.retryAfterMs <= LOGIN_FAILURE_WINDOW_MS,
      `retryAfterMs=${locked.retryAfterMs}`,
    )

    // A successful login clears the counter.
    await clearLoginFailures(acctA)
    const cleared = await getAccountLockState(acctA)
    check(
      "A5 counter cleared on success (locked=false, failures=0)",
      !cleared.locked && cleared.failures === 0,
    )

    // Per-account isolation: failures on B never touch A.
    for (let i = 0; i < 3; i++) await recordLoginFailure(acctB)
    const afterB = await getAccountLockState(acctA)
    const b = await getAccountLockState(acctB)
    check(
      "A6 per-account isolation (A stays 0 while B holds 3)",
      afterB.failures === 0 && b.failures === 3,
      `A=${afterB.failures} B=${b.failures}`,
    )
    check(
      "A7 below the limit B is not locked",
      !b.locked,
    )
  } finally {
    await resetRateLimit(keyA)
    await resetRateLimit(keyB)
  }
}

// ---------------------------------------------------------------------------
// B. Password recovery (hashed single-use tokens)
// ---------------------------------------------------------------------------
async function testPasswordRecovery() {
  console.log("\nB. Password recovery — hashed single-use tokens + audits")

  const oldPassword = "old-password-9"
  const newPassword = "new-password-42"

  // Fixture institution + user (per-run unique).
  const institution = await db.institution.create({
    data: {
      code: `P9WP2-${RUN.toUpperCase()}`,
      name: `P9 WP2 Fixture Institution ${RUN}`,
      type: "UNIVERSITY",
      status: "ACTIVE",
    },
  })
  const user = await db.user.create({
    data: {
      email: emailFor("reset"),
      name: `P9 WP2 Reset Fixture ${RUN}`,
      password: hashPassword(oldPassword),
      role: "STUDENT",
      activeInstitutionId: institution.id,
    },
  })

  try {
    // B1 — requestPasswordReset with NO email provider configured (dev):
    // honest NOT_SENT + NO token row.
    const req = await requestPasswordReset({ email: user.email, requestIp: ipFor(1) })
    check(
      "B1 no-provider request reports NOT_SENT_NO_PROVIDER_CONFIGURED (honest)",
      req.delivery === "NOT_SENT_NO_PROVIDER_CONFIGURED",
      `delivery=${req.delivery}`,
    )
    const rowsAfterReq = await db.passwordResetToken.findMany({ where: { userId: user.id } })
    check(
      "B2 no-provider request creates NO token row",
      rowsAfterReq.length === 0,
      `rows=${rowsAfterReq.length}`,
    )

    // B3 — unknown account: identical internal handling, no crash, no row.
    const ghost = emailFor("ghost")
    const ghostReq = await requestPasswordReset({ email: ghost, requestIp: ipFor(1) })
    check(
      "B3 unknown account answered identically (USER_NOT_FOUND internally, no throw)",
      ghostReq.delivery === "USER_NOT_FOUND",
    )

    // B4 — the REAL issue path: 32-byte token, sha256-only storage.
    const issued = await issuePasswordResetToken(user.id, ipFor(2))
    check(
      "B4 token is 43-char base64url (32 CSPRNG bytes)",
      /^[A-Za-z0-9_-]{43}$/.test(issued.token),
      `len=${issued.token.length}`,
    )
    const stored = await db.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(issued.token) } })
    check("B5 lookup by sha256(token) finds the row", stored !== null)
    if (stored) {
      check(
        "B6 stored tokenHash === sha256(clear token)",
        stored.tokenHash === hashResetToken(issued.token),
      )
      check(
        "B7 clear token never stored (hash differs from clear value; no substring)",
        stored.tokenHash !== issued.token && !stored.tokenHash.includes(issued.token.slice(0, 20)),
      )
      const ttlMin = (stored.expiresAt.getTime() - Date.now()) / 60000
      check(
        "B8 expiry ≈ 30 minutes",
        ttlMin > 29 && ttlMin <= 30.5,
        `ttl=${ttlMin.toFixed(2)}min`,
      )
      check("B9 requestIp recorded", stored.requestIp === ipFor(2), `ip=${stored.requestIp}`)
    }

    // B10 — a second issue replaces the first (request-side invalidation).
    const issued2 = await issuePasswordResetToken(user.id, ipFor(2))
    const pending = await db.passwordResetToken.findMany({ where: { userId: user.id } })
    check(
      "B10 second request keeps only ONE pending token (newest)",
      pending.length === 1 && pending[0].tokenHash === hashResetToken(issued2.token),
      `pending=${pending.length}`,
    )
    // Continue with issued2; deleteMany removed issued's row.
    const wrongTokenResult = await confirmPasswordReset({
      token: issued.token, // first token was invalidated by the second request
      newPassword,
    })
    check(
      "B11 superseded token rejected generically",
      wrongTokenResult.ok === false && wrongTokenResult.error === "INVALID_TOKEN",
    )

    // B12 — wrong (never issued) token rejected; password untouched.
    const wrong = await confirmPasswordReset({ token: "definitely-not-a-token", newPassword })
    check(
      "B12 unknown token rejected generically (INVALID_TOKEN)",
      wrong.ok === false && wrong.error === "INVALID_TOKEN",
    )
    check(
      "B13 password unchanged after invalid attempts",
      verifyPassword(oldPassword, (await db.user.findUnique({ where: { id: user.id } }))!.password),
    )

    // B14 — weak password (< signup policy 8 chars) rejected; token NOT consumed.
    const weak = await confirmPasswordReset({
      token: issued2.token,
      newPassword: "short1",
    })
    check(
      `B14 weak password (<${PASSWORD_MIN_LENGTH} chars) rejected as WEAK_PASSWORD`,
      weak.ok === false && weak.error === "WEAK_PASSWORD",
    )
    const stillPending = await db.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(issued2.token) } })
    check(
      "B15 weak-password attempt did NOT consume the token",
      stillPending !== null && stillPending.usedAt === null,
    )

    // B16 — pre-create a SECOND pending token row (concurrent-request
    // precondition) so the confirm-side other-token invalidation is testable.
    const otherToken = crypto.randomBytes(32).toString("base64url")
    await db.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashResetToken(otherToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        requestIp: ipFor(3),
      },
    })

    // Seed a couple of login failures — a completed reset must clear them.
    await recordLoginFailure(user.email)

    const beforeAudits = {
      audit: await db.auditLog.count({ where: { targetUserId: user.id, action: "auth.password.reset_completed" } }),
      tenant: await db.tenantAuditLog.count({
        where: { institutionId: institution.id, action: "auth.password.reset_completed" },
      }),
    }
    check(
      "B16 no reset audits exist before confirm",
      beforeAudits.audit === 0 && beforeAudits.tenant === 0,
    )

    const ok = await confirmPasswordReset({
      token: issued2.token,
      newPassword,
      requestIp: ipFor(4),
      userAgent: "p9-wp2-suite",
    })
    check("B17 valid token + policy password confirm succeeds", ok.ok === true)

    const changed = await db.user.findUnique({ where: { id: user.id } })
    check(
      "B18 new password verifies via verifyPassword (PBKDF2-SHA512 100k)",
      changed !== null && verifyPassword(newPassword, changed.password),
    )
    check(
      "B19 OLD password no longer verifies",
      changed !== null && !verifyPassword(oldPassword, changed.password),
    )

    const usedRow = await db.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(issued2.token) } })
    check("B20 token marked used (usedAt set)", usedRow !== null && usedRow.usedAt !== null)

    const pendingAfter = await db.passwordResetToken.findMany({ where: { userId: user.id, usedAt: null } })
    check(
      "B21 other pending tokens invalidated (only the used row remains)",
      pendingAfter.length === 0,
      `unusedPending=${pendingAfter.length}`,
    )

    const audits = {
      audit: await db.auditLog.findFirst({
        where: { targetUserId: user.id, action: "auth.password.reset_completed" },
      }),
      tenant: await db.tenantAuditLog.findFirst({
        where: { institutionId: institution.id, action: "auth.password.reset_completed" },
      }),
    }
    check(
      "B22 AuditLog written (auth.password.reset_completed, actor=self)",
      audits.audit !== null && audits.audit.actorId === user.id,
    )
    check(
      "B23 TenantAuditLog written in the user's tenant context",
      audits.tenant !== null && audits.tenant.actorUserId === user.id && audits.tenant.ip === ipFor(4),
    )
    const auditJson = audits.audit ? JSON.parse(audits.audit.newValue ?? "{}") : {}
    check(
      "B24 audit newValue contains method only — NEVER password material",
      auditJson.method === "PASSWORD_RESET_TOKEN" &&
        !(audits.audit!.newValue ?? "").includes(newPassword) &&
        !(audits.audit!.newValue ?? "").includes(hashResetToken(newPassword)),
    )

    const afterReset = await getAccountLockState(user.email)
    check(
      "B25 completed reset clears the login lockout",
      !afterReset.locked && afterReset.failures === 0,
      `failures=${afterReset.failures}`,
    )

    // B26 — the same token CANNOT be reused.
    const reuse = await confirmPasswordReset({ token: issued2.token, newPassword: "another-pass-77" })
    check(
      "B26 reused token rejected generically",
      reuse.ok === false && reuse.error === "INVALID_TOKEN",
    )

    // B27 — expired token rejected.
    const expired = await issuePasswordResetToken(user.id, ipFor(5))
    await db.passwordResetToken.update({
      where: { tokenHash: hashResetToken(expired.token) },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    })
    const expiredResult = await confirmPasswordReset({ token: expired.token, newPassword })
    check(
      "B27 expired token rejected generically (INVALID_TOKEN)",
      expiredResult.ok === false && expiredResult.error === "INVALID_TOKEN",
    )
    const pwAfterExpired = await db.user.findUnique({ where: { id: user.id } })
    check(
      "B28 expired-token attempt left the password untouched",
      pwAfterExpired !== null && verifyPassword(newPassword, pwAfterExpired.password),
    )
  } finally {
    // --- Self-cleaning (per-run fixtures) ---
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } })
    await db.auditLog.deleteMany({ where: { targetUserId: user.id } })
    await db.tenantAuditLog.deleteMany({ where: { institutionId: institution.id, action: "auth.password.reset_completed" } })
    await db.user.delete({ where: { id: user.id } })
    await db.institution.delete({ where: { id: institution.id } }).catch(() => undefined)
    await db.communicationRecord.deleteMany({ where: { recipients: { contains: emailFor("reset") } } })
    await resetRateLimit(`login:acct:${user.email.toLowerCase()}`)
    await resetRateLimit(`pwd-reset:email:${user.email.toLowerCase()}`)
  }
}

// ---------------------------------------------------------------------------
// C. Upstash REST store contract (mocked fetch) — pipeline payload asserted
// ---------------------------------------------------------------------------
async function testUpstashContract() {
  console.log("\nC. Upstash REST store contract (mocked fetch, pipeline payload asserted)")

  const captured: Array<{ url: string; auth: string | null; body: string }> = []
  let canned: Array<{ result: unknown }> = []
  let throwNext = false
  const realFetch = globalThis.fetch

  globalThis.fetch = (async (input: any, init?: any) => {
    if (throwNext) throw new Error("network down (simulated)")
    captured.push({
      url: String(input),
      auth: init?.headers?.Authorization ?? null,
      body: typeof init?.body === "string" ? init.body : String(init?.body ?? ""),
    })
    return new Response(JSON.stringify(canned), { status: 200 })
  }) as typeof fetch

  try {
    const store = new UpstashRestRateLimitStore("https://example-upstash.rest/", "p9-wp2-mock-token")
    const key = `login:acct:p9wp2-upstash-${RUN}@${EMAIL_DOMAIN}`
    const windowMs = 15 * 60 * 1000

    // C1 — hit pipeline payload: INCR + EXPIRE(NX) + PTTL.
    canned = [{ result: 1 }, { result: 1 }, { result: 900000 }]
    const first = await store.hit(key, 8, windowMs)
    const c1 = captured[captured.length - 1]
    check(
      "C1 hit posts INCR+EXPIRE NX+PTTL to /pipeline",
      c1.url === "https://example-upstash.rest/pipeline" &&
        c1.auth === "Bearer p9-wp2-mock-token" &&
        c1.body === JSON.stringify([["INCR", key], ["EXPIRE", key, "900", "NX"], ["PTTL", key]]),
      `body=${c1.body}`,
    )
    check(
      "C2 hit result: ok=true, remaining=limit-1",
      first.ok === true && first.remaining === 7 && first.retryAfterMs === 0,
      `ok=${first.ok} remaining=${first.remaining}`,
    )

    // C3 — over the limit → ok=false with PTTL-derived retry hint.
    canned = [{ result: 9 }, { result: 1 }, { result: 300000 }]
    const blocked = await store.hit(key, 8, windowMs)
    check(
      "C3 over-limit hit returns ok=false + PTTL retry hint",
      blocked.ok === false && blocked.remaining === 0 && blocked.retryAfterMs === 300000,
      `ok=${blocked.ok} retryAfterMs=${blocked.retryAfterMs}`,
    )

    // C4 — peek: GET + PTTL (no consumption).
    canned = [{ result: "5" }, { result: 120000 }]
    const peeked = await store.peek(key, windowMs)
    const c4 = captured[captured.length - 1]
    check(
      "C4 peek posts GET+PTTL and maps count/retryAfter",
      c4.body === JSON.stringify([["GET", key], ["PTTL", key]]) &&
        peeked.count === 5 &&
        peeked.retryAfterMs === 120000,
      `body=${c4.body} count=${peeked.count}`,
    )
    canned = [{ result: null }, { result: -1 }]
    const emptyPeek = await store.peek(key, windowMs)
    check(
      "C5 missing key peeks as count=0",
      emptyPeek.count === 0 && emptyPeek.retryAfterMs === 0,
    )

    // C6 — reset: DEL.
    canned = [{ result: 1 }]
    await store.reset(key)
    const c6 = captured[captured.length - 1]
    check(
      "C6 reset posts DEL to /pipeline",
      c6.body === JSON.stringify([["DEL", key]]),
      `body=${c6.body}`,
    )

    // C7 — integer-string results parse (Upstash returns strings for some cmds).
    canned = [{ result: "3" }, { result: "1" }, { result: "600000" }]
    const str = await store.hit(key, 8, windowMs)
    check(
      "C7 string-encoded counters parse correctly",
      str.ok === true && str.remaining === 5,
      `remaining=${str.remaining}`,
    )

    // C8 — fail-open: rateLimitAsync wrappers swallow store errors (env store).
    const savedUrl = process.env.UPSTASH_REDIS_REST_URL
    const savedToken = process.env.UPSTASH_REDIS_REST_TOKEN
    process.env.UPSTASH_REDIS_REST_URL = "https://example-upstash.rest"
    process.env.UPSTASH_REDIS_REST_TOKEN = "p9-wp2-mock-token"
    throwNext = true
    try {
      const openHit = await rateLimitAsync("login:acct:p9wp2-failopen@p9-wp2.example", 8, windowMs)
      const openPeek = await peekRateLimit("login:acct:p9wp2-failopen@p9-wp2.example", windowMs)
      await resetRateLimit("login:acct:p9wp2-failopen@p9-wp2.example")
      check(
        "C8 store failure fails OPEN (hit ok=true, peek count=0, reset no-throw)",
        openHit.ok === true && openPeek.count === 0,
      )
    } finally {
      // Restore env. NOTE: the module-level store singleton keeps the Upstash
      // instance for the remainder of this process (tests after this section
      // must not rely on the memory store).
      if (savedUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL
      else process.env.UPSTASH_REDIS_REST_URL = savedUrl
      if (savedToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN
      else process.env.UPSTASH_REDIS_REST_TOKEN = savedToken
      throwNext = false
    }
  } finally {
    globalThis.fetch = realFetch
  }
}

async function main() {
  console.log(`PHASE 9 (WP-2) security completion suite — run ${RUN}`)
  console.log(`fixtures: *@${EMAIL_DOMAIN}, IPs ${RUN_IP_BASE}.*`)
  await testAccountLockout()
  await testPasswordRecovery()
  await testUpstashContract()
  console.log(`\n=== RESULT: ${pass} passed, ${fail} failed (total ${pass + fail}) ===`)
  if (failures.length) {
    console.error("Failed assertions:")
    for (const f of failures) console.error(`  - ${f}`)
    process.exitCode = 1
  }
}

main()
  .catch((err) => {
    console.error("SUITE CRASHED:", err)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
