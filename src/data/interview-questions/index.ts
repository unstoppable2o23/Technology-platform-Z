/**
 * Interview Question Bank — combined index
 * ======================================================
 * 12 categories × 15 questions = 180 curated questions.
 * Every question has a sample answer, key points and interviewer tips.
 *
 * Adding questions later (500–1,000 goal): append to the category files —
 * counts, filters and progress in the UI are all derived from this data,
 * so no other change is needed.
 */

import { generalHrQuestions } from "./general-hr"
import { medicalHealthcareQuestions } from "./medical-healthcare"
import { engineeringQuestions } from "./engineering"
import { commerceFinanceQuestions } from "./commerce-finance"
import { businessManagementQuestions } from "./business-management"
import { artsHumanitiesQuestions } from "./arts-humanities"
import { lawQuestions } from "./law"
import { agricultureQuestions } from "./agriculture"
import { educationQuestions } from "./education"
import { designQuestions } from "./design"
import { internshipQuestions } from "./internship"
import { freshersQuestions } from "./freshers"
import {
  INTERVIEW_CATEGORIES,
  DIFFICULTY_LEVELS,
  type InterviewQuestionSeed,
} from "./types"

export * from "./types"

export const INTERVIEW_QUESTION_BANK: InterviewQuestionSeed[] = [
  ...generalHrQuestions,
  ...medicalHealthcareQuestions,
  ...engineeringQuestions,
  ...commerceFinanceQuestions,
  ...businessManagementQuestions,
  ...artsHumanitiesQuestions,
  ...lawQuestions,
  ...agricultureQuestions,
  ...educationQuestions,
  ...designQuestions,
  ...internshipQuestions,
  ...freshersQuestions,
]

/**
 * Validate the bank's structural integrity — used by the seed script and the
 * test suite so a malformed edit fails loudly instead of shipping quietly.
 */
export function validateInterviewQuestionBank(): { ok: boolean; errors: string[] } {
  const errors: string[] = []
  const seenCodes = new Set<string>()

  // Exact category coverage — every category present with 15 questions,
  // 5 per difficulty level.
  for (const category of INTERVIEW_CATEGORIES) {
    const inCategory = INTERVIEW_QUESTION_BANK.filter((q) => q.category === category)
    if (inCategory.length !== 15) {
      errors.push(`Category "${category}" has ${inCategory.length} questions (expected 15)`)
    }
    for (const level of DIFFICULTY_LEVELS) {
      const atLevel = inCategory.filter((q) => q.difficulty === level)
      if (atLevel.length !== 5) {
        errors.push(
          `Category "${category}" has ${atLevel.length} ${level} questions (expected 5)`,
        )
      }
    }
  }

  // Total size
  if (INTERVIEW_QUESTION_BANK.length !== INTERVIEW_CATEGORIES.length * 15) {
    errors.push(
      `Bank has ${INTERVIEW_QUESTION_BANK.length} questions (expected ${INTERVIEW_CATEGORIES.length * 15})`,
    )
  }

  // Per-question integrity
  for (const q of INTERVIEW_QUESTION_BANK) {
    if (seenCodes.has(q.code)) errors.push(`Duplicate question code: ${q.code}`)
    seenCodes.add(q.code)

    if (!q.question || q.question.trim().length < 8) errors.push(`${q.code}: missing/too short question`)
    if (!q.description || q.description.trim().length < 20) errors.push(`${q.code}: missing/too short description`)
    if (!q.sampleAnswer || q.sampleAnswer.trim().length < 100) errors.push(`${q.code}: missing/too short sample answer`)
    if (!Array.isArray(q.keyPoints) || q.keyPoints.length < 3) errors.push(`${q.code}: fewer than 3 key points`)
    if (!q.tips || q.tips.trim().length < 10) errors.push(`${q.code}: missing/too short tips`)
    if (!q.questionType) errors.push(`${q.code}: missing questionType`)
  }

  // Unknown categories (typo guard)
  for (const q of INTERVIEW_QUESTION_BANK) {
    if (!(INTERVIEW_CATEGORIES as readonly string[]).includes(q.category)) {
      errors.push(`${q.code}: unknown category "${q.category}"`)
    }
  }

  return { ok: errors.length === 0, errors }
}

/** Total number of questions in the bank (derived, never hardcoded). */
export const BANK_TOTAL = INTERVIEW_QUESTION_BANK.length
