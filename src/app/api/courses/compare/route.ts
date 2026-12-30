import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Course comparison — GET /api/courses/compare?ids=id1,id2,id3
 *
 * Returns detailed data for 2–3 courses to display in a side-by-side
 * comparison table.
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
  const denied = await guardModuleApi("course_explorer")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const idsParam = searchParams.get("ids")?.trim() || ""
    const ids = idsParam.split(",").map((id) => id.trim()).filter(Boolean).slice(0, 3)

    if (ids.length < 2) {
      return NextResponse.json(
        { error: "Please select at least 2 courses to compare" },
        { status: 400 },
      )
    }

    const rawCourses = (await db.course.findMany({
      where: { id: { in: ids } },
      include: { country: true },
    })) as unknown as Array<Record<string, unknown> & {
      id: string; title: string; level: string; field: string | null
      description: string; duration: string | null; mode: string | null
      eligibility: string | null; avgFees: string | null
      careerProspects: string | null; country: { id: string; name: string; code: string; flagEmoji: string | null } | null
    }>

    // Preserve the order of the requested IDs
    const ordered = ids.map((id) => rawCourses.find((c) => c.id ===id)).filter(Boolean)

    const results = ordered.map((c) => {
      const rich = parseRich(c!.careerProspects as string | null)
      return {
        id: c!.id,
        title: c!.title,
        level: c!.level,
        field: c!.field,
        description: c!.description,
        duration: c!.duration,
        mode: c!.mode,
        eligibility: c!.eligibility,
        avgFees: c!.avgFees,
        careerProspects: rich.careerProspects,
        skills: rich.skills,
        syllabus: rich.syllabus,
        certifications: rich.certifications,
        country: c!.country ? { name: c!.country.name, code: c!.country.code } : null,
      }
    })

    return NextResponse.json({ courses: results })
  } catch (e) {
    console.error("Course compare error:", e)
    return NextResponse.json(
      { error: "Failed to load comparison data" },
      { status: 500 },
    )
  }
}
