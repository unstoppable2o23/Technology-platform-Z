import { NextResponse } from "next/server"
import { getRecentActivity } from "@/lib/student-profile-service"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// GET /api/profile/activity — recent student activity for the dashboard
export async function GET() {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const activities = await getRecentActivity(10)
    return NextResponse.json({ activities })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Activity GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
