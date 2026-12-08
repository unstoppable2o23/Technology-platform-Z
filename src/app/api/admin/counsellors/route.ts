import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"
import {
  generateCounsellorUrlId,
  defaultPermissionsFor,
  setUserPermissions,
} from "@/lib/permissions"
import { logAudit } from "@/lib/audit"
import { buildCounsellorUrl } from "@/lib/counsellor-url"

/**
 * Super Admin: create a new counsellor account.
 * A unique, non-guessable COUNSELLOR-ID is generated automatically and a
 * permanent referral URL of the form https://<site>/counsellor/<ID> is
 * returned. Test Interpreter (and all other default counsellor features)
 * are enabled by default — the Super Admin can disable them later from the
 * permission management panel.
 */
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin()
    const body = await req.json()
    const { name, email, password, organisation, specialisation, bio } = body
    if (!name || !email || !password) {
      return NextResponse.json({ error: "name, email and password are required" }, { status: 400 })
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 })
    }
    const existing = await db.user.findUnique({ where: { email: email.toLowerCase() } })
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 })
    }

    const urlId = generateCounsellorUrlId()
    const user = await db.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        password: hashPassword(password),
        role: "COUNSELLOR",
        counsellorProfile: {
          create: {
            urlId,
            organisation: organisation || null,
            specialisation: specialisation || null,
            bio: bio || null,
            isActive: true,
          },
        },
      },
      include: { counsellorProfile: true },
    })

    // Initialise default permissions (Test Interpreter ON by default).
    const defaults = defaultPermissionsFor("COUNSELLOR")
    await setUserPermissions(user.id, defaults)

    await logAudit({
      actorId: admin.id,
      targetUserId: user.id,
      action: "COUNSELLOR_CREATE",
      scope: "INDIVIDUAL",
      newValue: { urlId, organisation, specialisation, permissions: defaults },
      note: `Counsellor ${name} created with default permissions`,
    })

    return NextResponse.json({
      ok: true,
      userId: user.id,
      urlId,
      counsellorId: urlId,
      shareUrl: buildCounsellorUrl(urlId),
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}

/** Super Admin: list all counsellors with their URL + student counts. */
export async function GET() {
  try {
    await requireAdmin()
    const counsellors = await db.counsellorProfile.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, createdAt: true } },
        _count: { select: { students: true } },
      },
    })
    return NextResponse.json({
      counsellors: counsellors.map((c) => ({
        id: c.id,
        userId: c.user.id,
        name: c.user.name,
        email: c.user.email,
        phone: c.user.phone,
        urlId: c.urlId,
        counsellorId: c.urlId,
        shareUrl: buildCounsellorUrl(c.urlId),
        organisation: c.organisation,
        specialisation: c.specialisation,
        bio: c.bio,
        isActive: c.isActive,
        studentCount: c._count.students,
        createdAt: c.createdAt,
      })),
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
