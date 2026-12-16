/**
 * Conversational Course Search Engine.
 * ============================================================
 * A fully internal, rule-based natural-language search engine — NO external
 * AI APIs. Students describe what they want in ordinary English ("I completed
 * 12th commerce, like computers and want an affordable career in
 * technology") and the engine:
 *
 *   1. Parses student INTENT (qualification, stream, interests, career
 *      goals, constraints, exclusions — all can appear in one query).
 *   2. Extracts and expands topic KEYWORDS through a configurable synonym
 *      dictionary (AI = Artificial Intelligence, ML = Machine Learning,
 *      CS = Computer Science, EV = Electric Vehicle, …), singular/plural
 *      forms and a misspelling tolerance layer.
 *   3. Scores every course in the database with a weighted relevance model
 *      (name / subject / interest / career goal / skills / category +
 *      qualification), with configurable weights.
 *   4. Applies eligibility, exclusions and constraints SEPARATELY from
 *      relevance scoring, marking courses that require additional
 *      qualifications instead of hiding information.
 *   5. Falls back gracefully — synonyms, related categories, alternative
 *      suggestions — and never fabricates courses.
 *
 * The engine is a PURE function library: it receives course and career
 * records and returns ranked results. Every new course/career an admin adds
 * participates automatically — no code changes, no manual course lists.
 *
 * Synonyms and weights are administrator-configurable via the SystemConfig
 * table (keys "search_synonyms" and "search_weights") — see
 * src/lib/recommendation-config.ts.
 */

import type { DbCareer } from "./career-types"
import { isEmergingCareer } from "./career-matcher"
import {
  normalize,
  fuzzyMatch,
  distinctiveMatch,
  distinctiveTokens,
  wordBoundaryIncludes,
} from "./match-utils"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SearchCourse = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  eligibility: string | null
  avgFees: string | null
  skills: string[]
  syllabus: string[]
  certifications: string[]
  careerProspects: string[]
  country?: { name: string; code: string } | null
}

export type SearchWeights = {
  courseName: number
  subject: number
  interest: number
  careerGoal: number
  skills: number
  categoryQualification: number
}

export const DEFAULT_SEARCH_WEIGHTS: SearchWeights = {
  courseName: 30,
  subject: 20,
  interest: 15,
  careerGoal: 15,
  skills: 10,
  categoryQualification: 10,
}

export type AssessmentContext = {
  currentEducation?: string // "10th" | "12th" | "UG" | "PG" | "Working"
  stream?: string
  favoriteSubjects?: string[]
  skills?: string[]
  interests?: string[]
  budget?: string
  careerGoals?: string[]
}

export type DetectedConstraints = {
  affordable?: boolean
  budgetCapLakhs?: number
  online?: boolean
  shortDuration?: boolean
  diploma?: boolean
  abroad?: boolean
}

export type DetectedCareer = {
  id: string
  name: string
  slug: string
  category: string
  avgSalary: string | null
  outlook: string | null
  isEmerging: boolean
}

export type ParsedQuery = {
  raw: string
  primaryIntent:
    | "qualification"
    | "interest"
    | "career"
    | "constraint"
    | "combined"
    | "search"
  intents: string[]
  qualification: "10th" | "12th" | "UG" | "PG" | null
  stream: string | null
  topics: string[] // canonical topic terms (synonym-expanded)
  topicGroups: string[][] // matched synonym groups (for explanations)
  careers: DetectedCareer[]
  exclusions: string[] // expanded exclusion terms
  constraints: DetectedConstraints
}

export type SearchLinkedCareer = {
  career: {
    id: string
    name: string
    slug: string
    category: string
    avgSalary: string | null
    outlook: string | null
    keySkills: string[]
    isEmerging: boolean
  }
  relevance: number
  reason: string
  pathwayNote?: string
}

export type SearchResultCourse = SearchCourse & {
  score: number // 0-100 relevance
  reasons: string[] // why this course matches the query
  scoreBreakdown: { dimension: string; score: number; max: number }[]
  eligibilityStatus: "eligible" | "needs-qualification"
  eligibilityNote: string | null
  linkedCareers: SearchLinkedCareer[]
}

export type SearchOutcome = {
  results: SearchResultCourse[]
  parsed: ParsedQuery
  totalScanned: number
  totalResults: number
  fallbackUsed: boolean
  fallbackNote: string | null
  suggestions: string[]
  excludedCount: number
}

// ---------------------------------------------------------------------------
// Stopwords / filler — removed before keyword extraction
// ---------------------------------------------------------------------------

const SEARCH_STOPWORDS = new Set([
  "i", "am", "my", "me", "we", "you", "he", "she", "they", "it",
  "a", "an", "the", "and", "or", "but", "if", "then", "so", "as",
  "to", "for", "with", "without", "in", "on", "of", "at", "by",
  "is", "are", "was", "were", "be", "been", "being", "do", "does",
  "did", "have", "has", "had", "will", "would", "can", "could",
  "should", "shall", "may", "might", "must", "not", "no", "yes",
  "what", "which", "who", "whom", "how", "why", "when", "where",
  "want", "wants", "wanted", "like", "likes", "liked", "love", "loves",
  "enjoy", "enjoys", "interested", "interest", "passionate",
  "study", "studies", "studying", "pursue", "pursuing", "take", "taking",
  "course", "courses", "program", "programs", "programme", "programmes",
  "degree", "degrees", "career", "careers", "job", "jobs", "work",
  "working", "field", "fields", "enter", "entering", "get", "getting",
  "become", "becoming", "becomes", "make", "making", "help", "helps",
  "suggest", "suggests", "recommend", "recommendation", "recommendations",
  "best", "good", "great", "top", "any", "some", "there", "here",
  "please", "kindly", "need", "needs", "give", "show", "list",
  "options", "option", "choice", "choices", "available", "about",
  "into", "from", "up", "out", "over", "more", "most", "much",
  "after", "before", "during", "while", "also", "very", "really",
  "looking", "look", "searching", "search", "find", "finding",
  "completed", "complete", "finished", "finish", "passed", "pass",
  "did", "doing", "currently", "now", "know", "knows",
  // constraint words — consumed by the intent parser, never topic terms
  "short", "quick", "fast", "brief", "online", "offline", "distance",
  "remote", "virtual", "affordable", "cheap", "cheaper", "budget",
  "inexpensive", "cost", "costs", "diploma", "polytechnic", "abroad",
  "overseas", "lakh", "lakhs", "under", "below", "within", "fee", "fees",
  "duration", "duration", "year", "years", "month", "months",
])

// ---------------------------------------------------------------------------
// Synonym dictionary — abbreviations, spelling variants, related terms.
// Admins can extend this at runtime via SystemConfig key "search_synonyms"
// (an array of string groups, same shape as below).
// ---------------------------------------------------------------------------

const BUILTIN_SYNONYM_GROUPS: string[][] = [
  ["ai", "artificial intelligence"],
  ["ml", "machine learning", "deep learning", "neural networks"],
  ["data science", "data analytics", "data scientist", "analytics", "big data"],
  ["data engineering", "database administration", "database"],
  ["cs", "computer science", "computing", "computers", "computer"],
  ["it", "information technology"],
  ["software engineering", "software development", "programming", "coding", "software", "developer"],
  ["cybersecurity", "cyber security", "cyber", "information security", "ethical hacking", "hacking", "penetration testing"],
  ["cloud computing", "cloud", "cloud architecture", "aws", "azure", "devops"],
  ["networking", "network engineering", "computer networks"],
  ["blockchain", "cryptocurrency", "crypto", "web3"],
  ["robotics", "robot", "robots", "automation", "mechatronics"],
  ["iot", "internet of things"],
  ["ev", "electric vehicle", "electric vehicles", "electric mobility"],
  ["renewable energy", "green energy", "clean energy", "solar energy", "wind energy", "sustainability", "sustainable energy", "solar", "renewable"],
  ["tech", "technology", "technologies"],
  ["quantum computing", "quantum", "quantum technology"],
  ["semiconductor", "vlsi", "chip design", "microelectronics", "chips", "semiconductors"],
  ["biotechnology", "biotech", "bio technology", "genetic engineering"],
  ["bioinformatics", "computational biology"],
  ["healthcare", "health care", "health", "medical", "medicine", "healthcare management"],
  ["nursing", "nurse"],
  ["pharmacy", "pharmaceutical", "pharmacology"],
  ["physiotherapy", "physiotherapist", "physical therapy"],
  ["public health", "epidemiology"],
  ["dentistry", "dental"],
  ["psychology", "psychologist", "counselling"],
  ["fintech", "financial technology"],
  ["finance", "financial", "accounting", "accountancy", "banking", "investment"],
  ["business management", "management", "business administration", "mba", "bba", "business"],
  ["entrepreneurship", "startup", "startups", "entrepreneur"],
  ["marketing", "digital marketing", "branding", "advertising", "seo"],
  ["hr", "human resources", "people management"],
  ["supply chain", "logistics", "operations management"],
  ["economics", "economy", "economic analysis"],
  ["commerce", "accounting and finance"],
  ["graphic design", "visual design", "graphics", "graphic designer"],
  ["ui", "ux", "ui ux", "user experience", "user interface", "product design"],
  ["animation", "vfx", "visual effects", "motion graphics", "3d animation"],
  ["game development", "game design", "gaming", "game development"],
  ["film", "filmmaking", "cinema", "film production"],
  ["media", "journalism", "mass communication", "mass media"],
  ["creative", "creativity", "design", "designing", "designs", "applied arts"],
  ["music", "performing arts", "singing"],
  ["dance", "choreography"],
  ["theatre", "drama", "acting"],
  ["fine arts", "painting", "sculpture", "drawing"],
  ["photography", "photo editing"],
  ["fashion", "fashion design", "fashion technology"],
  ["interior design", "interior designing"],
  ["product design", "industrial design"],
  ["architecture", "architect", "b arch"],
  ["law", "legal", "llb", "llm law", "judiciary"],
  ["teaching", "education", "teacher", "b ed", "bed", "d el ed"],
  ["mathematics", "maths", "math"],
  ["statistics", "stats", "statistical analysis"],
  ["physics", "applied physics"],
  ["chemistry", "applied chemistry", "chemical sciences"],
  ["biology", "biological sciences", "life sciences"],
  ["environmental science", "environment", "ecology", "environmental studies"],
  ["agriculture", "farming", "agri", "agricultural science", "horticulture"],
  ["food technology", "food science", "food processing", "nutrition", "dietetics"],
  ["aviation", "pilot", "flying", "airline", "aeronautical science", "cabin crew"],
  ["aerospace engineering", "aeronautical engineering", "aerospace", "aircraft maintenance"],
  ["mechanical engineering", "mechanical"],
  ["civil engineering", "civil", "construction"],
  ["electrical engineering", "electrical", "electronics engineering", "electronics", "ece", "electronic engineering"],
  ["automobile engineering", "automotive", "automobile"],
  ["marine engineering", "marine", "naval architecture", "nautical science"],
  ["chemical engineering", "petroleum engineering", "petroleum"],
  ["mining engineering", "mining", "geology", "geological sciences"],
  ["textile engineering", "textile", "textile design", "apparel"],
  ["hotel management", "hospitality", "tourism", "hotel", "culinary arts", "chef", "cooking", "catering"],
  ["event management", "events"],
  ["sports", "physical education", "sports science", "athletics"],
  ["social work", "ngo", "community service", "development studies"],
  ["political science", "political", "international relations", "diplomacy"],
  ["sociology", "social sciences"],
  ["history", "archaeology"],
  ["geography", "geoinformatics", "gis"],
  ["english literature", "literature", "english"],
  ["linguistics", "languages", "foreign language"],
  ["translation", "interpretation"],
  ["library science", "library", "information science"],
  ["anthropology", "cultural studies"],
  ["philosophy", "ethics"],
  ["religious studies", "theology"],
  ["gemology", "gems", "jewellery design", "jewelry"],
  ["actuarial science", "actuary", "actuarial"],
  ["veterinary", "veterinary science", "animal husbandry"],
  ["forestry", "wildlife", "wildlife conservation"],
  ["nanotechnology", "nano technology", "nano science"],
  ["augmented reality", "virtual reality", "ar", "vr", "xr", "immersive technology"],
  ["cyber law", "technology law", "tech law"],
  ["real estate", "urban planning", "urban design", "city planning"],
  ["criminology", "forensic science", "forensics", "criminal justice"],
  ["aviation management", "airport management"],
  ["disaster management", "emergency management"],
  ["public administration", "governance", "public policy"],
  ["astronomy", "astrophysics", "space science", "space technology"],
  ["genetics", "genomics", "molecular biology"],
  ["microbiology", "microbiology and immunology"],
  ["biochemistry", "bio chemistry"],
  ["biomedical engineering", "biomedical", "medical technology"],
  ["instrumentation engineering", "instrumentation"],
]

/** Merged synonym groups, cached by the extras payload (admin changes
 *  invalidate the cache within TTL). */
const MERGED_GROUPS_CACHE = new Map<string, { at: number; groups: string[][] }>()
const MERGED_GROUPS_TTL_MS = 60_000

/** Merge admin-provided synonym groups (from SystemConfig) with built-ins. */
function buildSynonymGroups(extra: string[][]): string[][] {
  const extrasKey = JSON.stringify(extra)
  const hit = MERGED_GROUPS_CACHE.get(extrasKey)
  if (hit && Date.now() - hit.at < MERGED_GROUPS_TTL_MS) return hit.groups
  const groups = [...BUILTIN_SYNONYM_GROUPS]
  for (const g of extra) {
    if (Array.isArray(g) && g.length >= 2 && g.every((x) => typeof x === "string" && x.trim())) {
      groups.push(g.map((x) => normalize(x)))
    }
  }
  if (MERGED_GROUPS_CACHE.size > 8) MERGED_GROUPS_CACHE.clear()
  MERGED_GROUPS_CACHE.set(extrasKey, { at: Date.now(), groups })
  return groups
}

/** Term → synonym-group expansion, TTL-cached (groups are stable per extras). */
const EXPAND_CACHE = new Map<string, { at: number; terms: string[] }>()
const EXPAND_TTL_MS = 60_000

function expandTopicCached(term: string, groups: string[][]): string[] {
  const key = term
  const hit = EXPAND_CACHE.get(key)
  if (hit && Date.now() - hit.at < EXPAND_TTL_MS) return hit.terms
  const result = expandTopicUncached(term, groups)
  if (EXPAND_CACHE.size > 500) EXPAND_CACHE.clear()
  EXPAND_CACHE.set(key, { at: Date.now(), terms: result })
  return result
}

let EXPAND_GROUPS: string[][] | null = null

/** Expand a term into its full synonym group (if it belongs to one). */
function expandTopic(term: string, synonymGroups: string[][]): string[] {
  if (EXPAND_GROUPS !== synonymGroups) {
    // Different group set (new admin config) — expansion cache is per-set.
    EXPAND_CACHE.clear()
    EXPAND_GROUPS = synonymGroups
  }
  return expandTopicCached(term, synonymGroups)
}

function expandTopicUncached(term: string, synonymGroups: string[][]): string[] {
  const t = normalize(term)
  const result = new Set<string>([t])
  for (const group of synonymGroups) {
    const hit = group.some((g) => {
      if (g === t) return true
      if (g.length <= 3 || t.length <= 3) return wordBoundaryIncludes(t, g) || wordBoundaryIncludes(g, t)
      // Distinctive membership — generic bridge words ("science", "computing",
      // "engineering", …) must NOT merge two different concepts. Using
      // fuzzyMatch here caused synonym groups to cascade-merge and produced
      // false career detections (e.g. "computer" queries matching "Data
      // Science" via the shared word "science").
      return distinctiveMatch(g, t) || (g.length >= 5 && t.includes(g))
    })
    if (hit) {
      group.forEach((g) => result.add(g))
    }
  }
  return [...result]
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function singularize(word: string): string {
  if (word.length < 4) return word
  if (word.endsWith("ies")) return word.slice(0, -3) + "y"
  if (word.endsWith("ses")) return word.slice(0, -2)
  if (word.endsWith("es") && !word.endsWith("ees")) return word.slice(0, -2)
  if (word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us")) return word.slice(0, -1)
  return word
}

function tokenSet(s: string): Set<string> {
  const out = new Set<string>()
  for (const t of normalize(s).split(" ")) {
    if (!t) continue
    out.add(t)
    out.add(singularize(t))
  }
  return out
}

/** Levenshtein distance (small, capped) — used for typo tolerance. */
function levenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3
  const m = a.length
  const n = b.length
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    prev = cur
  }
  return prev[n]
}

// ---------------------------------------------------------------------------
// Fee / duration parsing (shared with course-finder semantics, hardened)
// ---------------------------------------------------------------------------

/** Parse a fee string into a lakhs-INR range. Returns null when unparseable. */
function parseFeeLakhs(fees: string | null): { min: number; max: number } | null {
  if (!fees) return null
  const lower = fees.toLowerCase()
  // Only trust INR / Lakh denominated strings — USD/GBP/EUR fees are not
  // comparable without fabricating exchange rates, so they return null.
  if (!/(inr|₹|rs\.?|lakh)/.test(lower)) return null
  const nums = lower.match(/(\d+(?:\.\d+)?)/g)
  if (!nums || nums.length === 0) return null
  const values = nums.map(Number)
  const max = Math.max(...values)
  // "per year" fees for multi-year courses compound — approximate max total.
  if (/year|annual|p\.?a\.?/.test(lower)) {
    return { min: Math.min(...values), max: max * 4 }
  }
  return { min: Math.min(...values), max }
}

/** Parse a duration string into (possibly fractional) years. */
function parseDurationYears(duration: string | null): number | null {
  if (!duration) return null
  const lower = duration.toLowerCase()
  const months = lower.match(/(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(month|months)/)
  if (months) return parseInt(months[1], 10) / 12
  const years = lower.match(/(\d+(?:\.\d+)?)/)
  if (!years) return null
  return parseFloat(years[1])
}

// ---------------------------------------------------------------------------
// Qualification / stream / career / constraint detection
// ---------------------------------------------------------------------------

const QUALIFICATION_LEVELS: Record<string, string[]> = {
  "10th": ["DIPLOMA"],
  "12th": ["UG", "DIPLOMA"],
  UG: ["PG", "DIPLOMA", "PROFESSIONAL"],
  PG: ["DOCTORAL", "PROFESSIONAL"],
}

const QUALIFICATION_PATTERNS: { re: RegExp; value: "10th" | "12th" | "UG" | "PG" }[] = [
  { re: /\b(after|post|following|complet(?:ed|ing)?|pass(?:ed)?|finish(?:ed)?|done|with|have|having)\s+(?:my\s+|the\s+)?(10th|tenth|class\s*10|matriculation|sslc)\b/, value: "10th" },
  { re: /\b(after|post|following|complet(?:ed|ing)?|pass(?:ed)?|finish(?:ed)?|done|with|have|having)\s+(?:my\s+|the\s+)?(12th|twelfth|class\s*12|intermediate|hsc|higher\s+secondary)\b/, value: "12th" },
  { re: /\b(after|post|following|complet(?:ed|ing)?|finish(?:ed)?|done|with|have|having)\s+(?:my\s+|the\s+|a\s+)?(graduation|bachelors?|bachelor'?s|degree|undergraduate|ug|b\.?\s?tech|b\.?\s?sc|b\.?\s?com|b\.?\s?a\b|engineering\s+degree)/, value: "UG" },
  { re: /\b(after|post|following|complet(?:ed|ing)?|finish(?:ed)?|done|with|have|having)\s+(?:my\s+|the\s+|a\s+)?(masters?|master'?s|postgraduate|pg|m\.?\s?tech|m\.?\s?sc|mba)/, value: "PG" },
  { re: /\b(after|post|following|complet(?:ed|ing)?|pass(?:ed)?|finish(?:ed)?|done|with|have|having)\s+(?:my\s+|the\s+|a\s+)?(diploma|polytechnic)\b/, value: "12th" },
  { re: /\b(10th|tenth|class\s*10|matriculation|sslc)\s+(graduate|pass(?:ed)?|complet(?:ed|ion)?|student)/, value: "10th" },
  { re: /\b(12th|twelfth|class\s*12|intermediate|hsc)\s+(graduate|pass(?:ed)?|complet(?:ed|ion)?|student)/, value: "12th" },
]

const STREAM_PATTERNS: { re: RegExp; stream: string }[] = [
  { re: /\b(commerce|commerce\s+background|commerce\s+student|commerce\s+stream)\b/, stream: "Commerce" },
  { re: /\b(science|science\s+stream|science\s+background|science\s+student|pcm|pcb)\b/, stream: "Science" },
  { re: /\b(arts|art\s+stream|humanities|humanity|arts\s+background|arts\s+student)\b/, stream: "Arts/Humanities" },
  { re: /\b(engineering\s+background|engineering\s+student|b\.?\s?tech\s+background)\b/, stream: "Engineering" },
]

/** Exclusion patterns — "without X", "not X", "except X". Captures up to 3
 *  words after the trigger (bounded — no unbounded backtracking). */
const EXCLUSION_PATTERNS: RegExp[] = [
  /\b(?:without|except|excluding|avoiding)\s+(?:an?\s+|the\s+|becoming\s+an?\s+|being\s+an?\s+)?([a-z]+(?:\s+[a-z]+){0,2})/g,
  /\b(?:not|no)\s+(?:an?\s+|the\s+|becoming\s+an?\s+|being\s+an?\s+)?([a-z]+(?:\s+[a-z]+){0,2})/g,
]

/** Special-case exclusions that need expansion (e.g. "not becoming a doctor"). */
const EXCLUSION_EXPANSIONS: Record<string, string[]> = {
  doctor: ["mbbs", "md", "medicine", "physician", "medical doctor", "surgeon"],
  doctors: ["mbbs", "md", "medicine", "physician", "surgeon"],
  medicine: ["mbbs", "md", "physician"],
  medical: ["mbbs", "md", "physician"],
  maths: ["mathematics", "math"],
  mathematics: ["maths", "math"],
  math: ["mathematics", "maths"],
  engineering: ["engineering", "b tech", "btech"],
  programming: ["programming", "coding"],
}

function detectExclusions(query: string, synonymGroups: string[][]): string[] {
  const exclusions = new Set<string>()
  for (const pattern of EXCLUSION_PATTERNS) {
    pattern.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = pattern.exec(query)) !== null) {
      if (m.index === pattern.lastIndex) pattern.lastIndex++ // safety
      const raw = m[1].trim()
      if (!raw) continue
      const cleaned = raw
        .replace(/\b(becoming|being|become|be|a|an|the|in|to|of)\b/g, " ")
        .replace(/\b(courses?|careers?|jobs?|programs?|programmes?|degrees?|studies?)\b\s*$/g, "")
        .replace(/\s+/g, " ")
        .trim()
      if (!cleaned || cleaned.length < 3) continue
      if (SEARCH_STOPWORDS.has(cleaned)) continue
      const expanded = expandTopic(cleaned, synonymGroups)
      expanded.forEach((e) => exclusions.add(e))
      EXCLUSION_EXPANSIONS[cleaned]?.forEach((e) => exclusions.add(e))
    }
  }
  return [...exclusions]
}

// ---------------------------------------------------------------------------
// Topic extraction with synonym expansion + typo tolerance
// ---------------------------------------------------------------------------

/**
 * Extract topic terms from the query: detect whole-phrase synonym groups
 * first, then match remaining words against the synonym vocabulary with
 * singular/plural + 1-edit typo tolerance.
 */
function extractTopics(
  query: string,
  synonymGroups: string[][],
): { topics: string[]; groups: string[][] } {
  const nq = normalize(query)
  const groups: string[][] = []
  let consumed = nq

  // Pass 1 — phrase-level detection (longest phrases first)
  const phraseMembers = synonymGroups
    .flat()
    .filter((p) => p.includes(" "))
    .sort((a, b) => b.length - a.length)
  for (const phrase of phraseMembers) {
    if (consumed.includes(phrase)) {
      const group = synonymGroups.find((g) => g.includes(phrase))
      if (group && !groups.includes(group)) {
        groups.push(group)
        consumed = consumed.replace(phrase, " ")
      }
    }
  }

  // Pass 2 — word-level detection over remaining tokens. Only SINGLE-WORD
  // synonym members enter the vocabulary (multi-word concepts are matched
  // as phrases in Pass 1), so a lone generic word like "machine" can never
  // pull in the "machine learning" group — "I like working with machines"
  // must not become an ML query.
  const wordVocab = new Map<string, string[][]>() // word → groups containing it as a single-word member
  for (const group of synonymGroups) {
    for (const member of group) {
      if (!member.includes(" ")) {
        const key = singularize(member)
        if (key.length < 2) continue
        if (!wordVocab.has(key)) wordVocab.set(key, [])
        wordVocab.get(key)!.push(group)
      }
    }
  }
  const remaining = consumed.split(" ").filter(Boolean)
  const matchedWordGroups = new Set<string[]>()
  // Broader vocabulary for TYPO CORRECTION ONLY — distinctive words taken
  // from every member (multi-word included) so "artifical" corrects to
  // "artificial". Direct matching stays restricted to single-word members.
  const typoVocab = new Map<string, string[][]>()
  for (const group of synonymGroups) {
    for (const member of group) {
      for (const w of member.split(" ")) {
        if (w.length >= 6) {
          if (!typoVocab.has(w)) typoVocab.set(w, [])
          typoVocab.get(w)!.push(group)
        }
      }
    }
  }
  for (const rawWord of remaining) {
    if (rawWord.length < 2) continue
    const word = singularize(rawWord)
    if (SEARCH_STOPWORDS.has(word) || SEARCH_STOPWORDS.has(rawWord)) continue
    const direct = wordVocab.get(word)
    if (direct) {
      direct.forEach((g) => matchedWordGroups.add(g))
      continue
    }
    // Typo tolerance — EXACTLY 1 edit distance against distinctive vocab
    // words (both sides ≥ 6 chars, so "short" never "corrects" to
    // "sports", and a word that exists verbatim as part of a multi-word
    // member — e.g. "technology" in "food technology" — never pulls in
    // that member's group via a zero-distance "correction").
    if (word.length >= 6) {
      for (const [vocabWord, vocabGroups] of typoVocab) {
        if (vocabWord !== word && vocabWord.length >= 6 && levenshtein(word, vocabWord) === 1) {
          vocabGroups.forEach((g) => matchedWordGroups.add(g))
          break
        }
      }
    }
  }

  const allGroups = [...groups, ...matchedWordGroups]
  const topics: string[] = []
  for (const g of allGroups) {
    for (const member of g) {
      if (!topics.includes(member)) topics.push(member)
    }
  }
  return { topics, groups: allGroups }
}

// ---------------------------------------------------------------------------
// Career detection — match the query against the REAL career library
// ---------------------------------------------------------------------------

/** Plural-aware whole-word inclusion ("computers" matches token "computer"). */
function wbIncludesPlural(haystack: string, word: string): boolean {
  return wbIncludes(haystack, word) || wbIncludes(haystack, word + "s") || wbIncludes(haystack, word + "es")
}

function detectCareers(query: string, careers: DbCareer[], synonymGroups: string[][]): DetectedCareer[] {
  const nq = normalize(query)
  // Generic words that must never identify a career on their own.
  const GENERIC_NAME_WORDS = new Set([
    "career", "careers", "course", "courses", "job", "jobs", "field",
    "professional", "technology", "technologies", "tech", "industry",
  ])
  const detected: { career: DetectedCareer; score: number }[] = []
  for (const career of careers) {
    const aliases = expandTopic(career.name, synonymGroups)
    const nameIsShort = career.name.split(" ").length <= 4
    const nameTokens = new Set(
      distinctiveTokens(career.name).filter((t) => !GENERIC_NAME_WORDS.has(t)),
    )
    // Compact (space-free) form of the career name — "cybersecurity" in the
    // query matches the "Cyber Security" career.
    const compactName = normalize(career.name).replace(/\s+/g, "")
    const compactQuery = nq.replace(/\s+/g, "")
    let score = 0

    if (compactName.length >= 5 && compactQuery.includes(compactName)) {
      score = 3
    }

    for (const alias of aliases) {
      if (alias.length <= 3) {
        // Abbreviations (ai, ml, cs, it, ev, ux…) count strongly when the
        // query uses them as whole words.
        if (wordBoundaryIncludes(nq, alias)) score = Math.max(score, 2)
        continue
      }
      if (nq.includes(alias)) {
        if (alias.split(" ").length >= 2) {
          // A multi-word concept from the query appears verbatim — strongest.
          score = Math.max(score, 3)
        } else if (nameTokens.has(alias) && wordBoundaryIncludes(nq, alias)) {
          // A single word that is a DISTINCTIVE token of the career name.
          score = Math.max(score, 2)
        } else {
          score = Math.max(score, 1)
        }
        continue
      }
      if (distinctiveMatch(alias, nq)) score = Math.max(score, 1)
    }

    // Distinctive keywords of the career name appearing in the query
    // ("ai engineer" query ↔ "AI Engineer" career).
    if (nameIsShort) {
      for (const t of nameTokens) {
        if (wbIncludesPlural(nq, t)) score = Math.max(score, 2)
      }
    }

    if (score >= 2) {
      detected.push({
        career: {
          id: career.id,
          name: career.name,
          slug: career.slug,
          category: career.category,
          avgSalary: career.avgSalary,
          outlook: career.outlook,
          isEmerging: isEmergingCareer(career),
        },
        score,
      })
    }
  }
  // Keep the 5 most specific (strongest score, then shortest name).
  return detected
    .sort((a, b) => b.score - a.score || a.career.name.length - b.career.name.length)
    .slice(0, 5)
    .map((d) => d.career)
}

// ---------------------------------------------------------------------------
// Query parsing — the full intent model
// ---------------------------------------------------------------------------

export function parseQuery(
  query: string,
  careers: DbCareer[],
  options: { synonymGroups?: string[][] } = {},
): ParsedQuery {
  const synonymGroups = buildSynonymGroups(options.synonymGroups ?? [])
  const nq = normalize(query)

  // Qualification
  let qualification: ParsedQuery["qualification"] = null
  for (const p of QUALIFICATION_PATTERNS) {
    if (p.re.test(nq)) {
      qualification = p.value
      break
    }
  }

  // Stream
  let stream: string | null = null
  for (const p of STREAM_PATTERNS) {
    if (p.re.test(nq)) {
      stream = p.stream
      break
    }
  }

  // Careers (from the real library)
  const detectedCareers = detectCareers(nq, careers, synonymGroups)

  // Topics
  const { topics, groups } = extractTopics(nq, synonymGroups)

  // Exclusions (remove career/topic terms that appear inside an exclusion
  // context — e.g. "without mathematics" must not ALSO count as a maths topic)
  const exclusions = detectExclusions(nq, synonymGroups)
  let effectiveTopics = topics
  let effectiveGroups = groups
  if (exclusions.length > 0) {
    const exclSet = new Set(exclusions)
    effectiveTopics = topics.filter(
      (t) => !exclSet.has(t) && !exclusions.some((x) => x.length >= 4 && (t.includes(x) || x.includes(t))),
    )
    effectiveGroups = groups.filter(
      (g) => !g.every((m) => exclusions.some((x) => x === m || (x.length >= 4 && (m.includes(x) || x.includes(m))))),
    )
  }

  // Constraints
  const constraints: DetectedConstraints = {}
  if (/\b(affordable|cheap|cheaper|budget|low\s*(?:cost|fees?)|inexpensive|less\s+fees?)\b/.test(nq)) {
    constraints.affordable = true
    constraints.budgetCapLakhs = 10
  }
  const lakhCap = nq.match(/(?:under|below|less\s+than|within)\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|l|lac|lacs)/)
  if (lakhCap) {
    constraints.affordable = true
    constraints.budgetCapLakhs = parseFloat(lakhCap[1])
  }
  if (/\b(online|distance|remote|virtual)\b/.test(nq)) constraints.online = true
  if (/\b(short|quick|fast|brief)\b/.test(nq) || /\b(\d+)\s*(?:year|years)\s*(?:or\s*less|course)\b/.test(nq)) {
    constraints.shortDuration = true
  }
  if (/\b(diploma|polytechnic)\b/.test(nq)) constraints.diploma = true
  if (/\b(abroad|overseas|outside\s+india|foreign\s+country|internationa(?:l|lly))\b/.test(nq)) constraints.abroad = true

  // Intent classification (multiple intents can co-exist)
  const intents: string[] = []
  if (qualification) intents.push("qualification")
  if (detectedCareers.length > 0) intents.push("career")
  if (effectiveGroups.length > 0) intents.push("interest")
  if (Object.keys(constraints).length > 0) intents.push("constraint")
  if (stream) intents.push("stream")
  if (exclusions.length > 0) intents.push("exclusion")

  let primaryIntent: ParsedQuery["primaryIntent"] = "search"
  if (intents.length >= 2) primaryIntent = "combined"
  else if (intents.length === 1) {
    if (intents[0] === "career") primaryIntent = "career"
    else if (intents[0] === "qualification") primaryIntent = "qualification"
    else if (intents[0] === "interest") primaryIntent = "interest"
    else primaryIntent = "constraint"
  }

  return {
    raw: query,
    primaryIntent,
    intents,
    qualification,
    stream,
    topics: effectiveTopics,
    topicGroups: effectiveGroups,
    careers: detectedCareers,
    exclusions,
    constraints,
  }
}

// ---------------------------------------------------------------------------
// Weighted relevance scoring
// ---------------------------------------------------------------------------
// Scoring runs against every course in the database, so each course's
// normalized text is precomputed ONCE per search (CourseIndex) and word-
// boundary regexes are memoized. This keeps the full-database scan fast.

type ScoredBreakdown = { dimension: string; score: number; max: number }

type CourseIndex = {
  course: SearchCourse
  nTitle: string
  nField: string
  nDesc: string // first 500 chars, normalized
  nSyllabus: string // syllabus + skills, normalized
  nEligibility: string
  nProspects: string
  titleTokens: Set<string> // singularized
}

function buildCourseIndex(course: SearchCourse): CourseIndex {
  const nTitle = normalize(course.title)
  const titleTokens = new Set<string>()
  for (const t of nTitle.split(" ")) {
    if (t) titleTokens.add(t)
    titleTokens.add(singularize(t))
  }
  return {
    course,
    nTitle,
    nField: normalize(course.field || ""),
    nDesc: normalize(course.description).slice(0, 500),
    nSyllabus: normalize([...course.syllabus, ...course.skills].join(" ")),
    nEligibility: normalize(course.eligibility || ""),
    nProspects: normalize(course.careerProspects.join(" ")),
    titleTokens,
  }
}

const WB_REGEX_CACHE = new Map<string, RegExp>()
function wbIncludes(haystack: string, word: string): boolean {
  let re = WB_REGEX_CACHE.get(word)
  if (!re) {
    re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")
    if (WB_REGEX_CACHE.size > 2000) WB_REGEX_CACHE.clear()
    WB_REGEX_CACHE.set(word, re)
  }
  return re.test(haystack)
}

function scoreCourseName(idx: CourseIndex, topics: string[], groups: string[][], max: number): { score: number; reason?: string } {
  if (topics.length === 0) return { score: max * 0.4 }
  let best = 0
  let bestTopic = ""
  for (const group of groups) {
    for (const member of group) {
      const memberWords = member.split(" ").filter((w) => w.length > 1)
      if (memberWords.length === 0) continue
      const hits = memberWords.filter((w) => wbIncludes(idx.nTitle, w)).length
      const ratio = hits / memberWords.length
      if (memberWords.length > 1 && hits === memberWords.length) {
        if (best < 1) { best = 1; bestTopic = member }
      } else if (ratio > best) {
        best = Math.max(best, ratio >= 1 ? 1 : ratio * 0.8)
        if (ratio >= 0.9) bestTopic = member
      }
    }
  }
  if (best <= 0) {
    // distinctive word overlap fallback
    const topicTokens = new Set<string>()
    for (const t of topics) for (const w of distinctiveTokens(t)) topicTokens.add(w)
    const overlap = [...idx.titleTokens].filter((t) => topicTokens.has(t)).length
    if (overlap > 0) best = Math.min(0.7, 0.35 * overlap)
  }
  if (best <= 0) return { score: 0 }
  return {
    score: Math.round(max * Math.min(1, best)),
    reason: best >= 0.9 ? `Course name matches "${bestTopic}"` : undefined,
  }
}

function scoreSubject(idx: CourseIndex, topics: string[], max: number): { score: number; reason?: string } {
  if (topics.length === 0) return { score: max * 0.3 }
  const haystack = idx.nSyllabus || idx.nEligibility
  if (!haystack) return { score: 0 }
  let hits = 0
  let firstHit = ""
  for (const topic of topics) {
    const words = topic.split(" ").filter((w) => w.length > 1)
    const ratio = words.length ? words.filter((w) => haystack.includes(w)).length / words.length : 0
    if (ratio >= 0.75) {
      hits++
      if (!firstHit) firstHit = topic
    }
  }
  if (hits === 0) return { score: 0 }
  return {
    score: Math.round(max * Math.min(1, 0.6 + 0.4 * Math.min(hits, 2))),
    reason: firstHit ? `Covers the subject area "${firstHit}"` : undefined,
  }
}

function scoreInterest(idx: CourseIndex, topics: string[], max: number): { score: number; reason?: string } {
  if (topics.length === 0) return { score: max * 0.3 }
  let best = 0
  let bestFieldHit = false
  for (const topic of topics) {
    if (topic.length < 3) continue
    if (idx.nField && (idx.nField.includes(topic) || (topic.length >= 4 && topic.includes(idx.nField)))) {
      best = 1
      bestFieldHit = true
      break
    }
    const words = topic.split(" ").filter((w) => w.length > 2)
    const descHits = words.filter((w) => idx.nDesc.includes(w)).length
    if (words.length && descHits / words.length >= 0.75) best = Math.max(best, 0.7)
  }
  if (best <= 0) return { score: 0 }
  return {
    score: Math.round(max * best),
    reason: bestFieldHit && idx.course.field ? `In the ${idx.course.field} field` : "Matches the topic you described",
  }
}

function scoreCareerGoal(
  idx: CourseIndex,
  detectedCareers: DbCareer[],
  max: number,
): { score: number; reason?: string } {
  if (detectedCareers.length === 0) return { score: max * 0.3 }
  let hits = 0
  let firstCareer = ""
  for (const dc of detectedCareers) {
    const nName = normalize(dc.name)
    const prospectHit =
      idx.nProspects.includes(nName) ||
      idx.course.careerProspects.some((p) => distinctiveMatch(p, dc.name))
    const fieldHit = idx.nField && dc.relatedFields.some((rf) => idx.nField.includes(normalize(rf)))
    if (prospectHit || fieldHit) {
      hits++
      if (!firstCareer) firstCareer = dc.name
    }
  }
  if (hits === 0) return { score: 0 }
  return {
    score: Math.round(max * Math.min(1, 0.55 + 0.45 * Math.min(hits, 2))),
    reason: firstCareer ? `Leads to ${firstCareer} careers` : undefined,
  }
}

function scoreSkills(idx: CourseIndex, topics: string[], max: number): { score: number; reason?: string } {
  if (topics.length === 0) return { score: max * 0.3 }
  if (!idx.nSyllabus) return { score: 0 }
  let hits = 0
  for (const topic of topics) {
    const words = topic.split(" ").filter((w) => w.length > 2)
    if (!words.length) continue
    const ratio = words.filter((w) => idx.nSyllabus.includes(w)).length / words.length
    if (ratio >= 0.7) hits++
  }
  if (hits === 0) return { score: 0 }
  return {
    score: Math.round(max * Math.min(1, 0.55 + 0.2 * Math.min(hits, 3))),
    reason: "Teaches skills in the area you mentioned",
  }
}

function scoreCategoryQualification(
  idx: CourseIndex,
  parsed: ParsedQuery,
  max: number,
): { score: number; reason?: string } {
  let score = 0
  let reason: string | undefined
  const half = max / 2

  // Category: field ↔ topic
  if (parsed.topics.length > 0 && idx.nField) {
    const hit = parsed.topics.some((t) => t.length >= 3 && (idx.nField.includes(t) || (t.length >= 4 && t.includes(idx.nField))))
    if (hit) {
      score += half
      reason = `Filed under ${idx.course.field}`
    }
  } else if (idx.nField) {
    score += half * 0.4
  }

  // Qualification: level vs detected qualification / stream in eligibility text
  const allowed = parsed.qualification ? QUALIFICATION_LEVELS[parsed.qualification] : null
  if (allowed) {
    if (allowed.includes(idx.course.level.toUpperCase())) {
      score += half
      if (!reason) reason = `Available after ${parsed.qualification}`
    }
  } else if (parsed.stream && idx.nEligibility) {
    const streamWords: Record<string, string[]> = {
      Science: ["physics", "chemistry", "mathematics", "pcm", "pcb", "science"],
      Commerce: ["commerce", "accountancy", "economics", "business studies", "mathematics"],
      "Arts/Humanities": ["arts", "humanities", "any stream"],
    }
    const words = streamWords[parsed.stream] || []
    if (words.some((w) => idx.nEligibility.includes(w))) {
      score += half
      if (!reason) reason = `Suits a ${parsed.stream} background`
    }
  }
  return { score: Math.round(Math.min(max, score)), reason }
}

// ---------------------------------------------------------------------------
// Eligibility / constraint application (separate from relevance)
// ---------------------------------------------------------------------------

function eligibilityForCourse(course: SearchCourse, parsed: ParsedQuery): {
  status: "eligible" | "needs-qualification"
  note: string | null
} {
  if (!parsed.qualification) return { status: "eligible", note: null }
  const allowed = QUALIFICATION_LEVELS[parsed.qualification]
  const level = course.level.toUpperCase()
  if (allowed.includes(level)) return { status: "eligible", note: null }
  const labels: Record<string, string> = {
    UG: "an undergraduate degree",
    PG: "a postgraduate degree",
    DOCTORAL: "a doctoral entry level",
    PROFESSIONAL: "professional-level entry",
    DIPLOMA: "a diploma entry level",
  }
  return {
    status: "needs-qualification",
    note: `Requires ${labels[level] || level.toLowerCase()} — additional qualification needed after ${parsed.qualification}`,
  }
}

function passesExclusions(course: SearchCourse, exclusions: string[]): boolean {
  if (exclusions.length === 0) return true
  const title = normalize(course.title)
  const prospectText = normalize(course.careerProspects.join(" "))
  const syllabusText = normalize(course.syllabus.join(" "))
  const eligibilityText = normalize(course.eligibility || "")
  for (const ex of exclusions) {
    if (ex.length < 3) continue
    // Strong signal: the exclusion appears in the TITLE (e.g. "MBBS" for
    // "not becoming a doctor") → exclude.
    if (wordBoundaryIncludes(title, ex)) return false
    // Requirement signal: exclusion listed as an eligibility REQUIREMENT
    // (e.g. "without mathematics" but eligibility says "with Mathematics") → exclude.
    if (
      /math/.test(ex) &&
      /math/.test(eligibilityText) &&
      /(with|requiring|requires|including|must have)\s+[^.]*math/.test(eligibilityText)
    ) {
      return false
    }
    // Career prospect explicitly the excluded role
    if (course.careerProspects.some((p) => fuzzyMatch(p, ex) && ex.length >= 5)) return false
    // Syllabus dominated by excluded subject
    if (syllabusText.split(ex).length > 3) return false
  }
  return true
}

function passesConstraints(course: SearchCourse, constraints: DetectedConstraints): { pass: boolean; note: string | null } {
  if (constraints.affordable && constraints.budgetCapLakhs) {
    const fee = parseFeeLakhs(course.avgFees)
    if (fee && fee.max > constraints.budgetCapLakhs) {
      return { pass: false, note: null }
    }
  }
  if (constraints.online) {
    const mode = (course.mode || "").toLowerCase()
    if (mode && !mode.includes("online") && !mode.includes("distance")) {
      return { pass: false, note: null }
    }
  }
  if (constraints.shortDuration) {
    const years = parseDurationYears(course.duration)
    if (years !== null && years > 2) return { pass: false, note: null }
  }
  if (constraints.abroad && course.country) {
    const c = course.country.name.toLowerCase()
    if (c.includes("india")) return { pass: false, note: null }
  }
  return { pass: true, note: null }
}

// ---------------------------------------------------------------------------
// Career links per course (two-way mapping engine, course → careers)
// ---------------------------------------------------------------------------

import { getCareersForCareerLinks } from "./search-career-links"

// ---------------------------------------------------------------------------
// Suggestions & fallbacks
// ---------------------------------------------------------------------------

function buildSuggestions(parsed: ParsedQuery): string[] {
  const s: string[] = []
  if (parsed.topics.length > 0) {
    s.push(`courses in ${parsed.topicGroups[0]?.[0] ?? parsed.topics[0]}`)
    s.push(`affordable ${parsed.topicGroups[0]?.[0] ?? parsed.topics[0]} courses`)
  }
  if (parsed.careers.length > 0) {
    s.push(`how to become a ${parsed.careers[0].name.toLowerCase()}`)
  }
  s.push("courses after 12th science")
  s.push("courses after 10th")
  s.push("I like computers and mathematics")
  return [...new Set(s)].slice(0, 5)
}

// ---------------------------------------------------------------------------
// Main search pipeline
// ---------------------------------------------------------------------------

export type SearchOptions = {
  weights?: SearchWeights
  synonymGroups?: string[][] // admin-configured extras
  limit?: number
  /** 7-step assessment answers — merged into the parsed intent (query wins). */
  assessment?: AssessmentContext
}

export function searchCourses(
  query: string,
  courses: SearchCourse[],
  careers: DbCareer[],
  options: SearchOptions = {},
): SearchOutcome {
  const w = { ...DEFAULT_SEARCH_WEIGHTS, ...options.weights }
  const limit = options.limit ?? 24
  const totalWeight = w.courseName + w.subject + w.interest + w.careerGoal + w.skills + w.categoryQualification

  const parsed0 = parseQuery(query, careers, { synonymGroups: options.synonymGroups })
  // Part 9 — merge the student's assessment answers as background context.
  // Signals detected from the query itself always take precedence.
  const parsed = options.assessment
    ? applyAssessmentContext(parsed0, options.assessment)
    : parsed0

  // Detected careers resolved to their full DbCareer records once.
  const detectedDbCareers = parsed.careers.length
    ? careers.filter((c) => parsed.careers.some((dc) => dc.id === c.id))
    : []

  // --- Phase 1: score every course against the parsed intent -------------
  // (course text is normalized once via the precomputed index)
  const scored = courses.map((course) => {
    const idx = buildCourseIndex(course)
    const s1 = scoreCourseName(idx, parsed.topics, parsed.topicGroups, w.courseName)
    const s2 = scoreSubject(idx, parsed.topics, w.subject)
    const s3 = scoreInterest(idx, parsed.topics, w.interest)
    const s4 = scoreCareerGoal(idx, detectedDbCareers, w.careerGoal)
    const s5 = scoreSkills(idx, parsed.topics, w.skills)
    const s6 = scoreCategoryQualification(idx, parsed, w.categoryQualification)

    const raw = s1.score + s2.score + s3.score + s4.score + s5.score + s6.score
    const score = Math.round((raw / totalWeight) * 100)

    const reasons: string[] = []
    for (const s of [s1, s2, s3, s4, s5, s6]) {
      if (s.reason) reasons.push(s.reason)
    }

    const scoreBreakdown: ScoredBreakdown[] = [
      { dimension: "Course Name", score: s1.score, max: w.courseName },
      { dimension: "Subjects", score: s2.score, max: w.subject },
      { dimension: "Interest Match", score: s3.score, max: w.interest },
      { dimension: "Career Goal", score: s4.score, max: w.careerGoal },
      { dimension: "Skills", score: s5.score, max: w.skills },
      { dimension: "Category & Qualification", score: s6.score, max: w.categoryQualification },
    ]

    return { course, score, reasons: reasons.slice(0, 4), scoreBreakdown }
  })

  // --- Phase 2: apply eligibility / constraints / exclusions separately ---
  let excludedCount = 0
  let constraintFiltered = 0

  const passesHardFilters = (entry: (typeof scored)[number]) => {
    const { course } = entry
    // Level eligibility: when the student told us their qualification,
    // only the levels they can enter are returned (plus flagged alternates
    // kept for pathway visibility in a later pass).
    if (parsed.qualification) {
      const allowed = QUALIFICATION_LEVELS[parsed.qualification]
      if (!allowed.includes(course.level.toUpperCase())) return false
    }
    if (!passesExclusions(course, parsed.exclusions)) {
      excludedCount++
      return false
    }
    if (!passesConstraints(course, parsed.constraints).pass) {
      constraintFiltered++
      return false
    }
    return true
  }

  let pool = scored.filter(passesHardFilters)

  // --- No-signal guard ----------------------------------------------------
  // A query with no detected signal (no topics, careers, qualification,
  // stream, constraints or exclusions — e.g. gibberish) returns NO results
  // plus suggestions, never a wall of unrelated courses.
  if (
    parsed.topics.length === 0 &&
    parsed.careers.length === 0 &&
    !parsed.qualification &&
    !parsed.stream &&
    parsed.exclusions.length === 0 &&
    Object.keys(parsed.constraints).length === 0
  ) {
    return {
      results: [],
      parsed,
      totalScanned: courses.length,
      totalResults: 0,
      fallbackUsed: false,
      fallbackNote: null,
      suggestions: buildSuggestions(parsed),
      excludedCount: 0,
    }
  }

  // --- Qualification/stream-only queries --------------------------------
  // "What can I study after 10th?" has no topic — every course scores at
  // baseline. Rebase the score on eligibility + stream fit so students see
  // meaningful percentages instead of uniformly low ones. Only applies when
  // the query carries a real signal — gibberish/no-signal queries correctly
  // return no results instead of every course.
  const hasQuerySignal =
    !!parsed.qualification ||
    !!parsed.stream ||
    parsed.exclusions.length > 0 ||
    Object.keys(parsed.constraints).length > 0
  if (parsed.topics.length === 0 && parsed.careers.length === 0 && hasQuerySignal) {
    for (const entry of pool) {
      const s6 = entry.scoreBreakdown.find((b) => b.dimension === "Category & Qualification")
      const ratio = s6 && s6.max > 0 ? s6.score / s6.max : 0
      entry.score = Math.round(45 + 50 * ratio)
      if (parsed.qualification) {
        entry.reasons.unshift(`Eligible after ${parsed.qualification}`)
      }
    }
  }

  // Diploma preference: if the query says "diploma", prioritise but don't
  // hard-exclude (UG certificates may also apply).
  if (parsed.constraints.diploma) {
    pool.sort((a, b) => {
      const aD = a.course.level === "DIPLOMA" ? 0 : 1
      const bD = b.course.level === "DIPLOMA" ? 0 : 1
      if (aD !== bD) return aD - bD
      return b.score - a.score
    })
  }

  // Relevance threshold — never pad with unrelated courses.
  let relevant = pool.filter((e) => e.score >= 30)

  // --- Phase 3: fallback ladder when nothing matched ---------------------
  let fallbackUsed = false
  let fallbackNote: string | null = null

  if (relevant.length === 0) {
    // Fallback 1 — relax the relevance threshold (still on-topic).
    relevant = pool.filter((e) => e.score >= 18)
    if (relevant.length > 0) {
      fallbackUsed = true
      fallbackNote = "Showing the closest matches we could find for your query."
    }
  }
  if (relevant.length === 0 && pool.length > 0) {
    // Fallback 2 — drop constraint filters, keep topic relevance.
    relevant = scored
      .filter((e) => e.score >= 18 && passesExclusions(e.course, parsed.exclusions))
      .filter((e) => !parsed.qualification || QUALIFICATION_LEVELS[parsed.qualification].includes(e.course.level.toUpperCase()))
    if (relevant.length > 0) {
      fallbackUsed = true
      fallbackNote = "No courses met every filter — showing related options without your constraints."
    }
  }
  if (relevant.length === 0 && parsed.topics.length > 0) {
    // Fallback 3 — related categories from the same topic family.
    const categoryFields = new Set<string>()
    for (const c of courses) {
      if (c.field && parsed.topics.some((t) => fuzzyMatch(c.field!, t))) categoryFields.add(c.field)
    }
    if (categoryFields.size > 0) {
      relevant = scored.filter((e) => e.course.field && categoryFields.has(e.course.field) && e.score >= 12)
      if (relevant.length > 0) {
        fallbackUsed = true
        fallbackNote = `No direct match — here are courses from the related ${[...categoryFields].slice(0, 2).join(" / ")} field${categoryFields.size > 1 ? "s" : ""}.`
      }
    }
  }

  // Sort: relevance first, eligible first, then title for stability.
  relevant.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return a.course.title.localeCompare(b.course.title)
  })

  // --- De-duplicate: the database can contain multiple records of the
  // same course (same title + level). The student must never see the same
  // course twice — keep the highest-scoring instance of each.
  const unique = new Map<string, (typeof relevant)[number]>()
  for (const entry of relevant) {
    const key = `${normalize(entry.course.title)}::${entry.course.level.toUpperCase()}`
    if (!unique.has(key)) unique.set(key, entry)
  }
  relevant = [...unique.values()]

  const top = relevant.slice(0, limit)

  // --- Phase 4: attach careers + eligibility status -----------------------
  const results: SearchResultCourse[] = top.map(({ course, score, reasons, scoreBreakdown }) => {
    const eligibility = eligibilityForCourse(course, parsed)
    const linkedCareers = getCareersForCareerLinks(course, careers, parsed.careers, 4)
    return {
      ...course,
      score,
      reasons,
      scoreBreakdown,
      eligibilityStatus: eligibility.status,
      eligibilityNote: eligibility.note,
      linkedCareers,
    }
  })

  return {
    results,
    parsed,
    totalScanned: courses.length,
    totalResults: relevant.length,
    fallbackUsed,
    fallbackNote,
    suggestions: buildSuggestions(parsed),
    excludedCount,
  }
}

// ---------------------------------------------------------------------------
// Assessment context merge (Part 9 — reuse the 7-step assessment answers)
// ---------------------------------------------------------------------------

/** Merge the assessment answers into the parsed query signal. Query wins. */
export function applyAssessmentContext(
  parsed: ParsedQuery,
  assessment: AssessmentContext,
): ParsedQuery {
  const merged: ParsedQuery = { ...parsed, constraints: { ...parsed.constraints } }
  const educationMap: Record<string, "10th" | "12th" | "UG" | "PG"> = {
    "10th": "10th",
    "12th": "12th",
    UG: "UG",
    PG: "PG",
    Working: "UG",
  }
  if (!merged.qualification && assessment.currentEducation && educationMap[assessment.currentEducation]) {
    merged.qualification = educationMap[assessment.currentEducation]
  }
  if (!merged.stream && assessment.stream) merged.stream = assessment.stream
  if (assessment.interests?.length && merged.topicGroups.length === 0) {
    // Assessment interests are canonical fields — treat as topic groups.
    merged.topics = [...new Set([...merged.topics, ...assessment.interests])]
    merged.topicGroups = assessment.interests.map((i) => [i])
  }
  if (assessment.budget && assessment.budget !== "any" && !merged.constraints.affordable) {
    const caps: Record<string, number> = { "under-5L": 5, "5-10L": 10, "10-20L": 20, "20L+": 100 }
    const cap = caps[assessment.budget]
    if (cap && cap <= 20) {
      merged.constraints.affordable = true
      merged.constraints.budgetCapLakhs = cap
    }
  }
  return merged
}
