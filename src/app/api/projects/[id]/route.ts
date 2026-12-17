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

// DELETE /api/projects/[id] — delete a project (ownership checked)
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser()
    const { id } = await params

    const project = await db.project.findUnique({ where: { id } })
    if (!project) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile || project.studentProfileId !== profile.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await db.project.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Project DELETE error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PUT /api/projects/[id] — update a project (ownership checked)
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser()
    const { id } = await params
    const body = await req.json().catch(() => ({}))

    const project = await db.project.findUnique({ where: { id } })
    if (!project) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile || project.studentProfileId !== profile.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const updated = await db.project.update({
      where: { id },
      data: {
        title:
          typeof body.title === "string" && body.title.trim()
            ? body.title.trim()
            : undefined,
        description: body.description ?? undefined,
        category: body.category ?? undefined,
        technologies: normalizeJsonStringField(body.technologies),
        skillsDemonstrated: normalizeJsonStringField(body.skillsDemonstrated),
        projectUrl: body.projectUrl ?? undefined,
        completionDate: body.completionDate ?? undefined,
      },
    })

    return NextResponse.json({ project: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Project PUT error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
