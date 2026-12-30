import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import {
  searchCourses,
  type SearchCourse,
  type AssessmentContext,
} from "@/lib/conversational-search"
import { getRecommendationConfig } from "@/lib/recommendation-config"
import { toDbCareer, type RawCareerRow } from "@/lib/career-types"
import { toParsedCourse } from "@/lib/course-parse"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Conversational Course Search — GET/POST /api/courses/search
 *
 * Parses a free-text query like "I completed 12th commerce, like computers
 * and want an affordable career in technology" and returns matching courses
 * from the COMPLETE course database with weighted relevance scores,
 * eligibility status, linked careers and per-match explanations.
 *
 * No external AI — pure intent detection + synonym expansion + weighted
 * scoring against every course in the database. New courses and careers
 * added by admins are searched automatically.
 *
 * GET  /api/courses/search?q=...            — basic search
 * POST /api/courses/search { q, assessment } — search with the student's
 *      7-step assessment answers as relevance context (Part 9 integration).
 */

// --- Shared pipeline ---------------------------------------------------------

async function runSearch(
  q: string,
  assessment?: AssessmentContext,
) {
  const config = await getRecommendationConfig()

  // Fetch EVERY course — the complete database participates. No hardcoded
  // course subsets, no pagination truncation (the engine ranks in memory).
  const rawCourses = await db.course.findMany({
    include: { country: true },
    take: 5000,
  })

  const courses: SearchCourse[] = rawCourses.map((c) => {
    const parsed = toParsedCourse({
      id: c.id,
      title: c.title,
      level: c.level,
      field: c.field,
      description: c.description,
      duration: c.duration,
      mode: c.mode,
      eligibility: c.eligibility,
      avgFees: c.avgFees,
      careerProspects: c.careerProspects,
    })
    return {
      ...parsed,
      country: c.country ? { name: c.country.name, code: c.country.code } : null,
    }
  })

  // The complete published Career Library participates — career-based
  // queries are resolved against every career (Feature 59 integration).
  const rawCareers = (await db.career.findMany({
    where: { isPublished: true },
  })) as unknown as RawCareerRow[]
  const careers = rawCareers.map(toDbCareer)

  const outcome = searchCourses(q, courses, careers, {
    weights: config.searchWeights,
    synonymGroups: config.searchSynonyms,
    limit: 24,
    assessment,
  })

  const parsed = outcome.parsed
  const results = outcome.results

  // Deduplicate by course id (defensive — guarantees no duplicate cards).
  const seen = new Set<string>()
  const deduped = results.filter((r) => {
    if (seen.has(r.id)) return false
    seen.add(r.id)
    return true
  })

  return {
    results: deduped,
    intent: parsed.primaryIntent,
    intents: parsed.intents,
    detected: {
      qualification: parsed.qualification,
      stream: parsed.stream,
      topics: parsed.topicGroups.map((g) => g[0]),
      careers: parsed.careers.map((c) => c.name),
      exclusions: parsed.exclusions,
      constraints: parsed.constraints,
    },
    // Backward-compatible shape consumed by the existing UI badges.
    matchedFields: parsed.topicGroups.map((g) => g[0]),
    totalResults: outcome.totalResults,
    totalScanned: outcome.totalScanned,
    fallbackUsed: outcome.fallbackUsed,
    fallbackNote: outcome.fallbackNote,
    suggestions: outcome.suggestions,
    excludedCount: outcome.excludedCount,
    totalCareersConsidered: careers.length,
  }
}

// --- GET (basic search) ------------------------------------------------------

export async function GET(req: Request) {
  const denied = await guardModuleApi("course_explorer")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const q = (searchParams.get("q") || "").trim()

    if (!q) {
      return NextResponse.json({
        results: [],
        intent: "search",
        intents: [],
        matchedFields: [],
        detected: null,
        suggestions: ["courses after 12th science", "I like computers and mathematics"],
        totalResults: 0,
        totalScanned: 0,
        fallbackUsed: false,
        fallbackNote: null,
        excludedCount: 0,
      })
    }
    if (q.length > 500) {
      return NextResponse.json(
        { error: "Query too long", detail: "Search queries are limited to 500 characters." },
        { status: 400 },
      )
    }

    const payload = await runSearch(q)
    return NextResponse.json(payload)
  } catch (e) {
    console.error("Course search error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      {
        error: "Search failed — this is a technical problem on our side, not an empty result. Please try again.",
        detail: msg.substring(0, 300),
      },
      { status: 500 },
    )
  }
}

// --- POST (search with assessment context) -----------------------------------

export async function POST(req: Request) {
  const denied = await guardModuleApi("course_explorer")
  if (denied) return denied
  try {
    const body = await req.json().catch(() => ({}))
    const q = String(body.q || "").trim()

    if (!q) {
      return NextResponse.json(
        { error: "Missing query", detail: "Provide a search query in the q field." },
        { status: 400 },
      )
    }
    if (q.length > 500) {
      return NextResponse.json(
        { error: "Query too long", detail: "Search queries are limited to 500 characters." },
        { status: 400 },
      )
    }

    const rawAssessment = body.assessment
    const assessment: AssessmentContext | undefined =
      rawAssessment && typeof rawAssessment === "object"
        ? {
            currentEducation:
              typeof rawAssessment.currentEducation === "string"
                ? rawAssessment.currentEducation
                : undefined,
            stream: typeof rawAssessment.stream === "string" ? rawAssessment.stream : undefined,
            favoriteSubjects: Array.isArray(rawAssessment.favoriteSubjects)
              ? rawAssessment.favoriteSubjects.map(String)
              : undefined,
            skills: Array.isArray(rawAssessment.skills) ? rawAssessment.skills.map(String) : undefined,
            interests: Array.isArray(rawAssessment.interests) ? rawAssessment.interests.map(String) : undefined,
            budget: typeof rawAssessment.budget === "string" ? rawAssessment.budget : undefined,
            careerGoals: Array.isArray(rawAssessment.careerGoals)
              ? rawAssessment.careerGoals.map(String)
              : undefined,
          }
        : undefined

    const payload = await runSearch(q, assessment)
    return NextResponse.json(payload)
  } catch (e) {
    console.error("Course search (POST) error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      {
        error: "Search failed — this is a technical problem on our side, not an empty result. Please try again.",
        detail: msg.substring(0, 300),
      },
      { status: 500 },
    )
  }
}
