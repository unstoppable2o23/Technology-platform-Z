import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { recommendCourses, type AssessmentAnswers } from "@/lib/course-finder"
import { getCareersForCourse } from "@/lib/course-career-map"
import { toDbCareer } from "@/lib/career-types"
import { isEmergingCareer } from "@/lib/career-matcher"
import { getRecommendationConfig } from "@/lib/recommendation-config"
import { parseCourseRich } from "@/lib/course-parse"

/**
 * AI Course Finder — POST /api/courses/finder
 *
 * Takes a student's assessment answers and returns the top 10 recommended
 * courses with compatibility scores, reasons, score breakdowns AND the
 * careers available after each course — drawn from the COMPLETE Career
 * Library (140+ careers) via the two-way course↔career mapping engine.
 *
 * No external AI APIs — pure rule-based weighted scoring against the complete
 * course and career databases. New courses/careers added by admins are
 * included automatically.
 */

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

    const config = await getRecommendationConfig()

    // Fetch all courses — the full database participates
    const rawCourses = (await db.course.findMany({
      include: { country: true },
      take: 2000,
    })) as unknown as Array<Record<string, unknown> & {
      id: string; title: string; level: string; field: string | null
      description: string; duration: string | null; mode: string | null
      eligibility: string | null; avgFees: string | null
      careerProspects: string | null
      country: { id: string; name: string; code: string; flagEmoji: string | null } | null
    }>

    const courses = rawCourses.map((c) => {
      const rich = parseCourseRich(c.careerProspects)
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
        country: c.country
          ? { name: c.country.name, code: c.country.code }
          : null,
      }
    })

    const recommendations = recommendCourses(courses, answers, 10, config.courseFinder)

    // Attach careers for each recommended course (COURSE → CAREERS direction)
    const careers = (await db.career.findMany({
      where: { isPublished: true },
    })).map(toDbCareer)

    const recommendationsWithCareers = recommendations.map((course) => ({
      ...course,
      linkedCareers: getCareersForCourse(
        {
          id: course.id,
          title: course.title,
          level: course.level,
          field: course.field,
          description: course.description,
          duration: course.duration,
          mode: course.mode,
          eligibility: course.eligibility,
          avgFees: course.avgFees,
          skills: course.skills,
          syllabus: course.syllabus,
          certifications: course.certifications,
          careerProspects: course.careerProspects,
          country: course.country,
        },
        careers,
        8
      ),
    }))

    return NextResponse.json({
      recommendations: recommendationsWithCareers,
      totalCoursesScanned: courses.length,
      totalCareersConsidered: careers.length,
      totalEmergingCareers: careers.filter((c) => isEmergingCareer(c)).length,
      answers,
    })
  } catch (e) {
    console.error("Course finder error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to generate recommendations", detail: msg.substring(0, 300) },
      { status: 500 }
    )
  }
}
