import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

function parseImportantDates(value: any): string {
  if (value == null || value === "") return "[]"
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === "string") {
    const trimmed = value.trim()
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
      return JSON.stringify([parsed])
    } catch {
      const arr = trimmed
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => ({ event: s, date: "" }))
      return JSON.stringify(arr)
    }
  }
  return "[]"
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await req.json()
    const existing = await db.exam.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })

    const updated = await db.exam.update({
      where: { id },
      data: {
        name: body.name != null ? String(body.name) : undefined,
        category: body.category != null ? String(body.category) : undefined,
        conductingBody: body.conductingBody !== undefined ? (body.conductingBody ? String(body.conductingBody) : null) : undefined,
        description: body.description != null ? String(body.description) : undefined,
        // eligibility/examPattern/applicationProcess are required String columns:
        // a null/empty payload must leave the stored value unchanged rather than
        // sending an invalid null (conditional spread = omit the field).
        ...(body.eligibility != null && String(body.eligibility).trim() !== "" ? { eligibility: String(body.eligibility) } : {}),
        ...(body.examPattern != null && String(body.examPattern).trim() !== "" ? { examPattern: String(body.examPattern) } : {}),
        syllabus: body.syllabus !== undefined ? (body.syllabus ? String(body.syllabus) : null) : undefined,
        ...(body.applicationProcess != null && String(body.applicationProcess).trim() !== "" ? { applicationProcess: String(body.applicationProcess) } : {}),
        frequency: body.frequency !== undefined ? (body.frequency ? String(body.frequency) : null) : undefined,
        officialWebsite: body.officialWebsite !== undefined ? (body.officialWebsite ? String(body.officialWebsite) : null) : undefined,
        importantDates: body.importantDates !== undefined ? parseImportantDates(body.importantDates) : undefined,
        preparationTips: body.preparationTips !== undefined ? (body.preparationTips ? String(body.preparationTips) : null) : undefined,
        avgDifficulty: body.avgDifficulty !== undefined ? (body.avgDifficulty ? String(body.avgDifficulty) : null) : undefined,
      },
    })
    return NextResponse.json({ item: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin exams PUT:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const existing = await db.exam.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.exam.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin exams DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
