// ============================================================================
// PHASE 5 — Institution billing access guard
// ============================================================================
// Permission-based access to /api/institution/billing/*: the caller needs
// the `manage_institution_billing` permission in their ACTIVE institution.
// The INSTITUTION_ADMIN owner role also qualifies — documented decision so
// environments whose InstitutionRole rows were seeded BEFORE Phase 5 (and
// therefore lack the new key in defaultPermissions) do not silently lose
// billing access; re-running `npm run seed:tenant-roles` reconciles them.
//
// The institution is ALWAYS resolved from the authenticated session —
// client-supplied institution ids are never trusted (Phase 2 rule).

import { TenantError, requireActiveInstitution, type InstitutionAccess } from "@/lib/tenant/guard"
import { hasTenantPermission } from "@/lib/tenant/permissions"

export async function requireBillingAccess(): Promise<InstitutionAccess> {
  const access = await requireActiveInstitution()
  const permitted = await hasTenantPermission(
    access.user.id,
    access.institution.id,
    "manage_institution_billing",
  )
  if (permitted || access.membership.roleKey === "INSTITUTION_ADMIN") {
    return access
  }
  throw new TenantError(
    "MISSING_PERMISSION",
    "Billing access requires the manage_institution_billing permission (institution administrators have it by default).",
  )
}
