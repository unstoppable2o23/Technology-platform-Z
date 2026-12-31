"use client"

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  AlertTriangle, ArrowDownUp, ArrowUpCircle, CalendarClock, CreditCard, Download, FileText, Loader2,
  Mail, PiggyBank, Save, Settings2, Timer,
} from "lucide-react"

import {
  formatDate, formatDateTime,
} from "@/components/super-admin/api"
import {
  formatLimit, formatMoney, GatewayStatusBanner, InvoiceStatusBadge,
  PaymentStatusBadge, SubscriptionStatusBadge, UsageBar,
} from "@/components/super-admin/billing-bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"

type BillingResponse = {
  subscription: {
    id: string; planCode: string; planName: string; billingInterval: string
    currency: string; baseAmountMinor: number; discountPercent: number
    status: string; startedAt: string; currentPeriodStart: string; currentPeriodEnd: string
    trialEndsAt: string | null; autoRenew: boolean; notes: string | null
    plan: { code: string; name: string; supportLevel: string; customDomainAllowed: boolean; whiteLabelAllowed: boolean }
    history: Array<{ id: string; changeType: string; createdAt: string }>
  } | null
  usage: {
    students: number; counsellors: number; admins: number; storageKb: number; monthlyAssessments: number
    limits: { students: number; counsellors: number; admins: number; storageMb: number; monthlyAssessments: number }
  }
  payments: Array<{
    id: string; provider: string; amountMinor: number; currency: string; status: string
    providerPaymentId: string | null; createdAt: string
  }>
  invoices: Array<{
    id: string; number: string; planCode: string; planName: string; billingInterval: string
    totalMinor: number; currency: string; status: string; issuedAt: string; dueAt: string | null
  }>
  notifications: Array<{ id: string; type: string; subject: string; status: string; createdAt: string }>
  gatewayStatus: Array<{ provider: string; configured: boolean; missingEnv: string[]; mode: string }>
  institution: { id: string; name: string; code: string }
}

type PlanRow = {
  id: string; code: string; name: string; description: string | null
  monthlyPriceMinor: number; annualPriceMinor: number; currency: string
  maxStudents: number; maxCounsellors: number; maxAdmins: number
  supportLevel: string; customDomainAllowed: boolean; whiteLabelAllowed: boolean
}

type ProfileForm = {
  billingName: string; billingEmail: string; phone: string
  addressLine1: string; addressLine2: string; city: string; state: string
  postalCode: string; gstin: string; pan: string; taxExempt: boolean
}

export function BillingView() {
  const qc = useQueryClient()
  const { data, isLoading, isError } = useQuery({
    queryKey: ["institution", "billing"],
    queryFn: async () => {
      const res = await fetch("/api/institution/billing")
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message ?? `Request failed (${res.status})`)
      return (await res.json()) as BillingResponse
    },
  })
  const { data: profileData } = useQuery({
    queryKey: ["institution", "billing-profile"],
    queryFn: async () => {
      const res = await fetch("/api/institution/billing/profile")
      if (!res.ok) throw new Error("Failed to load billing profile")
      return (await res.json()) as { profile: Record<string, string | boolean | null> | null }
    },
  })

  const [upgradeOpen, setUpgradeOpen] = React.useState(false)
  const [profileOpen, setProfileOpen] = React.useState(false)
  const [checkoutBusy, setCheckoutBusy] = React.useState(false)
  const [savingProfile, setSavingProfile] = React.useState(false)
  const [profile, setProfile] = React.useState<ProfileForm>({
    billingName: "", billingEmail: "", phone: "", addressLine1: "", addressLine2: "",
    city: "", state: "", postalCode: "", gstin: "", pan: "", taxExempt: false,
  })

  const { data: plansData } = useQuery({
    queryKey: ["institution", "billing-plans"],
    queryFn: async () => {
      const res = await fetch("/api/institution/billing/plans")
      if (!res.ok) throw new Error("Failed to load plans")
      return (await res.json()) as { plans: PlanRow[] }
    },
    enabled: upgradeOpen,
  })

  React.useEffect(() => {
    const p = profileData?.profile
    if (p) {
      setProfile({
        billingName: (p.billingName as string) ?? "",
        billingEmail: (p.billingEmail as string) ?? "",
        phone: (p.phone as string) ?? "",
        addressLine1: (p.addressLine1 as string) ?? "",
        addressLine2: (p.addressLine2 as string) ?? "",
        city: (p.city as string) ?? "",
        state: (p.state as string) ?? "",
        postalCode: (p.postalCode as string) ?? "",
        gstin: (p.gstin as string) ?? "",
        pan: (p.pan as string) ?? "",
        taxExempt: !!p.taxExempt,
      })
    }
  }, [profileData])

  async function startCheckout(planId: string, provider: "RAZORPAY" | "STRIPE") {
    setCheckoutBusy(true)
    try {
      const res = await fetch("/api/institution/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, planId, billingInterval: "MONTHLY" }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (body.error === "PROVIDER_NOT_CONFIGURED") {
          toast.info(
            "Online checkout is not configured on this platform yet",
            { description: "Contact the platform operator to arrange payment — they can issue your subscription and invoice manually." },
          )
        } else {
          toast.error(body.message || body.error || "Checkout failed")
        }
        return
      }
      toast.info("Payment order created", {
        description: "Complete the checkout in the payment window. The subscription activates only after server-side verification.",
      })
      // Razorpay Checkout.js would open here when the gateway is configured.
    } catch {
      toast.error("Checkout request failed")
    } finally {
      setCheckoutBusy(false)
    }
  }

  async function saveProfile() {
    setSavingProfile(true)
    try {
      const res = await fetch("/api/institution/billing/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(body.message || "Save failed")
        return
      }
      toast.success("Billing details saved — they will appear on future invoices.")
      setProfileOpen(false)
      qc.invalidateQueries({ queryKey: ["institution", "billing-profile"] })
    } finally {
      setSavingProfile(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    )
  }
  if (isError || !data) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-10 text-center">
        <p className="font-semibold">Could not load billing information</p>
        <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
      </div>
    )
  }

  const sub = data.subscription
  const usage = data.usage
  const storageUsedMb = Math.round((usage.storageKb / 1024) * 10) / 10

  // PHASE 9 (WP-5): trial countdown / dunning grace banner / pending downgrade.
  const trialDaysLeft = sub?.trialEndsAt
    ? Math.ceil((new Date(sub.trialEndsAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : null
  const graceDaysLeft =
    sub?.status === "PAST_DUE"
      ? Math.max(0, 7 - Math.floor((Date.now() - new Date(sub.currentPeriodEnd).getTime()) / (24 * 60 * 60 * 1000)))
      : null
  const pendingChange = ((): { planName: string; planCode: string; effectiveAt: string } | null => {
    if (!sub?.notes) return null
    try {
      const parsed = JSON.parse(sub.notes) as { pendingPlanChange?: { planName: string; planCode: string; scheduledAt: string } }
      if (parsed?.pendingPlanChange?.planCode) {
        return {
          planName: parsed.pendingPlanChange.planName,
          planCode: parsed.pendingPlanChange.planCode,
          effectiveAt: parsed.pendingPlanChange.scheduledAt,
        }
      }
    } catch {
      // free-text notes
    }
    return null
  })()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Billing &amp; Plan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your institution's subscription, usage against plan limits, invoices and payments.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setProfileOpen(true)}>
            <Settings2 className="mr-2 size-4" /> Billing details
          </Button>
          <Button onClick={() => setUpgradeOpen(true)}>
            <ArrowUpCircle className="mr-2 size-4" /> {sub ? "Upgrade / renew" : "Choose a plan"}
          </Button>
        </div>
      </div>

      {/* PHASE 9: dunning grace banner (payment failed) */}
      {sub?.status === "PAST_DUE" && graceDaysLeft !== null ? (
        <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold text-amber-800">Payment failed — action needed</p>
            <p className="mt-1 text-sm text-amber-700">
              Your renewal payment could not be processed. Your subscription stays active for {graceDaysLeft} more {graceDaysLeft === 1 ? "day" : "days"}
              (grace period ends {formatDate(sub.currentPeriodEnd)}); after that subscription-gated modules are restricted.
              Complete the payment from this page or contact the platform operator to restore uninterrupted access.
            </p>
          </div>
        </div>
      ) : null}

      {/* PHASE 9: trial countdown banner (final 7 days) */}
      {sub?.status === "TRIALING" && trialDaysLeft !== null && trialDaysLeft <= 7 ? (
        <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 p-4">
          <Timer className="mt-0.5 size-5 shrink-0 text-sky-600" />
          <div>
            <p className="font-semibold text-sky-800">
              Trial {trialDaysLeft > 0 ? `ends in ${trialDaysLeft} ${trialDaysLeft === 1 ? "day" : "days"}` : "ends today"}
            </p>
            <p className="mt-1 text-sm text-sky-700">
              Your {sub.planName} trial ends on {formatDate(sub.trialEndsAt)}. To keep every module after the trial,
              arrange the subscription with the platform operator before the end date — a verified payment converts
              the trial automatically; without one the subscription expires.
            </p>
          </div>
        </div>
      ) : null}

      {/* PHASE 9: scheduled plan change notice */}
      {pendingChange ? (
        <div className="flex items-start gap-3 rounded-lg border border-violet-200 bg-violet-50 p-4">
          <ArrowDownUp className="mt-0.5 size-5 shrink-0 text-violet-600" />
          <div>
            <p className="font-semibold text-violet-800">Plan change scheduled</p>
            <p className="mt-1 text-sm text-violet-700">
              Your subscription moves to the <strong>{pendingChange.planName} ({pendingChange.planCode})</strong> plan on{" "}
              {formatDate(pendingChange.effectiveAt)} (the end of the current paid period). The {sub?.planName} terms stay
              in effect until then.
            </p>
          </div>
        </div>
      ) : null}

      {/* current subscription */}
      {!sub ? (
        <Card className="border-dashed">
          <CardContent className="p-8 text-center">
            <CreditCard className="mx-auto size-10 text-muted-foreground/50" />
            <p className="mt-3 font-semibold">No subscription assigned</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Your institution currently runs on the platform's default configuration with all modules available.
              Choose a subscription plan to formalise limits and entitlements — contact your platform operator.
            </p>
            <Button className="mt-4" onClick={() => setUpgradeOpen(true)}>View available plans</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{sub.planName} <span className="text-sm font-normal text-muted-foreground">({sub.planCode})</span></CardTitle>
                <SubscriptionStatusBadge status={sub.status} />
              </div>
              <CardDescription>
                {sub.billingInterval.toLowerCase()} billing · {formatMoney(sub.baseAmountMinor, sub.currency)}
                {sub.discountPercent > 0 ? ` · ${sub.discountPercent}% negotiated discount` : ""} · {sub.plan.supportLevel.toLowerCase()} support
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex justify-between rounded-lg border px-3 py-2">
                <span className="text-muted-foreground">Started</span><span>{formatDate(sub.startedAt)}</span>
              </div>
              <div className="flex justify-between rounded-lg border px-3 py-2">
                <span className="text-muted-foreground">Current period</span>
                <span>{formatDate(sub.currentPeriodStart)} → {formatDate(sub.currentPeriodEnd)}</span>
              </div>
              <div className="flex justify-between rounded-lg border px-3 py-2">
                <span className="text-muted-foreground">Renewal date</span>
                <span className="font-medium">{formatDate(sub.currentPeriodEnd)}</span>
              </div>
              <div className="flex justify-between rounded-lg border px-3 py-2">
                <span className="text-muted-foreground">Auto-renew</span>
                <span>{sub.autoRenew ? "On" : "Off"}</span>
              </div>
              {sub.trialEndsAt ? (
                <div className="flex justify-between rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 sm:col-span-2">
                  <span className="text-sky-700">Trial ends{trialDaysLeft !== null && trialDaysLeft >= 0 ? ` · ${trialDaysLeft} ${trialDaysLeft === 1 ? "day" : "days"} left` : ""}</span>
                  <span className="font-medium text-sky-800">{formatDate(sub.trialEndsAt)}</span>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base"><PiggyBank className="size-4" /> Usage vs plan limits</CardTitle>
              <CardDescription>Computed live from your institution's records.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <UsageBar label="Students" current={usage.students} limit={usage.limits.students} />
              <UsageBar label="Counsellors" current={usage.counsellors} limit={usage.limits.counsellors} />
              <UsageBar label="Administrators" current={usage.admins} limit={usage.limits.admins} />
              <UsageBar label="Storage (MB)" current={Math.ceil(storageUsedMb)} limit={usage.limits.storageMb} />
              <UsageBar label="Assessments this month" current={usage.monthlyAssessments} limit={usage.limits.monthlyAssessments} />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Reaching a limit blocks only NEW accounts/resources — your existing users and data always stay
                accessible. Contact the platform operator to raise limits.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <GatewayStatusBanner gatewayStatus={data.gatewayStatus} />

      {/* invoices */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Invoices</CardTitle>
          <CardDescription>Download or print any of your invoices (PDF).</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {data.invoices.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">No invoices yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Invoice</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Issued</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-4 text-right">Download</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="pl-4 font-medium">{inv.number}</TableCell>
                      <TableCell className="text-sm">{inv.planName}</TableCell>
                      <TableCell className="text-sm">{formatDate(inv.issuedAt)}</TableCell>
                      <TableCell className="text-sm tabular-nums">{formatMoney(inv.totalMinor, inv.currency)}</TableCell>
                      <TableCell><InvoiceStatusBadge status={inv.status} /></TableCell>
                      <TableCell className="pr-4 text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="outline" size="sm" asChild>
                            <a href={`/api/institution/billing/invoices/${inv.id}?format=pdf&download=1`} target="_blank" rel="noreferrer">
                              <Download className="mr-1 size-3.5" /> PDF
                            </a>
                          </Button>
                          <Button variant="ghost" size="sm" asChild>
                            <a href={`/api/institution/billing/invoices/${inv.id}?format=pdf`} target="_blank" rel="noreferrer">
                              <FileText className="size-3.5" />
                            </a>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* payments + notifications */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Payment history</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {data.payments.length === 0 ? (
              <p className="px-4 pb-4 text-sm text-muted-foreground">No payments recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Date</TableHead>
                      <TableHead>Provider</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead className="pr-4">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="pl-4 text-sm">{formatDate(p.createdAt)}</TableCell>
                        <TableCell className="text-xs">{p.provider.toLowerCase()}</TableCell>
                        <TableCell className="text-sm tabular-nums">{formatMoney(p.amountMinor, p.currency)}</TableCell>
                        <TableCell className="pr-4"><PaymentStatusBadge status={p.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base"><Mail className="size-4" /> Subscription notifications</CardTitle>
            <CardDescription>
              Event records with previews — nothing is emailed yet (no delivery provider is configured on this platform).
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {data.notifications.length === 0 ? (
              <p className="px-4 pb-4 text-sm text-muted-foreground">No notifications yet.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto">
                {data.notifications.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-2 border-b border-border px-4 py-3 last:border-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{n.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        {n.type.replaceAll("_", " ").toLowerCase()} · {formatDateTime(n.createdAt)}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-[10px] text-muted-foreground">
                      {n.status === "NO_PROVIDER_CONFIGURED" ? "recorded" : n.status.toLowerCase()}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* upgrade / renew dialog */}
      <Dialog open={upgradeOpen} onOpenChange={setUpgradeOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Available plans</DialogTitle>
            <DialogDescription>
              Online checkout requires a configured payment gateway (currently sandbox — the platform operator
              can arrange your subscription and invoice manually). Plan change requests are applied by the
              platform operator and fully audited.
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[50vh] gap-3 overflow-y-auto py-1">
            {(plansData?.plans ?? []).map((p) => (
              <div key={p.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold">{p.name} <span className="text-xs font-normal text-muted-foreground">({p.code})</span></div>
                  <div className="text-sm tabular-nums">
                    {p.monthlyPriceMinor === 0 ? (
                      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Pricing on request</Badge>
                    ) : (
                      `${formatMoney(p.monthlyPriceMinor, p.currency)} / mo · ${formatMoney(p.annualPriceMinor, p.currency)} / yr`
                    )}
                  </div>
                </div>
                {p.description ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.description}</p> : null}
                <p className="mt-2 text-xs text-muted-foreground">
                  Up to {formatLimit(p.maxStudents)} students · {formatLimit(p.maxCounsellors)} counsellors ·{" "}
                  {p.supportLevel.toLowerCase()} support{p.customDomainAllowed ? " · custom domain" : ""}{p.whiteLabelAllowed ? " · white-label" : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={checkoutBusy} onClick={() => startCheckout(p.id, "RAZORPAY")}>
                    {checkoutBusy ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : null} Pay with Razorpay
                  </Button>
                  <Button size="sm" variant="outline" disabled={checkoutBusy} onClick={() => startCheckout(p.id, "STRIPE")}>
                    Pay with Stripe
                  </Button>
                </div>
              </div>
            ))}
            {plansData && plansData.plans.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active plans published by the platform yet.</p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      {/* billing profile dialog */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Billing details</DialogTitle>
            <DialogDescription>
              Used on future invoices (name, address and GSTIN). GST application is configured by the platform
              operator — enter your GSTIN so invoices can carry it.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Billing name</Label>
                <Input value={profile.billingName} onChange={(e) => setProfile((f) => ({ ...f, billingName: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Billing email</Label>
                <Input type="email" value={profile.billingEmail} onChange={(e) => setProfile((f) => ({ ...f, billingEmail: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={profile.phone} onChange={(e) => setProfile((f) => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>GSTIN</Label>
                <Input placeholder="22AAAAA0000A1Z5" value={profile.gstin} onChange={(e) => setProfile((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Address line 1</Label>
              <Input value={profile.addressLine1} onChange={(e) => setProfile((f) => ({ ...f, addressLine1: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Address line 2</Label>
              <Input value={profile.addressLine2} onChange={(e) => setProfile((f) => ({ ...f, addressLine2: e.target.value }))} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label>City</Label><Input value={profile.city} onChange={(e) => setProfile((f) => ({ ...f, city: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>State</Label><Input value={profile.state} onChange={(e) => setProfile((f) => ({ ...f, state: e.target.value }))} /></div>
              <div className="space-y-1.5"><Label>Postal code</Label><Input value={profile.postalCode} onChange={(e) => setProfile((f) => ({ ...f, postalCode: e.target.value }))} /></div>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="taxexempt" checked={profile.taxExempt} onCheckedChange={(v) => setProfile((f) => ({ ...f, taxExempt: v }))} />
              <Label htmlFor="taxexempt">Tax exempt (no GST on invoices)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProfileOpen(false)}>Cancel</Button>
            <Button onClick={saveProfile} disabled={savingProfile}>
              {savingProfile ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}
              Save details
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
