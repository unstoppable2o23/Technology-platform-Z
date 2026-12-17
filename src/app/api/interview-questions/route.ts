import { NextResponse } from "next/server"
import { db } from "@/lib/db"

// GET /api/interview-questions — public read with optional category filter
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const difficulty = searchParams.get("difficulty")

    const where: Record<string, unknown> = { isPublished: true }
    if (category && category !== "all") where.category = category
    if (difficulty && difficulty !== "all") where.difficulty = difficulty

    const questions = await db.interviewQuestion.findMany({
      where,
      orderBy: { category: "asc" },
      take: 100,
    })
    return NextResponse.json({ questions })
  } catch (e) {
    console.error("Interview questions GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
