import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"
import { assertWithinLimit, UsageLimitError } from "@/lib/billing/usage"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

type Question = {
  id: string
  dimension?: string
  text: string
  options: Array<{ text: string; scores?: Record<string, number>; correct?: boolean }>
}

type ScoringLogic = {
  type: "dimensional" | "correctness"
  dimensions: string[]
  labels?: Record<string, string>
  careers?: Record<string, string[]>
}

function computeDimensional(questions: Question[], scoring: ScoringLogic, answers: Record<string, number>) {
  const dims = scoring.dimensions || []
  const labels = scoring.labels || {}
  const careers = scoring.careers || {}

  const rawScores: Record<string, number> = {}
  const maxScores: Record<string, number> = {}

  for (const d of dims) {
    rawScores[d] = 0
    maxScores[d] = 0
  }

  // Sum selected scores and accumulate max possible per dimension
  for (const q of questions) {
    for (const opt of q.options || []) {
      const s = opt.scores || {}
      for (const [dim, val] of Object.entries(s)) {
        if (typeof val === "number") {
          if (val > (maxScores[dim] || 0)) maxScores[dim] = val
        }
      }
    }
    const selIdx = answers[q.id]
    if (typeof selIdx === "number" && q.options?.[selIdx]) {
      const selScores = q.options[selIdx].scores || {}
      for (const [dim, val] of Object.entries(selScores)) {
        if (typeof val === "number") {
          rawScores[dim] = (rawScores[dim] || 0) + val
        }
      }
    }
  }

  const dimensions: Record<string, { score: number; maxScore: number; percent: number }> = {}
  for (const d of dims) {
    const score = rawScores[d] || 0
    const max = maxScores[d] || 0
    const percent = max > 0 ? Math.round((score / max) * 100) : 0
    dimensions[d] = { score, maxScore: max, percent }
  }

  // Top dimensions (descending by percent)
  const sortedDims = [...dims].sort(
    (a, b) => (dimensions[b]?.percent ?? 0) - (dimensions[a]?.percent ?? 0)
  )
  const topDimensions = sortedDims.slice(0, 3)

  // Dedup careers for top dimensions
  const topCareers: string[] = []
  for (const d of topDimensions) {
    for (const c of careers[d] || []) {
      if (!topCareers.includes(c)) topCareers.push(c)
    }
  }

  const topDim = topDimensions[0]
  const topLabel = topDim ? labels[topDim] || topDim : "—"
  const summary = `Your strongest area is ${topLabel} (${dimensions[topDim]?.percent ?? 0}%). ${
    topDimensions[1]
      ? `Followed by ${labels[topDimensions[1]] || topDimensions[1]} (${dimensions[topDimensions[1]]?.percent ?? 0}%) and ${labels[topDimensions[2]] || topDimensions[2]} (${dimensions[topDimensions[2]]?.percent ?? 0}%).`
      : ""
  } These results suggest careers where you are most likely to thrive.`

  // Overall score: average percent across all dims
  const overall =
    dims.length > 0
      ? Math.round(
          dims.reduce((acc, d) => acc + (dimensions[d]?.percent ?? 0), 0) / dims.length
        )
      : 0

  return { dimensions, topDimensions, topCareers, summary, overall }
}

function computeCorrectness(questions: Question[], scoring: ScoringLogic, answers: Record<string, number>) {
  const dims = scoring.dimensions || []
  const labels = scoring.labels || {}
  const careers = scoring.careers || {}

  const correctCount: Record<string, number> = {}
  const totalCount: Record<string, number> = {}

  for (const d of dims) {
    correctCount[d] = 0
    totalCount[d] = 0
  }

  for (const q of questions) {
    const d = q.dimension && dims.includes(q.dimension) ? q.dimension : null
    if (!d) continue
    totalCount[d] = (totalCount[d] || 0) + 1
    const selIdx = answers[q.id]
    if (typeof selIdx === "number" && q.options?.[selIdx]?.correct) {
      correctCount[d] = (correctCount[d] || 0) + 1
    }
  }

  const dimensions: Record<string, { correct: number; total: number; percent: number }> = {}
  for (const d of dims) {
    const correct = correctCount[d] || 0
    const total = totalCount[d] || 0
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0
    dimensions[d] = { correct, total, percent }
  }

  // Highest dimension by percent
  const sortedDims = [...dims].sort(
    (a, b) => (dimensions[b]?.percent ?? 0) - (dimensions[a]?.percent ?? 0)
  )
  const topDimensions = sortedDims.slice(0, 3)

  const topCareers: string[] = []
  for (const d of topDimensions) {
    for (const c of careers[d] || []) {
      if (!topCareers.includes(c)) topCareers.push(c)
    }
  }

  const topDim = topDimensions[0]
  const topLabel = topDim ? labels[topDim] || topDim : "—"
  const totalCorrect = dims.reduce((acc, d) => acc + (dimensions[d]?.correct ?? 0), 0)
  const totalAll = dims.reduce((acc, d) => acc + (dimensions[d]?.total ?? 0), 0)
  const overall = totalAll > 0 ? Math.round((totalCorrect / totalAll) * 100) : 0

  const summary = `You scored ${totalCorrect} out of ${totalAll} correct (${overall}%). Your strongest aptitude is ${topLabel} (${dimensions[topDim]?.percent ?? 0}%). Focus on careers aligned with your highest aptitude for the best long-term fit.`

  return { dimensions, topDimensions, topCareers, summary, overall, totalCorrect, totalAll }
}

// POST /api/tests/[id]/submit — compute results, save TestAttempt
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guardModuleApi("psychometric_assessments")
  if (denied) return denied
  try {
    const user = await requireUser()
    const { id } = await params

    // PHASE 5 — monthly assessment usage limit. Applies ONLY to users with
    // an active institution context whose plan defines the limit; platform
    // users and unlimited plans are unaffected. Existing results are never
    // blocked — this gates NEW submissions only.
    try {
      const { resolveTenantContextFor } = await import("@/lib/tenant/context")
      const ctx = await resolveTenantContextFor(user)
      if (ctx.activeInstitutionId) {
        await assertWithinLimit(ctx.activeInstitutionId, "monthlyAssessments", user.id)
      }
    } catch (e) {
      if (e instanceof UsageLimitError) {
        return NextResponse.json(
          {
            error: e.code,
            message: e.message,
            kind: e.kind,
            planCode: e.planCode,
            usage: e.usage,
            upgradeHint:
              "Your institution's monthly assessment limit is reached. Contact your institution administrator or the platform operator to upgrade.",
          },
          { status: e.status },
        )
      }
      throw e
    }

    const body = await req.json().catch(() => ({}))
    const purchaseId: string | undefined = body?.purchaseId
    const answers: Record<string, number> = body?.answers || {}

    if (!purchaseId) {
      return NextResponse.json({ error: "purchaseId is required" }, { status: 400 })
    }

    // Verify purchase belongs to user + this test
    const purchase = await db.testPurchase.findUnique({
      where: { id: purchaseId },
    })

    if (!purchase || purchase.userId !== user.id || purchase.testId !== id) {
      return NextResponse.json({ error: "Invalid purchase" }, { status: 403 })
    }

    // If an attempt already exists for this purchase, return it (idempotent)
    const existingAttempt = await db.testAttempt.findUnique({
      where: { purchaseId: purchase.id },
      include: { test: true },
    })

    if (existingAttempt) {
      return NextResponse.json({
        id: existingAttempt.id,
        testId: existingAttempt.testId,
        purchaseId: existingAttempt.purchaseId,
        score: existingAttempt.score,
        status: existingAttempt.status,
        completedAt: existingAttempt.completedAt,
        answers: safeParse(existingAttempt.answers),
        results: safeParse(existingAttempt.results),
        test: {
          id: existingAttempt.test.id,
          name: existingAttempt.test.name,
          category: existingAttempt.test.category,
          reportIntro: existingAttempt.test.reportIntro,
        },
        reused: true,
      })
    }

    const test = await db.psychometricTest.findUnique({ where: { id } })
    if (!test) {
      return NextResponse.json({ error: "Test not found" }, { status: 404 })
    }

    const questions = safeParse<Question[]>(test.questions) ?? []
    const scoring = safeParse<ScoringLogic>(test.scoringLogic) ?? {
      type: "dimensional",
      dimensions: [],
    }

    let results: any
    let overallPercent = 0

    if (scoring.type === "correctness") {
      results = computeCorrectness(questions, scoring, answers)
      overallPercent = results.overall
    } else {
      results = computeDimensional(questions, scoring, answers)
      overallPercent = results.overall
    }

    const attempt = await db.testAttempt.create({
      data: {
        userId: user.id,
        testId: id,
        purchaseId: purchase.id,
        answers: JSON.stringify(answers),
        score: overallPercent,
        results: JSON.stringify(results),
        status: "COMPLETED",
        completedAt: new Date(),
      },
      include: { test: true },
    })

    return NextResponse.json({
      id: attempt.id,
      testId: attempt.testId,
      purchaseId: attempt.purchaseId,
      score: attempt.score,
      status: attempt.status,
      completedAt: attempt.completedAt,
      answers: safeParse(attempt.answers),
      results: safeParse(attempt.results),
      test: {
        id: attempt.test.id,
        name: attempt.test.name,
        category: attempt.test.category,
        reportIntro: attempt.test.reportIntro,
      },
      reused: false,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Submit error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
