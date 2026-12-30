/**
 * Seed the InstitutionRole catalogue (Phase 2).
 * Idempotent: upserts the 8 institution roles from
 * src/lib/tenant/constants.ts. NOT part of the Vercel build — runtime
 * permission checks fall back to the code constants, so the app works even
 * if this table is empty. Seeding makes the roles editable in the DB for
 * future admin tooling.
 *
 * Usage: npx tsx scripts/seed-institution-roles.ts
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const { TENANT_ROLES, TENANT_ROLE_LABELS, TENANT_ROLE_DEFAULT_PERMISSIONS, INSTITUTION_MODULE_CATALOGUE } =
    await import("../src/lib/tenant/constants")

  for (let i = 0; i < TENANT_ROLES.length; i++) {
    const roleKey = TENANT_ROLES[i]
    await prisma.institutionRole.upsert({
      where: { roleKey },
      update: {
        label: TENANT_ROLE_LABELS[roleKey],
        defaultPermissions: JSON.stringify(TENANT_ROLE_DEFAULT_PERMISSIONS[roleKey]),
        sortOrder: i,
      },
      create: {
        roleKey,
        label: TENANT_ROLE_LABELS[roleKey],
        description: `${TENANT_ROLE_LABELS[roleKey]} — institution-scoped role`,
        defaultPermissions: JSON.stringify(TENANT_ROLE_DEFAULT_PERMISSIONS[roleKey]),
        isSystem: true,
        sortOrder: i,
      },
    })
    console.log(`  ✔ Role: ${roleKey} (${TENANT_ROLE_LABELS[roleKey]})`)
  }

  const moduleKeys = INSTITUTION_MODULE_CATALOGUE.length
  console.log(`\nModule catalogue: ${moduleKeys} keys (per-institution rows created lazily).`)
  console.log("Done.")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
