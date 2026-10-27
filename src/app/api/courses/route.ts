import { NextResponse } from "next/server"
import { db } from "@/lib/db"

type RawCourse = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  countryId: string | null
  careerProspects: string | null
  eligibility: string | null
  avgFees: string | null
  createdAt: Date
  updatedAt: Date
}

function safeParseArray(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

// GET /api/courses
// Query params: level, field, countryId, q (search title/description)
// Returns courses with country relation included; careerProspects parsed to array.
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const level = searchParams.get("level")?.trim()
    const field = searchParams.get("field")?.trim()
    const countryId = searchParams.get("countryId")?.trim()
    const q = searchParams.get("q")?.trim()

    const where: {
      level?: string
      field?: string
      countryId?: string
      OR?: Array<{ title?: { contains: string }; description?: { contains: string } }>
    } = {}

    if (level && level !== "ALL") where.level = level
    if (field && field !== "ALL") where.field = field
    if (countryId && countryId !== "all") where.countryId = countryId
    if (q) {
      where.OR = [
        { title: { contains: q } },
        { description: { contains: q } },
      ]
    }

    const courses = (await db.course.findMany({
      where,
      include: { country: true },
      orderBy: { title: "asc" },
      take: 100,
    })) as unknown as (RawCourse & {
      country: {
        id: string
        name: string
        code: string
        flagEmoji: string | null
      } | null
    })[]

    return NextResponse.json(
      courses.map((c) => ({
        id: c.id,
        title: c.title,
        level: c.level,
        field: c.field,
        description: c.description,
        duration: c.duration,
        mode: c.mode,
        countryId: c.countryId,
        eligibility: c.eligibility,
        avgFees: c.avgFees,
        careerProspects: safeParseArray(c.careerProspects),
        country: c.country
          ? {
              id: c.country.id,
              name: c.country.name,
              code: c.country.code,
              flagEmoji: c.country.flagEmoji,
            }
          : null,
      }))
    )
  } catch (e) {
    console.error("Courses GET error:", e)
    return NextResponse.json(
      { error: "Failed to load courses" },
      { status: 500 }
    )
  }
}
