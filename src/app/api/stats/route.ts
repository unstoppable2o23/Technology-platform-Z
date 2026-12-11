import { NextResponse } from "next/server"
import { db } from "@/lib/db"

// Public: returns aggregate counts for the landing page stats band,
// plus a per-country course/university count map (for the "Where students go"
// section which needs real-time counts instead of the static popularCourses array).
export async function GET() {
  try {
    const [countries, courses, universities, exams, scholarships, tests] =
      await Promise.all([
        db.country.count(),
        db.course.count(),
        db.university.count(),
        db.exam.count(),
        db.scholarship.count(),
        db.psychometricTest.count({ where: { isPublished: true } }),
      ])

    // Per-country counts for the destinations grid on the home page.
    const courseByCountry = await db.course.groupBy({
      by: ["countryId"],
      _count: true,
    })
    const uniByCountry = await db.university.groupBy({
      by: ["countryId"],
      _count: true,
    })
    const courseMap: Record<string, number> = {}
    for (const r of courseByCountry) {
      if (r.countryId) courseMap[r.countryId] = r._count
    }
    const uniMap: Record<string, number> = {}
    for (const r of uniByCountry) {
      if (r.countryId) uniMap[r.countryId] = r._count
    }

    return NextResponse.json({
      countries,
      courses,
      universities,
      exams,
      scholarships,
      tests,
      courseByCountry: courseMap,
      uniByCountry: uniMap,
    })
  } catch (e) {
    console.error("Stats error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to load stats", detail: msg.substring(0, 500) },
      { status: 500 }
    )
  }
}
