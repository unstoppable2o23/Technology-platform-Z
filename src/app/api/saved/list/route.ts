import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// GET /api/saved/list
// Auth required. Returns the current user's saved items as a flat array.
export async function GET() {
  try {
    const user = await requireUser()
    const items = await db.savedItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json(items)
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Saved list GET error:", e)
    return NextResponse.json(
      { error: "Failed to load saved items" },
      { status: 500 }
    )
  }
}
