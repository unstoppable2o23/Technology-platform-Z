import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// DELETE /api/achievements/[id] — delete an achievement (ownership checked)
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser()
    const { id } = await params

    const achievement = await db.achievement.findUnique({ where: { id } })
    if (!achievement) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile || achievement.studentProfileId !== profile.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await db.achievement.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Achievement DELETE error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PUT /api/achievements/[id] — update an achievement (ownership checked)
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser()
    const { id } = await params
    const body = await req.json().catch(() => ({}))

    const achievement = await db.achievement.findUnique({ where: { id } })
    if (!achievement) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile || achievement.studentProfileId !== profile.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const updated = await db.achievement.update({
      where: { id },
      data: {
        title:
          typeof body.title === "string" && body.title.trim()
            ? body.title.trim()
            : undefined,
        description: body.description ?? undefined,
        category:
          typeof body.category === "string" && body.category.trim()
            ? body.category.trim()
            : undefined,
        issuingOrganization: body.issuingOrganization ?? undefined,
        achievementDate: body.achievementDate ?? undefined,
        verificationUrl: body.verificationUrl ?? undefined,
      },
    })

    return NextResponse.json({ achievement: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Achievement PUT error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
