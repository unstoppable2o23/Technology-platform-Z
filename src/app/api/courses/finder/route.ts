import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { recommendCourses, deriveImpliedSkills, type AssessmentAnswers } from "@/lib/course-finder"
import { recommendCareerPaths } from "@/lib/career-path-engine"
import { getCareersForCourse } from "@/lib/course-career-map"
import { toDbCareer } from "@/lib/career-types"
import { isEmergingCareer } from "@/lib/career-matcher"
import { getRecommendationConfig } from "@/lib/recommendation-config"
import { parseCourseRich } from "@/lib/course-parse"
import { guardModuleApi } from "@/lib/tenant/module-guard"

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
  const denied = await guardModuleApi("ai_course_finder")
  if (denied) return denied
  try {
    const body = await req.json().catch(() => ({} as Record<string, unknown>))
    const answers: AssessmentAnswers = {
      currentEducation: String(body.currentEducation || "12th"),
      stream: String(body.stream || "Science"),
      streamSubcategory: typeof body.streamSubcategory === "string" ? body.streamSubcategory : undefined,
      // NEW multidisciplinary fields
      academicBackground: typeof body.academicBackground === "string" ? body.academicBackground : undefined,
      degree: typeof body.degree === "string" ? body.degree : undefined,
      specialization: typeof body.specialization === "string" ? body.specialization : undefined,
      yearOfStudy: typeof body.yearOfStudy === "string" ? body.yearOfStudy : undefined,
      favoriteSubjects: Array.isArray(body.favoriteSubjects) ? body.favoriteSubjects.map(String) : [],
      strongestSubjects: Array.isArray(body.strongestSubjects) ? body.strongestSubjects.map(String) : undefined,
      avoidSubjects: Array.isArray(body.avoidSubjects) ? body.avoidSubjects.map(String) : undefined,
      subjectProficiency:
        body.subjectProficiency && typeof body.subjectProficiency === "object"
          ? body.subjectProficiency as AssessmentAnswers["subjectProficiency"]
          : undefined,
      skills: Array.isArray(body.skills) ? body.skills.map(String) : [],
      skillLevels:
        body.skillLevels && typeof body.skillLevels === "object"
          ? body.skillLevels as AssessmentAnswers["skillLevels"]
          : undefined,
      skillsToDevelop: Array.isArray(body.skillsToDevelop) ? body.skillsToDevelop.map(String) : undefined,
      desiredSkills: Array.isArray(body.desiredSkills) ? body.desiredSkills.map(String) : undefined,
      interests: Array.isArray(body.interests) ? body.interests.map(String) : [],
      topInterests: Array.isArray(body.topInterests) ? body.topInterests.map(String) : undefined,
      careerFields: Array.isArray(body.careerFields) ? body.careerFields.map(String) : undefined,
      budget: String(body.budget || "any"),
      preferredDuration: String(body.preferredDuration || "any"),
      careerGoals: Array.isArray(body.careerGoals) ? body.careerGoals.map(String) : [],
      careerMotivations: Array.isArray(body.careerMotivations) ? body.careerMotivations.map(String) : undefined,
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
      // Most courses store only a job-title array (no structured skills).
      // Derive implied skills from title/field/description so the Skills
      // dimension can score honestly. This is factual inference, not
      // fabrication — "B.Sc in Computer Science" implicitly teaches programming.
      const hasStructuredSkills = rich.skills.length > 0 || rich.syllabus.length > 0
      const implied = hasStructuredSkills ? [] : deriveImpliedSkills({
        title: c.title,
        field: c.field,
        description: c.description,
      })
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
        skills: [...rich.skills, ...implied],
        syllabus: rich.syllabus,
        certifications: rich.certifications,
        country: c.country
          ? { name: c.country.name, code: c.country.code }
          : null,
      }
    })

    // Determine if the request is from a guest (no session)
    // Guests get limited results (3) on the backend too, not just frontend
    let isGuest = true
    try {
      const { getSessionUser } = await import("@/lib/session")
      const user = await getSessionUser()
      if (user) isGuest = false
    } catch {
      // No session = guest
    }
    const recommendationLimit = isGuest ? 3 : 10

    const recommendations = recommendCourses(courses, answers, recommendationLimit, config.courseFinder)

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

    // Generate career path recommendations (multidisciplinary engine).
    // Guests don't get career paths — only logged-in users.
    const careerPaths = isGuest ? { paths: [], totalCareersConsidered: 0 } : recommendCareerPaths(
      {
        academicBackground: answers.academicBackground,
        degree: answers.degree,
        specialization: answers.specialization,
        skills: answers.skills,
        desiredSkills: answers.desiredSkills,
        careerFields: answers.careerFields,
        careerGoals: answers.careerGoals,
        favoriteSubjects: answers.favoriteSubjects,
        interests: answers.interests,
      },
      careers,
      8,
    )

    return NextResponse.json({
      recommendations: recommendationsWithCareers,
      careerPaths: isGuest ? [] : careerPaths.paths,
      totalCoursesScanned: courses.length,
      totalCareersConsidered: careers.length,
      totalEmergingCareers: careers.filter((c) => isEmergingCareer(c)).length,
      totalCareerPaths: careerPaths.paths.length,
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
