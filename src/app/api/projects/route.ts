import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// Accepts a value that may be a JSON string, an array, or an object and
// returns a normalized JSON string suitable for storage in a String column.
function normalizeJsonStringField(value: any): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null || value === "") return null
  if (typeof value === "string") return value
  try {
    return JSON.stringify(value)
  } catch {
    return undefined
  }
}

// GET /api/projects — list current user's projects
export async function GET() {
  try {
    const user = await requireUser()

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile) {
      return NextResponse.json({ projects: [] })
    }

    const projects = await db.project.findMany({
      where: { studentProfileId: profile.id },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ projects })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Projects GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/projects — create a new project
export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const body = await req.json().catch(() => ({}))

    if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json({ error: "title is required" }, { status: 400 })
    }

    // Ensure the student profile exists before creating the project
    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    })

    const project = await db.project.create({
      data: {
        studentProfileId: profile.id,
        title: body.title.trim(),
        description: body.description ?? null,
        category: body.category ?? null,
        technologies: normalizeJsonStringField(body.technologies) ?? null,
        skillsDemonstrated:
          normalizeJsonStringField(body.skillsDemonstrated) ?? null,
        projectUrl: body.projectUrl ?? null,
        completionDate: body.completionDate ?? null,
      },
    })

    return NextResponse.json({ project }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Projects POST error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
