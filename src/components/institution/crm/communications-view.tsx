"use client"

// ============================================================================
// PHASE 6 — Communication centre view
// Compose (channel × audience × recipients), scheduled sends, HONEST status
// display (NO_PROVIDER_CONFIGURED is never shown as sent), provider banner,
// history with per-recipient delivery detail.
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { MessageSquare, Send, Info, RefreshCw } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

const CHANNELS = [
  { key: "EMAIL", label: "Email" },
  { key: "SMS", label: "SMS" },
  { key: "IN_PLATFORM", label: "In-platform notification" },
  { key: "ANNOUNCEMENT_STUDENT", label: "Student announcement" },
  { key: "ANNOUNCEMENT_PARENT", label: "Parent announcement" },
]
const AUDIENCES = ["STUDENT", "PARENT", "LEAD", "STAFF", "APPLICATION", "APPOINTMENT"]

function statusBadgeClass(status: string): string {
  switch (status) {
    case "SENT": return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
    case "SCHEDULED": return "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
    case "FAILED": return "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
    case "NO_PROVIDER_CONFIGURED": return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
    case "CANCELLED": return "bg-slate-100 text-slate-500 dark:bg-slate-800"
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

type Record = {
  id: string
  channel: string
  audienceType: string
  subject: string | null
  body: string
  status: string
  recipientCount: number
  deliveryLog: string | null
  provider: string | null
  scheduledFor: string | null
  sentAt: string | null
  createdBy?: { name: string } | null
  createdAt: string
}

export function CommunicationsView() {
  const qc = useQueryClient()
  const [composeOpen, setComposeOpen] = React.useState(false)
  const [detail, setDetail] = React.useState<Record | null>(null)
  const [page, setPage] = React.useState(1)

  const listQ = useQuery({
    queryKey: ["comms", page],
    queryFn: () =>
      fetchJson<{ records: Record[]; pagination: { page: number; total: number; totalPages: number }; providers: Array<{ channel: string; configured: boolean; provider: string | null; hint: string }> }>(
        `/api/institution/communications?page=${page}&pageSize=15`,
      ),
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["comms"] })

  const runSweeps = async () => {
    try {
      const res = await fetch("/api/institution/communications/run-sweeps", { method: "POST" })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(`Sweep done — ${body.dispatched.length} scheduled dispatched, ${body.reminders.length} appointment reminders checked`)
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  const emailProvider = listQ.data?.providers.find((p) => p.channel === "EMAIL")
  const smsProvider = listQ.data?.providers.find((p) => p.channel === "SMS")

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Communication Centre</h1>
          <p className="text-sm text-muted-foreground">Email, SMS, announcements and in-platform notifications — statuses are always honest.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={runSweeps}><RefreshCw className="mr-1 h-4 w-4" /> Run sweeps</Button>
          <Button size="sm" onClick={() => setComposeOpen(true)}><Send className="mr-1 h-4 w-4" /> Compose</Button>
        </div>
      </div>

      {/* Provider reality banner */}
      <Card>
        <CardContent className="flex flex-col gap-2 pt-4 text-xs sm:flex-row sm:items-center">
          <Info className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="flex-1 space-y-1">
            <div>
              <Badge className={`mr-1.5 text-[10px] ${emailProvider?.configured ? statusBadgeClass("SENT") : statusBadgeClass("NO_PROVIDER_CONFIGURED")}`}>Email {emailProvider?.configured ? `via ${emailProvider.provider}` : "not configured"}</Badge>
              <Badge className={`text-[10px] ${smsProvider?.configured ? statusBadgeClass("SENT") : statusBadgeClass("NO_PROVIDER_CONFIGURED")}`}>SMS {smsProvider?.configured ? `via ${smsProvider.provider}` : "not configured"}</Badge>
            </div>
            <p className="text-muted-foreground">
              Messages on channels without a configured provider are recorded with status NO_PROVIDER_CONFIGURED — they are never shown as sent. In-platform notifications deliver through the institution feed.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-2">
          {listQ.isLoading ? (
            <div className="space-y-2 py-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : !listQ.data || (listQ.data?.records.length ?? 0) === 0 ? (
            <div className="py-10 text-center">
              <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium">No communications yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Compose the first message or announcement.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Message</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Recipients</TableHead>
                  <TableHead className="hidden lg:table-cell">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listQ.data.records.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <button className="text-left hover:underline" onClick={() => setDetail(r)}>
                        <div className="font-medium">{r.subject ?? r.body.slice(0, 50)}</div>
                        <div className="text-xs text-muted-foreground">{r.audienceType.replaceAll("_", " ")}</div>
                      </button>
                    </TableCell>
                    <TableCell className="text-xs">{r.channel.replaceAll("_", " ")}</TableCell>
                    <TableCell><Badge className={`text-[10px] ${statusBadgeClass(r.status)}`}>{r.status.replaceAll("_", " ")}</Badge></TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{r.recipientCount}</TableCell>
                    <TableCell className="hidden lg:table-cell text-xs">{new Date(r.createdAt).toLocaleString()}</TableCell>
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

      <ComposeDialog open={composeOpen} onOpenChange={setComposeOpen} onSent={invalidate} />
      <DetailDialog record={detail} onClose={() => { setDetail(null); invalidate() }} />
    </div>
  )
}

function ComposeDialog({ open, onOpenChange, onSent }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSent: () => void
}) {
  const [form, setForm] = React.useState({
    channel: "IN_PLATFORM",
    audienceType: "STUDENT",
    subject: "",
    body: "",
    recipientsText: "",
    scheduledFor: "",
  })
  const [busy, setBusy] = React.useState(false)

  const submit = async () => {
    const recipients = form.recipientsText
      .split(/[;\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label) => ({ label }))
    if (recipients.length === 0) {
      toast.error("Add at least one recipient (name or email)")
      return
    }
    setBusy(true)
    try {
      const res = await fetch("/api/institution/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: form.channel,
          audienceType: form.audienceType,
          subject: form.subject || undefined,
          body: form.body,
          recipients,
          scheduledFor: form.scheduledFor ? new Date(form.scheduledFor).toISOString() : undefined,
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      if (body.status === "NO_PROVIDER_CONFIGURED") {
        toast.warning("Recorded — no provider configured, the message was NOT sent")
      } else if (body.status === "SCHEDULED") {
        toast.success("Communication scheduled")
      } else {
        toast.success(body.deliveryNote || "Delivered in-platform")
      }
      onSent()
      onOpenChange(false)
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
          <DialogTitle>Compose communication</DialogTitle>
          <DialogDescription>Phase 4 branding is snapshotted with every message.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label>Channel</Label>
              <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CHANNELS.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5"><Label>Audience</Label>
              <Select value={form.audienceType} onValueChange={(v) => setForm({ ...form, audienceType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{AUDIENCES.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5"><Label>Subject</Label><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label>Message *</Label><Textarea rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></div>
          <div className="grid gap-1.5">
            <Label>Recipients (names/emails, one per line) *</Label>
            <Textarea rows={3} value={form.recipientsText} onChange={(e) => setForm({ ...form, recipientsText: e.target.value })} placeholder={"student@example.com\ncounsellor@example.com"} />
            <p className="text-[11px] text-muted-foreground">Recipient accounts are verified against this institution server-side; unknown accounts are rejected.</p>
          </div>
          <div className="grid gap-1.5"><Label>Schedule for (optional)</Label><Input type="datetime-local" value={form.scheduledFor} onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !form.body}>{busy ? "Preparing…" : "Prepare"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DetailDialog({ record, onClose }: { record: Record | null; onClose: () => void }) {
  if (!record) return null
  let delivery: { note?: string; perRecipient?: Array<{ label: string; status: string }> } = {}
  try {
    delivery = record.deliveryLog ? JSON.parse(record.deliveryLog) : {}
  } catch { /* ignore */ }

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{record.subject ?? "Communication"}</DialogTitle>
          <DialogDescription>
            {record.channel.replaceAll("_", " ")} · {record.audienceType.replaceAll("_", " ")} · {record.recipientCount} recipients
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <Badge className={`text-[10px] ${statusBadgeClass(record.status)}`}>{record.status.replaceAll("_", " ")}</Badge>
            {record.provider ? <span className="text-xs text-muted-foreground">via {record.provider}</span> : null}
            {record.sentAt ? <span className="text-xs text-muted-foreground">{new Date(record.sentAt).toLocaleString()}</span> : null}
            {record.scheduledFor ? <span className="text-xs text-muted-foreground">scheduled {new Date(record.scheduledFor).toLocaleString()}</span> : null}
          </div>
          <div className="whitespace-pre-wrap rounded-lg border p-3 text-xs">{record.body}</div>
          {delivery.note ? <p className="text-xs text-muted-foreground">{delivery.note}</p> : null}
          {delivery.perRecipient?.length ? (
            <div className="rounded-lg border p-2 text-xs">
              <div className="mb-1 font-medium">Per-recipient delivery</div>
              {delivery.perRecipient.slice(0, 20).map((r, i) => (
                <div key={i} className="flex justify-between"><span>{r.label}</span><span>{r.status}</span></div>
              ))}
            </div>
          ) : null}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
