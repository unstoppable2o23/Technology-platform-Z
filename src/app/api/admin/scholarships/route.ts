import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

export async function GET() {
  try {
    await requireAdmin()
    const items = await db.scholarship.findMany({
      include: { country: true },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ items })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin scholarships GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json()
    if (!body.name || !body.eligibility || !body.description) {
      return NextResponse.json(
        { error: "Name, eligibility and description are required" },
        { status: 400 }
      )
    }
    const created = await db.scholarship.create({
      data: {
        name: String(body.name),
        provider: body.provider ? String(body.provider) : null,
        countryId: body.countryId ? String(body.countryId) : null,
        amount: body.amount ? String(body.amount) : null,
        eligibility: String(body.eligibility),
        deadline: body.deadline ? String(body.deadline) : null,
        description: String(body.description),
        type: body.type ? String(body.type) : null,
        level: body.level ? String(body.level) : null,
        officialLink: body.officialLink ? String(body.officialLink) : null,
      },
      include: { country: true },
    })
    return NextResponse.json({ item: created }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin scholarships POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
