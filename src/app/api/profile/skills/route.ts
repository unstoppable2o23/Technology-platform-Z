import { NextResponse } from "next/server"
import {
  getStudentSkills,
  addStudentSkill,
} from "@/lib/skill-intelligence-service"

// GET /api/profile/skills — all student skills grouped by status
export async function GET() {
  try {
    const skills = await getStudentSkills()
    return NextResponse.json({ skills })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Student skills GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/profile/skills — add a skill
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const skill = await addStudentSkill({
      skillName: String(body.skillName || ""),
      proficiencyLevel: body.proficiencyLevel,
      skillStatus: body.skillStatus,
      priority: body.priority,
      source: body.source,
    })
    return NextResponse.json({ skill })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Student skill POST error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
