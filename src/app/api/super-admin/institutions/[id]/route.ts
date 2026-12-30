import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET /api/super-admin/institutions/[id] — institution detail with counts.
 * (Counts hit RLS-protected tables — runs in a platform transaction.)
 */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    const institution = await withPlatformTransaction((tx) =>
      tx.institution.findUnique({
        where: { id },
        include: {
          _count: { select: { memberships: true, students: true, counsellors: true, tenantAuditLogs: true } },
        },
      }),
    )
    if (!institution) {
      return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
    }
    return NextResponse.json({ institution })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * PATCH /api/super-admin/institutions/[id] — edit institution information.
 * Status changes are NOT allowed here (use the /status endpoint so every
 * lifecycle transition is audited and validated).
 */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = await req.json().catch(() => null)
    if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 })
    const { name, type, email, contactPerson, phone, address, website, logoUrl } = body as Record<string, unknown>

    const existing = await db.institution.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })

    const data: Record<string, string | null> = {}
    if (typeof name === "string" && name.trim()) data.name = name.trim()
    if (typeof contactPerson === "string") data.contactPerson = contactPerson.trim() || null
    if (typeof email === "string") data.email = email.trim().toLowerCase() || null
    if (typeof phone === "string") data.phone = phone.trim() || null
    if (typeof address === "string") data.address = address.trim() || null
    if (typeof website === "string") data.website = website.trim() || null
    if (typeof logoUrl === "string") data.logoUrl = logoUrl.trim() || null
    if (typeof type === "string") {
      // Type changes go through the shared validation to avoid bad payloads.
      const { isInstitutionType } = await import("@/lib/tenant/constants")
      if (!isInstitutionType(type)) {
        return NextResponse.json({ error: "Invalid institution type" }, { status: 400 })
      }
      data.type = type
    }

    const updated = await withPlatformTransaction(async (tx) => {
      const row = await tx.institution.update({ where: { id }, data })
      await logTenantAudit(
        {
          institutionId: id,
          actorUserId: admin.id,
          action: TENANT_AUDIT_ACTIONS.INSTITUTION_UPDATED,
          entityType: "Institution",
          entityId: id,
          oldValue: { name: existing.name, type: existing.type, email: existing.email, contactPerson: existing.contactPerson },
          newValue: data,
          ...requestMeta(req),
        },
        tx,
      )
      return row
    })

    return NextResponse.json({
      ok: true,
      institution: { id: updated.id, name: updated.name, type: updated.type, status: updated.status },
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
