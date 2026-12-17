/**
 * Seed the centralized skill catalog from the skill taxonomy into the database.
 * Run with: npx tsx scripts/seed-skill-catalog.ts
 */
import { db } from "../src/lib/db"
import { SKILL_TAXONOMY } from "../src/lib/skill-taxonomy"

async function main() {
  console.log("Seeding skill catalog...")
  let catCount = 0
  let skillCount = 0

  for (let i = 0; i < SKILL_TAXONOMY.length; i++) {
    const cat = SKILL_TAXONOMY[i]
    const created = await db.skillCategory.upsert({
      where: { name: cat.label },
      create: {
        name: cat.label,
        description: `${cat.label} skills`,
        icon: cat.icon,
        sortOrder: i,
        active: true,
      },
      update: {
        icon: cat.icon,
        sortOrder: i,
        active: true,
      },
    })
    catCount++

    for (const skillName of cat.skills) {
      await db.skill.upsert({
        where: { name: skillName },
        create: {
          name: skillName,
          categoryId: created.id,
          active: true,
        },
        update: {
          categoryId: created.id,
          active: true,
        },
      })
      skillCount++
    }
  }

  console.log(`Seeded ${catCount} categories and ${skillCount} skills.`)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
