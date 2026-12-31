"use client"

// ============================================================================
// PHASE 6 — Admissions management view
// Application list/register, detail drawer with append-only timeline,
// document upload/verification, server-gated decision transitions.
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  ClipboardList,
  FileUp,
  Search,
  ShieldCheck,
  FileCheck,
  FileX,
  History,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const STATUSES = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "APPROVED", "REJECTED", "OFFERED", "ACCEPTED", "ENROLLED", "WITHDRAWN"] as const
const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft", SUBMITTED: "Submitted", UNDER_REVIEW: "Under Review", DOCUMENTS_REQUIRED: "Documents Required",
  APPROVED: "Approved", REJECTED: "Rejected", OFFERED: "Offered", ACCEPTED: "Accepted", ENROLLED: "Enrolled", WITHDRAWN: "Withdrawn",
}
const DECISIONS = ["APPROVED", "REJECTED", "OFFERED"]

function statusBadgeClass(status: string): string {
  switch (status) {
    case "ENROLLED": return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
    case "APPROVED": case "OFFERED": case "ACCEPTED": return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
    case "REJECTED": case "WITHDRAWN": return "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
    case "DOCUMENTS_REQUIRED": return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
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

type Application = {
  id: string
  applicationNumber: string
  applicantName: string
  applicantEmail: string | null
  programmeInterest: string | null
  status: string
  counsellor?: { id: string; name: string } | null
  createdAt: string
}

export function AdmissionsView() {
  const qc = useQueryClient()
  const [q, setQ] = React.useState("")
  const [status, setStatus] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [detailId, setDetailId] = React.useState<string | null>(null)

  const listQ = useQuery({
    queryKey: ["admissions", q, status, page],
    queryFn: () =>
      fetchJson<{ applications: Application[]; pagination: { page: number; total: number; totalPages: number }; scope: string }>(
        `/api/institution/admissions/applications?page=${page}&pageSize=15&q=${encodeURIComponent(q)}&status=${status}`,
      ),
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["admissions"] })
  const canDecide = listQ.data?.scope === "ALL"

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admission Management</h1>
          <p className="text-sm text-muted-foreground">
            Applications, document verification and admission decisions — decisions are permission-gated on the server.
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <ClipboardList className="mr-1 h-4 w-4" /> Register application
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 pt-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search applicant, number or email…" className="pl-8" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
          </div>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
            <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-2">
          {listQ.isLoading ? (
            <div className="space-y-2 py-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : listQ.isError ? (
            <div className="py-8 text-center text-sm text-rose-600">{String(listQ.error.message)}</div>
          ) : !listQ.data || listQ.data.applications.length === 0 ? (
            <div className="py-10 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium">No applications</p>
              <p className="mt-1 text-xs text-muted-foreground">Register the first application to start the admission pipeline.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Application</TableHead>
                  <TableHead className="hidden md:table-cell">Programme</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Counsellor</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {listQ.data.applications.map((app) => (
                  <TableRow key={app.id}>
                    <TableCell>
                      <button className="text-left" onClick={() => setDetailId(app.id)}>
                        <div className="font-medium hover:underline">{app.applicantName}</div>
                        <div className="text-xs text-muted-foreground">{app.applicationNumber}</div>
                      </button>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{app.programmeInterest ?? "—"}</TableCell>
                    <TableCell><Badge className={`text-[11px] ${statusBadgeClass(app.status)}`}>{STATUS_LABELS[app.status] ?? app.status}</Badge></TableCell>
                    <TableCell className="hidden lg:table-cell text-xs">{app.counsellor?.name ?? "—"}</TableCell>
                    <TableCell><Button variant="ghost" size="sm" onClick={() => setDetailId(app.id)}>Open</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {listQ.data && listQ.data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t pt-3">
              <span className="text-xs text-muted-foreground">Page {listQ.data.pagination.page} of {listQ.data.pagination.totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page >= listQ.data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <CreateApplicationDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={invalidate} />
      {detailId ? <ApplicationDetailDialog id={detailId} canDecide={canDecide} onClose={() => setDetailId(null)} onChanged={invalidate} /> : null}
    </div>
  )
}

function CreateApplicationDialog({ open, onOpenChange, onCreated }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onCreated: () => void
}) {
  const [form, setForm] = React.useState({ applicantName: "", applicantEmail: "", applicantPhone: "", programmeInterest: "", intakeTerm: "", submitNow: true })
  const [busy, setBusy] = React.useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      const res = await fetch("/api/institution/admissions/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          applicantEmail: form.applicantEmail || undefined,
          applicantPhone: form.applicantPhone || undefined,
          intakeTerm: form.intakeTerm || undefined,
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(`Application ${body.application.applicationNumber} registered`)
      onCreated()
      onOpenChange(false)
      setForm({ applicantName: "", applicantEmail: "", applicantPhone: "", programmeInterest: "", intakeTerm: "", submitNow: true })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Register admission application</DialogTitle>
          <DialogDescription>An application number (APP-YYYY-NNNNNN) is assigned automatically.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Applicant name *</Label>
            <Input value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.applicantEmail} onChange={(e) => setForm({ ...form, applicantEmail: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Phone</Label>
              <Input value={form.applicantPhone} onChange={(e) => setForm({ ...form, applicantPhone: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Programme interest</Label>
              <Input value={form.programmeInterest} onChange={(e) => setForm({ ...form, programmeInterest: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Intake term</Label>
              <Input value={form.intakeTerm} onChange={(e) => setForm({ ...form, intakeTerm: e.target.value })} placeholder="Fall 2027" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.submitNow} onChange={(e) => setForm({ ...form, submitNow: e.target.checked })} />
            Submit immediately (starts the review workflow)
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !form.applicantName}>{busy ? "Saving…" : "Register"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type Doc = {
  id: string
  category: string
  title: string
  fileName: string
  sizeKb: number
  version: number
  verificationStatus: string
  rejectionReason: string | null
  createdAt: string
}

function ApplicationDetailDialog({ id, canDecide, onClose, onChanged }: {
  id: string
  canDecide: boolean
  onClose: () => void
  onChanged: () => void
}) {
  const qc = useQueryClient()
  const [newStatus, setNewStatus] = React.useState("")
  const [decisionNote, setDecisionNote] = React.useState("")
  const [withdrawReason, setWithdrawReason] = React.useState("")
  const [docCategory, setDocCategory] = React.useState("IDENTITY")
  const [docTitle, setDocTitle] = React.useState("")
  const [docFile, setDocFile] = React.useState<File | null>(null)
  const [rejectReason, setRejectReason] = React.useState("")

  const detailQ = useQuery({
    queryKey: ["admission-app", id],
    queryFn: () =>
      fetchJson<{
        application: Application & { decisionNote?: string | null; decidedAt?: string | null; offerLetterDocumentId?: string | null }
        events: Array<{ id: string; eventType: string; fromStatus: string | null; toStatus: string | null; description: string | null; createdAt: string; actor?: { name: string } | null }>
        documents: Doc[]
        allowedTransitions: string[]
        categories: Array<{ key: string; label: string }>
      }>(`/api/institution/admissions/applications/${id}`),
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["admission-app", id] })
    onChanged()
  }

  const transition = async () => {
    try {
      const res = await fetch(`/api/institution/admissions/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          decisionNote: decisionNote || undefined,
          withdrawnReason: newStatus === "WITHDRAWN" ? withdrawReason || "Withdrawn" : undefined,
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(`Status updated to ${STATUS_LABELS[newStatus] ?? newStatus}`)
      setNewStatus(""); setDecisionNote(""); setWithdrawReason("")
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  const uploadDoc = async () => {
    if (!docFile) return
    try {
      const fd = new FormData()
      fd.append("file", docFile)
      fd.append("category", docCategory)
      fd.append("title", docTitle || docFile.name)
      const res = await fetch(`/api/institution/admissions/applications/${id}/documents`, { method: "POST", body: fd })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Upload failed")
      toast.success("Document uploaded")
      setDocFile(null); setDocTitle("")
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    }
  }

  const verifyDoc = async (docId: string, verdict: "VERIFIED" | "REJECTED") => {
    if (verdict === "REJECTED" && !rejectReason) {
      toast.error("A rejection reason is required")
      return
    }
    try {
      const res = await fetch(`/api/institution/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationStatus: verdict, rejectionReason: verdict === "REJECTED" ? rejectReason : undefined }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(verdict === "VERIFIED" ? "Document verified" : "Document rejected")
      setRejectReason("")
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  const app = detailQ.data?.application

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {detailQ.isLoading || !detailQ.data || !app ? (
          <div className="space-y-3 py-3"><Skeleton className="h-6 w-44" /><Skeleton className="h-32 w-full" /></div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {app.applicantName}
                <Badge className={`text-[11px] ${statusBadgeClass(app.status)}`}>{STATUS_LABELS[app.status] ?? app.status}</Badge>
              </DialogTitle>
              <DialogDescription>{app.applicationNumber} · {app.programmeInterest ?? "No programme recorded"} · {app.applicantEmail ?? "no email"}</DialogDescription>
            </DialogHeader>

            <Tabs defaultValue="timeline">
              <TabsList>
                <TabsTrigger value="timeline">Timeline</TabsTrigger>
                <TabsTrigger value="documents">Documents</TabsTrigger>
                <TabsTrigger value="status">Status</TabsTrigger>
              </TabsList>

              <TabsContent value="timeline" className="max-h-64 space-y-2 overflow-y-auto">
                {detailQ.data.events.map((ev) => (
                  <div key={ev.id} className="flex gap-2 rounded-lg border p-2 text-xs">
                    <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <div>
                      <div className="font-medium">{ev.eventType.replaceAll("_", " ")}{ev.toStatus ? ` → ${STATUS_LABELS[ev.toStatus] ?? ev.toStatus}` : ""}</div>
                      <div className="text-muted-foreground">{ev.description}</div>
                      <div className="text-[10px] text-muted-foreground">{new Date(ev.createdAt).toLocaleString()}{ev.actor ? ` · ${ev.actor.name}` : ""}</div>
                    </div>
                  </div>
                ))}
              </TabsContent>

              <TabsContent value="documents" className="space-y-3">
                <div className="rounded-lg border p-3">
                  <div className="mb-2 text-sm font-medium">Upload document</div>
                  <div className="flex flex-wrap gap-2">
                    <Select value={docCategory} onValueChange={setDocCategory}>
                      <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {detailQ.data.categories.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input className="w-44" placeholder="Title" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
                    <Input type="file" className="w-56" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} />
                    <Button size="sm" onClick={uploadDoc} disabled={!docFile}><FileUp className="mr-1 h-3.5 w-3.5" />Upload</Button>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">PDF/JPEG/PNG/WebP/Office up to 10 MB · stored privately, downloads are permission-checked and logged.</p>
                </div>
                <div className="space-y-2">
                  {detailQ.data.documents.length === 0 ? (
                    <p className="py-3 text-center text-xs text-muted-foreground">No documents uploaded yet.</p>
                  ) : (
                    detailQ.data.documents.map((d) => (
                      <div key={d.id} className="rounded-lg border p-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-medium">
                            {d.verificationStatus === "VERIFIED" ? <FileCheck className="h-3.5 w-3.5 text-emerald-600" /> : d.verificationStatus === "REJECTED" ? <FileX className="h-3.5 w-3.5 text-rose-600" /> : <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" />}
                            {d.title} <span className="text-muted-foreground">v{d.version} · {(d.sizeKb / 1024).toFixed(2)} MB</span>
                          </div>
                          <Badge variant="secondary" className="text-[10px]">{d.verificationStatus}</Badge>
                        </div>
                        {d.rejectionReason ? <p className="mt-1 text-rose-600">Rejected: {d.rejectionReason}</p> : null}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <a href={`/api/institution/documents/${d.id}/download`} target="_blank" rel="noreferrer" className="text-[11px] text-emerald-700 hover:underline dark:text-emerald-400">Download</a>
                          {d.verificationStatus === "PENDING" ? (
                            <>
                              <Button size="sm" variant="outline" onClick={() => verifyDoc(d.id, "VERIFIED")}>Verify</Button>
                              <Input className="h-7 w-40 text-[11px]" placeholder="Rejection reason" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                              <Button size="sm" variant="outline" className="text-rose-600" onClick={() => verifyDoc(d.id, "REJECTED")}>Reject</Button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="status" className="space-y-3">
                <div className="rounded-lg border p-3">
                  <div className="mb-2 text-sm font-medium">Change status</div>
                  <div className="flex flex-wrap gap-2">
                    <Select value={newStatus} onValueChange={setNewStatus}>
                      <SelectTrigger className="w-48"><SelectValue placeholder="Move to…" /></SelectTrigger>
                      <SelectContent>
                        {(detailQ.data.allowedTransitions ?? []).map((s) => (
                          <SelectItem key={s} value={s}>
                            {STATUS_LABELS[s] ?? s}{DECISIONS.includes(s) && !canDecide ? " (manager only)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {newStatus === "WITHDRAWN" ? (
                      <Input className="w-48" placeholder="Withdrawal reason" value={withdrawReason} onChange={(e) => setWithdrawReason(e.target.value)} />
                    ) : null}
                    {DECISIONS.includes(newStatus) ? (
                      <Input className="w-48" placeholder="Decision note" value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} />
                    ) : null}
                    <Button size="sm" onClick={transition} disabled={!newStatus}>Apply</Button>
                  </div>
                  {!canDecide ? (
                    <p className="mt-2 text-[11px] text-amber-600">Approve / Reject / Offer decisions require the admissions manager role — enforced on the server.</p>
                  ) : null}
                </div>
                {app.decidedAt ? (
                  <div className="rounded-lg border p-3 text-xs">
                    <div className="font-medium">Last decision</div>
                    <div className="text-muted-foreground">{app.decisionNote ?? "—"} · {new Date(app.decidedAt).toLocaleString()}</div>
                  </div>
                ) : null}
              </TabsContent>
            </Tabs>

            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Close</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
