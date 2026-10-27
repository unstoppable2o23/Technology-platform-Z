import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// POST /api/saved
// Auth required. Body: { itemType, itemId, title, subtitle?, meta? }
// Upserts a SavedItem for the current user (unique [userId, itemType, itemId]).
export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const body = await req.json()
    const { itemType, itemId, title, subtitle, meta } = body

    if (!itemType || !itemId || !title) {
      return NextResponse.json(
        { error: "itemType, itemId and title are required" },
        { status: 400 }
      )
    }

    const saved = await db.savedItem.upsert({
      where: {
        userId_itemType_itemId: {
          userId: user.id,
          itemType,
          itemId,
        },
      },
      update: { title, subtitle: subtitle ?? null, meta: meta ?? null },
      create: {
        userId: user.id,
        itemType,
        itemId,
        title,
        subtitle: subtitle ?? null,
        meta: meta ?? null,
      },
    })

    return NextResponse.json(saved)
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Saved POST error:", e)
    return NextResponse.json(
      { error: "Failed to save item" },
      { status: 500 }
    )
  }
}

// DELETE /api/saved
// Auth required. Body: { itemType, itemId }
export async function DELETE(req: Request) {
  try {
    const user = await requireUser()
    const body = await req.json()
    const { itemType, itemId } = body

    if (!itemType || !itemId) {
      return NextResponse.json(
        { error: "itemType and itemId are required" },
        { status: 400 }
      )
    }

    await db.savedItem.deleteMany({
      where: { userId: user.id, itemType, itemId },
    })

    return NextResponse.json({ ok: true })
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Saved DELETE error:", e)
    return NextResponse.json(
      { error: "Failed to remove item" },
      { status: 500 }
    )
  }
}
