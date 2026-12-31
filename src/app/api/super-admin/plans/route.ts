import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { billingErrorResponse } from "@/lib/billing/errors"
import { createPlan, listPlans } from "@/lib/billing/plans"

/**
 * GET /api/super-admin/plans — the full plan catalogue (incl. archived)
 * with live subscriber counts. Super Admin only.
 */
export async function GET() {
  try {
    await requireSuperAdmin()
    return NextResponse.json({ plans: await listPlans() })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * POST /api/super-admin/plans — create a plan (starts as DRAFT; activation is
 * an explicit, separately audited action). Super Admin only.
 */
export async function POST(req: Request) {
  try {
    const admin = await requireSuperAdmin()
    const body = await req.json().catch(() => null)
    const plan = await createPlan(body, { id: admin.id }, req)
    return NextResponse.json({ plan }, { status: 201 })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
