import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { setInstitutionModules, setModulePlatformPolicy } from "@/lib/tenant/branding-service"
import { INSTITUTION_MODULE_CATALOGUE, isInstitutionModuleKey } from "@/lib/tenant/constants"

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET /api/super-admin/institutions/[id]/modules — module availability
 * (extended in Phase 4 with the platform policy per module).
 *
 * PHASE 9 (WP-3c): InstitutionModule is RLS-protected — the platform read
 * runs inside withPlatformTransaction (documented Super Admin bypass).
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
    const rows = await withPlatformTransaction((tx) =>
      tx.institutionModule.findMany({ where: { institutionId: id } }),
    )
    const byKey = new Map(rows.map((r) => [r.moduleKey, r]))
    return NextResponse.json({
      modules: INSTITUTION_MODULE_CATALOGUE.map((m) => {
        const row = byKey.get(m.key)
        let config: { platformEnabled?: boolean } = {}
        try {
          config = row?.config ? JSON.parse(row.config) : {}
        } catch {
          config = {}
        }
        return {
          moduleKey: m.key,
          label: m.label,
          platformDefault: m.defaultEnabled,
          enabled: row ? row.enabled : m.defaultEnabled,
          platformAllowed: config.platformEnabled !== false,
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
 * Body (Phase 4 extended):
 *   { modules: [{ moduleKey, enabled }] }
 *   — or —
 *   { moduleKey, platformEnabled }   // platform-level policy lever
 */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    const body = await req.json().catch(() => null)

    // Platform policy form
    if (body && typeof body.moduleKey === "string" && typeof body.platformEnabled === "boolean") {
      if (!isInstitutionModuleKey(body.moduleKey)) {
        return NextResponse.json({ error: "Invalid moduleKey" }, { status: 400 })
      }
      return await setModulePlatformPolicy(
        institution.id,
        admin,
        req,
        body.moduleKey,
        body.platformEnabled,
      )
    }

    // Institution availability form (Phase 3 shape, unchanged)
    const modules = (body?.modules ?? []) as Array<{ moduleKey?: string; enabled?: boolean }>
    return await setInstitutionModules(
      institution.id,
      admin,
      req,
      modules as Array<{ moduleKey: string; enabled: boolean }>,
    )
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
