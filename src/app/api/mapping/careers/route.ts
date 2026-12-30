import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getCareersForCourse } from "@/lib/course-career-map"
import { toDbCareer } from "@/lib/career-types"
import { toParsedCourse } from "@/lib/course-parse"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Two-way Course↔Career mapping — COURSE → CAREERS direction.
 *
 * GET /api/mapping/careers?courseId=<id>&limit=8
 *
 * Returns the careers available after completing a given course, with
 * relevance scores, reasons and pathway notes (additional qualifications).
 * Works for every course in the database — new courses are linked
 * automatically.
 */
export async function GET(req: Request) {
  const denied = await guardModuleApi("career_match")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const courseId = searchParams.get("courseId")?.trim()
    const courseTitle = searchParams.get("courseTitle")?.trim()
    const limit = Math.min(12, Math.max(1, Number(searchParams.get("limit")) || 8))

    if (!courseId && !courseTitle) {
      return NextResponse.json(
        { error: "Provide courseId or courseTitle" },
        { status: 400 }
      )
    }

    const course = courseId
      ? await db.course.findUnique({ where: { id: courseId } })
      : await db.course.findFirst({ where: { title: { contains: courseTitle! } } })

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 })
    }

    const careers = (await db.career.findMany({
      where: { isPublished: true },
    })).map(toDbCareer)

    const links = getCareersForCourse(toParsedCourse(course), careers, limit)

    return NextResponse.json({
      course: {
        id: course.id,
        title: course.title,
        level: course.level,
        field: course.field,
      },
      careers: links,
      totalCareersConsidered: careers.length,
    })
  } catch (e) {
    console.error("Mapping careers-for-course error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to map careers for course", detail: msg.substring(0, 300) },
      { status: 500 }
    )
  }
}
