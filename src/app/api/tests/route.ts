import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

export async function GET() {
  const denied = await guardModuleApi("psychometric_assessments")
  if (denied) return denied
  try {
    const tests = await db.psychometricTest.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: "asc" },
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
    })

    return NextResponse.json(tests)
  } catch (e) {
    console.error("Tests GET error:", e)
    return NextResponse.json(
      { error: "Failed to load tests" },
      { status: 500 }
    )
  }
}
