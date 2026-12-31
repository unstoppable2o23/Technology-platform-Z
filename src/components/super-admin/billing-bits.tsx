"use client"

import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/**
 * PHASE 5 — shared billing UI bits (client).
 * Colour language extends the platform StatusBadge conventions.
 */

const SUB_STYLES: Record<string, string> = {
  TRIALING: "bg-sky-100 text-sky-800 border-sky-200",
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PAST_DUE: "bg-amber-100 text-amber-800 border-amber-200",
  SUSPENDED: "bg-red-100 text-red-800 border-red-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
  EXPIRED: "bg-slate-100 text-slate-500 border-slate-200",
}
const SUB_DOTS: Record<string, string> = {
  TRIALING: "bg-sky-500",
  ACTIVE: "bg-emerald-500",
  PAST_DUE: "bg-amber-500",
  SUSPENDED: "bg-red-500",
  CANCELLED: "bg-slate-400",
  EXPIRED: "bg-slate-400",
}
const SUB_LABELS: Record<string, string> = {
  TRIALING: "Trialing",
  ACTIVE: "Active",
  PAST_DUE: "Past due",
  SUSPENDED: "Suspended",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
}

export function SubscriptionStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("inline-flex items-center gap-1.5 whitespace-nowrap font-medium", SUB_STYLES[status] ?? "bg-muted text-muted-foreground border-border")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", SUB_DOTS[status] ?? "bg-muted-foreground")} />
      {SUB_LABELS[status] ?? status}
    </Badge>
  )
}

const PAYMENT_STYLES: Record<string, string> = {
  CREATED: "bg-slate-100 text-slate-600 border-slate-200",
  PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
  FAILED: "bg-red-100 text-red-800 border-red-200",
  REFUNDED: "bg-violet-100 text-violet-800 border-violet-200",
  PARTIALLY_REFUNDED: "bg-violet-100 text-violet-800 border-violet-200",
}

export function PaymentStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap font-medium", PAYMENT_STYLES[status] ?? "bg-muted text-muted-foreground border-border")}>
      {status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
    </Badge>
  )
}

const INVOICE_STYLES: Record<string, string> = {
  UNPAID: "bg-amber-100 text-amber-800 border-amber-200",
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200",
  VOID: "bg-slate-100 text-slate-600 border-slate-200",
  REFUNDED: "bg-violet-100 text-violet-800 border-violet-200",
}

export function InvoiceStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap font-medium", INVOICE_STYLES[status] ?? "bg-muted text-muted-foreground border-border")}>
      {status[0] + status.slice(1).toLowerCase()}
    </Badge>
  )
}

const PLAN_STYLES: Record<string, string> = {
  DRAFT: "bg-amber-100 text-amber-800 border-amber-200",
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  INACTIVE: "bg-slate-100 text-slate-600 border-slate-200",
  ARCHIVED: "bg-slate-100 text-slate-500 border-slate-200",
}

export function PlanStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap font-medium", PLAN_STYLES[status] ?? "bg-muted text-muted-foreground border-border")}>
      {status[0] + status.slice(1).toLowerCase()}
    </Badge>
  )
}

/** ₹ formatting from integer minor units (matches src/lib/billing/money.ts). */
export function formatMoney(amountMinor: number, currency = "INR"): string {
  const symbols: Record<string, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" }
  const sym = symbols[currency.toUpperCase()] ?? currency.toUpperCase()
  const abs = Math.abs(Math.round(amountMinor))
  return `${amountMinor < 0 ? "-" : ""}${sym}${Math.floor(abs / 100).toLocaleString("en-IN")}.${String(abs % 100).padStart(2, "0")}`
}

export function formatLimit(v: number): string {
  return v === -1 ? "Unlimited" : v.toLocaleString()
}

/** Usage bar: current vs plan limit (-1 = unlimited). */
export function UsageBar({ current, limit, label }: { current: number; limit: number; label: string }) {
  const unlimited = limit === -1
  const pct = unlimited || limit === 0 ? 0 : Math.min(100, Math.round((current / limit) * 100))
  const danger = !unlimited && current >= limit
  const warn = !unlimited && !danger && pct >= 80
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className={cn("tabular-nums", danger ? "font-semibold text-red-600" : "text-muted-foreground")}>
          {current.toLocaleString()} / {unlimited ? "∞" : limit.toLocaleString()}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", danger ? "bg-red-500" : warn ? "bg-amber-500" : "bg-primary")}
          style={{ width: `${unlimited ? 6 : pct}%` }}
        />
      </div>
    </div>
  )
}

/** Honest gateway status banner (SANDBOX vs LIVE). */
export function GatewayStatusBanner({ gatewayStatus }: { gatewayStatus: Array<{ provider: string; configured: boolean; missingEnv: string[]; mode: string }> }) {
  const anyConfigured = gatewayStatus.some((g) => g.configured)
  return (
    <div className={cn("rounded-lg border p-4 text-sm", anyConfigured ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900")}>
      <div className="flex items-start gap-2">
        <span className="mt-0.5 font-semibold">{anyConfigured ? "Live gateway configuration present" : "Payment gateways: sandbox / test configuration"}</span>
      </div>
      <ul className="mt-2 space-y-1">
        {gatewayStatus.map((g) => (
          <li key={g.provider} className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className={cn("text-xs", g.configured ? "border-emerald-300 bg-emerald-100 text-emerald-800" : "border-amber-300 bg-amber-100 text-amber-800")}>
              {g.provider}
            </Badge>
            <span className="text-xs">
              {g.configured ? "configured (live keys present)" : `not configured — missing ${g.missingEnv.join(", ")}`}
            </span>
          </li>
        ))}
      </ul>
      {!anyConfigured ? (
        <p className="mt-2 text-xs leading-relaxed">
          No payment provider credentials exist in the environment, so online checkout is disabled (the API answers 503
          PROVIDER_NOT_CONFIGURED). Super Admins can record manual (offline) payments meanwhile — no payment or
          transaction is ever simulated. See docs/PHASE5_IMPLEMENTATION.md for the remaining Razorpay/Stripe steps.
        </p>
      ) : null}
    </div>
  )
}
