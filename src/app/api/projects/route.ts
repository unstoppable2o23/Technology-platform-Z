import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

export async function GET() {
  try {
    const user = await requireUser()
    const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
    if (!profile) return NextResponse.json({ projects: [] })

    const projects = await db.project.findMany({
      where: { studentProfileId: profile.id },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ projects })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    })
    const body = await req.json().catch(() => ({}))

    const project = await db.project.create({
      data: {
        studentProfileId: profile.id,
        title: String(body.title || ""),
        description: body.description || null,
        category: body.category || null,
        technologies: body.technologies || null,
        skillsDemonstrated: body.skillsDemonstrated || null,
        projectUrl: body.projectUrl || null,
        completionDate: body.completionDate || null,
      },
    })
    return NextResponse.json({ project })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
