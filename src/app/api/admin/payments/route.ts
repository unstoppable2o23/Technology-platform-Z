import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

export async function GET() {
  try {
    await requireAdmin()
    const purchases = await db.testPurchase.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        test: { select: { id: true, name: true, category: true } },
      },
      orderBy: { purchasedAt: "desc" },
    })

    const totalRevenue = purchases
      .filter((p) => p.paymentStatus === "PAID")
      .reduce((sum, p) => sum + (p.amount || 0), 0)

    const totalTransactions = purchases.length
    const paidCount = purchases.filter((p) => p.paymentStatus === "PAID").length
    const pendingCount = purchases.filter((p) => p.paymentStatus === "PENDING").length
    const failedCount = purchases.filter((p) => p.paymentStatus === "FAILED").length

    // Group revenue by test for chart
    const byTestMap = new Map<string, { name: string; revenue: number; count: number }>()
    for (const p of purchases) {
      if (p.paymentStatus !== "PAID") continue
      const key = p.test?.id ?? "unknown"
      const existing = byTestMap.get(key)
      if (existing) {
        existing.revenue += p.amount || 0
        existing.count += 1
      } else {
        byTestMap.set(key, {
          name: p.test?.name ?? "Unknown",
          revenue: p.amount || 0,
          count: 1,
        })
      }
    }
    const byTest = Array.from(byTestMap.values()).sort((a, b) => b.revenue - a.revenue)

    // Group by currency (most likely INR only, but safe)
    const currency = purchases[0]?.currency ?? "INR"

    return NextResponse.json({
      purchases: purchases.map((p) => ({
        id: p.id,
        userId: p.userId,
        userName: p.user?.name ?? "—",
        userEmail: p.user?.email ?? "—",
        testId: p.testId,
        testName: p.test?.name ?? "—",
        testCategory: p.test?.category ?? "—",
        amount: p.amount,
        currency: p.currency,
        paymentStatus: p.paymentStatus,
        transactionId: p.transactionId,
        purchasedAt: p.purchasedAt,
      })),
      summary: {
        totalRevenue,
        currency,
        totalTransactions,
        paidCount,
        pendingCount,
        failedCount,
        byTest,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin payments GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
