import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { withPlatformTransaction } from "@/lib/tenant/client"
import {
  INSTITUTION_MODULE_CATALOGUE,
  TENANT_AUDIT_ACTIONS,
  isInstitutionModuleKey,
} from "@/lib/tenant/constants"

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET /api/super-admin/institutions/[id]/modules — module availability.
 * Returns the full catalogue with per-institution overrides; modules without
 * a row report platform default (enabled).
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    // PHASE 3: InstitutionModule is RLS-protected — platform transaction.
    const rows = await withPlatformTransaction((tx) =>
      tx.institutionModule.findMany({ where: { institutionId: id } }),
    )
    const byKey = new Map(rows.map((r) => [r.moduleKey, r]))

    return NextResponse.json({
      modules: INSTITUTION_MODULE_CATALOGUE.map((m) => {
        const row = byKey.get(m.key)
        return {
          moduleKey: m.key,
          label: m.label,
          platformDefault: m.defaultEnabled,
          enabled: row ? row.enabled : m.defaultEnabled,
          configured: !!row,
        }
      }),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * PUT /api/super-admin/institutions/[id]/modules — set module availability.
 * Body: { modules: [{ moduleKey, enabled }] }
 * Only catalogue keys are accepted; unknown keys are rejected with 400.
 * NOTE (STEP 7): toggles are stored but Phase 2 does NOT gate the existing
 * student UI on them — module enforcement inside the app ships in a later
 * phase once the white-label engine consumes these flags.
 */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = await req.json().catch(() => null)
    const modules = (body?.modules ?? []) as Array<{ moduleKey?: string; enabled?: boolean }>
    if (!Array.isArray(modules) || modules.length === 0) {
      return NextResponse.json({ error: "modules array is required" }, { status: 400 })
    }
    for (const m of modules) {
      if (!isInstitutionModuleKey(m.moduleKey) || typeof m.enabled !== "boolean") {
        return NextResponse.json(
          { error: `Invalid module entry: ${JSON.stringify(m)}` },
          { status: 400 },
        )
      }
    }

    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    await withPlatformTransaction(async (tx) => {
      for (const m of modules) {
        await tx.institutionModule.upsert({
          where: { institutionId_moduleKey: { institutionId: id, moduleKey: m.moduleKey! } },
          update: { enabled: m.enabled! },
          create: { institutionId: id, moduleKey: m.moduleKey!, enabled: m.enabled! },
        })
      }

      await logTenantAudit(
        {
          institutionId: id,
          actorUserId: admin.id,
          action: TENANT_AUDIT_ACTIONS.INSTITUTION_MODULE_TOGGLED,
          entityType: "InstitutionModule",
          entityId: id,
          newValue: { changes: modules },
          ...requestMeta(req),
        },
        tx,
      )
    })

    return NextResponse.json({ ok: true, updated: modules.length })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
