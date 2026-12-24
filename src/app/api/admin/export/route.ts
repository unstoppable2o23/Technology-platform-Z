import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

/**
 * Admin export — GET /api/admin/export?type=universities|countries|courses|careers&format=csv|json
 *
 * CSV  -> header row + properly escaped rows, Content-Disposition attachment.
 * JSON -> rows with JSON-string fields parsed to real arrays/objects.
 * Unknown type -> 400.
 */

const JSON_FIELDS: Record<string, string[]> = {
  universities: [
    "popularCourses",
    "entranceExams",
    "ugCourses",
    "pgCourses",
    "doctoralPrograms",
    "specializations",
    "degreesOffered",
    "scholarships",
    "applicationDeadlines",
    "intakes",
    "sourceRefs",
  ],
  countries: [
    "documentsRequired",
    "popularCourses",
    "intakeMonths",
    "whyCountry",
    "prBenefits",
    "inDemandOccupations",
    "officialPortals",
  ],
  courses: ["careerProspects"],
  careers: [
    "keySkills",
    "educationPath",
    "careerPath",
    "relatedFields",
    "relatedExams",
    "pros",
    "cons",
  ],
}

function safeParse(value: unknown): unknown {
  if (typeof value !== "string" || !value.trim()) return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

function csvCell(value: unknown): string {
  if (value == null) return ""
  let s: string
  if (value instanceof Date) s = value.toISOString()
  else if (typeof value === "object") s = JSON.stringify(value)
  else s = String(value)
  // Quote cells containing quotes, commas, newlines; escape inner quotes.
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export async function GET(req: Request) {
  try {
    await requireAdmin()
    const { searchParams } = new URL(req.url)
    const type = searchParams.get("type")?.trim()
    const format = (searchParams.get("format")?.trim() || "json").toLowerCase()

    if (!type || !["universities", "countries", "courses", "careers"].includes(type)) {
      return NextResponse.json(
        { error: "Unknown type. Use universities | countries | courses | careers." },
        { status: 400 }
      )
    }
    if (format !== "csv" && format !== "json") {
      return NextResponse.json(
        { error: "Unknown format. Use csv | json." },
        { status: 400 }
      )
    }

    let rows: Record<string, unknown>[] = []
    if (type === "universities") {
      rows = (await db.university.findMany({ orderBy: { name: "asc" } })) as Record<string, unknown>[]
    } else if (type === "countries") {
      rows = (await db.country.findMany({ orderBy: { name: "asc" } })) as Record<string, unknown>[]
    } else if (type === "courses") {
      rows = (await db.course.findMany({ orderBy: { title: "asc" } })) as Record<string, unknown>[]
    } else {
      rows = (await db.career.findMany({ orderBy: { name: "asc" } })) as Record<string, unknown>[]
    }

    // Parse JSON-string fields for JSON output
    const jsonFields = JSON_FIELDS[type] || []
    const parsedRows = rows.map((r) => {
      const out: Record<string, unknown> = { ...r }
      for (const f of jsonFields) {
        out[f] = safeParse(r[f])
      }
      return out
    })

    if (format === "json") {
      return NextResponse.json({ type, count: parsedRows.length, items: parsedRows })
    }

    // CSV output
    const columns = parsedRows.length > 0 ? Object.keys(parsedRows[0]) : []
    const lines: string[] = [columns.map(csvCell).join(",")]
    for (const row of parsedRows) {
      lines.push(columns.map((c) => csvCell(row[c])).join(","))
    }
    const csv = "\uFEFF" + lines.join("\n") // BOM for Excel compatibility
    const date = new Date().toISOString().slice(0, 10)
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${type}-${date}.csv"`,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin export error:", e)
    return NextResponse.json({ error: "Export failed" }, { status: 500 })
  }
}
