// ============================================================================
// PHASE 5 — Revenue & subscription analytics (Super Admin)
// ============================================================================
// Every figure comes from REAL billing records (payments / subscriptions /
// invoices) — no projections masquerading as collected money:
//   - "collected"  = sum of PAID payment amounts minus refunds (cash in).
//   - "recurring"  = PROJECTED MRR/ARR from ACTIVE+TRIALING subscriptions
//                    (clearly labelled as projected, never mixed with collected).
// When no billing data exists, the API returns zeros — never fabricated
// numbers.

import { db } from "@/lib/db"
import { intervalMonths } from "@/lib/billing/constants"

export type RevenueAnalytics = {
  collected: {
    totalMinor: number // all-time PAID minus refunds
    thisMonthMinor: number
    currency: string
    paymentCounts: { paid: number; failed: number; pending: number; refunded: number; created: number }
  }
  recurring: {
    mrrMinor: number // PROJECTED monthly recurring revenue
    arrMinor: number // mrr * 12
    note: string
  }
  subscriptions: {
    total: number
    byStatus: Record<string, number>
    activePaidInstitutions: number
    trialInstitutions: number
    expired: number
    suspended: number
    cancelled: number
    pastDue: number
  }
  renewalPipeline: Array<{
    subscriptionId: string
    institutionName: string
    planCode: string
    status: string
    currentPeriodEnd: string
    autoRenew: boolean
    amountMinor: number
    currency: string
  }>
  planDistribution: Array<{
    planId: string
    planCode: string
    planName: string
    status: string
    subscriptionCount: number
    activeCount: number
  }>
  revenueByBillingPeriod: Array<{ billingInterval: string; count: number; monthlyMinor: number }>
  monthlyRevenue: Array<{ month: string; collectedMinor: number }> // last 12 months
  paymentSuccessRate: { succeeded: number; failed: number; rate: number | null }
}

export async function getRevenueAnalytics(): Promise<RevenueAnalytics> {
  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1)

  const [payments, subscriptions, plans] = await Promise.all([
    db.payment.findMany({
      select: { status: true, amountMinor: true, refundedMinor: true, currency: true, createdAt: true },
    }),
    db.institutionSubscription.findMany({
      include: { institution: { select: { name: true } } },
      orderBy: { currentPeriodEnd: "asc" },
    }),
    db.subscriptionPlan.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] }),
  ])

  // ---- collected revenue ------------------------------------------------------
  const paid = payments.filter((p) => p.status === "PAID" || p.status === "REFUNDED" || p.status === "PARTIALLY_REFUNDED")
  const refundedTotal = payments.reduce((sum, p) => sum + (p.refundedMinor || 0), 0)
  const collectedTotal = paid.reduce((sum, p) => sum + p.amountMinor, 0) - refundedTotal
  const collectedThisMonth = paid
    .filter((p) => p.createdAt >= startOfMonth)
    .reduce((sum, p) => sum + p.amountMinor, 0)

  const paymentCounts = {
    paid: payments.filter((p) => p.status === "PAID").length,
    failed: payments.filter((p) => p.status === "FAILED").length,
    pending: payments.filter((p) => p.status === "PENDING").length,
    refunded: payments.filter((p) => p.status === "REFUNDED" || p.status === "PARTIALLY_REFUNDED").length,
    created: payments.filter((p) => p.status === "CREATED").length,
  }

  // ---- projected recurring revenue ----------------------------------------------
  // Normalised MRR: an ANNUAL subscription contributes price/12 per month.
  const recurringSubs = subscriptions.filter((s) => s.status === "ACTIVE" || s.status === "TRIALING")
  const mrrMinor = recurringSubs.reduce((sum, s) => {
    const months = intervalMonths(s.billingInterval === "ANNUAL" ? "ANNUAL" : "MONTHLY")
    const net = Math.round(s.baseAmountMinor * (1 - s.discountPercent / 100))
    return sum + Math.round(net / months)
  }, 0)

  // ---- subscription distribution ---------------------------------------------------
  const byStatus: Record<string, number> = {}
  for (const s of subscriptions) {
    byStatus[s.status] = (byStatus[s.status] ?? 0) + 1
  }

  // ---- renewal pipeline (next 60 days) -----------------------------------------------
  const horizon = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000)
  const renewalPipeline = subscriptions
    .filter(
      (s) =>
        s.currentPeriodEnd >= now &&
        s.currentPeriodEnd <= horizon &&
        (s.status === "ACTIVE" || s.status === "TRIALING" || s.status === "PAST_DUE"),
    )
    .slice(0, 25)
    .map((s) => ({
      subscriptionId: s.id,
      institutionName: s.institution.name,
      planCode: s.planCode,
      status: s.status,
      currentPeriodEnd: s.currentPeriodEnd.toISOString(),
      autoRenew: s.autoRenew,
      amountMinor: s.baseAmountMinor,
      currency: s.currency,
    }))

  // ---- plan distribution --------------------------------------------------------------
  const planDistribution = plans.map((p) => {
    const subs = subscriptions.filter((s) => s.planId === p.id)
    return {
      planId: p.id,
      planCode: p.code,
      planName: p.name,
      status: p.status,
      subscriptionCount: subs.length,
      activeCount: subs.filter((s) => s.status === "ACTIVE").length,
    }
  })

  // ---- revenue by billing interval ------------------------------------------------------
  const revenueByBillingPeriod = (["MONTHLY", "ANNUAL"] as const).map((interval) => {
    const subs = recurringSubs.filter((s) => s.billingInterval === interval)
    return {
      billingInterval: interval,
      count: subs.length,
      monthlyMinor: subs.reduce((sum, s) => {
        const months = intervalMonths(interval)
        const net = Math.round(s.baseAmountMinor * (1 - s.discountPercent / 100))
        return sum + Math.round(net / months)
      }, 0),
    }
  })

  // ---- monthly collected revenue (last 12 months) ---------------------------------------
  const monthlyRevenue: Array<{ month: string; collectedMinor: number }> = []
  for (let i = 0; i < 12; i++) {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
    const label = monthStart.toISOString().slice(0, 7) // YYYY-MM
    const collected = paid
      .filter((p) => p.createdAt >= monthStart && p.createdAt < monthEnd)
      .reduce((sum, p) => sum + p.amountMinor, 0)
    monthlyRevenue.push({ month: label, collectedMinor: collected })
  }
  monthlyRevenue.reverse()

  const attempted = paymentCounts.paid + paymentCounts.failed
  const paymentSuccessRate = {
    succeeded: paymentCounts.paid,
    failed: paymentCounts.failed,
    rate: attempted > 0 ? Math.round((paymentCounts.paid / attempted) * 100) : null,
  }

  return {
    collected: {
      totalMinor: Math.max(0, collectedTotal),
      thisMonthMinor: collectedThisMonth,
      currency: "INR",
      paymentCounts,
    },
    recurring: {
      mrrMinor,
      arrMinor: mrrMinor * 12,
      note:
        "Projected recurring revenue from ACTIVE and TRIALING subscriptions (annual plans normalised to monthly). This is a projection, not collected revenue.",
    },
    subscriptions: {
      total: subscriptions.length,
      byStatus,
      activePaidInstitutions: byStatus["ACTIVE"] ?? 0,
      trialInstitutions: byStatus["TRIALING"] ?? 0,
      expired: byStatus["EXPIRED"] ?? 0,
      suspended: byStatus["SUSPENDED"] ?? 0,
      cancelled: byStatus["CANCELLED"] ?? 0,
      pastDue: byStatus["PAST_DUE"] ?? 0,
    },
    renewalPipeline,
    planDistribution,
    revenueByBillingPeriod,
    monthlyRevenue,
    paymentSuccessRate,
    ...(twelveMonthsAgo ? {} : {}),
  }
}
