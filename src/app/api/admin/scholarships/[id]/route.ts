import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await req.json()
    const existing = await db.scholarship.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })

    const updated = await db.scholarship.update({
      where: { id },
      data: {
        name: body.name != null ? String(body.name) : undefined,
        provider: body.provider !== undefined ? (body.provider ? String(body.provider) : null) : undefined,
        countryId: body.countryId !== undefined ? (body.countryId ? String(body.countryId) : null) : undefined,
        amount: body.amount !== undefined ? (body.amount ? String(body.amount) : null) : undefined,
        eligibility: body.eligibility != null ? String(body.eligibility) : undefined,
        deadline: body.deadline !== undefined ? (body.deadline ? String(body.deadline) : null) : undefined,
        description: body.description != null ? String(body.description) : undefined,
        type: body.type !== undefined ? (body.type ? String(body.type) : null) : undefined,
        level: body.level !== undefined ? (body.level ? String(body.level) : null) : undefined,
        officialLink: body.officialLink !== undefined ? (body.officialLink ? String(body.officialLink) : null) : undefined,
      },
      include: { country: true },
    })
    return NextResponse.json({ item: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin scholarships PUT:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const existing = await db.scholarship.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.scholarship.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin scholarships DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
