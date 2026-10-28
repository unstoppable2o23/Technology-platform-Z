import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

// Questions and scoringLogic are JSON objects/arrays. Accept either a parsed
// object/array (from client) or a JSON string; store as a JSON string.
function normalizeJsonField(value: any): string {
  if (value == null) return "[]"
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return "[]"
    try {
      JSON.parse(trimmed)
      return trimmed
    } catch {
      // wrap as a JSON string literal
      return JSON.stringify(trimmed)
    }
  }
  return JSON.stringify(value)
}

function toNumberOrNull(v: any): number | null {
  if (v == null || v === "") return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export async function GET() {
  try {
    await requireAdmin()
    const items = await db.psychometricTest.findMany({
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ items })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin tests GET:", e)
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
    const price = body.price != null ? Number(body.price) : 0
    const duration = body.duration != null ? Number(body.duration) : 0
    const totalQuestions = body.totalQuestions != null ? Number(body.totalQuestions) : 0
    if (!Number.isFinite(price) || price < 0)
      return NextResponse.json({ error: "Invalid price" }, { status: 400 })
    if (!Number.isFinite(duration) || duration < 0)
      return NextResponse.json({ error: "Invalid duration" }, { status: 400 })
    if (!Number.isFinite(totalQuestions) || totalQuestions < 0)
      return NextResponse.json({ error: "Invalid totalQuestions" }, { status: 400 })

    const created = await db.psychometricTest.create({
      data: {
        name: String(body.name),
        description: String(body.description),
        category: String(body.category),
        price,
        currency: body.currency ? String(body.currency) : "INR",
        duration: Math.trunc(duration),
        totalQuestions: Math.trunc(totalQuestions),
        questions: normalizeJsonField(body.questions),
        scoringLogic: normalizeJsonField(body.scoringLogic),
        reportIntro: body.reportIntro ? String(body.reportIntro) : null,
        isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : true,
      },
    })
    return NextResponse.json({ item: created }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin tests POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
