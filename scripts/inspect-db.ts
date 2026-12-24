import { PrismaClient } from "@prisma/client"
const db = new PrismaClient()
async function main() {
  const countries = await db.country.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { universities: true, courses: true, scholarships: true } } },
  })
  console.log("COUNTRY_COUNT:", countries.length)
  for (const c of countries) {
    console.log(`- ${c.name} (${c.code}) region=${c.region ?? "-"} unis=${c._count.universities} courses=${c._count.courses} sch=${c._count.scholarships}`)
  }
  const totalUnis = await db.university.count()
  console.log("TOTAL_UNIVERSITIES:", totalUnis)
  const unisNoCountry = await db.university.count({ where: { countryId: null } })
  console.log("UNIS_WITHOUT_COUNTRY:", unisNoCountry)
  const careers = await db.career.count()
  console.log("TOTAL_CAREERS:", careers)
  const byCat = await db.career.groupBy({ by: ["category"], _count: true })
  for (const g of byCat) console.log(`  career-cat: ${g.category} = ${g._count}`)
  // duplicates by name
  const all = await db.university.findMany({ select: { name: true, countryId: true } })
  const seen = new Map<string, number>()
  for (const u of all) { const k = u.name.toLowerCase().trim(); seen.set(k, (seen.get(k) ?? 0) + 1) }
  const dups = [...seen.entries()].filter(([, n]) => n > 1)
  console.log("UNI_DUPLICATE_NAMES:", dups.length, JSON.stringify(dups.slice(0, 10)))
  // missing info check
  const missingSite = await db.university.count({ where: { website: null } })
  const missingCity = await db.university.count({ where: { city: null } })
  console.log("UNIS_MISSING_WEBSITE:", missingSite, "MISSING_CITY:", missingCity)
  const onboarding = await db.studentProfile.findFirst({ select: { preferredMode: true, careerMotivations: true } })
  console.log("SAMPLE_PROFILE preferredMode:", onboarding?.preferredMode, "motivations:", onboarding?.careerMotivations)
}
main().finally(() => process.exit(0))
