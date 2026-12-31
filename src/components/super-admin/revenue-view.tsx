"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts"
import {
  AlertTriangle, ArrowUpRight, BadgeIndianRupee, CalendarRange, CreditCard,
  PiggyBank, Repeat, TrendingUp,
} from "lucide-react"

import { apiFetch, formatDate } from "@/components/super-admin/api"
import { EmptyState } from "@/components/super-admin/widgets"
import { formatMoney, GatewayStatusBanner, SubscriptionStatusBadge } from "@/components/super-admin/billing-bits"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"

type RevenueResponse = {
  collected: { totalMinor: number; thisMonthMinor: number; currency: string; paymentCounts: { paid: number; failed: number; pending: number; refunded: number; created: number } }
  recurring: { mrrMinor: number; arrMinor: number; note: string }
  subscriptions: {
    total: number; byStatus: Record<string, number>
    activePaidInstitutions: number; trialInstitutions: number; expired: number
    suspended: number; cancelled: number; pastDue: number
  }
  renewalPipeline: Array<{ subscriptionId: string; institutionName: string; planCode: string; status: string; currentPeriodEnd: string; autoRenew: boolean; amountMinor: number; currency: string }>
  planDistribution: Array<{ planId: string; planCode: string; planName: string; status: string; subscriptionCount: number; activeCount: number }>
  revenueByBillingPeriod: Array<{ billingInterval: string; count: number; monthlyMinor: number }>
  monthlyRevenue: Array<{ month: string; collectedMinor: number }>
  paymentSuccessRate: { succeeded: number; failed: number; rate: number | null }
  gatewayStatus: Array<{ provider: string; configured: boolean; missingEnv: string[]; mode: string }>
  generatedAt: string
}

const PIE_COLORS = ["#0f766e", "#10b981", "#34d399", "#6ee7b7", "#a7f3d0", "#059669", "#0d9488", "#14b8a6"]

export function RevenueView() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["super-admin", "revenue"],
    queryFn: () => apiFetch<RevenueResponse>("/api/super-admin/revenue"),
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />)}
        </div>
      </div>
    )
  }
  if (isError || !data) {
    return <EmptyState icon={TrendingUp} title="Could not load revenue analytics" description="Check your connection and try again." />
  }

  const hasAnyData =
    data.subscriptions.total > 0 || data.collected.totalMinor > 0 || data.collected.paymentCounts.paid > 0
  const monthly = data.monthlyRevenue.map((m) => ({
    month: m.month.slice(5) + "/" + m.month.slice(2, 4),
    collected: m.collectedMinor / 100,
  }))
  const pie = data.planDistribution.filter((p) => p.subscriptionCount > 0)
  const paymentsData = [
    { name: "Paid", value: data.collected.paymentCounts.paid, fill: "#10b981" },
    { name: "Failed", value: data.collected.paymentCounts.failed, fill: "#ef4444" },
    { name: "Pending", value: data.collected.paymentCounts.pending, fill: "#f59e0b" },
    { name: "Refunded", value: data.collected.paymentCounts.refunded, fill: "#8b5cf6" },
  ].filter((p) => p.value > 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Revenue</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Commercial analytics computed from live billing records only — collected revenue is always shown separately
          from projected recurring revenue. Figures as of {formatDate(data.generatedAt)}.
        </p>
      </div>

      {!hasAnyData ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          No billing data exists yet — every figure below is zero by design (never fabricated). Create plans in
          {" "}<span className="font-medium text-foreground">Subscription Plans</span> and assign them in
          {" "}<span className="font-medium text-foreground">Subscriptions</span> to begin.
        </div>
      ) : null}

      {/* KPI cards — collected vs projected clearly separated */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-emerald-200 bg-emerald-50/50">
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-medium text-emerald-700">Collected revenue (all time)</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-800">
              {formatMoney(data.collected.totalMinor, data.collected.currency)}
            </p>
            <p className="mt-1 text-xs text-emerald-700/80">Paid payments minus refunds — cash actually received.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-medium text-muted-foreground">Collected this month</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">{formatMoney(data.collected.thisMonthMinor, data.collected.currency)}</p>
            <p className="mt-1 text-xs text-muted-foreground/80">From {data.collected.paymentCounts.paid} paid payment(s).</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-medium text-muted-foreground">MRR (projected)</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-primary">{formatMoney(data.recurring.mrrMinor, data.collected.currency)}</p>
            <p className="mt-1 text-xs text-muted-foreground/80">ARR {formatMoney(data.recurring.arrMinor, data.collected.currency)} — projection, not collected.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-medium text-muted-foreground">Active paid / trialing institutions</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {data.subscriptions.activePaidInstitutions}
              <span className="text-base font-medium text-muted-foreground"> / {data.subscriptions.trialInstitutions}</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground/80">
              {data.subscriptions.pastDue} past due · {data.subscriptions.suspended} suspended · {data.subscriptions.expired} expired · {data.subscriptions.cancelled} cancelled
            </p>
          </CardContent>
        </Card>
      </div>

      <GatewayStatusBanner gatewayStatus={data.gatewayStatus} />

      {/* charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Collected revenue — last 12 months</CardTitle>
            <CardDescription>Monthly sums of paid payments (minor units converted to major).</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {monthly.every((m) => m.collected === 0) ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No collected payments yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => formatMoney(Math.round(v * 100), data.collected.currency)} />
                  <Bar dataKey="collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Plan distribution</CardTitle>
            <CardDescription>Current subscriptions per plan (all statuses).</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {pie.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No subscriptions yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pie} dataKey="subscriptionCount" nameKey="planCode" cx="50%" cy="50%" outerRadius={80} label={(e) => e.planCode}>
                    {pie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Subscription growth &amp; payment outcomes</CardTitle>
            <CardDescription>Active vs trialing counts, and payment success/failure.</CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            {paymentsData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No payment attempts recorded yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentsData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {paymentsData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Success rate: {data.paymentSuccessRate.rate === null ? "no attempts yet" : `${data.paymentSuccessRate.rate}%`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Revenue by billing period</CardTitle>
            <CardDescription>Projected monthly contribution per interval.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.revenueByBillingPeriod.map((r) => (
              <div key={r.billingInterval} className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm">
                <span className="font-medium">{r.billingInterval.toLowerCase()} ({r.count})</span>
                <span className="tabular-nums">{formatMoney(r.monthlyMinor, data.collected.currency)} / mo</span>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">{data.recurring.note}</p>
          </CardContent>
        </Card>
      </div>

      {/* renewal pipeline */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Renewal pipeline — next 60 days</CardTitle>
          <CardDescription>Renewals and trial expiries approaching, with auto-renew state.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {data.renewalPipeline.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">No renewals in the next 60 days.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Institution</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Period end</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-4">Auto-renew</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.renewalPipeline.map((r) => (
                    <TableRow key={r.subscriptionId}>
                      <TableCell className="pl-4 text-sm font-medium">{r.institutionName}</TableCell>
                      <TableCell className="text-sm">{r.planCode}</TableCell>
                      <TableCell className="text-sm">{formatDate(r.currentPeriodEnd)}</TableCell>
                      <TableCell className="text-sm tabular-nums">{formatMoney(r.amountMinor, r.currency)}</TableCell>
                      <TableCell><SubscriptionStatusBadge status={r.status} /></TableCell>
                      <TableCell className="pr-4 text-sm">{r.autoRenew ? "On" : "Off"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
