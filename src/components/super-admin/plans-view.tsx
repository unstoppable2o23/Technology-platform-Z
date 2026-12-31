"use client"

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { BadgeIndianRupee, Landmark, Pencil, Plus, Puzzle, Save, Trash2 } from "lucide-react"

import { apiFetch } from "@/components/super-admin/api"
import { EmptyState, TableSkeleton } from "@/components/super-admin/widgets"
import { formatLimit, formatMoney, PlanStatusBadge } from "@/components/super-admin/billing-bits"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"

type Plan = {
  id: string; code: string; name: string; description: string | null
  monthlyPriceMinor: number; annualPriceMinor: number; currency: string
  trialDays: number
  maxStudents: number; maxCounsellors: number; maxAdmins: number
  maxStorageMb: number; maxMonthlyAssessments: number
  enabledModules: string[]; supportLevel: string
  customDomainAllowed: boolean; whiteLabelAllowed: boolean
  status: string; displayOrder: number; isSystemPlan: boolean
  subscriptionCount?: number
}

const MODULE_LABELS: Record<string, string> = {
  student_dashboard: "Student Dashboard", counsellor_dashboard: "Counsellor Dashboard",
  study_abroad: "Study Abroad", country_explorer: "Country Explorer",
  university_explorer: "University Explorer", course_explorer: "Course Explorer",
  career_match: "Career Match", career_predictor: "Career Predictor",
  ai_course_finder: "AI Course Finder", psychometric_assessments: "Psychometric Assessments",
  scholarships: "Scholarships", career_library: "Career Library",
  mock_tests: "Mock Tests", learning_roadmap: "Learning Roadmap",
  interview_preparation: "Interview Preparation", student_portfolio: "Student Portfolio",
  achievements: "Achievements", opportunities: "Opportunities", unified_profile: "Unified Profile",
  // Phase 6 institutional operations modules (same plan entitlement set):
  education_crm: "Education CRM", admission_management: "Admission Management",
  advanced_analytics: "Advanced Analytics", communication_centre: "Communication Centre",
  workflow_automation: "Workflow Automation", parent_engagement: "Parent Engagement",
  advanced_documents: "Advanced Documents",
}
const MODULE_KEYS = Object.keys(MODULE_LABELS)

// ---- PHASE 9 (WP-5): platform GST & invoicing configuration -------------------
// The audited API (/api/super-admin/billing/settings) existed since Phase 5;
// this card is the Super Admin UI surface for it. GST is OFF / 0 bps until an
// operator (with their tax advisor) configures it — no rate is hardcoded.
type BillingConfig = {
  gstEnabled: boolean
  gstRateBps: number
  gstin: string | null
  invoicePrefix: string
  billingEmail: string | null
}

function GstSettingsCard() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ["super-admin", "billing-settings"],
    queryFn: () => apiFetch<{ config: BillingConfig }>("/api/super-admin/billing/settings"),
  })
  const [form, setForm] = React.useState({
    gstEnabled: false,
    gstRatePercent: "18",
    gstin: "",
    invoicePrefix: "INV",
    billingEmail: "",
  })
  const [saving, setSaving] = React.useState(false)
  const loaded = React.useRef(false)
  React.useEffect(() => {
    const c = data?.config
    if (c && !loaded.current) {
      loaded.current = true
      setForm({
        gstEnabled: c.gstEnabled,
        gstRatePercent: (c.gstRateBps / 100).toString(),
        gstin: c.gstin ?? "",
        invoicePrefix: c.invoicePrefix,
        billingEmail: c.billingEmail ?? "",
      })
    }
  }, [data])

  async function save() {
    setSaving(true)
    try {
      const percent = Number(form.gstRatePercent)
      if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
        toast.error("GST rate must be a percentage between 0 and 100")
        return
      }
      await apiFetch("/api/super-admin/billing/settings", {
        method: "PUT",
        body: JSON.stringify({
          gstEnabled: form.gstEnabled,
          gstRateBps: Math.round(percent * 100),
          gstin: form.gstin.trim() || null,
          invoicePrefix: form.invoicePrefix.trim() || "INV",
          billingEmail: form.billingEmail.trim() || null,
        }),
      })
      toast.success("Billing configuration saved — future invoices use these GST terms.")
      qc.invalidateQueries({ queryKey: ["super-admin", "billing-settings"] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const rateBps = Math.round((Number(form.gstRatePercent) || 0) * 100)
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Landmark className="size-4" /> GST &amp; invoicing settings
        </CardTitle>
        <CardDescription>
          Platform-wide commercial configuration (audited on every change). GST is disabled with a
          0% rate until configured here with your tax advisor — no rate is assumed for you.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading configuration…</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-6 md:items-end">
            <div className="flex items-center gap-2 md:col-span-2">
              <Switch
                id="gst-enabled"
                checked={form.gstEnabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, gstEnabled: v }))}
              />
              <div>
                <Label htmlFor="gst-enabled">Apply GST on invoices</Label>
                <p className="text-xs text-muted-foreground">Off = tax-free invoices (current default)</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gst-rate">GST rate (%)</Label>
              <Input
                id="gst-rate"
                inputMode="decimal"
                value={form.gstRatePercent}
                onChange={(e) => setForm((f) => ({ ...f, gstRatePercent: e.target.value }))}
                disabled={!form.gstEnabled}
              />
              <p className="text-xs text-muted-foreground">= {rateBps} bps on the net amount</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gst-gstin">Platform GSTIN</Label>
              <Input
                id="gst-gstin"
                placeholder="22AAAAA0000A1Z5"
                value={form.gstin}
                onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-prefix">Invoice prefix</Label>
              <Input
                id="inv-prefix"
                value={form.invoicePrefix}
                onChange={(e) => setForm((f) => ({ ...f, invoicePrefix: e.target.value.toUpperCase() }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bill-email">Billing email</Label>
              <Input
                id="bill-email"
                type="email"
                placeholder="billing@platform.example"
                value={form.billingEmail}
                onChange={(e) => setForm((f) => ({ ...f, billingEmail: e.target.value }))}
              />
            </div>
            <div className="md:col-span-6">
              <Button onClick={save} disabled={saving}>
                {saving ? <Save className="mr-2 size-4 animate-pulse" /> : <Save className="mr-2 size-4" />}
                Save billing configuration
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Institution GSTINs come from each institution's own billing profile (they enter it under Billing
                details); tax-exempt institutions never carry GST on invoices regardless of this configuration.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

type FormState = {
  code: string; name: string; description: string
  monthlyPrice: string; annualPrice: string; currency: string; trialDays: string
  maxStudents: string; maxCounsellors: string; maxAdmins: string
  maxStorageMb: string; maxMonthlyAssessments: string
  enabledModules: string[]; supportLevel: string
  customDomainAllowed: boolean; whiteLabelAllowed: boolean; displayOrder: string
}

const EMPTY_FORM: FormState = {
  code: "", name: "", description: "",
  monthlyPrice: "0", annualPrice: "0", currency: "INR", trialDays: "0",
  maxStudents: "-1", maxCounsellors: "-1", maxAdmins: "-1",
  maxStorageMb: "-1", maxMonthlyAssessments: "-1",
  enabledModules: [], supportLevel: "STANDARD",
  customDomainAllowed: false, whiteLabelAllowed: false, displayOrder: "0",
}

function planToForm(p: Plan): FormState {
  return {
    code: p.code, name: p.name, description: p.description ?? "",
    monthlyPrice: (p.monthlyPriceMinor / 100).toString(), annualPrice: (p.annualPriceMinor / 100).toString(),
    currency: p.currency, trialDays: String(p.trialDays),
    maxStudents: String(p.maxStudents), maxCounsellors: String(p.maxCounsellors), maxAdmins: String(p.maxAdmins),
    maxStorageMb: String(p.maxStorageMb), maxMonthlyAssessments: String(p.maxMonthlyAssessments),
    enabledModules: p.enabledModules, supportLevel: p.supportLevel,
    customDomainAllowed: p.customDomainAllowed, whiteLabelAllowed: p.whiteLabelAllowed,
    displayOrder: String(p.displayOrder),
  }
}

export function PlansView() {
  const qc = useQueryClient()
  const { data, isLoading, isError } = useQuery({
    queryKey: ["super-admin", "plans"],
    queryFn: () => apiFetch<{ plans: Plan[] }>("/api/super-admin/plans"),
  })
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Plan | null>(null)
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = React.useState(false)

  const openCreate = () => { setEditing(null); setForm(EMPTY_FORM); setDialogOpen(true) }
  const openEdit = (p: Plan) => { setEditing(p); setForm(planToForm(p)); setDialogOpen(true) }
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))
  const toggleModule = (key: string) =>
    setForm((f) => ({
      ...f,
      enabledModules: f.enabledModules.includes(key)
        ? f.enabledModules.filter((m) => m !== key)
        : [...f.enabledModules, key],
    }))

  async function save() {
    setSaving(true)
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        description: form.description.trim() || null,
        monthlyPrice: form.monthlyPrice,
        annualPrice: form.annualPrice,
        currency: form.currency,
        trialDays: Number(form.trialDays) || 0,
        maxStudents: Number(form.maxStudents),
        maxCounsellors: Number(form.maxCounsellors),
        maxAdmins: Number(form.maxAdmins),
        maxStorageMb: Number(form.maxStorageMb),
        maxMonthlyAssessments: Number(form.maxMonthlyAssessments),
        enabledModules: form.enabledModules,
        supportLevel: form.supportLevel,
        customDomainAllowed: form.customDomainAllowed,
        whiteLabelAllowed: form.whiteLabelAllowed,
        displayOrder: Number(form.displayOrder) || 0,
      }
      if (editing) {
        await apiFetch(`/api/super-admin/plans/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) })
        toast.success(`Plan ${payload.code} updated.`)
      } else {
        await apiFetch("/api/super-admin/plans", { method: "POST", body: JSON.stringify(payload) })
        toast.success(`Plan ${payload.code} created as DRAFT — activate it when the terms are final.`)
      }
      setDialogOpen(false)
      qc.invalidateQueries({ queryKey: ["super-admin", "plans"] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  async function setStatus(p: Plan, status: string) {
    const verb = status === "ACTIVE" ? "activate" : status === "INACTIVE" ? "pause" : "archive"
    try {
      await apiFetch(`/api/super-admin/plans/${p.id}`, { method: "PATCH", body: JSON.stringify({ status }) })
      toast.success(`Plan ${p.code} ${verb}d.`)
      qc.invalidateQueries({ queryKey: ["super-admin", "plans"] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Status change failed")
    }
  }

  async function remove(p: Plan) {
    try {
      await apiFetch(`/api/super-admin/plans/${p.id}`, { method: "DELETE" })
      toast.success(`Plan ${p.code} deleted.`)
      qc.invalidateQueries({ queryKey: ["super-admin", "plans"] })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed")
    }
  }

  const plans = data?.plans ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Subscription Plans</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The commercial catalogue — pricing, limits and module entitlements per plan. Plans are configurable;
            the seeded examples are editable starting points, not fixed tiers.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> Create plan
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : isError || !data ? (
        <EmptyState icon={BadgeIndianRupee} title="Could not load plans" description="Check your connection and try again." />
      ) : plans.length === 0 ? (
        <EmptyState
          icon={BadgeIndianRupee}
          title="No subscription plans yet"
          description="Create your first plan, or run npm run seed:plans to start from the commercial catalogue."
          action={<Button onClick={openCreate}><Plus className="size-4" /> Create plan</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Plan</TableHead>
                    <TableHead>Monthly / Annual</TableHead>
                    <TableHead>Limits (students · counsellors · admins)</TableHead>
                    <TableHead>Modules</TableHead>
                    <TableHead>Support</TableHead>
                    <TableHead>Subscribers</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-4 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="pl-4">
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{p.code}{p.isSystemPlan ? " · example" : ""}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">
                        {p.monthlyPriceMinor === 0 && p.annualPriceMinor === 0 ? (
                          <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Pricing not set</Badge>
                        ) : (
                          <>
                            {formatMoney(p.monthlyPriceMinor, p.currency)} / mo
                            <span className="text-muted-foreground"> · {formatMoney(p.annualPriceMinor, p.currency)} / yr</span>
                          </>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatLimit(p.maxStudents)} · {formatLimit(p.maxCounsellors)} · {formatLimit(p.maxAdmins)}
                        <div className="text-[11px]">{formatLimit(p.maxStorageMb)} MB storage · {p.trialDays}d trial</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          <Puzzle className="mr-1 size-3" />
                          {p.enabledModules.length}/{MODULE_KEYS.length}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{p.supportLevel.toLowerCase()}</TableCell>
                      <TableCell className="text-sm tabular-nums">{p.subscriptionCount ?? 0}</TableCell>
                      <TableCell><PlanStatusBadge status={p.status} /></TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-1">
                          {p.status === "DRAFT" ? (
                            <Button variant="outline" size="sm" onClick={() => setStatus(p, "ACTIVE")}>Activate</Button>
                          ) : null}
                          {p.status === "ACTIVE" ? (
                            <Button variant="outline" size="sm" onClick={() => setStatus(p, "INACTIVE")}>Pause</Button>
                          ) : null}
                          {p.status === "INACTIVE" ? (
                            <Button variant="outline" size="sm" onClick={() => setStatus(p, "ACTIVE")}>Resume</Button>
                          ) : null}
                          {p.status !== "ARCHIVED" ? (
                            <Button variant="outline" size="sm" onClick={() => setStatus(p, "ARCHIVED")}>Archive</Button>
                          ) : null}
                          <Button variant="ghost" size="sm" onClick={() => openEdit(p)} disabled={p.status === "ARCHIVED"}>
                            <Pencil className="size-4" />
                          </Button>
                          {p.status === "DRAFT" ? (
                            <Button variant="ghost" size="sm" onClick={() => remove(p)}>
                              <Trash2 className="size-4" />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <GstSettingsCard />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit plan — ${editing.name}` : "Create subscription plan"}</DialogTitle>
            <DialogDescription>
              All amounts in major units (e.g. 1499 = ₹1,499). Limits use -1 for unlimited.
              {editing ? "" : " New plans start as DRAFT — activate them when terms are final."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-code">Plan code</Label>
                <Input id="p-code" placeholder="STARTER" value={form.code}
                  onChange={(e) => set("code", e.target.value.toUpperCase())} disabled={!!editing} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-name">Plan name</Label>
                <Input id="p-name" placeholder="Starter" value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-desc">Description</Label>
              <Textarea id="p-desc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="p-m">Monthly price</Label>
                <Input id="p-m" inputMode="decimal" value={form.monthlyPrice} onChange={(e) => set("monthlyPrice", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-a">Annual price</Label>
                <Input id="p-a" inputMode="decimal" value={form.annualPrice} onChange={(e) => set("annualPrice", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Currency</Label>
                <Select value={form.currency} onValueChange={(v) => set("currency", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["INR", "USD", "EUR", "GBP"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-t">Trial days</Label>
                <Input id="p-t" inputMode="numeric" value={form.trialDays} onChange={(e) => set("trialDays", e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {([
                ["maxStudents", "Max students"],
                ["maxCounsellors", "Max counsellors"],
                ["maxAdmins", "Max admins"],
                ["maxStorageMb", "Storage (MB)"],
                ["maxMonthlyAssessments", "Assessments/mo"],
              ] as const).map(([key, label]) => (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={`p-${key}`}>{label}</Label>
                  <Input id={`p-${key}`} inputMode="numeric" value={form[key]} onChange={(e) => set(key, e.target.value)} />
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label>Enabled modules ({form.enabledModules.length}/{MODULE_KEYS.length}) — plan entitlements</Label>
              <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-border p-3 sm:grid-cols-2">
                {MODULE_KEYS.map((key) => (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-emerald-600"
                      checked={form.enabledModules.includes(key)}
                      onChange={() => toggleModule(key)}
                    />
                    {MODULE_LABELS[key]}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Support level</Label>
                <Select value={form.supportLevel} onValueChange={(v) => set("supportLevel", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["STANDARD", "PRIORITY", "DEDICATED"].map((s) => <SelectItem key={s} value={s}>{s.toLowerCase()}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-order">Display order</Label>
                <Input id="p-order" inputMode="numeric" value={form.displayOrder} onChange={(e) => set("displayOrder", e.target.value)} />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Switch checked={form.customDomainAllowed} onCheckedChange={(v) => set("customDomainAllowed", v)} id="p-cd" />
                <Label htmlFor="p-cd">Custom domain</Label>
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Switch checked={form.whiteLabelAllowed} onCheckedChange={(v) => set("whiteLabelAllowed", v)} id="p-wl" />
                <Label htmlFor="p-wl">White-label</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving || !form.code.trim() || !form.name.trim()}>
              {saving ? "Saving…" : editing ? "Save changes" : "Create plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
