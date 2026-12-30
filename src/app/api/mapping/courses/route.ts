import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getCoursesForCareer } from "@/lib/course-career-map"
import { toDbCareer } from "@/lib/career-types"
import { toParsedCourse } from "@/lib/course-parse"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Two-way Course↔Career mapping — CAREER → COURSES direction.
 *
 * GET /api/mapping/courses?careerId=<id>&limit=8
 * GET /api/mapping/courses?careerSlug=<slug>&limit=8
 *
 * Returns the courses that can lead to a given career, with relevance
 * scores, reasons and pathway notes. Works for every career in the Career
 * Library — new careers are linked automatically the moment they are added.
 */
export async function GET(req: Request) {
  const denied = await guardModuleApi("course_explorer")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const careerId = searchParams.get("careerId")?.trim()
    const careerSlug = searchParams.get("careerSlug")?.trim()
    const limit = Math.min(16, Math.max(1, Number(searchParams.get("limit")) || 8))

    if (!careerId && !careerSlug) {
      return NextResponse.json(
        { error: "Provide careerId or careerSlug" },
        { status: 400 }
      )
    }

    const rawCareer = careerId
      ? await db.career.findUnique({ where: { id: careerId } })
      : await db.career.findUnique({ where: { slug: careerSlug! } })

    if (!rawCareer) {
      return NextResponse.json({ error: "Career not found" }, { status: 404 })
    }
    const career = toDbCareer(rawCareer)

    const courses = (await db.course.findMany({ take: 2000 })).map(toParsedCourse)
    const links = getCoursesForCareer(career, courses, limit)

    return NextResponse.json({
      career: {
        id: career.id,
        name: career.name,
        slug: career.slug,
        category: career.category,
      },
      courses: links,
      totalCoursesConsidered: courses.length,
    })
  } catch (e) {
    console.error("Mapping courses-for-career error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to map courses for career", detail: msg.substring(0, 300) },
      { status: 500 }
    )
  }
}
