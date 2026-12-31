"use client"

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { CalendarClock, CreditCard, History, Percent, Plus, RefreshCcw, Repeat } from "lucide-react"

import { apiFetch, formatDate } from "@/components/super-admin/api"
import { EmptyState, TableSkeleton } from "@/components/super-admin/widgets"
import { formatMoney, SubscriptionStatusBadge } from "@/components/super-admin/billing-bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/ui/sheet"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"

type Subscription = {
  id: string
  institutionId: string
  institution: { id: string; name: string; code: string; type: string; status: string }
  plan: { id: string; code: string; name: string; currency: string }
  billingInterval: string; currency: string
  baseAmountMinor: number; discountPercent: number
  status: string
  startedAt: string; currentPeriodStart: string; currentPeriodEnd: string
  trialEndsAt: string | null; cancelledAt: string | null; expiredAt: string | null
  cancelReason: string | null; autoRenew: boolean; notes: string | null
  _count?: { payments: number; invoices: number }
}
type Plan = { id: string; code: string; name: string; status: string; monthlyPriceMinor: number; annualPriceMinor: number; currency: string }
type InstitutionRow = { id: string; name: string; code: string; status: string }

// PHASE 9 (WP-5): pendingPlanChange envelope stored in the subscription notes JSON
// (see parseSubscriptionNotes in src/lib/billing/subscriptions.ts).
type PendingPlanChange = {
  planId: string; planCode: string; planName: string
  billingInterval: string; baseAmountMinor: number; currency: string
  scheduledAt: string; scheduledBy: string | null; reason: string | null
}

function readPendingPlanChange(notes: string | null): PendingPlanChange | null {
  if (!notes) return null
  try {
    const parsed = JSON.parse(notes) as { pendingPlanChange?: PendingPlanChange; text?: string }
    if (parsed && typeof parsed === "object" && parsed.pendingPlanChange?.planCode) {
      return parsed.pendingPlanChange
    }
  } catch {
    // plain free text — no envelope
  }
  return null
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  return Math.ceil(ms / (24 * 60 * 60 * 1000))
}

function TrialBadge({ sub }: { sub: Subscription }) {
  const daysLeft = daysUntil(sub.trialEndsAt ?? sub.currentPeriodEnd)
  const urgent = daysLeft !== null && daysLeft <= 3
  return (
    <Badge
      variant="outline"
      className={
        urgent
          ? "ml-1.5 border-amber-200 bg-amber-50 text-xs text-amber-700"
          : "ml-1.5 border-sky-200 bg-sky-50 text-xs text-sky-700"
      }
    >
      trial · {daysLeft !== null && daysLeft >= 0 ? `${daysLeft}d left` : "ending"}
    </Badge>
  )
}

function PendingDowngradeChip({ sub }: { sub: Subscription }) {
  const pending = readPendingPlanChange(sub.notes)
  if (!pending) return null
  return (
    <Badge variant="outline" className="ml-1.5 border-violet-200 bg-violet-50 text-xs text-violet-700">
      ↓ {pending.planCode} at period end
    </Badge>
  )
}

export function SubscriptionsView() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const { data, isLoading, isError } = useQuery({
    queryKey: ["super-admin", "subscriptions", statusFilter],
    queryFn: () =>
      apiFetch<{ subscriptions: Subscription[] }>(
        `/api/super-admin/subscriptions${statusFilter !== "ALL" ? `?status=${statusFilter}` : ""}`,
      ),
  })
  const { data: plansData } = useQuery({
    queryKey: ["super-admin", "plans"],
    queryFn: () => apiFetch<{ plans: Plan[] }>("/api/super-admin/plans"),
  })
  const { data: institutionsData } = useQuery({
    queryKey: ["super-admin", "institutions", "all"],
    queryFn: () => apiFetch<{ institutions: InstitutionRow[] }>("/api/super-admin/institutions?pageSize=500"),
  })

  const subs = data?.subscriptions ?? []
  const plans = plansData?.plans ?? []
  const institutions = institutionsData?.institutions ?? []

  // ---- assign dialog ----
  const [assignOpen, setAssignOpen] = React.useState(false)
  const [assignForm, setAssignForm] = React.useState({
    institutionId: "", planId: "", billingInterval: "MONTHLY", startWithTrial: false,
    useOverride: false, priceOverrideMinor: "", priceOverrideReason: "",
  })
  const [assigning, setAssigning] = React.useState(false)

  // ---- action dialog ----
  const [actionOpen, setActionOpen] = React.useState(false)
  const [actionSub, setActionSub] = React.useState<Subscription | null>(null)
  const [actionKind, setActionKind] = React.useState("change_plan")
  const [actionForm, setActionForm] = React.useState({ planId: "", billingInterval: "MONTHLY", days: "30", renewalDate: "", discountPercent: "0", reason: "" })
  const [acting, setActing] = React.useState(false)

  // ---- history sheet ----
  const [historySub, setHistorySub] = React.useState<Subscription | null>(null)
  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ["super-admin", "subscription-detail", historySub?.id],
    queryFn: () => apiFetch<{ subscription: Subscription & { history: HistoryEntry[] } }>(`/api/super-admin/subscriptions/${historySub!.id}`),
    enabled: !!historySub,
  })

  type HistoryEntry = {
    id: string; changeType: string; previousStatus: string | null; newStatus: string | null
    previousPlanCode: string | null; newPlanCode: string | null
    details: string | null; createdAt: string; actorUserId: string | null
  }

  const openAction = (sub: Subscription, kind: string) => {
    setActionSub(sub)
    setActionKind(kind)
    setActionForm({ planId: "", billingInterval: sub.billingInterval, days: "30", renewalDate: "", discountPercent: String(sub.discountPercent), reason: "" })
    setActionOpen(true)
  }

  async function assign() {
    setAssigning(true)
    try {
      const overrideMinor = Number(assignForm.priceOverrideMinor)
      const override =
        assignForm.useOverride && Number.isFinite(overrideMinor) && overrideMinor >= 0
          ? { priceOverrideMinor: Math.round(overrideMinor * 100), priceOverrideReason: assignForm.priceOverrideReason.trim() }
          : {}
      await apiFetch("/api/super-admin/subscriptions", {
        method: "POST",
        body: JSON.stringify({
          institutionId: assignForm.institutionId,
          planId: assignForm.planId,
          billingInterval: assignForm.billingInterval,
          startWithTrial: assignForm.startWithTrial,
          ...override,
        }),
      })
      toast.success("Subscription assigned.")
      setAssignOpen(false)
      setAssignForm({ institutionId: "", planId: "", billingInterval: "MONTHLY", startWithTrial: false, useOverride: false, priceOverrideMinor: "", priceOverrideReason: "" })
      qc.invalidateQueries({ queryKey: ["super-admin", "subscriptions"] })
      qc.invalidateQueries({ queryKey: ["super-admin", "stats"] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Assignment failed")
    } finally {
      setAssigning(false)
    }
  }

  async function runAction() {
    if (!actionSub) return
    setActing(true)
    try {
      let body: Record<string, unknown>
      switch (actionKind) {
        case "change_plan":
          body = { action: "change_plan", planId: actionForm.planId, billingInterval: actionForm.billingInterval, reason: actionForm.reason || null }
          break
        case "extend":
          body = { action: "extend", days: Number(actionForm.days) || undefined, newPeriodEnd: actionForm.renewalDate || undefined, reason: actionForm.reason || null }
          break
        case "set_renewal":
          body = { action: "set_renewal", renewalDate: actionForm.renewalDate, reason: actionForm.reason || null }
          break
        case "discount":
          body = { action: "discount", discountPercent: Number(actionForm.discountPercent) || 0, reason: actionForm.reason || null }
          break
        default:
          body = { action: actionKind, reason: actionForm.reason || null }
      }
      await apiFetch(`/api/super-admin/subscriptions/${actionSub.id}`, { method: "PATCH", body: JSON.stringify(body) })
      toast.success("Subscription updated (history + audit written).")
      setActionOpen(false)
      qc.invalidateQueries({ queryKey: ["super-admin", "subscriptions"] })
      qc.invalidateQueries({ queryKey: ["super-admin", "subscription-detail", actionSub.id] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed")
    } finally {
      setActing(false)
    }
  }

  const activePlans = plans.filter((p) => p.status === "ACTIVE")

  // PHASE 9: catalogue price of the plan for the subscription's interval —
  // used to render the "override" chip when the subscription's amount differs.
  const cataloguePriceFor = (sub: Subscription): number | null => {
    const plan = plans.find((p) => p.id === sub.plan?.id)
    if (!plan) return null
    return sub.billingInterval === "ANNUAL" ? plan.annualPriceMinor : plan.monthlyPriceMinor
  }
  const hasOverride = (sub: Subscription): boolean => {
    const catalogue = cataloguePriceFor(sub)
    return catalogue !== null && catalogue !== sub.baseAmountMinor
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Institution Subscriptions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Assign plans, run upgrades/downgrades, extend, discount, suspend or cancel — every change is preserved in
            subscription history and the tenant audit log.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              {["ALL", "TRIALING", "ACTIVE", "PAST_DUE", "SUSPENDED", "CANCELLED", "EXPIRED"].map((s) => (
                <SelectItem key={s} value={s}>{s === "ALL" ? "All statuses" : s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setAssignOpen(true)}>
            <Plus className="size-4" /> Assign plan
          </Button>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : isError || !data ? (
        <EmptyState icon={CreditCard} title="Could not load subscriptions" description="Check your connection and try again." />
      ) : subs.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No subscriptions yet"
          description="Assign the first plan to an institution — or start a free trial."
          action={<Button onClick={() => setAssignOpen(true)}><Plus className="size-4" /> Assign plan</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Institution</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Interval</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Renewal / period end</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Dunning</TableHead>
                    <TableHead className="pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subs.map((s) => {
                    const dunningDaysLeft =
                      s.status === "PAST_DUE"
                        ? Math.max(0, 7 - Math.floor((Date.now() - new Date(s.currentPeriodEnd).getTime()) / (24 * 60 * 60 * 1000)))
                        : null
                    return (
                    <TableRow key={s.id}>
                      <TableCell className="pl-4">
                        <div className="font-medium">{s.institution.name}</div>
                        <div className="text-xs text-muted-foreground">{s.institution.code}</div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {s.plan.name}
                        {s.discountPercent > 0 ? (
                          <Badge variant="outline" className="ml-1.5 border-violet-200 bg-violet-50 text-xs text-violet-700">-{s.discountPercent}%</Badge>
                        ) : null}
                        <PendingDowngradeChip sub={s} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.billingInterval.toLowerCase()}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">
                        {formatMoney(s.baseAmountMinor, s.currency)}
                        {hasOverride(s) ? (
                          <Badge variant="outline" className="ml-1.5 border-amber-200 bg-amber-50 text-xs text-amber-700" title="Price overridden from the plan catalogue (reason in subscription history)">
                            override
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {formatDate(s.currentPeriodEnd)}
                        {s.autoRenew ? <Badge variant="outline" className="ml-1.5 text-xs">auto</Badge> : null}
                      </TableCell>
                      <TableCell>
                        <SubscriptionStatusBadge status={s.status} />
                        {s.status === "TRIALING" ? <TrialBadge sub={s} /> : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {s.status === "PAST_DUE" && dunningDaysLeft !== null ? (
                          <span className="text-amber-700">grace · {dunningDaysLeft}d left</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" title="Change plan" onClick={() => openAction(s, "change_plan")}><Repeat className="size-4" /></Button>
                          <Button variant="ghost" size="sm" title="Extend period" onClick={() => openAction(s, "extend")}><CalendarClock className="size-4" /></Button>
                          <Button variant="ghost" size="sm" title="Manual discount" onClick={() => openAction(s, "discount")}><Percent className="size-4" /></Button>
                          {s.status === "ACTIVE" || s.status === "TRIALING" ? (
                            <Button variant="outline" size="sm" onClick={() => openAction(s, "suspend")}>Suspend</Button>
                          ) : null}
                          {(s.status === "SUSPENDED" || s.status === "CANCELLED" || s.status === "EXPIRED" || s.status === "PAST_DUE") ? (
                            <Button variant="outline" size="sm" onClick={() => openAction(s, "reactivate")}>Reactivate</Button>
                          ) : null}
                          {s.status === "ACTIVE" || s.status === "TRIALING" || s.status === "PAST_DUE" ? (
                            <Button variant="outline" size="sm" onClick={() => openAction(s, "cancel")}>Cancel</Button>
                          ) : null}
                          <Button variant="ghost" size="sm" title="History" onClick={() => setHistorySub(s)}><History className="size-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---- assign dialog ---- */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Assign a subscription</DialogTitle>
            <DialogDescription>Only ACTIVE plans are assignable. Start with a free trial to let the institution evaluate the plan first.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-1">
            <div className="space-y-1.5">
              <Label>Institution</Label>
              <Select value={assignForm.institutionId} onValueChange={(v) => setAssignForm((f) => ({ ...f, institutionId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select an institution" /></SelectTrigger>
                <SelectContent>
                  {institutions.map((i) => (
                    <SelectItem key={i.id} value={i.id}>{i.name} ({i.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Plan</Label>
              <Select value={assignForm.planId} onValueChange={(v) => setAssignForm((f) => ({ ...f, planId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select an ACTIVE plan" /></SelectTrigger>
                <SelectContent>
                  {activePlans.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.code}){p.monthlyPriceMinor === 0 ? " — pricing not set" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 items-end gap-3">
              <div className="space-y-1.5">
                <Label>Billing interval</Label>
                <Select value={assignForm.billingInterval} onValueChange={(v) => setAssignForm((f) => ({ ...f, billingInterval: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MONTHLY">Monthly</SelectItem>
                    <SelectItem value="ANNUAL">Annual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2 pb-2">
                <Switch id="trial" checked={assignForm.startWithTrial} onCheckedChange={(v) => setAssignForm((f) => ({ ...f, startWithTrial: v }))} />
                <Label htmlFor="trial">Start with free trial</Label>
              </div>
            </div>
            {/* PHASE 9 (WP-5): audited price override */}
            <div className="rounded-lg border border-dashed border-border p-3">
              <div className="flex items-center gap-2">
                <Switch id="override" checked={assignForm.useOverride} onCheckedChange={(v) => setAssignForm((f) => ({ ...f, useOverride: v }))} />
                <Label htmlFor="override">Override the catalogue price for this subscription</Label>
              </div>
              {assignForm.useOverride ? (
                <div className="mt-3 grid gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="override-amt">Override price (major units)</Label>
                      <Input id="override-amt" inputMode="decimal" placeholder="e.g. 999" value={assignForm.priceOverrideMinor} onChange={(e) => setAssignForm((f) => ({ ...f, priceOverrideMinor: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="override-reason">Reason (required, 10–500 chars)</Label>
                      <Input id="override-reason" placeholder="e.g. founding-partner discount for the 2026 cohort" value={assignForm.priceOverrideReason} onChange={(e) => setAssignForm((f) => ({ ...f, priceOverrideReason: e.target.value }))} />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    An override that differs from the plan price is rejected without a documented reason — it is
                    recorded as a PRICE_OVERRIDE entry in the subscription history and the audit log.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={assign} disabled={assigning || !assignForm.institutionId || !assignForm.planId}>
              {assigning ? "Assigning…" : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---- action dialog ---- */}
      <Dialog open={actionOpen} onOpenChange={setActionOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {actionKind === "change_plan" ? "Change plan" : actionKind === "extend" ? "Extend subscription" : actionKind === "set_renewal" ? "Set renewal date" : actionKind === "discount" ? "Manual discount" : actionKind === "cancel" ? "Cancel subscription" : actionKind === "suspend" ? "Suspend subscription" : "Reactivate subscription"} — {actionSub?.institution.name}
            </DialogTitle>
            <DialogDescription>
              The change is applied immediately and preserved in subscription history + the audit log.
              {actionKind === "change_plan" ? " Upgrades apply now with a proration invoice for the remaining days; downgrades are scheduled at the end of the current paid period." : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-1">
            {actionKind === "change_plan" ? (
              <>
                <div className="space-y-1.5">
                  <Label>New plan</Label>
                  <Select value={actionForm.planId} onValueChange={(v) => setActionForm((f) => ({ ...f, planId: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select an ACTIVE plan" /></SelectTrigger>
                    <SelectContent>
                      {activePlans.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.code})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Billing interval</Label>
                  <Select value={actionForm.billingInterval} onValueChange={(v) => setActionForm((f) => ({ ...f, billingInterval: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                      <SelectItem value="ANNUAL">Annual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : null}
            {actionKind === "extend" ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Extend by (days)</Label>
                  <Input inputMode="numeric" value={actionForm.days} onChange={(e) => setActionForm((f) => ({ ...f, days: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>…or new period end (ISO)</Label>
                  <Input placeholder="2027-03-31T00:00:00.000Z" value={actionForm.renewalDate} onChange={(e) => setActionForm((f) => ({ ...f, renewalDate: e.target.value }))} />
                </div>
              </div>
            ) : null}
            {actionKind === "discount" ? (
              <div className="space-y-1.5">
                <Label>Discount percent (0–100)</Label>
                <Input inputMode="numeric" value={actionForm.discountPercent} onChange={(e) => setActionForm((f) => ({ ...f, discountPercent: e.target.value }))} />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label>Reason / note (audited)</Label>
              <Input placeholder="e.g. renewal negotiated for the new academic year" value={actionForm.reason} onChange={(e) => setActionForm((f) => ({ ...f, reason: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionOpen(false)}>Cancel</Button>
            <Button
              onClick={runAction}
              disabled={acting || (actionKind === "change_plan" && !actionForm.planId)}
              variant={actionKind === "cancel" || actionKind === "suspend" ? "destructive" : "default"}
            >
              {acting ? "Applying…" : "Apply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---- history sheet ---- */}
      <Sheet open={!!historySub} onOpenChange={(o) => !o && setHistorySub(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Subscription history</SheetTitle>
            <SheetDescription>
              {historySub?.institution.name} — {historySub?.plan.name} · immutable commercial record
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4 pb-8">
            {historyLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : (historyData?.subscription.history ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No history entries.</p>
            ) : (
              (historyData?.subscription.history ?? []).map((h) => (
                <div key={h.id} className="rounded-lg border border-border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{h.changeType.replaceAll("_", " ").toLowerCase()}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(h.createdAt)}</span>
                  </div>
                  {(h.previousStatus || h.newStatus) && h.previousStatus !== h.newStatus ? (
                    <p className="mt-1 text-xs text-muted-foreground">{h.previousStatus ?? "—"} → {h.newStatus ?? "—"}</p>
                  ) : null}
                  {h.previousPlanCode && h.newPlanCode && h.previousPlanCode !== h.newPlanCode ? (
                    <p className="mt-1 text-xs text-muted-foreground">Plan {h.previousPlanCode} → {h.newPlanCode}</p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
