// ============================================================================
// PHASE 6 — Existing-student lookup (link leads/applications to REAL accounts)
// GET /api/institution/crm/students-search?q=
// Returns only ACTIVE student members of the caller's institution — used to
// attach CRM records to existing EduCompass profiles WITHOUT duplicating
// student identities.
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess } from "@/lib/crm/access"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireCrmLeadsAccess()
    const url = new URL(req.url)
    const q = url.searchParams.get("q")?.trim() ?? ""
    if (q.length < 2) return NextResponse.json({ students: [] })

    const memberships = await db.tenantMembership.findMany({
      where: {
        institutionId: access.institution.id,
        status: "ACTIVE",
        roleKey: "STUDENT",
        user: {
          OR: [{ name: { contains: q } }, { email: { contains: q.toLowerCase() } }],
        },
      },
      include: { user: { select: { id: true, name: true, email: true, profile: { select: { id: true, currentGrade: true, city: true } } } } },
      take: 20,
    })

    return NextResponse.json({
      students: memberships.map((m) => ({
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        profileId: m.user.profile?.id ?? null,
        grade: m.user.profile?.currentGrade ?? null,
        city: m.user.profile?.city ?? null,
      })),
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
