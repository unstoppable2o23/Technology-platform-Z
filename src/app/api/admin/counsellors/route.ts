import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"
import {
  generateCounsellorUrlId,
  defaultPermissionsFor,
} from "@/lib/permissions"
import { logAudit } from "@/lib/audit"
import { buildCounsellorUrl } from "@/lib/counsellor-url"

// Simple email format check (deliberately permissive — RFC 5322 is too complex
// for a regex; we only block obviously malformed input).
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Map a raw Prisma / runtime error to a human-friendly message + HTTP status.
 * Keeps the API response short and actionable instead of leaking a 2 KB Prisma
 * stack trace to the Super Admin UI.
 */
function toHttpError(e: unknown): { status: number; message: string } {
  const raw = e instanceof Error ? e.message : String(e)
  // Prisma unique-constraint violation (P2002) — usually a duplicate email.
  if (raw.includes("Unique constraint failed") || raw.includes("P2002")) {
    return { status: 409, message: "An account with this email already exists." }
  }
  if (raw === "UNAUTHORIZED") return { status: 401, message: "You must be logged in." }
  if (raw === "FORBIDDEN")
    return { status: 403, message: "Only the Super Admin can create counsellor accounts." }
  if (raw.includes("AlreadyExists"))
    return { status: 409, message: "An account with this email already exists." }
  // PrismaClientValidationError — usually a missing required field or a type
  // mismatch after a schema change.
  if (raw.includes("PrismaClientValidationError"))
    return {
      status: 500,
      message:
        "Database schema mismatch — the CounsellorProfile/Permission/AuditLog tables may not exist yet. Run `prisma db push` against the production database.",
    }
  if (raw.includes("does not exist in the current database"))
    return {
      status: 500,
      message:
        "A required database table is missing. Run `prisma db push` against the production database to create the new tables.",
    }
  // Fallback — surface a trimmed version of the real error so the admin can
  // act on it, but cap the length so the toast stays readable.
  return { status: 500, message: raw.slice(0, 300) }
}

/**
 * Super Admin: create a new counsellor account.
 *
 * Creates THREE records atomically inside a single Prisma transaction so the
 * authentication account, counsellor profile, and permission record are always
 * in sync — if any step fails, nothing is persisted (no orphan auth accounts):
 *
 *   1. User            — auth account (email + hashed password + COUNSELLOR role + phone)
 *   2. CounsellorProfile — unique COUNSELLOR-ID, referral URL, organisation, etc.
 *   3. Permission      — default feature map with Test Interpreter ON
 *
 * The audit log entry is written AFTER the transaction commits (a failed audit
 * write must never roll back a successful account creation).
 */
export async function POST(req: Request) {
  let adminId: string | null = null
  try {
    const admin = await requireAdmin()
    adminId = admin.id

    const body = await req.json().catch(() => ({} as Record<string, unknown>))
    const name = typeof body.name === "string" ? body.name.trim() : ""
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const password = typeof body.password === "string" ? body.password : ""
    const phone = typeof body.phone === "string" ? body.phone.trim() : null
    const organisation =
      typeof body.organisation === "string" && body.organisation.trim()
        ? body.organisation.trim()
        : null
    const specialisation =
      typeof body.specialisation === "string" && body.specialisation.trim()
        ? body.specialisation.trim()
        : null
    const bio =
      typeof body.bio === "string" && body.bio.trim() ? body.bio.trim() : null

    // ---- Field-level validation (before touching the database) -----------
    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Name, email and password are required." },
        { status: 400 },
      )
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 },
      )
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 },
      )
    }

    // ---- Duplicate-email check (fast, before the transaction) ------------
    const existing = await db.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      )
    }

    // ---- Atomic creation: User + CounsellorProfile + Permission ----------
    const urlId = generateCounsellorUrlId()
    const defaults = defaultPermissionsFor("COUNSELLOR") // Test Interpreter ON

    const created = await db.$transaction(async (tx) => {
      // 1. Auth account
      const user = await tx.user.create({
        data: {
          name,
          email,
          password: hashPassword(password),
          role: "COUNSELLOR",
          phone,
          counsellorProfile: {
            create: {
              urlId,
              organisation,
              specialisation,
              bio,
              isActive: true,
            },
          },
        },
        include: { counsellorProfile: true },
      })

      // 2. Permission record (Test Interpreter enabled by default)
      await tx.permission.upsert({
        where: { userId: user.id },
        update: { features: JSON.stringify(defaults) },
        create: { userId: user.id, features: JSON.stringify(defaults) },
      })

      return user
    })

    // ---- Audit log (after commit — non-blocking) -------------------------
    await logAudit({
      actorId: admin.id,
      targetUserId: created.id,
      action: "COUNSELLOR_CREATE",
      scope: "INDIVIDUAL",
      newValue: {
        urlId,
        email,
        phone,
        organisation,
        specialisation,
        permissions: defaults,
      },
      note: `Counsellor ${name} created with default permissions (Test Interpreter ON).`,
    }).catch(() => {
      // Audit log failure must never break the response — the account was
      // created successfully and that's what the admin needs to know.
    })

    return NextResponse.json({
      ok: true,
      userId: created.id,
      urlId,
      counsellorId: urlId,
      shareUrl: buildCounsellorUrl(urlId),
      name: created.name,
      email: created.email,
      permissions: defaults,
    })
  } catch (e) {
    const { status, message } = toHttpError(e)
    console.error("[admin/counsellors POST]", e)
    return NextResponse.json({ error: message }, { status })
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
    const { status, message } = toHttpError(e)
    return NextResponse.json({ error: message }, { status })
  }
}
