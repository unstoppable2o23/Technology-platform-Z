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

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await req.json()
    const existing = await db.course.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })

    const updated = await db.course.update({
      where: { id },
      data: {
        title: body.title != null ? String(body.title) : undefined,
        level: body.level != null ? String(body.level) : undefined,
        field: body.field !== undefined ? (body.field ? String(body.field) : null) : undefined,
        description: body.description != null ? String(body.description) : undefined,
        duration: body.duration !== undefined ? (body.duration ? String(body.duration) : null) : undefined,
        mode: body.mode !== undefined ? (body.mode ? String(body.mode) : null) : undefined,
        countryId: body.countryId !== undefined ? (body.countryId ? String(body.countryId) : null) : undefined,
        careerProspects: body.careerProspects !== undefined ? parseArrayField(body.careerProspects) : undefined,
        eligibility: body.eligibility !== undefined ? (body.eligibility ? String(body.eligibility) : null) : undefined,
        avgFees: body.avgFees !== undefined ? (body.avgFees ? String(body.avgFees) : null) : undefined,
      },
      include: { country: true },
    })
    return NextResponse.json({ item: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin courses PUT:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const existing = await db.course.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.course.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin courses DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
