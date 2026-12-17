import { NextResponse } from "next/server"
import { getRecentActivity } from "@/lib/student-profile-service"

// GET /api/profile/activity — recent student activity for the dashboard
export async function GET() {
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
