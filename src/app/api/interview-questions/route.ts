import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// GET /api/interview-questions — the curated question bank (180 questions).
// Optional filters: ?category=&difficulty=
// No params → the whole bank, so the client can search/filter/count locally.
// keyPoints is stored as a JSON string and returned parsed as an array.
export async function GET(req: Request) {
  const denied = await guardModuleApi("interview_preparation")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const difficulty = searchParams.get("difficulty")

    const where: Record<string, unknown> = { isPublished: true }
    if (category && category !== "all") where.category = category
    if (difficulty && difficulty !== "all") where.difficulty = difficulty

    const rows = await db.interviewQuestion.findMany({
      where,
      orderBy: [{ category: "asc" }, { code: "asc" }],
      take: 1000,
    })

    const questions = rows.map((row) => ({
      ...row,
      keyPoints: safeParseArray(row.keyPoints),
    }))

    return NextResponse.json({ questions, total: questions.length })
  } catch (e) {
    console.error("Interview questions GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

function safeParseArray(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
