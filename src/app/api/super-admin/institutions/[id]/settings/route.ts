import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"

type Ctx = { params: Promise<{ id: string }> }

const MAX_KEY_LENGTH = 100
const MAX_VALUE_LENGTH = 2000
const MAX_ENTRIES = 50

/**
 * GET /api/super-admin/institutions/[id]/settings — per-institution settings.
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
    // PHASE 3: InstitutionSetting is RLS-protected — platform transaction.
    const settings = await withPlatformTransaction((tx) =>
      tx.institutionSetting.findMany({
        where: { institutionId: id },
        orderBy: { key: "asc" },
      }),
    )
    return NextResponse.json({
      settings: settings.map((s) => ({ key: s.key, value: s.value, updatedAt: s.updatedAt })),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * PUT /api/super-admin/institutions/[id]/settings — set setting entries.
 * Body: { settings: { [key: string]: string } }  (upsert semantics)
 *
 * White-label branding keys (logo, colours, domain) are NOT part of Phase 2 —
 * this endpoint is the generic foundation the white-label engine will build on.
 */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = await req.json().catch(() => null)
    const settings = body?.settings as Record<string, string> | undefined
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
      return NextResponse.json({ error: "settings object is required" }, { status: 400 })
    }
    const keys = Object.keys(settings)
    if (keys.length === 0) return NextResponse.json({ error: "No settings provided" }, { status: 400 })
    if (keys.length > MAX_ENTRIES) {
      return NextResponse.json({ error: `At most ${MAX_ENTRIES} entries per call` }, { status: 400 })
    }
    for (const key of keys) {
      if (!/^[a-z0-9_.\-]+$/i.test(key) || key.length > MAX_KEY_LENGTH) {
        return NextResponse.json({ error: `Invalid setting key: ${key}` }, { status: 400 })
      }
      const value = settings[key]
      if (typeof value !== "string" || value.length > MAX_VALUE_LENGTH) {
        return NextResponse.json(
          { error: `Invalid value for ${key} (string, max ${MAX_VALUE_LENGTH} chars)` },
          { status: 400 },
        )
      }
    }

    const institution = await db.institution.findUnique({ where: { id }, select: { id: true } })
    if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    await withPlatformTransaction(async (tx) => {
      const before = await tx.institutionSetting.findMany({ where: { institutionId: id } })
      const oldMap: Record<string, string> = {}
      for (const s of before) oldMap[s.key] = s.value

      for (const [key, value] of Object.entries(settings)) {
        await tx.institutionSetting.upsert({
          where: { institutionId_key: { institutionId: id, key } },
          update: { value },
          create: { institutionId: id, key, value },
        })
      }

      await logTenantAudit(
        {
          institutionId: id,
          actorUserId: admin.id,
          action: TENANT_AUDIT_ACTIONS.INSTITUTION_SETTINGS_UPDATED,
          entityType: "InstitutionSetting",
          entityId: id,
          oldValue: oldMap,
          newValue: settings,
          ...requestMeta(req),
        },
        tx,
      )
    })

    return NextResponse.json({ ok: true, updated: keys.length })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
