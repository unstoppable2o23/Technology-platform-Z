import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { gatewayStatuses, recordManualPayment } from "@/lib/billing/payments/index"
import { billingErrorResponse } from "@/lib/billing/errors"
import { isBillableInterval } from "@/lib/billing/plans"
import { parseMajorToMinor } from "@/lib/billing/money"

/**
 * GET /api/super-admin/payments?status=&institutionId= — the complete
 * payment ledger (Super Admin). Includes the honest gateway status so the
 * UI can show the SANDBOX / LIVE banner.
 *
 * PHASE 9 (WP-3c): Payment is an RLS-protected tenant-owned table — the
 * platform-wide ledger runs inside withPlatformTransaction
 * (app.platform_role = 'super_admin'), the documented legitimate bypass.
 */
export async function GET(req: Request) {
  try {
    await requireSuperAdmin()
    const url = new URL(req.url)
    const status = url.searchParams.get("status") ?? undefined
    const institutionId = url.searchParams.get("institutionId") ?? undefined
    const payments = await withPlatformTransaction(async (tx) =>
      tx.payment.findMany({
        where: {
          ...(status ? { status } : {}),
          ...(institutionId ? { institutionId } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
        include: {
          institution: { select: { id: true, name: true, code: true } },
          subscription: { select: { id: true, planCode: true, planName: true } },
        },
      }),
    )
    return NextResponse.json({
      payments,
      gatewayStatus: gatewayStatuses(),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

/**
 * POST /api/super-admin/payments — record a MANUAL payment (bank transfer /
 * UPI / cheque collected offline). This is the audited path for commercial
 * operations while (or alongside) gateway checkout, and it activates/renews
 * the subscription + issues the invoice through the same pipeline.
 *
 * Body: { institutionId, amountMinor | amount, currency?, reference, note?,
 *         subscriptionId? (renewal) | planId + billingInterval (new purchase) }
 */
export async function POST(req: Request) {
  try {
    const admin = await requireSuperAdmin()
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>

    const institutionId = String(body.institutionId ?? "")
    const reference = String(body.reference ?? "")
    if (!institutionId || !reference.trim()) {
      return NextResponse.json(
        { error: "INVALID_INPUT", message: "institutionId and reference are required" },
        { status: 400 },
      )
    }

    let amountMinor: number | null = null
    if (typeof body.amountMinor === "number") {
      amountMinor = Math.round(body.amountMinor)
    } else if (body.amount !== undefined) {
      amountMinor = parseMajorToMinor(body.amount)
    }
    if (amountMinor === null || amountMinor <= 0) {
      return NextResponse.json(
        { error: "INVALID_INPUT", message: "amount (major units) or amountMinor (>0) is required" },
        { status: 400 },
      )
    }

    let billingInterval: "MONTHLY" | "ANNUAL" | undefined
    if (body.billingInterval !== undefined) {
      if (!isBillableInterval(body.billingInterval)) {
        return NextResponse.json({ error: "INVALID_INPUT", message: "Invalid billingInterval" }, { status: 400 })
      }
      billingInterval = body.billingInterval
    }

    const result = await recordManualPayment({
      institutionId,
      subscriptionId: typeof body.subscriptionId === "string" ? body.subscriptionId : null,
      planId: typeof body.planId === "string" ? body.planId : null,
      billingInterval,
      amountMinor,
      currency: typeof body.currency === "string" ? body.currency : undefined,
      reference: reference.trim(),
      note: typeof body.note === "string" ? body.note : null,
      actor: { id: admin.id },
      req,
    })
    return NextResponse.json(result, { status: 201 })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
