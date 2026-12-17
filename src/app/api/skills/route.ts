import { NextResponse } from "next/server"
import { getSkillCatalog } from "@/lib/skill-intelligence-service"

// GET /api/skills — full skill catalog (categories + skills)
export async function GET() {
  try {
    const catalog = await getSkillCatalog()
    return NextResponse.json(catalog)
  } catch (e) {
    console.error("Skill catalog GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
