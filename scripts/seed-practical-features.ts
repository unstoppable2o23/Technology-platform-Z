/**
 * Seed external resources. (Interview questions moved to seed-interview-questions.ts.)
 * Run with: npx tsx scripts/seed-practical-features.ts
 */
import { db } from "../src/lib/db"

// NOTE: Interview questions are now seeded by seed-interview-questions.ts
// (the full 180-question bank from src/data/interview-questions/).

const EXTERNAL_RESOURCES = [
  // Internship portals
  { resourceType: "internship-portal", name: "AICTE National Internship Portal", description: "Official government portal for verified internship opportunities across India for students of all disciplines.", url: "https://internship.aicte-india.org/", provider: "AICTE", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "internship-portal", name: "National Career Service — Internships", description: "Government of India portal with internship listings and career services for students and job seekers.", url: "https://www.ncs.gov.in/", provider: "Government of India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "internship-portal", name: "Skill India Digital Hub — Internships", description: "Skill development courses, training programs, and internship opportunities with digital CV facilities.", url: "https://web.skillindiadigital.gov.in/", provider: "Skill India", category: "all", lastVerifiedDate: "2026-12-17" },

  // Job portals
  { resourceType: "job-portal", name: "National Career Service (NCS)", description: "Government of India's official career service with job listings, career guidance, and employment opportunities.", url: "https://www.ncs.gov.in/", provider: "Government of India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "job-portal", name: "UPSC — Union Public Service Commission", description: "Official portal for civil services examinations and government job notifications.", url: "https://www.upsc.gov.in/", provider: "UPSC", category: "government", lastVerifiedDate: "2026-12-17" },
  { resourceType: "job-portal", name: "SSC — Staff Selection Commission", description: "Official portal for staff selection examinations and government job vacancies.", url: "https://ssc.nic.in/", provider: "SSC", category: "government", lastVerifiedDate: "2026-12-17" },
  { resourceType: "job-portal", name: "Employment News (Government of India)", description: "Official weekly publication of government job notifications and employment-related information.", url: "https://employmentnews.gov.in/", provider: "Government of India", category: "government", lastVerifiedDate: "2026-12-17" },

  // Skill platforms
  { resourceType: "skill-platform", name: "Skill India Digital Hub", description: "Skill development courses, training programs, and certification opportunities across domains.", url: "https://web.skillindiadigital.gov.in/", provider: "Skill India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "skill-platform", name: "SWAYAM — Online Courses", description: "Government of India's MOOC platform offering free online courses from Class 9 to postgraduate level.", url: "https://swayam.gov.in/", provider: "Government of India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "skill-platform", name: "NPTEL — Engineering & Science Courses", description: "National Programme on Technology Enhanced Learning — engineering and science online courses and certifications.", url: "https://nptel.ac.in/", provider: "IITs/IISc", category: "engineering", lastVerifiedDate: "2026-12-17" },

  // Career resources
  { resourceType: "career-resource", name: "MyNextMove — Career Exploration", description: "Career exploration tool with information on occupations, skills, and training requirements.", url: "https://www.mynextmove.org/", provider: "O*NET (US Dept of Labor)", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "career-resource", name: "NCERT — Educational Resources", description: "Official NCERT portal with educational resources, textbooks, and learning materials.", url: "https://ncert.nic.in/", provider: "NCERT", category: "education", lastVerifiedDate: "2026-12-17" },
]

async function main() {
  console.log("Seeding external resources...")
  for (const r of EXTERNAL_RESOURCES) {
    await db.externalResource.upsert({
      where: { id: `er-${r.url.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 40)}` },
      create: { ...r, id: `er-${r.url.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 40)}` },
      update: r,
    })
  }
  console.log(`Seeded ${EXTERNAL_RESOURCES.length} external resources.`)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
