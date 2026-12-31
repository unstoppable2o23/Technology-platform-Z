// ============================================================================
// Phase 2 — Institution-scoped permission resolution
// ============================================================================
// Effective permissions for a user inside an institution are resolved as:
//
//     TENANT_ROLE_DEFAULT_PERMISSIONS[roleKey]   (code constants)
//   <- InstitutionRole.defaultPermissions        (DB override, optional)
//   <- TenantMembership.permissions              (per-member override)
//
// Resolution order (later wins per key):
//   1. Code role defaults — ALWAYS available, so nothing depends on seeding.
//   2. InstitutionRole row for the role (if present) replaces the default set.
//   3. Membership "permissions" JSON map overrides individual keys.
//
// The pre-existing per-user feature system (src/lib/permissions.ts, the
// Permission table with student/counsellor feature keys) is COMPLETELY
// UNTOUCHED and continues to gate the existing student/counsellor features.

import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import {
  TENANT_ROLE_DEFAULT_PERMISSIONS,
  TENANT_ROLE_LABELS,
  type TenantPermissionKey,
  type TenantRole,
} from "@/lib/tenant/constants"

/**
 * Resolve the effective permission map for a membership.
 *
 * PHASE 9 (WP-3c): the TenantMembership row is RLS-protected — the phase3
 * policy grants users their OWN memberships via `app.current_user_id`, so
 * the read runs inside a user-scoped transaction (the caller's own scope;
 * the institution GUC is set too because it is known here). On SQLite this
 * is a plain transaction — behaviour identical.
 */
export async function getTenantPermissions(
  userId: string,
  institutionId: string,
): Promise<Record<string, boolean>> {
  const membership = await withUserTransaction(userId, institutionId, (tx) =>
    tx.tenantMembership.findUnique({
      where: { userId_institutionId: { userId, institutionId } },
      select: { roleKey: true, permissions: true, status: true },
    }),
  )
  if (!membership) return {}
  return resolveTenantPermissions(membership.roleKey as TenantRole, membership.permissions)
}

/** Pure resolver — also used by tests and the role seed script. */
export function resolveTenantPermissions(
  roleKey: TenantRole,
  membershipOverridesJson: string = "{}",
): Record<string, boolean> {
  // 1. Code role defaults
  let map: Record<string, boolean> = {}
  for (const key of TENANT_ROLE_DEFAULT_PERMISSIONS[roleKey] ?? []) map[key] = true

  // 2. DB role defaults (InstitutionRole table) — optional, replaces defaults
  //    Loaded lazily via loadDbRoleDefaults (kept sync here by injecting).

  // 3. Membership overrides
  let overrides: Record<string, boolean> = {}
  try {
    overrides = JSON.parse(membershipOverridesJson || "{}") as Record<string, boolean>
  } catch {
    overrides = {}
  }
  return { ...map, ...overrides }
}

let dbRoleDefaultsCache: Record<string, string[]> | null = null

/** Load InstitutionRole.defaultPermissions (empty table = no overrides). */
export async function loadDbRoleDefaults(): Promise<Record<string, string[]>> {
  if (dbRoleDefaultsCache) return dbRoleDefaultsCache
  try {
    const rows = await db.institutionRole.findMany({ select: { roleKey: true, defaultPermissions: true } })
    const out: Record<string, string[]> = {}
    for (const r of rows) {
      try {
        out[r.roleKey] = JSON.parse(r.defaultPermissions || "[]")
      } catch {
        out[r.roleKey] = []
      }
    }
    dbRoleDefaultsCache = out
    return out
  } catch {
    return {}
  }
}

/** Test-only: clear the role-defaults cache. */
export function clearTenantPermissionCache() {
  dbRoleDefaultsCache = null
}

/** Full resolution with DB role defaults merged in (server-side use). */
export async function resolveEffectivePermissions(
  roleKey: TenantRole,
  membershipOverridesJson: string = "{}",
): Promise<Record<string, boolean>> {
  const codeDefaults = TENANT_ROLE_DEFAULT_PERMISSIONS[roleKey] ?? []
  const dbDefaults = await loadDbRoleDefaults()
  const merged: Record<string, boolean> = {}
  const dbKeys = dbDefaults[roleKey]
  // DB role definition (when present) REPLACES the code default set…
  for (const key of dbKeys ?? codeDefaults) merged[key] = true
  // …then per-membership overrides win per key.
  let overrides: Record<string, boolean> = {}
  try {
    overrides = JSON.parse(membershipOverridesJson || "{}") as Record<string, boolean>
  } catch {
    overrides = {}
  }
  return { ...merged, ...overrides }
}

/**
 * True if the user's membership grants the permission.
 * PHASE 9 (WP-3c): own-membership read inside a user-scoped transaction
 * (RLS phase3 grants the caller their own rows via app.current_user_id).
 */
export async function hasTenantPermission(
  userId: string,
  institutionId: string,
  permission: TenantPermissionKey,
): Promise<boolean> {
  const membership = await withUserTransaction(userId, institutionId, (tx) =>
    tx.tenantMembership.findUnique({
      where: { userId_institutionId: { userId, institutionId } },
      select: { roleKey: true, permissions: true },
    }),
  )
  if (!membership) return false
  const map = await resolveEffectivePermissions(
    membership.roleKey as TenantRole,
    membership.permissions,
  )
  return map[permission] === true
}

/** Human-readable role label. */
export function tenantRoleLabel(roleKey: string): string {
  return TENANT_ROLE_LABELS[roleKey as TenantRole] ?? roleKey
}
