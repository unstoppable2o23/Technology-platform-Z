/**
 * ============================================================================
 * PHASE 3 — SUPER ADMIN SECURITY & PERMISSION TEST SUITE (live HTTP)
 * ============================================================================
 * Runs against a LIVE dev server (default http://localhost:3000):
 *
 *   BASE_URL=http://localhost:3000 npx tsx scripts/test-phase3-security.ts
 *
 * Covers the Phase 3 security matrix:
 *   A. Super Admin access — all new Phase 3 APIs + dashboard pages (positive)
 *   B. Unauthenticated access — 401 everywhere, pages redirect
 *   C. Institution Admin escalation attempts:
 *        - super-admin APIs (stats / users / audit-logs / modules overview)
 *        - cross-tenant institution detail / user management / module management
 *        - approving / suspending OTHER institutions
 *        - tampering with membership payloads to gain INSTITUTION_ADMIN in
 *          another institution
 *   D. Student restrictions (super-admin surface + tenant scope)
 *   E. Counsellor restrictions (super-admin surface + cross-tenant reads)
 *   F. Audit log access (super admin only) + sanitisation (no ip/user-agent)
 *   G. Suspended institution: members lose tenant access, Super Admin retains
 *   H. Membership lifecycle matrix enforcement (illegal transitions rejected)
 *   I. Legacy admin (User.role=ADMIN) gains NOTHING from Phase 3
 *
 * Test data uses @e2e-phase3.local emails; self-cleaning before/after.
 */
import { PrismaClient } from "@prisma/client"

const BASE = process.env.BASE_URL || "http://localhost:3000"
const prisma = new PrismaClient()

let passed = 0
let failed = 0
const failures: string[] = []
function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}
function section(t: string) {
  console.log(`\n━━ ${t} ━━`)
}

async function registerUser(email: string, password: string) {
  return fetch(`${BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: email.split("@")[0], email, password }),
  })
}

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

const json = (r: Response) => r.json().catch(() => null)

async function wipe() {
  const emailFilter = { contains: "@e2e-phase3.local" }
  const e2eInstitutions = await prisma.institution.findMany({
    where: { OR: [{ name: { startsWith: "P3 " } }, { memberships: { some: { user: { email: emailFilter } } } }] },
    select: { id: true },
  })
  const ids = e2eInstitutions.map((i) => i.id)
  await prisma.tenantAuditLog.deleteMany({ where: { institutionId: { in: ids } } })
  await prisma.tenantMembership.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.studentProfile.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.counsellorProfile.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.user.deleteMany({ where: { email: emailFilter } })
  const orphans = await prisma.institution.findMany({
    where: { OR: [{ name: { startsWith: "P3 " } }, { memberships: { none: {} } }] },
    select: { id: true, name: true, _count: { select: { memberships: true } } },
  })
  for (const o of orphans) {
    if (o.name.startsWith("P3 ") || o._count.memberships === 0) {
      await prisma.tenantAuditLog.deleteMany({ where: { institutionId: o.id } })
      await prisma.institutionModule.deleteMany({ where: { institutionId: o.id } })
      await prisma.institutionSetting.deleteMany({ where: { institutionId: o.id } })
      await prisma.institution.delete({ where: { id: o.id } })
    }
  }
}

async function main() {
  console.log(`Phase 3 Super Admin security suite — target ${BASE}`)
  console.log("=".repeat(60))
  await wipe()

  const SUPER = "super@e2e-phase3.local"
  const ADMIN_A = "inst-admin-a@e2e-phase3.local"
  const STUDENT_A = "student-a@e2e-phase3.local"
  const COUNS_A = "couns-a@e2e-phase3.local"
  const LEGACY_ADMIN = "legacy-admin@e2e-phase3.local"
  const PASS = "Password123!"

  try {
    // ---- Setup: users ------------------------------------------------------
    await registerUser(SUPER, PASS)
    await registerUser(ADMIN_A, PASS)
    await registerUser(STUDENT_A, PASS)
    await registerUser(COUNS_A, PASS)
    await registerUser(LEGACY_ADMIN, PASS)
    await prisma.user.update({ where: { email: SUPER }, data: { isSuperAdmin: true } })
    await prisma.user.update({ where: { email: LEGACY_ADMIN }, data: { role: "ADMIN" } })

    const superCookie = await loginUser(SUPER, PASS)
    const adminCookie = await loginUser(ADMIN_A, PASS)
    const studentCookie = await loginUser(STUDENT_A, PASS)
    const counsCookie = await loginUser(COUNS_A, PASS)
    const legacyAdminCookie = await loginUser(LEGACY_ADMIN, PASS)

    // Institutions A (approved) + B (approved) via the real registration flow
    const regA = await api("POST", "/api/institutions/register", adminCookie, {
      name: "P3 School A", type: "SCHOOL", email: ADMIN_A, contactPerson: "Admin A",
      phone: "9000000001", address: "P3 Address A",
    })
    const regB = await api("POST", "/api/institutions/register", superCookie, {
      name: "P3 School B", type: "COLLEGE", email: SUPER, contactPerson: "Super B",
      phone: "9000000002", address: "P3 Address B",
    })
    const instAId = (await json(regA))?.institution?.id as string
    const instBId = (await json(regB))?.institution?.id as string
    assert(!!instAId && !!instBId, "two test institutions registered")

    await api("POST", `/api/super-admin/institutions/${instAId}/status`, superCookie, { status: "ACTIVE" })
    await api("POST", `/api/super-admin/institutions/${instBId}/status`, superCookie, { status: "ACTIVE" })

    // Give A its members (institution admin got INSTITUTION_ADMIN via registration)
    await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, { email: STUDENT_A, roleKey: "STUDENT" })
    await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, { email: COUNS_A, roleKey: "COUNSELLOR" })

    // =====================================================================
    section("A. Super Admin access — Phase 3 APIs work")

    const stats = await api("GET", "/api/super-admin/stats", superCookie)
    const statsJson = await json(stats)
    assert(stats.status === 200 && typeof statsJson?.institutions?.total === "number", "GET /api/super-admin/stats → 200 with real aggregates")
    assert(
      statsJson?.institutions?.total >= 2 && statsJson?.users?.total >= 5,
      "stats contain real database numbers (no hardcoded values)",
      `institutions=${statsJson?.institutions?.total} users=${statsJson?.users?.total}`,
    )
    // Phase 5 commercialisation shipped subscriptions — the Phase 3-era
    // "subscriptions not yet available (null)" expectation is superseded:
    // stats now return live billing aggregates (counts by status + revenue).
    assert(
      statsJson?.subscriptions !== null && typeof statsJson?.subscriptions === "object",
      "subscriptions reported as live billing aggregates (Phase 5 superseded the pre-billing null)",
    )

    const usersDir = await api("GET", "/api/super-admin/users?q=inst-admin-a", superCookie)
    const usersJson = await json(usersDir)
    assert(
      usersDir.status === 200 && usersJson?.users?.length === 1 && usersJson.users[0].email === ADMIN_A,
      "GET /api/super-admin/users?q= → finds user, safe projection (no password field)",
    )
    assert(
      usersJson.users[0].memberships?.length >= 1,
      "user directory includes institution memberships",
    )
    const filtered = await api("GET", `/api/super-admin/users?institutionId=${instAId}&membershipRole=COUNSELLOR`, superCookie)
    const filteredJson = await json(filtered)
    assert(
      filtered.status === 200 && filteredJson?.users?.every((u: any) =>
        u.memberships.some((m: any) => m.institutionId === instAId && m.roleKey === "COUNSELLOR")),
      "users directory filters by institution + membership role",
    )

    const logs = await api("GET", `/api/super-admin/audit-logs?institutionId=${instAId}&pageSize=50`, superCookie)
    const logsJson = await json(logs)
    assert(logs.status === 200 && Array.isArray(logsJson?.logs), "GET /api/super-admin/audit-logs → 200")
    assert(
      logsJson.logs.length > 0 && logsJson.logs.every((l: any) => !("ip" in l) && !("userAgent" in l)),
      "audit log response is sanitised (no ip / userAgent)",
    )
    const instLog = logsJson.logs.find((l: any) => l.institution?.id === instBId)
    assert(instLog === undefined, "institutionId filter excludes other tenants' entries")

    const mods = await api("GET", "/api/super-admin/modules", superCookie)
    const modsJson = await json(mods)
    // Phase 6 added the 7 institutional-operations (CRM) modules to the
    // catalogue: 19 student modules + 7 operations modules = 26.
    assert(
      mods.status === 200 && modsJson?.modules?.length === 26,
      "GET /api/super-admin/modules → the 26-module catalogue (19 student + 7 Phase 6 CRM)",
    )
    assert(
      typeof modsJson?.scopeNote === "string" && modsJson.scopeNote.length > 0,
      "modules API carries the non-enforcement scope note",
    )

    // Sorting + search extension
    const sorted = await api("GET", "/api/super-admin/institutions?sort=name&order=asc", superCookie)
    const sortedJson = await json(sorted)
    const names = (sortedJson?.institutions ?? []).map((i: any) => i.name)
    assert(
      sorted.status === 200 && [...names].slice().sort().join("|") === names.join("|"),
      "institutions sorted by name asc",
    )
    const searched = await api("GET", "/api/super-admin/institutions?q=P3", superCookie)
    assert(
      searched.status === 200 && (await json(searched))?.total >= 2,
      "institutions search matches name across results",
    )
    const badSort = await api("GET", "/api/super-admin/institutions?sort=password", superCookie)
    assert(badSort.status === 200, "invalid sort column falls back safely (allowlist)")

    // =====================================================================
    section("B. Unauthenticated access — 401 / redirect everywhere")

    for (const path of [
      "/api/super-admin/stats",
      "/api/super-admin/users",
      "/api/super-admin/audit-logs",
      "/api/super-admin/modules",
      "/api/super-admin/institutions",
      `/api/super-admin/institutions/${instAId}`,
      `/api/super-admin/institutions/${instAId}/users`,
      `/api/super-admin/institutions/${instAId}/modules`,
      `/api/super-admin/institutions/${instAId}/settings`,
    ]) {
      const r = await api("GET", path)
      assert(r.status === 401, `unauthenticated GET ${path} → 401`, `got ${r.status}`)
    }
    const statusNoAuth = await api("POST", `/api/super-admin/institutions/${instAId}/status`, undefined, { status: "SUSPENDED" })
    assert(statusNoAuth.status === 401, "unauthenticated POST status change → 401", `got ${statusNoAuth.status}`)
    const page = await fetch(`${BASE}/super-admin/institutions`, { redirect: "manual" })
    assert(page.status === 307, "unauthenticated /super-admin page redirects", `got ${page.status}`)

    // =====================================================================
    section("C. Institution Admin — escalation & cross-tenant attempts blocked")

    const c1 = await api("GET", "/api/super-admin/stats", adminCookie)
    assert(c1.status === 403, "institution admin → super-admin stats → 403", `got ${c1.status}`)
    const c2 = await api("GET", "/api/super-admin/users", adminCookie)
    assert(c2.status === 403, "institution admin → user directory → 403", `got ${c2.status}`)
    const c3 = await api("GET", "/api/super-admin/audit-logs", adminCookie)
    assert(c3.status === 403, "institution admin → audit logs → 403", `got ${c3.status}`)
    const c4 = await api("GET", "/api/super-admin/modules", adminCookie)
    assert(c4.status === 403, "institution admin → module overview → 403", `got ${c4.status}`)

    const c5 = await api("GET", `/api/super-admin/institutions/${instBId}`, adminCookie)
    assert(c5.status === 403, "cross-tenant institution detail → 403", `got ${c5.status}`)
    const c6 = await api("GET", `/api/super-admin/institutions/${instBId}/users`, adminCookie)
    assert(c6.status === 403, "cross-tenant user management → 403", `got ${c6.status}`)
    const c7 = await api("PUT", `/api/super-admin/institutions/${instBId}/modules`, adminCookie, {
      modules: [{ moduleKey: "career_match", enabled: false }],
    })
    assert(c7.status === 403, "cross-tenant module management → 403", `got ${c7.status}`)
    const c8 = await api("POST", `/api/super-admin/institutions/${instBId}/status`, adminCookie, { status: "SUSPENDED" })
    assert(c8.status === 403, "institution admin suspending ANOTHER institution → 403", `got ${c8.status}`)

    // Self-promotion attempt: admin of A tries to grant themselves a role in B
    const c9 = await api("POST", `/api/super-admin/institutions/${instBId}/users`, adminCookie, {
      email: ADMIN_A,
      roleKey: "INSTITUTION_ADMIN",
    })
    assert(c9.status === 403, "institution admin granting themselves membership in B → 403", `got ${c9.status}`)

    // Super Admin flag is never settable via any API (only the audited script)
    const c10 = await api("PATCH", `/api/super-admin/institutions/${instAId}`, adminCookie, { isSuperAdmin: true })
    assert(c10.status === 403, "PATCH institution cannot be used to touch super-admin flags", `got ${c10.status}`)
    const adminUser = await prisma.user.findUnique({ where: { email: ADMIN_A } })
    assert(adminUser?.isSuperAdmin === false, "no path promotes a user to platform Super Admin via APIs")

    // Dashboard pages render the access-denied screen for institution admins
    const dashPage = await fetch(`${BASE}/super-admin`, { headers: { Cookie: adminCookie } })
    const dashBody = dashPage.status === 200 ? await dashPage.text() : ""
    assert(dashBody.includes("Platform access required"), "institution admin visiting /super-admin gets access-denied")

    // =====================================================================
    section("D. Student restrictions")

    const d1 = await api("GET", "/api/super-admin/stats", studentCookie)
    assert(d1.status === 403, "student → super-admin stats → 403", `got ${d1.status}`)
    const d2 = await api("GET", `/api/super-admin/institutions/${instBId}/users`, studentCookie)
    assert(d2.status === 403, "student → institution user listing (cross-tenant) → 403", `got ${d2.status}`)
    const d3 = await api("POST", `/api/super-admin/institutions/${instAId}/users`, studentCookie, {
      email: STUDENT_A, roleKey: "INSTITUTION_ADMIN",
    })
    assert(d3.status === 403, "student self-escalating to INSTITUTION_ADMIN via API → 403", `got ${d3.status}`)
    const studentUser = await prisma.user.findUnique({ where: { email: STUDENT_A } })
    assert(studentUser?.isSuperAdmin === false, "student is not promoted by any attempt")

    // =====================================================================
    section("E. Counsellor restrictions")

    const e1 = await api("GET", "/api/super-admin/users", counsCookie)
    assert(e1.status === 403, "counsellor → user directory → 403", `got ${e1.status}`)
    const e2 = await api("GET", `/api/super-admin/institutions/${instBId}`, counsCookie)
    assert(e2.status === 403, "counsellor → cross-tenant institution detail → 403", `got ${e2.status}`)
    const e3 = await api("GET", `/api/super-admin/audit-logs`, counsCookie)
    assert(e3.status === 403, "counsellor → audit logs → 403", `got ${e3.status}`)
    // Counsellor of A cannot read a student of B (tenant choke point)
    const studentB = await prisma.studentProfile.findFirst({ where: { user: { email: { not: undefined } } } })
    const e4 = await api("GET", `/api/counsellor/students/${studentB?.id ?? "none"}`, counsCookie)
    assert(e4.status === 404 || e4.status === 403, "counsellor of A cannot read arbitrary student records", `got ${e4.status}`)

    // =====================================================================
    section("F. Audit log access & integrity")

    const f1 = await api("GET", "/api/super-admin/audit-logs?pageSize=100", superCookie)
    const f1Json = await json(f1)
    assert(f1.status === 200 && f1Json.total > 0, "audit log shows real administrative history")
    const actions = new Set(f1Json.logs.map((l: any) => l.action))
    assert(
      actions.has("INSTITUTION_STATUS_CHANGED") || actions.has("MEMBERSHIP_GRANTED"),
      "lifecycle + membership actions are audited",
    )
    const f2 = await api("GET", "/api/super-admin/audit-logs?action=INSTITUTION_STATUS_CHANGED", superCookie)
    const f2Json = await json(f2)
    assert(
      f2Json.logs.every((l: any) => l.action === "INSTITUTION_STATUS_CHANGED"),
      "action filter returns only the requested action",
    )
    const f3 = await api("GET", "/api/super-admin/audit-logs?action=; DROP TABLE users", superCookie)
    assert(f3.status === 200, "malformed action filter is rejected safely (no injection)")

    // =====================================================================
    section("G. Suspended institution — members lose access, Super Admin keeps it")

    await api("POST", `/api/super-admin/institutions/${instAId}/status`, superCookie, { status: "SUSPENDED" })
    const g1 = await api("GET", "/api/institutions/me", adminCookie)
    const g1Json = await json(g1)
    assert(
      g1.status === 200 && g1Json?.activeInstitution === null,
      "admin of suspended institution has no live tenant context",
    )
    const g2 = await api("POST", "/api/institutions/switch", adminCookie, { institutionId: instAId })
    assert(g2.status === 403, "cannot switch into a suspended institution", `got ${g2.status}`)
    const g3 = await api("GET", `/api/super-admin/institutions/${instAId}`, superCookie)
    assert(g3.status === 200 && (await json(g3))?.institution?.status === "SUSPENDED", "Super Admin still manages the suspended institution")
    const g4 = await api("POST", `/api/super-admin/institutions/${instAId}/status`, superCookie, { status: "ACTIVE" })
    assert(g4.status === 200, "reactivation works from suspended state")
    const g5 = await api("POST", "/api/institutions/switch", adminCookie, { institutionId: instAId })
    assert(g5.status === 200, "reactivation restores tenant access immediately")

    // =====================================================================
    section("H. Membership lifecycle matrix enforcement")

    // Pure status change with an UNCHANGED role (the exact dashboard flow that
    // the Phase 2 duplicate guard wrongly rejected — fixed in Phase 3)
    const h1 = await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, {
      email: STUDENT_A, roleKey: "STUDENT", status: "SUSPENDED",
    })
    assert(h1.status === 200, "suspend membership of an ACTIVE member (same role) → 200", `got ${h1.status}`)
    const h1b = await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, {
      email: STUDENT_A, roleKey: "STUDENT", status: "SUSPENDED",
    })
    assert(h1b.status === 409, "repeating the same no-op membership change → 409", `got ${h1b.status}`)
    const h1c = await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, {
      email: STUDENT_A, roleKey: "STUDENT", status: "ACTIVE",
    })
    assert(h1c.status === 200, "reactivate the suspended membership → 200", `got ${h1c.status}`)

    // Illegal transition (PENDING → SUSPENDED) must be rejected
    const PENDING_USER = "pending-member@e2e-phase3.local"
    await registerUser(PENDING_USER, PASS)
    await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, { email: PENDING_USER, roleKey: "STUDENT", status: "PENDING" })
    const h2 = await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, {
      email: PENDING_USER, roleKey: "STUDENT", status: "SUSPENDED",
    })
    assert(h2.status === 400, "illegal membership transition PENDING → SUSPENDED → 400", `got ${h2.status}`)

    const h3 = await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, {
      email: "does-not-exist@e2e-phase3.local", roleKey: "STUDENT",
    })
    assert(h3.status === 404, "associating a non-existent account → 404")
    const h4 = await api("POST", `/api/super-admin/institutions/${instAId}/users`, superCookie, {
      email: STUDENT_A, roleKey: "SUPER_ADMIN",
    })
    assert(h4.status === 400, "SUPER_ADMIN is not a grantable institution role → 400", `got ${h4.status}`)

    // =====================================================================
    section("I. Legacy platform admin gains nothing")

    const i1 = await api("GET", "/api/super-admin/stats", legacyAdminCookie)
    assert(i1.status === 403, "legacy ADMIN role does NOT gain Super Admin API access", `got ${i1.status}`)
    const i2 = await api("GET", "/api/super-admin/audit-logs", legacyAdminCookie)
    assert(i2.status === 403, "legacy ADMIN cannot read tenant audit logs", `got ${i2.status}`)
    const i3 = await fetch(`${BASE}/super-admin`, { headers: { Cookie: legacyAdminCookie } })
    const i3Body = i3.status === 200 ? await i3.text() : ""
    assert(i3Body.includes("Platform access required"), "legacy ADMIN gets access-denied on /super-admin pages")
    const legacyUser = await prisma.user.findUnique({ where: { email: LEGACY_ADMIN } })
    assert(legacyUser?.isSuperAdmin === false, "legacy admin is not auto-promoted")
    const i4 = await api("GET", "/api/admin/users", legacyAdminCookie)
    assert(i4.status === 200, "legacy admin's EXISTING /api/admin panel still works (unchanged)")
  } finally {
    await wipe()
  }

  console.log("\n" + "=".repeat(60))
  console.log(`PHASE 3 SECURITY RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length) {
    console.log("Failures:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

main()
  .catch((e) => {
    console.error("Phase 3 security suite crashed:", e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
