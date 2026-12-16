import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { parseConversationalQuery } from "@/lib/course-finder"

/**
 * Conversational keyword search — GET /api/courses/search?q=...
 *
 * Parses a free-text query like "I want to study AI and machine learning"
 * or "affordable online courses in cybersecurity" and returns matching
 * courses. No external AI — pure keyword mapping + Prisma full-text search.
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

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const q = searchParams.get("q")?.trim() || ""

    if (!q) {
      return NextResponse.json({ results: [], intent: "search", matchedFields: [] })
    }

    const parsed = parseConversationalQuery(q)
    const { matchedFields, searchTerms, intent } = parsed

    // Build Prisma where clause
    const where: {
      OR?: Array<Record<string, unknown>>
      field?: { in: string[] }
    } = {}

    // If we matched specific fields, filter by them
    if (matchedFields.length > 0) {
      where.field = { in: matchedFields }
    }

    // Also search by title/description keywords
    if (searchTerms.length > 0) {
      const searchOR = searchTerms.flatMap((term) => [
        { title: { contains: term, mode: "insensitive" as const } },
        { description: { contains: term, mode: "insensitive" as const } },
      ])
      if (matchedFields.length > 0) {
        // Both field match AND keyword search — use OR at top level
        where.OR = [
          { field: { in: matchedFields } },
          ...searchOR,
        ]
        delete where.field
      } else {
        where.OR = searchOR
      }
    }

    const rawCourses = (await db.course.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      include: { country: true },
      orderBy: { title: "asc" },
      take: 50,
    })) as unknown as Array<Record<string, unknown> & {
      id: string; title: string; level: string; field: string | null
      description: string; duration: string | null; mode: string | null
      eligibility: string | null; avgFees: string | null
      careerProspects: string | null; country: { id: string; name: string; code: string; flagEmoji: string | null } | null
    }>

    const results = rawCourses.map((c) => {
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

    // Apply intent-based filtering
    let filtered = results
    if (intent === "budget") {
      filtered = results.filter((c) => {
        const fees = c.avgFees || ""
        const nums = fees.match(/(\d+)/g)
        if (!nums) return false
        const max = Math.max(...nums.map(Number))
        return max <= 10 // under 10 lakhs
      })
    } else if (intent === "online") {
      filtered = results.filter((c) =>
        c.mode && c.mode.toLowerCase().includes("online")
      )
    } else if (intent === "short") {
      filtered = results.filter((c) => {
        const years = c.duration?.match(/(\d+)/)
        if (!years) return false
        return parseInt(years[1]) <= 2
      })
    }

    return NextResponse.json({
      results: filtered,
      intent,
      matchedFields,
      totalResults: filtered.length,
    })
  } catch (e) {
    console.error("Course search error:", e)
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json(
      { error: "Search failed", detail: msg.substring(0, 300) },
      { status: 500 },
    )
  }
}
