// ============================================================================
// PHASE 6 — CRM access guards (module entitlements × permissions)
// ============================================================================
// Every Phase 6 institution API MUST pass through one of these guards. They
// compose the three existing enforcement layers WITHOUT duplicating them:
//
//   1. Phase 2 tenant guard  — requireActiveInstitution (membership + ACTIVE
//      institution, resolved fresh from the DB on every request)
//   2. Phase 4 module guard  — platform policy ∩ institution toggle
//      (getModuleStateForUser — includes the Phase 5 plan entitlement layer:
//      platform ∩ institution ∩ SUBSCRIPTION PLAN)
//   3. Phase 2 permissions   — role defaults ∩ membership overrides
//      (hasTenantPermission)
//
// Frontend hiding is never a security boundary — these run on the server for
// every protected endpoint.
// ============================================================================

import { TenantError, requireActiveInstitution, type InstitutionAccess } from "@/lib/tenant/guard"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { getModuleStateForUser } from "@/lib/tenant/module-guard"
import type { TenantPermissionKey } from "@/lib/tenant/constants"

export type CrmModuleKey =
  | "education_crm"
  | "admission_management"
  | "advanced_analytics"
  | "communication_centre"
  | "workflow_automation"
  | "parent_engagement"
  | "advanced_documents"

export type CrmAccess = InstitutionAccess & {
  /** Plan context when a subscription enforces entitlements (for UI messaging). */
  plan: { code: string; name: string; status: string } | null
}

/**
 * Core Phase 6 guard: the caller's ACTIVE institution must have the CRM
 * module available (platform ∩ institution ∩ plan) AND hold every requested
 * permission. Throws TenantError with a machine-readable code otherwise.
 */
export async function requireCrmAccess(
  moduleKey: CrmModuleKey,
  options: { permissions?: TenantPermissionKey[]; anyOfPermissions?: TenantPermissionKey[] } = {},
): Promise<CrmAccess> {
  const access = await requireActiveInstitution()

  const moduleState = await getModuleStateForUser(access.user.id)
  if (moduleState.enforced && moduleState.modules[moduleKey] !== true) {
    const reason = moduleState.reasons?.[moduleKey] ?? "PLAN"
    throw new TenantError(
      "MODULE_DISABLED",
      reason === "PLAN"
        ? `Your institution's current plan does not include this module. Upgrade the subscription to enable it.${
            moduleState.plan ? ` (Plan: ${moduleState.plan.name})` : ""
          }`
        : `This module is not enabled for your institution.`,
    )
  }

  if (options.permissions) {
    for (const perm of options.permissions) {
      const ok = await hasTenantPermission(access.user.id, access.institution.id, perm)
      if (!ok) throw new TenantError("MISSING_PERMISSION", `Missing permission: ${perm}`)
    }
  }
  if (options.anyOfPermissions && options.anyOfPermissions.length > 0) {
    const results = await Promise.all(
      options.anyOfPermissions.map((perm) =>
        hasTenantPermission(access.user.id, access.institution.id, perm),
      ),
    )
    if (!results.some(Boolean)) {
      throw new TenantError(
        "MISSING_PERMISSION",
        `Requires one of: ${options.anyOfPermissions.join(", ")}`,
      )
    }
  }

  return {
    ...access,
    plan: moduleState.enforced ? (moduleState.plan ?? null) : null,
  }
}

/**
 * Convenience guards per surface. Counsellor surfaces accept either the
 * "all" permission (admin/coordinator) or the "assigned" permission —
 * the ROUTES then scope queries accordingly.
 */

export function requireCrmLeadsAccess(
  mode: "manage_all" | "assigned_or_all" = "assigned_or_all",
) {
  return requireCrmAccess("education_crm", {
    anyOfPermissions:
      mode === "manage_all"
        ? ["crm_manage_all"]
        : ["crm_manage_all", "crm_manage_assigned"],
  })
}

export function requireAdmissionsAccess(mode: "manage_all" | "view_assigned" = "manage_all") {
  return requireCrmAccess("admission_management", {
    anyOfPermissions:
      mode === "manage_all"
        ? ["admissions_manage_all"]
        : ["admissions_manage_all", "admissions_view_assigned"],
  })
}

export function requireAnalyticsAccess() {
  return requireCrmAccess("advanced_analytics", {
    anyOfPermissions: ["view_institution_analytics"],
  })
}

export function requireCommunicationsAccess() {
  return requireCrmAccess("communication_centre", {
    permissions: ["communications_send"],
  })
}

export function requireTasksAccess() {
  return requireCrmAccess("education_crm", {
    anyOfPermissions: ["tasks_manage", "crm_manage_all", "crm_manage_assigned"],
  })
}

export function requireDocumentsAccess() {
  return requireCrmAccess("advanced_documents", {
    anyOfPermissions: ["documents_verify", "admissions_manage_all", "crm_manage_all", "crm_manage_assigned"],
  })
}

export function requireParentEngagementAccess() {
  return requireCrmAccess("parent_engagement", {
    permissions: ["parent_links_manage"],
  })
}

export function requireWorkflowsAccess() {
  return requireCrmAccess("workflow_automation", {
    permissions: ["workflow_manage"],
  })
}

/**
 * Which scope does the caller have over CRM leads? Used by routes to scope
 * queries: counsellors (crm_manage_assigned only) see just their leads.
 */
export async function crmLeadScope(
  userId: string,
  institutionId: string,
): Promise<"ALL" | "ASSIGNED" | "NONE"> {
  const all = await hasTenantPermission(userId, institutionId, "crm_manage_all")
  if (all) return "ALL"
  const assigned = await hasTenantPermission(userId, institutionId, "crm_manage_assigned")
  return assigned ? "ASSIGNED" : "NONE"
}

/** Same idea for admission applications. */
export async function admissionsScope(
  userId: string,
  institutionId: string,
): Promise<"ALL" | "ASSIGNED" | "NONE"> {
  const all = await hasTenantPermission(userId, institutionId, "admissions_manage_all")
  if (all) return "ALL"
  const assigned = await hasTenantPermission(userId, institutionId, "admissions_view_assigned")
  return assigned ? "ASSIGNED" : "NONE"
}
