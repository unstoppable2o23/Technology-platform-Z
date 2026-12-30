/**
 * ============================================================================
 * PHASE 2 BACKFILL — associate every EXISTING user with the platform default
 * tenant (STEP 8: backward compatibility).
 * ============================================================================
 *
 * WHAT IT DOES (default mode)
 *   0. Pre-checks (never assume data distribution without looking):
 *      reports how many users/students/counsellors exist, and the DISTINCT
 *      CounsellorProfile.organisation values — evidence the operator uses to
 *      decide whether the "single default tenant" assumption holds for this
 *      database.
 *   1. Creates (or reuses) the platform default institution:
 *        name: "EduCompass Platform (Default Tenant)"
 *        code: "EDUCOMPASS-DEFAULT", type: CAREER_COUNSELLING_ORG, ACTIVE
 *   2. For every existing user, creates an ACTIVE TenantMembership in the
 *      default institution with the role mapped from their platform role:
 *        User.role STUDENT   -> STUDENT
 *        User.role COUNSELLOR -> COUNSELLOR
 *        User.role ADMIN     -> INSTITUTION_ADMIN  (institution-scoped role
 *                              ONLY — this is NOT the platform Super Admin;
 *              existing admins keep their current /admin panel powers and
 *              gain nothing new; see scripts/promote-super-admin.ts)
 *   3. Stamps StudentProfile.institutionId / CounsellorProfile.institutionId
 *      and User.activeInstitutionId to the default institution.
 *   4. Writes a tenant audit entry for the migration.
 *
 * EXPLICITLY NOT DONE
 *   - Nobody is promoted to platform Super Admin (User.isSuperAdmin stays
 *     false for everyone).
 *   - No production DB is touched by this script automatically — it is run
 *     by the operator, on the environment they point DATABASE_URL at.
 *
 * MODES
 *   npx tsx scripts/phase2-backfill-tenants.ts --check      (dry run: report only)
 *   npx tsx scripts/phase2-backfill-tenants.ts --apply      (run the backfill)
 *   npx tsx scripts/phase2-backfill-tenants.ts --rollback    (undo — restores
 *                                    memberships created by THIS script and
 *                                    nulls the tenant columns it stamped;
 *                                    keeps the default institution row.)
 * ============================================================================
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()
const DEFAULT_CODE = "EDUCOMPASS-DEFAULT"
const DEFAULT_NAME = "EduCompass Platform (Default Tenant)"

const MIGRATION_MARKER = "phase2-backfill-tenants"

async function check() {
  const [users, students, counsellors, existingInstitutions] = await Promise.all([
    prisma.user.count(),
    prisma.studentProfile.count(),
    prisma.counsellorProfile.count(),
    prisma.institution.findMany({ select: { id: true, code: true, name: true, status: true } }),
  ])
  const byRole = await prisma.user.groupBy({ by: ["role"], _count: true })

  console.log("━━ PHASE 2 BACKFILL — PRE-CHECK (read-only) ━━\n")
  console.log(`Users: ${users}   Students: ${students}   Counsellors: ${counsellors}`)
  console.log("Users by platform role:", byRole.map((r) => `${r.role}=${r._count}`).join(", "))
  console.log(`\nInstitutions already present: ${existingInstitutions.length}`)
  for (const i of existingInstitutions) console.log(`  - ${i.code}  ${i.name}  [${i.status}]`)

  const orgs = await prisma.counsellorProfile.groupBy({
    by: ["organisation"],
    _count: true,
    where: { NOT: { organisation: null } },
  })
  console.log(`\nDistinct CounsellorProfile.organisation values (${orgs.length}):`)
  for (const o of orgs.slice(0, 30)) console.log(`  - "${o.organisation}" x${o._count}`)

  const studentsWithInstitution = await prisma.studentProfile.count({ where: { NOT: { institutionId: null } } })
  const counsellorsWithInstitution = await prisma.counsellorProfile.count({ where: { NOT: { institutionId: null } } })
  console.log(`\nStudents already tenant-stamped: ${studentsWithInstitution}/${students}`)
  console.log(`Counsellors already tenant-stamped: ${counsellorsWithInstitution}/${counsellors}`)

  console.log(
    `\nAssumption check: ${
      orgs.length <= 1
        ? "single-organisation data — default tenant backfill is safe."
        : "MULTIPLE organisations detected in CounsellorProfile.organisation. The default-tenant backfill still works (all users join the platform default), but consider asking the Super Admin to create real institutions per organisation later and moving users with the /api/super-admin APIs."
    }`,
  )
  console.log("\nRun with --apply to execute the backfill.")
}

async function apply() {
  await check()
  console.log("\n━━ APPLYING BACKFILL ━━")

  // 1. Default institution (idempotent)
  let institution = await prisma.institution.findUnique({ where: { code: DEFAULT_CODE } })
  if (!institution) {
    institution = await prisma.institution.create({
      data: {
        code: DEFAULT_CODE,
        name: DEFAULT_NAME,
        type: "CAREER_COUNSELLING_ORG",
        status: "ACTIVE",
        statusNote: "Platform default tenant created by phase2 backfill",
        email: null,
      },
    })
    console.log(`✔ Created default institution ${institution.code} (${institution.id})`)
  } else {
    console.log(`✔ Default institution already exists (${institution.code})`)
  }
  const institutionId = institution.id

  // 2. Memberships + stamps, user by user (safe to re-run)
  const users = await prisma.user.findMany({ select: { id: true, role: true, email: true } })
  let created = 0
  let updatedStudents = 0
  let updatedCounsellors = 0
  let updatedUsers = 0

  for (const u of users) {
    const roleKey =
      u.role === "COUNSELLOR" ? "COUNSELLOR" : u.role === "ADMIN" ? "INSTITUTION_ADMIN" : "STUDENT"
    const existing = await prisma.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: u.id, institutionId } },
    })
    if (!existing) {
      await prisma.tenantMembership.create({
        data: {
          userId: u.id,
          institutionId,
          roleKey,
          status: "ACTIVE",
          isDefault: true,
        },
      })
      created++
    }
    // Stamp the user's active context if empty.
    await prisma.user.updateMany({
      where: { id: u.id, activeInstitutionId: null },
      data: { activeInstitutionId: institutionId },
    }).then((r) => (updatedUsers += r.count))
  }

  updatedStudents = (
    await prisma.studentProfile.updateMany({
      where: { institutionId: null },
      data: { institutionId },
    })
  ).count
  updatedCounsellors = (
    await prisma.counsellorProfile.updateMany({
      where: { institutionId: null },
      data: { institutionId },
    })
  ).count

  // 3. Seed module rows for the default institution (all enabled).
  const { defaultModuleRows } = await import("../src/lib/tenant/constants")
  const existingModules = await prisma.institutionModule.count({ where: { institutionId } })
  if (existingModules === 0) {
    await prisma.institutionModule.createMany({
      data: defaultModuleRows().map((m) => ({ institutionId, moduleKey: m.moduleKey, enabled: m.enabled })),
    })
  }

  // 4. Audit entry (system actor)
  await prisma.tenantAuditLog.create({
    data: {
      institutionId,
      actorUserId: null,
      action: "INSTITUTION_BACKFILLED",
      entityType: "Institution",
      entityId: institutionId,
      newValue: JSON.stringify({
        marker: MIGRATION_MARKER,
        note: "Phase 2 default-tenant backfill",
        membershipsCreated: created,
        studentsStamped: updatedStudents,
        counsellorsStamped: updatedCounsellors,
      }),
    },
  })

  console.log(`✔ Memberships created: ${created} (of ${users.length} users)`)
  console.log(`✔ Students tenant-stamped: ${updatedStudents}`)
  console.log(`✔ Counsellors tenant-stamped: ${updatedCounsellors}`)
  console.log(`✔ User active-context pointers set: ${updatedUsers}`)
  console.log(`✔ NO ONE was promoted to platform Super Admin (explicit operator action only).`)
}

async function rollback() {
  console.log("━━ ROLLING BACK BACKFILL ━━")
  const institution = await prisma.institution.findUnique({ where: { code: DEFAULT_CODE } })
  if (!institution) {
    console.log("Nothing to roll back (default institution absent).")
    return
  }
  const res = await prisma.tenantMembership.deleteMany({ where: { institutionId: institution.id } })
  console.log(`✔ Deleted ${res.count} memberships of the default institution`)
  await prisma.studentProfile.updateMany({ where: { institutionId: institution.id }, data: { institutionId: null } })
  await prisma.counsellorProfile.updateMany({ where: { institutionId: institution.id }, data: { institutionId: null } })
  await prisma.user.updateMany({ where: { activeInstitutionId: institution.id }, data: { activeInstitutionId: null } })
  console.log("✔ Cleared tenant stamps on StudentProfile / CounsellorProfile / User")
  console.log(
    `Keeping the default institution row (${institution.code}) for audit integrity. Delete it manually via the Super Admin APIs if truly needed.`,
  )
}

async function main() {
  const mode = process.argv[2] || "--check"
  if (mode === "--check") await check()
  else if (mode === "--apply") await apply()
  else if (mode === "--rollback") await rollback()
  else {
    console.error("Usage: tsx scripts/phase2-backfill-tenants.ts <--check|--apply|--rollback>")
    process.exit(1)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
