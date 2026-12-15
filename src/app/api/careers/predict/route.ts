import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { predictCareers, type CareerPredictionInput } from "@/lib/career-predictor"

/**
 * Future Career Predictor — POST /api/careers/predict
 *
 * Takes a student's education, skills, interests, and career goals,
 * then returns the top 5 recommended emerging career paths with
 * compatibility scores, reasons, and linked course recommendations.
 *
 * No external AI APIs — pure rule-based weighted scoring.
 */

function parseRich(value: string | null) {
  const empty = { careerProspects: [] as string[], skills: [] as string[], syllabus: [] as string[], certifications: [] as string[] }
  if (!value) return empty
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return { ...empty, careerProspects: parsed.map(String) }
    if (typeof parsed === "object" && parsed !== null) {
      return {
        careerProspects: Array.isArray(parsed.jobs) ? parsed.jobs.map(String) : [],
        skills: Array.isArray(parsed.skills) ? parsed.skills.map(String) : [],
        syllabus: Array.isArray(parsed.syllabus) ? parsed.syllabus.map(String) : [],
        certifications: Array.isArray(parsed.certifications) ? parsed.certifications.map(String) : [],
      }
    }
    return empty
  } catch {
    return empty
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({} as Record<string, unknown>))
    const input: CareerPredictionInput = {
      currentEducation: String(body.currentEducation || "12th"),
      stream: String(body.stream || "Science"),
      subjects: Array.isArray(body.subjects) ? body.subjects : [],
      skills: Array.isArray(body.skills) ? body.skills : [],
      interests: Array.isArray(body.interests) ? body.interests : [],
      careerGoals: Array.isArray(body.careerGoals) ? body.careerGoals : [],
    }

    // Get predictions
    const predictions = predictCareers(input, 5)

    // For each predicted career, fetch recommended courses from the DB
    const predictionsWithCourses = await Promise.all(
      predictions.map(async (p) => {
        if (p.career.recommendedCourseFields.length === 0) {
          return { ...p, recommendedCourses: [] }
        }
        const rawCourses = (await db.course.findMany({
          where: { field: { in: p.career.recommendedCourseFields } },
          take: 5,
          orderBy: { title: "asc" },
        })) as unknown as Array<Record<string, unknown> & {
          id: string; title: string; level: string; field: string | null
          duration: string | null; avgFees: string | null; careerProspects: string | null
        }>

        const recommendedCourses = rawCourses.map((c) => {
          const rich = parseRich(c.careerProspects as string | null)
          return {
            id: c.id,
            title: c.title,
            level: c.level,
            field: c.field,
            duration: c.duration,
            avgFees: c.avgFees,
            skills: rich.skills,
          }
        })
        return { ...p, recommendedCourses }
      }),
    )

    return NextResponse.json({
      predictions: predictionsWithCourses,
      input,
    })
  } catch (e) {
    console.error("Career predict error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to predict careers", detail: msg.substring(0, 300) },
      { status: 500 },
    )
  }
}
