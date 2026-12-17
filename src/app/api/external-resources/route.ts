import { NextResponse } from "next/server"
import { db } from "@/lib/db"

// GET /api/external-resources — public read with optional type filter
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const resourceType = searchParams.get("type")

    const where: Record<string, unknown> = { isPublished: true }
    if (resourceType && resourceType !== "all") where.resourceType = resourceType

    const resources = await db.externalResource.findMany({
      where,
      orderBy: { resourceType: "asc" },
    })
    return NextResponse.json({ resources })
  } catch (e) {
    console.error("External resources GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
