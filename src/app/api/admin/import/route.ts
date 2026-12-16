import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

/**
 * Admin bulk import — POST /api/admin/import
 *
 * Upserts careers and/or courses by their natural keys (slug / name for
 * careers, id for courses). Existing records are never duplicated — an
 * incoming record that already exists is updated field-by-field instead
 * (unless updateExisting=false, in which case existing records are skipped).
 *
 * This endpoint is what keeps production in sync when new curated content
 * ships (e.g. the emerging-career additions): it is admin-authenticated and
 * idempotent, so it can be re-run safely.
 */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

function toArray(value: any): string {
  if (value == null || value === "") return "[]"
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
    } catch {
      /* comma-separated fallback */
    }
    return JSON.stringify(value.split(",").map((s) => s.trim()).filter(Boolean))
  }
  return JSON.stringify([])
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const careers: any[] = Array.isArray(body.careers) ? body.careers : []
    const courses: any[] = Array.isArray(body.courses) ? body.courses : []
    const updateExisting = body.updateExisting !== false

    let careersCreated = 0
    let careersUpdated = 0
    let careersSkipped = 0

    for (const c of careers) {
      if (!c?.name || !c?.category || !c?.summary) {
        careersSkipped++
        continue
      }
      const slug = c.slug ? slugify(String(c.slug)) : slugify(String(c.name))
      const payload = {
        name: String(c.name),
        slug,
        category: String(c.category),
        icon: c.icon ? String(c.icon) : null,
        summary: String(c.summary),
        description: c.description ? String(c.description) : String(c.summary),
        workNature: c.workNature ? String(c.workNature) : "—",
        keySkills: toArray(c.keySkills),
        educationPath: toArray(c.educationPath),
        careerPath: Array.isArray(c.careerPath) ? JSON.stringify(c.careerPath) : toArray(c.careerPath),
        avgSalary: c.avgSalary ? String(c.avgSalary) : null,
        outlook: c.outlook ? String(c.outlook) : null,
        relatedFields: toArray(c.relatedFields),
        relatedExams: c.relatedExams != null ? toArray(c.relatedExams) : null,
        pros: c.pros != null ? toArray(c.pros) : null,
        cons: c.cons != null ? toArray(c.cons) : null,
        isPublished: c.isPublished !== false,
      }
      const existing = await db.career.findUnique({ where: { slug } })
      if (!existing) {
        await db.career.create({ data: payload })
        careersCreated++
      } else if (updateExisting) {
        await db.career.update({ where: { id: existing.id }, data: payload })
        careersUpdated++
      } else {
        careersSkipped++
      }
    }

    let coursesCreated = 0
    let coursesUpdated = 0
    let coursesSkipped = 0

    for (const c of courses) {
      if (!c?.id || !c?.title || !c?.level) {
        coursesSkipped++
        continue
      }
      const existing = await db.course.findUnique({ where: { id: String(c.id) } })
      const payload: Record<string, unknown> = {
        title: String(c.title),
        level: String(c.level),
        field: c.field ? String(c.field) : null,
        description: c.description ? String(c.description) : "",
        duration: c.duration ? String(c.duration) : null,
        mode: c.mode ? String(c.mode) : null,
        avgFees: c.avgFees ? String(c.avgFees) : null,
        eligibility: c.eligibility ? String(c.eligibility) : null,
      }
      if (c.careerProspects !== undefined) {
        payload.careerProspects =
          typeof c.careerProspects === "string"
            ? c.careerProspects
            : JSON.stringify(c.careerProspects)
      }
      if (!existing) {
        await db.course.create({ data: { id: String(c.id), ...payload } as any })
        coursesCreated++
      } else if (updateExisting) {
        await db.course.update({ where: { id: existing.id }, data: payload as any })
        coursesUpdated++
      } else {
        coursesSkipped++
      }
    }

    return NextResponse.json({
      careers: { created: careersCreated, updated: careersUpdated, skipped: careersSkipped },
      courses: { created: coursesCreated, updated: coursesUpdated, skipped: coursesSkipped },
      totals: {
        careers: await db.career.count(),
        courses: await db.course.count(),
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin import error:", e)
    return NextResponse.json(
      { error: "Import failed", detail: e?.message?.substring?.(0, 300) ?? "Server error" },
      { status: 500 }
    )
  }
}
