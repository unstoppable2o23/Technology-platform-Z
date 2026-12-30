import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// GET /api/achievements — current student's achievements
export async function GET() {
  const denied = await guardModuleApi("achievements")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
    if (!profile) return NextResponse.json({ achievements: [] })

    const achievements = await db.achievement.findMany({
      where: { studentProfileId: profile.id },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ achievements })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    console.error("Achievements GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/achievements — add a new achievement
export async function POST(req: Request) {
  const denied = await guardModuleApi("achievements")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    })
    const body = await req.json().catch(() => ({}))

    const achievement = await db.achievement.create({
      data: {
        studentProfileId: profile.id,
        title: String(body.title || ""),
        description: body.description || null,
        category: String(body.category || "Academic"),
        issuingOrganization: body.issuingOrganization || null,
        achievementDate: body.achievementDate || null,
        verificationUrl: body.verificationUrl || null,
      },
    })
    return NextResponse.json({ achievement })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    console.error("Achievement POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
