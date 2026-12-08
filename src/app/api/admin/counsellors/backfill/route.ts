import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"
import { generateCounsellorUrlId } from "@/lib/permissions"
import { buildCounsellorUrl } from "@/lib/counsellor-url"
import { logAudit } from "@/lib/audit"

/**
 * Super Admin: ensure every existing counsellor has a unique urlId + referral
 * URL. Counsellors created through the normal flow already have one, but this
 * endpoint guarantees backfill for any legacy rows that might be missing one
 * (e.g. imported from an external system).
 *
 * Returns the list of counsellors that were backfilled, plus the full list of
 * current referral URLs for verification.
 */
export async function POST() {
  try {
    const admin = await requireAdmin()
    const all = await db.counsellorProfile.findMany({
      include: { user: { select: { id: true, name: true } } },
    })
    const backfilled: { id: string; name: string; urlId: string; shareUrl: string }[] = []
    for (const cp of all) {
      if (!cp.urlId) {
        const urlId = generateCounsellorUrlId()
        await db.counsellorProfile.update({ where: { id: cp.id }, data: { urlId } })
        backfilled.push({
          id: cp.id,
          name: cp.user.name,
          urlId,
          shareUrl: buildCounsellorUrl(urlId),
        })
      }
    }
    if (backfilled.length > 0) {
      await logAudit({
        actorId: admin.id,
        targetUserId: "bulk",
        action: "COUNSELLOR_URL_BACKFILL",
        scope: "BULK_COUNSELLORS",
        newValue: { backfilled: backfilled.length },
        note: `Backfilled unique referral URLs for ${backfilled.length} counsellor(s)`,
      })
    }
    // Return the full current list for verification.
    const current = await db.counsellorProfile.findMany({
      select: { id: true, urlId: true, user: { select: { name: true } } },
    })
    return NextResponse.json({
      ok: true,
      backfilledCount: backfilled.length,
      backfilled,
      all: current.map((c) => ({
        id: c.id,
        name: c.user.name,
        urlId: c.urlId,
        shareUrl: buildCounsellorUrl(c.urlId),
      })),
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
