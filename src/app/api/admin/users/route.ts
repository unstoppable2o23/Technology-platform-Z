import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"
import { getUserPermissions } from "@/lib/permissions"

/**
 * Super Admin: list all users (students + counsellors) with their permission
 * maps, statuses, and (for counsellors) their unique URL + student counts.
 * Supports filtering by role + a free-text search query.
 */
export async function GET(req: Request) {
  try {
    await requireAdmin()
    const url = new URL(req.url)
    const role = url.searchParams.get("role") // STUDENT | COUNSELLOR | (all)
    const q = url.searchParams.get("q")?.trim()

    const where: Record<string, unknown> = {}
    if (role === "STUDENT" || role === "COUNSELLOR" || role === "ADMIN") {
      where.role = role
    } else {
      where.role = { in: ["STUDENT", "COUNSELLOR"] }
    }
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { email: { contains: q } },
      ]
    }

    const users = await db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        profile: { select: { id: true, onboardingComplete: true, counsellorId: true } },
        counsellorProfile: {
          select: {
            id: true,
            urlId: true,
            organisation: true,
            specialisation: true,
            isActive: true,
            _count: { select: { students: true } },
          },
        },
      },
    })

    const out = await Promise.all(
      users.map(async (u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        createdAt: u.createdAt,
        permissions: await getUserPermissions(u.id, u.role as "STUDENT" | "COUNSELLOR"),
        counsellorProfile: u.counsellorProfile,
        studentProfile: u.profile
          ? {
              id: u.profile.id,
              onboardingComplete: u.profile.onboardingComplete,
              counsellorId: u.profile.counsellorId,
            }
          : null,
      })),
    )

    return NextResponse.json({ users: out })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
