import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// DELETE /api/achievements/[id]
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await guardModuleApi("achievements")
  if (denied) return denied
  try {
    const user = await requireUser()
    const { id } = await params
    const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
    if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 })

    await db.achievement.deleteMany({ where: { id, studentProfileId: profile.id } })
    return NextResponse.json({ success: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PATCH /api/achievements/[id] — update
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await guardModuleApi("achievements")
  if (denied) return denied
  try {
    const user = await requireUser()
    const { id } = await params
    const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
    if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, any> = {}
    for (const f of ["title", "description", "category", "issuingOrganization", "achievementDate", "verificationUrl"]) {
      if (body[f] !== undefined) data[f] = body[f]
    }

    const achievement = await db.achievement.updateMany({
      where: { id, studentProfileId: profile.id },
      data,
    })
    return NextResponse.json({ success: true, count: achievement.count })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
