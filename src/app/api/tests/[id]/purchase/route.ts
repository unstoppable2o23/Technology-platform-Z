import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// POST /api/tests/[id]/purchase — mock payment, creates a PAID TestPurchase
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await guardModuleApi("psychometric_assessments")
  if (denied) return denied
  try {
    const user = await requireUser()
    const { id } = await params

    const test = await db.psychometricTest.findUnique({ where: { id } })

    if (!test || !test.isPublished) {
      return NextResponse.json({ error: "Test not found" }, { status: 404 })
    }

    // Reuse an existing PAID purchase if present (idempotent)
    const existing = await db.testPurchase.findFirst({
      where: {
        userId: user.id,
        testId: id,
        paymentStatus: "PAID",
      },
      orderBy: { purchasedAt: "desc" },
    })

    if (existing) {
      return NextResponse.json({
        purchaseId: existing.id,
        paymentStatus: existing.paymentStatus,
        reused: true,
      })
    }

    const transactionId = `TXN_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 10)
      .toUpperCase()}`

    const purchase = await db.testPurchase.create({
      data: {
        userId: user.id,
        testId: id,
        amount: test.price,
        currency: test.currency,
        paymentStatus: "PAID",
        transactionId,
      },
    })

    return NextResponse.json({
      purchaseId: purchase.id,
      paymentStatus: purchase.paymentStatus,
      reused: false,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Purchase error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
