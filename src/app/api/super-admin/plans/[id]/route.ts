import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { billingErrorResponse } from "@/lib/billing/errors"
import { deletePlan, getPlanById, updatePlan } from "@/lib/billing/plans"

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/super-admin/plans/[id] — one plan + subscriber count. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    return NextResponse.json({ plan: await getPlanById(id) })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

/**
 * PATCH /api/super-admin/plans/[id] — edit plan content and/or drive the
 * lifecycle (status: DRAFT→ACTIVE, ACTIVE→INACTIVE/ARCHIVED …). Archived
 * plans are immutable history. Super Admin only.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = await req.json().catch(() => null)
    return NextResponse.json({ plan: await updatePlan(id, body, { id: admin.id }, req) })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

/**
 * DELETE /api/super-admin/plans/[id] — only never-sold DRAFT plans; anything
 * with commercial history must be ARCHIVED instead (409 otherwise).
 */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    return NextResponse.json(await deletePlan(id, { id: admin.id }, req))
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
