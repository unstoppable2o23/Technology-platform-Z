import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

// GET /api/certifications
export async function GET() {
  const denied = await guardModuleApi("achievements")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
    if (!profile) return NextResponse.json({ certifications: [] })

    const certifications = await db.certification.findMany({
      where: { studentProfileId: profile.id },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ certifications })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/certifications
export async function POST(req: Request) {
  const denied = await guardModuleApi("achievements")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    })
    const body = await req.json().catch(() => ({}))

    const certification = await db.certification.create({
      data: {
        studentProfileId: profile.id,
        name: String(body.name || ""),
        issuingOrganization: body.issuingOrganization || null,
        subject: body.subject || null,
        issueDate: body.issueDate || null,
        expirationDate: body.expirationDate || null,
        credentialId: body.credentialId || null,
        verificationUrl: body.verificationUrl || null,
        verificationStatus: body.verificationUrl ? "verification-link-provided" : "not-verified",
      },
    })
    return NextResponse.json({ certification })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
