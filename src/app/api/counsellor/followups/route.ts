import { NextResponse } from "next/server"
import { requireCounsellor } from "@/lib/session"
import { hasFeature } from "@/lib/permissions"
import { withUserTransaction } from "@/lib/tenant/client"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Follow-up agenda for the authenticated counsellor.
 * Returns every PENDING follow-up across all assigned students, sorted by
 * date (overdue first). Includes the student's name so the dashboard can
 * render a "who + what + when" agenda.
 *
 * PHASE 9 (WP-3c): the agenda reads each note's StudentProfile (an RLS-
 * protected row of ANOTHER user) — the whole read runs under the
 * counsellor's institution scope so the nested student rows stay visible
 * (platform-level counsellors keep NULL-tenant parity). On SQLite this is a
 * plain transaction — behaviour identical.
 */
export async function GET() {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()

    const ok = await hasFeature(user.id, user.role as "COUNSELLOR", "counsellor_tools")
    if (!ok) return NextResponse.json({ error: "Counsellor tools disabled" }, { status: 403 })

    const cp = await withUserTransaction(user.id, null, (tx) =>
      tx.counsellorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, isActive: true, institutionId: true },
      }),
    )
    if (!cp || !cp.isActive) {
      return NextResponse.json({ error: "Counsellor not active" }, { status: 403 })
    }

    const notes = await withUserTransaction(user.id, cp.institutionId, (tx) =>
      tx.counsellingNote.findMany({
        where: {
          counsellorId: cp.id,
          followUpStatus: "pending",
          followUpDate: { not: null },
        },
        orderBy: { followUpDate: "asc" },
        include: {
          studentProfile: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      }),
    )

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const followups = notes.map((n) => {
      const due = n.followUpDate ? new Date(n.followUpDate) : null
      const overdue = due ? due < today : false
      return {
        id: n.id,
        studentProfileId: n.studentProfileId,
        studentName: n.studentProfile.user.name,
        studentEmail: n.studentProfile.user.email,
        noteTitle: n.title,
        followUpDate: n.followUpDate,
        followUpNote: n.followUpNote,
        overdue,
      }
    })

    return NextResponse.json({
      followups,
      pendingCount: followups.length,
      overdueCount: followups.filter((f) => f.overdue).length,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
