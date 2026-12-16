/**
 * Universal Career Matcher — the scoring engine behind the Future Career
 * Predictor (Feature 59).
 * ------------------------------------------------------------
 * Works with EVERY career in the Career Library database (140+ existing
 * careers plus any careers added by administrators in the future). All
 * matching signals are derived at runtime from the career's own database
 * record (name, category, skills, education path, related fields…), so a
 * new career becomes recommendable the moment it is added — no code changes
 * required.
 *
 * Weighted scoring dimensions (configurable via SystemConfig):
 *   - Career goals alignment      25
 *   - Interests alignment         20
 *   - Skills alignment            20
 *   - Subject foundation          12
 *   - Academic stream fit         13
 *   - Education level compatibility 10
 */

import type { DbCareer } from "./career-types"
import { EMERGING_PROFILES, type EmergingProfile } from "./emerging-profiles"
import { normalize, fuzzyMatch, distinctiveMatch, wordBoundaryIncludes } from "./match-utils"

export type CareerPredictionInput = {
  currentEducation: string // 10th, 12th, UG, PG, Working
  stream: string // Science, Commerce, Arts, Engineering, Medicine, Other
  subjects: string[]
  skills: string[]
  interests: string[]
  careerGoals: string[]
}

export type PredictorWeights = {
  goals: number
  interests: number
  skills: number
  subjects: number
  stream: number
  education: number
}

export const DEFAULT_CAREER_WEIGHTS: PredictorWeights = {
  goals: 25,
  interests: 20,
  skills: 20,
  subjects: 12,
  stream: 13,
  education: 10,
}

export type CareerMatchBreakdown = {
  dimension: string
  score: number
  max: number
}

export type CareerMatch = {
  career: DbCareer
  score: number // 0–100
  reasons: string[]
  breakdown: CareerMatchBreakdown[]
  isEmerging: boolean
  /** Rich deep-dive data when available (12 slug-keyed profiles). */
  profile?: EmergingProfile
}

// ---------------------------------------------------------------------------
// Text helpers (matching primitives shared with match-utils.ts)
// ---------------------------------------------------------------------------

/** Role aliases so job titles match career names across phrasings. */
const ALIAS_GROUPS: string[][] = [
  ["ai", "artificial intelligence", "machine learning", "ml"],
  ["ml", "machine learning", "machine-learning"],
  ["cybersecurity", "cyber security", "information security"],
  ["data science", "data scientist", "data analytics", "analytics"],
  ["software engineer", "software developer", "software development", "full stack", "full-stack"],
  ["ux", "user experience", "ui", "user interface", "product design"],
  ["ev", "electric vehicle", "electric mobility"],
  ["vlsi", "chip design", "semiconductor"],
  ["genai", "generative ai", "generative artificial intelligence", "llm"],
  ["iot", "internet of things"],
  ["ar", "augmented reality", "vr", "virtual reality", "xr", "extended reality"],
  ["cs", "computer science", "computing"],
  ["it", "information technology"],
  ["esg", "environmental social governance", "sustainability"],
  ["bfsi", "banking finance", "fintech", "financial technology"],
  ["doctor", "physician", "medicine", "mbbs", "medical practice"],
  ["dentist", "dentistry", "bds", "dental surgery"],
  ["lawyer", "advocate", "legal practice", "llb"],
  ["nurse", "nursing", "bsc nursing"],
]

/**
 * Alias expansion — a group joins when one of its members matches the term
 * DISTINCTIVELY (generic words like "engineering" never bridge two different
 * professions) and short members ("ai", "ev", "ar") only match on a whole-word
 * basis so "Biotech Researcher" never picks up the AR/VR group.
 */
function aliasMemberMatches(member: string, term: string): boolean {
  const m = normalize(member)
  if (m.length <= 3) return wordBoundaryIncludes(term, m)
  return distinctiveMatch(member, term) || (m.length >= 5 && term.includes(m))
}

export function expandWithAliases(term: string): string[] {
  const t = normalize(term)
  const result = new Set<string>([t])
  for (const group of ALIAS_GROUPS) {
    if (group.some((g) => aliasMemberMatches(g, t))) {
      group.forEach((g) => result.add(normalize(g)))
    }
  }
  return [...result]
}

// ---------------------------------------------------------------------------
// Emerging-career classification (dynamic — works for future careers too)
// ---------------------------------------------------------------------------

const EMERGING_PATTERNS: RegExp[] = [
  /\bai\b/i, /\bartificial intelligence\b/i, /\bmachine learning\b/i, /\bml\b/i,
  /\bmlops\b/i, /\bgenai\b/i, /generative/i, /\bllm\b/i, /prompt engin/i,
  /\bdata scien/i, /data engin/i, /analytics/i,
  /\bcyber\b/i, /cybersecurity/i, /cyber security/i, /ethical hack/i,
  /\bcloud\b/i, /\bdevops\b/i, /\bsre\b/i, /\bblockchain\b/i, /\bcrypto/i,
  /\brobot/i, /\bautomation\b/i, /\bdrone\b/i, /\buav\b/i,
  /\biot\b/i, /internet of things/i, /\bembedded\b/i,
  /\bquantum\b/i, /\bnanotech/i, /\bsemiconductor\b/i, /\bvlsi\b/i, /chip design/i,
  /\bev\b/i, /electric vehicle/i, /battery/i, /\bhydrogen\b/i, /energy storage/i,
  /renewable/i, /sustainab/i, /\besg\b/i, /\bclimate\b/i, /circular economy/i,
  /\bspace tech/i, /satellite/i, /\baerospace\b/i,
  /\bgenom/i, /bioinformat/i, /\bbiotech\b/i, /computational biology/i,
  /health informatics/i, /telemedicine/i, /digital therapeutics/i,
  /\bxr\b/i, /\bvr developer\b/i, /\bmetaverse\b/i,
  /\bagri-tech\b/i, /agritech/i, /precision agriculture/i,
  /fintech/i, /\binsurtech\b/i, /creator economy/i, /digital marketing/i,
  /performance marketing/i, /growth marketing/i, /\bsocial media\b/i,
]

/** True when a career is an emerging / future profession (vs established). */
export function isEmergingCareer(career: DbCareer): boolean {
  // Careers with a curated deep-dive profile are emerging by definition
  if (EMERGING_PROFILES[career.slug]) return true
  const text = [
    career.name,
    career.category,
    career.summary,
    career.description,
    career.outlook || "",
    ...career.keySkills,
  ].join(" · ")
  return EMERGING_PATTERNS.some((re) => re.test(text))
}

// ---------------------------------------------------------------------------
// Derived match signals (computed from the career's own data)
// ---------------------------------------------------------------------------

const CATEGORY_STREAMS: Record<string, string[]> = {
  "Engineering & Technology": ["Science", "Engineering"],
  "IT & Software": ["Science", "Engineering", "Commerce"],
  "Medicine & Health": ["Science"],
  "Science & Research": ["Science"],
  "Business & Management": ["Commerce", "Arts", "Science"],
  "Finance & Commerce": ["Commerce", "Science"],
  "Design & Creative": ["Arts", "Commerce"],
  "Media & Communication": ["Arts", "Commerce"],
  "Agriculture & Food": ["Science"],
  "Aviation & Maritime": ["Science", "Commerce"],
  "Civil Services, Defence & Law": ["Arts", "Commerce", "Science"],
  "Education & Social": ["Arts", "Commerce", "Science"],
  "Hospitality & Tourism": ["Commerce", "Arts", "Science"],
  "Sports": ["Science", "Arts", "Commerce"],
  "Emerging Technologies": ["Science", "Engineering"],
}

/** Keyword → school subject mapping used to derive relevant subjects. */
const SUBJECT_KEYWORDS: { subject: string; pattern: RegExp }[] = [
  { subject: "Mathematics", pattern: /math|statistic|algebra|calculus|probabilit|actuarial|quant/i },
  { subject: "Physics", pattern: /physic|mechanic|thermodynamic|optics|electr(on|ical)|robot|aerospac|nuclear|energy|automotive|semiconductor|vlsi|drone/i },
  { subject: "Chemistry", pattern: /chemi|material|polym|pharma|catalys|hydrogen|battery|nanotech/i },
  { subject: "Biology", pattern: /biolog|genom|genetic|medic|health|clinic|nurs|dental|biotech|neuro|nutrit|forensic|wildlife|agri|crop|veterinar|physiotherap|bioinformat/i },
  { subject: "Computer Science", pattern: /program|coding|software|comput|python|java|algorithm|data engin|full stack|devops|cloud|cyber|ai\b|machine learning|database|blockchain|prompt/i },
  { subject: "Economics", pattern: /econom|market|finance|bank|invest|trade|commerce|business analyt|supply chain/i },
  { subject: "Accountancy", pattern: /account|audit|tax|chartered account|bookkeep/i },
  { subject: "Business Studies", pattern: /business|management|market(ing)?\b|entrepreneur|strategy|consult|hr\b|human resource|operation/i },
  { subject: "Legal Studies", pattern: /law|legal|advocate|judiciar|constitution|litigat/i },
  { subject: "Languages", pattern: /writing|journalis|communicat|translat|language|literature|editing|content|public relation/i },
  { subject: "Art", pattern: /design|creative|aesthetic|fashion|animat|illustrat|photograph|film|music|performing|drawing|sculpt/i },
  { subject: "Psychology", pattern: /psycholog|counsel|therap|mental health|behavior/i },
  { subject: "History", pattern: /history|archaeolog|archiv|museum|heritage/i },
  { subject: "Geography", pattern: /geograph|geolog|environment|climate|sustainab|urban|town planning/i },
  { subject: "Physical Education", pattern: /sport|fitness|athlet|physical train|coach/i },
]

function deriveSubjects(career: DbCareer): string[] {
  const text = [
    career.name,
    career.category,
    career.summary,
    ...career.keySkills,
    ...career.relatedFields,
  ].join(" · ")
  const subjects = new Set<string>()
  for (const { subject, pattern } of SUBJECT_KEYWORDS) {
    if (pattern.test(text)) subjects.add(subject)
  }
  return [...subjects]
}

function deriveStream(career: DbCareer): string[] {
  return CATEGORY_STREAMS[career.category] || ["Science", "Commerce", "Arts"]
}

// ---------------------------------------------------------------------------
// Education compatibility
// ---------------------------------------------------------------------------

type Levels = {
  bachelors: boolean
  masters: boolean
  doctoral: boolean
  diploma: boolean
}

function parseRequiredLevels(career: DbCareer): Levels {
  const text = [...career.educationPath, career.name, career.summary, career.description].join(" · ")
  return {
    bachelors: /bachelor|\bb\.?tech\b|\bb\.?e\.\b|\bb\.?sc\b|\bba\b|\bbba\b|\bundergraduate\b|\bug\b|degree in|mbbs|b\.?com|\bb\.?arch\b|\bllb\b/i.test(text),
    masters: /master|\bm\.?tech\b|\bm\.?sc\b|\bms\b|\bmba\b|\bpg\b|postgraduate|\bmd\b|\bms\b/i.test(text),
    doctoral: /phd|doctorate|doctoral/i.test(text),
    diploma: /diploma|\biti\b/i.test(text),
  }
}

const EDUCATION_RANK: Record<string, number> = {
  "10th": 1,
  "12th": 2,
  UG: 3,
  PG: 4,
  Working: 3,
}

function scoreEducation(career: DbCareer, current: string, max: number): { score: number; reason?: string } {
  const levels = parseRequiredLevels(career)
  const rank = EDUCATION_RANK[current] ?? 2
  // Any career reachable with a bachelor's is open to 12th/UG students
  if (levels.bachelors) {
    if (rank >= 2) return { score: max, reason: "Standard bachelor's pathway available from your level" }
    return { score: max * 0.8, reason: "Reachable via a diploma-to-degree bridge" }
  }
  if (levels.diploma) {
    return { score: max, reason: "Diploma pathway available" }
  }
  if (levels.masters) {
    if (rank >= 3) return { score: max, reason: "Postgraduate pathway fits your background" }
    if (rank === 2)
      return { score: max * 0.6, reason: "Requires a bachelor's degree first — plan an undergraduate major in this area" }
    return { score: max * 0.4, reason: "Long pathway — requires bachelor's + master's degrees" }
  }
  if (levels.doctoral) {
    if (rank >= 4) return { score: max * 0.9, reason: "Research pathway aligns with your level" }
    return { score: max * 0.3, reason: "Research career — requires bachelor's, master's and typically a PhD" }
  }
  return { score: max * 0.7, reason: "Flexible entry — qualifications depend on specialisation" }
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

export function scoreCareer(
  career: DbCareer,
  input: CareerPredictionInput,
  weights: PredictorWeights = DEFAULT_CAREER_WEIGHTS,
): CareerMatch {
  const profile = EMERGING_PROFILES[career.slug]
  const reasons: string[] = []

  // ---- 1. Career goals (weights.goals) ----
  let goalsScore = 0
  if (input.careerGoals.length > 0) {
    const careerTerms = expandWithAliases(career.name)
      .concat(career.keySkills.slice(0, 10))
      .concat(profile?.matchKeywords ?? [])
    // Distinctive matching — a generic word like "engineer" never makes two
    // different professions match. Alias expansion bridges phrasings such as
    // "AI Engineer" → "Artificial Intelligence".
    let matchedGoal: string | null = null
    for (const goal of input.careerGoals) {
      const goalAliases = expandWithAliases(goal)
      const hit =
        goalAliases.some((ga) => careerTerms.some((t) => distinctiveMatch(t, ga))) ||
        careerTerms.some((t) => distinctiveMatch(t, goal))
      if (hit) {
        matchedGoal = goal
        break
      }
    }
    if (matchedGoal) {
      goalsScore = weights.goals
      reasons.push(`Aligns with your career goal: ${matchedGoal}`)
    } else {
      goalsScore = weights.goals * 0.25
    }
  } else {
    goalsScore = weights.goals * 0.6
  }

  // ---- 2. Interests (weights.interests) ----
  let interestsScore = 0
  if (input.interests.length > 0) {
    const interestTerms = [
      ...career.relatedFields,
      career.category,
      ...(profile?.matchInterests ?? []),
      ...expandWithAliases(career.name),
    ]
    const matched = input.interests.filter((i) => interestTerms.some((t) => fuzzyMatch(t, i)))
    interestsScore = Math.min(matched.length / Math.min(2, input.interests.length), 1) * weights.interests
    if (matched.length > 0) reasons.push(`Matches your interest in ${matched[0]}`)
  } else {
    interestsScore = weights.interests * 0.5
  }

  // ---- 3. Skills (weights.skills) ----
  let skillsScore = 0
  const skillPool = [...career.keySkills, ...(profile?.matchSkills ?? [])]
  if (input.skills.length > 0) {
    const matched: string[] = []
    for (const skill of input.skills) {
      for (const pool of skillPool) {
        if (fuzzyMatch(pool, skill)) {
          matched.push(pool)
          break
        }
      }
    }
    skillsScore = Math.min(matched.length / Math.min(3, input.skills.length), 1) * weights.skills
    if (matched.length > 0) {
      reasons.push(`Your skills align: ${[...new Set(matched)].slice(0, 3).join(", ")}`)
    }
  } else {
    skillsScore = weights.skills * 0.5
  }

  // ---- 4. Subjects (weights.subjects) ----
  let subjectsScore = 0
  const relevantSubjects = deriveSubjects(career)
  if (input.subjects.length > 0) {
    const matched = input.subjects.filter((s) =>
      relevantSubjects.some((rs) => fuzzyMatch(rs, s))
    )
    subjectsScore = Math.min(matched.length / Math.min(2, input.subjects.length), 1) * weights.subjects
    if (matched.length > 0) {
      reasons.push(`Strong subject foundation: ${matched.slice(0, 2).join(", ")}`)
    }
  } else {
    subjectsScore = weights.subjects * 0.5
  }

  // ---- 5. Stream (weights.stream) ----
  const streams = deriveStream(career)
  let streamScore: number
  if (streams.includes(input.stream)) {
    streamScore = weights.stream
    reasons.push(`Your ${input.stream} stream is a great foundation`)
  } else if (streams.length >= 3) {
    streamScore = weights.stream * 0.6 // open to all streams
  } else {
    streamScore = weights.stream * 0.2
  }

  // ---- 6. Education level (weights.education) ----
  const edu = scoreEducation(career, input.currentEducation, weights.education)
  if (edu.reason) reasons.push(edu.reason)

  const totalWeight = weights.goals + weights.interests + weights.skills + weights.subjects + weights.stream + weights.education
  const raw = goalsScore + interestsScore + skillsScore + subjectsScore + streamScore + edu.score
  const score = Math.round((raw / totalWeight) * 100)

  return {
    career,
    score: Math.max(0, Math.min(100, score)),
    reasons: reasons.slice(0, 4),
    breakdown: [
      { dimension: "Career Goals", score: Math.round(goalsScore), max: weights.goals },
      { dimension: "Interests", score: Math.round(interestsScore), max: weights.interests },
      { dimension: "Skills", score: Math.round(skillsScore), max: weights.skills },
      { dimension: "Subjects", score: Math.round(subjectsScore), max: weights.subjects },
      { dimension: "Stream Fit", score: Math.round(streamScore), max: weights.stream },
      { dimension: "Education Level", score: Math.round(edu.score), max: weights.education },
    ],
    isEmerging: isEmergingCareer(career),
    profile,
  }
}

/**
 * Rank ALL careers against the student input and return the top N.
 * Every career in the database participates — the library is never filtered
 * to a hardcoded list.
 */
export function predictCareersFromDb(
  careers: DbCareer[],
  input: CareerPredictionInput,
  weights: PredictorWeights = DEFAULT_CAREER_WEIGHTS,
  limit = 6,
): CareerMatch[] {
  return careers
    .map((c) => scoreCareer(c, input, weights))
    .sort((a, b) => b.score - a.score || a.career.name.localeCompare(b.career.name))
    .slice(0, limit)
}
