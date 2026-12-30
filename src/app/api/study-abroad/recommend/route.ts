import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Study Abroad Smart Matches — POST /api/study-abroad/recommend
 *
 * Scores universities (0-100) against the caller's StudentProfile with fixed
 * weights:
 *   - Academic readiness   30%
 *   - Career & course fit  25%
 *   - Budget fit           15%
 *   - Country preference   10%
 *   - Admission likelihood 10%
 *   - Learning preference  10%
 *
 * Missing profile components are treated as NEUTRAL (0.5) — never penalised.
 * Tiering is by admission-likelihood thirds of the scored set:
 *   bottom third (+ decent fit) -> "Ambitious" (reach)
 *   middle third                -> "Target" (solid fit)
 *   top third                   -> "Safer" (higher admission likelihood)
 */

const DISCLAIMER = "Indicative only — not an admission guarantee."

// ---------------------------------------------------------------------------
// Parsing helpers
// ---------------------------------------------------------------------------

function parseStrArr(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

/** Parse "7%", "Approximately 45 percent", "12" -> number (0-100) or null. */
function parsePct(value: string | null | undefined): number | null {
  if (!value) return null
  const withPct = value.match(/(\d+(?:\.\d+)?)\s*%/)
  if (withPct) return Number(withPct[1])
  const bare = value.match(/(\d+(?:\.\d+)?)/)
  if (bare) {
    const n = Number(bare[1])
    if (n > 0 && n <= 100) return n
  }
  return null
}

/**
 * Parse a tuitionFeeRange string into a midpoint in INR lakhs, using the same
 * crude unit conversion as the public /api/universities budget filter
 * (numbers >= 100 are assumed to be in a larger unit and divided by 10).
 */
function parseTuitionLakhs(range: string | null | undefined): number | null {
  if (!range) return null
  const nums = range.match(/(\d+(?:\.\d+)?)/g)?.map(Number)
  if (!nums || nums.length === 0) return null
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const mid = (min + max) / 2
  return mid >= 100 ? mid / 10 : mid
}

/** Map a budget preference bucket to its midpoint in lakhs. */
function budgetPreferenceLakhs(pref: string | null | undefined): number | null {
  if (!pref) return null
  const map: Record<string, number> = {
    "under-5L": 2.5,
    "5-10L": 7.5,
    "10-20L": 15,
    "20L+": 30,
  }
  return map[pref.trim()] ?? null
}

/** Best-effort parse of a free-form budget total into lakhs. */
function budgetTotalLakhs(total: string | null | undefined): number | null {
  if (!total) return null
  const nums = total.match(/(\d+(?:\.\d+)?)/g)?.map(Number)
  if (!nums || nums.length === 0) return null
  const first = nums[0]
  if (/lakh|lac|\bl\b/i.test(total)) return first
  if (first >= 100000) return first / 100000
  if (first <= 100) return first
  return null
}

/** Strength of an academic record (0-1) from GPA / percentage strings. */
function gpaStrength(v: string | null | undefined): number | null {
  if (!v) return null
  const m = v.match(/(\d+(?:\.\d+)?)/)
  if (!m) return null
  const n = Number(m[1])
  if (/%|percent/i.test(v) || n > 10) {
    // Percentage (e.g. 85%)
    if (n > 100) return null
    if (n >= 90) return 1
    if (n >= 80) return 0.85
    if (n >= 70) return 0.7
    if (n >= 60) return 0.55
    return 0.4
  }
  if (n <= 4) {
    // 4-point GPA scale
    if (n >= 3.7) return 1
    if (n >= 3.3) return 0.85
    if (n >= 2.8) return 0.7
    if (n >= 2.5) return 0.55
    return 0.4
  }
  if (n <= 10) {
    // 10-point CGPA scale
    if (n >= 9) return 1
    if (n >= 8) return 0.85
    if (n >= 7) return 0.7
    if (n >= 6) return 0.55
    return 0.4
  }
  return null
}

function gradeStrength(v: string | null | undefined): number | null {
  if (!v) return null
  const s = v.toLowerCase()
  if (/\bpg\b|postgraduate|master|working/.test(s)) return 0.85
  if (/\bug\b|undergrad|college|bachelor/.test(s)) return 0.75
  if (/12/.test(s)) return 0.65
  if (/11/.test(s)) return 0.55
  if (/gap/.test(s)) return 0.55
  if (/10/.test(s)) return 0.45
  return 0.5
}

function backgroundStrength(v: string | null | undefined): number | null {
  if (!v) return null
  const s = v.toLowerCase()
  if (/phd|doctoral/.test(s)) return 0.9
  if (/postgrad|m\.|master/.test(s)) return 0.85
  if (/undergrad|b\.|btech|b\.tech|bachelor|12/.test(s)) return 0.75
  if (/10/.test(s)) return 0.45
  return 0.6
}

function degreeStrength(v: string | null | undefined): number | null {
  if (!v) return null
  const s = v.toLowerCase().replace(/\s+/g, "")
  if (/^(m\.|mtech|mba|msc|mcom|llm|md|ms\b)/.test(s)) return 0.85
  if (/^(b\.|btech|bcom|bsc|ba\b|llb|mbbs|be\b)/.test(s)) return 0.75
  return 0.7
}

/** University selectivity 0-1 (1 = extremely selective). */
function selectivity(
  acceptanceRate: string | null,
  admissionRequirements: string | null
): { value: number; inferred: boolean } {
  const pct = parsePct(acceptanceRate)
  if (pct != null) {
    return { value: Math.min(1, Math.max(0, (100 - pct) / 100)), inferred: false }
  }
  const text = (admissionRequirements || "").toLowerCase()
  if (/highly competitive|extremely competitive|very selective|top-ranked|world-leading/.test(text))
    return { value: 0.8, inferred: true }
  if (/competitive|selective|merit-based/.test(text))
    return { value: 0.65, inferred: true }
  return { value: 0.5, inferred: false }
}

const LEARNING_KEYWORDS: { pattern: RegExp; keywords: string[] }[] = [
  { pattern: /online/i, keywords: ["online", "distance", "virtual", "e-learning"] },
  { pattern: /self-paced/i, keywords: ["self-paced", "online", "distance", "part-time", "part time"] },
  { pattern: /hybrid/i, keywords: ["hybrid", "part-time", "part time"] },
  { pattern: /live instructor|instructor-led/i, keywords: ["full-time", "full time", "campus", "classroom", "instructor"] },
  { pattern: /offline|classroom/i, keywords: ["full-time", "full time", "campus", "classroom", "on-campus", "regular"] },
  { pattern: /professional certification|certification/i, keywords: ["certificate", "certification", "diploma", "pg diploma"] },
  { pattern: /university degree|degree/i, keywords: ["degree", "bachelor", "master", "ug", "pg", "doctoral", "phd"] },
  { pattern: /full-time|full time/i, keywords: ["full-time", "full time"] },
  { pattern: /part-time|part time/i, keywords: ["part-time", "part time"] },
  { pattern: /internship/i, keywords: ["internship", "co-op", "placement"] },
  { pattern: /remote/i, keywords: ["remote", "online", "virtual"] },
  { pattern: /on-site/i, keywords: ["campus", "on-campus", "classroom", "full-time"] },
  { pattern: /freelance|self-employed|contract/i, keywords: ["professional", "executive"] },
  { pattern: /flexible/i, keywords: [] },
]

function keywordScoreFor(value: string, haystack: string): number | null {
  if (/no preference/i.test(value)) return 0.5
  const entry = LEARNING_KEYWORDS.find((e) => e.pattern.test(value))
  if (!entry) return 0.5
  if (entry.keywords.length === 0) return 0.5
  return entry.keywords.some((kw) => haystack.includes(kw)) ? 1 : 0.4
}

/** Learning-preference score; null/empty arrays are neutral 0.5 (never penalised). */
function learningScore(
  profileArrs: (string | null)[],
  haystack: string
): number | null {
  const present = profileArrs.filter((v) => v && parseStrArr(v).length > 0)
  if (present.length === 0) return null // no preference data -> neutral
  const perArray = present.map((v) => {
    const items = parseStrArr(v)
    if (items.length === 0) return 0.5
    if (!haystack) return 0.5 // no university data -> cannot verify, neutral
    const scores = items.map((it) => keywordScoreFor(it, haystack) ?? 0.5)
    return scores.reduce((a, b) => a + b, 0) / scores.length
  })
  return perArray.reduce((a, b) => a + b, 0) / perArray.length
}

function hasText(v: string | null | undefined): boolean {
  return !!(v && v.trim() && v.trim() !== "[]")
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

type ScoredMatch = {
  universityId: string
  name: string
  country: { name: string; code: string; flagEmoji: string | null }
  city: string | null
  score: number
  tier: string
  rationale: string[]
  tuitionFeeRange: string | null
  acceptanceRate: string | null
}

export async function POST(req: Request) {
  const denied = await guardModuleApi("study_abroad")
  if (denied) return denied
  try {
    const user = await requireUser()

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
    })

    // Empty / missing profile check — any scoring-relevant field counts.
    const profileHasData =
      !!profile &&
      (hasText(profile.gpaOrScores) ||
        hasText(profile.currentGrade) ||
        hasText(profile.educationBoard) ||
        hasText(profile.academicBackground) ||
        hasText(profile.degree) ||
        hasText(profile.targetLevel) ||
        hasText(profile.intendedField) ||
        hasText(profile.careerFields) ||
        hasText(profile.careerMotivations) ||
        hasText(profile.interests) ||
        hasText(profile.targetCountries) ||
        hasText(profile.studyDestination) ||
        hasText(profile.budgetTotal) ||
        hasText(profile.budgetPreference) ||
        hasText(profile.examsPlanned) ||
        hasText(profile.preferredLearningModes) ||
        hasText(profile.preferredEmploymentTypes) ||
        hasText(profile.preferredWorkArrangements))

    if (!profile || !profileHasData) {
      return NextResponse.json({
        matches: [],
        profileUsed: false,
        reason: "Complete your profile to get personalized matches",
        disclaimer: DISCLAIMER,
      })
    }

    // Score up to 400 universities ordered by qsRanking nulls-last.
    const cap = 400
    const ranked = await db.university.findMany({
      where: { qsRanking: { not: null } },
      include: { country: true },
      orderBy: { qsRanking: "asc" },
      take: cap,
    })
    let universities = ranked
    if (ranked.length < cap) {
      const fill = await db.university.findMany({
        where: { qsRanking: null },
        include: { country: true },
        orderBy: { name: "asc" },
        take: cap - ranked.length,
      })
      universities = [...ranked, ...fill]
    }

    // --- Profile inputs ---
    const gpa = gpaStrength(profile.gpaOrScores)
    const grade = gradeStrength(profile.currentGrade)
    const bg = backgroundStrength(profile.academicBackground)
    const deg = degreeStrength(profile.degree)

    const readinessParts = [gpa, grade, bg, deg].filter(
      (v): v is number => v != null
    )
    const readinessMissing = readinessParts.length === 0
    let readiness = readinessMissing
      ? 0.5
      : readinessParts.reduce((a, b) => a + b, 0) / readinessParts.length
    // Rigorous boards give a small readiness nudge (never a penalty).
    if (profile.educationBoard && /ib|cambridge|icse|cbse/i.test(profile.educationBoard)) {
      readiness = Math.min(1, readiness + 0.05)
    }

    const careerTokens = [
      ...(profile.intendedField ? [profile.intendedField] : []),
      ...parseStrArr(profile.careerFields),
      ...parseStrArr(profile.interests),
    ]
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 3)

    const budgetLakhs =
      budgetPreferenceLakhs(profile.budgetPreference) ??
      budgetTotalLakhs(profile.budgetTotal)

    const targetCountries = parseStrArr(profile.targetCountries).map((c) =>
      c.trim().toLowerCase()
    )
    const studyDestination = (profile.studyDestination || "").trim()

    const prefs = [
      profile.preferredLearningModes,
      profile.preferredEmploymentTypes,
      profile.preferredWorkArrangements,
    ]

    // --- Score every university ---
    type Scored = {
      uni: (typeof universities)[number]
      rationale: string[]
      likelihood: number
      total: number
    }
    const scored: Scored[] = []

    for (const uni of universities) {
      const sel = selectivity(uni.acceptanceRate, uni.admissionRequirements)

      // 1. Academic readiness (30%)
      let academic: number
      if (readinessMissing && sel.inferred && sel.value === 0.5) {
        academic = 0.5
      } else {
        academic = Math.max(0.1, Math.min(1, 1 - Math.abs(readiness - sel.value)))
      }

      // 2. Career & course match (25%)
      const haystack = [
        uni.popularCourses,
        uni.degreesOffered,
        uni.specializations,
      ]
        .map((v) => parseStrArr(v).join(" ").toLowerCase())
        .join(" ")
      let career: number
      const matchedTokens: string[] = []
      if (careerTokens.length === 0) {
        career = 0.5
      } else if (!haystack) {
        career = 0.4
      } else {
        for (const t of careerTokens) {
          if (haystack.includes(t)) matchedTokens.push(t)
        }
        const ratio = matchedTokens.length / careerTokens.length
        if (ratio >= 0.5) career = 1
        else if (ratio >= 0.25) career = 0.8
        else if (ratio >= 0.1) career = 0.55
        else if (ratio > 0) career = 0.35
        else career = 0.15
      }

      // 3. Budget fit (15%)
      const tuition = parseTuitionLakhs(uni.tuitionFeeRange)
      let budgetFit: number
      if (tuition == null || budgetLakhs == null) {
        budgetFit = 0.5
      } else {
        const ratio = tuition / budgetLakhs
        if (ratio <= 0.6) budgetFit = 1
        else if (ratio <= 1) budgetFit = 0.85
        else if (ratio <= 1.5) budgetFit = 0.5
        else if (ratio <= 2) budgetFit = 0.3
        else budgetFit = 0.1
      }

      // 4. Country preference (10%)
      const codeLower = (uni.country?.code || "").toLowerCase()
      const nameLower = (uni.country?.name || "").toLowerCase()
      const targetScore = targetCountries.length
        ? targetCountries.some(
            (t) =>
              nameLower.includes(t) ||
              t.includes(nameLower) ||
              codeLower === t
          )
          ? 1
          : 0.25
        : 0.5
      let destScore = 0.5
      if (/^india$/i.test(studyDestination)) destScore = codeLower === "in" ? 1 : 0.3
      else if (/^abroad$/i.test(studyDestination)) destScore = codeLower !== "in" ? 1 : 0.3
      const countryScore = (targetScore + destScore) / 2

      // 5. Admission likelihood (10%)
      const pct = parsePct(uni.acceptanceRate)
      const likelihood = pct != null ? Math.min(1, pct / 100) : 0.5

      // 6. Learning preference (10%)
      const prefHaystack =
        [uni.degreesOffered, uni.intakes]
          .map((v) => parseStrArr(v).join(" ").toLowerCase())
          .filter(Boolean)
          .join(" ") +
        ` ${uni.type || ""}`.toLowerCase()
      const learning = learningScore(prefs, prefHaystack) ?? 0.5

      const total =
        0.3 * academic +
        0.25 * career +
        0.15 * budgetFit +
        0.1 * countryScore +
        0.1 * likelihood +
        0.1 * learning

      // --- Rationale (concrete factors) ---
      const rationale: string[] = []
      if (matchedTokens.length > 0) {
        rationale.push(
          `Programs align with your interests (${matchedTokens.slice(0, 3).join(", ")})`
        )
      } else if (careerTokens.length > 0 && !haystack) {
        rationale.push("Course list unavailable — verify programs on the university site")
      }
      if (pct != null) {
        if (gpa != null) {
          rationale.push(
            `Your academic record vs ${pct}% acceptance rate — ${
              likelihood >= 0.5 ? "realistic" : "competitive"
            } admission odds`
          )
        } else {
          rationale.push(`Acceptance rate ${pct}%`)
        }
      } else if (sel.inferred) {
        rationale.push("Admission requirements indicate a competitive intake")
      }
      if (tuition != null && budgetLakhs != null) {
        rationale.push(
          tuition <= budgetLakhs
            ? `Tuition ${uni.tuitionFeeRange} fits your budget`
            : `Tuition ${uni.tuitionFeeRange} is above your stated budget`
        )
      }
      if (targetScore === 1) {
        rationale.push(`${uni.country?.name || "Country"} is on your target list`)
      } else if (destScore === 1) {
        rationale.push(
          /^india$/i.test(studyDestination)
            ? "Matches your India study preference"
            : "Matches your abroad study preference"
        )
      }
      if (rationale.length === 0) {
        rationale.push("General fit based on your profile signals")
      }

      scored.push({
        uni,
        rationale: rationale.slice(0, 4),
        likelihood,
        total,
      })
    }

    // --- Tier by admission-likelihood thirds of the scored set ---
    const byLikelihood = [...scored].sort((a, b) => a.likelihood - b.likelihood)
    const n = byLikelihood.length
    const thirdCount = n >= 3 ? Math.floor(n / 3) : 0
    const tierOf = new Map<Scored, string>()
    byLikelihood.forEach((s, idx) => {
      if (thirdCount > 0 && idx < thirdCount) tierOf.set(s, "Ambitious")
      else if (thirdCount > 0 && idx >= n - thirdCount) tierOf.set(s, "Safer")
      else tierOf.set(s, "Target")
    })

    const DECENT_FIT = 45 // below neutral (50) — not a decent fit
    const matches: ScoredMatch[] = scored
      .filter((s) => {
        const tier = tierOf.get(s)!
        if (tier === "Ambitious" && s.total < DECENT_FIT) return false
        return true
      })
      .map((s) => ({
        universityId: s.uni.id,
        name: s.uni.name,
        country: {
          name: s.uni.country?.name || "",
          code: s.uni.country?.code || "",
          flagEmoji: s.uni.country?.flagEmoji ?? null,
        },
        city: s.uni.city,
        score: Math.round(s.total),
        tier: tierOf.get(s)!,
        rationale: s.rationale,
        tuitionFeeRange: s.uni.tuitionFeeRange,
        acceptanceRate: s.uni.acceptanceRate,
      }))
      .sort((a, b) => b.score - a.score)

    return NextResponse.json({
      matches,
      profileUsed: true,
      disclaimer: DISCLAIMER,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    console.error("Study abroad recommend error:", e)
    return NextResponse.json(
      { error: "Failed to compute recommendations" },
      { status: 500 }
    )
  }
}
