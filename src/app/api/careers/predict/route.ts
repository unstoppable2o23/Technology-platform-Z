import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { predictCareersFromDb, type CareerPredictionInput } from "@/lib/career-matcher"
import { getCoursesForCareer } from "@/lib/course-career-map"
import { toDbCareer } from "@/lib/career-types"
import { getRecommendationConfig } from "@/lib/recommendation-config"
import { toParsedCourse } from "@/lib/course-parse"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Future Career Predictor — POST /api/careers/predict
 *
 * Scores EVERY published career in the Career Library (140+ existing careers
 * plus new emerging/future careers) against the student's education, stream,
 * subjects, skills, interests and career goals — then links each recommended
 * career to real courses from the complete course database.
 *
 * No external AI APIs — pure rule-based weighted scoring, with all matching
 * derived dynamically from the career records themselves. Careers or courses
 * added by administrators are included automatically.
 */

export async function POST(req: Request) {
  const denied = await guardModuleApi("career_predictor")
  if (denied) return denied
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

    const config = await getRecommendationConfig()
    const limit = Math.min(12, Math.max(1, Number(body.limit) || 6))

    // ALL published careers participate — the library is never filtered
    const careers = (await db.career.findMany({
      where: { isPublished: true },
    })).map(toDbCareer)

    const predictions = predictCareersFromDb(careers, input, config.careerPredictor, limit)

    // Link each predicted career to real courses (CAREER → COURSES direction).
    // The full course database participates — links are derived from course
    // fields, listed career prospects, levels and skills at runtime.
    const rawCourses = await db.course.findMany({ take: 2000 })
    const courses = rawCourses.map(toParsedCourse)

    const predictionsWithCourses = predictions.map((p) => {
      const links = getCoursesForCareer(p.career, courses, 8)
      return {
        ...p,
        recommendedCourses: links.map((l) => ({
          id: l.course.id,
          title: l.course.title,
          level: l.course.level,
          field: l.course.field,
          duration: l.course.duration,
          avgFees: l.course.avgFees,
          skills: [],
          relevance: l.relevance,
          reason: l.reason,
          pathwayNote: l.pathwayNote,
        })),
      }
    })

    return NextResponse.json({
      predictions: predictionsWithCourses,
      input,
      meta: {
        careersConsidered: careers.length,
        coursesConsidered: courses.length,
        emergingConsidered: predictions.filter((p) => p.isEmerging).length,
      },
    })
  } catch (e) {
    console.error("Career predict error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to predict careers", detail: msg.substring(0, 300) },
      { status: 500 }
    )
  }
}
