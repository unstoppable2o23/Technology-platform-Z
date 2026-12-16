/**
 * Two-way Course ↔ Career Mapping Engine.
 * ------------------------------------------------------------
 * Creates a dynamic relationship between EVERY course and EVERY career in
 * the database, working in both directions:
 *
 *   COURSE → CAREERS  (e.g. B.Tech Computer Science → Software Engineer,
 *                      AI Engineer, Data Scientist, …)
 *   CAREER → COURSES  (e.g. AI Engineer → CS/AI/Mathematics degrees)
 *
 * All relationships are computed at runtime from the records themselves —
 * course fields, eligibility, skills, career prospects, career related
 * fields, key skills and education paths. When an administrator adds a new
 * course or career it is automatically linked on the next request; no
 * manual mapping or code change is needed.
 */

import type { DbCareer } from "./career-types"
import { isEmergingCareer } from "./career-matcher"
import { normalize, tokens, fuzzyMatch, distinctiveMatch, distinctiveTokens, wordBoundaryIncludes } from "./match-utils"

export type MapCourse = {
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
  careerProspects: string[] // job titles listed for the course
  country?: { name: string; code: string } | null
}

export type CareerLink = {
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
  relevance: number // 0–100
  reason: string
  /** Additional qualification/experience needed beyond the course, if any */
  pathwayNote?: string
}

export type CourseLink = {
  course: {
    id: string
    title: string
    level: string
    field: string | null
    duration: string | null
    avgFees: string | null
    country?: { name: string; code: string } | null
  }
  relevance: number // 0–100
  reason: string
  pathwayNote?: string
}

// ---------------------------------------------------------------------------
// Text helpers (see match-utils.ts)
// ---------------------------------------------------------------------------

const ALIAS_GROUPS: string[][] = [
  ["ai", "artificial intelligence", "machine learning", "ml"],
  ["cybersecurity", "cyber security", "information security", "cyber"],
  ["data science", "data scientist", "data analytics", "analytics"],
  ["software engineer", "software developer", "software development", "software engineering", "full stack"],
  ["ux", "ui", "user experience", "user interface"],
  ["ev", "electric vehicle", "electric mobility"],
  ["vlsi", "chip design", "semiconductor", "microelectronics"],
  ["genai", "generative ai", "llm", "large language model"],
  ["iot", "internet of things"],
  ["cs", "computer science", "computing", "computers"],
  ["renewable", "sustainable energy", "clean energy", "green energy"],
  ["biotech", "biotechnology", "life sciences"],
]

function aliasExpand(term: string): string[] {
  const cached = ALIAS_CACHE.get(term)
  if (cached) return cached
  const t = normalize(term)
  const result = new Set<string>([t])
  for (const group of ALIAS_GROUPS) {
    // Distinctive membership — generic words like "engineering" never bridge
    // two different professions; short members match only as whole words.
    if (group.some((g) => {
      const m = normalize(g)
      if (m.length <= 3) return wordBoundaryIncludes(t, m)
      return distinctiveMatch(g, t) || (m.length >= 5 && t.includes(m))
    })) {
      group.forEach((g) => result.add(normalize(g)))
    }
  }
  // ALIAS_GROUPS is a static module constant — the expansion of a given
  // term never changes, so it is safe to cache permanently. This keeps the
  // two-way mapping fast enough to run against every course/career pair.
  const out = [...result]
  ALIAS_CACHE.set(term, out)
  return out
}

const ALIAS_CACHE = new Map<string, string[]>()

/** Canonical course-field equivalence (field names + close variants). */
function fieldsMatch(courseField: string | null, careerField: string): boolean {
  if (!courseField) return false
  if (distinctiveMatch(courseField, careerField)) return true
  // word-level overlap on distinctive words only
  const cf = distinctiveTokens(courseField)
  const xf = distinctiveTokens(careerField)
  return cf.some((a) => xf.some((b) => a === b || (a.length > 4 && b.length > 4 && (a.includes(b) || b.includes(a)))))
}

// ---------------------------------------------------------------------------
// Pathway notes — explain when a career needs MORE than the course itself
// ---------------------------------------------------------------------------

function pathwayNoteFor(career: DbCareer, courseLevel: string): string | undefined {
  const text = [...career.educationPath, career.description].join(" · ")
  const needs = (re: RegExp) => re.test(text)
  const level = courseLevel.toUpperCase()

  if (needs(/phd|doctorate/i) && level !== "DOCTORAL") {
    return "Research/leadership roles typically require a PhD after this degree"
  }
  if (needs(/master|\bm\.?tech\b|\bm\.?sc\b|\bmba\b/) && (level === "UG" || level === "DIPLOMA")) {
    if (level === "DIPLOMA") return "A bachelor's degree (and often a master's) is required after this diploma"
    return "Senior roles typically expect a master's degree after this course"
  }
  if (needs(/certification|certificate|licensed|licensure|chartered|bar council|medical council/i)) {
    return "Professional certification / licensure exams required after graduation"
  }
  if (level === "DIPLOMA") {
    return "Diploma → degree bridge may be needed for full professional roles"
  }
  return undefined
}

// ---------------------------------------------------------------------------
// COURSE → CAREERS
// ---------------------------------------------------------------------------

/**
 * Careers reachable from a given course, ranked by relevance.
 * Signals:
 *   1. Course's listed career prospects vs career names (strongest signal)
 *   2. Career.relatedFields vs course.field
 *   3. Course title/description keywords vs career name/skills
 *   4. Course skills/syllabus vs career keySkills
 */
export function getCareersForCourse(course: MapCourse, careers: DbCareer[], limit = 8): CareerLink[] {
  const links: CareerLink[] = []

  const courseTerms = [
    ...aliasExpand(course.title),
    ...tokens(course.field || ""),
    ...tokens(course.description).slice(0, 40),
  ]
  const courseSkills = [...course.skills, ...course.syllabus]
  const prospects = course.careerProspects

  for (const career of careers) {
    let relevance = 0
    const reasons: string[] = []

    // 1. Prospect title match (0–45) — precise distinctive matching so a
    //    generic word like "engineer" never creates a false link.
    if (prospects.length > 0) {
      const careerNameAliases = aliasExpand(career.name)
      const prospectHits = prospects.filter(
        (p) =>
          careerNameAliases.some((alias) => distinctiveMatch(alias, p)) ||
          aliasExpand(p).some((pa) => distinctiveMatch(pa, career.name))
      )
      if (prospectHits.length > 0) {
        relevance += 45
        reasons.push(`Listed as a direct career outcome of this course (${prospectHits[0]})`)
      } else if (
        prospects.some((p) =>
          distinctiveTokens(p).some((w) =>
            distinctiveTokens(career.name).some(
              (cw) => w === cw || (w.length > 4 && cw.length > 4 && (w.includes(cw) || cw.includes(w)))
            )
          ))
      ) {
        relevance += 20
        reasons.push(`Related to this course's outcome: ${prospects[0]}`)
      }
    }

    // 2. Field match (0–30)
    if (course.field && career.relatedFields.some((rf) => fieldsMatch(course.field, rf))) {
      relevance += 30
      reasons.push(`This course's field (${course.field}) is a core pathway for this career`)
    } else if (
      course.field &&
      career.relatedFields.some((rf) => aliasExpand(rf).some((a) => fuzzyMatch(a, course.field!)))
    ) {
      relevance += 18
      reasons.push(`Closely related field: ${career.relatedFields[0]}`)
    }

    // 3. Title/description keyword overlap (0–15)
    const careerTerms = [...aliasExpand(career.name), ...career.keySkills.slice(0, 8)]
    const keywordHits = courseTerms.filter((ct) =>
      careerTerms.some((cterm) => fuzzyMatch(cterm, ct))
    )
    if (keywordHits.length > 0) {
      relevance += Math.min(15, 5 + keywordHits.length * 4)
      reasons.push(`Course content connects to ${career.name} skills`)
    }

    // 4. Skills overlap (0–10)
    if (courseSkills.length > 0) {
      const skillHits = career.keySkills.filter((ks) =>
        courseSkills.some((cs) => fuzzyMatch(cs, ks))
      )
      if (skillHits.length > 0) {
        relevance += Math.min(10, 3 + skillHits.length)
        reasons.push(`Teaches key career skills: ${skillHits.slice(0, 3).join(", ")}`)
      }
    }

    if (relevance >= 25 && reasons.length > 0) {
      links.push({
        career: {
          id: career.id,
          name: career.name,
          slug: career.slug,
          category: career.category,
          avgSalary: career.avgSalary,
          outlook: career.outlook,
          keySkills: career.keySkills.slice(0, 6),
          isEmerging: isEmergingCareer(career),
        },
        relevance: Math.min(100, relevance),
        reason: reasons[0],
        pathwayNote: pathwayNoteFor(career, course.level),
      })
    }
  }

  return links.sort((a, b) => b.relevance - a.relevance).slice(0, limit)
}

// ---------------------------------------------------------------------------
// CAREER → COURSES
// ---------------------------------------------------------------------------

/**
 * Courses that can lead to a given career, ranked by relevance.
 * Signals:
 *   1. Course field vs career.relatedFields
 *   2. Course career prospects mentioning the career
 *   3. Level appropriateness vs the career's education path
 *   4. Skills/syllabus overlap with career keySkills
 */
export function getCoursesForCareer(career: DbCareer, courses: MapCourse[], limit = 8): CourseLink[] {
  const links: CourseLink[] = []
  const careerAliases = aliasExpand(career.name)
  const eduText = [...career.educationPath, career.description, career.summary].join(" · ")

  const wantsUg = /bachelor|\bb\.?tech\b|\bb\.?sc\b|\bba\b|\bbba\b|\bmbbs\b|\bundergraduate\b|\bug\b|\bllb\b|\bb\.?com\b|\bb\.?arch\b/i.test(eduText)
  const wantsPg = /master|\bm\.?tech\b|\bm\.?sc\b|\bms\b|\bmba\b|\bpg\b|postgraduate|\bmd\b/i.test(eduText)
  const wantsDiploma = /diploma/i.test(eduText)

  for (const course of courses) {
    let relevance = 0
    const reasons: string[] = []

    // 1. Field match (0–35)
    if (course.field && career.relatedFields.some((rf) => fieldsMatch(course.field, rf))) {
      relevance += 35
      reasons.push(`Core field for ${career.name} (${course.field})`)
    } else if (
      course.field &&
      career.relatedFields.some((rf) => aliasExpand(rf).some((a) => fuzzyMatch(a, course.field!)))
    ) {
      relevance += 20
      reasons.push(`Related field for ${career.name}`)
    }

    // 2. Course prospect mentions career (0–30) — distinctive matching
    const prospectHit = course.careerProspects.find(
      (p) =>
        careerAliases.some((a) => distinctiveMatch(a, p)) ||
        aliasExpand(p).some((pa) => distinctiveMatch(pa, career.name))
    )
    if (prospectHit) {
      relevance += 30
      reasons.push(`Graduates become ${prospectHit}`)
    }

    // 3. Level appropriateness (0–20)
    const level = course.level.toUpperCase()
    const levelOk =
      (wantsUg && level === "UG") ||
      (wantsPg && level === "PG") ||
      (wantsDiploma && level === "DIPLOMA") ||
      level === "PROFESSIONAL" ||
      (level === "PG" && wantsUg) // PG always builds on UG
    if (levelOk) {
      relevance += 20
      if (level === "UG" && wantsUg) reasons.push("Undergraduate entry level for this career")
      if (level === "PG" && wantsPg) reasons.push("Postgraduate specialisation for this career")
    }

    // 4. Skills overlap (0–15)
    const courseSkills = [...course.skills, ...course.syllabus]
    const skillHits = career.keySkills.filter((ks) =>
      courseSkills.some((cs) => fuzzyMatch(cs, ks))
    )
    if (skillHits.length > 0) {
      relevance += Math.min(15, 4 + skillHits.length * 2)
      reasons.push(`Covers key skills: ${skillHits.slice(0, 3).join(", ")}`)
    }

    if (relevance >= 30 && reasons.length > 0) {
      links.push({
        course: {
          id: course.id,
          title: course.title,
          level: course.level,
          field: course.field,
          duration: course.duration,
          avgFees: course.avgFees,
          country: course.country ?? null,
        },
        relevance: Math.min(100, relevance),
        reason: reasons[0],
        pathwayNote: pathwayNoteFor(career, course.level),
      })
    }
  }

  return links.sort((a, b) => b.relevance - a.relevance).slice(0, limit)
}
