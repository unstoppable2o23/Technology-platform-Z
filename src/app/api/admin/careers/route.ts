import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

function parseArrayField(value: any): string {
  if (value == null || value === "") return "[]"
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === "string") {
    const trimmed = value.trim()
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
      return JSON.stringify([parsed])
    } catch {
      return JSON.stringify(
        trimmed.split(",").map((s) => s.trim()).filter(Boolean)
      )
    }
  }
  return "[]"
}

function parseObjectArrayField(value: any): string {
  // careerPath entries may be strings or {stage, role, description, salary}
  if (value == null || value === "") return "[]"
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === "string") {
    const trimmed = value.trim()
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
      return JSON.stringify([parsed])
    } catch {
      return JSON.stringify(
        trimmed
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => ({ stage: s, role: "", description: "" }))
      )
    }
  }
  return "[]"
}

/**
 * Admin careers — GET / POST
 *
 * GET: full career library (all 140+ records + admin additions).
 * POST: create a career. The new record immediately participates in the
 * Career Predictor, Course Finder and two-way mapping — automatically.
 */
export async function GET() {
  try {
    await requireAdmin()
    const items = await db.career.findMany({ orderBy: { name: "asc" } })
    return NextResponse.json({ items })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin careers GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json()
    if (!body.name || !body.category || !body.summary) {
      return NextResponse.json(
        { error: "Name, category and summary are required" },
        { status: 400 }
      )
    }
    const slug = body.slug ? slugify(String(body.slug)) : slugify(String(body.name))
    const duplicate = await db.career.findFirst({
      where: { OR: [{ slug }, { name: String(body.name) }] },
    })
    if (duplicate) {
      return NextResponse.json(
        { error: `A career with this name/slug already exists (${duplicate.name})` },
        { status: 409 }
      )
    }
    const created = await db.career.create({
      data: {
        name: String(body.name),
        slug,
        category: String(body.category),
        icon: body.icon ? String(body.icon) : null,
        summary: String(body.summary),
        description: body.description ? String(body.description) : String(body.summary),
        workNature: body.workNature ? String(body.workNature) : "—",
        keySkills: parseArrayField(body.keySkills),
        educationPath: parseArrayField(body.educationPath),
        careerPath: parseObjectArrayField(body.careerPath),
        avgSalary: body.avgSalary ? String(body.avgSalary) : null,
        outlook: body.outlook ? String(body.outlook) : null,
        relatedFields: parseArrayField(body.relatedFields),
        relatedExams: body.relatedExams != null ? parseArrayField(body.relatedExams) : null,
        pros: body.pros != null ? parseArrayField(body.pros) : null,
        cons: body.cons != null ? parseArrayField(body.cons) : null,
        isPublished: body.isPublished !== false,
      },
    })
    return NextResponse.json({ item: created }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin careers POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
