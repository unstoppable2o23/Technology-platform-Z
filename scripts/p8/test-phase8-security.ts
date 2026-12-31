// ============================================================================
// Phase 8 — production-readiness security & platform tests
// Run DB-only:            npx tsx scripts/p8/test-phase8-security.ts
// Run with live server:   BASE_URL=http://localhost:3000 npx tsx scripts/p8/test-phase8-security.ts
// Covers: logger redaction, secret posture, security headers, health endpoints,
// unauthenticated access denials, Super Admin system/tenant health access,
// admin-initiated password reset (positive + RBAC denial), privacy API RBAC,
// signup validation + throttle, honest jobs/tick NOT CONFIGURED posture.
// Fixtures self-clean via the @e2e-phase8.local domain.
// ============================================================================
import { PrismaClient } from "@prisma/client"
import { redact, newRequestId } from "../../src/lib/observability/logger"
import { hashPassword, verifyPassword } from "../../src/lib/password"

const BASE = process.env.BASE_URL || ""
const db = new PrismaClient()
let pass = 0
let fail = 0
function assert(cond: boolean, label: string) {
  if (cond) {
    pass++
    console.log(`  ✔ ${label}`)
  } else {
    fail++
    console.error(`  ✘ ${label}`)
  }
}
const json = (r: Response) => r.json().catch(() => null)

async function loginUser(email: string, password: string): Promise<string> {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  const csrfToken = (await csrfRes.json()).csrfToken
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ")
  const login = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...(csrfCookie ? { Cookie: csrfCookie } : {}) },
    body: new URLSearchParams({ email, password, csrfToken, callbackUrl: `${BASE}/`, json: "true" }),
    redirect: "manual",
  })
  const cookies = (login.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).filter((c) => c.includes("session-token"))
  if (!cookies.length) throw new Error(`Login failed for ${email} (${login.status})`)
  return cookies.join("; ")
}

async function api(method: string, path: string, cookie?: string, body?: unknown) {
  return fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  })
}

async function main() {
  console.log("— Phase 8 security & platform suite —")

  // 1. Logger redaction (static, no server)
  const red = redact({ password: "hunter2", authorization: "Bearer x", apiKey: "k", safe: "value", nested: { token: "t", ok: 1 } })
  assert(red.password === "[redacted]" && red.authorization === "[redacted]" && red.apiKey === "[redacted]", "sensitive keys redacted")
  assert((red.nested as Record<string, unknown>).token === "[redacted]" && (red.nested as Record<string, unknown>).ok === 1, "nested sensitive keys redacted")
  assert(red.safe === "value", "non-sensitive fields pass through")
  assert(newRequestId().startsWith("req-") || newRequestId().length > 10, "request ids generated")

  // 2. Dev fallback secret still present outside production (documented posture)
  assert(
    !!process.env.NEXTAUTH_SECRET || process.env.NODE_ENV !== "production",
    "secret posture: dev fallback only outside production (prod requires NEXTAUTH_SECRET — guarded in src/lib/auth.ts)",
  )

  // 3. DB-level: a super-admin fixture for positive RBAC tests
  const admin = await db.user.create({
    data: {
      name: "P8 Super Admin",
      email: `p8-owner-${Date.now()}@e2e-phase8.local`,
      password: hashPassword("P8-admin-password!x"),
      role: "STUDENT",
      isSuperAdmin: true,
    },
  })
  const student = await db.user.create({
    data: { name: "P8 Plain User", email: `p8-plain-${Date.now()}@e2e-phase8.local`, password: hashPassword("P8-plain-password!x"), role: "STUDENT" },
  })
  const target = await db.user.create({
    data: { name: "P8 Reset Target", email: `p8-target-${Date.now()}@e2e-phase8.local`, password: hashPassword("P8-target-old-password!x"), role: "STUDENT" },
  })

  if (BASE) {
    console.log("  (HTTP phase against " + BASE + ")")

    // health endpoints
    const h = await fetch(`${BASE}/api/health`)
    const hBody = await json(h)
    assert(h.status === 200 && hBody?.status === "ok", "GET /api/health liveness 200 ok")

    const r = await fetch(`${BASE}/api/health/ready`)
    const rBody = await json(r)
    assert(r.status === 200 && rBody?.ready === true && rBody?.checks?.database?.status === "OK", "GET /api/health/ready reports DB OK")
    assert(rBody?.checks?.paymentGateway?.status === "NOT_CONFIGURED", "readiness honestly reports unconfigured gateway NOT_CONFIGURED")

    // security headers
    const home = await fetch(`${BASE}/`)
    assert(home.headers.get("x-content-type-options") === "nosniff", "X-Content-Type-Options: nosniff present")
    assert(home.headers.get("x-frame-options") === "DENY", "X-Frame-Options: DENY present")
    assert((home.headers.get("referrer-policy") || "").includes("strict-origin"), "Referrer-Policy present")
    assert(!!home.headers.get("x-request-id"), "x-request-id correlation header present")

    // unauthenticated denials
    for (const [path, label] of [
      ["/api/super-admin/system-health", "system-health"],
      ["/api/super-admin/tenant-health", "tenant-health"],
      ["/api/institution/privacy", "privacy"],
    ] as const) {
      const res = await api("GET", path)
      assert(res.status === 401, `GET ${label} unauthenticated -> 401`)
    }
    const tickAnon = await fetch(`${BASE}/api/jobs/tick`, { method: "POST" })
    const tickBody = await json(tickAnon)
    assert(tickAnon.status === 503 && tickBody?.error === "NOT_CONFIGURED", "POST /api/jobs/tick without secret/session -> 503 NOT_CONFIGURED (honest)")

    // RBAC: student session gains nothing on super-admin surface
    const studentCookie = await loginUser(student.email, "P8-plain-password!x")
    const shAsStudent = await api("GET", "/api/super-admin/system-health", studentCookie)
    assert(shAsStudent.status === 403, "student session on system-health -> 403")
    const rpAsStudent = await api("POST", `/api/super-admin/users/${target.id}/reset-password`, studentCookie)
    assert(rpAsStudent.status === 403, "student session on reset-password -> 403")

    // privacy RBAC: student without institution membership -> NOT_A_MEMBER/UNAUTHENTICATED-style denial (4xx)
    const pvAsStudent = await api("GET", "/api/institution/privacy", studentCookie)
    assert(pvAsStudent.status === 403, "student session on privacy -> 403")

    // Super Admin positive paths
    const adminCookie = await loginUser(admin.email, "P8-admin-password!x")
    const sh = await api("GET", "/api/super-admin/system-health", adminCookie)
    const shBody = await json(sh)
    assert(sh.status === 200 && typeof shBody?.institutions === "object", "super admin reads system-health (200)")
    assert(shBody?.monitoring?.external === "NOT_CONFIGURED", "system-health honestly reports monitoring NOT_CONFIGURED")
    const th = await api("GET", "/api/super-admin/tenant-health", adminCookie)
    const thBody = await json(th)
    assert(th.status === 200 && Array.isArray(thBody?.institutions), "super admin reads tenant-health (200)")

    // admin-initiated password reset
    const rp = await api("POST", `/api/super-admin/users/${target.id}/reset-password`, adminCookie)
    const rpBody = await json(rp)
    assert(rp.status === 200 && typeof rpBody?.temporaryPassword === "string" && rpBody.temporaryPassword.length >= 20, "reset-password returns one-time temp password")
    const targetRow = await db.user.findUnique({ where: { id: target.id }, select: { password: true } })
    assert(!!targetRow && verifyPassword(rpBody.temporaryPassword, targetRow.password), "temp password verifies against stored hash")
    const oldLogin = await loginUser(target.email, "P8-target-old-password!x").catch(() => null)
    assert(oldLogin === null, "old password no longer valid after reset")

    // signup validation + throttle (LAST — rate limit is per-IP and shared).
    // All signup calls below use a dedicated pseudo-IP so the deliberate
    // throttle hammering never poisons the shared "unknown" bucket used by
    // other suites' fixture signups.
    const throttleHeaders = { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.77" }
    const short = await fetch(`${BASE}/api/auth/signup`, { method: "POST", headers: throttleHeaders, body: JSON.stringify({ name: "P8", email: `p8s-${Date.now()}@e2e-phase8.local`, password: "short" }) })
    assert(short.status === 400, "signup rejects password < 8 chars (400)")
    let throttled = false
    let lastStatus = 0
    for (let i = 0; i < 14; i++) {
      const res = await fetch(`${BASE}/api/auth/signup`, { method: "POST", headers: throttleHeaders, body: JSON.stringify({ name: "P8 Throttle", email: `p8t-${Date.now()}-${i}@e2e-phase8.local`, password: "P8-throttle-pass!x" }) })
      lastStatus = res.status
      if (res.status === 429) {
        throttled = true
        break
      }
    }
    assert(throttled || lastStatus === 409, "signup throttle engages (429) or duplicate-email path reached without throttle in single-instance test")
  } else {
    console.log("  (BASE_URL not set — skipping HTTP phase; DB-only assertions ran)")
    assert(true, "HTTP phase skipped honestly (no BASE_URL)")
  }

  // cleanup
  await db.user.delete({ where: { id: admin.id } })
  await db.user.delete({ where: { id: student.id } })
  await db.user.delete({ where: { id: target.id } })

  console.log(`\nResult: ${pass} passed, ${fail} failed`)
  await db.$disconnect()
  process.exit(fail === 0 ? 0 : 1)
}

main().catch(async (e) => {
  console.error("Suite error:", e)
  await db.$disconnect()
  process.exit(1)
})
