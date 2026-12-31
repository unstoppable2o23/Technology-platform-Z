#!/usr/bin/env python3
"""PHASE 5 - Entitlement layer integration into the Phase 4 module engine."""
import sys

def patch(path, replacements):
    with open(path, encoding="utf-8") as fh:
        s = fh.read()
    changed = False
    for (old, new, name) in replacements:
        if new in s and old not in s:
            print(f"{path}#{name}: already applied")
            continue
        if old not in s:
            print(f"FATAL: anchor not found in {path}#{name}", file=sys.stderr)
            sys.exit(1)
        s = s.replace(old, new, 1)
        changed = True
        print(f"{path}#{name}: patched")
    if changed:
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(s)

MG = "src/lib/tenant/module-guard.ts"

mg_type_old = """export type ModuleState = {
  /** false = platform default environment \u2014 every module available. */
  enforced: boolean
  /** Resolved availability per module key (meaningful when enforced=true). */
  modules: Record<string, boolean>
  /** Institution the enforcement follows (null when not enforced). */
  institutionId: string | null
}"""
mg_type_new = """export type ModuleState = {
  /** false = platform default environment \u2014 every module available. */
  enforced: boolean
  /** Resolved availability per module key (meaningful when enforced=true). */
  modules: Record<string, boolean>
  /** Institution the enforcement follows (null when not enforced). */
  institutionId: string | null
  /** PHASE 5: why a module is unavailable (per key) \u2014 PLATFORM | INSTITUTION | PLAN. */
  reasons?: Record<string, "PLATFORM" | "INSTITUTION" | "PLAN">
  /** PHASE 5: subscription plan context (for clear UI explanations). */
  plan?: { code: string; name: string; status: string } | null
}"""

mg_import_old = """import { isPlatformSuperAdmin } from "@/lib/tenant/guard"
import { resolveTenantContextFor } from "@/lib/tenant/context\""""
mg_import_new = """import { isPlatformSuperAdmin } from "@/lib/tenant/guard"
import { resolveTenantContextFor } from "@/lib/tenant/context"
import { getPlanEntitlements } from "@/lib/billing/entitlements\""""

mg_loop_old = """  const modules: Record<string, boolean> = {}
  for (const m of INSTITUTION_MODULE_CATALOGUE) {
    const row = byKey.get(m.key)
    let config: { platformEnabled?: boolean } = {}
    try {
      config = row?.config ? JSON.parse(row.config) : {}
    } catch {
      config = {}
    }
    const institutionEnabled = row ? row.enabled : m.defaultEnabled
    const platformAllowed = config.platformEnabled !== false
    modules[m.key] = platformAllowed && institutionEnabled
  }

  return { enforced: true, institutionId: ctx.activeInstitutionId, modules }
}"""
mg_loop_new = """  // PHASE 5 \u2014 subscription entitlement layer: the effective availability is
  //   platform policy \u2229 institution toggle \u2229 subscription plan
  // The plan layer can only REMOVE modules, never add them back against the
  // platform policy. Institutions WITHOUT a subscription have no plan layer
  // (entitlements.enforced = false) \u2014 the Phase 4 default environment is
  // fully preserved for them.
  const entitlements = await getPlanEntitlements(ctx.activeInstitutionId)

  const modules: Record<string, boolean> = {}
  const reasons: Record<string, "PLATFORM" | "INSTITUTION" | "PLAN"> = {}
  for (const m of INSTITUTION_MODULE_CATALOGUE) {
    const row = byKey.get(m.key)
    let config: { platformEnabled?: boolean } = {}
    try {
      config = row?.config ? JSON.parse(row.config) : {}
    } catch {
      config = {}
    }
    const institutionEnabled = row ? row.enabled : m.defaultEnabled
    const platformAllowed = config.platformEnabled !== false
    const planEntitled = !entitlements.enforced || entitlements.modules[m.key] === true
    modules[m.key] = platformAllowed && institutionEnabled && planEntitled
    if (!platformAllowed) reasons[m.key] = "PLATFORM"
    else if (!planEntitled) reasons[m.key] = "PLAN"
    else if (!institutionEnabled) reasons[m.key] = "INSTITUTION"
  }

  return {
    enforced: true,
    institutionId: ctx.activeInstitutionId,
    modules,
    ...(Object.keys(reasons).length > 0 ? { reasons } : {}),
    ...(entitlements.enforced
      ? { plan: { code: entitlements.planCode ?? "", name: entitlements.planName ?? "", status: entitlements.status ?? "" } }
      : {}),
  }
}"""

mg_deny_old = """  // Denial \u2014 audit it (non-blocking) and answer with a typed error.
  if (state.institutionId) {
    await logTenantAudit({
      institutionId: state.institutionId,
      actorUserId: user.id,
      action: TENANT_AUDIT_ACTIONS.MODULE_ACCESS_DENIED,
      entityType: "InstitutionModule",
      entityId: moduleKey,
      newValue: { moduleKey, path: req instanceof Request ? new URL(req.url).pathname : null },
    })
  }
  return NextResponse.json(
    {
      error: "MODULE_DISABLED",
      moduleKey,
      message: "This module is not enabled for your institution.",
    },
    { status: 403 },
  )
}"""
mg_deny_new = """  // Denial \u2014 audit it (non-blocking) and answer with a typed error that
  // explains WHY the module is unavailable (platform policy, institution
  // configuration, or the subscription plan).
  const reason = state.reasons?.[moduleKey]
  const planHint =
    reason === "PLAN" && state.plan
      ? `This module is not included in your institution's subscription plan (${state.plan.name}). Contact your platform operator to upgrade.`
      : "This module is not enabled for your institution."
  if (state.institutionId) {
    await logTenantAudit({
      institutionId: state.institutionId,
      actorUserId: user.id,
      action:
        reason === "PLAN"
          ? TENANT_AUDIT_ACTIONS.MODULE_PLAN_ENTITLEMENT_DENIED
          : TENANT_AUDIT_ACTIONS.MODULE_ACCESS_DENIED,
      entityType: "InstitutionModule",
      entityId: moduleKey,
      newValue: {
        moduleKey,
        reason: reason ?? null,
        planCode: reason === "PLAN" ? (state.plan?.code ?? null) : null,
        path: req instanceof Request ? new URL(req.url).pathname : null,
      },
    })
  }
  return NextResponse.json(
    {
      error: "MODULE_DISABLED",
      moduleKey,
      reason: reason ?? "INSTITUTION",
      ...(reason === "PLAN" && state.plan ? { plan: state.plan } : {}),
      message: planHint,
    },
    { status: 403 },
  )
}"""

ME = "src/app/api/modules/me/route.ts"
me_old = """    const state = await getModuleStateForSession()
    return NextResponse.json({
      enforced: state.enforced,
      institutionId: state.institutionId,
      modules: state.modules,
      catalogue: INSTITUTION_MODULE_CATALOGUE.map((m) => ({ key: m.key, label: m.label })),
    })"""
me_new = """    const state = await getModuleStateForSession()
    return NextResponse.json({
      enforced: state.enforced,
      institutionId: state.institutionId,
      modules: state.modules,
      // PHASE 5: per-module unavailability reason (PLATFORM | INSTITUTION |
      // PLAN) + the subscription plan context, so the frontend can explain
      // WHY a module is off and offer an upgrade path.
      reasons: state.reasons ?? {},
      plan: state.plan ?? null,
      catalogue: INSTITUTION_MODULE_CATALOGUE.map((m) => ({ key: m.key, label: m.label })),
    })"""

BS = "src/lib/tenant/branding-service.ts"
bs_old = """  // Platform-level policy: institution admins cannot enable a module the
  // platform has withdrawn (config.platformEnabled === false).
  const rows = await db.institutionModule.findMany({ where: { institutionId } })
  const byKey = new Map(rows.map((r) => [r.moduleKey, r]))
  for (const m of modules) {
    const row = byKey.get(m.moduleKey!)
    let config: { platformEnabled?: boolean } = {}
    try {
      config = row?.config ? JSON.parse(row.config) : {}
    } catch {
      config = {}
    }
    if (m.enabled === true && config.platformEnabled === false) {
      return NextResponse.json(
        {
          error: "PLATFORM_DISABLED",
          moduleKey: m.moduleKey,
          message: "The platform has withdrawn this module for your institution. It cannot be enabled.",
        },
        { status: 403 },
      )
    }
  }"""
bs_new = """  // Platform-level policy: institution admins cannot enable a module the
  // platform has withdrawn (config.platformEnabled === false).
  const rows = await db.institutionModule.findMany({ where: { institutionId } })
  const byKey = new Map(rows.map((r) => [r.moduleKey, r]))
  for (const m of modules) {
    const row = byKey.get(m.moduleKey!)
    let config: { platformEnabled?: boolean } = {}
    try {
      config = row?.config ? JSON.parse(row.config) : {}
    } catch {
      config = {}
    }
    if (m.enabled === true && config.platformEnabled === false) {
      return NextResponse.json(
        {
          error: "PLATFORM_DISABLED",
          moduleKey: m.moduleKey,
          message: "The platform has withdrawn this module for your institution. It cannot be enabled.",
        },
        { status: 403 },
      )
    }
  }

  // PHASE 5 \u2014 subscription entitlement layer: enabling a module the current
  // subscription plan does not entitle is rejected with a clear explanation
  // + upgrade hint (Super Admins manage plan entitlements centrally).
  const { getPlanEntitlements } = await import("@/lib/billing/entitlements")
  const entitlements = await getPlanEntitlements(institutionId)
  if (entitlements.enforced) {
    for (const m of modules) {
      if (m.enabled === true && !entitlements.modules[m.moduleKey!]) {
        return NextResponse.json(
          {
            error: "PLAN_NOT_ENTITLED",
            moduleKey: m.moduleKey,
            plan: { code: entitlements.planCode, name: entitlements.planName, status: entitlements.status },
            message:
              `The "${m.moduleKey}" module is not included in your current subscription plan ` +
              `(${entitlements.planName}). Contact your platform operator to upgrade the plan \u2014 ` +
              `Super Admins configure module availability per plan centrally.`,
          },
          { status: 403 },
        )
      }
    }
  }"""

def main():
    patch(MG, [
        (mg_type_old, mg_type_new, "ModuleState-type"),
        (mg_import_old, mg_import_new, "import"),
        (mg_loop_old, mg_loop_new, "entitlement-intersection"),
        (mg_deny_old, mg_deny_new, "denial-explanation"),
    ])
    patch(ME, [(me_old, me_new, "modules-me")])
    patch(BS, [(bs_old, bs_new, "setInstitutionModules-entitlement")])
    print("entitlement integration complete")

if __name__ == "__main__":
    main()
