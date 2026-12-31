"use client"

// ============================================================================
// PHASE 6 — Education CRM leads view
// Pipeline stats, search/filter/pagination, create with duplicate warning,
// CSV import/export, assignment, stage changes, activity trail, follow-ups.
// All data flows through the tenant-guarded /api/institution/crm/* endpoints.
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Users,
  Download,
  Upload,
  UserPlus,
  Search,
  Filter,
  Phone,
  Mail,
  StickyNote,
  CalendarClock,
  AlertTriangle,
  ArrowRight,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

const STAGES = [
  "NEW_ENQUIRY", "CONTACTED", "QUALIFIED", "COUNSELLING_SCHEDULED", "COUNSELLING_COMPLETED",
  "APPLICATION_INITIATED", "APPLICATION_SUBMITTED", "ADMISSION_OFFERED", "ENROLLED", "LOST", "FOLLOW_UP_REQUIRED",
] as const

const STAGE_LABELS: Record<string, string> = {
  NEW_ENQUIRY: "New Enquiry", CONTACTED: "Contacted", QUALIFIED: "Qualified",
  COUNSELLING_SCHEDULED: "Counselling Scheduled", COUNSELLING_COMPLETED: "Counselling Completed",
  APPLICATION_INITIATED: "Application Initiated", APPLICATION_SUBMITTED: "Application Submitted",
  ADMISSION_OFFERED: "Admission Offered", ENROLLED: "Enrolled", LOST: "Lost", FOLLOW_UP_REQUIRED: "Follow-up Required",
}

const SOURCES = ["WEBSITE", "SOCIAL_MEDIA", "EDUCATION_FAIRS", "REFERRALS", "WALK_INS", "CAMPAIGNS", "EXTERNAL_PARTNERS", "MANUAL_ENTRY"] as const
const SOURCE_LABELS: Record<string, string> = {
  WEBSITE: "Website", SOCIAL_MEDIA: "Social Media", EDUCATION_FAIRS: "Education Fairs",
  REFERRALS: "Referrals", WALK_INS: "Walk-ins", CAMPAIGNS: "Campaigns",
  EXTERNAL_PARTNERS: "External Partners", MANUAL_ENTRY: "Manual Entry",
}

function stageBadgeClass(stage: string): string {
  switch (stage) {
    case "ENROLLED": return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
    case "ADMISSION_OFFERED": return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
    case "LOST": return "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
    case "FOLLOW_UP_REQUIRED": return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
    default: return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

type Lead = {
  id: string
  fullName: string
  email: string | null
  phone: string | null
  source: string
  stage: string
  assignedToUserId: string | null
  assignedTo?: { id: string; name: string } | null
  duplicateOfId: string | null
  lastContactedAt: string | null
  followUpAt: string | null
  lostReason?: string | null
  createdAt: string
}

type Summary = {
  totals: { all: number; activePipeline: number; converted: number; duplicatesFlagged: number; unassigned: number; followUpsDueNow: number; conversionRate: number | null }
  stageCounts: Record<string, number>
  sourceCounts: Record<string, number>
}

type StaffMember = { userId: string; name: string; email: string; roleKey: string }

export function CrmLeadsView() {
  const qc = useQueryClient()
  const [q, setQ] = React.useState("")
  const [stage, setStage] = React.useState("all")
  const [source, setSource] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [importOpen, setImportOpen] = React.useState(false)
  const [detailId, setDetailId] = React.useState<string | null>(null)

  const listQ = useQuery({
    queryKey: ["crm-leads", q, stage, source, page],
    queryFn: () =>
      fetchJson<{ leads: Lead[]; pagination: { page: number; total: number; totalPages: number }; scope: string }>(
        `/api/institution/crm/leads?page=${page}&pageSize=15&q=${encodeURIComponent(q)}&stage=${stage}&source=${source}`,
      ),
  })
  const summaryQ = useQuery({
    queryKey: ["crm-summary"],
    queryFn: () => fetchJson<Summary>("/api/institution/crm/summary"),
  })
  const staffQ = useQuery({
    queryKey: ["crm-staff"],
    queryFn: async () => {
      // workload endpoint doubles as the staff directory (tasks_manage holders)
      const res = await fetch("/api/institution/tasks/workload")
      if (!res.ok) return { workload: [] as StaffMember[] }
      return (await res.json()) as { workload: StaffMember[] }
    },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["crm-leads"] })
    void qc.invalidateQueries({ queryKey: ["crm-summary"] })
  }

  const canManageAll = listQ.data?.scope === "ALL"

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Education CRM</h1>
          <p className="text-sm text-muted-foreground">
            Student acquisition pipeline — enquiries, counselling, conversion.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="mr-1 h-4 w-4" /> Import CSV
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/institution/crm/leads/export" download>
              <Download className="mr-1 h-4 w-4" /> Export
            </a>
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <UserPlus className="mr-1 h-4 w-4" /> New Lead
          </Button>
        </div>
      </div>

      {/* Summary cards — real aggregates from the summary API */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total enquiries", value: summaryQ.data?.totals.all, icon: Users },
          { label: "Active pipeline", value: summaryQ.data?.totals.activePipeline },
          { label: "Converted", value: summaryQ.data?.totals.converted },
          { label: "Conversion rate", value: summaryQ.data?.totals.conversionRate != null ? `${summaryQ.data.totals.conversionRate}%` : null },
          { label: "Duplicates flagged", value: summaryQ.data?.totals.duplicatesFlagged, warn: (summaryQ.data?.totals.duplicatesFlagged ?? 0) > 0 },
          { label: "Follow-ups due", value: summaryQ.data?.totals.followUpsDueNow, warn: (summaryQ.data?.totals.followUpsDueNow ?? 0) > 0 },
        ].map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-1 pt-3 px-3">
              <CardDescription className="text-xs">{card.label}</CardDescription>
              <CardTitle className="text-xl">
                {summaryQ.isLoading ? <Skeleton className="h-6 w-10" /> : card.value ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3 pt-0">
              {card.warn ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-amber-600">
                  <AlertTriangle className="h-3 w-3" /> needs attention
                </span>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name, email or phone…"
              className="pl-8"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <Select value={stage} onValueChange={(v) => { setStage(v); setPage(1) }}>
            <SelectTrigger className="w-full sm:w-48"><Filter className="mr-1 h-3.5 w-3.5" /><SelectValue placeholder="Stage" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              {STAGES.map((s) => (
                <SelectItem key={s} value={s}>{STAGE_LABELS[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={source} onValueChange={(v) => { setSource(v); setPage(1) }}>
            <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Source" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              {SOURCES.map((s) => (
                <SelectItem key={s} value={s}>{SOURCE_LABELS[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Leads table */}
      <Card>
        <CardContent className="pt-2">
          {listQ.isLoading ? (
            <div className="space-y-2 py-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : listQ.isError ? (
            <div className="py-8 text-center text-sm text-rose-600">{String(listQ.error.message)}</div>
          ) : !listQ.data || listQ.data.leads.length === 0 ? (
            <div className="py-10 text-center">
              <Users className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium">No leads yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Create your first enquiry or import a CSV to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lead</TableHead>
                  <TableHead className="hidden md:table-cell">Source</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead className="hidden lg:table-cell">Assigned</TableHead>
                  <TableHead className="hidden xl:table-cell">Follow-up</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {listQ.data.leads.map((lead) => (
                  <TableRow key={lead.id} className={lead.duplicateOfId ? "bg-amber-50/50 dark:bg-amber-950/20" : undefined}>
                    <TableCell>
                      <button className="text-left" onClick={() => setDetailId(lead.id)}>
                        <div className="flex items-center gap-1.5 font-medium text-foreground hover:underline">
                          {lead.fullName}
                          {lead.duplicateOfId ? <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-400">dup</Badge> : null}
                        </div>
                        <div className="text-xs text-muted-foreground">{lead.email ?? lead.phone ?? "—"}</div>
                      </button>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{SOURCE_LABELS[lead.source] ?? lead.source}</TableCell>
                    <TableCell>
                      <Badge className={`text-[11px] ${stageBadgeClass(lead.stage)}`}>{STAGE_LABELS[lead.stage] ?? lead.stage}</Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-xs">{lead.assignedTo?.name ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                    <TableCell className="hidden xl:table-cell text-xs">
                      {lead.followUpAt ? new Date(lead.followUpAt).toLocaleDateString() : "—"}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => setDetailId(lead.id)}>Open</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {listQ.data && listQ.data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t pt-3">
              <span className="text-xs text-muted-foreground">Page {listQ.data.pagination.page} of {listQ.data.pagination.totalPages} ({listQ.data.pagination.total} leads)</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= listQ.data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <CreateLeadDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={invalidate} staff={staffQ.data?.workload ?? []} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={invalidate} />
      {detailId ? (
        <LeadDetailDialog
          leadId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={invalidate}
          canManageAll={canManageAll}
          staff={staffQ.data?.workload ?? []}
        />
      ) : null}
    </div>
  )
}

// ---- Create lead --------------------------------------------------------------

function CreateLeadDialog({ open, onOpenChange, onCreated, staff }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onCreated: () => void
  staff: StaffMember[]
}) {
  const [form, setForm] = React.useState({ fullName: "", email: "", phone: "", source: "MANUAL_ENTRY", assignedToUserId: "", followUpAt: "", followUpNote: "" })
  const [busy, setBusy] = React.useState(false)
  const [duplicates, setDuplicates] = React.useState<Array<{ fullName: string; email: string | null; stage: string; matchedOn: string }>>([])

  const submit = async () => {
    setBusy(true)
    setDuplicates([])
    try {
      const res = await fetch("/api/institution/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          email: form.email || undefined,
          phone: form.phone || undefined,
          source: form.source,
          assignedToUserId: form.assignedToUserId || undefined,
          followUpAt: form.followUpAt ? new Date(form.followUpAt).toISOString() : undefined,
          followUpNote: form.followUpNote || undefined,
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Create failed")
      if (body.duplicates?.length > 0) {
        setDuplicates(body.duplicates)
        toast.warning("Lead created — possible duplicate enquiry flagged")
      } else {
        toast.success("Lead created")
        setForm({ fullName: "", email: "", phone: "", source: "MANUAL_ENTRY", assignedToUserId: "", followUpAt: "", followUpNote: "" })
        onOpenChange(false)
        onCreated()
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Create failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); setDuplicates([]) }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New lead</DialogTitle>
          <DialogDescription>Existing enquiries with the same email/phone are flagged automatically — nothing is silently dropped.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="lead-name">Full name *</Label>
            <Input id="lead-name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="lead-email">Email</Label>
              <Input id="lead-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="lead-phone">Phone</Label>
              <Input id="lead-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91…" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Source</Label>
              <Select value={form.source} onValueChange={(v) => setForm({ ...form, source: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SOURCES.map((s) => <SelectItem key={s} value={s}>{SOURCE_LABELS[s]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Assign to</Label>
              <Select value={form.assignedToUserId} onValueChange={(v) => setForm({ ...form, assignedToUserId: v })}>
                <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unassigned</SelectItem>
                  {staff.map((s) => <SelectItem key={s.userId} value={s.userId}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="lead-followup">Follow-up at</Label>
              <Input id="lead-followup" type="datetime-local" value={form.followUpAt} onChange={(e) => setForm({ ...form, followUpAt: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="lead-note">Follow-up note</Label>
              <Input id="lead-note" value={form.followUpNote} onChange={(e) => setForm({ ...form, followUpNote: e.target.value })} />
            </div>
          </div>

          {duplicates.length > 0 ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs dark:border-amber-800 dark:bg-amber-950/40">
              <div className="font-semibold text-amber-700 dark:text-amber-300">Possible duplicate{duplicates.length > 1 ? "s" : ""} detected</div>
              <ul className="mt-1.5 space-y-1 text-amber-800 dark:text-amber-200">
                {duplicates.map((d, i) => (
                  <li key={i}>{d.fullName} ({d.matchedOn}) — current stage: {STAGE_LABELS[d.stage] ?? d.stage}</li>
                ))}
              </ul>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setDuplicates([]); onOpenChange(false); onCreated() }}>Keep anyway</Button>
              </div>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !form.fullName || (!form.email && !form.phone)}>
            {busy ? "Saving…" : "Create lead"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---- CSV import ----------------------------------------------------------------

function ImportDialog({ open, onOpenChange, onImported }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onImported: () => void
}) {
  const [file, setFile] = React.useState<File | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [result, setResult] = React.useState<{ created: number; duplicatesFlagged: number; skipped: number; validationErrors: Array<{ rowNum: number; field: string; message: string }> } | null>(null)

  const submit = async () => {
    if (!file) return
    setBusy(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await fetch("/api/institution/crm/leads/import", { method: "POST", body: fd })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Import failed")
      setResult(body)
      onImported()
      toast.success(`Imported ${body.created} leads (${body.duplicatesFlagged} flagged as duplicates)`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); setResult(null) }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import leads from CSV</DialogTitle>
          <DialogDescription>
            Required columns: <code className="text-xs">full_name</code> plus <code className="text-xs">email</code> and/or <code className="text-xs">phone</code>.
            Optional: <code className="text-xs">source</code>, <code className="text-xs">notes</code>. Max 500 rows per file.
          </DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="space-y-2 text-sm">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-emerald-50 p-2 dark:bg-emerald-950/40"><div className="text-lg font-bold text-emerald-700">{result.created}</div><div className="text-[11px] text-muted-foreground">created</div></div>
              <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-950/40"><div className="text-lg font-bold text-amber-700">{result.duplicatesFlagged}</div><div className="text-[11px] text-muted-foreground">duplicates flagged</div></div>
              <div className="rounded-lg bg-rose-50 p-2 dark:bg-rose-950/40"><div className="text-lg font-bold text-rose-700">{result.skipped}</div><div className="text-[11px] text-muted-foreground">skipped</div></div>
            </div>
            {result.validationErrors.length > 0 ? (
              <div className="max-h-40 overflow-y-auto rounded-lg border p-2 text-xs">
                {result.validationErrors.map((e, i) => (
                  <div key={i} className="text-rose-600">Row {e.rowNum} · {e.field}: {e.message}</div>
                ))}
              </div>
            ) : null}
            <DialogFooter>
              <Button onClick={() => { setResult(null); onOpenChange(false) }}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <Input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={submit} disabled={!file || busy}>{busy ? "Importing…" : "Import"}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ---- Lead detail ---------------------------------------------------------------

type Activity = { id: string; type: string; content: string | null; occurredAt: string; actor?: { name: string } | null }

function LeadDetailDialog({ leadId, onClose, onChanged, canManageAll, staff }: {
  leadId: string
  onClose: () => void
  onChanged: () => void
  canManageAll: boolean
  staff: StaffMember[]
}) {
  const qc = useQueryClient()
  const [note, setNote] = React.useState("")
  const [noteType, setNoteType] = React.useState("NOTE")
  const [nextStage, setNextStage] = React.useState("")
  const [lostReason, setLostReason] = React.useState("")
  const [assignTo, setAssignTo] = React.useState("")

  const detailQ = useQuery({
    queryKey: ["crm-lead", leadId],
    queryFn: () =>
      fetchJson<{ lead: Lead & { followUpNote?: string | null }; activities: Activity[]; tasks: Array<{ id: string; title: string; status: string }>; allowedTransitions?: string[] }>(
        `/api/institution/crm/leads/${leadId}`,
      ),
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["crm-lead", leadId] })
    onChanged()
  }

  const addNote = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/institution/crm/leads/${leadId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: noteType, content: note, markContacted: ["CALL", "EMAIL", "SMS", "MEETING", "WHATSAPP"].includes(noteType) }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || "Failed")
      return body
    },
    onSuccess: () => { setNote(""); invalidate(); toast.success("Activity recorded") },
    onError: (e: Error) => toast.error(e.message),
  })

  const changeStage = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/institution/crm/leads/${leadId}/stage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage, lostReason: nextStage === "LOST" ? lostReason || "Not specified" : undefined }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || "Failed")
      return body
    },
    onSuccess: () => { setNextStage(""); setLostReason(""); invalidate(); toast.success("Stage updated") },
    onError: (e: Error) => toast.error(e.message),
  })

  const assign = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/institution/crm/leads/${leadId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedToUserId: assignTo || null }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || "Failed")
      return body
    },
    onSuccess: () => { invalidate(); toast.success("Assignment updated") },
    onError: (e: Error) => toast.error(e.message),
  })

  const scheduleFollowUp = useMutation({
    mutationFn: async (days: number) => {
      const d = new Date()
      d.setDate(d.getDate() + days)
      const res = await fetch(`/api/institution/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followUpAt: d.toISOString() }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || "Failed")
      return body
    },
    onSuccess: () => { invalidate(); toast.success("Follow-up scheduled") },
    onError: (e: Error) => toast.error(e.message),
  })

  const lead = detailQ.data?.lead
  const transitions = (detailQ.data?.allowedTransitions ?? []) as string[]
  const stageOptions = transitions.length > 0
    ? transitions
    : detailQ.data
      ? [] // server decides; empty when the caller cannot transition
      : []

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {detailQ.isLoading || !detailQ.data || !lead ? (
          <div className="space-y-3 py-3">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {lead.fullName}
                <Badge className={`text-[11px] ${stageBadgeClass(lead.stage)}`}>{STAGE_LABELS[lead.stage] ?? lead.stage}</Badge>
                {lead.duplicateOfId ? <Badge variant="outline" className="text-amber-600 border-amber-400">possible duplicate</Badge> : null}
              </DialogTitle>
              <DialogDescription>
                {lead.email ? <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{lead.email}</span> : null}
                {lead.phone ? <span className="ml-3 inline-flex items-center gap-1"><Phone className="h-3 w-3" />{lead.phone}</span> : null}
                <span className="ml-3 text-muted-foreground">via {SOURCE_LABELS[lead.source] ?? lead.source}</span>
              </DialogDescription>
            </DialogHeader>

            <Tabs defaultValue="activities">
              <TabsList>
                <TabsTrigger value="activities">History</TabsTrigger>
                <TabsTrigger value="actions">Actions</TabsTrigger>
              </TabsList>

              <TabsContent value="activities" className="space-y-3">
                <div className="flex gap-2">
                  <Select value={noteType} onValueChange={setNoteType}>
                    <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["NOTE", "CALL", "EMAIL", "SMS", "MEETING", "WHATSAPP"].map((t) => (
                        <SelectItem key={t} value={t}>{t === "NOTE" ? "Internal note" : t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input placeholder="Log a call, note or follow-up…" value={note} onChange={(e) => setNote(e.target.value)} />
                  <Button size="sm" onClick={() => note && addNote.mutate()} disabled={!note || addNote.isPending}>
                    <StickyNote className="h-4 w-4" />
                  </Button>
                </div>
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {detailQ.data.activities.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">No activity recorded yet.</p>
                  ) : (
                    detailQ.data.activities.map((a) => (
                      <div key={a.id} className="rounded-lg border p-2 text-xs">
                        <div className="flex items-center justify-between">
                          <Badge variant="secondary" className="text-[10px]">{a.type.replaceAll("_", " ")}</Badge>
                          <span className="text-muted-foreground">{new Date(a.occurredAt).toLocaleString()}</span>
                        </div>
                        <p className="mt-1 text-foreground">{a.content}</p>
                        {a.actor ? <p className="mt-0.5 text-muted-foreground">— {a.actor.name}</p> : null}
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="actions" className="space-y-4">
                <div className="rounded-lg border p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-sm font-medium"><ArrowRight className="h-3.5 w-3.5" /> Change stage</div>
                  <div className="flex flex-wrap gap-2">
                    <Select value={nextStage} onValueChange={setNextStage}>
                      <SelectTrigger className="w-52"><SelectValue placeholder="Move to…" /></SelectTrigger>
                      <SelectContent>
                        {STAGES.filter((s) => stageOptions.includes(s) || stageOptions.length === 0).map((s) => (
                          <SelectItem key={s} value={s}>{STAGE_LABELS[s]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {nextStage === "LOST" ? (
                      <Input className="w-48" placeholder="Lost reason" value={lostReason} onChange={(e) => setLostReason(e.target.value)} />
                    ) : null}
                    <Button size="sm" onClick={() => nextStage && changeStage.mutate()} disabled={!nextStage || changeStage.isPending}>
                      Apply
                    </Button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">Only allowed lifecycle transitions are accepted by the server.</p>
                </div>

                {canManageAll ? (
                  <div className="rounded-lg border p-3">
                    <div className="mb-2 flex items-center gap-1.5 text-sm font-medium"><UserPlus className="h-3.5 w-3.5" /> Assign counsellor</div>
                    <div className="flex gap-2">
                      <Select value={assignTo} onValueChange={setAssignTo}>
                        <SelectTrigger className="w-52"><SelectValue placeholder={lead.assignedTo?.name ?? "Unassigned"} /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">Unassigned</SelectItem>
                          {staff.map((s) => <SelectItem key={s.userId} value={s.userId}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button size="sm" onClick={() => assign.mutate()} disabled={assign.isPending}>Save</Button>
                    </div>
                  </div>
                ) : null}

                <div className="rounded-lg border p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-sm font-medium"><CalendarClock className="h-3.5 w-3.5" /> Follow-up</div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => scheduleFollowUp.mutate(1)} disabled={scheduleFollowUp.isPending}>Tomorrow</Button>
                    <Button size="sm" variant="outline" onClick={() => scheduleFollowUp.mutate(3)} disabled={scheduleFollowUp.isPending}>In 3 days</Button>
                    <Button size="sm" variant="outline" onClick={() => scheduleFollowUp.mutate(7)} disabled={scheduleFollowUp.isPending}>In a week</Button>
                    {lead.followUpAt ? (
                      <span className="text-xs text-muted-foreground">Currently: {new Date(lead.followUpAt).toLocaleString()}</span>
                    ) : null}
                  </div>
                </div>

                {detailQ.data.tasks.length > 0 ? (
                  <div className="rounded-lg border p-3">
                    <div className="mb-2 text-sm font-medium">Linked tasks</div>
                    <ul className="space-y-1 text-xs">
                      {detailQ.data.tasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between">
                          <span>{t.title}</span>
                          <Badge variant="secondary" className="text-[10px]">{t.status}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </TabsContent>
            </Tabs>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
