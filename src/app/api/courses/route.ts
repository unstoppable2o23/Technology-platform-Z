import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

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

/**
 * careerProspects can be stored in two formats:
 *  - Legacy: a JSON array of strings (e.g. ["AI Engineer", "Data Scientist"])
 *  - Emerging: a JSON object { jobs, skills, syllabus, certifications }
 * This helper normalises both into a consistent shape for the frontend.
 */
function parseRich(value: string | null | undefined): {
  careerProspects: string[]
  skills: string[]
  syllabus: string[]
  certifications: string[]
} {
  const empty = { careerProspects: [] as string[], skills: [] as string[], syllabus: [] as string[], certifications: [] as string[] }
  if (!value) return empty
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) {
      return { ...empty, careerProspects: parsed.map(String) }
    }
    if (typeof parsed === "object" && parsed !== null) {
      return {
        careerProspects: Array.isArray(parsed.jobs) ? parsed.jobs.map(String) : Array.isArray(parsed.careerProspects) ? parsed.careerProspects.map(String) : [],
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

// GET /api/courses
// Query params: level, field, category, countryId, q (search title/description)
// Returns courses with country relation included; rich career data parsed.
export async function GET(req: Request) {
  const denied = await guardModuleApi("course_explorer")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const level = searchParams.get("level")?.trim()
    const field = searchParams.get("field")?.trim()
    const category = searchParams.get("category")?.trim()
    const countryId = searchParams.get("countryId")?.trim()
    const q = searchParams.get("q")?.trim()

    const where: {
      level?: string
      field?: string
      countryId?: string
      OR?: Array<{ title?: { contains: string }; description?: { contains: string } }>
    } = {}

    if (level && level !== "ALL") where.level = level
    // Both "field" and "category" filter on the same column; "category" is
    // used by the new emerging-tech filter chips, "field" by the legacy
    // dropdown. If both are set, category takes precedence.
    const fieldFilter = category || field
    if (fieldFilter && fieldFilter !== "ALL") where.field = fieldFilter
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
      take: 500,
    })) as unknown as (RawCourse & {
      country: {
        id: string
        name: string
        code: string
        flagEmoji: string | null
      } | null
    })[]

    return NextResponse.json(
      courses.map((c) => {
        const rich = parseRich(c.careerProspects)
        return {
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
          careerProspects: rich.careerProspects,
          skills: rich.skills,
          syllabus: rich.syllabus,
          certifications: rich.certifications,
          country: c.country
            ? {
                id: c.country.id,
                name: c.country.name,
                code: c.country.code,
                flagEmoji: c.country.flagEmoji,
              }
            : null,
        }
      })
    )
  } catch (e) {
    console.error("Courses GET error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Failed to load courses", detail: msg.substring(0, 300) },
      { status: 500 }
    )
  }
}
