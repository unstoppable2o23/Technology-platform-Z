"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { toast } from "sonner"
import {
  LayoutDashboard,
  BookOpen,
  Building2,
  FileText,
  Award,
  Globe2,
  Brain,
  Plus,
  Pencil,
  Trash2,
  IndianRupee,
  Receipt,
  TrendingUp,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  Briefcase,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts"

import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"

// ============================================================
// Shared types & helpers
// ============================================================

type Item = Record<string, any>

type FieldDef = {
  key: string
  label: string
  type: "text" | "textarea" | "number" | "select" | "switch" | "json"
  options?: { label: string; value: string }[]
  placeholder?: string
  help?: string
  required?: boolean
  full?: boolean
  default?: any
}

type ColumnDef = {
  key: string
  label: string
  render?: (item: Item) => React.ReactNode
  className?: string
}

type ResourceConfig = {
  key: string
  label: string
  singular: string
  endpoint: string // e.g. "/api/admin/courses"
  icon: React.ReactNode
  columns: ColumnDef[]
  fields: FieldDef[]
}

function safeParse(value: any): any {
  if (value == null) return null
  if (typeof value !== "string") return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

function fmtArrayPreview(val: any, max = 3): string {
  const parsed = safeParse(val)
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return "—"
    const shown = parsed.slice(0, max).map((p) =>
      typeof p === "object" && p ? p.event || p.name || p.title || JSON.stringify(p) : String(p)
    )
    return shown.join(", ") + (parsed.length > max ? ` +${parsed.length - max}` : "")
  }
  if (typeof parsed === "string" && parsed) return parsed.length > 60 ? parsed.slice(0, 60) + "…" : parsed
  return "—"
}

function truncate(s: any, n = 60) {
  if (s == null) return "—"
  const str = String(s)
  return str.length > n ? str.slice(0, n) + "…" : str
}

// ============================================================
// Overview tab
// ============================================================

type PaymentsResponse = {
  purchases: Array<{
    id: string
    userName: string
    userEmail: string
    testName: string
    testCategory: string
    amount: number
    currency: string
    paymentStatus: string
    purchasedAt: string
  }>
  summary: {
    totalRevenue: number
    currency: string
    totalTransactions: number
    paidCount: number
    pendingCount: number
    failedCount: number
    byTest: Array<{ name: string; revenue: number; count: number }>
  }
}

const CHART_COLORS = ["#10b981", "#14b8a6", "#0d9488", "#5eead4", "#34d399", "#2dd4bf"]

function useCountQuery(endpoint: string) {
  return useQuery<{ items: Item[] }>({
    queryKey: ["admin", "count", endpoint],
    queryFn: async () => {
      const res = await fetch(endpoint)
      if (!res.ok) throw new Error("Failed")
      return res.json()
    },
    staleTime: 30_000,
  })
}

function getCount(q: ReturnType<typeof useCountQuery>): number | null {
  if (q.isLoading) return null
  return q.data?.items?.length ?? 0
}

function OverviewTab() {
  const { data: paymentsData, isLoading, isError } = useQuery<PaymentsResponse>({
    queryKey: ["admin-payments"],
    queryFn: async () => {
      const res = await fetch("/api/admin/payments")
      if (!res.ok) throw new Error("Failed to load payments")
      return res.json()
    },
  })

  // Fetch counts for each resource (separate hooks so we comply with rules-of-hooks)
  const coursesQ = useCountQuery("/api/admin/courses")
  const universitiesQ = useCountQuery("/api/admin/universities")
  const examsQ = useCountQuery("/api/admin/exams")
  const scholarshipsQ = useCountQuery("/api/admin/scholarships")
  const countriesQ = useCountQuery("/api/admin/countries")
  const testsQ = useCountQuery("/api/admin/tests")
  const careersQ = useCountQuery("/api/admin/careers")

  const resourceCounts: Record<string, number | null> = {
    courses: getCount(coursesQ),
    universities: getCount(universitiesQ),
    exams: getCount(examsQ),
    scholarships: getCount(scholarshipsQ),
    countries: getCount(countriesQ),
    tests: getCount(testsQ),
    careers: getCount(careersQ),
  }

  const summary = paymentsData?.summary
  const currency = summary?.currency ?? "INR"

  const countCards = [
    { key: "courses", label: "Courses", icon: <BookOpen className="h-4 w-4" /> },
    { key: "careers", label: "Careers", icon: <Briefcase className="h-4 w-4" /> },
    { key: "universities", label: "Universities", icon: <Building2 className="h-4 w-4" /> },
    { key: "exams", label: "Exams", icon: <FileText className="h-4 w-4" /> },
    { key: "scholarships", label: "Scholarships", icon: <Award className="h-4 w-4" /> },
    { key: "countries", label: "Countries", icon: <Globe2 className="h-4 w-4" /> },
    { key: "tests", label: "Assessments", icon: <Brain className="h-4 w-4" /> },
  ]

  return (
    <div className="space-y-6">
      {/* Revenue + status cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="card-hover overflow-hidden py-5">
          <CardContent className="flex items-center gap-3 px-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <IndianRupee className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Total Revenue</div>
              {isLoading ? (
                <Skeleton className="mt-1 h-7 w-24" />
              ) : (
                <div className="text-xl font-bold">
                  {new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency,
                    maximumFractionDigits: 0,
                  }).format(summary?.totalRevenue ?? 0)}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover overflow-hidden py-5">
          <CardContent className="flex items-center gap-3 px-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <Receipt className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Transactions</div>
              {isLoading ? (
                <Skeleton className="mt-1 h-7 w-16" />
              ) : (
                <div className="text-xl font-bold">{summary?.totalTransactions ?? 0}</div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover overflow-hidden py-5">
          <CardContent className="flex items-center gap-3 px-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Paid</div>
              {isLoading ? (
                <Skeleton className="mt-1 h-7 w-16" />
              ) : (
                <div className="text-xl font-bold">{summary?.paidCount ?? 0}</div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover overflow-hidden py-5">
          <CardContent className="flex items-center gap-3 px-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Pending</div>
              {isLoading ? (
                <Skeleton className="mt-1 h-7 w-16" />
              ) : (
                <div className="text-xl font-bold">{summary?.pendingCount ?? 0}</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chart + recent transactions */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="py-5 lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Revenue by Assessment</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : isError ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Failed to load chart.
              </p>
            ) : !summary?.byTest?.length ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No paid transactions yet.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.byTest} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11 }}
                      interval={0}
                      angle={-12}
                      textAnchor="end"
                      height={60}
                    />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(v: any) => [
                        new Intl.NumberFormat("en-IN", {
                          style: "currency",
                          currency,
                          maximumFractionDigits: 0,
                        }).format(Number(v)),
                        "Revenue",
                      ]}
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid var(--border)",
                        background: "var(--popover)",
                        color: "var(--popover-foreground)",
                      }}
                    />
                    <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                      {summary.byTest.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-5 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : !paymentsData?.purchases?.length ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No transactions yet.
              </p>
            ) : (
              <div className="scroll-thin max-h-72 space-y-2 overflow-y-auto pr-1">
                {paymentsData.purchases.slice(0, 12).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-card/50 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.testName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.userName} · {p.userEmail}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">
                        {new Intl.NumberFormat("en-IN", {
                          style: "currency",
                          currency: p.currency,
                          maximumFractionDigits: 0,
                        }).format(p.amount)}
                      </p>
                      <StatusBadge status={p.paymentStatus} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Resource counts */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-muted-foreground">
          Catalog at a glance
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {countCards.map((c) => (
            <Card key={c.key} className="card-hover py-4">
              <CardContent className="flex flex-col items-center gap-1 px-3 text-center">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {c.icon}
                </div>
                <div className="text-2xl font-bold leading-tight">
                  {resourceCounts[c.key] === undefined || resourceCounts[c.key] === null ? (
                    <Skeleton className="h-6 w-8" />
                  ) : (
                    resourceCounts[c.key]
                  )}
                </div>
                <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {c.label}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const variant =
    status === "PAID"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : status === "PENDING"
      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
      : "bg-destructive/15 text-destructive"
  return (
    <Badge variant="secondary" className={cn("text-[10px]", variant)}>
      {status}
    </Badge>
  )
}

// ============================================================
// Resource form (Dialog)
// ============================================================

function ResourceForm({
  config,
  initial,
  open,
  onOpenChange,
  countries,
}: {
  config: ResourceConfig
  initial: Item | null
  open: boolean
  onOpenChange: (v: boolean) => void
  countries: { id: string; name: string }[]
}) {
  const qc = useQueryClient()
  const isEdit = !!initial

  const buildDefaults = () => {
    const d: Record<string, any> = {}
    for (const f of config.fields) {
      d[f.key] = initial?.[f.key] ?? f.default ?? (f.type === "switch" ? false : "")
    }
    return d
  }

  const [values, setValues] = useState<Record<string, any>>(buildDefaults)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // No effect needed: the parent remounts this component (via key) whenever
  // the dialog opens for a different item, so `buildDefaults` re-runs.

  const set = (k: string, v: any) => setValues((prev) => ({ ...prev, [k]: v }))

  // For json fields stored as JSON string in DB, show a friendly editable string
  const getDisplayValue = (f: FieldDef): string => {
    const raw = values[f.key]
    if (raw == null) return ""
    if (f.type === "json") {
      // If string, show as-is; if array/object, JSON.stringify prettified
      if (typeof raw === "string") return raw
      try {
        return JSON.stringify(raw, null, 2)
      } catch {
        return String(raw)
      }
    }
    return String(raw ?? "")
  }

  const mutation = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      const url = isEdit ? `${config.endpoint}/${initial!.id}` : config.endpoint
      const method = isEdit ? "PUT" : "POST"
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || "Request failed")
      return data
    },
    onSuccess: () => {
      toast.success(isEdit ? `${config.singular} updated` : `${config.singular} created`)
      qc.invalidateQueries({ queryKey: ["admin", config.key] })
      onOpenChange(false)
    },
    onError: (e: any) => {
      toast.error(e?.message || "Could not save")
    },
  })

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {}
    for (const f of config.fields) {
      if (f.required) {
        const v = values[f.key]
        if (v === "" || v == null) {
          newErrors[f.key] = `${f.label} is required`
        }
      }
    }
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    // Build payload: numbers as numbers, switches as bools, others as-is
    const payload: Record<string, any> = {}
    for (const f of config.fields) {
      let v = values[f.key]
      // Convert "— None —" sentinel to empty (clears optional relation)
      if (v === "__none") v = ""
      if (f.type === "number") {
        payload[f.key] = v === "" || v == null ? null : Number(v)
      } else if (f.type === "switch") {
        payload[f.key] = Boolean(v)
      } else {
        payload[f.key] = v
      }
    }
    mutation.mutate(payload)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? `Edit ${config.singular}` : `New ${config.singular}`}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Update the details for this ${config.singular.toLowerCase()}.`
              : `Fill in the details to create a new ${config.singular.toLowerCase()}.`}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2 md:grid-cols-2">
          {config.fields.map((f) => {
            const colSpan = f.full ? "md:col-span-2" : "md:col-span-1"
            if (f.type === "switch") {
              return (
                <div key={f.key} className={cn("flex items-center justify-between rounded-lg border p-3", colSpan)}>
                  <div>
                    <Label htmlFor={f.key} className="text-sm font-medium">
                      {f.label}
                    </Label>
                    {f.help && (
                      <p className="text-xs text-muted-foreground">{f.help}</p>
                    )}
                  </div>
                  <Switch
                    id={f.key}
                    checked={!!values[f.key]}
                    onCheckedChange={(v) => set(f.key, v)}
                  />
                </div>
              )
            }
            return (
              <div key={f.key} className={cn("space-y-1.5", colSpan)}>
                <Label htmlFor={f.key} className="text-sm font-medium">
                  {f.label}
                  {f.required && <span className="ml-1 text-destructive">*</span>}
                </Label>
                {f.type === "select" ? (
                  <Select
                    value={values[f.key] || ""}
                    onValueChange={(v) => set(f.key, v)}
                  >
                    <SelectTrigger id={f.key} className="w-full">
                      <SelectValue placeholder={f.placeholder || "Select…"} />
                    </SelectTrigger>
                    <SelectContent>
                      {(f.options ?? []).map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                      {/* For countryId-like fields, allow clearing */}
                      {f.key === "countryId" && (
                        <SelectItem value="__none">— None —</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                ) : f.type === "textarea" || f.type === "json" ? (
                  <Textarea
                    id={f.key}
                    value={getDisplayValue(f)}
                    rows={f.type === "json" ? 8 : 3}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.key, e.target.value)}
                    className={cn(f.type === "json" && "font-mono text-xs")}
                  />
                ) : (
                  <Input
                    id={f.key}
                    type={f.type === "number" ? "number" : "text"}
                    value={getDisplayValue(f)}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.key, e.target.value)}
                  />
                )}
                {f.help && (
                  <p className="text-xs text-muted-foreground">{f.help}</p>
                )}
                {errors[f.key] && (
                  <p className="text-xs text-destructive">{errors[f.key]}</p>
                )}
              </div>
            )
          })}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? "Save Changes" : `Create ${config.singular}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
// Resource manager (list + table + add/edit/delete)
// ============================================================

function ResourceManager({ config }: { config: ResourceConfig }) {
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Item | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null)
  // Bump on each open so the form remounts with fresh defaults / item values.
  const [formKey, setFormKey] = useState(0)

  const openAdd = () => {
    setEditing(null)
    setFormKey((k) => k + 1)
    setDialogOpen(true)
  }
  const openEdit = (item: Item) => {
    setEditing(item)
    setFormKey((k) => k + 1)
    setDialogOpen(true)
  }

  // Fetch countries for select fields (only if needed)
  const needsCountries = config.fields.some((f) => f.key === "countryId")
  const { data: countriesData } = useQuery<{ items: { id: string; name: string }[] }>({
    queryKey: ["admin", "countries"],
    queryFn: async () => {
      const res = await fetch("/api/admin/countries")
      if (!res.ok) throw new Error("Failed to load countries")
      return res.json()
    },
    enabled: needsCountries,
  })
  const countries = countriesData?.items ?? []

  // Build a fields copy enriched with country options
  const enrichedFields = useMemo(() => {
    if (!needsCountries) return config.fields
    return config.fields.map((f) =>
      f.key === "countryId"
        ? {
            ...f,
            options: countries.map((c) => ({ label: c.name, value: c.id })),
          }
        : f
    )
  }, [config.fields, needsCountries, countries])

  const enrichedConfig: ResourceConfig = { ...config, fields: enrichedFields }

  const { data, isLoading, isError, refetch } = useQuery<{ items: Item[] }>({
    queryKey: ["admin", config.key],
    queryFn: async () => {
      const res = await fetch(config.endpoint)
      if (!res.ok) throw new Error("Failed to load")
      return res.json()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${config.endpoint}/${id}`, { method: "DELETE" })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d?.error || "Failed to delete")
      return d
    },
    onSuccess: () => {
      toast.success(`${config.singular} deleted`)
      qc.invalidateQueries({ queryKey: ["admin", config.key] })
      setDeleteTarget(null)
    },
    onError: (e: any) => toast.error(e?.message || "Could not delete"),
  })

  const items = data?.items ?? []

  return (
    <Card className="py-5">
      <CardHeader className="flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">
            {config.label}
            <Badge variant="secondary" className="ml-2">
              {isLoading ? "…" : items.length}
            </Badge>
          </CardTitle>
        </div>
        <Button
          size="sm"
          onClick={openAdd}
        >
          <Plus className="h-4 w-4" />
          Add New
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">Failed to load {config.label.toLowerCase()}.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">No {config.label.toLowerCase()} yet.</p>
          </div>
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {config.columns.map((c) => (
                    <TableHead key={c.key} className={c.className}>
                      {c.label}
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    {config.columns.map((c) => (
                      <TableCell key={c.key} className={c.className}>
                        {c.render ? c.render(item) : truncate(item[c.key])}
                      </TableCell>
                    ))}
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(item)}
                          aria-label="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleteTarget(item)}
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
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

      <ResourceForm
        key={formKey}
        config={enrichedConfig}
        initial={editing}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        countries={countries}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this {config.singular.toLowerCase()}?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The item
              {deleteTarget ? ` “${truncate(deleteTarget.name || deleteTarget.title, 40)}”` : ""} will
              be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={(e) => {
                e.preventDefault()
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
              }}
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

// ============================================================
// Resource configurations
// ============================================================

const LEVEL_OPTIONS = [
  { label: "Undergraduate", value: "UG" },
  { label: "Postgraduate", value: "PG" },
  { label: "Diploma", value: "DIPLOMA" },
  { label: "Doctoral", value: "DOCTORAL" },
  { label: "Professional", value: "PROFESSIONAL" },
]

const DIFFICULTY_OPTIONS = [
  { label: "Easy", value: "Easy" },
  { label: "Moderate", value: "Moderate" },
  { label: "Hard", value: "Hard" },
]

const SCHOLARSHIP_TYPE_OPTIONS = [
  { label: "Government", value: "Government" },
  { label: "University", value: "University" },
  { label: "Private", value: "Private" },
]

const SCHOLARSHIP_LEVEL_OPTIONS = [
  { label: "All", value: "All" },
  { label: "Undergraduate", value: "UG" },
  { label: "Postgraduate", value: "PG" },
]

const TEST_CATEGORY_OPTIONS = [
  { label: "Interest", value: "Interest" },
  { label: "Personality", value: "Personality" },
  { label: "Aptitude", value: "Aptitude" },
  { label: "Career", value: "Career" },
]

const CAREER_CATEGORY_OPTIONS = [
  "Engineering & Technology",
  "IT & Software",
  "Medicine & Health",
  "Science & Research",
  "Business & Management",
  "Finance & Commerce",
  "Design & Creative",
  "Media & Communication",
  "Agriculture & Food",
  "Aviation & Maritime",
  "Civil Services, Defence & Law",
  "Education & Social",
  "Hospitality & Tourism",
  "Sports",
  "Emerging Technologies",
].map((c) => ({ label: c, value: c }))

const RESOURCES: ResourceConfig[] = [
  // ---------------- Courses ----------------
  {
    key: "courses",
    label: "Courses",
    singular: "Course",
    endpoint: "/api/admin/courses",
    icon: <BookOpen className="h-4 w-4" />,
    columns: [
      { key: "title", label: "Title", render: (i) => <span className="font-medium">{i.title}</span> },
      {
        key: "level",
        label: "Level",
        render: (i) => <Badge variant="secondary">{i.level}</Badge>,
      },
      { key: "field", label: "Field", render: (i) => i.field || "—" },
      { key: "country", label: "Country", render: (i) => i.country?.name || "—" },
      { key: "duration", label: "Duration", render: (i) => i.duration || "—" },
      { key: "avgFees", label: "Avg Fees", render: (i) => i.avgFees || "—" },
      {
        key: "careerProspects",
        label: "Career Prospects",
        render: (i) => fmtArrayPreview(i.careerProspects),
      },
    ],
    fields: [
      { key: "title", label: "Title", type: "text", required: true, full: true, placeholder: "e.g. B.Tech in Computer Science" },
      { key: "level", label: "Level", type: "select", required: true, options: LEVEL_OPTIONS },
      { key: "field", label: "Field", type: "text", placeholder: "e.g. Engineering" },
      { key: "countryId", label: "Country", type: "select", placeholder: "Select country" },
      { key: "duration", label: "Duration", type: "text", placeholder: "e.g. 4 years" },
      { key: "mode", label: "Mode", type: "text", placeholder: "Full-time / Part-time / Online" },
      { key: "avgFees", label: "Average Fees", type: "text", placeholder: "e.g. $30,000/year" },
      { key: "eligibility", label: "Eligibility", type: "text", placeholder: "e.g. 12th with PCM" },
      { key: "description", label: "Description", type: "textarea", required: true, full: true, placeholder: "Detailed course description..." },
      {
        key: "careerProspects",
        label: "Career Prospects",
        type: "json",
        full: true,
        placeholder: "Software Engineer, Data Scientist, Analyst",
        help: "Comma-separated list or JSON array of career options.",
      },
    ],
  },
  // ---------------- Universities ----------------
  {
    key: "universities",
    label: "Universities",
    singular: "University",
    endpoint: "/api/admin/universities",
    icon: <Building2 className="h-4 w-4" />,
    columns: [
      { key: "name", label: "Name", render: (i) => <span className="font-medium">{i.name}</span> },
      { key: "country", label: "Country", render: (i) => i.country?.name || "—" },
      { key: "city", label: "City", render: (i) => i.city || "—" },
      { key: "qsRanking", label: "QS Rank", render: (i) => i.qsRanking ?? "—" },
      { key: "type", label: "Type", render: (i) => i.type || "—" },
      { key: "establishedYear", label: "Est.", render: (i) => i.establishedYear ?? "—" },
      {
        key: "popularCourses",
        label: "Popular Courses",
        render: (i) => fmtArrayPreview(i.popularCourses),
      },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, full: true, placeholder: "e.g. Massachusetts Institute of Technology" },
      { key: "countryId", label: "Country", type: "select", placeholder: "Select country" },
      { key: "city", label: "City", type: "text" },
      { key: "type", label: "Type", type: "text", placeholder: "Public / Private" },
      { key: "qsRanking", label: "QS Ranking", type: "number", placeholder: "e.g. 1" },
      { key: "establishedYear", label: "Established Year", type: "number", placeholder: "e.g. 1861" },
      { key: "ranking", label: "Ranking (display)", type: "text", placeholder: "e.g. #1 World" },
      { key: "acceptanceRate", label: "Acceptance Rate", type: "text", placeholder: "e.g. 7%" },
      { key: "website", label: "Website", type: "text", placeholder: "https://..." },
      { key: "logoUrl", label: "Logo URL", type: "text" },
      { key: "imageUrl", label: "Image URL", type: "text" },
      { key: "tuitionFeeRange", label: "Tuition Fee Range", type: "text", placeholder: "e.g. $50,000-$60,000/year" },
      { key: "about", label: "About", type: "textarea", required: true, full: true },
      { key: "admissionRequirements", label: "Admission Requirements", type: "textarea", full: true },
      {
        key: "popularCourses",
        label: "Popular Courses",
        type: "json",
        full: true,
        placeholder: "Computer Science, Engineering, MBA",
        help: "Comma-separated list or JSON array.",
      },
    ],
  },
  // ---------------- Exams ----------------
  {
    key: "exams",
    label: "Exams",
    singular: "Exam",
    endpoint: "/api/admin/exams",
    icon: <FileText className="h-4 w-4" />,
    columns: [
      { key: "name", label: "Name", render: (i) => <span className="font-medium">{i.name}</span> },
      { key: "category", label: "Category", render: (i) => <Badge variant="secondary">{i.category}</Badge> },
      { key: "conductingBody", label: "Body", render: (i) => i.conductingBody || "—" },
      { key: "frequency", label: "Frequency", render: (i) => i.frequency || "—" },
      { key: "avgDifficulty", label: "Difficulty", render: (i) => i.avgDifficulty || "—" },
      {
        key: "importantDates",
        label: "Important Dates",
        render: (i) => fmtArrayPreview(i.importantDates),
      },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, full: true, placeholder: "e.g. JEE Main" },
      { key: "category", label: "Category", type: "text", required: true, placeholder: "e.g. Engineering, Medical" },
      { key: "conductingBody", label: "Conducting Body", type: "text", placeholder: "e.g. NTA" },
      { key: "frequency", label: "Frequency", type: "text", placeholder: "e.g. Twice a year" },
      { key: "avgDifficulty", label: "Difficulty", type: "select", options: DIFFICULTY_OPTIONS },
      { key: "officialWebsite", label: "Official Website", type: "text", placeholder: "https://..." },
      { key: "description", label: "Description", type: "textarea", required: true, full: true },
      { key: "eligibility", label: "Eligibility", type: "textarea", full: true },
      { key: "examPattern", label: "Exam Pattern", type: "textarea", full: true },
      { key: "syllabus", label: "Syllabus", type: "textarea", full: true },
      { key: "applicationProcess", label: "Application Process", type: "textarea", full: true },
      { key: "preparationTips", label: "Preparation Tips", type: "textarea", full: true },
      {
        key: "importantDates",
        label: "Important Dates",
        type: "json",
        full: true,
        placeholder: '[{"event":"Application start","date":"Jan 2025"}]',
        help: "JSON array of {event, date}. Leave as [] if none.",
      },
    ],
  },
  // ---------------- Scholarships ----------------
  {
    key: "scholarships",
    label: "Scholarships",
    singular: "Scholarship",
    endpoint: "/api/admin/scholarships",
    icon: <Award className="h-4 w-4" />,
    columns: [
      { key: "name", label: "Name", render: (i) => <span className="font-medium">{i.name}</span> },
      { key: "provider", label: "Provider", render: (i) => i.provider || "—" },
      { key: "country", label: "Country", render: (i) => i.country?.name || "—" },
      { key: "amount", label: "Amount", render: (i) => i.amount || "—" },
      { key: "type", label: "Type", render: (i) => i.type || "—" },
      { key: "level", label: "Level", render: (i) => i.level || "—" },
      { key: "deadline", label: "Deadline", render: (i) => i.deadline || "—" },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, full: true },
      { key: "provider", label: "Provider", type: "text" },
      { key: "countryId", label: "Country", type: "select", placeholder: "Select country" },
      { key: "type", label: "Type", type: "select", options: SCHOLARSHIP_TYPE_OPTIONS },
      { key: "level", label: "Level", type: "select", options: SCHOLARSHIP_LEVEL_OPTIONS },
      { key: "amount", label: "Amount", type: "text", placeholder: "e.g. $25,000/year" },
      { key: "deadline", label: "Deadline", type: "text", placeholder: "e.g. 15 March 2025" },
      { key: "officialLink", label: "Official Link", type: "text", placeholder: "https://..." },
      { key: "eligibility", label: "Eligibility", type: "textarea", required: true, full: true },
      { key: "description", label: "Description", type: "textarea", required: true, full: true },
    ],
  },
  // ---------------- Countries ----------------
  {
    key: "countries",
    label: "Countries",
    singular: "Country",
    endpoint: "/api/admin/countries",
    icon: <Globe2 className="h-4 w-4" />,
    columns: [
      { key: "flagEmoji", label: "Flag", render: (i) => i.flagEmoji || "—" },
      { key: "name", label: "Name", render: (i) => <span className="font-medium">{i.name}</span> },
      { key: "code", label: "Code", render: (i) => <Badge variant="secondary">{i.code}</Badge> },
      { key: "region", label: "Region", render: (i) => i.region || "—" },
      { key: "capital", label: "Capital", render: (i) => i.capital || "—" },
      { key: "currency", label: "Currency", render: (i) => i.currency || "—" },
      {
        key: "popularCourses",
        label: "Popular Courses",
        render: (i) => fmtArrayPreview(i.popularCourses),
      },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, placeholder: "e.g. United States" },
      { key: "code", label: "Code (unique)", type: "text", required: true, placeholder: "e.g. US" },
      { key: "flagEmoji", label: "Flag Emoji", type: "text", placeholder: "🇺🇸" },
      { key: "region", label: "Region", type: "text", placeholder: "e.g. North America" },
      { key: "capital", label: "Capital", type: "text" },
      { key: "currency", label: "Currency", type: "text", placeholder: "e.g. USD ($)" },
      { key: "language", label: "Language", type: "text" },
      { key: "imageUrl", label: "Image URL", type: "text", full: true },
      { key: "about", label: "About", type: "textarea", required: true, full: true },
      { key: "educationSystem", label: "Education System", type: "textarea", full: true },
      { key: "visaProcess", label: "Visa Process", type: "textarea", full: true },
      { key: "postStudyWork", label: "Post-Study Work", type: "textarea", full: true },
      { key: "costOfLiving", label: "Cost of Living", type: "textarea", full: true },
      { key: "tuitionRange", label: "Tuition Range", type: "textarea", full: true },
      { key: "admissionCycle", label: "Admission Cycle", type: "textarea", full: true },
      { key: "workWhileStudy", label: "Work While Studying", type: "textarea", full: true },
      {
        key: "documentsRequired",
        label: "Documents Required",
        type: "json",
        full: true,
        placeholder: "Passport, Transcripts, SOP, LOR",
        help: "Comma-separated list or JSON array.",
      },
      {
        key: "popularCourses",
        label: "Popular Courses",
        type: "json",
        full: true,
        placeholder: "Computer Science, MBA, Engineering",
        help: "Comma-separated list or JSON array.",
      },
      {
        key: "intakeMonths",
        label: "Intake Months",
        type: "json",
        full: true,
        placeholder: "August, January",
        help: "Comma-separated list or JSON array.",
      },
    ],
  },
  // ---------------- Psychometric Tests ----------------
  {
    key: "tests",
    label: "Assessments",
    singular: "Assessment",
    endpoint: "/api/admin/tests",
    icon: <Brain className="h-4 w-4" />,
    columns: [
      { key: "name", label: "Name", render: (i) => <span className="font-medium">{i.name}</span> },
      { key: "category", label: "Category", render: (i) => <Badge variant="secondary">{i.category}</Badge> },
      { key: "price", label: "Price", render: (i) => `₹${i.price}` },
      { key: "duration", label: "Duration (min)", render: (i) => i.duration },
      { key: "totalQuestions", label: "Questions", render: (i) => i.totalQuestions },
      {
        key: "isPublished",
        label: "Status",
        render: (i) =>
          i.isPublished ? (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Published</Badge>
          ) : (
            <Badge variant="secondary">Draft</Badge>
          ),
      },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, full: true, placeholder: "e.g. Career Interest Assessment" },
      { key: "category", label: "Category", type: "select", required: true, options: TEST_CATEGORY_OPTIONS },
      { key: "price", label: "Price (₹)", type: "number", required: true, default: 0 },
      { key: "duration", label: "Duration (min)", type: "number", required: true, default: 15 },
      { key: "totalQuestions", label: "Total Questions", type: "number", required: true, default: 10 },
      { key: "currency", label: "Currency", type: "text", default: "INR" },
      {
        key: "isPublished",
        label: "Published",
        type: "switch",
        default: true,
        help: "Toggle to make this assessment visible to students.",
      },
      { key: "description", label: "Description", type: "textarea", required: true, full: true },
      { key: "reportIntro", label: "Report Intro", type: "textarea", full: true },
      {
        key: "questions",
        label: "Questions (JSON)",
        type: "json",
        full: true,
        placeholder:
          '[{"id":"q1","text":"Question?","options":[{"text":"A","scores":{"R":2}},{"text":"B","scores":{"I":2}}]}]',
        help: "JSON array of question objects. Each: {id, text, options:[{text, scores:{dimension:points}}]}.",
      },
      {
        key: "scoringLogic",
        label: "Scoring Logic (JSON)",
        type: "json",
        full: true,
        placeholder:
          '{"dimensions":[{"key":"R","label":"Realistic"}],"topCareers":[...],"summary":"..."}',
        help: "JSON object describing dimensions, career mappings, and summary.",
      },
    ],
  },
  // ---------------- Careers ----------------
  {
    key: "careers",
    label: "Careers",
    singular: "Career",
    endpoint: "/api/admin/careers",
    icon: <Briefcase className="h-4 w-4" />,
    columns: [
      { key: "name", label: "Name", render: (i) => <span className="font-medium">{i.name}</span> },
      { key: "category", label: "Category", render: (i) => <Badge variant="secondary">{i.category}</Badge> },
      { key: "avgSalary", label: "Avg Salary", render: (i) => truncate(i.avgSalary, 32) },
      { key: "keySkills", label: "Key Skills", render: (i) => fmtArrayPreview(i.keySkills) },
      { key: "relatedFields", label: "Related Fields", render: (i) => fmtArrayPreview(i.relatedFields) },
      {
        key: "isPublished",
        label: "Status",
        render: (i) =>
          i.isPublished ? (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Published</Badge>
          ) : (
            <Badge variant="secondary">Draft</Badge>
          ),
      },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, placeholder: "e.g. Semiconductor Engineer" },
      { key: "slug", label: "Slug", type: "text", placeholder: "auto-generated from name" },
      { key: "category", label: "Category", type: "select", required: true, options: CAREER_CATEGORY_OPTIONS },
      { key: "icon", label: "Icon (Lucide name)", type: "text", placeholder: "e.g. Cpu" },
      { key: "avgSalary", label: "Average Salary", type: "text", placeholder: "e.g. ₹6-12 LPA entry; ₹14-28 LPA mid" },
      {
        key: "isPublished",
        label: "Published",
        type: "switch",
        default: true,
        help: "Published careers appear in the Career Library, Career Predictor and course pathways.",
      },
      { key: "summary", label: "Summary", type: "textarea", required: true, full: true, placeholder: "1-2 line summary shown on cards" },
      { key: "description", label: "Description", type: "textarea", full: true, placeholder: "Fuller description of the career" },
      { key: "workNature", label: "Work Nature", type: "textarea", full: true, placeholder: "What the day-to-day work is like" },
      {
        key: "keySkills",
        label: "Key Skills",
        type: "json",
        full: true,
        placeholder: '["VLSI Design", "Verilog/VHDL", "Python"]',
        help: "JSON array (or comma-separated) of skills. Used by the Career Predictor and course↔career mapping.",
      },
      {
        key: "educationPath",
        label: "Education Path",
        type: "json",
        full: true,
        placeholder: '["10+2 with PCM", "B.Tech in Electronics", "M.Tech in VLSI"]',
        help: "JSON array of qualification steps.",
      },
      {
        key: "careerPath",
        label: "Career Path (stages)",
        type: "json",
        full: true,
        placeholder:
          '[{"stage":"Entry","role":"Junior Engineer","description":"...","salary":"₹6-12 LPA"}]',
        help: "JSON array of progression stages: {stage, role, description, salary}.",
      },
      {
        key: "relatedFields",
        label: "Related Course Fields",
        type: "json",
        full: true,
        placeholder: '["Engineering", "Robotics and Engineering", "Computer Science"]',
        help: "Canonical course fields — drives the course↔career two-way mapping.",
      },
      { key: "outlook", label: "Outlook / Demand", type: "textarea", full: true, placeholder: "Career outlook and industry demand" },
      {
        key: "relatedExams",
        label: "Related Exams",
        type: "json",
        full: true,
        placeholder: '["GATE (EC/EE)", "JEE Main"]',
      },
      {
        key: "pros",
        label: "Pros",
        type: "json",
        full: true,
        placeholder: '["High demand", "Global mobility"]',
      },
      {
        key: "cons",
        label: "Cons",
        type: "json",
        full: true,
        placeholder: '["Long learning curve"]',
      },
    ],
  },
]

// ============================================================
// Recommendation Rules tab (scoring weights + integration status)
// ============================================================

type WeightsConfig = {
  careerPredictor: { goals: number; interests: number; skills: number; subjects: number; stream: number; education: number }
  courseFinder: { educationEligibility: number; subject: number; careerGoal: number; interest: number; skills: number; budget: number; durationMode: number }
  searchWeights: { courseName: number; subject: number; interest: number; careerGoal: number; skills: number; categoryQualification: number }
  searchSynonyms: string[][]
}

const PREDICTOR_DIMENSIONS: { key: keyof WeightsConfig["careerPredictor"]; label: string; help: string }[] = [
  { key: "goals", label: "Career Goals", help: "Match between stated career goals and each career" },
  { key: "interests", label: "Interests", help: "Interest/category and related-field alignment" },
  { key: "skills", label: "Skills", help: "Student skills vs career key skills" },
  { key: "subjects", label: "Subjects", help: "School subject foundation" },
  { key: "stream", label: "Academic Stream", help: "Science / Commerce / Arts fit" },
  { key: "education", label: "Education Level", help: "Qualification pathway compatibility" },
]

const FINDER_DIMENSIONS: { key: keyof WeightsConfig["courseFinder"]; label: string; help: string }[] = [
  { key: "educationEligibility", label: "Education & Eligibility", help: "UG/PG eligibility vs current education (20%)" },
  { key: "subject", label: "Subject Compatibility", help: "Student subjects vs course field & syllabus (15%)" },
  { key: "careerGoal", label: "Career Goal Alignment", help: "Course career prospects vs student goals (20%)" },
  { key: "interest", label: "Interest Compatibility", help: "Student interests vs course field & keywords (15%)" },
  { key: "skills", label: "Skills Compatibility", help: "Student skills vs course skills/syllabus (10%)" },
  { key: "budget", label: "Budget", help: "Course fees vs student budget (10%)" },
  { key: "durationMode", label: "Duration & Mode", help: "Course length + study mode vs preference (10%)" },
]

const SEARCH_DIMENSIONS: { key: keyof WeightsConfig["searchWeights"]; label: string; help: string }[] = [
  { key: "courseName", label: "Course Name Relevance", help: "Query keywords vs the course title" },
  { key: "subject", label: "Subject Relevance", help: "Query keywords vs syllabus & eligibility subjects" },
  { key: "interest", label: "Interest Relevance", help: "Query topics vs field & description" },
  { key: "careerGoal", label: "Career Goal Relevance", help: "Mentioned careers vs course prospects & pathways" },
  { key: "skills", label: "Skills Relevance", help: "Query skills vs course skills/syllabus" },
  { key: "categoryQualification", label: "Category & Qualification", help: "Field category, level & stream eligibility fit" },
]

function RecommendationRulesTab() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery<{ config: WeightsConfig; defaults: WeightsConfig }>({
    queryKey: ["admin", "config"],
    queryFn: async () => {
      const res = await fetch("/api/admin/config")
      if (!res.ok) throw new Error("Failed to load recommendation rules")
      return res.json()
    },
  })

  const [draft, setDraft] = useState<WeightsConfig | null>(null)
  const current = draft ?? data?.config ?? null

  const saveMutation = useMutation({
    mutationFn: async (payload: Omit<WeightsConfig, "searchSynonyms"> & { searchSynonyms?: string | string[][] }) => {
      const res = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d?.error || "Failed to save")
      return d
    },
    onSuccess: () => {
      toast.success("Recommendation rules saved — new weights apply immediately")
      setDraft(null)
      setSynonymText(null)
      qc.invalidateQueries({ queryKey: ["admin", "config"] })
    },
    onError: (e: any) => toast.error(e?.message || "Could not save"),
  })

  const handleSave = () => {
    if (!current) return
    saveMutation.mutate({
      ...current,
      ...(synonymsDirty ? { searchSynonyms: effectiveSynonymText as string | string[][] } : {}),
    })
  }

  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/config", { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to reset")
      return res.json()
    },
    onSuccess: () => {
      toast.success("Reset to platform defaults")
      setDraft(null)
      setSynonymText(null)
      qc.invalidateQueries({ queryKey: ["admin", "config"] })
    },
    onError: (e: any) => toast.error(e?.message || "Could not reset"),
  })

  const setWeight = (engine: "careerPredictor" | "courseFinder" | "searchWeights", key: string, value: number) => {
    if (!current) return
    setDraft({
      ...current,
      [engine]: { ...current[engine], [key]: value },
    } as WeightsConfig)
  }

  // Synonym dictionary as editable text ("genai = generative ai, llm" lines)
  const [synonymText, setSynonymText] = useState<string | null>(null)
  const initialSynonymText = (data?.config.searchSynonyms ?? [])
    .map((g) => g.join(" = "))
    .join("\n")
  const effectiveSynonymText = synonymText ?? initialSynonymText
  const synonymsDirty = synonymText !== null && synonymText !== initialSynonymText

  const dirty = (!!draft && JSON.stringify(draft) !== JSON.stringify(data?.config)) || synonymsDirty
  const predictorTotal = current
    ? Object.values(current.careerPredictor).reduce((a, b) => a + b, 0)
    : 0
  const finderTotal = current
    ? Object.values(current.courseFinder).reduce((a, b) => a + b, 0)
    : 0
  const searchTotal = current
    ? Object.values(current.searchWeights).reduce((a, b) => a + b, 0)
    : 0

  if (isLoading || !current) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card className="border-emerald-500/30 bg-emerald-500/5 py-5">
        <CardContent className="space-y-2 px-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            How recommendations stay current
          </div>
          <p className="text-sm text-muted-foreground">
            The AI Course Finder and Future Career Predictor score{" "}
            <strong>every published course and every career</strong> on each
            request — new courses, careers, categories, skills or
            qualifications you add through this panel are included{" "}
            <strong>automatically</strong>, and course↔career pathways are
            derived from the records themselves (fields, career prospects,
            skills, education paths). No code changes are needed for routine
            additions.
          </p>
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="py-5">
          <CardHeader>
            <CardTitle className="text-base">Future Career Predictor — weights</CardTitle>
            <p className="text-xs text-muted-foreground">
              Total: {predictorTotal} pts (scaled to 100%). Higher weight = stronger influence on the match score.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {PREDICTOR_DIMENSIONS.map((d) => (
              <div key={d.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{d.label}</span>
                  <span className="tabular-nums text-muted-foreground">{current.careerPredictor[d.key]}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={current.careerPredictor[d.key]}
                  onChange={(e) => setWeight("careerPredictor", d.key, Number(e.target.value))}
                  className="w-full accent-emerald-600"
                  aria-label={`${d.label} weight`}
                />
                <p className="text-xs text-muted-foreground">{d.help}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="py-5">
          <CardHeader>
            <CardTitle className="text-base">AI Course Finder — weights</CardTitle>
            <p className="text-xs text-muted-foreground">Total: {finderTotal} pts (scaled to 100%).</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {FINDER_DIMENSIONS.map((d) => (
              <div key={d.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{d.label}</span>
                  <span className="tabular-nums text-muted-foreground">{current.courseFinder[d.key]}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={current.courseFinder[d.key]}
                  onChange={(e) => setWeight("courseFinder", d.key, Number(e.target.value))}
                  className="w-full accent-emerald-600"
                  aria-label={`${d.label} weight`}
                />
                <p className="text-xs text-muted-foreground">{d.help}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="py-5">
          <CardHeader>
            <CardTitle className="text-base">Conversational Search — relevance weights</CardTitle>
            <p className="text-xs text-muted-foreground">
              Total: {searchTotal} pts (scaled to 100%). These weights rank the
              courses returned by natural-language searches.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {SEARCH_DIMENSIONS.map((d) => (
              <div key={d.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{d.label}</span>
                  <span className="tabular-nums text-muted-foreground">{current.searchWeights[d.key]}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={current.searchWeights[d.key]}
                  onChange={(e) => setWeight("searchWeights", d.key, Number(e.target.value))}
                  className="w-full accent-emerald-600"
                  aria-label={`${d.label} weight`}
                />
                <p className="text-xs text-muted-foreground">{d.help}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="py-5">
          <CardHeader>
            <CardTitle className="text-base">Conversational Search — synonym dictionary</CardTitle>
            <p className="text-xs text-muted-foreground">
              Add synonym groups the search engine will recognise. One group per
              line, e.g. <code className="rounded bg-muted px-1">genai = generative ai, llm</code>.
              These are <strong>added</strong> to the built-in dictionary (AI,
              ML, CS, IT, EV, cybersecurity and 100+ more) — new courses and
              careers are searchable automatically from their database fields.
            </p>
          </CardHeader>
          <CardContent>
            <textarea
              value={effectiveSynonymText}
              onChange={(e) => setSynonymText(e.target.value)}
              placeholder={"genai = generative ai, llm\nholotech = holographic technology"}
              rows={8}
              className="w-full rounded-xl border bg-background p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-emerald-500/40"
              aria-label="Search synonym groups"
            />
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {effectiveSynonymText.trim()
                ? `${effectiveSynonymText.trim().split("\n").filter(Boolean).length} custom group(s)`
                : "No custom synonyms yet — the built-in dictionary is active."}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={handleSave} disabled={!dirty || saveMutation.isPending}>
          {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Save Rules
        </Button>
        <Button variant="outline" onClick={() => resetMutation.mutate()} disabled={resetMutation.isPending}>
          {resetMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Reset to Defaults
        </Button>
        {dirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
      </div>
    </div>
  )
}

// ============================================================
// Admin view (top-level)
// ============================================================

export function AdminView() {
  const session = useAppStore((s) => s.session)
  const [active, setActive] = useState<string>("overview")

  // Double-check admin role (page.tsx also guards)
  if (session && session.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h2 className="text-2xl font-bold">Admin Access Required</h2>
        <p className="mt-2 text-muted-foreground">
          You need an administrator account to access this panel.
        </p>
      </div>
    )
  }

  const tabs = [
    { key: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    ...RESOURCES.map((r) => ({ key: r.key, label: r.label, icon: r.icon })),
    { key: "rules", label: "Recommendation Rules", icon: <SlidersHorizontal className="h-4 w-4" /> },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <LayoutDashboard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Admin Panel</h1>
            <p className="text-sm text-muted-foreground">
              Manage courses, universities, exams, scholarships, countries and assessments.
            </p>
          </div>
        </div>
      </motion.div>

      <Tabs value={active} onValueChange={setActive} className="mt-6 flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start">
        <TabsList
          className="scroll-thin h-auto w-full max-w-full shrink-0 overflow-x-auto rounded-lg p-1 lg:w-56 lg:flex-col"
        >
          {tabs.map((t) => (
            <TabsTrigger
              key={t.key}
              value={t.key}
              className="flex shrink-0 items-center justify-start gap-2 px-3 py-2 lg:w-full"
            >
              {t.icon}
              <span className="whitespace-nowrap">{t.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="min-w-0 flex-1">
          <TabsContent value="overview" className="mt-0">
            <OverviewTab />
          </TabsContent>
          {RESOURCES.map((r) => (
            <TabsContent key={r.key} value={r.key} className="mt-0">
              <ResourceManager config={r} />
            </TabsContent>
          ))}
          <TabsContent value="rules" className="mt-0">
            <RecommendationRulesTab />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}
