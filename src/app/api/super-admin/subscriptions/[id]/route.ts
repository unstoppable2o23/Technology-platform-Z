import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { billingErrorResponse } from "@/lib/billing/errors"
import {
  applyManualDiscount,
  changeSubscriptionPlan,
  extendSubscription,
  getSubscriptionDetail,
  setRenewalDate,
  transitionSubscriptionStatus,
} from "@/lib/billing/subscriptions"

type Ctx = { params: Promise<{ id: string }> }

/** GET /api/super-admin/subscriptions/[id] — full detail incl. history. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireSuperAdmin()
    const { id } = await ctx.params
    return NextResponse.json({ subscription: await getSubscriptionDetail(id) })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

/**
 * PATCH /api/super-admin/subscriptions/[id] — the full commercial toolkit:
 *   { action: "change_plan",  planId, billingInterval?, reason? }
 *   { action: "extend",       days? | newPeriodEnd?, reason? }
 *   { action: "set_renewal",  renewalDate, reason? }
 *   { action: "discount",     discountPercent, reason? }
 *   { action: "cancel" | "suspend" | "reactivate" | "expire" | "mark_past_due", reason? }
 * Every action writes SubscriptionHistory + TenantAuditLog entries.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const admin = await requireSuperAdmin()
    const { id } = await ctx.params
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const action = String(body.action ?? "")
    const reason = typeof body.reason === "string" ? body.reason : null

    switch (action) {
      case "change_plan":
        return NextResponse.json({
          subscription: await changeSubscriptionPlan(id, body, { id: admin.id }, req),
        })
      case "extend":
        return NextResponse.json({
          subscription: await extendSubscription(id, body, { id: admin.id }, req),
        })
      case "set_renewal":
        return NextResponse.json({
          subscription: await setRenewalDate(id, body, { id: admin.id }, req),
        })
      case "discount":
        return NextResponse.json({
          subscription: await applyManualDiscount(id, body, { id: admin.id }, req),
        })
      case "cancel":
      case "suspend":
      case "reactivate":
      case "expire":
      case "mark_past_due": {
        const to =
          action === "cancel"
            ? "CANCELLED"
            : action === "suspend"
              ? "SUSPENDED"
              : action === "reactivate"
                ? "ACTIVE"
                : action === "expire"
                  ? "EXPIRED"
                  : "PAST_DUE"
        return NextResponse.json({
          subscription: await transitionSubscriptionStatus(id, to, {
            actor: { id: admin.id },
            reason,
            req,
          }),
        })
      }
      default:
        return NextResponse.json(
          {
            error: "INVALID_ACTION",
            message:
              "action must be one of: change_plan, extend, set_renewal, discount, cancel, suspend, reactivate, expire, mark_past_due",
          },
          { status: 400 },
        )
    }
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
