import { NextResponse } from "next/server"
import { requireCounsellor } from "@/lib/session"
import { db } from "@/lib/db"
import { getUserPermissions } from "@/lib/permissions"

/**
 * Returns the authenticated counsellor's own profile:
 *  - unique referral URL id + full shareable URL
 *  - organisation / specialisation / bio
 *  - their feature permissions (so the dashboard can show/hide modules)
 *  - counts of assigned students
 */
export async function GET() {
  try {
    const user = await requireCounsellor()
    const cp = await db.counsellorProfile.findUnique({
      where: { userId: user.id },
      include: {
        _count: { select: { students: true } },
      },
    })
    if (!cp) {
      return NextResponse.json({ error: "No counsellor profile for this account" }, { status: 404 })
    }
    const permissions = await getUserPermissions(user.id, user.role as "COUNSELLOR")
    const origin =
      typeof process.env.NEXTAUTH_URL === "string" && process.env.NEXTAUTH_URL.length > 0
        ? process.env.NEXTAUTH_URL.replace(/\/$/, "")
        : ""
    const shareUrl = origin ? `${origin}/?ref=${cp.urlId}` : `/?ref=${cp.urlId}`
    return NextResponse.json({
      id: cp.id,
      urlId: cp.urlId,
      shareUrl,
      organisation: cp.organisation,
      specialisation: cp.specialisation,
      bio: cp.bio,
      isActive: cp.isActive,
      studentCount: cp._count.students,
      permissions,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
