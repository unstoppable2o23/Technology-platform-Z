import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

function safeParseArray(value: string | null | undefined): any[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// GET /api/careers             -> list (optional ?category=, &q=)
// GET /api/careers?slug=foo    -> single career by slug
// GET /api/careers?fields=Eng,CS -> careers matching any of these course fields
export async function GET(req: Request) {
  const denied = await guardModuleApi("career_library")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const slug = searchParams.get("slug")?.trim()
    const category = searchParams.get("category")?.trim()
    const q = searchParams.get("q")?.trim()
    const fieldsParam = searchParams.get("fields")?.trim()

    // Single career by slug
    if (slug) {
      const career = await db.career.findUnique({ where: { slug } })
      if (!career) {
        return NextResponse.json(
          { error: "Career not found" },
          { status: 404 }
        )
      }
      return NextResponse.json({
        ...career,
        keySkills: safeParseArray(career.keySkills),
        educationPath: safeParseArray(career.educationPath),
        careerPath: safeParseArray(career.careerPath),
        relatedFields: safeParseArray(career.relatedFields),
        relatedExams: safeParseArray(career.relatedExams),
        pros: safeParseArray(career.pros),
        cons: safeParseArray(career.cons),
      })
    }

    const where: {
      category?: string
      OR?: Array<{ name?: { contains: string }; summary?: { contains: string } }>
    } = {}

    if (category && category !== "all") where.category = category
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { summary: { contains: q } },
      ]
    }

    const careers = await db.career.findMany({
      where,
      orderBy: { name: "asc" },
    })

    // Optional: filter by related course fields (any match)
    let result = careers
    if (fieldsParam) {
      const wantedFields = fieldsParam
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean)
      result = careers.filter((c) => {
        const rf = safeParseArray(c.relatedFields) as string[]
        return rf.some((f) => wantedFields.includes(f))
      })
    }

    return NextResponse.json(
      result.map((c) => ({
        ...c,
        keySkills: safeParseArray(c.keySkills),
        educationPath: safeParseArray(c.educationPath),
        careerPath: safeParseArray(c.careerPath),
        relatedFields: safeParseArray(c.relatedFields),
        relatedExams: safeParseArray(c.relatedExams),
        pros: safeParseArray(c.pros),
        cons: safeParseArray(c.cons),
      }))
    )
  } catch (e) {
    console.error("Careers GET error:", e)
    return NextResponse.json(
      { error: "Failed to load careers" },
      { status: 500 }
    )
  }
}
