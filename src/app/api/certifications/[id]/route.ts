import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

// DELETE /api/certifications/[id] — delete a certification (ownership checked)
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser()
    const { id } = await params

    const certification = await db.certification.findUnique({ where: { id } })
    if (!certification) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile || certification.studentProfileId !== profile.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await db.certification.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Certification DELETE error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PUT /api/certifications/[id] — update a certification (ownership checked)
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser()
    const { id } = await params
    const body = await req.json().catch(() => ({}))

    const certification = await db.certification.findUnique({ where: { id } })
    if (!certification) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    })

    if (!profile || certification.studentProfileId !== profile.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const updated = await db.certification.update({
      where: { id },
      data: {
        name:
          typeof body.name === "string" && body.name.trim()
            ? body.name.trim()
            : undefined,
        issuingOrganization: body.issuingOrganization ?? undefined,
        subject: body.subject ?? undefined,
        issueDate: body.issueDate ?? undefined,
        expirationDate: body.expirationDate ?? undefined,
        credentialId: body.credentialId ?? undefined,
        verificationUrl: body.verificationUrl ?? undefined,
        verificationStatus: body.verificationStatus ?? undefined,
      },
    })

    return NextResponse.json({ certification: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Certification PUT error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
