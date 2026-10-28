import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

function normalizeJsonField(value: any): string | undefined {
  if (value === undefined) return undefined
  if (value == null) return "[]"
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return "[]"
    try {
      JSON.parse(trimmed)
      return trimmed
    } catch {
      return JSON.stringify(trimmed)
    }
  }
  return JSON.stringify(value)
}

function toNumberOrUndefined(v: any): number | undefined {
  if (v === undefined) return undefined
  if (v === null || v === "") return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await req.json()
    const existing = await db.psychometricTest.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })

    if (body.price != null) {
      const price = Number(body.price)
      if (!Number.isFinite(price) || price < 0)
        return NextResponse.json({ error: "Invalid price" }, { status: 400 })
    }
    if (body.duration != null) {
      const duration = Number(body.duration)
      if (!Number.isFinite(duration) || duration < 0)
        return NextResponse.json({ error: "Invalid duration" }, { status: 400 })
    }
    if (body.totalQuestions != null) {
      const totalQuestions = Number(body.totalQuestions)
      if (!Number.isFinite(totalQuestions) || totalQuestions < 0)
        return NextResponse.json({ error: "Invalid totalQuestions" }, { status: 400 })
    }

    const durationVal = toNumberOrUndefined(body.duration)
    const totalQuestionsVal = toNumberOrUndefined(body.totalQuestions)

    const updated = await db.psychometricTest.update({
      where: { id },
      data: {
        name: body.name != null ? String(body.name) : undefined,
        description: body.description != null ? String(body.description) : undefined,
        category: body.category != null ? String(body.category) : undefined,
        price: toNumberOrUndefined(body.price),
        currency: body.currency !== undefined ? (body.currency ? String(body.currency) : "INR") : undefined,
        duration: durationVal !== undefined ? Math.trunc(durationVal) : undefined,
        totalQuestions: totalQuestionsVal !== undefined ? Math.trunc(totalQuestionsVal) : undefined,
        questions: normalizeJsonField(body.questions),
        scoringLogic: normalizeJsonField(body.scoringLogic),
        reportIntro: body.reportIntro !== undefined ? (body.reportIntro ? String(body.reportIntro) : null) : undefined,
        isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : undefined,
      },
    })
    return NextResponse.json({ item: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin tests PUT:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const existing = await db.psychometricTest.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.psychometricTest.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin tests DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
