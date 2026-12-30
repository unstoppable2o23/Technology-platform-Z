/**
 * ============================================================================
 * PHASE 2 — TENANCY UNIT TEST SUITE (database + guard layer, no server needed)
 * ============================================================================
 * Runs directly against the local (SQLite) database using PrismaClient:
 *   1.  Institution lifecycle rules (status transition matrix)
 *   2.  Institution code generation (uniqueness, prefixes)
 *   3.  Tenant permission resolution (role defaults, DB overrides,
 *       membership overrides, PARENT deny-by-default)
 *   4.  verifyCounsellorStudentAccess cross-tenant guard — the choke point
 *       used by every counsellor route (School A counsellor vs School B
 *       student, legacy null-institution behaviour)
 *   5.  assertRecordTenant anti-IDOR guard
 *   6.  TenantMembership unique constraint (one role per user per institution)
 *
 * All test data uses emails under @tenancy-test.local and is cleaned up
 * before and after every run.
 *
 * Usage: npx tsx scripts/test-phase2-tenancy.ts
 */
import { PrismaClient } from "@prisma/client"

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

// ---------------------------------------------------------------------------
// Cleanup helpers
// ---------------------------------------------------------------------------

async function wipe() {
  // Scoped to THIS SUITE's test data only (@tenancy-test.local users,
  // TST-prefixed institutions) — safe to run on any environment, including
  // one that already ran the default-tenant backfill.
  const emailFilter = { contains: "@tenancy-test.local" }
  const testInstitutions = await prisma.institution.findMany({
    where: { code: { startsWith: "TST-" } },
    select: { id: true },
  })
  const testIds = testInstitutions.map((i) => i.id)
  await prisma.tenantAuditLog.deleteMany({ where: { institutionId: { in: testIds } } })
  await prisma.tenantMembership.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.institutionModule.deleteMany({ where: { institutionId: { in: testIds } } })
  await prisma.institutionSetting.deleteMany({ where: { institutionId: { in: testIds } } })
  await prisma.studentProfile.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.counsellorProfile.deleteMany({ where: { user: { email: emailFilter } } })
  await prisma.user.deleteMany({ where: { email: emailFilter } })
  await prisma.institution.deleteMany({ where: { code: { startsWith: "TST-" } } })
}

async function mkUser(email: string, role = "STUDENT") {
  return prisma.user.create({
    data: {
      email,
      name: email.split("@")[0],
      password: "test-only-not-a-real-hash",
      role,
    },
  })
}

// ---------------------------------------------------------------------------
// Test sections
// ---------------------------------------------------------------------------

async function testLifecycleRules() {
  section("1. Institution status lifecycle rules")
  const {
    INSTITUTION_STATUS_TRANSITIONS,
    canTransitionInstitutionStatus,
    isInstitutionType,
    isInstitutionStatus,
    TENANT_ROLES,
    isTenantRole,
  } = await import("../src/lib/tenant/constants")

  // PENDING can be approved or rejected
  assert(canTransitionInstitutionStatus("PENDING", "ACTIVE"), "PENDING -> ACTIVE allowed (approval)")
  assert(canTransitionInstitutionStatus("PENDING", "INACTIVE"), "PENDING -> INACTIVE allowed (rejection)")
  assert(!canTransitionInstitutionStatus("PENDING", "SUSPENDED"), "PENDING -> SUSPENDED blocked")
  // ACTIVE can be suspended / deactivated
  assert(canTransitionInstitutionStatus("ACTIVE", "SUSPENDED"), "ACTIVE -> SUSPENDED allowed")
  assert(canTransitionInstitutionStatus("ACTIVE", "INACTIVE"), "ACTIVE -> INACTIVE allowed")
  assert(!canTransitionInstitutionStatus("ACTIVE", "PENDING"), "ACTIVE -> PENDING blocked (no de-approval)")
  // SUSPENDED can be reactivated or fully deactivated
  assert(canTransitionInstitutionStatus("SUSPENDED", "ACTIVE"), "SUSPENDED -> ACTIVE allowed (reactivation)")
  // INACTIVE can only come back to ACTIVE
  assert(canTransitionInstitutionStatus("INACTIVE", "ACTIVE"), "INACTIVE -> ACTIVE allowed (re-activation)")
  assert(!canTransitionInstitutionStatus("INACTIVE", "SUSPENDED"), "INACTIVE -> SUSPENDED blocked")

  assert(isInstitutionType("SCHOOL") && isInstitutionType("UNIVERSITY"), "institution types validate")
  assert(!isInstitutionType("HOSPITAL"), "bogus institution type rejected")
  assert(isInstitutionStatus("PENDING") && !isInstitutionStatus("DELETED"), "institution statuses validate")
  assert(
    TENANT_ROLES.length === 8 && isTenantRole("INSTITUTION_ADMIN") && !isTenantRole("SUPER_ADMIN"),
    "8 institution roles; SUPER_ADMIN is NOT a tenant role (platform-level only)",
  )
}

async function testCodeGeneration() {
  section("2. Institution code generation")
  const { generateInstitutionCode } = await import("../src/lib/tenant/client")
  const c1 = await generateInstitutionCode("SCHOOL")
  const c2 = await generateInstitutionCode("UNIVERSITY")
  assert(c1.startsWith("SCH-"), `School code prefix (${c1})`)
  assert(c2.startsWith("UNI-"), `University code prefix (${c2})`)
  assert(c1 !== c2, "codes are unique per generation")
}

async function testPermissionResolution() {
  section("3. Tenant permission resolution")
  const { resolveTenantPermissions } = await import("../src/lib/tenant/permissions")
  const { TENANT_ROLE_DEFAULT_PERMISSIONS } = await import("../src/lib/tenant/constants")

  // Role defaults
  const adminPerms = resolveTenantPermissions("INSTITUTION_ADMIN")
  assert(adminPerms.manage_institution_users === true, "INSTITUTION_ADMIN can manage institution users")
  assert(adminPerms.view_all_students === true, "INSTITUTION_ADMIN sees all institution students")

  // Counsellor: assigned students only, NOT all students
  const counsellorPerms = resolveTenantPermissions("COUNSELLOR")
  assert(counsellorPerms.view_assigned_students === true, "COUNSELLOR sees assigned students")
  assert(counsellorPerms.view_all_students !== true, "COUNSELLOR must NOT see ALL students (institution-wide view denied)")
  assert(counsellorPerms.counsellor_tools === true, "COUNSELLOR has counsellor tools")

  // Teacher: assigned students, no counsellor tools
  const teacherPerms = resolveTenantPermissions("TEACHER")
  assert(teacherPerms.view_assigned_students === true, "TEACHER sees assigned students")
  assert(teacherPerms.counsellor_tools !== true, "TEACHER must NOT have counsellor tools")

  // Student: self only
  const studentPerms = resolveTenantPermissions("STUDENT")
  assert(studentPerms.self_profile === true, "STUDENT has self-profile")
  assert(studentPerms.view_all_students !== true && studentPerms.view_assigned_students !== true, "STUDENT has NO student-list visibility")

  // PARENT: deny-by-default in Phase 2 (links arrive in a later phase)
  const parentPerms = resolveTenantPermissions("PARENT")
  assert(
    Object.keys(parentPerms).every((k) => parentPerms[k] !== true),
    "PARENT has ZERO permissions by default (deny-by-default)",
  )

  // EXTERNAL_CONSULTANT: grants key only, no blanket student visibility
  const extPerms = resolveTenantPermissions("EXTERNAL_CONSULTANT")
  assert(extPerms.external_student_grants === true, "EXTERNAL_CONSULTANT works via explicit grants")
  assert(extPerms.view_all_students !== true, "EXTERNAL_CONSULTANT must NOT see all students")

  // Membership override wins over role default
  const overridden = resolveTenantPermissions(
    "COUNSELLOR",
    JSON.stringify({ view_assigned_students: false }),
  )
  assert(overridden.view_assigned_students === false, "membership override disables a role-default permission")
  assert(overridden.counsellor_tools === true, "unrelated role defaults are preserved")

  // Code constants agree with catalogue
  assert(
    TENANT_ROLE_DEFAULT_PERMISSIONS.PARENT.length === 0,
    "constants: PARENT default permissions array is empty",
  )
}

async function testCounsellorCrossTenantGuard() {
  section("4. verifyCounsellorStudentAccess — cross-tenant choke point")
  const { verifyCounsellorStudentAccess } = await import("../src/lib/session")

  // Two institutions
  const schoolA = await prisma.institution.create({
    data: { code: "TST-SCH-A", name: "School A (test)", type: "SCHOOL", status: "ACTIVE" },
  })
  const schoolB = await prisma.institution.create({
    data: { code: "TST-SCH-B", name: "School B (test)", type: "SCHOOL", status: "ACTIVE" },
  })

  // Counsellor of School A + counsellor of School B (+ legacy counsellor, no institution)
  const cUserA = await mkUser("couns-a@tenancy-test.local", "COUNSELLOR")
  const cUserB = await mkUser("couns-b@tenancy-test.local", "COUNSELLOR")
  const cUserLegacy = await mkUser("couns-legacy@tenancy-test.local", "COUNSELLOR")
  const cpA = await prisma.counsellorProfile.create({
    data: { userId: cUserA.id, urlId: "c-test-aaaa", institutionId: schoolA.id },
  })
  const cpB = await prisma.counsellorProfile.create({
    data: { userId: cUserB.id, urlId: "c-test-bbbb", institutionId: schoolB.id },
  })
  const cpLegacy = await prisma.counsellorProfile.create({
    data: { userId: cUserLegacy.id, urlId: "c-test-legacy" },
  })

  // Students: one in A assigned to counsellor A; one in B assigned to counsellor A
  // (the "assigned but cross-tenant" attack scenario), one in B assigned to B.
  const sUserA = await mkUser("student-a@tenancy-test.local")
  const sUserB = await mkUser("student-b@tenancy-test.local")
  const studentA = await prisma.studentProfile.create({
    data: { userId: sUserA.id, counsellorId: cpA.id, institutionId: schoolA.id },
  })
  const studentB = await prisma.studentProfile.create({
    data: { userId: sUserB.id, counsellorId: cpB.id, institutionId: schoolB.id },
  })
  // Cross-tenant assignment (School B student wrongly assigned to School A counsellor)
  const sUserX = await mkUser("student-x@tenancy-test.local")
  const studentX = await prisma.studentProfile.create({
    data: { userId: sUserX.id, counsellorId: cpA.id, institutionId: schoolB.id },
  })

  // Same tenant: allowed
  const ok = await verifyCounsellorStudentAccess(cUserA.id, studentA.id)
  assert(!!ok, "School A counsellor reads own School A student (allowed)")

  // Cross-tenant: student of School B accessed by counsellor of School A → BLOCKED
  const cross = await verifyCounsellorStudentAccess(cUserA.id, studentB.id)
  assert(cross === null, "School A counsellor reading School B student → BLOCKED (not assigned)")

  // Assigned but cross-tenant (the IDOR scenario) → BLOCKED
  const assignedCross = await verifyCounsellorStudentAccess(cUserA.id, studentX.id)
  assert(assignedCross === null, "ASSIGNED cross-tenant student (School B student linked to School A counsellor) → BLOCKED")

  // School B counsellor reads own student → allowed
  const okB = await verifyCounsellorStudentAccess(cUserB.id, studentB.id)
  assert(!!okB, "School B counsellor reads own School B student (allowed)")

  // Legacy (platform-level) counsellor keeps old behaviour: can access
  // unassigned-to-institution students only via own assignments; studentA is
  // in School A and NOT assigned to legacy counsellor → blocked by assignment.
  const legacyOther = await verifyCounsellorStudentAccess(cUserLegacy.id, studentA.id)
  assert(legacyOther === null, "legacy counsellor blocked by assignment (no tenant involved)")
}

async function testAntiIdorGuard() {
  section("5. assertRecordTenant anti-IDOR guard")
  const { assertRecordTenant, TenantError, isSameTenant } = await import("../src/lib/tenant/guard")

  let blocked = false
  try {
    assertRecordTenant("institution-B-id", "institution-A-id", "StudentProfile")
  } catch (e) {
    blocked = e instanceof TenantError && e.code === "CROSS_TENANT_ACCESS"
  }
  assert(blocked, "record of institution B under institution A context → CROSS_TENANT_ACCESS")

  let allowed = true
  try {
    assertRecordTenant("institution-A-id", "institution-A-id", "StudentProfile")
  } catch {
    allowed = false
  }
  assert(allowed, "same-institution record passes")

  assert(isSameTenant("a", "a"), "isSameTenant: identical institutions")
  assert(isSameTenant("a", null) && isSameTenant(null, "b"), "isSameTenant: platform-level (null) treated as compatible (legacy)")
  assert(!isSameTenant("a", "b"), "isSameTenant: different institutions are NOT compatible")
}

async function testMembershipConstraint() {
  section("6. TenantMembership integrity")
  const inst = await prisma.institution.create({
    data: { code: "TST-MEM-1", name: "Membership Test Org", type: "COLLEGE", status: "ACTIVE" },
  })
  const u = await mkUser("member@tenancy-test.local")
  await prisma.tenantMembership.create({
    data: { userId: u.id, institutionId: inst.id, roleKey: "STUDENT", status: "ACTIVE" },
  })
  let duplicateRejected = false
  try {
    await prisma.tenantMembership.create({
      data: { userId: u.id, institutionId: inst.id, roleKey: "TEACHER", status: "ACTIVE" },
    })
  } catch {
    duplicateRejected = true
  }
  assert(duplicateRejected, "second membership for same (user, institution) rejected by DB unique constraint")

  // Orphan FK: membership for a bogus institution id is rejected
  let fkRejected = false
  try {
    await prisma.tenantMembership.create({
      data: { userId: u.id, institutionId: "no-such-institution", roleKey: "STUDENT" },
    })
  } catch {
    fkRejected = true
  }
  assert(fkRejected, "membership with bogus institutionId rejected by FK constraint")
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log("Phase 2 tenancy test suite (database level)")
  console.log("================================================")
  await wipe()
  try {
    await testLifecycleRules()
    await testCodeGeneration()
    await testPermissionResolution()
    await testCounsellorCrossTenantGuard()
    await testAntiIdorGuard()
    await testMembershipConstraint()
  } finally {
    await wipe()
  }

  console.log(`\n${"=".repeat(50)}`)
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
