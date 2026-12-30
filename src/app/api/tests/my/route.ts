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

// GET /api/tests/my — current user's purchases (with test + attempt) and standalone attempts
export async function GET() {
  const denied = await guardModuleApi("psychometric_assessments")
  if (denied) return denied
  try {
    const user = await requireUser()

    const [purchases, attempts] = await Promise.all([
      db.testPurchase.findMany({
        where: { userId: user.id },
        include: {
          test: {
            select: {
              id: true,
              name: true,
              description: true,
              category: true,
              price: true,
              currency: true,
              duration: true,
              totalQuestions: true,
              reportIntro: true,
            },
          },
          attempt: true,
        },
        orderBy: { purchasedAt: "desc" },
      }),
      db.testAttempt.findMany({
        where: { userId: user.id },
        include: {
          test: {
            select: {
              id: true,
              name: true,
              description: true,
              category: true,
              price: true,
              currency: true,
              duration: true,
              totalQuestions: true,
              reportIntro: true,
            },
          },
        },
        orderBy: { startedAt: "desc" },
      }),
    ])

    const parsedPurchases = purchases.map((p) => ({
      id: p.id,
      testId: p.testId,
      amount: p.amount,
      currency: p.currency,
      paymentStatus: p.paymentStatus,
      transactionId: p.transactionId,
      purchasedAt: p.purchasedAt,
      test: p.test,
      attempt: p.attempt
        ? {
            ...p.attempt,
            answers: safeParse(p.attempt.answers),
            results: safeParse(p.attempt.results),
          }
        : null,
    }))

    const parsedAttempts = attempts.map((a) => ({
      id: a.id,
      testId: a.testId,
      purchaseId: a.purchaseId,
      score: a.score,
      status: a.status,
      startedAt: a.startedAt,
      completedAt: a.completedAt,
      test: a.test,
      answers: safeParse(a.answers),
      results: safeParse(a.results),
    }))

    return NextResponse.json({
      purchases: parsedPurchases,
      attempts: parsedAttempts,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("My tests error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
