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

function toIntOrNull(v: any): number | null {
  if (v == null || v === "") return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await req.json()
    const existing = await db.university.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })

    const updated = await db.university.update({
      where: { id },
      data: {
        name: body.name != null ? String(body.name) : undefined,
        countryId: body.countryId !== undefined ? (body.countryId ? String(body.countryId) : null) : undefined,
        city: body.city !== undefined ? (body.city ? String(body.city) : null) : undefined,
        website: body.website !== undefined ? (body.website ? String(body.website) : null) : undefined,
        logoUrl: body.logoUrl !== undefined ? (body.logoUrl ? String(body.logoUrl) : null) : undefined,
        imageUrl: body.imageUrl !== undefined ? (body.imageUrl ? String(body.imageUrl) : null) : undefined,
        qsRanking: body.qsRanking !== undefined ? toIntOrNull(body.qsRanking) : undefined,
        ranking: body.ranking !== undefined ? (body.ranking ? String(body.ranking) : null) : undefined,
        about: body.about != null ? String(body.about) : undefined,
        establishedYear: body.establishedYear !== undefined ? toIntOrNull(body.establishedYear) : undefined,
        type: body.type !== undefined ? (body.type ? String(body.type) : null) : undefined,
        tuitionFeeRange: body.tuitionFeeRange !== undefined ? (body.tuitionFeeRange ? String(body.tuitionFeeRange) : null) : undefined,
        admissionRequirements: body.admissionRequirements !== undefined ? (body.admissionRequirements ? String(body.admissionRequirements) : null) : undefined,
        popularCourses: body.popularCourses !== undefined ? parseArrayField(body.popularCourses) : undefined,
        acceptanceRate: body.acceptanceRate !== undefined ? (body.acceptanceRate ? String(body.acceptanceRate) : null) : undefined,
      },
      include: { country: true },
    })
    return NextResponse.json({ item: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin universities PUT:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const existing = await db.university.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.university.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin universities DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
