// Read-only audit: verify content counts + user counts from the local SQLite dev DB
const { PrismaClient } = require("@prisma/client")
const db = new PrismaClient()

async function main() {
  const counts = {}
  const models = [
    "user", "counsellorProfile", "studentProfile", "permission", "auditLog",
    "country", "course", "university", "universityCourse", "exam",
    "scholarship", "psychometricTest", "testPurchase", "testAttempt",
    "savedItem", "career", "systemConfig", "skillCategory", "skill",
    "studentSkill", "studentInterest", "studentGoal", "careerAssessment",
    "careerRecommendation", "courseRecommendation", "studentActivity",
    "achievement", "certification", "project", "interviewQuestion",
    "interviewPractice", "counsellingNote", "profileShareConsent",
    "externalResource", "academicRecord", "academicDocument",
  ]
  for (const m of models) {
    try { counts[m] = await db[m].count() } catch (e) { counts[m] = "ERR" }
  }
  console.log(JSON.stringify(counts, null, 1))
  const roles = await db.user.groupBy({ by: ["role"], _count: true })
  console.log("ROLES:", JSON.stringify(roles))
  const iq = await db.interviewQuestion.groupBy({ by: ["category"], _count: true, orderBy: { _count: { category: "desc" } } })
  console.log("IQ_CATEGORIES:", JSON.stringify(iq))
}

main().catch(e => { console.error(e); process.exit(1) }).finally(() => db.$disconnect())
