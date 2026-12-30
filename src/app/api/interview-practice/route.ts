import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getSessionUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// Per-student interview practice state: written answers, self-evaluation
// scores, bookmarks and completion flags — one row per (user, question).
// Guests keep the same shape in localStorage; the client falls back to it
// when these endpoints return 401.

const RUBRIC_KEYS = ["relevance", "clarity", "structure", "examples", "completeness"] as const
type RubricKey = (typeof RUBRIC_KEYS)[number]

function isValidScores(scores: unknown): scores is Record<RubricKey, number> {
  if (typeof scores !== "object" || scores === null) return false
  const s = scores as Record<string, unknown>
  for (const key of RUBRIC_KEYS) {
    const v = s[key]
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 5) return false
  }
  return true
}

// GET /api/interview-practice — all practice rows for the logged-in user.
export async function GET() {
  const denied = await guardModuleApi("interview_preparation")
  if (denied) return denied
  try {
    const user = await getSessionUser()
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 })

    const rows = await db.interviewPractice.findMany({
      where: { userId: user.id },
      select: {
        questionId: true,
        answer: true,
        scores: true,
        bookmarked: true,
        completed: true,
      },
    })

    // Keyed by questionId — the shape the client's PracticeRecords map uses.
    const records: Record<string, {
      answer: string
      scores: Record<string, number> | null
      bookmarked: boolean
      completed: boolean
    }> = {}
    for (const r of rows) {
      records[r.questionId] = {
        answer: r.answer,
        scores: r.scores ? safeParseScores(r.scores) : null,
        bookmarked: r.bookmarked,
        completed: r.completed,
      }
    }

    return NextResponse.json({ records })
  } catch (e) {
    console.error("Interview practice GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/interview-practice — upsert one record, merging the provided
// fields into whatever exists. Body:
// { questionId, answer?, scores?, bookmarked?, completed? }
export async function POST(req: Request) {
  const denied = await guardModuleApi("interview_preparation")
  if (denied) return denied
  try {
    const user = await getSessionUser()
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 })

    const body = await req.json().catch(() => null)
    if (!body?.questionId || typeof body.questionId !== "string") {
      return NextResponse.json({ error: "questionId is required" }, { status: 400 })
    }

    // The question must exist (fail loudly rather than orphan rows).
    const question = await db.interviewQuestion.findFirst({
      where: { id: body.questionId },
      select: { id: true },
    })
    if (!question) {
      return NextResponse.json({ error: "Unknown question" }, { status: 404 })
    }

    // Build the patch — only fields actually provided.
    const patch: {
      answer?: string
      scores?: string
      bookmarked?: boolean
      completed?: boolean
    } = {}
    if (typeof body.answer === "string") patch.answer = body.answer.slice(0, 20000)
    if (body.scores !== undefined) {
      if (!isValidScores(body.scores)) {
        return NextResponse.json(
          { error: "scores must be {relevance, clarity, structure, examples, completeness} each 1-5" },
          { status: 400 },
        )
      }
      patch.scores = JSON.stringify(body.scores)
    }
    if (typeof body.bookmarked === "boolean") patch.bookmarked = body.bookmarked
    if (typeof body.completed === "boolean") patch.completed = body.completed

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 })
    }

    const record = await db.interviewPractice.upsert({
      where: { userId_questionId: { userId: user.id, questionId: body.questionId } },
      create: { userId: user.id, questionId: body.questionId, ...patch },
      update: patch,
    })

    return NextResponse.json({
      record: {
        questionId: record.questionId,
        answer: record.answer,
        scores: record.scores ? safeParseScores(record.scores) : null,
        bookmarked: record.bookmarked,
        completed: record.completed,
      },
    })
  } catch (e) {
    console.error("Interview practice POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// DELETE /api/interview-practice — reset ALL practice progress for the user.
export async function DELETE() {
  const denied = await guardModuleApi("interview_preparation")
  if (denied) return denied
  try {
    const user = await getSessionUser()
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 })

    const result = await db.interviewPractice.deleteMany({ where: { userId: user.id } })
    return NextResponse.json({ deleted: result.count })
  } catch (e) {
    console.error("Interview practice DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

function safeParseScores(raw: string): Record<string, number> | null {
  try {
    const parsed = JSON.parse(raw)
    return typeof parsed === "object" && parsed !== null ? parsed : null
  } catch {
    return null
  }
}
