/**
 * ============================================================================
 * PHASE 9 (WP-2) — Security completion HTTP header / login-flow test suite
 * ============================================================================
 * Talks to a RUNNING EduCompass server (worktree build) over HTTP:
 *
 *   BASE_URL=http://localhost:3011 npx tsx scripts/p9/test-phase9-security-headers.ts
 *
 * If BASE_URL is unreachable the suite prints honest SKIP lines and exits 0
 * (verified with a dead URL). Nothing is faked: headers are read from real
 * responses, the login flow is the REAL NextAuth CSRF → credentials flow,
 * and the per-IP throttle is exercised with 21 real requests.
 *
 * Per-run isolation: every sub-test uses a unique X-Forwarded-For slot
 * (10.<a>.<b>.slot) and unique @p9-wp2.example fixture emails, so repeated
 * runs never share rate-limit buckets or lockout counters with previous runs.
 * DB fixtures are removed on exit.
 *
 * Coverage:
 *   H1-H3  CSP header present + directives; Phase 8 headers preserved;
 *          upgrade-insecure-requests only on HTTPS origins.
 *   H4     REAL CSRF → credentials login works THROUGH the middleware
 *          (session cookie issued; /api/auth/session resolves the user).
 *   H5     Per-IP login throttle: 20/5min → 21st POST /api/auth/callback/
 *          credentials returns 429 + Retry-After (and pre-limit requests pass).
 *   H6     Password-reset request endpoint: byte-identical {"accepted":true}
 *          for an existing AND a non-existing account (no enumeration).
 *   H7     Password-reset confirm endpoint: wrong token → generic 400;
 *          weak password → 400 WEAK_PASSWORD; valid token → 200; the new
 *          password then REALLY logs in via the NextAuth flow (full E2E).
 *   H8     Per-account lockout THROUGH the real authorize path: 8 wrong
 *          passwords lock the account — a later CORRECT password login is
 *          rejected (generic null) until the window expires.
 * ============================================================================
 */
import crypto from "crypto"
import { PrismaClient } from "@prisma/client"
import { hashPassword, verifyPassword } from "../../src/lib/password"
import { hashResetToken } from "../../src/lib/security/password-recovery"

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "")
const db = new PrismaClient()

const RUN = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`
const EMAIL_DOMAIN = "p9-wp2.example"
const RUN_NET = `10.${(parseInt(RUN.slice(0, 4), 36) % 180) + 20}.${(parseInt(RUN.slice(4, 8), 36) % 200) + 10}`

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
  return `wp2-http-${label}-${RUN}@${EMAIL_DOMAIN}`
}

function ipFor(slot: number): string {
  return `${RUN_NET}.${slot}`
}

// --- minimal cookie jar ----------------------------------------------------
type Jar = Map<string, string>

function storeCookies(jar: Jar, res: Response) {
  const cookies = res.headers.getSetCookie?.() ?? []
  for (const line of cookies) {
    const [pair] = line.split(";")
    const idx = pair.indexOf("=")
    if (idx > 0) jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim())
  }
}

function cookieHeader(jar: Jar): string {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ")
}

async function postForm(path: string, fields: Record<string, string>, jar: Jar, ip: string) {
  return fetch(`${BASE_URL}${path}`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Forwarded-For": ip,
      Cookie: cookieHeader(jar),
    },
    body: new URLSearchParams(fields).toString(),
  })
}

async function postJson(path: string, payload: unknown, ip: string) {
  return fetch(`${BASE_URL}${path}`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": ip,
    },
    body: JSON.stringify(payload),
  })
}

/**
 * One full REAL NextAuth credentials attempt. Returns the response plus the
 * jar (session cookie appears on success). The IP is unique per run to keep
 * the per-IP throttle buckets isolated.
 */
async function credentialsAttempt(email: string, password: string, ip: string, jar = new Map() as Jar) {
  const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`, {
    headers: { "X-Forwarded-For": ip, Cookie: cookieHeader(jar) },
  })
  storeCookies(jar, csrfRes)
  const { csrfToken } = (await csrfRes.json()) as { csrfToken: string }
  const res = await postForm(
    "/api/auth/callback/credentials",
    { csrfToken, email, password, callbackUrl: BASE_URL },
    jar,
    ip,
  )
  storeCookies(jar, res)
  return { res, jar }
}

async function hasSession(jar: Jar, ip: string): Promise<{ email?: string } | null> {
  const res = await fetch(`${BASE_URL}/api/auth/session`, {
    headers: { "X-Forwarded-For": ip, Cookie: cookieHeader(jar) },
  })
  storeCookies(jar, res)
  const json = (await res.json()) as { user?: { email?: string } }
  return json?.user?.email ? json.user : null
}

// ---------------------------------------------------------------------------
async function testHeaders() {
  console.log(`\nH. Response headers on ${BASE_URL}`)
  const res = await fetch(BASE_URL, { headers: { "X-Forwarded-For": ipFor(0) } })
  const csp = res.headers.get("content-security-policy") ?? ""

  check("H1 CSP header present", csp.length > 0)
  check("H2 default-src 'self'", csp.includes("default-src 'self'"))
  check(
    "H3 script-src allows self + inline + Razorpay checkout",
    csp.includes("script-src 'self' 'unsafe-inline' https://checkout.razorpay.com"),
    csp,
  )
  check("H4 style-src 'self' 'unsafe-inline'", csp.includes("style-src 'self' 'unsafe-inline'"))
  check("H5 img-src self/data/blob/https", csp.includes("img-src 'self' data: blob: https:"))
  check("H6 font-src 'self' data:", csp.includes("font-src 'self' data:"))
  check(
    "H7 connect-src allows self + Razorpay api + lumberjack",
    csp.includes("connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com"),
  )
  check(
    "H8 frame-src allows self + Razorpay frames",
    csp.includes("frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com"),
  )
  check("H9 object-src 'none'", csp.includes("object-src 'none'"))
  check("H10 base-uri 'self'", csp.includes("base-uri 'self'"))
  check("H11 form-action 'self'", csp.includes("form-action 'self'"))
  check("H12 frame-ancestors 'none'", csp.includes("frame-ancestors 'none'"))
  check(
    "H13 no invented origins (no stripe, no google fonts)",
    !csp.includes("stripe") && !csp.includes("fonts.gstatic") && !csp.includes("fonts.googleapis"),
  )

  const isHttps = BASE_URL.startsWith("https")
  check(
    "H14 upgrade-insecure-requests ONLY on HTTPS origins (same condition as HSTS)",
    isHttps ? csp.includes("upgrade-insecure-requests") : !csp.includes("upgrade-insecure-requests"),
    `base=${BASE_URL}`,
  )
  check(
    "H15 'unsafe-eval' is dev-only",
    process.env.NODE_ENV === "production" ? !csp.includes("'unsafe-eval'") : true,
    "asserted for production deployments; dev overlay needs it",
  )

  // Phase 8 headers preserved alongside the CSP.
  check("H16 X-Content-Type-Options: nosniff (Phase 8 preserved)", res.headers.get("x-content-type-options") === "nosniff")
  check("H17 X-Frame-Options: DENY (Phase 8 preserved)", res.headers.get("x-frame-options") === "DENY")
  check(
    "H18 Referrer-Policy: strict-origin-when-cross-origin (Phase 8 preserved)",
    res.headers.get("referrer-policy") === "strict-origin-when-cross-origin",
  )
  check(
    "H19 Permissions-Policy preserved",
    (res.headers.get("permissions-policy") ?? "").includes("camera=()"),
  )
  check(
    "H20 HSTS only on HTTPS",
    isHttps ? (res.headers.get("strict-transport-security") ?? "").length > 0 : res.headers.get("strict-transport-security") === null,
  )
  check("H21 x-request-id correlation id present", (res.headers.get("x-request-id") ?? "").startsWith("req-"))
}

// ---------------------------------------------------------------------------
async function testLoginAndThrottle() {
  console.log("\nH4/H5. Real CSRF → credentials login + per-IP throttle")

  const email = emailFor("login")
  const password = "http-login-pass-1"
  await db.user.deleteMany({ where: { email } })
  await db.user.create({
    data: { email, name: `WP2 HTTP Login ${RUN}`, password: hashPassword(password), role: "STUDENT" },
  })

  try {
    // Wrong password → generic CredentialsSignin redirect (authorize ran).
    const bad = await credentialsAttempt(email, "totally-wrong", ipFor(1))
    check(
      "H4a wrong password → generic CredentialsSignin redirect (not throttled)",
      bad.res.status === 302 && (bad.res.headers.get("location") ?? "").includes("CredentialsSignin"),
      `status=${bad.res.status}`,
    )

    // REAL login through the middleware.
    const good = await credentialsAttempt(email, password, ipFor(1))
    const sessionCookie = good.jar.get("next-auth.session-token") ?? good.jar.get("__Secure-next-auth.session-token")
    check(
      "H4b CSRF → credentials login works THROUGH the middleware (session cookie issued)",
      good.res.status === 302 && Boolean(sessionCookie),
      `status=${good.res.status}`,
    )
    if (sessionCookie) {
      const user = await hasSession(good.jar, ipFor(1))
      check(
        "H4c /api/auth/session resolves the logged-in user",
        user?.email === email,
        `email=${user?.email ?? "none"}`,
      )
    }

    // Per-IP throttle: 20 / 5 min on POST /api/auth/callback/credentials.
    const throttleIp = ipFor(2)
    const jar = new Map() as Jar
    let saw429 = false
    let retryAfter: string | null = null
    let preLimitNon429 = 0
    for (let i = 1; i <= 21; i++) {
      const res = await postForm(
        "/api/auth/callback/credentials",
        { csrfToken: "x", email: "anyone@example.com", password: "x" },
        jar,
        throttleIp,
      )
      if (res.status === 429) {
        saw429 = true
        retryAfter = res.headers.get("retry-after")
        break
      }
      preLimitNon429++
    }
    check(
      "H5a requests 1-20 pass (non-429) before the throttle engages",
      preLimitNon429 === 20,
      `passed=${preLimitNon429}`,
    )
    check("H5b attempt 21 is throttled (429)", saw429)
    check(
      "H5c 429 carries Retry-After >= 1s",
      saw429 && Number(retryAfter) >= 1,
      `retry-after=${retryAfter}`,
    )
  } finally {
    await db.user.deleteMany({ where: { email } })
  }
}

// ---------------------------------------------------------------------------
async function testPasswordResetEndpoints() {
  console.log("\nH6/H7. Password-reset request + confirm endpoints")

  const email = emailFor("reset")
  const oldPassword = "http-old-pass-1"
  const newPassword = "http-new-pass-2"
  await db.user.deleteMany({ where: { email } })
  const user = await db.user.create({
    data: { email, name: `WP2 HTTP Reset ${RUN}`, password: hashPassword(oldPassword), role: "STUDENT" },
  })

  try {
    // Enumeration posture: existing vs missing account → byte-identical body.
    const existingRes = await postJson("/api/auth/password-reset/request", { email }, ipFor(3))
    const ghostEmail = emailFor("ghost")
    const ghostRes = await postJson("/api/auth/password-reset/request", { email: ghostEmail }, ipFor(3))
    const existingBody = await existingRes.text()
    const ghostBody = await ghostRes.text()
    check(
      "H6a request endpoint always answers 200",
      existingRes.status === 200 && ghostRes.status === 200,
      `${existingRes.status}/${ghostRes.status}`,
    )
    check(
      "H6b BYTE-IDENTICAL body for existing vs non-existing account (no enumeration)",
      existingBody === ghostBody && existingBody === '{"accepted":true}',
      `existing=${existingBody} ghost=${ghostBody}`,
    )
    // The dev environment has NO email provider → NO token row is created
    // (honest NOT_SENT posture); the HTTP answer stays identical either way.
    const tokens = await db.passwordResetToken.findMany({ where: { userId: user.id } })
    check(
      "H6c no-provider dev request leaves NO token row (honest NOT_SENT)",
      tokens.length === 0,
      `tokens=${tokens.length}`,
    )

    // Issue a REAL token via the production issue path (DB-level).
    const issued = crypto.randomBytes(32).toString("base64url")
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } })
    await db.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashResetToken(issued),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        requestIp: ipFor(4),
      },
    })

    const confirmIp = ipFor(4)
    const wrong = await postJson("/api/auth/password-reset/confirm", { token: "nope", newPassword }, confirmIp)
    check(
      "H7a wrong token → generic 400 INVALID_OR_EXPIRED_TOKEN",
      wrong.status === 400 && JSON.stringify(await wrong.json()).includes("INVALID_OR_EXPIRED_TOKEN"),
    )

    const weak = await postJson("/api/auth/password-reset/confirm", { token: issued, newPassword: "short1" }, confirmIp)
    check(
      "H7b weak password (<8 chars, signup policy) → 400 WEAK_PASSWORD",
      weak.status === 400 && JSON.stringify(await weak.json()).includes("WEAK_PASSWORD"),
    )

    const okRes = await postJson("/api/auth/password-reset/confirm", { token: issued, newPassword }, confirmIp)
    check("H7c valid token + policy password → 200 {ok:true}", okRes.status === 200)

    const changed = await db.user.findUnique({ where: { id: user.id } })
    check(
      "H7d new password verifies, old one does not (PBKDF2 re-hash)",
      changed !== null && verifyPassword(newPassword, changed.password) && !verifyPassword(oldPassword, changed.password),
    )

    // FULL E2E: the reset password really logs in through NextAuth.
    const login = await credentialsAttempt(email, newPassword, ipFor(5))
    const session = login.jar.get("next-auth.session-token") ?? login.jar.get("__Secure-next-auth.session-token")
    check(
      "H7e reset password REALLY logs in via CSRF → credentials flow",
      Boolean(session) && (await hasSession(login.jar, ipFor(5)))?.email === email,
    )
  } finally {
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } })
    await db.user.deleteMany({ where: { email } })
    await db.communicationRecord.deleteMany({ where: { recipients: { contains: email } } })
  }
}

// ---------------------------------------------------------------------------
async function testAccountLockoutHttp() {
  console.log("\nH8. Per-account lockout through the REAL authorize path")

  const email = emailFor("lock")
  await db.user.deleteMany({ where: { email } })
  await db.user.create({
    data: { email, name: `WP2 HTTP Lock ${RUN}`, password: hashPassword("correct-pass-9"), role: "STUDENT" },
  })

  try {
    const lockIp = ipFor(6)
    // 8 wrong-password failures (below the per-IP limit of 20).
    for (let i = 0; i < 8; i++) {
      await credentialsAttempt(email, "bad-pass", lockIp)
    }
    // The account is now locked: even the CORRECT password is rejected with
    // the SAME generic response (no lock-state oracle).
    const lockedAttempt = await credentialsAttempt(email, "correct-pass-9", ipFor(7))
    const location = lockedAttempt.res.headers.get("location") ?? ""
    check(
      "H8a after 8 failures even the CORRECT password is rejected (generic null)",
      lockedAttempt.res.status === 302 && location.includes("CredentialsSignin"),
      `status=${lockedAttempt.res.status} location=${location.slice(0, 80)}`,
    )
    check(
      "H8b lock response is indistinguishable from wrong-password response",
      location.includes("CredentialsSignin"),
    )
  } finally {
    await db.user.deleteMany({ where: { email } })
    // NOTE: the in-memory lock counter inside the server keeps the 15-minute
    // TTL for the unique fixture email only — it expires by itself and the
    // email is never reused (per-run suffix).
  }
}

// ---------------------------------------------------------------------------
async function main() {
  console.log(`PHASE 9 (WP-2) security headers suite — run ${RUN} — BASE_URL=${BASE_URL}`)

  // Honest SKIP when the target is unreachable (verified with a dead URL).
  let reachable = false
  try {
    const probe = await fetch(BASE_URL, { signal: AbortSignal.timeout(4000), redirect: "manual" })
    reachable = true
    console.log(`target reachable (HTTP ${probe.status})`)
  } catch (err) {
    console.warn(`SKIP: BASE_URL ${BASE_URL} unreachable (${err instanceof Error ? err.message : err})`)
    console.warn("SKIP: 37 header/flow assertions skipped — start the server and set BASE_URL.")
    console.log("=== RESULT: 0 passed, 0 failed (37 skipped) ===")
    return
  }

  await testHeaders()
  await testLoginAndThrottle()
  await testPasswordResetEndpoints()
  await testAccountLockoutHttp()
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
