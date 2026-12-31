import { NextResponse } from "next/server"
import { requireCounsellor } from "@/lib/session"
import { withUserTransaction } from "@/lib/tenant/client"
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
 *
 * PHASE 9 (WP-3c): CounsellorProfile (own row) is read under user scope;
 * the assigned-student count reads StudentProfile rows of OTHER users, so it
 * runs in a second transaction under the counsellor's institution scope
 * (platform-level counsellors keep NULL-tenant parity). On SQLite these are
 * plain transactions — behaviour identical.
 */
export async function GET() {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const cp = await withUserTransaction(user.id, null, (tx) =>
      tx.counsellorProfile.findUnique({
        where: { userId: user.id },
      }),
    )
    if (!cp) {
      return NextResponse.json({ error: "No counsellor profile for this account" }, { status: 404 })
    }
    // Same filter the CounsellorProfile.students relation uses (counsellorId
    // FK) — read under the counsellor's tenant scope so the count stays
    // accurate under RLS.
    const studentCount = await withUserTransaction(user.id, cp.institutionId, (tx) =>
      tx.studentProfile.count({ where: { counsellorId: cp.id } }),
    )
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
      studentCount,
      referralCount: studentCount, // alias: students registered via this URL
      permissions,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
