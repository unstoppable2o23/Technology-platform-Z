import { NextResponse } from "next/server"
import { tenantErrorResponse } from "@/lib/tenant/guard"
import { requireBillingAccess } from "@/lib/billing/access"
import { getUsageSnapshot } from "@/lib/billing/usage"
import { gatewayStatuses } from "@/lib/billing/payments/index"
import { withUserTransaction } from "@/lib/tenant/client"

/**
 * GET /api/institution/billing — the institution's own billing dashboard
 * payload: current subscription, real usage vs plan limits, payment
 * history, invoices, notification events and the honest gateway status.
 * Tenant-scoped from the authenticated session — never from a client id.
 *
 * PHASE 9 (WP-3b) — RLS rewiring: every tenant-owned read
 * (InstitutionSubscription/Payment/Invoice/SubscriptionNotification +
 * getUsageSnapshot's TenantMembership/StudentProfile) runs on the
 * withUserTransaction client so the tenant GUC is set; the guard stays
 * outside.
 */
export async function GET() {
  try {
    const access = await requireBillingAccess()
    const institutionId = access.institution.id

    return withUserTransaction(access.user.id, institutionId, async (tx) => {
      const [subscription, usage, payments, invoices, notifications] = await Promise.all([
        tx.institutionSubscription.findUnique({
          where: { institutionId },
          include: { plan: true, history: { orderBy: { createdAt: "desc" }, take: 10 } },
        }),
        getUsageSnapshot(institutionId, tx),
        tx.payment.findMany({
          where: { institutionId },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true, provider: true, amountMinor: true, currency: true, status: true,
            failureReason: true, refundedMinor: true, providerPaymentId: true, createdAt: true,
            verifiedAt: true,
          },
        }),
        tx.invoice.findMany({
          where: { institutionId },
          orderBy: { issuedAt: "desc" },
          select: {
            id: true, number: true, planCode: true, planName: true, billingInterval: true,
            periodStart: true, periodEnd: true, totalMinor: true, currency: true,
            status: true, issuedAt: true, dueAt: true,
          },
        }),
        tx.subscriptionNotification.findMany({
          where: { institutionId },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { id: true, type: true, subject: true, status: true, createdAt: true },
        }),
      ])

      return NextResponse.json({
        subscription,
        usage,
        payments,
        invoices,
        notifications,
        gatewayStatus: gatewayStatuses(),
        institution: access.institution,
      })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
