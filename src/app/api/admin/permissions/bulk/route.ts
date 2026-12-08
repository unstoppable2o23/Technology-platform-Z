import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"
import { bulkSetFeature, featureCatalogue } from "@/lib/permissions"
import { logAudit } from "@/lib/audit"

/**
 * Super Admin: bulk toggle a single feature for every user of a given role.
 * Body: { role: "STUDENT" | "COUNSELLOR", feature: string, enabled: boolean }
 *
 * Useful for "disable Test Interpreter for all counsellors" or
 * "enable mock tests for all students" type operations.
 */
export async function PUT(req: Request) {
  try {
    const admin = await requireAdmin()
    const { role, feature, enabled } = await req.json()
    if (role !== "STUDENT" && role !== "COUNSELLOR") {
      return NextResponse.json({ error: "role must be STUDENT or COUNSELLOR" }, { status: 400 })
    }
    if (typeof feature !== "string" || typeof enabled !== "boolean") {
      return NextResponse.json({ error: "feature and enabled are required" }, { status: 400 })
    }
    const validKeys = featureCatalogue(role).map((f) => f.key)
    if (!validKeys.includes(feature)) {
      return NextResponse.json({ error: `Feature ${feature} is not valid for role ${role}` }, { status: 400 })
    }

    const results = await bulkSetFeature(role, feature, enabled)

    await logAudit({
      actorId: admin.id,
      targetUserId: "bulk",
      action: "BULK_UPDATE",
      scope: role === "COUNSELLOR" ? "BULK_COUNSELLORS" : "BULK_STUDENTS",
      feature,
      newValue: { role, feature, enabled, affected: results.length },
      note: `Bulk set ${feature}=${enabled} for ${results.length} ${role.toLowerCase()}(s)`,
    })

    return NextResponse.json({ ok: true, affected: results.length })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}

/**
 * Super Admin: returns the catalogue + counts of users per role, so the bulk
 * control panel can render the right toggles.
 */
export async function GET() {
  try {
    await requireAdmin()
    const students = await db.user.count({ where: { role: "STUDENT" } })
    const counsellors = await db.user.count({ where: { role: "COUNSELLOR" } })
    return NextResponse.json({
      studentFeatures: featureCatalogue("STUDENT"),
      counsellorFeatures: featureCatalogue("COUNSELLOR"),
      counts: { STUDENT: students, COUNSELLOR: counsellors },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
