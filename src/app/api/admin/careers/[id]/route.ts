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

function parseArrayField(value: any): string | undefined {
  if (value === undefined) return undefined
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

function parseObjectArrayField(value: any): string | undefined {
  if (value === undefined) return undefined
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
 * Admin careers — PATCH / PUT (update) / DELETE by id.
 * Updates flow through the whole platform (Predictor, Finder, mapping)
 * immediately — no code changes needed.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return PATCH(req, { params })
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await req.json()
    const existing = await db.career.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: "Career not found" }, { status: 404 })
    }

    // Slug uniqueness guard (never rename onto another record's slug)
    let slug: string | undefined
    if (body.slug != null && body.slug !== existing.slug) {
      slug = slugify(String(body.slug))
      const clash = await db.career.findUnique({ where: { slug } })
      if (clash) {
        return NextResponse.json({ error: "Slug already in use" }, { status: 409 })
      }
    }

    const updated = await db.career.update({
      where: { id },
      data: {
        name: body.name != null ? String(body.name) : undefined,
        slug,
        category: body.category != null ? String(body.category) : undefined,
        icon: body.icon !== undefined ? (body.icon ? String(body.icon) : null) : undefined,
        summary: body.summary != null ? String(body.summary) : undefined,
        description: body.description != null ? String(body.description) : undefined,
        workNature: body.workNature != null ? String(body.workNature) : undefined,
        keySkills: parseArrayField(body.keySkills),
        educationPath: parseArrayField(body.educationPath),
        careerPath: parseObjectArrayField(body.careerPath),
        avgSalary: body.avgSalary !== undefined ? (body.avgSalary ? String(body.avgSalary) : null) : undefined,
        outlook: body.outlook !== undefined ? (body.outlook ? String(body.outlook) : null) : undefined,
        relatedFields: parseArrayField(body.relatedFields),
        relatedExams: parseArrayField(body.relatedExams),
        pros: parseArrayField(body.pros),
        cons: parseArrayField(body.cons),
        isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : undefined,
      },
    })
    return NextResponse.json({ item: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin careers PATCH:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const existing = await db.career.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: "Career not found" }, { status: 404 })
    }
    // Soft approach: unpublish keeps the library history; hard delete removes.
    if (existing.isPublished) {
      return NextResponse.json(
        { error: "Career is published — unpublish it first (or use force=true to delete permanently)" },
        { status: 409 }
      )
    }
    await db.career.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin careers DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
