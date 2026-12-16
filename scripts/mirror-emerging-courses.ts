/**
 * Mirror the 102 emerging-tech courses from the production API into the local
 * database. Raw careerProspects JSON is reconstructed from the parsed fields
 * the API exposes ({jobs, skills, syllabus, certifications}).
 */
import { db } from "../src/lib/db"

type ApiCourse = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  countryId: string | null
  eligibility: string | null
  avgFees: string | null
  careerProspects: string[]
  skills: string[]
  syllabus: string[]
  certifications: string[]
}

async function main() {
  const files = [
    "/tmp/cat-0dc293.json",
    "/tmp/cat-623b19.json",
    "/tmp/cat-25b760.json",
    "/tmp/cat-06e0d0.json",
    "/tmp/cat-95b0e3.json",
    "/tmp/cat-5f79ea.json",
    "/tmp/cat-6d6e11.json",
  ]
  // discover actual files instead of guessing hashes
  const fs = await import("fs")
  const all = fs
    .readdirSync("/tmp")
    .filter((f: string) => f.startsWith("cat-") && f.endsWith(".json"))
    .flatMap((f: string) => JSON.parse(fs.readFileSync(`/tmp/${f}`, "utf8")) as ApiCourse[])

  const seen = new Set<string>()
  const courses = all.filter((c) => {
    if (seen.has(c.id) || !c.id.startsWith("emg-")) return false
    seen.add(c.id)
    return true
  })

  console.log(`Unique emerging courses to insert: ${courses.length}`)
  let created = 0
  for (const c of courses) {
    await db.course.upsert({
      where: { id: c.id },
      update: {},
      create: {
        id: c.id,
        title: c.title,
        level: c.level,
        field: c.field,
        description: c.description,
        duration: c.duration,
        mode: c.mode,
        countryId: c.countryId,
        eligibility: c.eligibility,
        avgFees: c.avgFees,
        careerProspects: JSON.stringify({
          jobs: c.careerProspects ?? [],
          skills: c.skills ?? [],
          syllabus: c.syllabus ?? [],
          certifications: c.certifications ?? [],
        }),
      },
    })
    created++
  }
  const total = await db.course.count()
  console.log(`Inserted ${created} emerging courses. Total courses in DB: ${total}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
