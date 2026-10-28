import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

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
      const arr = trimmed
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      return JSON.stringify(arr)
    }
  }
  return "[]"
}

export async function GET() {
  try {
    await requireAdmin()
    const items = await db.country.findMany({ orderBy: { createdAt: "desc" } })
    return NextResponse.json({ items })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin countries GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json()
    if (!body.name || !body.code || !body.about) {
      return NextResponse.json(
        { error: "Name, code and about are required" },
        { status: 400 }
      )
    }
    const code = String(body.code).toUpperCase()
    const dup = await db.country.findUnique({ where: { code } })
    if (dup) {
      return NextResponse.json(
        { error: "Country code must be unique" },
        { status: 400 }
      )
    }
    const created = await db.country.create({
      data: {
        name: String(body.name),
        code,
        flagEmoji: body.flagEmoji ? String(body.flagEmoji) : null,
        region: body.region ? String(body.region) : null,
        capital: body.capital ? String(body.capital) : null,
        currency: body.currency ? String(body.currency) : null,
        language: body.language ? String(body.language) : null,
        about: String(body.about),
        educationSystem: body.educationSystem ? String(body.educationSystem) : "",
        visaProcess: body.visaProcess ? String(body.visaProcess) : "",
        postStudyWork: body.postStudyWork ? String(body.postStudyWork) : "",
        costOfLiving: body.costOfLiving ? String(body.costOfLiving) : "",
        tuitionRange: body.tuitionRange ? String(body.tuitionRange) : "",
        admissionCycle: body.admissionCycle ? String(body.admissionCycle) : "",
        documentsRequired: parseArrayField(body.documentsRequired),
        popularCourses: parseArrayField(body.popularCourses),
        intakeMonths: body.intakeMonths !== undefined ? parseArrayField(body.intakeMonths) : null,
        workWhileStudy: body.workWhileStudy ? String(body.workWhileStudy) : null,
        imageUrl: body.imageUrl ? String(body.imageUrl) : null,
      },
    })
    return NextResponse.json({ item: created }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin countries POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
