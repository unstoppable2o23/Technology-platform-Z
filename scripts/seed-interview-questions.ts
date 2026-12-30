/**
 * Interview Question Bank — seed script
 * ============================================================
 * Idempotently seeds the 180 curated questions from
 * src/data/interview-questions/ into the InterviewQuestion table.
 *
 * Run with: npx tsx scripts/seed-interview-questions.ts
 *
 * Behaviour:
 *   1. Validates the bank first (structure: 12 categories × 15 questions,
 *      5 per difficulty, unique codes, non-empty content). Exits non-zero
 *      on any violation so a malformed edit can never ship quietly.
 *   2. Removes legacy question rows (those without a stable code) that
 *      predate this bank — they are fully superseded.
 *   3. Upserts every question by its stable `code` (e.g. "hr-001"):
 *      - found  → update all content fields (question, description,
 *        sampleAnswer, keyPoints, tips, difficulty, category,
 *        questionType, isPublished) so re-seeding refreshes content.
 *      - not found → create with isPublished: true.
 *   4. Prints before/after counts plus a per-category/difficulty summary.
 *
 * Re-running the script is safe: everything is an upsert keyed on code.
 */

import { db } from "../src/lib/db"
import {
  INTERVIEW_QUESTION_BANK,
  INTERVIEW_CATEGORIES,
  DIFFICULTY_LEVELS,
  validateInterviewQuestionBank,
  type InterviewQuestionSeed,
} from "../src/data/interview-questions"

function upsertData(q: InterviewQuestionSeed) {
  return {
    code: q.code,
    category: q.category,
    questionType: q.questionType,
    question: q.question,
    description: q.description,
    sampleAnswer: q.sampleAnswer,
    keyPoints: JSON.stringify(q.keyPoints),
    tips: q.tips,
    difficulty: q.difficulty,
    isPublished: true,
  }
}

async function main() {
  // ---- 1. Validate the source data --------------------------------------
  const validation = validateInterviewQuestionBank()
  if (!validation.ok) {
    console.error("Question bank validation FAILED — seeding aborted:")
    for (const err of validation.errors) console.error(`  ✗ ${err}`)
    process.exit(1)
  }
  console.log(`Question bank validation passed: ${INTERVIEW_QUESTION_BANK.length} questions`)

  // ---- 2. Retire legacy rows ------------------------------------------------
  // Earlier seed scripts (seed-practical-features / seed-practical-content)
  // created ~55 questions without stable codes. The 180-question bank fully
  // supersedes them: remove anything without a code so the module shows
  // exactly the curated bank. (Cascade also clears any practice rows.)
  const legacy = await db.interviewQuestion.deleteMany({ where: { code: null } })
  if (legacy.count > 0) {
    console.log(`Removed ${legacy.count} legacy question rows (superseded by the curated bank)`)
  }

  // ---- 3. Upsert every question by code ---------------------------------
  const before = await db.interviewQuestion.count()

  let created = 0
  let updated = 0
  for (const q of INTERVIEW_QUESTION_BANK) {
    const existing = await db.interviewQuestion.findFirst({ where: { code: q.code } })
    if (existing) {
      await db.interviewQuestion.update({ where: { id: existing.id }, data: upsertData(q) })
      updated++
    } else {
      await db.interviewQuestion.create({ data: upsertData(q) })
      created++
    }
  }

  const after = await db.interviewQuestion.count({ where: { isPublished: true } })

  // ---- 3. Summary ---------------------------------------------------------
  console.log("")
  console.log(`Before: ${before} questions in table`)
  console.log(`Created: ${created}`)
  console.log(`Updated: ${updated}`)
  console.log(`After: ${after} published questions`)
  console.log("")

  console.log("Per-category / per-difficulty counts:")
  for (const category of INTERVIEW_CATEGORIES) {
    const inCategory = INTERVIEW_QUESTION_BANK.filter((q) => q.category === category)
    const byLevel = DIFFICULTY_LEVELS.map(
      (level) => `${level}: ${inCategory.filter((q) => q.difficulty === level).length}`,
    ).join(" · ")
    console.log(`  ${category.padEnd(24)} ${inCategory.length} total (${byLevel})`)
  }

  const expected = INTERVIEW_CATEGORIES.length * 15
  if (after >= expected) {
    console.log("")
    console.log(`Target ≥${expected} published questions: MET (${after})`)
  } else {
    console.error(`Target ≥${expected} published questions: NOT MET (${after})`)
    process.exit(1)
  }
}

main()
  .then(() => {
    void db.$disconnect()
    process.exit(0)
  })
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
