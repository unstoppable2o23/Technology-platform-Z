/**
 * Interview Question Bank — shared types & canonical lists
 * ======================================================
 * Single source of truth for the Interview Preparation module.
 * The seed script (scripts/seed-interview-questions.ts) pushes this data into
 * the InterviewQuestion table; the UI reads from the API.
 *
 * Structured so the bank can grow to 500–1,000 questions without any UI or
 * schema change: add questions to the category files, everything else
 * (counts, filters, progress) is derived from the actual data.
 */

export type InterviewDifficulty = "beginner" | "intermediate" | "advanced"

/** The 12 categories shown in the category dropdown. */
export const INTERVIEW_CATEGORIES = [
  "General HR",
  "Medical & Healthcare",
  "Engineering",
  "Commerce & Finance",
  "Business & Management",
  "Arts & Humanities",
  "Law",
  "Agriculture",
  "Education",
  "Design",
  "Internship",
  "Freshers",
] as const

export type InterviewCategory = (typeof INTERVIEW_CATEGORIES)[number]

/** Difficulty levels shown in the difficulty dropdown (plus "all"). */
export const DIFFICULTY_LEVELS: readonly InterviewDifficulty[] = [
  "beginner",
  "intermediate",
  "advanced",
]

/** One curated interview question. */
export type InterviewQuestionSeed = {
  /** Stable unique id, e.g. "hr-001" — used for idempotent seeding. */
  code: string
  category: InterviewCategory
  difficulty: InterviewDifficulty
  /**
   * Nature of the question: behavioral | technical | situational |
   * motivation | ethics | strategy | advisory ...
   */
  questionType: string
  /** The interview question itself. */
  question: string
  /** Context — what the interviewer is really assessing. */
  description: string
  /** A professionally written model answer. */
  sampleAnswer: string
  /** Key points a strong answer should include. */
  keyPoints: string[]
  /** One-line interviewer insight shown next to the sample answer. */
  tips: string
}

/** Self-evaluation rubric — 5 criteria, each rated 1–5 (total out of 25). */
export const RUBRIC_CRITERIA = [
  { key: "relevance", label: "Relevance", desc: "Does your answer directly address what was asked?" },
  { key: "clarity", label: "Clarity", desc: "Is your answer clear, concise and easy to follow?" },
  { key: "structure", label: "Structure", desc: "Is it organised with a logical beginning, middle and end?" },
  { key: "examples", label: "Examples", desc: "Did you support your points with concrete examples?" },
  { key: "completeness", label: "Completeness", desc: "Did you cover the key points a good answer includes?" },
] as const

export type RubricKey = (typeof RUBRIC_CRITERIA)[number]["key"]
export type RubricScores = Record<RubricKey, number>

/**
 * Feedback band for a self-evaluation total (5–25).
 * Self-declared — a self-evaluation score is practice feedback, not an
 * objective or expert assessment.
 */
export function rubricFeedback(total: number): {
  label: string
  tone: "excellent" | "good" | "average" | "low"
} {
  if (total >= 21) return { label: "Excellent answer — interview ready.", tone: "excellent" }
  if (total >= 16) return { label: "Good answer — refine it further.", tone: "good" }
  if (total >= 11) return { label: "Needs improvement — keep working on it.", tone: "average" }
  return { label: "Requires more practice — revisit the sample answer.", tone: "low" }
}
