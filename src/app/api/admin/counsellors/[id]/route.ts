import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"
import { logAudit } from "@/lib/audit"

/**
 * Super Admin: activate / deactivate a counsellor account.
 * Deactivating does NOT delete the counsellor or their students; it simply
 * makes their referral URL stop accepting new students and blocks them from
 * logging in to the counsellor dashboard.
 *
 * Body: { isActive: boolean }
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin()
    const { id } = await ctx.params
    const { isActive } = await req.json()
    if (typeof isActive !== "boolean") {
      return NextResponse.json({ error: "isActive is required" }, { status: 400 })
    }
    const cp = await db.counsellorProfile.findUnique({
      where: { id },
      include: { user: { select: { id: true, name: true } } },
    })
    if (!cp) return NextResponse.json({ error: "Counsellor not found" }, { status: 404 })

    const before = cp.isActive
    if (before === isActive) {
      return NextResponse.json({ ok: true, isActive: before, unchanged: true })
    }

    await db.counsellorProfile.update({ where: { id }, data: { isActive } })

    await logAudit({
      actorId: admin.id,
      targetUserId: cp.user.id,
      action: "COUNSELLOR_STATUS",
      scope: "INDIVIDUAL",
      oldValue: { isActive: before },
      newValue: { isActive },
      note: `Counsellor ${cp.user.name} ${isActive ? "activated" : "deactivated"}`,
    })

    return NextResponse.json({ ok: true, isActive })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
