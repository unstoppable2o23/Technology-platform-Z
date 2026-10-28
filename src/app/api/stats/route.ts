import { NextResponse } from "next/server"
import { db } from "@/lib/db"

// Public: returns aggregate counts for the landing page stats band.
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

    return NextResponse.json({
      countries,
      courses,
      universities,
      exams,
      scholarships,
      tests,
    })
  } catch (e) {
    console.error("Stats error:", e)
    return NextResponse.json(
      { error: "Failed to load stats" },
      { status: 500 }
    )
  }
}
