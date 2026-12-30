import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

// GET /api/tests/attempts/[id] — single attempt (auth, owner only)
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guardModuleApi("psychometric_assessments")
  if (denied) return denied
  try {
    const user = await requireUser()
    const { id } = await params

    const attempt = await db.testAttempt.findUnique({
      where: { id },
      include: { test: true },
    })

    if (!attempt || attempt.userId !== user.id) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 })
    }

    return NextResponse.json({
      id: attempt.id,
      testId: attempt.testId,
      purchaseId: attempt.purchaseId,
      score: attempt.score,
      status: attempt.status,
      startedAt: attempt.startedAt,
      completedAt: attempt.completedAt,
      answers: safeParse(attempt.answers),
      results: safeParse(attempt.results),
      test: {
        id: attempt.test.id,
        name: attempt.test.name,
        description: attempt.test.description,
        category: attempt.test.category,
        duration: attempt.test.duration,
        totalQuestions: attempt.test.totalQuestions,
        reportIntro: attempt.test.reportIntro,
        scoringLogic: safeParse(attempt.test.scoringLogic),
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Attempt GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
