import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

// importantDates is an array of {event, date}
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
      // fallback: treat as comma-separated -> simple list of dates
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

export async function GET() {
  try {
    await requireAdmin()
    const items = await db.exam.findMany({ orderBy: { createdAt: "desc" } })
    return NextResponse.json({ items })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin exams GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json()
    if (!body.name || !body.category || !body.description) {
      return NextResponse.json(
        { error: "Name, category and description are required" },
        { status: 400 }
      )
    }
    const created = await db.exam.create({
      data: {
        name: String(body.name),
        category: String(body.category),
        conductingBody: body.conductingBody ? String(body.conductingBody) : null,
        description: String(body.description),
        // eligibility/examPattern/applicationProcess are required String columns:
        // when omitted/null/empty on create, default to an empty string instead
        // of sending an invalid null.
        eligibility: body.eligibility != null && String(body.eligibility).trim() !== "" ? String(body.eligibility) : "",
        examPattern: body.examPattern != null && String(body.examPattern).trim() !== "" ? String(body.examPattern) : "",
        syllabus: body.syllabus ? String(body.syllabus) : null,
        applicationProcess: body.applicationProcess != null && String(body.applicationProcess).trim() !== ""
          ? String(body.applicationProcess)
          : "",
        frequency: body.frequency ? String(body.frequency) : null,
        officialWebsite: body.officialWebsite ? String(body.officialWebsite) : null,
        importantDates: parseImportantDates(body.importantDates),
        preparationTips: body.preparationTips ? String(body.preparationTips) : null,
        avgDifficulty: body.avgDifficulty ? String(body.avgDifficulty) : null,
      },
    })
    return NextResponse.json({ item: created }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin exams POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
