import { NextResponse } from "next/server"
import { db } from "@/lib/db"

// GET /api/interview-questions — public list of published interview questions
// Optional query params: category, questionType, difficulty
// Returns up to 100 published questions.
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const category = searchParams.get("category")
    const questionType = searchParams.get("questionType")
    const difficulty = searchParams.get("difficulty")

    const where: any = { isPublished: true }
    if (category) where.category = category
    if (questionType) where.questionType = questionType
    if (difficulty) where.difficulty = difficulty

    const questions = await db.interviewQuestion.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    })

    return NextResponse.json({ questions })
  } catch (e: any) {
    console.error("Interview questions GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
