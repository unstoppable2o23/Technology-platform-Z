import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// GET /api/achievements — list current user's achievements
export async function GET() {
  try {
    const user = await requireUser()

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile) {
      return NextResponse.json({ achievements: [] })
    }

    const achievements = await db.achievement.findMany({
      where: { studentProfileId: profile.id },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ achievements })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Achievements GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/achievements — create a new achievement
export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const body = await req.json().catch(() => ({}))

    if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json({ error: "title is required" }, { status: 400 })
    }

    // Ensure the student profile exists before creating the achievement
    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    })

    const achievement = await db.achievement.create({
      data: {
        studentProfileId: profile.id,
        title: body.title.trim(),
        description: body.description ?? null,
        category: body.category?.trim() || "general",
        issuingOrganization: body.issuingOrganization ?? null,
        achievementDate: body.achievementDate ?? null,
        verificationUrl: body.verificationUrl ?? null,
      },
    })

    return NextResponse.json({ achievement }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Achievements POST error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
