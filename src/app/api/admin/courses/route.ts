import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

function parseArrayField(value: any): string {
  if (value == null || value === "") return "[]"
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === "string") {
    const trimmed = value.trim()
    // try JSON parse first
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
      return JSON.stringify([parsed])
    } catch {
      // treat as comma-separated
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
    const items = await db.course.findMany({
      include: { country: true },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ items })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin courses GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json()
    if (!body.title || !body.level || !body.description) {
      return NextResponse.json(
        { error: "Title, level and description are required" },
        { status: 400 }
      )
    }
    const created = await db.course.create({
      data: {
        title: String(body.title),
        level: String(body.level),
        field: body.field ? String(body.field) : null,
        description: String(body.description),
        duration: body.duration ? String(body.duration) : null,
        mode: body.mode ? String(body.mode) : null,
        countryId: body.countryId ? String(body.countryId) : null,
        careerProspects: parseArrayField(body.careerProspects),
        eligibility: body.eligibility ? String(body.eligibility) : null,
        avgFees: body.avgFees ? String(body.avgFees) : null,
      },
      include: { country: true },
    })
    return NextResponse.json({ item: created }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin courses POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
