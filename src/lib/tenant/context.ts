// ============================================================================
// Phase 2 — Tenant context resolution
// ============================================================================
// Resolves the current user's tenant context FRESH from the database on every
// request. The JWT session is only used to identify the user — tenant scope
// is NEVER trusted from a token (tokens outlive membership changes; a revoked
// or suspended membership must take effect immediately).

import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import { getSessionUser, type SessionUser } from "@/lib/session"
import type { InstitutionStatus, TenantMembershipStatus, TenantRole } from "@/lib/tenant/constants"

export type TenantMembershipView = {
  id: string
  institutionId: string
  institutionName: string
  institutionCode: string
  institutionType: string
  institutionStatus: InstitutionStatus
  roleKey: TenantRole
  status: TenantMembershipStatus
  isDefault: boolean
}

export type TenantContext = {
  user: SessionUser
  /** All non-revoked memberships of the user (any status). */
  memberships: TenantMembershipView[]
  /** The user's currently active institution (valid ACTIVE membership only). */
  activeInstitutionId: string | null
  activeInstitutionName: string | null
  /** Role the user holds in the active institution (null = no active tenant context). */
  activeRole: TenantRole | null
}

/** True if a membership grants live access to an ACTIVE institution. */
export function isLiveMembership(m: TenantMembershipView): boolean {
  return m.status === "ACTIVE" && m.institutionStatus === "ACTIVE"
}

/**
 * Load the user's full tenant context. Cheap: 2 indexed queries.
 *
 * PHASE 9 (WP-3c): TenantMembership is RLS-protected — the phase3 policy
 * grants users their OWN rows via `app.current_user_id`, so the membership
 * resolution runs inside a user-scoped transaction. This is the login /
 * session resolution path: no institution is known yet, hence the `null`
 * tenant. (Institution is policy-free, so the include stays visible.) On
 * SQLite this is a plain transaction — behaviour identical.
 */
export async function loadTenantMemberships(userId: string): Promise<TenantMembershipView[]> {
  const rows = await withUserTransaction(userId, null, (tx) =>
    tx.tenantMembership.findMany({
      where: { userId, status: { not: "REVOKED" } },
      include: {
        institution: {
          select: { id: true, name: true, code: true, type: true, status: true },
        },
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
  )
  return rows.map((r) => ({
    id: r.id,
    institutionId: r.institution.id,
    institutionName: r.institution.name,
    institutionCode: r.institution.code,
    institutionType: r.institution.type,
    institutionStatus: r.institution.status as InstitutionStatus,
    roleKey: r.roleKey as TenantRole,
    status: r.status as TenantMembershipStatus,
    isDefault: r.isDefault,
  }))
}

/**
 * Resolve the caller's tenant context (memberships + active institution).
 * Returns null when unauthenticated — callers turn that into a 401.
 */
export async function getTenantContext(): Promise<TenantContext | null> {
  const user = await getSessionUser()
  if (!user) return null
  return resolveTenantContextFor(user)
}

/** Same as getTenantContext but for an already-known session user. */
export async function resolveTenantContextFor(user: SessionUser): Promise<TenantContext> {
  const memberships = await loadTenantMemberships(user.id)
  const live = memberships.filter(isLiveMembership)

  let activeInstitutionId: string | null = null
  let activeInstitutionName: string | null = null
  let activeRole: TenantRole | null = null

  if (live.length > 0) {
    // Prefer the user's stored pointer while it still points to a LIVE
    // membership (ACTIVE membership in an ACTIVE institution); otherwise
    // fall back to the default / first live membership.
    const dbUser = await db.user.findUnique({
      where: { id: user.id },
      select: { activeInstitutionId: true },
    })
    const preferred =
      live.find((m) => m.institutionId === dbUser?.activeInstitutionId) ?? live[0]
    activeInstitutionId = preferred.institutionId
    activeInstitutionName = preferred.institutionName
    activeRole = preferred.roleKey
  }

  return {
    user,
    memberships,
    activeInstitutionId,
    activeInstitutionName,
    activeRole,
  }
}
