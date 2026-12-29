/**
 * Profile Signals — ONE shared derivation layer for every EduCompass tool.
 * =======================================================================
 * "Based on the student info all tools should work."
 *
 * Every tool (Scholarships, Universities, Exams, Interview Prep, Study
 * Abroad, Career Predictor, Course Finder, …) calls `deriveProfileSignals()`
 * with the unified student profile and receives tool-ready, pre-computed
 * signals. The profile is OPTIONAL: guests and profiles without data simply
 * receive neutral signals and the tool behaves exactly as it did before.
 *
 * This module is PURE (no React, no fetch) so it is unit-testable:
 *   scripts/test-profile-integration.ts covers every function.
 */

import { BACKGROUND_TO_EDUCATION_LEVEL, BACKGROUND_TO_STREAM, inferStreamFromDegree } from "@/lib/academic-backgrounds"

// ---------------------------------------------------------------------------
// Input — a structural subset of the unified profile. Views can pass the full
// profile; tests can pass fixtures. Everything is optional.
// ---------------------------------------------------------------------------

export type ProfileLike = {
  academicBackground?: string | null
  degree?: string | null
  specialization?: string | null
  institution?: string | null
  currentYear?: string | null
  careerStatus?: string | null
  educationCountry?: string | null
  stream?: string | null
  favoriteSubjects?: string[]
  strongestSubjects?: string[]
  skills?: string[]
  interests?: string[]
  careerFields?: string[]
  careerGoals?: string[]
  dreamRole?: string | null
  careerUndecided?: boolean
  budgetPreference?: string | null
  preferredMode?: string | null
  preferredDuration?: string | null
  scholarshipNeeded?: boolean
  studyDestination?: string | null
  targetCountries?: string[]
  examsPlanned?: string[]
}

// ---------------------------------------------------------------------------
// Output — the signals each tool consumes
// ---------------------------------------------------------------------------

export type ProfileSignals = {
  /** A saved profile exists at all. */
  hasProfile: boolean
  /** Short human summary, e.g. "B.Tech (Computer Science) · 2nd Year". */
  summary: string | null
  /** Internal education level: 10th / 12th / UG / PG / Working. */
  educationLevel: string | null
  /** Scholarship levels (DB enum) the student is eligible for. */
  scholarshipLevels: string[]
  /** Level label for UI, e.g. "Undergraduate". */
  educationLevelLabel: string | null
  /** Country names the student wants to study in (abroad plan). */
  studyCountryNames: string[]
  /** True when the student explicitly plans to study abroad. */
  prefersAbroad: boolean
  /** Exact exam names the student has planned (from onboarding stage 8). */
  examNames: string[]
  /** Exam categories (DB enum) implied by stream / degree / career goals. */
  examCategories: string[]
  /** Best interview-prep category for this student (DB enum). */
  interviewCategory: string | null
  /** University degree filter: UG | PG | DIPLOMA | DOCTORAL. */
  universityDegreeType: string | null
  /** University budget filter: under-10L | under-20L | under-40L. */
  universityBudget: string | null
  /** Full prefilled input for the Career Predictor form. */
  predictorInput: {
    currentEducation: string
    stream: string
    subjects: string[]
    skills: string[]
    interests: string[]
    careerGoals: string[]
  } | null
}

// ---------------------------------------------------------------------------
// Mappings (kept local & explicit so they are easy to audit and test)
// ---------------------------------------------------------------------------

/** academic background id -> scholarship level for a CURRENTLY-ENROLLED student (DB: UG | PG | DOCTORAL). */
const BACKGROUND_TO_SCHOLARSHIP_LEVEL: Record<string, string> = {
  "10th": "UG",
  "12th-science": "UG",
  "12th-commerce": "UG",
  "12th-arts": "UG",
  diploma: "UG",
  iti: "UG",
  undergraduate: "UG",
  postgraduate: "PG",
  phd: "DOCTORAL",
}

/** academic background id -> NEXT scholarship level (what a COMPLETED student applies for). */
const BACKGROUND_TO_NEXT_SCHOLARSHIP_LEVEL: Record<string, string> = {
  "10th": "UG",
  "12th-science": "UG",
  "12th-commerce": "UG",
  "12th-arts": "UG",
  diploma: "UG",
  iti: "UG",
  undergraduate: "PG",
  postgraduate: "DOCTORAL",
  phd: "DOCTORAL",
  working: "PG",
  "career-changer": "PG",
  other: "UG",
}

/** internal education level -> human label. */
const LEVEL_TO_LABEL: Record<string, string> = {
  "10th": "Class 10",
  "12th": "Class 12",
  UG: "Undergraduate",
  PG: "Postgraduate",
  Working: "Working Professional",
}

/** internal education level -> university degree filter (DB enum). */
const LEVEL_TO_DEGREE_TYPE: Record<string, string | null> = {
  "10th": "UG",
  "12th": "UG",
  UG: "PG", // current UG students browse PG options (their next step)
  PG: "DOCTORAL", // current PG students browse doctoral options
  Working: null,
}

/** profile budget preference -> universities budget filter. */
const BUDGET_TO_UNIVERSITY_FILTER: Record<string, string> = {
  "under-5L": "under-10L",
  "5-10L": "under-10L",
  "10-20L": "under-20L",
  "20L+": "under-40L",
}

/** interview question categories (must match DB seeds). */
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

/** career interest label (as stored in profile.careerFields / interests) -> interview category. */
const FIELD_TO_INTERVIEW_CATEGORY: Array<[RegExp, string]> = [
  [/medicine|healthcare|doctor|nursing|dentist|pharm|hospitality|psychology|counsel/i, "Medical & Healthcare"],
  [/humanities|social science|literature|history|philosoph/i, "Arts & Humanities"],
  [/design|fashion|animation|film|music|photograph|architecture|media/i, "Design"],
  [/computer|ai|data|software|it|technology|coding|cyber|cloud/i, "Engineering"],
  [/engineering|mechanical|civil|electrical|electronics|robot|aerospace/i, "Engineering"],
  [/finance|commerce|account|banking|economics|investment/i, "Commerce & Finance"],
  [/business|management|entrepreneur|marketing|startup/i, "Business & Management"],
  [/law|legal|advocate/i, "Law"],
  [/education|teaching|academic|professor/i, "Education"],
  [/agricultur|farm|food tech|environment|sustainab|science|research|biolog|physics|chemistry/i, "Arts & Humanities"],
]

/** stream / degree / field -> exam category (DB enum: Aptitude | Civil Services | Commerce | Design | Engineering | Language | Language/Aptitude | Law | Management | Medical). */
const FIELD_TO_EXAM_CATEGORY: Array<[RegExp, string]> = [
  [/engineering|computer|technology|pcm|mechanical|civil|electrical|robot|aerospace|data|software|ai\b/i, "Engineering"],
  [/medicine|healthcare|doctor|neet|mbbs|biology|pcb|dental|nursing|pharm/i, "Medical"],
  [/commerce|account|finance|banking|ca\b|economics|chartered/i, "Commerce"],
  [/business|management|mba|bba|entrepreneur|marketing|hotel/i, "Management"],
  [/law|legal|advocate|lsat/i, "Law"],
  [/design|art|fashion|animation| nid\b|uceed|ceed/i, "Design"],
  [/civil service|upsc|ias\b|ips\b|government|public administration/i, "Civil Services"],
]

/** Language exam detection for study-abroad students. */
const LANGUAGE_EXAM_HINTS: Array<[RegExp, string]> = [
  [/ielts|toefl|pte|duolingo|cambridge english|det\b/i, "Language"],
  [/gre|gmat|sat\b|act\b|cat\b|aptitude/i, "Language/Aptitude"],
]

// ---------------------------------------------------------------------------
// Core derivation
// ---------------------------------------------------------------------------

export function deriveProfileSignals(profile: ProfileLike | null | undefined): ProfileSignals {
  if (!profile || !hasMeaningfulInfo(profile)) return emptySignals()
  const hasProfile = true

  const background = profile.academicBackground || null
  const level =
    (background && BACKGROUND_TO_EDUCATION_LEVEL[background]) ||
    null

  // A COMPLETED qualification moves the scholarship target to the next
  // level (a finished B.Com applies for PG scholarships, not UG ones).
  const isCompleted =
    /completed|graduat/i.test(profile.currentYear || "") ||
    /completed|graduate|working/i.test(profile.careerStatus || "")
  const baseScholarshipLevel = background
    ? isCompleted
      ? BACKGROUND_TO_NEXT_SCHOLARSHIP_LEVEL[background]
      : BACKGROUND_TO_SCHOLARSHIP_LEVEL[background]
    : null

  // --- scholarship levels: current level + "All" -------------------------
  const scholarshipLevels = ["All"]
  if (baseScholarshipLevel && !scholarshipLevels.includes(baseScholarshipLevel)) {
    scholarshipLevels.push(baseScholarshipLevel)
  }

  // --- study-abroad plan ---------------------------------------------------
  const dest = (profile.studyDestination || "").toLowerCase()
  const prefersAbroad = dest === "abroad" || dest === "both"
  const studyCountryNames = prefersAbroad
    ? (profile.targetCountries || []).map((c) => String(c).trim()).filter(Boolean)
    : []

  // --- exams ---------------------------------------------------------------
  const examNames = (profile.examsPlanned || []).map((e) => String(e).trim()).filter(Boolean)

  // Derive exam categories from everything we know about the student.
  const haystackParts: string[] = [
    profile.stream || "",
    profile.degree || "",
    profile.specialization || "",
    (profile.interests || []).join(" "),
    (profile.careerFields || []).join(" "),
    (profile.careerGoals || []).join(" "),
    profile.dreamRole || "",
    (profile.strongestSubjects || []).join(" "),
    (profile.favoriteSubjects || []).join(" "),
  ]
  const haystack = haystackParts.join(" \u2022 ")

  const examCategories = new Set<string>()
  for (const field of profile.examsPlanned || []) {
    for (const [re, cat] of LANGUAGE_EXAM_HINTS) {
      if (re.test(field)) examCategories.add(cat)
    }
  }
  for (const [re, cat] of FIELD_TO_EXAM_CATEGORY) {
    if (re.test(haystack)) {
      examCategories.add(cat)
      break // the most specific first match wins; keep list focused
    }
  }
  // Study-abroad students usually need a language/aptitude exam.
  if (prefersAbroad && examCategories.size === 0) examCategories.add("Language")

  // --- interview prep category --------------------------------------------
  let interviewCategory: string | null = null
  if (profile.careerUndecided) {
    interviewCategory = null // let them pick freely
  } else {
    for (const [re, cat] of FIELD_TO_INTERVIEW_CATEGORY) {
      if (re.test(haystack)) {
        interviewCategory = cat
        break
      }
    }
    // Freshers / internship hints from education level.
    if (!interviewCategory) {
      if (/\bfresher|entry level|intern/i.test(profile.careerStatus || "")) {
        interviewCategory = "Freshers"
      } else if (level === "UG" || level === "12th" || level === "10th") {
        interviewCategory = "Freshers"
      } else if (/\binternship\b/i.test(haystack)) {
        interviewCategory = "Internship"
      }
    }
  }

  // --- universities ---------------------------------------------------------
  const universityDegreeType = level ? LEVEL_TO_DEGREE_TYPE[level] || null : null
  const universityBudget = profile.budgetPreference
    ? BUDGET_TO_UNIVERSITY_FILTER[profile.budgetPreference] || null
    : null

  // --- career predictor prefill ----------------------------------------------
  const stream =
    (profile.degree && inferStreamFromDegree(profile.degree)) ||
    (background && BACKGROUND_TO_STREAM[background]) ||
    profile.stream ||
    null
  const predictorSubjects = Array.from(
    new Set([...(profile.favoriteSubjects || []), ...(profile.strongestSubjects || [])])
  )
  const predictorInterests = Array.from(
    new Set([...(profile.careerFields || []), ...(profile.interests || [])])
  )
  const predictorGoals = Array.from(
    new Set([...(profile.careerGoals || []), ...(profile.dreamRole ? [profile.dreamRole] : [])])
  )
  const predictorInput =
    (background || predictorSubjects.length > 0 || predictorInterests.length > 0)
      ? {
          currentEducation: level || "12th",
          stream: stream || "Science",
          subjects: predictorSubjects,
          skills: (profile.skills || []).map(String),
          interests: predictorInterests,
          careerGoals: predictorGoals,
        }
      : null

  return {
    hasProfile,
    summary: buildSummary(profile),
    educationLevel: level,
    educationLevelLabel: level ? LEVEL_TO_LABEL[level] || null : null,
    scholarshipLevels,
    studyCountryNames,
    prefersAbroad,
    examNames,
    examCategories: Array.from(examCategories),
    interviewCategory,
    universityDegreeType,
    universityBudget,
    predictorInput,
  }
}

function buildSummary(profile: ProfileLike): string | null {
  const parts: string[] = []
  if (profile.degree) {
    parts.push(
      profile.specialization
        ? `${profile.degree} (${profile.specialization})`
        : profile.degree
    )
  } else if (profile.currentYear) {
    parts.push(profile.currentYear)
  }
  if (profile.currentYear && parts.length > 0 && parts[0] !== profile.currentYear) {
    parts.push(profile.currentYear)
  }
  if (parts.length === 0 && profile.institution) return profile.institution
  return parts.length > 0 ? parts.join(" · ") : null
}

/** A profile only counts when it carries at least one meaningful field. */
function hasMeaningfulInfo(profile: ProfileLike): boolean {
  return (
    !!profile.academicBackground ||
    !!profile.degree ||
    !!profile.specialization ||
    !!profile.institution ||
    !!profile.currentYear ||
    !!profile.careerStatus ||
    !!profile.educationCountry ||
    !!profile.stream ||
    !!profile.dreamRole ||
    (profile.favoriteSubjects?.length ?? 0) > 0 ||
    (profile.strongestSubjects?.length ?? 0) > 0 ||
    (profile.skills?.length ?? 0) > 0 ||
    (profile.interests?.length ?? 0) > 0 ||
    (profile.careerFields?.length ?? 0) > 0 ||
    (profile.careerGoals?.length ?? 0) > 0 ||
    (profile.examsPlanned?.length ?? 0) > 0 ||
    (profile.targetCountries?.length ?? 0) > 0 ||
    !!profile.studyDestination ||
    !!profile.budgetPreference ||
    !!profile.preferredMode ||
    !!profile.preferredDuration ||
    profile.scholarshipNeeded === true ||
    profile.careerUndecided === true
  )
}

export function emptySignals(): ProfileSignals {
  return {
    hasProfile: false,
    summary: null,
    educationLevel: null,
    educationLevelLabel: null,
    scholarshipLevels: [],
    studyCountryNames: [],
    prefersAbroad: false,
    examNames: [],
    examCategories: [],
    interviewCategory: null,
    universityDegreeType: null,
    universityBudget: null,
    predictorInput: null,
  }
}

// ---------------------------------------------------------------------------
// Per-tool pure matchers
// ---------------------------------------------------------------------------

/**
 * Scholarship eligibility: level (UG/PG/DOCTORAL/All/null) + optional country.
 * Returns "match" when both align, "level" when only the level aligns, null
 * otherwise. Never fabricates eligibility — a null scholarship level is
 * treated as unknown (level-only match).
 */
export function scholarshipMatch(
  scholarship: { level?: string | null; countryName?: string | null },
  signals: ProfileSignals
): "match" | "level" | null {
  if (!signals.hasProfile) return null
  const level = (scholarship.level || "").toUpperCase()
  const levelOk =
    !level ||
    level === "ALL" ||
    signals.scholarshipLevels.includes(level)
  if (!levelOk) return null
  // Country preference: when the student listed target countries, a
  // scholarship in one of them (or a global one without country) is a match.
  if (signals.studyCountryNames.length === 0) return "level"
  const country = (scholarship.countryName || "").toLowerCase()
  const countryOk =
    !country ||
    signals.studyCountryNames.some((c) => c.toLowerCase().includes(country) || country.includes(c.toLowerCase()))
  return countryOk ? "match" : "level"
}

/**
 * Exam recommendation strength:
 *  - "planned": the student explicitly listed this exam by name.
 *  - "recommended": the exam's category aligns with stream / field / plan.
 *  - null: no signal.
 */
export function examMatch(
  exam: { name: string; category?: string | null },
  signals: ProfileSignals
): "planned" | "recommended" | null {
  if (!signals.hasProfile) return null
  const examName = (exam.name || "").toLowerCase()
  // Exact planned exam (JEE Main / JEE Advanced etc. — match on first token
  // group so "NEET (UG)" matches a planned "NEET UG" or "NEET").
  for (const planned of signals.examNames) {
    const p = planned.toLowerCase()
    if (examName === p) return "planned"
    if (examName.startsWith(p + " ") || examName.startsWith(p + "(")) return "planned"
    if (p.startsWith(examName + " ") || p.startsWith(examName + "(")) return "planned"
    const pCore = p.split(/[(:]/)[0].trim()
    const eCore = examName.split(/[(:]/)[0].trim()
    if (pCore && eCore && (pCore === eCore)) return "planned"
  }
  const category = (exam.category || "").toLowerCase()
  if (category && signals.examCategories.some((c) => c.toLowerCase() === category)) {
    return "recommended"
  }
  return null
}

/** University in one of the student's preferred study countries? */
export function isPreferredCountryUniversity(
  universityCountryName: string | null | undefined,
  signals: ProfileSignals
): boolean {
  if (!signals.hasProfile || signals.studyCountryNames.length === 0) return false
  const name = (universityCountryName || "").toLowerCase()
  if (!name) return false
  return signals.studyCountryNames.some(
    (c) => c.toLowerCase().includes(name) || name.includes(c.toLowerCase())
  )
}

/** Universities degree filter preselection (only when the profile implies one). */
export function universityFilterFromProfile(signals: ProfileSignals): {
  degreeType: string | null
  budget: string | null
} {
  return {
    degreeType: signals.universityDegreeType,
    budget: signals.universityBudget,
  }
}
