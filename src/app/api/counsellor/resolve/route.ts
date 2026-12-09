import { NextResponse } from "next/server"
import { db } from "@/lib/db"

/**
 * Public endpoint: resolve a counsellor by their unique URL id.
 * Returns only public-facing info (name, organisation, specialisation, bio).
 * No student data is exposed here — students must register/authenticate first.
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const urlId = url.searchParams.get("urlId")
  if (!urlId) {
    return NextResponse.json({ error: "Missing urlId" }, { status: 400 })
  }
  const cp = await db.counsellorProfile.findUnique({
    where: { urlId },
    include: { user: { select: { name: true } } },
  })
  if (!cp || !cp.isActive) {
    return NextResponse.json({ error: "Counsellor not found" }, { status: 404 })
  }
  return NextResponse.json({
    urlId: cp.urlId,
    name: cp.user.name,
    organisation: cp.organisation,
    specialisation: cp.specialisation,
    bio: cp.bio,
  })
}
