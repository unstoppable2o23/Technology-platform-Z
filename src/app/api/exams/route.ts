import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

type RawExam = {
  id: string
  name: string
  category: string
  conductingBody: string | null
  description: string
  eligibility: string
  examPattern: string
  syllabus: string | null
  applicationProcess: string
  frequency: string | null
  officialWebsite: string | null
  importantDates: string | null
  preparationTips: string | null
  avgDifficulty: string | null
}

type ImportantDate = { event: string; date: string }

function parseImportantDates(value: string | null | undefined): ImportantDate[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (d): d is ImportantDate =>
          !!d && typeof d === "object" && "event" in d && "date" in d
      )
      .map((d) => ({ event: String(d.event), date: String(d.date) }))
  } catch {
    return []
  }
}

// GET /api/exams
// Query params:
//   - category: filter by exact category (e.g. Engineering)
//   - q:        case-insensitive search across name & description
export async function GET(req: Request) {
  const denied = await guardModuleApi("mock_tests")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")?.trim()
    const q = searchParams.get("q")?.trim().toLowerCase()

    const where: Record<string, unknown> = {}
    if (category && category !== "All") {
      where.category = category
    }

    // SQLite contains() is case-sensitive by default; filter q in JS for
    // robust case-insensitive search across name + description.
    const exams = (await db.exam.findMany({
      where,
      orderBy: [{ category: "asc" }, { name: "asc" }],
    })) as RawExam[]

    const filtered = q
      ? exams.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.description.toLowerCase().includes(q)
        )
      : exams

    const result = filtered.map((e) => ({
      id: e.id,
      name: e.name,
      category: e.category,
      conductingBody: e.conductingBody,
      description: e.description,
      eligibility: e.eligibility,
      examPattern: e.examPattern,
      syllabus: e.syllabus,
      applicationProcess: e.applicationProcess,
      frequency: e.frequency,
      officialWebsite: e.officialWebsite,
      importantDates: parseImportantDates(e.importantDates),
      preparationTips: e.preparationTips,
      avgDifficulty: e.avgDifficulty,
    }))

    return NextResponse.json(result)
  } catch (e) {
    console.error("Exams GET error:", e)
    return NextResponse.json(
      { error: "Failed to load exams" },
      { status: 500 }
    )
  }
}
