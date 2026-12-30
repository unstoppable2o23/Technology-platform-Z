import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import {
  TENANT_AUDIT_ACTIONS,
  TENANT_ROLE_LABELS,
  isTenantRole,
} from "@/lib/tenant/constants"

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET /api/super-admin/institutions/[id]/users — list an institution's users
 * (memberships of every status, with the platform account summary).
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    const memberships = await db.tenantMembership.findMany({
      where: { institutionId: id },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { id: true, name: true, email: true, role: true, createdAt: true } },
      },
    })

    return NextResponse.json({
      users: memberships.map((m) => ({
        membershipId: m.id,
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        platformRole: m.user.role,
        tenantRole: m.roleKey,
        tenantRoleLabel: TENANT_ROLE_LABELS[m.roleKey as keyof typeof TENANT_ROLE_LABELS] ?? m.roleKey,
        status: m.status,
        isDefault: m.isDefault,
        createdAt: m.createdAt,
      })),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * POST /api/super-admin/institutions/[id]/users — associate an existing user
 * with the institution (STEP 5 / STEP 6).
 *
 * Body: { email, roleKey, status? ("ACTIVE" default | "PENDING") }
 *
 * Only existing users can be added (the Super Admin never creates accounts
 * here — user creation flows stay where they are). Duplicate memberships are
 * impossible (unique userId+institutionId); role changes of an existing
 * membership are audited via MEMBERSHIP_ROLE_CHANGED.
 *
 * Granting the COUNSELLOR tenant role ALSO provisions the full counsellor
 * setup the platform expects (preserving existing workflows): User.role is
 * promoted STUDENT -> COUNSELLOR and a CounsellorProfile (with a unique
 * referral urlId) is created if absent, attached to THIS institution. This is
 * the equivalent of the legacy /api/admin/counsellors creation flow, but
 * tenant-aware.
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = await req.json().catch(() => null)
    const { email, roleKey, status } = (body || {}) as { email?: string; roleKey?: string; status?: string }
    if (typeof email !== "string" || !email.trim()) {
      return NextResponse.json({ error: "email is required" }, { status: 400 })
    }
    if (!isTenantRole(roleKey)) {
      return NextResponse.json({ error: "Invalid tenant role" }, { status: 400 })
    }

    const institution = await db.institution.findUnique({ where: { id }, select: { id: true, name: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } })
    if (!user) {
      return NextResponse.json({ error: "No account exists with that email" }, { status: 404 })
    }

    // ---- Counsellor provisioning when granting the COUNSELLOR role ------
    if (roleKey === "COUNSELLOR") {
      const { generateCounsellorUrlId } = await import("@/lib/permissions")
      if (user.role === "STUDENT") {
        // Platform promotion — same role the legacy admin flow assigns, so
        // every existing counsellor dashboard route keeps working.
        await db.user.update({ where: { id: user.id }, data: { role: "COUNSELLOR" } })
      }
      await db.counsellorProfile.upsert({
        where: { userId: user.id },
        update: { institutionId: id },
        create: { userId: user.id, urlId: generateCounsellorUrlId(), institutionId: id },
      })
    }

    const existing = await db.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: user.id, institutionId: id } },
    })

    if (existing) {
      if (existing.roleKey === roleKey && existing.status === (status === "PENDING" ? "PENDING" : "ACTIVE")) {
        return NextResponse.json({ error: "User already has this membership" }, { status: 409 })
      }
      const updated = await db.tenantMembership.update({
        where: { id: existing.id },
        data: {
          roleKey,
          ...(status === "PENDING" || status === "ACTIVE" || status === "SUSPENDED" || status === "REVOKED"
            ? { status }
            : {}),
        },
      })
      await logTenantAudit({
        institutionId: id,
        actorUserId: admin.id,
        action: TENANT_AUDIT_ACTIONS.MEMBERSHIP_ROLE_CHANGED,
        entityType: "TenantMembership",
        entityId: existing.id,
        oldValue: { roleKey: existing.roleKey, status: existing.status },
        newValue: { roleKey: updated.roleKey, status: updated.status },
        ...requestMeta(req),
      })
      return NextResponse.json({ ok: true, membership: updated })
    }

    const membership = await db.tenantMembership.create({
      data: {
        userId: user.id,
        institutionId: id,
        roleKey,
        status: status === "PENDING" ? "PENDING" : "ACTIVE",
        invitedBy: admin.id,
      },
    })

    await logTenantAudit({
      institutionId: id,
      actorUserId: admin.id,
      action: TENANT_AUDIT_ACTIONS.MEMBERSHIP_GRANTED,
      entityType: "TenantMembership",
      entityId: membership.id,
      newValue: { email: user.email, roleKey, status: membership.status },
      ...requestMeta(req),
    })

    return NextResponse.json({ ok: true, membership }, { status: 201 })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
