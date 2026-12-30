import { NextResponse } from "next/server"
import { removeStudentSkill, updateSkillProficiency } from "@/lib/skill-intelligence-service"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// DELETE /api/profile/skills/[skillName]?skillStatus=Y — remove a skill
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ skillName: string }> },
) {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const { skillName } = await params
    const { searchParams } = new URL(req.url)
    const skillStatus = searchParams.get("skillStatus") || "have"

    if (!skillName) {
      return NextResponse.json({ error: "skillName is required" }, { status: 400 })
    }

    await removeStudentSkill(skillName, skillStatus)
    return NextResponse.json({ success: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Student skill DELETE error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PATCH /api/profile/skills/[skillName] — update proficiency
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ skillName: string }> },
) {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const { skillName } = await params
    const body = await req.json().catch(() => ({}))

    if (body.proficiencyLevel) {
      await updateSkillProficiency(skillName, body.proficiencyLevel)
    }

    return NextResponse.json({ success: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Student skill PATCH error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
