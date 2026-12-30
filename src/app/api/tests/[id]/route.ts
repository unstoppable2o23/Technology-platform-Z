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

// GET /api/tests/[id] — full test (questions + scoringLogic). Requires paid purchase.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guardModuleApi("psychometric_assessments")
  if (denied) return denied
  try {
    const user = await requireUser()
    const { id } = await params

    const test = await db.psychometricTest.findUnique({
      where: { id },
    })

    if (!test || !test.isPublished) {
      return NextResponse.json({ error: "Test not found" }, { status: 404 })
    }

    // Verify a PAID purchase exists for this user + test
    const purchase = await db.testPurchase.findFirst({
      where: {
        userId: user.id,
        testId: id,
        paymentStatus: "PAID",
      },
      orderBy: { purchasedAt: "desc" },
    })

    if (!purchase) {
      return NextResponse.json({ error: "Purchase required" }, { status: 403 })
    }

    // If an attempt is already completed for this purchase, surface it so the UI
    // can short-circuit to the report view.
    const existingAttempt = await db.testAttempt.findUnique({
      where: { purchaseId: purchase.id },
    })

    const questions = safeParse<any[]>(test.questions) ?? []
    const scoringLogic = safeParse<any>(test.scoringLogic) ?? null

    return NextResponse.json({
      id: test.id,
      name: test.name,
      description: test.description,
      category: test.category,
      duration: test.duration,
      totalQuestions: test.totalQuestions,
      reportIntro: test.reportIntro,
      questions,
      scoringLogic,
      purchaseId: purchase.id,
      attemptId: existingAttempt?.id ?? null,
      attemptStatus: existingAttempt?.status ?? null,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Test GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
