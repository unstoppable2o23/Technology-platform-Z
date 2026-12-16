/**
 * AI Course Finder — Rule-Based Recommendation Engine
 * -----------------------------------------------
 * No external AI APIs. Pure weighted scoring against the existing course
 * database. The engine takes a student's assessment answers and scores
 * every course across 7 dimensions:
 *
 *  1. Education level match (UG/PG/Diploma etc.)
 *  2. Field / category interest match
 *  3. Subject / skills alignment
 *  4. Budget compatibility
 *  5. Duration preference
 *  6. Career goal alignment
 *  7. Mode preference (online / full-time)
 *
 * The final score is a weighted sum (0–100). The engine returns the top 10
 * courses with per-dimension breakdowns and human-readable reasons.
 */

// ---- Types ----------------------------------------------------------------

export type AssessmentAnswers = {
  currentEducation: string // 10th, 12th, UG, PG, Working
  stream: string // Science, Commerce, Arts, Engineering, Medicine, Other
  favoriteSubjects: string[] // e.g. ["Mathematics", "Physics", "Computer Science"]
  skills: string[] // e.g. ["Python", "Problem Solving", "Creativity"]
  interests: string[] // categories from EMERGING_CATEGORIES or classic fields
  budget: string // "under-5L", "5-10L", "10-20L", "20L+", "any"
  preferredDuration: string // "1-2", "3-4", "2", "any" (years)
  careerGoals: string[] // e.g. ["Software Engineer", "Researcher", "Entrepreneur"]
  mode: string // "Full-time", "Online", "Part-time", "any"
}

export type ScoredCourse = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  eligibility: string | null
  avgFees: string | null
  careerProspects: string[]
  skills: string[]
  syllabus: string[]
  certifications: string[]
  country: { name: string; code: string } | null
  score: number // 0–100
  reasons: string[]
  scoreBreakdown: { dimension: string; score: number; max: number }[]
}

export type FinderWeightsConfig = {
  educationLevel: number
  fieldInterest: number
  skillsAlignment: number
  budget: number
  duration: number
  careerGoal: number
  mode: number
}

// ---- Weighting configuration ---------------------------------------------

const WEIGHTS: FinderWeightsConfig = {
  educationLevel: 20,
  fieldInterest: 25,
  skillsAlignment: 20,
  budget: 10,
  duration: 8,
  careerGoal: 12,
  mode: 5,
}

export const DEFAULT_FINDER_WEIGHTS = WEIGHTS

// ---- Helpers --------------------------------------------------------------

function parseFee(fees: string | null): { min: number; max: number } | null {
  if (!fees) return null
  const lower = fees.toLowerCase()
  // Extract numbers (in lakhs)
  const lakhs = lower.match(/(\d+(?:\.\d+)?)/g)
  if (!lakhs || lakhs.length === 0) return null
  const nums = lakhs.map(Number)
  if (nums.length === 1) return { min: 0, max: nums[0] }
  return { min: Math.min(...nums), max: Math.max(...nums) }
}

function parseDuration(duration: string | null): number | null {
  if (!duration) return null
  const match = duration.match(/(\d+)/)
  if (!match) return null
  return parseInt(match[1], 10)
}

function budgetToRange(budget: string): { min: number; max: number } | null {
  switch (budget) {
    case "under-5L": return { min: 0, max: 5 }
    case "5-10L": return { min: 0, max: 10 }
    case "10-20L": return { min: 0, max: 20 }
    case "20L+": return { min: 0, max: 100 }
    case "any": return null
    default: return null
  }
}

function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9 ]/g, "")
}

function fuzzyIncludes(haystack: string, needle: string): boolean {
  const h = normalize(haystack)
  const n = normalize(needle)
  if (!n) return false
  return h.includes(n)
}

// ---- Scoring functions ----------------------------------------------------

function scoreEducationLevel(
  courseLevel: string,
  currentEducation: string,
  max: number,
): { score: number; max: number; reason?: string } {
  // Map current education to eligible levels
  const eligible: Record<string, string[]> = {
    "10th": ["DIPLOMA"],
    "12th": ["UG", "DIPLOMA"],
    "UG": ["PG", "DIPLOMA", "PROFESSIONAL"],
    "PG": ["DOCTORAL", "PROFESSIONAL"],
    "Working": ["PG", "DIPLOMA", "PROFESSIONAL"],
  }
  const allowed = eligible[currentEducation] || []
  if (allowed.includes(courseLevel)) {
    return { score: max, max, reason: `Eligible for your ${currentEducation} background` }
  }
  return { score: 0, max }
}

function scoreFieldInterest(
  courseField: string | null,
  interests: string[],
  max: number,
): { score: number; max: number; reason?: string } {
  if (!courseField) return { score: 0, max }
  if (interests.length === 0) return { score: max * 0.5, max }

  for (const interest of interests) {
    if (fuzzyIncludes(courseField, interest) || fuzzyIncludes(interest, courseField)) {
      return { score: max, max, reason: `Matches your interest in ${interest}` }
    }
  }
  // Partial match — check if any interest keyword appears in the field
  for (const interest of interests) {
    const words = normalize(interest).split(" ").filter((w) => w.length > 3)
    for (const word of words) {
      if (normalize(courseField).includes(word)) {
        return { score: max * 0.6, max, reason: `Related to your interest in ${interest}` }
      }
    }
  }
  return { score: 0, max }
}

function scoreSkillsAlignment(
  courseSkills: string[],
  courseSyllabus: string[],
  favoriteSubjects: string[],
  studentSkills: string[],
  max: number,
): { score: number; max: number; reason?: string } {
  const courseTerms = [...courseSkills, ...courseSyllabus]
  if (courseTerms.length === 0) return { score: 0, max }

  const allStudentTerms = [...favoriteSubjects, ...studentSkills]
  if (allStudentTerms.length === 0) return { score: max * 0.3, max }

  let matchCount = 0
  const matchedTerms: string[] = []
  for (const student of allStudentTerms) {
    for (const course of courseTerms) {
      if (fuzzyIncludes(course, student) || fuzzyIncludes(student, course)) {
        matchCount++
        matchedTerms.push(student)
        break
      }
    }
  }

  if (matchCount === 0) return { score: 0, max }
  const ratio = Math.min(matchCount / Math.min(3, allStudentTerms.length), 1)
  const score = Math.round(max * ratio)
  const reason = matchCount > 0
    ? `Aligns with your skills: ${[...new Set(matchedTerms)].slice(0, 3).join(", ")}`
    : undefined
  return { score, max, reason }
}

function scoreBudget(
  courseFees: string | null,
  budget: string,
  max: number,
): { score: number; max: number; reason?: string } {
  if (budget === "any") return { score: max, max, reason: "Budget is flexible" }
  const budgetRange = budgetToRange(budget)
  const feeRange = parseFee(courseFees)
  if (!feeRange || !budgetRange) return { score: max * 0.5, max }

  if (feeRange.max <= budgetRange.max) {
    return { score: max, max, reason: `Within your ${budget.replace("-", " to ")} budget` }
  }
  if (feeRange.min <= budgetRange.max) {
    return { score: max * 0.5, max, reason: "Partially within budget" }
  }
  return { score: 0, max }
}

function scoreDuration(
  courseDuration: string | null,
  preferredDuration: string,
  max: number,
): { score: number; max: number; reason?: string } {
  if (preferredDuration === "any") return { score: max, max }
  const courseYears = parseDuration(courseDuration)
  if (!courseYears) return { score: max * 0.5, max }

  const prefMap: Record<string, [number, number]> = {
    "1-2": [1, 2],
    "3-4": [3, 4],
    "2": [1, 3],
  }
  const range = prefMap[preferredDuration]
  if (!range) return { score: max * 0.5, max }

  if (courseYears >= range[0] && courseYears <= range[1]) {
    return { score: max, max, reason: `${courseYears} year${courseYears > 1 ? "s" : ""} — matches your preference` }
  }
  return { score: 0, max }
}

function scoreCareerGoal(
  courseCareerProspects: string[],
  careerGoals: string[],
  max: number,
): { score: number; max: number; reason?: string } {
  if (careerGoals.length === 0) return { score: max * 0.3, max }
  if (courseCareerProspects.length === 0) return { score: 0, max }

  let matchCount = 0
  const matched: string[] = []
  for (const goal of careerGoals) {
    for (const prospect of courseCareerProspects) {
      if (fuzzyIncludes(prospect, goal) || fuzzyIncludes(goal, prospect)) {
        matchCount++
        matched.push(prospect)
        break
      }
    }
  }

  if (matchCount === 0) return { score: 0, max }
  const ratio = Math.min(matchCount / Math.min(2, careerGoals.length), 1)
  return {
    score: Math.round(max * ratio),
    max,
    reason: `Leads to ${[...new Set(matched)].slice(0, 2).join(", ")}`,
  }
}

function scoreMode(
  courseMode: string | null,
  preferredMode: string,
  max: number,
): { score: number; max: number; reason?: string } {
  if (preferredMode === "any") return { score: max, max }
  if (!courseMode) return { score: max * 0.5, max }
  if (fuzzyIncludes(courseMode, preferredMode)) {
    return { score: max, max, reason: `${courseMode} mode available` }
  }
  return { score: 0, max }
}

// ---- Main scoring function ------------------------------------------------

export function scoreCourse(
  course: {
    id: string
    title: string
    level: string
    field: string | null
    description: string
    duration: string | null
    mode: string | null
    eligibility: string | null
    avgFees: string | null
    careerProspects: string[]
    skills: string[]
    syllabus: string[]
    certifications: string[]
    country: { name: string; code: string } | null
  },
  answers: AssessmentAnswers,
  w: FinderWeightsConfig = WEIGHTS,
): ScoredCourse {
  const s1 = scoreEducationLevel(course.level, answers.currentEducation, w.educationLevel)
  const s2 = scoreFieldInterest(course.field, answers.interests, w.fieldInterest)
  const s3 = scoreSkillsAlignment(course.skills, course.syllabus, answers.favoriteSubjects, answers.skills, w.skillsAlignment)
  const s4 = scoreBudget(course.avgFees, answers.budget, w.budget)
  const s5 = scoreDuration(course.duration, answers.preferredDuration, w.duration)
  const s6 = scoreCareerGoal(course.careerProspects, answers.careerGoals, w.careerGoal)
  const s7 = scoreMode(course.mode, answers.mode, w.mode)

  const rawScore = s1.score + s2.score + s3.score + s4.score + s5.score + s6.score + s7.score
  const totalWeight = w.educationLevel + w.fieldInterest + w.skillsAlignment + w.budget + w.duration + w.careerGoal + w.mode
  const score = Math.round((rawScore / totalWeight) * 100)

  const reasons: string[] = []
  for (const s of [s1, s2, s3, s4, s5, s6, s7]) {
    if (s.reason) reasons.push(s.reason)
  }

  const scoreBreakdown = [
    { dimension: "Education Level", score: s1.score, max: s1.max },
    { dimension: "Field Interest", score: s2.score, max: s2.max },
    { dimension: "Skills Alignment", score: s3.score, max: s3.max },
    { dimension: "Budget", score: s4.score, max: s4.max },
    { dimension: "Duration", score: s5.score, max: s5.max },
    { dimension: "Career Goals", score: s6.score, max: s6.max },
    { dimension: "Mode", score: s7.score, max: s7.max },
  ]

  return {
    ...course,
    score,
    reasons: reasons.slice(0, 4),
    scoreBreakdown,
  }
}

/**
 * Rank all courses and return the top N.
 * Courses with a score of 0 are excluded.
 */
export function recommendCourses(
  courses: Parameters<typeof scoreCourse>[0][],
  answers: AssessmentAnswers,
  limit = 10,
  w: FinderWeightsConfig = WEIGHTS,
): ScoredCourse[] {
  const scored = courses
    .map((c) => scoreCourse(c, answers, w))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
  return scored.slice(0, limit)
}

// ---- Conversational keyword search ---------------------------------------

const KEYWORD_MAP: Record<string, string[]> = {
  ai: ["AI and Advanced Computing", "Artificial Intelligence", "Machine Learning", "Deep Learning"],
  artificial: ["AI and Advanced Computing", "Artificial Intelligence"],
  ml: ["AI and Advanced Computing", "Machine Learning"],
  machine: ["AI and Advanced Computing", "Machine Learning"],
  data: ["AI and Advanced Computing", "Computer Science", "Data Science"],
  cyber: ["Cybersecurity and Cloud Technology"],
  security: ["Cybersecurity and Cloud Technology"],
  hacking: ["Cybersecurity and Cloud Technology"],
  cloud: ["Cybersecurity and Cloud Technology"],
  devops: ["Cybersecurity and Cloud Technology"],
  blockchain: ["Cybersecurity and Cloud Technology", "Finance and Business Technology"],
  robot: ["Robotics and Engineering"],
  automation: ["Robotics and Engineering"],
  drone: ["Robotics and Engineering"],
  iot: ["Robotics and Engineering"],
  embedded: ["Robotics and Engineering"],
  bio: ["Healthcare and Biotechnology"],
  medical: ["Healthcare and Biotechnology"],
  pharma: ["Healthcare and Biotechnology"],
  genetics: ["Healthcare and Biotechnology"],
  health: ["Healthcare and Biotechnology"],
  solar: ["Green Energy and Sustainability"],
  wind: ["Green Energy and Sustainability"],
  energy: ["Green Energy and Sustainability"],
  green: ["Green Energy and Sustainability"],
  sustainability: ["Green Energy and Sustainability"],
  climate: ["Green Energy and Sustainability"],
  carbon: ["Green Energy and Sustainability"],
  fintech: ["Finance and Business Technology"],
  finance: ["Finance and Business Technology"],
  banking: ["Finance and Business Technology"],
  accounting: ["Finance and Business Technology"],
  trading: ["Finance and Business Technology"],
  mba: ["Finance and Business Technology", "Business"],
  design: ["Creative Technology and Digital Media", "Arts & Humanities"],
  ux: ["Creative Technology and Digital Media"],
  ui: ["Creative Technology and Digital Media"],
  animation: ["Creative Technology and Digital Media"],
  vfx: ["Creative Technology and Digital Media"],
  game: ["Creative Technology and Digital Media"],
  ar: ["Creative Technology and Digital Media"],
  vr: ["Creative Technology and Digital Media"],
  media: ["Creative Technology and Digital Media"],
  engineering: ["Engineering", "Robotics and Engineering"],
  computer: ["Computer Science", "AI and Advanced Computing"],
  software: ["Computer Science", "AI and Advanced Computing"],
  coding: ["Computer Science", "AI and Advanced Computing"],
  programming: ["Computer Science", "AI and Advanced Computing"],
  medicine: ["Medicine", "Healthcare and Biotechnology"],
  business: ["Business", "Finance and Business Technology"],
  law: ["Law"],
  science: ["Sciences", "AI and Advanced Computing"],
  arts: ["Arts & Humanities", "Creative Technology and Digital Media"],
}

/**
 * Parse a free-text query and extract matching fields/keywords.
 * Returns an array of matched field names and general search terms.
 */
export function parseConversationalQuery(query: string): {
  matchedFields: string[]
  searchTerms: string[]
  intent: string
} {
  const words = normalize(query).split(" ").filter((w) => w.length > 0)
  const matchedFields = new Set<string>()
  const searchTerms: string[] = []

  for (const word of words) {
    const mapped = KEYWORD_MAP[word]
    if (mapped) {
      mapped.forEach((f) => matchedFields.add(f))
    }
    if (word.length > 2) {
      searchTerms.push(word)
    }
  }

  // Detect intent
  let intent = "search"
  const lower = normalize(query)
  if (lower.includes("recommend") || lower.includes("suggest") || lower.includes("best") || lower.includes("which") || lower.includes("should i")) {
    intent = "recommend"
  } else if (lower.includes("compare")) {
    intent = "compare"
  } else if (lower.includes("cheap") || lower.includes("affordable") || lower.includes("budget") || lower.includes("low cost")) {
    intent = "budget"
  } else if (lower.includes("online") || lower.includes("distance")) {
    intent = "online"
  } else if (lower.includes("short") || lower.includes("quick") || lower.includes("1 year") || lower.includes("diploma")) {
    intent = "short"
  }

  return {
    matchedFields: [...matchedFields],
    searchTerms,
    intent,
  }
}
