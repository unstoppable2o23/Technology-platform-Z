import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getSessionUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// ============================================================================
// EduCompass Best-Fit Recommendation Engine
// ----------------------------------------------------------------------------
// Multi-factor transparent scoring model. Each university receives a fitScore
// in [0,100] and a per-factor breakdown so the UI can show *why* it matched.
//
// Default weights:
//   career alignment  : 30%
//   academic reputation: 20%
//   admission fit      : 15%
//   affordability      : 20%
//   safety & welfare   :  5%
//   career prospects   : 10%
//
// POST callers can pass `priorities` (string[]) to re-weight — selected factors
// get a 1.5× boost, then all weights renormalize to sum to 1.0.
//
// IMPORTANT: All scores are heuristic estimates derived from platform data
// (parsed tuition strings, QS rankings, acceptance-rate text, a curated
// safety index, and country post-study-work text). They are NOT official
// admissions guidance. Always verify with official university/immigration
// sources.
// ============================================================================

// ----------------------------- Types ---------------------------------------

type CourseRow = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  countryId: string | null
  careerProspects: string | null
  avgFees: string | null
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
}

type UniRow = {
  id: string
  name: string
  countryId: string | null
  city: string | null
  qsRanking: number | null
  ranking: string | null
  about: string
  establishedYear: number | null
  type: string | null
  tuitionFeeRange: string | null
  admissionRequirements: string | null
  popularCourses: string | null
  acceptanceRate: string | null
  country: {
    id: string
    name: string
    code: string
    flagEmoji: string | null
    region: string | null
    postStudyWork: string
    costOfLiving: string
    tuitionRange: string
    popularCourses: string
  } | null
}

type CountryRow = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
  postStudyWork: string
  costOfLiving: string
  tuitionRange: string
  popularCourses: string
}

type Profile = {
  educationLevel?: string | null
  currentQualification?: string | null
  fieldOfInterest?: string | null
  preferredCountries?: string | null
  budgetRange?: string | null
  careerGoals?: string | null
  testScores?: string | null
}

type FactorKeys = "career" | "reputation" | "admission" | "affordability" | "safety" | "prospects"

type Breakdown = Record<FactorKeys, number>

type ScoredUni = {
  id: string
  name: string
  city: string | null
  qsRanking: number | null
  ranking: string | null
  type: string | null
  tuitionFeeRange: string | null
  popularCourses: string[]
  acceptanceRate: string | null
  establishedYear: number | null
  country: {
    id: string
    name: string
    code: string
    flagEmoji: string | null
  } | null
  fitScore: number
  breakdown: Breakdown
  reasons: string[]
}

// ----------------------------- Helpers -------------------------------------

function safeParseArray(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

// Curated synonym map — broadens keyword matching so a student who writes
// "software engineer" still matches a university strong in "Computer Science".
const SYNONYMS: Record<string, string[]> = {
  software: ["computer science", "cs", "computing", "it", "information technology", "software engineering", "programming"],
  "computer science": ["software", "cs", "computing", "programming", "data science", "ai", "machine learning", "artificial intelligence"],
  "data scientist": ["data science", "statistics", "analytics", "machine learning", "ai", "computer science"],
  "data science": ["data scientist", "statistics", "analytics", "machine learning", "ai"],
  ai: ["artificial intelligence", "machine learning", "computer science"],
  "machine learning": ["ai", "artificial intelligence", "data science", "computer science"],
  it: ["information technology", "computer science", "software"],
  engineer: ["engineering", "mechanical", "electrical", "civil", "chemical", "aerospace", "electronics"],
  engineering: ["engineer", "mechanical", "electrical", "civil", "chemical", "aerospace"],
  "mechanical engineer": ["mechanical engineering"],
  "electrical engineer": ["electrical engineering", "electronics"],
  "civil engineer": ["civil engineering", "architecture"],
  doctor: ["medicine", "medical", "mbbs", "health", "biomedicine", "clinical"],
  medicine: ["doctor", "medical", "mbbs", "health", "biomedicine"],
  nurse: ["nursing", "health", "healthcare"],
  nursing: ["nurse", "health", "healthcare"],
  healthcare: ["medicine", "nursing", "health", "public health"],
  finance: ["business", "mba", "accounting", "economics", "commerce", "financial"],
  business: ["mba", "management", "finance", "commerce", "entrepreneurship"],
  mba: ["business", "management", "finance", "pgp"],
  manager: ["management", "business", "mba"],
  entrepreneur: ["business", "management", "mba"],
  accountant: ["accounting", "finance", "commerce", "chartered accountant"],
  accounting: ["accountant", "finance", "commerce"],
  marketing: ["business", "management", "advertising", "communications"],
  lawyer: ["law", "legal", "jurisprudence"],
  law: ["lawyer", "legal"],
  designer: ["design", "arts", "creative", "ux", "ui", "graphic"],
  ux: ["design", "ui", "human-computer interaction", "designer"],
  artist: ["arts", "fine arts", "design", "creative"],
  filmmaker: ["film", "media", "communications", "arts"],
  scientist: ["science", "research", "biology", "physics", "chemistry", "sciences"],
  researcher: ["research", "science", "phd", "doctoral"],
  biotech: ["biotechnology", "biology", "biological sciences", "life sciences"],
  biotechnology: ["biotech", "biology", "biological sciences", "life sciences"],
  teacher: ["education", "teaching", "pedagogy"],
  professor: ["education", "research", "phd", "academic"],
  architect: ["architecture", "design", "civil"],
  architecture: ["architect", "design", "civil"],
  hospitality: ["tourism", "hotel management", "hospitality management"],
  tourism: ["hospitality", "travel", "hotel"],
  counselor: ["psychology", "counseling", "social work", "mental health"],
  "social worker": ["social work", "sociology", "humanities"],
  psychologist: ["psychology", "counseling", "mental health"],
  economics: ["economy", "finance", "business", "statistics"],
  "investment banker": ["finance", "business", "mba", "economics"],
  "chartered accountant": ["accounting", "finance", "commerce", "accountant"],
}

// Curated country safety & student-welfare index (0-100).
// Source: composite of public indexes (Global Peace Index rankings,
// student-friendliness, work-rights generosity) — hand-curated and stable.
// Not an official government metric; used only to break ties & add nuance.
const COUNTRY_SAFETY_INDEX: Record<string, number> = {
  US: 80,
  GB: 85,
  CA: 95,
  AU: 90,
  DE: 92,
  IN: 75,
  SG: 95,
  NZ: 95,
  IE: 90,
  NL: 92,
  CH: 95,
  AE: 85,
  JP: 95,
  FR: 88,
  SE: 93,
  NO: 95,
  DK: 92,
  FI: 92,
  AT: 90,
  BE: 88,
  ES: 85,
  IT: 85,
  KR: 90,
  HK: 85,
  MY: 82,
  TH: 80,
}

// Loose INR conversion rates (approximate 2024 mid-rates). Used only for
// affordability heuristics — not for actual financial planning.
const CURRENCY_TO_INR: Record<string, number> = {
  USD: 83,
  GBP: 105,
  EUR: 90,
  CAD: 60,
  AUD: 55,
  CHF: 95,
  SGD: 62,
  INR: 1,
  NZD: 50,
  HKD: 11,
  AED: 23,
  JPY: 0.55,
  CNY: 11,
}

// ----------------------------- Money parsing -------------------------------

type Money = { amountInr: number; currency: string; raw: string }

function parseMoney(text: string | null | undefined): Money | null {
  if (!text) return null
  const t = text.toLowerCase()
  // Detect currency
  let currency = "INR"
  if (/usd|\$/.test(t)) currency = "USD"
  else if (/gbp|£/.test(t)) currency = "GBP"
  else if (/eur|€/.test(t)) currency = "EUR"
  else if (/cad|c\$/.test(t)) currency = "CAD"
  else if (/aud|a\$/.test(t)) currency = "AUD"
  else if (/chf/.test(t)) currency = "CHF"
  else if (/sgd|s\$/.test(t)) currency = "SGD"
  else if (/nzd/.test(t)) currency = "NZD"
  else if (/hkd/.test(t)) currency = "HKD"
  else if (/aed|dhs/.test(t)) currency = "AED"
  else if (/jpy|¥/.test(t)) currency = "JPY"
  else if (/inr|rs\.?|₹|lakhs?|lakh|crore/.test(t)) currency = "INR"

  // Extract numbers (handles commas and ranges)
  const nums = (t.match(/[\d,]+(?:\.\d+)?/g) || [])
    .map((s) => parseFloat(s.replace(/,/g, "")))
    .filter((n) => !isNaN(n) && n > 0)

  // Free / fully funded / scholarships-only
  if (nums.length === 0) {
    if (/free|fully funded|no tuition|tuition-free|€0|\$0/.test(t)) {
      return { amountInr: 0, currency, raw: text }
    }
    return null
  }

  const isLakhs = /lakhs?|lakh/.test(t)
  const isCrore = /crore/.test(t)
  let amount: number
  if (isCrore) {
    amount = (nums.reduce((a, b) => a + b, 0) / nums.length) * 10000000
  } else if (isLakhs) {
    amount = (nums.reduce((a, b) => a + b, 0) / nums.length) * 100000
  } else {
    amount = nums.reduce((a, b) => a + b, 0) / nums.length
  }

  // Convert per-period to per-year
  if (/\/sem|per sem|semester/.test(t)) amount *= 2
  else if (/\/month|per month|monthly/.test(t)) amount *= 12
  else if (/2[- ]year|two[- ]year|2 years/.test(t)) amount /= 2
  else if (/4[- ]year|four[- ]year|4 years/.test(t)) amount /= 4

  const rate = CURRENCY_TO_INR[currency] ?? 80
  return { amountInr: amount * rate, currency, raw: text }
}

// Parse a budget string ("₹5-15L", "20-40 Lakhs INR/year", "Under ₹5L") into
// a target annual INR midpoint. Returns null if unparseable.
function parseBudgetToInr(text: string | null | undefined): number | null {
  if (!text) return null
  const t = text.toLowerCase()

  // Friendly Select values (client sends these)
  if (t.includes("under") && t.includes("5")) return 2.5 * 100000 // ~₹2.5L midpoint
  if (t.includes("5") && t.includes("15")) return 10 * 100000 // ₹10L
  if (t.includes("15") && t.includes("30")) return 22.5 * 100000 // ₹22.5L
  if (t.includes("30") && (t.includes("+") || t.includes("above"))) return 40 * 100000 // ₹40L ceiling

  const m = parseMoney(text)
  return m?.amountInr ?? null
}

// Parse acceptance-rate text ("4.1%", "70-80%", "<1%", "Competitive")
function parseAcceptanceRate(text: string | null | undefined): number | null {
  if (!text) return null
  const t = text.toLowerCase()
  if (/competitive|selective|varies/.test(t) && !/\d/.test(t)) return null
  const nums = (t.match(/[\d.]+/g) || []).map(parseFloat).filter((n) => !isNaN(n))
  if (nums.length === 0) return null
  // If a single percent value, use it; if range, take midpoint
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length
  // If "<1" → 1, if "70-80" → 75
  return Math.min(100, Math.max(0.1, avg))
}

// Parse "X years" or "X months" from post-study-work text → months count.
// If multiple durations are mentioned (e.g. "12 months ... 24 months ... 36 months"),
// take the most generous (max) so STEM-extended work rights count toward the score.
function parseWorkMonths(text: string | null | undefined): number {
  if (!text) return 0
  const t = text.toLowerCase()
  if (/no post|not available|none/.test(t)) return 0

  const monthMatches = t.match(/\d+(?:\.\d+)?\s*months?/g) || []
  const yearMatches = t.match(/\d+(?:\.\d+)?\s*years?/g) || []

  let maxMonths = 0
  for (const m of monthMatches) {
    const n = parseFloat(m)
    if (!isNaN(n)) maxMonths = Math.max(maxMonths, n)
  }
  for (const y of yearMatches) {
    const n = parseFloat(y)
    if (!isNaN(n)) maxMonths = Math.max(maxMonths, Math.round(n * 12))
  }
  return maxMonths
}

// ----------------------------- Keyword extraction --------------------------

// Lowercase + split on common delimiters, then expand via SYNONYMS
function expandKeywords(input: string): string[] {
  if (!input) return []
  const lower = input.toLowerCase()
  const tokens = lower
    .split(/[,/|;\n•]+|\b(?:and|or|&)\b|->|→/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
  const result = new Set<string>()
  for (const tok of tokens) {
    result.add(tok)
    // Try exact key match
    if (SYNONYMS[tok]) {
      for (const s of SYNONYMS[tok]) result.add(s)
    }
    // Try partial key match (e.g. "software engineer" matches "software" + "engineer" keys)
    for (const key of Object.keys(SYNONYMS)) {
      if (tok.includes(key) || key.includes(tok)) {
        for (const s of SYNONYMS[key]) result.add(s)
      }
    }
  }
  return Array.from(result)
}

function buildInterestKeywords(profile: Profile, topCareers: string[]): string[] {
  const combined = [
    profile.fieldOfInterest || "",
    profile.careerGoals || "",
    profile.currentQualification || "",
    ...(topCareers || []),
  ].join(" ")
  return expandKeywords(combined)
}

// ----------------------------- Scoring factors -----------------------------

function scoreCareerAlignment(
  studentKeywords: string[],
  uniPopularCourses: string[],
  countryCareerProspects: string[]
): { score: number; matchedCourses: string[] } {
  if (studentKeywords.length === 0) return { score: 50, matchedCourses: [] }
  const coursesLower = uniPopularCourses.map((c) => c.toLowerCase())
  const prospectsLower = countryCareerProspects.map((c) => c.toLowerCase())
  const allText = [...coursesLower, ...prospectsLower].join(" ")

  let matchCount = 0
  const matchedCourses: string[] = []
  for (const kw of studentKeywords) {
    if (allText.includes(kw)) matchCount++
    // Track which popular courses directly match
    for (let i = 0; i < coursesLower.length; i++) {
      if (coursesLower[i].includes(kw) && !matchedCourses.includes(uniPopularCourses[i])) {
        matchedCourses.push(uniPopularCourses[i])
      }
    }
  }
  const ratio = matchCount / studentKeywords.length
  // Base from match ratio; small boost for directly matching popular courses
  const boost = Math.min(20, matchedCourses.length * 8)
  const score = Math.min(100, Math.round(ratio * 80 + boost))
  return { score: Math.max(25, score), matchedCourses }
}

function scoreReputation(qsRanking: number | null, establishedYear: number | null): number {
  let score: number
  if (qsRanking && qsRanking > 0) {
    score = Math.max(0, 100 - qsRanking * 0.5)
  } else {
    score = 40 // unranked baseline
  }
  // Slight boost for older, established institutions
  if (establishedYear) {
    const age = new Date().getFullYear() - establishedYear
    if (age >= 500) score += 5
    else if (age >= 200) score += 3
    else if (age >= 100) score += 1.5
  }
  return Math.min(100, Math.round(score))
}

function inferAcademicStrength(profile: Profile): "weak" | "mid" | "strong" {
  const level = (profile.educationLevel || "").toLowerCase()
  const qual = (profile.currentQualification || "").toLowerCase()
  const goals = (profile.careerGoals || "").toLowerCase()
  const testScoresRaw = profile.testScores || ""

  let strength: "weak" | "mid" | "strong" = "mid"
  if (level === "10th" || level === "12th") strength = "weak"
  else if (level === "ug") strength = "mid"
  else if (level === "pg") strength = "strong"

  // Bump up if qualifications look strong
  if (/first class|distinction|9\.\d|9\d%|top|a\+|honou?rs|magna|summa/.test(qual)) {
    strength = strength === "weak" ? "mid" : "strong"
  }
  // Test scores: GRE 320+, GMAT 700+, IELTS 7.5+, TOEFL 100+
  if (testScoresRaw) {
    try {
      const ts = JSON.parse(testScoresRaw)
      const gre = Number(ts.gre) || 0
      const gmat = Number(ts.gmat) || 0
      const ielts = Number(ts.ielts) || 0
      const toefl = Number(ts.toefl) || 0
      if (gre >= 320 || gmat >= 700 || ielts >= 7.5 || toefl >= 100) {
        strength = "strong"
      } else if (gre >= 300 || gmat >= 650 || ielts >= 7 || toefl >= 90) {
        if (strength === "weak") strength = "mid"
      }
    } catch {
      // ignore
    }
  }
  // If career goals mention highly selective fields (medicine/mba at top school)
  if (/doctor|medicine|surgeon|mba|law/i.test(goals) && strength === "weak") strength = "mid"
  return strength
}

function scoreAdmission(acceptanceRateText: string | null | undefined, profile: Profile): number {
  const rate = parseAcceptanceRate(acceptanceRateText)
  if (rate === null) return 60 // neutral if unparseable
  const strength = inferAcademicStrength(profile)
  // Score how well the selectivity fits the student's strength bucket
  if (strength === "weak") {
    // Prefer accessible programs; selective ones are risky
    if (rate < 5) return 30
    if (rate < 15) return 55
    if (rate < 30) return 80
    if (rate < 60) return 95
    return 90
  }
  if (strength === "strong") {
    // Strong students can target selective programs; too-easy ones under-engage
    if (rate < 5) return 65
    if (rate < 15) return 88
    if (rate < 30) return 92
    if (rate < 60) return 75
    return 55
  }
  // mid
  if (rate < 5) return 50
  if (rate < 15) return 75
  if (rate < 30) return 90
  if (rate < 60) return 85
  return 70
}

function scoreAffordability(
  tuitionText: string | null | undefined,
  budgetText: string | null | undefined
): { score: number; tuitionInr: number | null } {
  const budgetInr = parseBudgetToInr(budgetText)
  const tuition = parseMoney(tuitionText)
  if (!budgetInr) return { score: 60, tuitionInr: tuition?.amountInr ?? null } // no budget = neutral
  if (!tuition) return { score: 60, tuitionInr: null } // no tuition info = neutral

  const tuitionInr = tuition.amountInr

  // Free / fully-funded
  if (tuitionInr < 50000) return { score: 100, tuitionInr }

  if (tuitionInr <= budgetInr) return { score: 100, tuitionInr }
  if (tuitionInr <= budgetInr * 1.2) return { score: 80, tuitionInr }
  if (tuitionInr <= budgetInr * 1.5) return { score: 60, tuitionInr }
  if (tuitionInr <= budgetInr * 2) return { score: 40, tuitionInr }
  return { score: 25, tuitionInr }
}

function scoreSafety(countryCode: string | null, postStudyWorkText: string | null): number {
  const idx = countryCode ? COUNTRY_SAFETY_INDEX[countryCode] ?? 80 : 80
  // Small bonus for generous work rights as a welfare proxy
  const workMonths = parseWorkMonths(postStudyWorkText)
  const bonus = workMonths >= 36 ? 5 : workMonths >= 24 ? 3 : workMonths >= 12 ? 1 : 0
  return Math.min(100, idx + bonus)
}

function scoreProspects(
  postStudyWorkText: string | null,
  countryPopularCourses: string[],
  studentKeywords: string[]
): number {
  const months = parseWorkMonths(postStudyWorkText)
  // Work-rights score: 0 months=40, 12=70, 24=85, 36=95, 48+=100
  let workScore: number
  if (months >= 48) workScore = 100
  else if (months >= 36) workScore = 95
  else if (months >= 24) workScore = 85
  else if (months >= 12) workScore = 70
  else if (months > 0) workScore = 55
  else workScore = 40

  // Country popular-courses alignment with student interests
  let alignBoost = 0
  if (studentKeywords.length > 0) {
    const popLower = countryPopularCourses.map((c) => c.toLowerCase()).join(" ")
    let matched = 0
    for (const kw of studentKeywords) {
      if (popLower.includes(kw)) matched++
    }
    alignBoost = Math.min(15, Math.round((matched / studentKeywords.length) * 15))
  }
  return Math.min(100, workScore + alignBoost)
}

// ----------------------------- Weighting -----------------------------------

const DEFAULT_WEIGHTS: Record<FactorKeys, number> = {
  career: 0.3,
  reputation: 0.2,
  admission: 0.15,
  affordability: 0.2,
  safety: 0.05,
  prospects: 0.1,
}

const PRIORITY_TO_FACTOR: Record<string, FactorKeys> = {
  Affordability: "affordability",
  Reputation: "reputation",
  "Post-study work": "prospects",
  "Career alignment": "career",
  Safety: "safety",
}

function computeWeights(priorities?: string[] | null): Record<FactorKeys, number> {
  if (!priorities || priorities.length === 0) return { ...DEFAULT_WEIGHTS }
  const weights = { ...DEFAULT_WEIGHTS }
  for (const p of priorities) {
    const f = PRIORITY_TO_FACTOR[p]
    if (f) weights[f] *= 1.5
  }
  // Renormalize
  const total = Object.values(weights).reduce((a, b) => a + b, 0)
  for (const k of Object.keys(weights) as FactorKeys[]) {
    weights[k] = weights[k] / total
  }
  return weights
}

// ----------------------------- Reason builder ------------------------------

function buildReasons(
  uni: UniRow,
  breakdown: Breakdown,
  careerMatchedCourses: string[],
  tuitionInr: number | null,
  preferredCountry: boolean
): string[] {
  const reasons: string[] = []
  // Career alignment
  if (breakdown.career >= 70 && careerMatchedCourses.length > 0) {
    reasons.push(`Strong in ${careerMatchedCourses.slice(0, 2).join(" & ")}`)
  } else if (breakdown.career >= 60) {
    reasons.push("Good career & course alignment")
  }
  // Reputation
  if (uni.qsRanking && uni.qsRanking <= 50) {
    reasons.push(`Top QS ranking (#${uni.qsRanking})`)
  } else if (breakdown.reputation >= 70) {
    reasons.push("Highly reputed institution")
  }
  if (uni.establishedYear && uni.establishedYear < 1900) {
    reasons.push(`Historic institution (est. ${uni.establishedYear})`)
  }
  // Affordability
  if (tuitionInr !== null && tuitionInr < 100000) {
    reasons.push("Very low / near-free tuition")
  } else if (breakdown.affordability >= 80 && uni.tuitionFeeRange) {
    reasons.push(`Affordable tuition (${uni.tuitionFeeRange})`)
  } else if (breakdown.affordability >= 70) {
    reasons.push("Within typical student budget")
  }
  // Safety
  if (breakdown.safety >= 92) {
    reasons.push("Safe, student-friendly destination")
  }
  // Prospects / post-study work
  const workMonths = parseWorkMonths(uni.country?.postStudyWork ?? null)
  if (workMonths >= 24) {
    reasons.push(`${Math.round(workMonths / 12)}-year post-study work permit`)
  } else if (workMonths >= 12) {
    reasons.push("1-year post-study work rights")
  }
  // Preferred country
  if (preferredCountry) {
    reasons.push("Matches your preferred destination")
  }
  // Admission fit
  const rate = parseAcceptanceRate(uni.acceptanceRate)
  if (rate !== null && rate >= 30 && rate <= 70) {
    reasons.push("Realistic admission odds")
  }
  return reasons.slice(0, 3)
}

// ----------------------------- Main scorer ---------------------------------

function scoreUniversities(
  unis: UniRow[],
  opts: {
    profile: Profile
    topCareers: string[]
    countryCareerProspectsByCountryId: Record<string, string[]>
    weights: Record<FactorKeys, number>
    preferredCountryIds: string[]
  }
): ScoredUni[] {
  const studentKeywords = buildInterestKeywords(opts.profile, opts.topCareers)

  const scored = unis.map((u): ScoredUni => {
    const popularCourses = safeParseArray(u.popularCourses)
    const countryCareerProspects =
      (u.countryId && opts.countryCareerProspectsByCountryId[u.countryId]) || []
    const countryPopularCourses = safeParseArray(u.country?.popularCourses)

    const career = scoreCareerAlignment(studentKeywords, popularCourses, countryCareerProspects)
    const reputation = scoreReputation(u.qsRanking, u.establishedYear)
    const admission = scoreAdmission(u.acceptanceRate, opts.profile)
    const afford = scoreAffordability(u.tuitionFeeRange, opts.profile.budgetRange)
    const safety = scoreSafety(u.country?.code ?? null, u.country?.postStudyWork ?? null)
    const prospects = scoreProspects(
      u.country?.postStudyWork ?? null,
      countryPopularCourses,
      studentKeywords
    )

    const breakdown: Breakdown = {
      career: career.score,
      reputation,
      admission,
      affordability: afford.score,
      safety,
      prospects,
    }

    const fitScore = Math.round(
      breakdown.career * opts.weights.career +
        breakdown.reputation * opts.weights.reputation +
        breakdown.admission * opts.weights.admission +
        breakdown.affordability * opts.weights.affordability +
        breakdown.safety * opts.weights.safety +
        breakdown.prospects * opts.weights.prospects
    )

    const isPreferred = u.countryId
      ? opts.preferredCountryIds.includes(u.countryId)
      : false

    const reasons = buildReasons(
      u,
      breakdown,
      career.matchedCourses,
      afford.tuitionInr,
      isPreferred
    )

    return {
      id: u.id,
      name: u.name,
      city: u.city,
      qsRanking: u.qsRanking,
      ranking: u.ranking,
      type: u.type,
      tuitionFeeRange: u.tuitionFeeRange,
      popularCourses,
      acceptanceRate: u.acceptanceRate,
      establishedYear: u.establishedYear,
      country: u.country
        ? {
            id: u.country.id,
            name: u.country.name,
            code: u.country.code,
            flagEmoji: u.country.flagEmoji,
          }
        : null,
      fitScore: Math.min(100, Math.max(0, fitScore)),
      breakdown,
      reasons,
    }
  })

  scored.sort((a, b) => b.fitScore - a.fitScore)
  return scored
}

// ----------------------------- Course ranking ------------------------------

function rankCourses(
  courses: CourseRow[],
  opts: {
    field?: string | null
    level?: string | null
    countryId?: string | null
    interests: string[]
    profileField?: string | null
    preferredCountryIds?: string[]
  }
) {
  const fieldLower = (opts.field || opts.profileField || "").toLowerCase().trim()
  const interestSet = new Set((opts.interests || []).map((i) => i.toUpperCase()))
  const preferredSet = new Set(opts.preferredCountryIds || [])

  const scored = courses.map((c) => {
    let score = 0
    const careerProspects = safeParseArray(c.careerProspects)
    const cField = (c.field || "").toLowerCase()

    if (fieldLower && cField && (cField.includes(fieldLower) || fieldLower.includes(cField))) {
      score += 30
    }
    if (opts.level && c.level === opts.level) {
      score += 20
    }
    if (opts.countryId && c.countryId === opts.countryId) {
      score += 25
    }
    if (preferredSet.size > 0 && c.countryId && preferredSet.has(c.countryId)) {
      score += 10
    }
    if (interestSet.size > 0) {
      const prospectsStr = careerProspects.join(" ").toLowerCase()
      for (const i of interestSet) {
        const hintMap: Record<string, string[]> = {
          R: ["engineer", "mechanic", "pilot", "architect"],
          I: ["scientist", "research", "data", "doctor", "biotech"],
          A: ["designer", "writer", "artist", "film", "music"],
          S: ["teacher", "counselor", "nurse", "social", "hr"],
          E: ["manager", "marketing", "lawyer", "entrepreneur", "sales"],
          C: ["accountant", "analyst", "auditor", "operations", "logistics"],
          O: ["researcher", "designer", "entrepreneur", "writer"],
          N: ["analyst", "accountant", "financial", "statistician"],
          L: ["software", "systems", "logistics", "analyst"],
          V: ["lawyer", "journalist", "content", "pr", "editor"],
          TECH: ["software", "engineer", "data", "architect", "electronics"],
          BIZ: ["business", "manager", "marketing", "entrepreneur", "finance"],
          CARE: ["doctor", "nurse", "teacher", "counselor", "health"],
          CREATE: ["designer", "film", "content", "media", "art"],
          STUDY: ["research", "professor", "science", "lab", "academic"],
        }
        const hints = hintMap[i] || []
        for (const h of hints) {
          if (prospectsStr.includes(h)) {
            score += 8
            break
          }
        }
      }
    }
    return { course: c, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored
}

function courseToApi(c: CourseRow) {
  return {
    id: c.id,
    title: c.title,
    level: c.level,
    field: c.field,
    description: c.description,
    duration: c.duration,
    mode: c.mode,
    avgFees: c.avgFees,
    country: c.country
      ? {
          id: c.country.id,
          name: c.country.name,
          code: c.country.code,
          flagEmoji: c.country.flagEmoji,
        }
      : null,
    careerProspects: safeParseArray(c.careerProspects),
  }
}

// ----------------------------- Rationale builder ---------------------------

function buildRationale(opts: {
  profile: Profile
  topCareers: string[]
  topDimensions: string[]
  priorities: string[]
  courseCount: number
  uniCount: number
  topUniNames: string[]
  hasBudget: boolean
}): string {
  const parts: string[] = []
  parts.push(
    `We analyzed ${opts.courseCount} courses and ${opts.uniCount} universities against a six-factor model: career & course alignment (30%), academic reputation (20%), admission fit (15%), affordability (20%), safety & welfare (5%), and career prospects & post-study work (10%).`
  )

  const inputs: string[] = []
  if (opts.profile.fieldOfInterest) inputs.push(`your interest in ${opts.profile.fieldOfInterest}`)
  if (opts.profile.careerGoals) inputs.push(`your career goals (“${opts.profile.careerGoals}”)`)
  if (opts.profile.preferredCountries)
    inputs.push(`preferred destinations (${opts.profile.preferredCountries})`)
  if (opts.hasBudget && opts.profile.budgetRange)
    inputs.push(`your ${opts.profile.budgetRange} budget`)
  if (opts.topDimensions.length > 0)
    inputs.push(`your top aptitude dimensions (${opts.topDimensions.join(", ")})`)
  if (opts.topCareers.length > 0)
    inputs.push(`your psychometric-recommended careers (${opts.topCareers.slice(0, 3).join(", ")})`)

  if (inputs.length > 0) {
    parts.push(`We weighted each university by how well it matches ${inputs.join(", ")}.`)
  }
  if (opts.priorities.length > 0) {
    parts.push(
      `You asked us to prioritize ${opts.priorities.join(", ")} — those factors received a 1.5× boost before re-normalization.`
    )
  }
  if (opts.topUniNames.length > 0) {
    parts.push(
      `Top matches: ${opts.topUniNames.slice(0, 3).join(", ")}${opts.topUniNames.length > 3 ? ", and more" : ""}.`
    )
  }
  return parts.join(" ")
}

// ----------------------------- GET handler ---------------------------------

// GET /api/recommendations?field=&level=&countryId=&interests=I,E
// Public. Uses a default neutral profile + the query filters. If the caller is
// logged in we additionally fold in their saved profile for personalization.
export async function GET(req: Request) {
  const denied = await guardModuleApi("career_match")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const field = searchParams.get("field") || null
    const level = searchParams.get("level") || null
    const countryId = searchParams.get("countryId") || null
    const interestsRaw = searchParams.get("interests") || ""
    const interests = interestsRaw
      ? interestsRaw.split(",").map((s) => s.trim()).filter(Boolean)
      : []

    // Optional auth — fold in saved profile if present, but keep GET neutral
    const user = await getSessionUser()
    let profile: Profile = {}
    let topCareers: string[] = []
    let topDimensions: string[] = interests
    if (user) {
      const p = await db.studentProfile.findUnique({ where: { userId: user.id } })
      if (p) {
        profile = {
          educationLevel: p.educationLevel,
          currentQualification: p.currentQualification,
          fieldOfInterest: p.fieldOfInterest,
          preferredCountries: p.preferredCountries,
          budgetRange: p.budgetRange,
          careerGoals: p.careerGoals,
          testScores: p.testScores,
        }
      }
      const latestAttempt = await db.testAttempt.findFirst({
        where: { userId: user.id, status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
      })
      if (latestAttempt?.results) {
        try {
          const r = JSON.parse(latestAttempt.results)
          if (Array.isArray(r.topCareers) && r.topCareers.length > 0)
            topCareers = r.topCareers
          if (Array.isArray(r.topDimensions) && r.topDimensions.length > 0 && interests.length === 0)
            topDimensions = r.topDimensions
        } catch {
          // ignore
        }
      }
    }

    // Fold the GET query `field` into the scoring profile so guest browsing
    // still responds to the chosen field (acts as a neutral default otherwise).
    if (field && !profile.fieldOfInterest) {
      profile = { ...profile, fieldOfInterest: field }
    }

    const [courses, unis, countries] = (await Promise.all([
      db.course.findMany({
        include: {
          country: { select: { id: true, name: true, code: true, flagEmoji: true } },
        },
      }),
      db.university.findMany({
        include: {
          country: {
            select: {
              id: true,
              name: true,
              code: true,
              flagEmoji: true,
              region: true,
              postStudyWork: true,
              costOfLiving: true,
              tuitionRange: true,
              popularCourses: true,
            },
          },
        },
      }),
      db.country.findMany(),
    ])) as [CourseRow[], UniRow[], CountryRow[]]

    // Build per-country aggregated career prospects (used for career alignment)
    const countryCareerProspectsByCountryId: Record<string, string[]> = {}
    for (const c of courses) {
      if (!c.countryId) continue
      if (!countryCareerProspectsByCountryId[c.countryId])
        countryCareerProspectsByCountryId[c.countryId] = []
      countryCareerProspectsByCountryId[c.countryId].push(...safeParseArray(c.careerProspects))
    }

    // Resolve preferred country IDs (from profile + query countryId)
    const preferredNames = (profile.preferredCountries || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    const preferredCountryIds = countries
      .filter((c) =>
        preferredNames.some(
          (n) =>
            c.name.toLowerCase().includes(n.toLowerCase()) ||
            n.toLowerCase().includes(c.name.toLowerCase()) ||
            c.code.toLowerCase() === n.toLowerCase()
        )
      )
      .map((c) => c.id)
    if (countryId && !preferredCountryIds.includes(countryId)) {
      preferredCountryIds.push(countryId)
    }

    const weights = computeWeights()
    const scoredUnis = scoreUniversities(unis, {
      profile,
      topCareers,
      countryCareerProspectsByCountryId,
      weights,
      preferredCountryIds,
    }).slice(0, 12)

    const courseScored = rankCourses(courses, {
      field,
      level,
      countryId,
      interests: topDimensions,
      profileField: profile.fieldOfInterest,
      preferredCountryIds,
    })
    const topCourses = courseScored
      .filter((s) => s.score > 0)
      .slice(0, 6)
      .map((s) => courseToApi(s.course))
    const fallbackCourses =
      topCourses.length === 0
        ? courseScored.slice(0, 6).map((s) => courseToApi(s.course))
        : topCourses

    const careerSet = new Set<string>()
    for (const s of courseScored.slice(0, 8)) {
      for (const cp of safeParseArray(s.course.careerProspects)) {
        careerSet.add(cp)
      }
    }
    const careers = Array.from(careerSet).slice(0, 8)

    const rationale = buildRationale({
      profile,
      topCareers,
      topDimensions,
      priorities: [],
      courseCount: courses.length,
      uniCount: unis.length,
      topUniNames: scoredUnis.slice(0, 4).map((u) => u.name),
      hasBudget: !!profile.budgetRange,
    })

    return NextResponse.json({
      courses: fallbackCourses,
      universities: scoredUnis,
      careers,
      rationale,
      sources:
        "Recommendations are heuristic estimates based on platform data (QS rankings, parsed tuition text, acceptance rates, a curated safety index, and country post-study-work rules). Always verify eligibility, costs, and visa rules with official university and immigration sources.",
      personalized: !!user,
      weights,
    })
  } catch (e) {
    console.error("Recommendations GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// ----------------------------- POST handler --------------------------------

// POST /api/recommendations — auth required.
// Body: { profile, topDimensions?, topCareers?, priorities? }
export async function POST(req: Request) {
  const denied = await guardModuleApi("career_match")
  if (denied) return denied
  try {
    const user = await getSessionUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const profile: Profile = body?.profile || {}
    const topDimensions: string[] = Array.isArray(body?.topDimensions) ? body.topDimensions : []
    const topCareers: string[] = Array.isArray(body?.topCareers) ? body.topCareers : []
    const priorities: string[] = Array.isArray(body?.priorities) ? body.priorities : []

    const field = profile.fieldOfInterest || null
    const level =
      profile.educationLevel === "10th" || profile.educationLevel === "12th"
        ? "UG"
        : profile.educationLevel === "UG"
          ? "PG"
          : profile.educationLevel === "PG"
            ? "DOCTORAL"
            : null

    // Resolve preferred countries
    const preferredCountryNames: string[] = (profile.preferredCountries || "")
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean)

    const [courses, unis, countries] = (await Promise.all([
      db.course.findMany({
        include: {
          country: { select: { id: true, name: true, code: true, flagEmoji: true } },
        },
      }),
      db.university.findMany({
        include: {
          country: {
            select: {
              id: true,
              name: true,
              code: true,
              flagEmoji: true,
              region: true,
              postStudyWork: true,
              costOfLiving: true,
              tuitionRange: true,
              popularCourses: true,
            },
          },
        },
      }),
      db.country.findMany(),
    ])) as [CourseRow[], UniRow[], CountryRow[]]

    const preferredCountryIds = countries
      .filter((c) =>
        preferredCountryNames.some(
          (n) =>
            c.name.toLowerCase().includes(n.toLowerCase()) ||
            n.toLowerCase().includes(c.name.toLowerCase()) ||
            c.code.toLowerCase() === n.toLowerCase()
        )
      )
      .map((c) => c.id)

    const countryCareerProspectsByCountryId: Record<string, string[]> = {}
    for (const c of courses) {
      if (!c.countryId) continue
      if (!countryCareerProspectsByCountryId[c.countryId])
        countryCareerProspectsByCountryId[c.countryId] = []
      countryCareerProspectsByCountryId[c.countryId].push(...safeParseArray(c.careerProspects))
    }

    const weights = computeWeights(priorities)
    const scoredUnis = scoreUniversities(unis, {
      profile,
      topCareers,
      countryCareerProspectsByCountryId,
      weights,
      preferredCountryIds,
    }).slice(0, 12)

    const courseScored = rankCourses(courses, {
      field,
      level,
      countryId: preferredCountryIds[0] || null,
      interests: topDimensions,
      profileField: field,
      preferredCountryIds,
    })
    const topCourses = courseScored
      .filter((s) => s.score > 0)
      .slice(0, 6)
      .map((s) => courseToApi(s.course))
    const fallbackCourses =
      topCourses.length === 0
        ? courseScored.slice(0, 6).map((s) => courseToApi(s.course))
        : topCourses

    const careerSet = new Set<string>()
    // Pull from top courses + psychometric-recommended careers
    for (const s of courseScored.slice(0, 10)) {
      for (const cp of safeParseArray(s.course.careerProspects)) {
        careerSet.add(cp)
      }
    }
    for (const c of topCareers) careerSet.add(c)
    const careers = Array.from(careerSet).slice(0, 12)

    const rationale = buildRationale({
      profile,
      topCareers,
      topDimensions,
      priorities,
      courseCount: courses.length,
      uniCount: unis.length,
      topUniNames: scoredUnis.slice(0, 4).map((u) => u.name),
      hasBudget: !!profile.budgetRange,
    })

    return NextResponse.json({
      courses: fallbackCourses,
      universities: scoredUnis,
      careers,
      rationale,
      sources:
        "Recommendations are heuristic estimates based on platform data (QS rankings, parsed tuition text, acceptance rates, a curated safety index, and country post-study-work rules). Always verify eligibility, costs, and visa rules with official university and immigration sources.",
      personalized: true,
      weights,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Recommendations POST error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
