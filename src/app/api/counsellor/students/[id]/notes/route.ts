import { NextResponse } from "next/server"
import { requireCounsellor, verifyCounsellorStudentAccess } from "@/lib/session"
import { hasFeature } from "@/lib/permissions"
import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Counselling notes for a single assigned student.
 *
 * GET  -> list all notes (newest first). Private to the counsellor.
 * POST -> create a note; optionally schedules a follow-up.
 *
 * Both gated on: assignment verification + `counsellor_tools` feature.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params

    const ok = await hasFeature(user.id, user.role as "COUNSELLOR", "counsellor_tools")
    if (!ok) return NextResponse.json({ error: "Counsellor tools disabled" }, { status: 403 })

    const student = await verifyCounsellorStudentAccess(user.id, id)
    if (!student) return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })

    // PHASE 9 (WP-3c): read inside the verified student's scope (CounsellingNote
    // has no policy yet — future-proofed; behaviour identical on SQLite).
    const notes = await withUserTransaction(student.user.id, student.institutionId, (tx) =>
      tx.counsellingNote.findMany({
        where: { studentProfileId: id },
        orderBy: { meetingDate: "desc" },
        take: 100,
      }),
    )

    return NextResponse.json({ notes })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params

    const ok = await hasFeature(user.id, user.role as "COUNSELLOR", "counsellor_tools")
    if (!ok) return NextResponse.json({ error: "Counsellor tools disabled" }, { status: 403 })

    const student = await verifyCounsellorStudentAccess(user.id, id)
    if (!student) return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })

    const cp = await withUserTransaction(user.id, null, (tx) =>
      tx.counsellorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      }),
    )
    if (!cp) return NextResponse.json({ error: "No counsellor profile" }, { status: 400 })

    const body = await req.json()
    const title = typeof body.title === "string" ? body.title.trim() : ""
    if (!title) return NextResponse.json({ error: "A note title is required" }, { status: 400 })

    const studentStatus = ["on-track", "needs-attention", "at-risk"].includes(body.studentStatus)
      ? body.studentStatus
      : null

    const followUpDate = body.followUpDate ? new Date(body.followUpDate) : null
    const hasFollowUp = followUpDate && !isNaN(followUpDate.getTime())

    const note = await db.counsellingNote.create({
      data: {
        counsellorId: cp.id,
        studentProfileId: id,
        title: title.slice(0, 200),
        meetingDate: body.meetingDate ? new Date(body.meetingDate) : new Date(),
        discussion: typeof body.discussion === "string" ? body.discussion.slice(0, 5000) : null,
        outcome: typeof body.outcome === "string" ? body.outcome.slice(0, 5000) : null,
        studentStatus,
        followUpDate: hasFollowUp ? followUpDate : null,
        followUpNote:
          hasFollowUp && typeof body.followUpNote === "string" ? body.followUpNote.slice(0, 1000) : null,
        followUpStatus: hasFollowUp ? "pending" : "none",
      },
    })

    return NextResponse.json({ ok: true, note })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
