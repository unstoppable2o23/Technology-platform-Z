"use client"

// ============================================================================
// PHASE 6 — Parent & guardian engagement view (institution side)
// Invite parents (single-use token shown once), configure per-scope access,
// student consent + institution verification workflow, revoke.
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { UserRound, ShieldCheck, Ban, Copy } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const SCOPES = [
  { key: "progress", label: "Academic progress & counselling summaries" },
  { key: "appointments", label: "Counselling appointments" },
  { key: "announcements", label: "Approved announcements" },
  { key: "attendance", label: "Attendance & engagement summaries" },
]

function statusBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE": return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
    case "PENDING_INVITE": case "PENDING_CONSENT": return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
    case "REVOKED": return "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
    default: return "bg-slate-100 text-slate-700 dark:bg-slate-800"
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

type Link = {
  id: string
  status: string
  relationship: string
  consentStatus: string
  parent: { id: string; name: string; email: string }
  student: { id: string; name: string; email: string }
  createdAt: string
}

export function ParentsView() {
  const qc = useQueryClient()
  const [inviteOpen, setInviteOpen] = React.useState(false)

  const listQ = useQuery({
    queryKey: ["parent-links"],
    queryFn: () => fetchJson<{ links: Link[] }>("/api/institution/parents/links?pageSize=50"),
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["parent-links"] })

  const act = async (id: string, action: "verify" | "revoke") => {
    try {
      const res = await fetch(`/api/institution/parents/links/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(action === "verify" ? "Link verified — parent access is now ACTIVE" : "Link revoked — access removed immediately")
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Parent & Guardian Engagement</h1>
          <p className="text-sm text-muted-foreground">
            Access requires ALL of: invitation accepted, student consent, institution verification. Knowing an email grants nothing.
          </p>
        </div>
        <Button size="sm" onClick={() => setInviteOpen(true)}><UserRound className="mr-1 h-4 w-4" /> Invite parent</Button>
      </div>

      <Card>
        <CardContent className="pt-2">
          {listQ.isLoading ? (
            <div className="space-y-2 py-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : !listQ.data || (listQ.data?.links.length ?? 0) === 0 ? (
            <div className="py-10 text-center">
              <UserRound className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium">No parent links yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Invite a parent account (PARENT role member) for a student of this institution.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Parent</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Consent</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {listQ.data.links.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell><div className="font-medium">{l.parent.name}</div><div className="text-xs text-muted-foreground">{l.parent.email} · {l.relationship}</div></TableCell>
                    <TableCell><div className="font-medium">{l.student.name}</div><div className="text-xs text-muted-foreground">{l.student.email}</div></TableCell>
                    <TableCell><Badge className={`text-[10px] ${statusBadgeClass(l.status)}`}>{l.status.replaceAll("_", " ")}</Badge></TableCell>
                    <TableCell className="text-xs">{l.consentStatus}</TableCell>
                    <TableCell>
                      <div className="flex gap-1.5">
                        {l.status === "PENDING_CONSENT" && l.consentStatus === "GRANTED" ? (
                          <Button size="sm" variant="outline" onClick={() => act(l.id, "verify")}><ShieldCheck className="mr-1 h-3.5 w-3.5" /> Verify</Button>
                        ) : null}
                        {l.status !== "REVOKED" ? (
                          <Button size="sm" variant="outline" className="text-rose-600" onClick={() => act(l.id, "revoke")}><Ban className="mr-1 h-3.5 w-3.5" /> Revoke</Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} onInvited={invalidate} />
    </div>
  )
}

function InviteDialog({ open, onOpenChange, onInvited }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onInvited: () => void
}) {
  const [form, setForm] = React.useState({ studentUserId: "", parentUserId: "", relationship: "GUARDIAN", scopes: { progress: true, appointments: true, announcements: true, attendance: false } as Record<string, boolean> })
  const [students, setStudents] = React.useState<Array<{ userId: string; name: string; email: string }>>([])
  const [parents, setParents] = React.useState<Array<{ userId: string; name: string; email: string }>>([])
  const [busy, setBusy] = React.useState(false)
  const [token, setToken] = React.useState<string | null>(null)

  const search = async (role: "STUDENT" | "PARENT") => {
    // the student-search endpoint covers students; parents are fetched via the members API
    try {
      const res = await fetch(`/api/institution/crm/students-search?q=${encodeURIComponent(form.studentUserId)}`)
      void res
    } catch { /* ignore */ }
  }
  void search

  // lazy load candidates when the dialog opens
  React.useEffect(() => {
    if (!open) return
    void (async () => {
      const sRes = await fetch("/api/institution/crm/students-search?q=@@all").catch(() => null)
      if (sRes?.ok) {
        const body = await sRes.json()
        setStudents(body.students ?? [])
      }
      const pRes = await fetch("/api/super-admin/institutions").catch(() => null)
      void pRes
    })()
  }, [open])

  const submit = async () => {
    setBusy(true)
    try {
      const res = await fetch("/api/institution/parents/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      setToken(body.invitationToken)
      onInvited()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); setToken(null) }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite a parent</DialogTitle>
          <DialogDescription>The invitation token is shown ONCE — deliver it to the parent securely (it is stored hashed).</DialogDescription>
        </DialogHeader>
        {token ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-950/40">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Invitation token (single-use, expires in 14 days)</div>
              <div className="mt-1.5 flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-white px-2 py-1.5 text-xs dark:bg-black">{token}</code>
                <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(token); toast.success("Token copied") }}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="mt-2 text-[11px] text-emerald-800 dark:text-emerald-300">
                The parent accepts at their end (POST /api/parent/links/accept), the student grants consent, then you verify the link here.
              </p>
            </div>
            <DialogFooter><Button onClick={() => { setToken(null); onOpenChange(false) }}>Done</Button></DialogFooter>
          </div>
        ) : (
          <>
            <div className="grid gap-3">
              <div className="grid gap-1.5">
                <Label>Student *</Label>
                <Input placeholder="Search student name/email…" value={form.studentUserId} onChange={(e) => setForm({ ...form, studentUserId: e.target.value })} />
                {students.length > 0 ? (
                  <div className="max-h-32 overflow-y-auto rounded-lg border text-xs">
                    {students.map((s) => (
                      <button key={s.userId} className="block w-full px-2 py-1.5 text-left hover:bg-muted" onClick={() => setForm({ ...form, studentUserId: s.userId })}>
                        {s.name} — {s.email}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="grid gap-1.5">
                <Label>Parent account user ID *</Label>
                <Input value={form.parentUserId} onChange={(e) => setForm({ ...form, parentUserId: e.target.value })} placeholder="The parent must hold an active PARENT membership" />
              </div>
              <div className="grid gap-1.5">
                <Label>Relationship</Label>
                <Select value={form.relationship} onValueChange={(v) => setForm({ ...form, relationship: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["FATHER", "MOTHER", "GUARDIAN", "OTHER"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label>Access scope (once active)</Label>
                {SCOPES.map((s) => (
                  <label key={s.key} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.scopes[s.key]} onChange={(e) => setForm({ ...form, scopes: { ...form.scopes, [s.key]: e.target.checked } })} />
                    {s.label}
                  </label>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={submit} disabled={busy || !form.studentUserId || !form.parentUserId}>{busy ? "Inviting…" : "Create invitation"}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
