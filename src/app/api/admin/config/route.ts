import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"
import {
  DEFAULT_CONFIG,
  getRecommendationConfig,
  invalidateConfigCache,
} from "@/lib/recommendation-config"

/**
 * Admin recommendation rules — GET / PUT /api/admin/config
 *
 * Reads and updates the scoring weights used by the AI Course Finder and
 * Future Career Predictor (stored in SystemConfig, key
 * "recommendation_weights"). Weight changes take effect on the next
 * request — no code changes required.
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
    }

    await db.systemConfig.upsert({
      where: { key: "recommendation_weights" },
      update: { value: JSON.stringify(next) },
      create: { key: "recommendation_weights", value: JSON.stringify(next) },
    })
    invalidateConfigCache()

    return NextResponse.json({ config: next })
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
    await db.systemConfig.deleteMany({ where: { key: "recommendation_weights" } })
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
