import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { logAudit } from "@/lib/audit"

/**
 * Link an EXISTING (already-authenticated) student to a counsellor using the
 * counsellor's unique URL id. This handles the case where a student who
 * already has an account arrives via a counsellor's referral URL.
 *
 * Body: { urlId: string }
 * Security: the URL id is non-guessable and resolves to exactly one active
 * counsellor. A student can only be linked to one counsellor at a time; if
 * they are already linked, the existing link is preserved unless the admin
 * re-assigns them.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser()
    if (user.role !== "STUDENT") {
      return NextResponse.json({ error: "Only students can link to a counsellor" }, { status: 403 })
    }
    const { urlId } = await req.json()
    if (typeof urlId !== "string" || !urlId.trim()) {
      return NextResponse.json({ error: "urlId is required" }, { status: 400 })
    }
    const cp = await db.counsellorProfile.findUnique({
      where: { urlId: urlId.trim() },
      include: { user: { select: { name: true } } },
    })
    if (!cp || !cp.isActive) {
      return NextResponse.json({ error: "Counsellor not found or inactive" }, { status: 404 })
    }

    const existing = await db.studentProfile.findUnique({ where: { userId: user.id } })
    if (existing && existing.counsellorId && existing.counsellorId !== cp.id) {
      // Already linked to a different counsellor — do NOT silently reassign.
      return NextResponse.json({
        error: "You are already linked to another counsellor. Contact the admin to reassign.",
        alreadyLinked: true,
      }, { status: 409 })
    }

    if (existing) {
      await db.studentProfile.update({
        where: { userId: user.id },
        data: { counsellorId: cp.id },
      })
    } else {
      await db.studentProfile.create({
        data: { userId: user.id, counsellorId: cp.id },
      })
    }

    await logAudit({
      actorId: user.id,
      targetUserId: user.id,
      action: "STUDENT_LINK_COUNSELLOR",
      scope: "INDIVIDUAL",
      newValue: { counsellorId: cp.id, counsellorName: cp.user.name },
      note: `Student self-linked to counsellor ${cp.user.name} via referral URL`,
    })

    return NextResponse.json({ ok: true, counsellorName: cp.user.name })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
