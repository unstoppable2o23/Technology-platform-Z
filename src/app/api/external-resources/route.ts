import { NextResponse } from "next/server"
import { db } from "@/lib/db"

// GET /api/external-resources — public list of published external resources
// Optional query param: resourceType (internship-portal | job-portal |
// skill-platform | career-resource)
// Returns all published resources when no filter is provided.
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const resourceType = searchParams.get("resourceType")

    const where: any = { isPublished: true }
    if (resourceType) where.resourceType = resourceType

    const resources = await db.externalResource.findMany({
      where,
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ resources })
  } catch (e: any) {
    console.error("External resources GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
