// ============================================================================
// Phase 2 — Tenant access guards (THE isolation enforcement layer)
// ============================================================================
// Every institution-scoped API route MUST go through these guards. They are
// the single server-side choke point that guarantees:
//   - a user only reaches institutions they hold an ACTIVE membership in
//   - the institution itself is ACTIVE (suspended tenants lose all access)
//   - the caller's role/permission inside the institution is honoured
//   - a record id from another institution is rejected, even if the attacker
//     manipulates request ids directly (defense against IDOR)
//
// Frontend filtering is NEVER a security boundary — these guards run on the
// server for every tenant-scoped request.

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import { requireUser, type SessionUser } from "@/lib/session"
import {
  TENANT_ROLE_RANK,
  type TenantPermissionKey,
  type TenantRole,
} from "@/lib/tenant/constants"
import { resolveTenantContextFor, type TenantContext } from "@/lib/tenant/context"
import { hasTenantPermission } from "@/lib/tenant/permissions"

export type TenantErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "TENANT_NOT_FOUND"
  | "INSTITUTION_INACTIVE"
  | "NOT_A_MEMBER"
  | "ROLE_TOO_LOW"
  | "MISSING_PERMISSION"
  | "MODULE_DISABLED"
  | "CROSS_TENANT_ACCESS"

export class TenantError extends Error {
  code: TenantErrorCode
  status: number
  constructor(code: TenantErrorCode, message?: string) {
    super(message || code)
    this.code = code
    this.status = TENANT_ERROR_STATUS[code]
  }
}

const TENANT_ERROR_STATUS: Record<TenantErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  TENANT_NOT_FOUND: 404,
  INSTITUTION_INACTIVE: 403,
  NOT_A_MEMBER: 403,
  ROLE_TOO_LOW: 403,
  MISSING_PERMISSION: 403,
  MODULE_DISABLED: 403,
  CROSS_TENANT_ACCESS: 403,
}

/** Convert a TenantError (or plain Error) into a safe JSON response. */
export function tenantErrorResponse(e: unknown): NextResponse {
  if (e instanceof TenantError) {
    return NextResponse.json({ error: e.code, message: e.message }, { status: e.status })
  }
  if (e instanceof Error && (e.message === "UNAUTHORIZED" || e.message === "FORBIDDEN")) {
    return NextResponse.json({ error: e.message }, { status: e.message === "UNAUTHORIZED" ? 401 : 403 })
  }
  console.error("[tenant] Unexpected error:", e)
  return NextResponse.json({ error: "Server error" }, { status: 500 })
}

// ---- Platform Super Admin ---------------------------------------------------

/**
 * Is this user a PLATFORM Super Admin?
 * Two sources, both explicit operator actions — never set automatically:
 *   1. User.isSuperAdmin flag (promoted via scripts/promote-super-admin.ts)
 *   2. SUPER_ADMIN_EMAILS env allowlist (comma-separated, bootstrap path)
 * Existing users are NOT auto-promoted by migrations or backfills.
 */
export async function isPlatformSuperAdmin(user: Pick<SessionUser, "id" | "email">): Promise<boolean> {
  if (process.env.SUPER_ADMIN_EMAILS) {
    const allow = process.env.SUPER_ADMIN_EMAILS.split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    if (allow.includes(user.email.toLowerCase())) return true
  }
  const row = await db.user.findUnique({
    where: { id: user.id },
    select: { isSuperAdmin: true },
  })
  return row?.isSuperAdmin === true
}

/** Require the caller to be a platform Super Admin. Throws TenantError. */
export async function requireSuperAdmin(): Promise<SessionUser> {
  const user = await requireUser()
  if (!(await isPlatformSuperAdmin(user))) {
    throw new TenantError("FORBIDDEN", "Platform Super Admin access required")
  }
  return user
}

// ---- Institution-scoped guards ----------------------------------------------

export type InstitutionAccess = {
  user: SessionUser
  institution: {
    id: string
    name: string
    code: string
    type: string
    status: string
  }
  membership: {
    id: string
    roleKey: TenantRole
  }
  context: TenantContext
}

export type InstitutionAccessOptions = {
  /** Minimum tenant role required (rank comparison via TENANT_ROLE_RANK). */
  minRole?: TenantRole
  /** Exact roles allowed (OR list). */
  anyOfRoles?: TenantRole[]
  /** Permission keys required (ALL must pass). */
  permissions?: TenantPermissionKey[]
  /** Allow access even when the institution is PENDING/SUSPENDED/INACTIVE (default false). */
  allowInactiveInstitution?: boolean
}

/**
 * The core institution guard. Verifies, in order:
 *   1. caller is authenticated
 *   2. the institution exists            -> 404 (no information leak)
 *   3. the institution is ACTIVE         -> 403 (unless explicitly allowed)
 *   4. caller has an ACTIVE membership   -> 403
 *   5. role/permission requirements pass -> 403
 *
 * On success returns the caller + institution + membership for the route to
 * scope every query by `institution.id`.
 */
export async function requireInstitutionAccess(
  institutionId: string,
  options: InstitutionAccessOptions = {},
): Promise<InstitutionAccess> {
  const user = await requireUser()

  const institution = await db.institution.findUnique({
    where: { id: institutionId },
    select: { id: true, name: true, code: true, type: true, status: true },
  })
  if (!institution) throw new TenantError("TENANT_NOT_FOUND", "Institution not found")

  const institutionActive = institution.status === "ACTIVE"
  if (!institutionActive && !options.allowInactiveInstitution) {
    throw new TenantError("INSTITUTION_INACTIVE", `Institution is ${institution.status}`)
  }

  // PHASE 9 (WP-3c): TenantMembership is RLS-protected — the phase3 policy
  // grants users their OWN memberships via app.current_user_id. The read
  // runs inside a user-scoped transaction (both GUCs are known here). On
  // SQLite this is a plain transaction — behaviour identical.
  const membership = await withUserTransaction(user.id, institution.id, (tx) =>
    tx.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: user.id, institutionId: institution.id } },
      select: { id: true, roleKey: true, status: true },
    }),
  )
  if (!membership || membership.status !== "ACTIVE") {
    throw new TenantError("NOT_A_MEMBER", "No active membership in this institution")
  }

  const role = membership.roleKey as TenantRole
  if (options.minRole && TENANT_ROLE_RANK[role] < TENANT_ROLE_RANK[options.minRole]) {
    throw new TenantError("ROLE_TOO_LOW", `Requires ${options.minRole} or higher`)
  }
  if (options.anyOfRoles && !options.anyOfRoles.includes(role)) {
    throw new TenantError("ROLE_TOO_LOW", `Requires one of: ${options.anyOfRoles.join(", ")}`)
  }
  if (options.permissions && options.permissions.length > 0) {
    for (const perm of options.permissions) {
      const ok = await hasTenantPermission(user.id, institution.id, perm)
      if (!ok) throw new TenantError("MISSING_PERMISSION", `Missing permission: ${perm}`)
    }
  }

  const context = await resolveTenantContextFor(user)
  return {
    user,
    institution,
    membership: { id: membership.id, roleKey: role },
    context,
  }
}

/**
 * Require that the caller is operating in an ACTIVE institution context
 * (their active tenant) and return it. Used by routes that act on the user's
 * CURRENT institution rather than an id in the URL.
 */
export async function requireActiveInstitution(options: InstitutionAccessOptions = {}): Promise<InstitutionAccess> {
  const user = await requireUser()
  const context = await resolveTenantContextFor(user)
  if (!context.activeInstitutionId) {
    throw new TenantError("NOT_A_MEMBER", "No active institution context")
  }
  return requireInstitutionAccess(context.activeInstitutionId, options)
}

// ---- Record-level tenant ownership -----------------------------------------

/**
 * Assert a tenant-owned record belongs to the given institution — the
 * anti-IDOR check for routes that receive a record id (e.g. /api/.../[id]).
 * Throws CROSS_TENANT_ACCESS otherwise.
 *
 * Usage:
 *   await assertRecordTenant(record.institutionId, access.institution.id, "StudentProfile")
 */
export function assertRecordTenant(
  recordInstitutionId: string | null | undefined,
  expectedInstitutionId: string,
  entityType = "Record",
): void {
  if (recordInstitutionId !== expectedInstitutionId) {
    throw new TenantError(
      "CROSS_TENANT_ACCESS",
      `${entityType} does not belong to your institution`,
    )
  }
}

/**
 * Two institutions are compatible for a data relationship (e.g. counsellor
 * reading a student) ONLY when their institution ids match. Records that were
 * never migrated (null) are treated as platform-level, not cross-tenant —
 * see verifyCounsellorStudentAccess for how this is applied without breaking
 * legacy links.
 */
export function isSameTenant(
  aInstitutionId: string | null | undefined,
  bInstitutionId: string | null | undefined,
): boolean {
  if (!aInstitutionId || !bInstitutionId) return true // platform-level (unmigrated) records
  return aInstitutionId === bInstitutionId
}
