import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { TENANT_ROLES, isTenantRole } from "@/lib/tenant/constants"

/**
 * GET /api/super-admin/users — platform-wide user directory (PHASE 3).
 *
 * Query params:
 *   q=              search name / email / phone (contains)
 *   institutionId=  only users holding a membership (any status) in that institution
 *   role=           platform role filter (STUDENT | COUNSELLOR | ADMIN)
 *   membershipRole= institution role filter (users holding that tenant role anywhere)
 *   page= pageSize= pagination (default 1 / 25, max 100)
 *
 * SECURITY: only safe fields are selected — password hashes, permission
 * rows and any authentication secret are NEVER included in the response.
 * Memberships are returned read-only; grants and role assignment stay on
 * POST /api/super-admin/institutions/[id]/users.
 */
export async function GET(req: Request) {
  try {
    await requireSuperAdmin()
    const url = new URL(req.url)
    const q = url.searchParams.get("q")?.trim()
    const institutionId = url.searchParams.get("institutionId")?.trim()
    const role = url.searchParams.get("role")?.trim()
    const membershipRole = url.searchParams.get("membershipRole")?.trim()
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get("pageSize") || "25", 10) || 25))

    const where: Record<string, unknown> = {}
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { email: { contains: q } },
        { phone: { contains: q } },
      ]
    }
    if (role && ["STUDENT", "COUNSELLOR", "ADMIN"].includes(role)) where.role = role
    if (institutionId) where.tenantMemberships = { some: { institutionId } }
    if (membershipRole && isTenantRole(membershipRole)) {
      // Combine with the institution filter if both are present.
      where.tenantMemberships = {
        ...(where.tenantMemberships as Record<string, unknown> | undefined),
        some: {
          ...(((where.tenantMemberships as Record<string, unknown>)?.some as Record<string, unknown>) || {}),
          roleKey: membershipRole,
          ...(institutionId ? { institutionId } : {}),
        },
      }
    }

    const data = await withPlatformTransaction(async (tx) => {
      const [users, total] = await Promise.all([
        tx.user.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: {
            id: true, name: true, email: true, phone: true, role: true,
            isSuperAdmin: true, createdAt: true,
            tenantMemberships: {
              orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
              select: {
                id: true, roleKey: true, status: true, isDefault: true, createdAt: true,
                institution: { select: { id: true, name: true, code: true, type: true, status: true } },
              },
            },
          },
        }),
        tx.user.count({ where }),
      ])
      return { users, total }
    })

    return NextResponse.json({
      page,
      pageSize,
      total: data.total,
      users: data.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        platformRole: u.role,
        isSuperAdmin: u.isSuperAdmin,
        createdAt: u.createdAt,
        memberships: u.tenantMemberships.map((m) => ({
          membershipId: m.id,
          institutionId: m.institution.id,
          institutionName: m.institution.name,
          institutionCode: m.institution.code,
          institutionType: m.institution.type,
          institutionStatus: m.institution.status,
          roleKey: m.roleKey,
          status: m.status,
          isDefault: m.isDefault,
          grantedAt: m.createdAt,
        })),
      })),
      // Expose the valid tenant roles so the UI never invents one.
      tenantRoles: TENANT_ROLES,
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
