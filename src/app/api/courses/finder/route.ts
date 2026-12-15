import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { recommendCourses, type AssessmentAnswers } from "@/lib/course-finder"

/**
 * AI Course Finder — POST /api/courses/finder
 *
 * Takes a student's assessment answers and returns the top 10 recommended
 * courses with compatibility scores, reasons, and score breakdowns.
 *
 * No external AI APIs — pure rule-based weighted scoring against the
 * existing course database.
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
    const answers: AssessmentAnswers = {
      currentEducation: String(body.currentEducation || "12th"),
      stream: String(body.stream || "Science"),
      favoriteSubjects: Array.isArray(body.favoriteSubjects) ? body.favoriteSubjects : [],
      skills: Array.isArray(body.skills) ? body.skills : [],
      interests: Array.isArray(body.interests) ? body.interests : [],
      budget: String(body.budget || "any"),
      preferredDuration: String(body.preferredDuration || "any"),
      careerGoals: Array.isArray(body.careerGoals) ? body.careerGoals : [],
      mode: String(body.mode || "any"),
    }

    // Fetch all courses
    const rawCourses = (await db.course.findMany({
      include: { country: true },
      take: 2000,
    })) as unknown as Array<Record<string, unknown> & {
      id: string; title: string; level: string; field: string | null
      description: string; duration: string | null; mode: string | null
      eligibility: string | null; avgFees: string | null
      careerProspects: string | null; country: { id: string; name: string; code: string; flagEmoji: string | null } | null
    }>

    const courses = rawCourses.map((c) => {
      const rich = parseRich(c.careerProspects as string | null)
      return {
        id: c.id,
        title: c.title,
        level: c.level,
        field: c.field,
        description: c.description,
        duration: c.duration,
        mode: c.mode,
        eligibility: c.eligibility,
        avgFees: c.avgFees,
        careerProspects: rich.careerProspects,
        skills: rich.skills,
        syllabus: rich.syllabus,
        certifications: rich.certifications,
        country: c.country ? { name: c.country.name, code: c.country.code } : null,
      }
    })

    const recommendations = recommendCourses(courses, answers, 10)

    return NextResponse.json({
      recommendations,
      totalCoursesScanned: courses.length,
      answers,
    })
  } catch (e) {
    console.error("Course finder error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to generate recommendations", detail: msg.substring(0, 300) },
      { status: 500 },
    )
  }
}
