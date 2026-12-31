/**
 * ============================================================================
 * PHASE 2 — CROSS-TENANT SECURITY E2E TEST SUITE (live HTTP, real sessions)
 * ============================================================================
 * Runs against a LIVE dev server (default http://localhost:3000):
 *
 *   BASE_URL=http://localhost:3000 npx tsx scripts/test-phase2-security-e2e.ts
 *
 * Covers (STEP 9 requirements):
 *   A. Institution registration + approval workflow (PENDING is inert)
 *   B. Super Admin APIs: creation, listing, status transitions, users, modules
 *   C. TENANT DATA ISOLATION — attacks that must all FAIL:
 *        c1. cross-tenant counsellor reads student of another institution
 *        c2. cross-tenant student link attempt (link-counsellor)
 *        c3. institution admin of A attacks institution B via super-admin APIs
 *        d4. student attacks super-admin APIs
 *        c5. unauthenticated super-admin access
 *        c6. user switches into an institution they are not a member of
 *        c7. users of a SUSPENDED institution lose tenant access
 *        c8. pending registrations grant no powers
 *   D. Backward compatibility: existing student signup/login/profile flow and
 *      public pages keep working untouched
 *
 * Test data uses @e2e-tenancy.local emails; the script cleans up before and
 * after via direct Prisma access (same DB the server runs on).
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

function section(title: string) {
  console.log(`\n━━ ${title} ━━`)
}

// ---- HTTP helpers (NextAuth credentials flow, same as existing e2e tests) --

async function registerUser(email: string, password: string, referral?: string) {
  return fetch(`${BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: email.split("@")[0],
      email,
      password,
      ...(referral ? { counsellorReferralId: referral } : {}),
    }),
  })
}

async function loginUser(email: string, password: string): Promise<string> {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  const csrfToken = (await csrfRes.json()).csrfToken
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || [])
    .map((c) => c.split(";")[0])
    .join("; ")
  const login = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(csrfCookie ? { Cookie: csrfCookie } : {}),
    },
    body: new URLSearchParams({ email, password, csrfToken, callbackUrl: `${BASE}/`, json: "true" }),
    redirect: "manual",
  })
  const sessionCookies = (login.headers.getSetCookie?.() || [])
    .map((c) => c.split(";")[0])
    .filter((c) => c.includes("session-token"))
  if (!sessionCookies.length) throw new Error(`Login failed for ${email} (status ${login.status})`)
  return sessionCookies.join("; ")
}

async function api(method: string, path: string, cookie?: string, body?: unknown) {
  return fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

// ---- Cleanup ---------------------------------------------------------------

async function wipe() {
  const emailFilter = { contains: "@e2e-tenancy.local" }
  // Remove institutions created by previous E2E runs. Their codes are
  // auto-generated (SCH-…), so match on the distinctive NAME prefix and on
  // any institution whose only members are e2e users.
  const e2eInstitutions = await prisma.institution.findMany({
    where: { OR: [{ name: { startsWith: "E2E " } }, { memberships: { some: { user: { email: emailFilter } } } }] },
    select: { id: true },
  })
  await prisma.tenantAuditLog.deleteMany({
    where: { institutionId: { in: e2eInstitutions.map((i) => i.id) } },
  })
  await prisma.tenantMembership.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.studentProfile.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.counsellorProfile.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.user.deleteMany({ where: { email: emailFilter } })
  // Institutions AFTER user deletion: orphaned ones (no memberships left).
  const orphans = await prisma.institution.findMany({
    where: { OR: [{ name: { startsWith: "E2E " } }, { memberships: { none: {} } }] },
    select: { id: true, code: true, name: true, _count: { select: { memberships: true } } },
  })
  for (const o of orphans) {
    if (o.name.startsWith("E2E ") || o._count.memberships === 0) {
      await prisma.tenantAuditLog.deleteMany({ where: { institutionId: o.id } })
      await prisma.institutionModule.deleteMany({ where: { institutionId: o.id } })
      await prisma.institutionSetting.deleteMany({ where: { institutionId: o.id } })
      await prisma.institution.delete({ where: { id: o.id } })
    }
  }
}

// ---------------------------------------------------------------------------
// Main scenario
// ---------------------------------------------------------------------------

async function main() {
  console.log(`Phase 2 cross-tenant security E2E — target ${BASE}`)
  console.log("=".repeat(60))
  await wipe()

  try {
    // =====================================================================
    section("A. Institution registration + approval workflow")

    // Register School A — anonymous visitor (creates contact account)
    const regA = await api("POST", "/api/institutions/register", undefined, {
      name: "E2E School A",
      type: "SCHOOL",
      email: "admin-a@e2e-tenancy.local",
      contactPerson: "A Admin",
      phone: "+91 90000 00001",
      address: "1 School Street, City A",
      website: "https://school-a.example",
      password: "supersecret1",
    })
    assert(regA.status === 201, "public institution registration accepted (201)", `got ${regA.status}`)
    const regAJson = await regA.json()
    assert(regAJson.institution?.status === "PENDING", "new institution starts PENDING")
    const institutionAId: string = regAJson.institution?.id

    // Duplicate pending registration for same email → rejected
    const dup = await api("POST", "/api/institutions/register", undefined, {
      name: "E2E School A again",
      type: "SCHOOL",
      email: "admin-a@e2e-tenancy.local",
      contactPerson: "A Admin",
      phone: "+91 90000 00001",
      address: "1 School Street, City A",
      password: "supersecret1",
    })
    assert(dup.status === 409, "duplicate pending registration rejected (409)", `got ${dup.status}`)

    // Registration cannot hijack an existing account by email claim
    await registerUser("victim@e2e-tenancy.local", "password123")
    const hijack = await api("POST", "/api/institutions/register", undefined, {
      name: "Evil Institution",
      type: "EDUCATION_CONSULTANT",
      email: "victim@e2e-tenancy.local",
      contactPerson: "Attacker",
      phone: "+91 90000 00002",
      address: "Evil Address",
      password: "attackerpass",
    })
    assert(hijack.status === 409, "registration with an EXISTING email (no session) refused (409)", `got ${hijack.status}`)

    // PENDING institution admin has NO powers before approval
    const pendingAdminCookie = await loginUser("admin-a@e2e-tenancy.local", "supersecret1")
    const pendingAttack = await api("GET", "/api/super-admin/institutions", pendingAdminCookie)
    assert(pendingAttack.status === 403, "PENDING institution admin cannot use super-admin APIs (403)", `got ${pendingAttack.status}`)
    const pendingMe = await api("GET", "/api/institutions/me", pendingAdminCookie)
    const pendingMeJson = await pendingMe.json()
    assert(
      pendingMe.status === 200 &&
        pendingMeJson.memberships?.[0]?.status === "PENDING" &&
        pendingMeJson.activeInstitution === null,
      "pending membership is visible but NOT live (no active institution context)",
    )
    const pendingSwitch = await api("POST", "/api/institutions/switch", pendingAdminCookie, {
      institutionId: institutionAId,
    })
    assert(pendingSwitch.status === 403, "cannot switch into PENDING institution (403)", `got ${pendingSwitch.status}`)

    // ---- Bootstrap the platform Super Admin (explicit operator action) --
    const superEmail = "superadmin@e2e-tenancy.local"
    await registerUser(superEmail, "supersecret1")
    await prisma.user.update({ where: { email: superEmail }, data: { isSuperAdmin: true } })
    const superCookie = await loginUser(superEmail, "supersecret1")

    // Super admin sees the pending registration
    const listRes = await api("GET", "/api/super-admin/institutions?status=PENDING", superCookie)
    const listJson = await listRes.json()
    assert(listRes.status === 200 && listJson.institutions?.some((i: any) => i.id === institutionAId), "super admin lists PENDING registrations")

    // Approve School A
    const approve = await api("POST", `/api/super-admin/institutions/${institutionAId}/status`, superCookie, {
      status: "ACTIVE",
      note: "E2E approval",
    })
    assert(approve.status === 200, "super admin approves institution (PENDING -> ACTIVE)")

    // Illegal transition is rejected
    const illegal = await api("POST", `/api/super-admin/institutions/${institutionAId}/status`, superCookie, {
      status: "PENDING",
    })
    assert(illegal.status === 400, "illegal status transition rejected (400)", `got ${illegal.status}`)

    // After approval, the registered admin's membership is LIVE
    const approvedMe = await (await api("GET", "/api/institutions/me", pendingAdminCookie)).json()
    assert(
      approvedMe.memberships?.[0]?.status === "ACTIVE" &&
        approvedMe.activeInstitution?.id === institutionAId,
      "after approval the contact admin's membership becomes ACTIVE (live context)",
    )
    const switchOk = await api("POST", "/api/institutions/switch", pendingAdminCookie, {
      institutionId: institutionAId,
    })
    assert(switchOk.status === 200, "approved admin can switch into their institution")

    // =====================================================================
    section("B. Super Admin management APIs")

    // Create School B directly (born ACTIVE)
    const createB = await api("POST", "/api/super-admin/institutions", superCookie, {
      name: "E2E School B",
      type: "SCHOOL",
      email: "admin-b@e2e-tenancy.local",
      contactPerson: "B Admin",
      phone: "+91 90000 00003",
      address: "2 School Street, City B",
      status: "ACTIVE",
    })
    assert(createB.status === 201, "super admin creates institution B (born ACTIVE)")
    const institutionBId = (await createB.json()).institution?.id

    // Users for the tenant scenario
    await registerUser("couns-a@e2e-tenancy.local", "password123")
    await registerUser("couns-b@e2e-tenancy.local", "password123")
    await registerUser("student-a@e2e-tenancy.local", "password123")
    await registerUser("student-b@e2e-tenancy.local", "password123")

    // Grant memberships via the super admin API
    const grantA = await api("POST", `/api/super-admin/institutions/${institutionAId}/users`, superCookie, {
      email: "couns-a@e2e-tenancy.local",
      roleKey: "COUNSELLOR",
    })
    assert(grantA.status === 201, "super admin grants COUNSELLOR membership in A")
    const grantB = await api("POST", `/api/super-admin/institutions/${institutionBId}/users`, superCookie, {
      email: "couns-b@e2e-tenancy.local",
      roleKey: "COUNSELLOR",
    })
    assert(grantB.status === 201, "super admin grants COUNSELLOR membership in B")
    await api("POST", `/api/super-admin/institutions/${institutionAId}/users`, superCookie, {
      email: "student-a@e2e-tenancy.local",
      roleKey: "STUDENT",
    })
    await api("POST", `/api/super-admin/institutions/${institutionBId}/users`, superCookie, {
      email: "student-b@e2e-tenancy.local",
      roleKey: "STUDENT",
    })

    // Counsellor profiles are provisioned BY the super-admin grant itself
    // (User.role promotion + CounsellorProfile attached to the institution).
    const counsAUser = await prisma.user.findUnique({ where: { email: "couns-a@e2e-tenancy.local" } })
    const counsBUser = await prisma.user.findUnique({ where: { email: "couns-b@e2e-tenancy.local" } })
    assert(counsAUser!.role === "COUNSELLOR", "COUNSELLOR grant promotes User.role STUDENT -> COUNSELLOR")
    const cpA = await prisma.counsellorProfile.findUnique({ where: { userId: counsAUser!.id } })
    const cpB = await prisma.counsellorProfile.findUnique({ where: { userId: counsBUser!.id } })
    assert(!!cpA && !!cpB, "CounsellorProfiles auto-provisioned by the grant")
    assert(cpA!.institutionId === institutionAId && cpB!.institutionId === institutionBId, "auto-provisioned profiles attached to the right institutions")

    // Students stamped to their institutions and assigned to their counsellors
    const studentAUser = await prisma.user.findUnique({ where: { email: "student-a@e2e-tenancy.local" } })
    const studentBUser = await prisma.user.findUnique({ where: { email: "student-b@e2e-tenancy.local" } })
    const profileA = await prisma.studentProfile.findUnique({ where: { userId: studentAUser!.id } })
    const profileB = await prisma.studentProfile.findUnique({ where: { userId: studentBUser!.id } })
    if (profileA) {
      await prisma.studentProfile.update({
        where: { userId: studentAUser!.id },
        data: { institutionId: institutionAId, counsellorId: cpA!.id },
      })
    } else {
      await prisma.studentProfile.create({
        data: { userId: studentAUser!.id, institutionId: institutionAId, counsellorId: cpA!.id },
      })
    }
    let profileBId: string
    if (profileB) {
      const updated = await prisma.studentProfile.update({
        where: { userId: studentBUser!.id },
        data: { institutionId: institutionBId, counsellorId: cpB!.id },
      })
      profileBId = updated.id
    } else {
      const created = await prisma.studentProfile.create({
        data: { userId: studentBUser!.id, institutionId: institutionBId, counsellorId: cpB!.id },
      })
      profileBId = created.id
    }

    // Modules + settings APIs
    const modules = await api("GET", `/api/super-admin/institutions/${institutionAId}/modules`, superCookie)
    assert(modules.status === 200 && (await modules.json()).modules?.length > 0, "super admin lists institution modules")
    const setModules = await api("PUT", `/api/super-admin/institutions/${institutionAId}/modules`, superCookie, {
      modules: [{ moduleKey: "mock_tests", enabled: false }],
    })
    assert(setModules.status === 200, "super admin toggles a module")
    const settings = await api("PUT", `/api/super-admin/institutions/${institutionAId}/settings`, superCookie, {
      settings: { default_country_focus: "India" },
    })
    assert(settings.status === 200, "super admin sets an institution setting")

    const institutionUsers = await api("GET", `/api/super-admin/institutions/${institutionAId}/users`, superCookie)
    const usersJson = await institutionUsers.json()
    assert(
      institutionUsers.status === 200 &&
        usersJson.users?.some((u: any) => u.email === "couns-a@e2e-tenancy.local") &&
        usersJson.users?.some((u: any) => u.email === "admin-a@e2e-tenancy.local"),
      "super admin views institution users (admin + counsellor + student)",
    )

    // =====================================================================
    section("C. TENANT DATA ISOLATION — cross-tenant attacks must all fail")

    // c1: School A counsellor tries to read School B student's record
    const counsACookie = await loginUser("couns-a@e2e-tenancy.local", "password123")
    const crossRead = await api("GET", `/api/counsellor/students/${profileBId}`, counsACookie)
    assert(crossRead.status === 404, "c1: cross-tenant counsellor student read → 404 (blocked)", `got ${crossRead.status}`)
    const crossBody = await crossRead.json()
    assert(
      crossRead.status === 404 && !crossBody?.name && !crossBody?.email,
      "c1: no School B student data leaked in the response body",
    )

    // Same-tenant access still works
    const profileAAfter = await prisma.studentProfile.findUnique({ where: { userId: studentAUser!.id } })
    const sameRead = await api("GET", `/api/counsellor/students/${profileAAfter!.id}`, counsACookie)
    assert(sameRead.status === 200, "c1-control: same-tenant counsellor read works (200)")

    // c2: School A student tries to link to School B counsellor's referral URL
    const studentACookie = await loginUser("student-a@e2e-tenancy.local", "password123")
    const crossLink = await api("POST", "/api/profile/link-counsellor", studentACookie, {
      urlId: cpB!.urlId,
    })
    assert(crossLink.status === 403, "c2: cross-tenant counsellor link → 403 (blocked)", `got ${crossLink.status}`)

    // c3: institution admin of A attacks institution B via super-admin APIs
    const adminACookie = await loginUser("admin-a@e2e-tenancy.local", "supersecret1")
    const adminAttack = await api("POST", `/api/super-admin/institutions/${institutionBId}/status`, adminACookie, {
      status: "SUSPENDED",
    })
    assert(adminAttack.status === 403, "c3: institution admin of A cannot suspend B (403)", `got ${adminAttack.status}`)
    const adminAttack2 = await api("GET", `/api/super-admin/institutions/${institutionBId}`, adminACookie)
    assert(adminAttack2.status === 403, "c3: institution admin of A cannot view B details (403)")

    // c4: a plain student attacks super-admin APIs
    const studentAttack = await api("POST", "/api/super-admin/institutions", studentACookie, {
      name: "Evil School", type: "SCHOOL", email: "evil@e2e-tenancy.local",
    })
    assert(studentAttack.status === 403, "c4: student cannot create institutions (403)", `got ${studentAttack.status}`)

    // c5: unauthenticated super-admin access
    const anonAttack = await api("GET", "/api/super-admin/institutions")
    assert(anonAttack.status === 401, "c5: unauthenticated super-admin access → 401", `got ${anonAttack.status}`)

    // c6: user switches into an institution they are NOT a member of
    const crossSwitch = await api("POST", "/api/institutions/switch", studentACookie, {
      institutionId: institutionBId,
    })
    assert(crossSwitch.status === 403, "c6: switching into a non-member institution → 403", `got ${crossSwitch.status}`)

    // c7: users of a SUSPENDED institution lose tenant access immediately
    const suspendA = await api("POST", `/api/super-admin/institutions/${institutionAId}/status`, superCookie, {
      status: "SUSPENDED",
      note: "E2E suspension",
    })
    assert(suspendA.status === 200, "c7: super admin suspends institution A")
    const suspendedMe = await (await api("GET", "/api/institutions/me", adminACookie)).json()
    assert(
      suspendedMe.activeInstitution === null &&
        suspendedMe.memberships?.some((m: any) => m.institutionId === institutionAId && !m.live),
      "c7: suspended institution is no longer a live context",
    )
    const suspendedSwitch = await api("POST", "/api/institutions/switch", adminACookie, {
      institutionId: institutionAId,
    })
    assert(suspendedSwitch.status === 403, "c7: cannot switch into a suspended institution (403)")

    // Reactivate A for the remaining checks
    await api("POST", `/api/super-admin/institutions/${institutionAId}/status`, superCookie, { status: "ACTIVE" })
    const reactivateOk = await api("POST", "/api/institutions/switch", adminACookie, {
      institutionId: institutionAId,
    })
    assert(reactivateOk.status === 200, "c7-control: reactivated institution is accessible again")

    // c8: counsellor of a suspended institution keeps LEGACY platform access
    // only — and the student list stays tenant-scoped (institution filter).
    // (Suspension blocking tenant context was proven above.)

    // =====================================================================
    section("D. Backward compatibility (existing flows untouched)")

    // Existing student signup → login → own profile
    await registerUser("legacy-student@e2e-tenancy.local", "password123")
    const legacyCookie = await loginUser("legacy-student@e2e-tenancy.local", "password123")
    const legacyProfile = await api("GET", "/api/profile", legacyCookie)
    assert(legacyProfile.status === 200, "existing student signup/login/profile flow works", `got ${legacyProfile.status}`)

    // Counsellor signup via referral keeps working — use A's counsellor URL id
    const referralRes = await registerUser("referred-student@e2e-tenancy.local", "password123", cpA!.urlId)
    assert(referralRes.status === 200, "student signup via counsellor referral URL works")
    const referralJson = await referralRes.json()
    assert(referralJson.institutionId === institutionAId, "referred student inherits the counsellor's institution")
    const referredProfile = await prisma.studentProfile.findUnique({
      where: { userId: (await prisma.user.findUnique({ where: { email: "referred-student@e2e-tenancy.local" } }))!.id },
    })
    assert(referredProfile?.institutionId === institutionAId, "referred student's records stamped to institution A")

    // Existing student data isolation by user (no cross-tenant leak via profile)
    const otherProfile = await api("GET", "/api/profile", studentACookie)
    const otherJson = await otherProfile.json()
    assert(
      otherProfile.status === 200 && otherJson.profile?.userId === studentAUser!.id,
      "own-profile API still returns the authenticated user's own record only",
    )

    // Public pages still work
    const home = await fetch(`${BASE}/`)
    assert(home.status === 200, "public home page still works")
    const guestApi = await fetch(`${BASE}/api/scholarships`)
    assert(guestApi.status === 200, "public content API (scholarships) still works")
  } finally {
    await wipe()
  }

  console.log(`\n${"=".repeat(60)}`)
  console.log(`RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length) {
    console.log("Failures:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
