import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { billingErrorResponse } from "@/lib/billing/errors"
import { recordRefund } from "@/lib/billing/payments/index"

type Ctx = { params: Promise<{ id: string }> }

/**
 * POST /api/super-admin/payments/[id]/refund — record a refund (partial or
 * full). Refunds are RECORDED here after the operator processes them in the
 * gateway dashboard (or for offline payments); the payment/invoice state and
 * audit trail are updated atomically.
 *
 * Body: { amountMinor?, reason?, providerRefundId? }
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    return NextResponse.json({
      payment: await recordRefund({
        paymentId: id,
        amountMinor: typeof body.amountMinor === "number" ? Math.round(body.amountMinor) : null,
        reason: typeof body.reason === "string" ? body.reason : null,
        providerRefundId: typeof body.providerRefundId === "string" ? body.providerRefundId : null,
        actor: { id: admin.id },
        req,
      }),
    })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
