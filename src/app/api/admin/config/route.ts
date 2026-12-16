import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"
import {
  DEFAULT_CONFIG,
  getRecommendationConfig,
  invalidateConfigCache,
} from "@/lib/recommendation-config"

/**
 * Admin recommendation rules — GET / PUT / DELETE /api/admin/config
 *
 * Reads and updates the scoring weights used by the AI Course Finder, the
 * Future Career Predictor AND the Conversational Course Search (stored in
 * SystemConfig, keys "recommendation_weights" and "search_synonyms").
 * Weight/synonym changes take effect on the next request — no code changes
 * required.
 */
export async function GET() {
  try {
    await requireAdmin()
    const config = await getRecommendationConfig()
    return NextResponse.json({ config, defaults: DEFAULT_CONFIG })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin config GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

function clampDimension(value: unknown, fallback: number): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0 || n > 100) return fallback
  return Math.round(n * 100) / 100
}

/**
 * Accepts either a JSON array of arrays ([["genai","generative ai"]]) or a
 * line-based format ("genai = generative ai, llm") and returns a clean
 * array of synonym groups.
 */
function parseSynonymInput(raw: unknown): string[][] | null {
  if (raw === undefined || raw === null) return null
  const groups: string[][] = []
  if (Array.isArray(raw)) {
    for (const g of raw) {
      if (Array.isArray(g) && g.length >= 2 && g.every((x) => typeof x === "string" && x.trim())) {
        groups.push(g.map((x) => x.trim().toLowerCase()))
      }
    }
    return groups
  }
  if (typeof raw === "string") {
    for (const line of raw.split("\n")) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith("#")) continue
      const eq = trimmed.split("=")
      if (eq.length >= 2) {
        const head = eq[0].trim().toLowerCase()
        const rest = eq
          .slice(1)
          .join("=")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
        if (head && rest.length > 0) groups.push([head, ...rest])
      } else {
        const comma = trimmed.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
        if (comma.length >= 2) groups.push(comma)
      }
    }
    return groups
  }
  return null
}

export async function PUT(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const current = await getRecommendationConfig()

    const next = {
      careerPredictor: {
        goals: clampDimension((body.careerPredictor?.goals as number) ?? current.careerPredictor.goals, current.careerPredictor.goals),
        interests: clampDimension((body.careerPredictor?.interests as number) ?? current.careerPredictor.interests, current.careerPredictor.interests),
        skills: clampDimension((body.careerPredictor?.skills as number) ?? current.careerPredictor.skills, current.careerPredictor.skills),
        subjects: clampDimension((body.careerPredictor?.subjects as number) ?? current.careerPredictor.subjects, current.careerPredictor.subjects),
        stream: clampDimension((body.careerPredictor?.stream as number) ?? current.careerPredictor.stream, current.careerPredictor.stream),
        education: clampDimension((body.careerPredictor?.education as number) ?? current.careerPredictor.education, current.careerPredictor.education),
      },
      courseFinder: {
        educationLevel: clampDimension((body.courseFinder?.educationLevel as number) ?? current.courseFinder.educationLevel, current.courseFinder.educationLevel),
        fieldInterest: clampDimension((body.courseFinder?.fieldInterest as number) ?? current.courseFinder.fieldInterest, current.courseFinder.fieldInterest),
        skillsAlignment: clampDimension((body.courseFinder?.skillsAlignment as number) ?? current.courseFinder.skillsAlignment, current.courseFinder.skillsAlignment),
        budget: clampDimension((body.courseFinder?.budget as number) ?? current.courseFinder.budget, current.courseFinder.budget),
        duration: clampDimension((body.courseFinder?.duration as number) ?? current.courseFinder.duration, current.courseFinder.duration),
        careerGoal: clampDimension((body.courseFinder?.careerGoal as number) ?? current.courseFinder.careerGoal, current.courseFinder.careerGoal),
        mode: clampDimension((body.courseFinder?.mode as number) ?? current.courseFinder.mode, current.courseFinder.mode),
      },
      // Conversational search relevance weights
      searchWeights: {
        courseName: clampDimension((body.searchWeights?.courseName as number) ?? current.searchWeights.courseName, current.searchWeights.courseName),
        subject: clampDimension((body.searchWeights?.subject as number) ?? current.searchWeights.subject, current.searchWeights.subject),
        interest: clampDimension((body.searchWeights?.interest as number) ?? current.searchWeights.interest, current.searchWeights.interest),
        careerGoal: clampDimension((body.searchWeights?.careerGoal as number) ?? current.searchWeights.careerGoal, current.searchWeights.careerGoal),
        skills: clampDimension((body.searchWeights?.skills as number) ?? current.searchWeights.skills, current.searchWeights.skills),
        categoryQualification: clampDimension((body.searchWeights?.categoryQualification as number) ?? current.searchWeights.categoryQualification, current.searchWeights.categoryQualification),
      },
    }

    await db.systemConfig.upsert({
      where: { key: "recommendation_weights" },
      update: { value: JSON.stringify(next) },
      create: { key: "recommendation_weights", value: JSON.stringify(next) },
    })

    // Admin-defined synonym groups for the conversational search
    const synonymInput = parseSynonymInput(body.searchSynonyms)
    let searchSynonyms = current.searchSynonyms
    if (synonymInput !== null) {
      searchSynonyms = synonymInput
      await db.systemConfig.upsert({
        where: { key: "search_synonyms" },
        update: { value: JSON.stringify(synonymInput) },
        create: { key: "search_synonyms", value: JSON.stringify(synonymInput) },
      })
    }

    invalidateConfigCache()

    return NextResponse.json({ config: { ...next, searchSynonyms } })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin config PUT:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    await requireAdmin()
    await db.systemConfig.deleteMany({
      where: { key: { in: ["recommendation_weights", "search_synonyms"] } },
    })
    invalidateConfigCache()
    return NextResponse.json({ config: DEFAULT_CONFIG, reset: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin config DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
