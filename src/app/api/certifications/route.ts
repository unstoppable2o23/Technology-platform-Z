import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// GET /api/certifications — list current user's certifications
export async function GET() {
  try {
    const user = await requireUser()

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile) {
      return NextResponse.json({ certifications: [] })
    }

    const certifications = await db.certification.findMany({
      where: { studentProfileId: profile.id },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ certifications })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Certifications GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/certifications — create a new certification
export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const body = await req.json().catch(() => ({}))

    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json({ error: "name is required" }, { status: 400 })
    }

    // Ensure the student profile exists before creating the certification
    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id },
      update: {},
    })

    const certification = await db.certification.create({
      data: {
        studentProfileId: profile.id,
        name: body.name.trim(),
        issuingOrganization: body.issuingOrganization ?? null,
        subject: body.subject ?? null,
        issueDate: body.issueDate ?? null,
        expirationDate: body.expirationDate ?? null,
        credentialId: body.credentialId ?? null,
        verificationUrl: body.verificationUrl ?? null,
        verificationStatus: body.verificationStatus || "not-verified",
      },
    })

    return NextResponse.json({ certification }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Certifications POST error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
