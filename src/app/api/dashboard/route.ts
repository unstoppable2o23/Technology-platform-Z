import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

export async function GET() {
  try {
    const user = await requireUser()

    const [dbUser, savedItems, purchases, attempts] = await Promise.all([
      db.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          profile: true,
        },
      }),
      db.savedItem.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      db.testPurchase.findMany({
        where: { userId: user.id },
        include: {
          test: true,
          attempt: true,
        },
        orderBy: { purchasedAt: "desc" },
      }),
      db.testAttempt.findMany({
        where: { userId: user.id },
        include: { test: true },
        orderBy: { startedAt: "desc" },
      }),
    ])

    const profile = dbUser?.profile ?? null

    const parsedAttempts = attempts.map((a) => ({
      ...a,
      answers: safeParse(a.answers),
      results: safeParse(a.results),
    }))

    const parsedPurchases = purchases.map((p) => ({
      ...p,
      attempt: p.attempt
        ? {
            ...p.attempt,
            answers: safeParse(p.attempt.answers),
            results: safeParse(p.attempt.results),
          }
        : null,
    }))

    return NextResponse.json({
      user: dbUser
        ? {
            id: dbUser.id,
            name: dbUser.name,
            email: dbUser.email,
            role: dbUser.role,
            phone: dbUser.phone,
          }
        : { id: user.id, name: user.name, email: user.email, role: user.role, phone: null },
      profile,
      savedItems,
      purchases: parsedPurchases,
      attempts: parsedAttempts,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Dashboard error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
