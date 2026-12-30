/**
 * Promote a user to PLATFORM SUPER ADMIN (Phase 2).
 *
 * This is the ONLY supported way to grant platform Super Admin powers on a
 * specific account. Super Admin is deliberately NOT granted automatically to
 * anyone (not even to the pre-existing ADMIN-role users — they keep exactly
 * the permissions they already had via the legacy /admin panel).
 *
 * Usage:
 *   npx tsx scripts/promote-super-admin.ts <email>
 *   npx tsx scripts/promote-super-admin.ts --demote <email>
 *
 * Alternative bootstrap without a script run: set SUPER_ADMIN_EMAILS (comma-
 * separated) in the environment — those emails are platform Super Admins for
 * as long as the env var lists them.
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const args = process.argv.slice(2)
  const demote = args[0] === "--demote"
  const email = (demote ? args[1] : args[0])?.trim().toLowerCase()

  if (!email) {
    console.error("Usage: npx tsx scripts/promote-super-admin.ts <email>")
    console.error("       npx tsx scripts/promote-super-admin.ts --demote <email>")
    process.exit(1)
  }

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) {
    console.error(`No user found with email: ${email}`)
    process.exit(1)
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { isSuperAdmin: !demote },
    select: { email: true, isSuperAdmin: true, role: true },
  })

  // Audit trail on the existing platform audit log.
  await prisma.auditLog.create({
    data: {
      actorId: user.id, // self-service script action; the operator runs it
      targetUserId: user.id,
      action: demote ? "SUPER_ADMIN_DEMOTED" : "SUPER_ADMIN_PROMOTED",
      scope: "INDIVIDUAL",
      newValue: JSON.stringify({ email, isSuperAdmin: updated.isSuperAdmin }),
      note: demote
        ? "Platform Super Admin flag removed via scripts/promote-super-admin.ts"
        : "Platform Super Admin flag granted via scripts/promote-super-admin.ts",
    },
  })

  console.log(`✔ ${email}: isSuperAdmin = ${updated.isSuperAdmin}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
