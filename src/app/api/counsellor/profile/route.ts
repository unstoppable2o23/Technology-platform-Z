import { NextResponse } from "next/server"
import { requireCounsellor } from "@/lib/session"
import { db } from "@/lib/db"
import { getUserPermissions } from "@/lib/permissions"
import { buildCounsellorUrl } from "@/lib/counsellor-url"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Returns the authenticated counsellor's own profile:
 *  - unique COUNSELLOR-ID (urlId)
 *  - full permanent referral URL: https://<site>/counsellor/<COUNSELLOR-ID>
 *  - organisation / specialisation / bio
 *  - their feature permissions (so the dashboard can show/hide modules)
 *  - counts of assigned students (referral / registration count)
 */
export async function GET() {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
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
    const shareUrl = buildCounsellorUrl(cp.urlId)
    return NextResponse.json({
      id: cp.id,
      urlId: cp.urlId,
      counsellorId: cp.urlId, // alias for clarity in the "My Referral URL" section
      shareUrl,
      organisation: cp.organisation,
      specialisation: cp.specialisation,
      bio: cp.bio,
      isActive: cp.isActive,
      studentCount: cp._count.students,
      referralCount: cp._count.students, // alias: students registered via this URL
      permissions,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
