import { NextResponse } from "next/server"
import { requireCounsellor } from "@/lib/session"
import { hasFeature } from "@/lib/permissions"
import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Update or delete a counselling note. Access is verified by ensuring the
 * note belongs to a student currently assigned to the requesting counsellor.
 *
 * PATCH supports:
 *  - editing note fields (title / discussion / outcome / status)
 *  - marking a follow-up as done or cancelled
 *  - rescheduling the follow-up
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params

    const ok = await hasFeature(user.id, user.role as "COUNSELLOR", "counsellor_tools")
    if (!ok) return NextResponse.json({ error: "Counsellor tools disabled" }, { status: 403 })

    // PHASE 9 (WP-3c): own CounsellorProfile under user scope first, then the
    // note + its StudentProfile under the counsellor's institution scope (the
    // note's student is a row of ANOTHER user — RLS needs the tenant GUC to
    // keep the include visible; platform-level counsellors keep NULL-tenant
    // parity). On SQLite this is a plain transaction.
    const cp = await withUserTransaction(user.id, null, (tx) =>
      tx.counsellorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, isActive: true, institutionId: true },
      }),
    )
    if (!cp || !cp.isActive) {
      return NextResponse.json({ error: "Counsellor not active" }, { status: 403 })
    }
    const note = await withUserTransaction(user.id, cp.institutionId, (tx) =>
      tx.counsellingNote.findUnique({
        where: { id },
        include: { studentProfile: { select: { id: true, counsellorId: true } } },
      }),
    )
    if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 })

    // Verify the note's student is assigned to this counsellor
    if (note.studentProfile.counsellorId !== cp.id) {
      return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })
    }

    const body = await req.json()
    const data: Record<string, unknown> = {}

    if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim().slice(0, 200)
    if (typeof body.discussion === "string") data.discussion = body.discussion.slice(0, 5000)
    if (typeof body.outcome === "string") data.outcome = body.outcome.slice(0, 5000)
    if (["on-track", "needs-attention", "at-risk"].includes(body.studentStatus)) data.studentStatus = body.studentStatus
    if (body.studentStatus === null) data.studentStatus = null

    // Follow-up actions
    if (body.followUpAction === "done") {
      data.followUpStatus = "done"
    } else if (body.followUpAction === "cancel") {
      data.followUpStatus = "cancelled"
    } else if (body.followUpAction === "reopen") {
      data.followUpStatus = "pending"
    } else if (body.followUpDate !== undefined) {
      const d = body.followUpDate ? new Date(body.followUpDate) : null
      if (d && !isNaN(d.getTime())) {
        data.followUpDate = d
        data.followUpStatus = "pending"
      } else {
        data.followUpDate = null
        data.followUpStatus = "none"
      }
      if (typeof body.followUpNote === "string") data.followUpNote = body.followUpNote.slice(0, 1000)
    }

    const updated = await db.counsellingNote.update({ where: { id }, data })
    return NextResponse.json({ ok: true, note: updated })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params

    const ok = await hasFeature(user.id, user.role as "COUNSELLOR", "counsellor_tools")
    if (!ok) return NextResponse.json({ error: "Counsellor tools disabled" }, { status: 403 })

    // PHASE 9 (WP-3c): same scoping as PATCH (own profile, then tenant-scoped
    // note + student include).
    const cp = await withUserTransaction(user.id, null, (tx) =>
      tx.counsellorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, isActive: true, institutionId: true },
      }),
    )
    if (!cp || !cp.isActive) {
      return NextResponse.json({ error: "Counsellor not active" }, { status: 403 })
    }
    const note = await withUserTransaction(user.id, cp.institutionId, (tx) =>
      tx.counsellingNote.findUnique({
        where: { id },
        include: { studentProfile: { select: { counsellorId: true } } },
      }),
    )
    if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 })

    if (note.studentProfile.counsellorId !== cp.id) {
      return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })
    }

    await db.counsellingNote.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
