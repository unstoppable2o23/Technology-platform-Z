import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"
import { defaultPermissionsFor, setUserPermissions } from "@/lib/permissions"

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { name, email, password, counsellorReferralId } = body
    if (!name || !email || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 })
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 })
    }
    const existing = await db.user.findUnique({ where: { email: email.toLowerCase() } })
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 })
    }

    // If a counsellor referral id was supplied, verify it before linking.
    // The URL id is non-guessable; we only link when it resolves to an
    // ACTIVE counsellor. Otherwise we still create the student, just unlinked.
    let counsellorProfileId: string | null = null
    let counsellorName: string | null = null
    if (typeof counsellorReferralId === "string" && counsellorReferralId.trim()) {
      const cp = await db.counsellorProfile.findUnique({
        where: { urlId: counsellorReferralId.trim() },
        include: { user: { select: { name: true } } },
      })
      if (cp && cp.isActive) {
        counsellorProfileId = cp.id
        counsellorName = cp.user.name
      }
    }

    const user = await db.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        password: hashPassword(password),
        role: "STUDENT",
        profile: {
          create: counsellorProfileId
            ? { counsellorId: counsellorProfileId }
            : {},
        },
      },
    })

    // Initialise default permissions for the new student.
    const defaults = defaultPermissionsFor("STUDENT")
    await setUserPermissions(user.id, defaults)

    return NextResponse.json({
      ok: true,
      linkedCounsellor: counsellorName,
    })
  } catch (e) {
    console.error("Signup error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
