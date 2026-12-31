import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { withPlatformTransaction } from "@/lib/tenant/client"
import {
  TENANT_AUDIT_ACTIONS,
  TENANT_MEMBERSHIP_STATUS_TRANSITIONS,
  TENANT_ROLE_LABELS,
  isTenantRole,
} from "@/lib/tenant/constants"
import { assertWithinLimit, UsageLimitError } from "@/lib/billing/usage"

/** PHASE 5: which plan limit a granted role counts against (null = none). */
const USAGE_LIMIT_KIND_FOR_ROLE: Record<string, "students" | "counsellors" | "admins" | null> = {
  STUDENT: "students",
  COUNSELLOR: "counsellors",
  INSTITUTION_ADMIN: "admins",
  PRINCIPAL_DIRECTOR: "admins",
  ACADEMIC_COORDINATOR: "admins",
  TEACHER: null,
  PARENT: null,
  EXTERNAL_CONSULTANT: null,
}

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

    // PHASE 3: memberships live on an RLS-protected table — read them
    // inside a platform transaction.
    const memberships = await withPlatformTransaction((tx) =>
      tx.tenantMembership.findMany({
        where: { institutionId: id },
        orderBy: { createdAt: "asc" },
        include: {
          user: { select: { id: true, name: true, email: true, role: true, createdAt: true } },
        },
      }),
    )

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

    // PHASE 5 — server-side usage-limit enforcement: granting a NEW or
    // newly-ACTIVE membership must stay inside the institution's plan limits.
    // Runs as its own short platform transaction BEFORE the main grant
    // transaction: the enforcement queries are read-only (interactive
    // transactions must stay short). Existing members NEVER lose access to
    // their data — this only blocks the CREATION/ACTIVATION of accounts.
    // PHASE 9 (WP-3c): the TenantMembership read is RLS-protected — it needs
    // the platform GUC, hence withPlatformTransaction instead of the shared
    // client.
    const preExisting = await withPlatformTransaction((tx) =>
      tx.tenantMembership.findUnique({
        where: { userId_institutionId: { userId: user.id, institutionId: id } },
        select: { status: true },
      }),
    )
    const requestedActivation = !preExisting
      ? status !== "PENDING" // creating an ACTIVE membership
      : status === "ACTIVE" && preExisting.status !== "ACTIVE"
    if (requestedActivation) {
      const kind = USAGE_LIMIT_KIND_FOR_ROLE[roleKey]
      if (kind) {
        try {
          await assertWithinLimit(id, kind, admin)
        } catch (e) {
          if (e instanceof UsageLimitError) {
            return NextResponse.json(
              {
                error: e.code,
                message: e.message,
                kind: e.kind,
                planCode: e.planCode,
                usage: e.usage,
                upgradeHint:
                  "Assign a plan with higher limits or adjust the institution's subscription to add more accounts.",
              },
              { status: e.status },
            )
          }
          throw e
        }
      }
    }

    // PHASE 3: everything below touches RLS-protected tables
    // (CounsellorProfile, TenantMembership, TenantAuditLog) — one platform
    // transaction keeps the whole grant atomic and RLS-ready.
    return withPlatformTransaction(async (tx) => {
      // ---- Counsellor provisioning when granting the COUNSELLOR role ------
      if (roleKey === "COUNSELLOR") {
        const { generateCounsellorUrlId } = await import("@/lib/permissions")
        if (user.role === "STUDENT") {
          // Platform promotion — same role the legacy admin flow assigns, so
          // every existing counsellor dashboard route keeps working.
          await tx.user.update({ where: { id: user.id }, data: { role: "COUNSELLOR" } })
        }
        await tx.counsellorProfile.upsert({
          where: { userId: user.id },
          update: { institutionId: id },
          create: { userId: user.id, urlId: generateCounsellorUrlId(), institutionId: id },
        })
      }

      const existing = await tx.tenantMembership.findUnique({
        where: { userId_institutionId: { userId: user.id, institutionId: id } },
      })

      if (existing) {
        // PHASE 3 fix: the original duplicate guard rejected ANY request whose
        // roleKey matches an ACTIVE membership — which also rejected legitimate
        // pure status changes (suspend/revoke a member without changing their
        // role). Now a request is a no-op duplicate ONLY when it would change
        // neither the role nor the status.
        const requestedStatus =
          status === "PENDING" || status === "ACTIVE" || status === "SUSPENDED" || status === "REVOKED"
            ? status
            : null
        if (existing.roleKey === roleKey && (requestedStatus === null || requestedStatus === existing.status)) {
          return NextResponse.json({ error: "User already has this membership" }, { status: 409 })
        }
        // PHASE 3 hardening: membership status changes are validated against
        // the documented lifecycle matrix — illegal jumps (e.g. PENDING ->
        // SUSPENDED, or un-deleting a REVOKED membership without a re-grant)
        // are rejected instead of silently applied.
        if (
          requestedStatus &&
          requestedStatus !== existing.status &&
          !(TENANT_MEMBERSHIP_STATUS_TRANSITIONS as Record<string, string[]>)[existing.status]?.includes(requestedStatus)
        ) {
          return NextResponse.json(
            { error: `Illegal membership transition: ${existing.status} -> ${requestedStatus}` },
            { status: 400 },
          )
        }
        const updated = await tx.tenantMembership.update({
          where: { id: existing.id },
          data: {
            roleKey,
            ...(status === "PENDING" || status === "ACTIVE" || status === "SUSPENDED" || status === "REVOKED"
              ? { status }
              : {}),
          },
        })
        await logTenantAudit(
          {
            institutionId: id,
            actorUserId: admin.id,
            action: TENANT_AUDIT_ACTIONS.MEMBERSHIP_ROLE_CHANGED,
            entityType: "TenantMembership",
            entityId: existing.id,
            oldValue: { roleKey: existing.roleKey, status: existing.status },
            newValue: { roleKey: updated.roleKey, status: updated.status },
            ...requestMeta(req),
          },
          tx,
        )
        return NextResponse.json({ ok: true, membership: updated })
      }

      const membership = await tx.tenantMembership.create({
        data: {
          userId: user.id,
          institutionId: id,
          roleKey,
          status: status === "PENDING" ? "PENDING" : "ACTIVE",
          invitedBy: admin.id,
        },
      })

      await logTenantAudit(
        {
          institutionId: id,
          actorUserId: admin.id,
          action: TENANT_AUDIT_ACTIONS.MEMBERSHIP_GRANTED,
          entityType: "TenantMembership",
          entityId: membership.id,
          newValue: { email: user.email, roleKey, status: membership.status },
          ...requestMeta(req),
        },
        tx,
      )

      return NextResponse.json({ ok: true, membership }, { status: 201 })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
