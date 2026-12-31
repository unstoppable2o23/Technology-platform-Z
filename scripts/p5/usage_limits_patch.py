#!/usr/bin/env python3
"""PHASE 5 - Server-side usage limit enforcement at every creation point."""
import sys

def patch(path, replacements):
    with open(path, encoding="utf-8") as fh:
        s = fh.read()
    changed = False
    for (old, new, name) in replacements:
        if new in s and old not in s:
            print(f"{path}#{name}: already applied"); continue
        if old not in s:
            print(f"FATAL: anchor not found in {path}#{name}", file=sys.stderr); sys.exit(1)
        s = s.replace(old, new, 1); changed = True
        print(f"{path}#{name}: patched")
    if changed:
        with open(path, "w", encoding="utf-8") as fh: fh.write(s)

def usageLimitResponse(e_var, audience):
    return f"""        if (e instanceof UsageLimitError) {{
          return NextResponse.json(
            {{
              error: e.code,
              message: e.message,
              kind: e.kind,
              planCode: e.planCode,
              usage: e.usage,
              upgradeHint: "{audience}",
            }},
            {{ status: e.status }},
          )
        }}
        throw e"""

# ---- 1. usage.ts: storage helper -----------------------------------------
U = "src/lib/billing/usage.ts"
u_old = """export async function assertWithinLimit("""
u_new = """/**
 * Storage-specific check: does uploading `additionalKb` MORE stay inside the
 * plan's storage limit? Same enforcement posture as assertWithinLimit.
 */
export async function assertStorageWithinLimit(
  institutionId: string,
  additionalKb: number,
  actor?: { id: string } | null,
): Promise<void> {
  const usage = await getUsageSnapshot(institutionId)
  const limitMb = usage.limits.storageMb
  if (limitMb === -1) return
  const totalKbAfter = usage.storageKb + Math.max(0, Math.round(additionalKb))
  if (Math.ceil(totalKbAfter / 1024) > limitMb) {
    await logTenantAudit({
      institutionId,
      actorUserId: actor?.id ?? null,
      action: TENANT_AUDIT_ACTIONS.USAGE_LIMIT_ENFORCED,
      entityType: "InstitutionSubscription",
      entityId: institutionId,
      newValue: { kind: "storageMb", usage, additionalKb },
    })
    const entitlements = await getPlanEntitlements(institutionId)
    throw new UsageLimitError("storageMb", usage, entitlements.planCode)
  }
}

export async function assertWithinLimit("""
patch(U, [(u_old, u_new, "storage-helper")])

# ---- 2. super-admin users route --------------------------------------------
R = "src/app/api/super-admin/institutions/[id]/users/route.ts"
r_import_old = """import {
  TENANT_AUDIT_ACTIONS,
  TENANT_MEMBERSHIP_STATUS_TRANSITIONS,
  TENANT_ROLE_LABELS,
  isTenantRole,
} from "@/lib/tenant/constants\""""
r_import_new = """import {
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
}"""
r_check_old = """      const existing = await tx.tenantMembership.findUnique({
        where: { userId_institutionId: { userId: user.id, institutionId: id } },
      })

      if (existing) {"""
r_check_new = """      const existing = await tx.tenantMembership.findUnique({
        where: { userId_institutionId: { userId: user.id, institutionId: id } },
      })

      // PHASE 5 \u2014 server-side usage-limit enforcement: granting a NEW or
      // newly-ACTIVE membership must stay inside the institution's plan
      // limits. Existing members NEVER lose access to their data \u2014 this
      // only blocks the CREATION/ACTIVATION of additional accounts.
      const requestedActivation = !existing
        ? status !== "PENDING" // creating an ACTIVE membership
        : status === "ACTIVE" && existing.status !== "ACTIVE"
      if (requestedActivation) {
        const kind = USAGE_LIMIT_KIND_FOR_ROLE[roleKey]
        if (kind) {
          try {
            await assertWithinLimit(id, kind, admin.id)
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

      if (existing) {"""
patch(R, [(r_import_old, r_import_new, "imports+role-map"), (r_check_old, r_check_new, "enforcement")])

# ---- 3. tests submit route ---------------------------------------------------
T = "src/app/api/tests/[id]/submit/route.ts"
t_import_old = """import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard\""""
t_import_new = """import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"
import { assertWithinLimit, UsageLimitError } from "@/lib/billing/usage\""""
t_check_old = """    const user = await requireUser()
    const { id } = await params
"""
t_check_new = """    const user = await requireUser()
    const { id } = await params

    // PHASE 5 \u2014 monthly assessment usage limit. Applies ONLY to users with
    // an active institution context whose plan defines the limit; platform
    // users and unlimited plans are unaffected. Existing results are never
    // blocked \u2014 this gates NEW submissions only.
    try {
      const { resolveTenantContextFor } = await import("@/lib/tenant/context")
      const ctx = await resolveTenantContextFor(user)
      if (ctx.activeInstitutionId) {
        await assertWithinLimit(ctx.activeInstitutionId, "monthlyAssessments", user.id)
      }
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
              "Your institution's monthly assessment limit is reached. Contact your institution administrator or the platform operator to upgrade.",
          },
          { status: e.status },
        )
      }
      throw e
    }
"""
patch(T, [(t_import_old, t_import_new, "import"), (t_check_old, t_check_new, "assessment-limit")])

# ---- 4. documents upload route ------------------------------------------------
D = "src/app/api/profile/documents/route.ts"
d_import_old = """import { requireUser } from "@/lib/session\""""
d_import_new = """import { requireUser } from "@/lib/session"
import { assertStorageWithinLimit, UsageLimitError } from "@/lib/billing/usage\""""
d_check_old = """    if (!DOC_TYPES.includes(docType as (typeof DOC_TYPES)[number])) {
      return NextResponse.json({ error: "Unknown document type" }, { status: 400 })
    }
"""
d_check_new = """    if (!DOC_TYPES.includes(docType as (typeof DOC_TYPES)[number])) {
      return NextResponse.json({ error: "Unknown document type" }, { status: 400 })
    }

    // PHASE 5 \u2014 storage usage limit: uploading one more document must stay
    // inside the institution's plan storage (platform-level students with
    // no institution are unaffected). Reads of existing documents are
    // never blocked.
    if (profile.institutionId) {
      try {
        await assertStorageWithinLimit(profile.institutionId, file.size / 1024, user.id)
      } catch (e) {
        if (e instanceof UsageLimitError) {
          return NextResponse.json(
            {
              error: e.code,
              message: e.message,
              kind: e.kind,
              planCode: e.planCode,
              usage: e.usage,
              upgradeHint: "Contact your institution administrator or the platform operator to upgrade the plan.",
            },
            { status: e.status },
          )
        }
        throw e
      }
    }
"""
patch(D, [(d_import_old, d_import_new, "import"), (d_check_old, d_check_new, "storage-limit")])
print("usage-limit enforcement complete")
