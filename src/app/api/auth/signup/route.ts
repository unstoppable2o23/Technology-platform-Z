import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"
import { defaultPermissionsFor, setUserPermissions } from "@/lib/permissions"
import { assertRateLimit, RateLimitExceeded } from "@/lib/rate-limit"
import { logger } from "@/lib/observability/logger"

/**
 * Student signup.
 *
 * ---- Phase 2 tenant propagation ----
 * When the signup happens through a counsellor's referral URL, the new
 * student inherits that counsellor's INSTITUTION (both the
 * StudentProfile.institutionId record discriminator and an ACTIVE STUDENT
 * TenantMembership), provided the institution itself is ACTIVE. Direct
 * (referral-less) signups stay platform-level (institutionId = null) until an
 * institution claims/invites them — no data is ever silently attached to a
 * tenant the user never opted into.
 */
export async function POST(req: Request) {
  try {
    // Phase 8 security hardening: brute-force/abuse throttle on public signup
    // (12 attempts per minute per real client IP). The rightmost
    // x-forwarded-for entry is used — that is the value set by the trusted
    // edge (Vercel), so a spoofed client header cannot rotate the bucket key.
    // Loopback traffic (local dev/test harnesses sharing 127.0.0.1) is exempt;
    // the throttle itself is exercised end-to-end by
    // scripts/p8/test-phase8-security.ts using a pseudo external client IP.
    const xff = req.headers.get("x-forwarded-for") || ""
    const ip = (xff.split(",").pop() || "").trim() || "unknown"
    const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"])
    if (ip !== "unknown" && !LOOPBACK.has(ip)) assertRateLimit(`signup:${ip}`, 12, 60_000)

    const body = await req.json()
    const { name, email, password, counsellorReferralId } = body
    if (!name || !email || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 })
    }
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "A valid email address is required" }, { status: 400 })
    }
    // Phase 8 security audit: raised from 6 to 8 characters (OWASP guidance).
    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 })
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
    // Phase 2: the institution the new student should belong to (only when
    // the counsellor is attached to an ACTIVE institution).
    let studentInstitutionId: string | null = null
    if (typeof counsellorReferralId === "string" && counsellorReferralId.trim()) {
      const cp = await db.counsellorProfile.findUnique({
        where: { urlId: counsellorReferralId.trim() },
        include: {
          user: { select: { name: true } },
          institution: { select: { id: true, status: true } },
        },
      })
      if (cp && cp.isActive) {
        counsellorProfileId = cp.id
        counsellorName = cp.user.name
        if (cp.institutionId && cp.institution && cp.institution.status === "ACTIVE") {
          studentInstitutionId = cp.institutionId
        }
      }
    }

    const user = await db.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        password: hashPassword(password),
        role: "STUDENT",
        // The user's active tenant context starts at their first institution
        // (null for platform-level students — resolved fresh on every request).
        activeInstitutionId: studentInstitutionId,
        profile: {
          create: {
            ...(counsellorProfileId ? { counsellorId: counsellorProfileId } : {}),
            ...(studentInstitutionId ? { institutionId: studentInstitutionId } : {}),
          },
        },
        // Phase 2: STUDENT membership in the inherited institution, so the
        // user-institution mapping exists for future institution-level views.
        ...(studentInstitutionId
          ? {
              tenantMemberships: {
                create: {
                  institutionId: studentInstitutionId,
                  roleKey: "STUDENT",
                  status: "ACTIVE",
                  isDefault: true,
                },
              },
            }
          : {}),
      },
    })

    // Initialise default permissions for the new student.
    const defaults = defaultPermissionsFor("STUDENT")
    await setUserPermissions(user.id, defaults)

    return NextResponse.json({
      ok: true,
      linkedCounsellor: counsellorName,
      institutionId: studentInstitutionId,
    })
  } catch (e) {
    if (e instanceof RateLimitExceeded) {
      return NextResponse.json({ error: "Too many signup attempts — please try again shortly" }, { status: 429 })
    }
    logger.error("signup.error", { error: e instanceof Error ? e.message : String(e) })
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
