/**
 * Seed external resources. (Interview questions moved to seed-interview-questions.ts.)
 * Run with: npx tsx scripts/seed-practical-content.ts
 */
import { db } from "../src/lib/db"

// NOTE: Interview questions are now seeded by seed-interview-questions.ts
// (the full 180-question bank from src/data/interview-questions/).

// ---- External Resources ----
type Resource = {
  resourceType: string
  name: string
  description: string
  url: string
  category: string
  provider: string
  lastVerifiedDate: string
}

const EXTERNAL_RESOURCES: Resource[] = [
  // Internship portals
  { resourceType: "internship", name: "AICTE National Internship Portal", description: "Official government portal for verified internships across all academic disciplines. Students can search and apply for internships registered by companies and organizations across India.", url: "https://internship.aicte-india.org/", category: "Government", provider: "AICTE, Government of India", lastVerifiedDate: "2024-12-01" },
  { resourceType: "internship", name: "National Career Service (NCS)", description: "Government of India portal offering job and internship listings, career guidance, and employment services. Provides access to verified opportunities across sectors.", url: "https://www.ncs.gov.in/", category: "Government", provider: "Ministry of Labour & Employment", lastVerifiedDate: "2024-12-01" },
  { resourceType: "internship", name: "Skill India Digital Hub", description: "Government platform offering skill development courses, training programs, and digital CV facilities. Includes internship and apprenticeship opportunities.", url: "https://web.skillindiadigital.gov.in/", category: "Government", provider: "Ministry of Skill Development", lastVerifiedDate: "2024-12-01" },

  // Job portals
  { resourceType: "job", name: "National Career Service (NCS) - Jobs", description: "Official government job portal with verified listings across India. Search by location, qualification, and sector. Free registration for job seekers.", url: "https://www.ncs.gov.in/", category: "Government", provider: "Ministry of Labour & Employment", lastVerifiedDate: "2024-12-01" },
  { resourceType: "job", name: "UPSC Official Website", description: "Union Public Service Commission — official portal for civil services examinations and government job notifications.", url: "https://upsc.gov.in/", category: "Government", provider: "UPSC", lastVerifiedDate: "2024-12-01" },
  { resourceType: "job", name: "Staff Selection Commission (SSC)", description: "Official portal for SSC recruitment notifications and examinations for various government positions.", url: "https://ssc.nic.in/", category: "Government", provider: "SSC", lastVerifiedDate: "2024-12-01" },

  // Skill development
  { resourceType: "skill", name: "Skill India Digital Hub", description: "Government platform for skill development courses, certifications, and training programs. Offers courses across multiple sectors.", url: "https://web.skillindiadigital.gov.in/", category: "Government", provider: "Ministry of Skill Development", lastVerifiedDate: "2024-12-01" },
  { resourceType: "skill", name: "SWAYAM", description: "Government of India platform offering free online courses from Class 9 to postgraduate level. Includes certifications from IITs, IIMs, and central universities.", url: "https://swayam.gov.in/", category: "Government", provider: "Ministry of Education", lastVerifiedDate: "2024-12-01" },
  { resourceType: "skill", name: "NPTEL", description: "National Programme on Technology Enhanced Learning — engineering and science courses from IITs and IISc. Offers certifications.", url: "https://nptel.ac.in/", category: "Government", provider: "IITs & IISc", lastVerifiedDate: "2024-12-01" },

  // Career guidance
  { resourceType: "career", name: "MyGov - Career Resources", description: "Government citizen engagement platform with career guidance resources and skill development initiatives.", url: "https://www.mygov.in/", category: "Government", provider: "Government of India", lastVerifiedDate: "2024-12-01" },
]

async function main() {
  console.log("Seeding external resources...")
  let rCount = 0
  for (const r of EXTERNAL_RESOURCES) {
    const existing = await db.externalResource.findFirst({
      where: { url: r.url },
    })
    if (!existing) {
      await db.externalResource.create({ data: r })
      rCount++
    }
  }
  console.log(`Seeded ${rCount} new external resources (${EXTERNAL_RESOURCES.length} total).`)

  console.log("Done.")
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
