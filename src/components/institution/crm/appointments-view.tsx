"use client"

// ============================================================================
// PHASE 6 — Counselling appointments view (day/week/month calendar)
// Booking (conflict-checked server-side), status actions, reschedule,
// session notes. Students book via the main app API with the same guard.
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

const STATUS_LABELS: Record<string, string> = {
  REQUESTED: "Requested", CONFIRMED: "Confirmed", COMPLETED: "Completed",
  CANCELLED: "Cancelled", NO_SHOW: "No Show", RESCHEDULED: "Rescheduled",
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "CONFIRMED": return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
    case "REQUESTED": return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
    case "CANCELLED": case "NO_SHOW": return "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
    case "COMPLETED": return "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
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

type Appointment = {
  id: string
  title: string
  purpose: string | null
  scheduledStart: string
  scheduledEnd: string
  status: string
  meetingMode: string
  counsellor: { id: string; name: string }
  student?: { id: string; name: string } | null
  followUpAt: string | null
}

export function AppointmentsView() {
  const qc = useQueryClient()
  const [view, setView] = React.useState("week")
  const [cursor, setCursor] = React.useState(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  })
  const [bookOpen, setBookOpen] = React.useState(false)
  const [detailId, setDetailId] = React.useState<string | null>(null)

  const listQ = useQuery({
    queryKey: ["appointments", view, cursor.toISOString()],
    queryFn: () =>
      fetchJson<{ appointments: Appointment[]; window: { from: string; to: string }; canSeeAll: boolean }>(
        `/api/institution/appointments?view=${view}&date=${cursor.toISOString()}`,
      ),
  })
  const staffQ = useQuery({
    queryKey: ["crm-staff"],
    queryFn: async () => {
      const res = await fetch("/api/institution/tasks/workload")
      if (!res.ok) return { workload: [] as Array<{ userId: string; name: string }> }
      return (await res.json()) as { workload: Array<{ userId: string; name: string }> }
    },
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["appointments"] })

  const shift = (dir: number) => {
    const d = new Date(cursor)
    if (view === "day") d.setDate(d.getDate() + dir)
    else if (view === "week") d.setDate(d.getDate() + 7 * dir)
    else d.setMonth(d.getMonth() + dir)
    setCursor(d)
  }

  const appts = listQ.data?.appointments ?? []
  const window = listQ.data?.window

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Counselling Appointments</h1>
          <p className="text-sm text-muted-foreground">Scheduling with conflict prevention — overlapping bookings are rejected server-side.</p>
        </div>
        <Button size="sm" onClick={() => setBookOpen(true)}><Plus className="mr-1 h-4 w-4" /> Book appointment</Button>
      </div>

      <div className="flex items-center justify-between">
        <Tabs value={view} onValueChange={setView}>
          <TabsList>
            <TabsTrigger value="day">Day</TabsTrigger>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="month">Month</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="min-w-40 text-center text-sm font-medium">
            {view === "month"
              ? cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })
              : window ? `${new Date(window.from).toLocaleDateString()} – ${new Date(new Date(window.to).getTime() - 1).toLocaleDateString()}` : ""}
          </span>
          <Button variant="outline" size="icon" onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-3">
          {listQ.isLoading ? (
            <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : appts.length === 0 ? (
            <div className="py-10 text-center">
              <CalendarDays className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium">No appointments in this period</p>
              <p className="mt-1 text-xs text-muted-foreground">Book one to fill the calendar.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {appts.map((a) => (
                <button key={a.id} onClick={() => setDetailId(a.id)} className="flex w-full flex-col gap-1 rounded-lg border p-3 text-left hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {a.title}
                      <Badge className={`text-[10px] ${statusBadgeClass(a.status)}`}>{STATUS_LABELS[a.status] ?? a.status}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(a.scheduledStart).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}
                      {" · "}{a.counsellor?.name ?? "—"}{a.student ? ` · with ${a.student.name}` : ""}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">{a.meetingMode.replaceAll("_", " ")}</div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <BookDialog open={bookOpen} onOpenChange={setBookOpen} staff={staffQ.data?.workload ?? []} onBooked={invalidate} />
      {detailId ? <AppointmentDialog id={detailId} onClose={() => setDetailId(null)} onChanged={invalidate} /> : null}
    </div>
  )
}

function BookDialog({ open, onOpenChange, staff, onBooked }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  staff: Array<{ userId: string; name: string }>
  onBooked: () => void
}) {
  const [form, setForm] = React.useState({ counsellorUserId: "", title: "", purpose: "", scheduledStart: "", durationMinutes: 30, meetingMode: "IN_PERSON", confirmNow: true })
  const [busy, setBusy] = React.useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      const res = await fetch("/api/institution/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, scheduledStart: new Date(form.scheduledStart).toISOString(), purpose: form.purpose || undefined }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Booking failed")
      toast.success(body.appointment.status === "CONFIRMED" ? "Appointment confirmed" : "Appointment requested — awaiting counsellor confirmation")
      onBooked()
      onOpenChange(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Booking failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Book appointment</DialogTitle>
          <DialogDescription>The server rejects bookings that overlap the counsellor&apos;s existing schedule.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label>Counsellor *</Label>
            <Select value={form.counsellorUserId} onValueChange={(v) => setForm({ ...form, counsellorUserId: v })}>
              <SelectTrigger><SelectValue placeholder="Select counsellor" /></SelectTrigger>
              <SelectContent>
                {staff.map((s) => <SelectItem key={s.userId} value={s.userId}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="appt-title">Title *</Label>
            <Input id="appt-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Career counselling session" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="appt-start">Start *</Label>
              <Input id="appt-start" type="datetime-local" value={form.scheduledStart} onChange={(e) => setForm({ ...form, scheduledStart: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Duration (min)</Label>
              <Input type="number" min={5} max={480} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Mode</Label>
              <Select value={form.meetingMode} onValueChange={(v) => setForm({ ...form, meetingMode: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="IN_PERSON">In person</SelectItem>
                  <SelectItem value="ONLINE">Online</SelectItem>
                  <SelectItem value="PHONE">Phone</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="appt-purpose">Purpose</Label>
              <Input id="appt-purpose" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !form.counsellorUserId || !form.title || !form.scheduledStart}>
            {busy ? "Booking…" : "Book"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AppointmentDialog({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const qc = useQueryClient()
  const [newStart, setNewStart] = React.useState("")
  const [cancelReason, setCancelReason] = React.useState("")
  const [session, setSession] = React.useState({ summary: "", notes: "", outcome: "", followUpRequired: false })

  const detailQ = useQuery({
    queryKey: ["appointment", id],
    queryFn: () =>
      fetchJson<{ appointment: Appointment & { timezone: string; cancelledReason?: string | null }; sessions?: Array<{ id: string; summary: string; createdAt: string }> }>(
        `/api/institution/appointments/${id}`,
      ).catch(async (e) => {
        // detail endpoint does not exist as GET — fall back to list data
        throw e
      }),
  }).catch(() => ({ data: undefined, isLoading: false, isError: false }))

  // The appointment detail comes from the calendar payload cached by react-query
  const listData = qc.getQueryData(["appointments"]) as { appointments?: Appointment[] } | undefined
  const appointment = (listData?.appointments ?? []).find((a) => a.id === id) ?? detailQ.data?.appointment

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    try {
      const res = await fetch(`/api/institution/appointments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(`Appointment ${action === "no_show" ? "marked as no-show" : action + "ed"}`)
      onChanged()
      if (action !== "reschedule") onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  const saveSession = async () => {
    if (!appointment?.student) {
      toast.error("This appointment has no linked student account")
      return
    }
    try {
      const res = await fetch(`/api/institution/appointments/${id}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...session, studentUserId: appointment.student.id }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success("Session recorded")
      setSession({ summary: "", notes: "", outcome: "", followUpRequired: false })
      onChanged()
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  if (!appointment) return null
  const canAct = ["REQUESTED", "CONFIRMED"].includes(appointment.status)

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{appointment.title}
            <Badge className={`text-[10px] ${statusBadgeClass(appointment.status)}`}>{STATUS_LABELS[appointment.status] ?? appointment.status}</Badge>
          </DialogTitle>
          <DialogDescription>
            {new Date(appointment.scheduledStart).toLocaleString()} · {appointment.counsellor?.name}
            {appointment.student ? ` · with ${appointment.student.name}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          {canAct ? (
            <>
              <div className="flex flex-wrap gap-2">
                {appointment.status === "REQUESTED" ? (
                  <Button size="sm" onClick={() => act("confirm")}>Confirm</Button>
                ) : null}
                {appointment.status === "CONFIRMED" ? (
                  <>
                    <Button size="sm" onClick={() => act("complete")}>Mark completed</Button>
                    <Button size="sm" variant="outline" onClick={() => act("no_show")}>No show</Button>
                  </>
                ) : null}
                <Button size="sm" variant="outline" className="text-rose-600" onClick={() => act("cancel", { cancelledReason: cancelReason || "Cancelled" })}>
                  Cancel
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Input type="datetime-local" className="w-48" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
                <Button size="sm" variant="outline" onClick={() => newStart && act("reschedule", { newStart: new Date(newStart).toISOString(), durationMinutes: 30 })} disabled={!newStart}>
                  Reschedule
                </Button>
              </div>
              <Input placeholder="Cancellation reason (optional)" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
            </>
          ) : (
            <p className="text-xs text-muted-foreground">This appointment is in a terminal state ({STATUS_LABELS[appointment.status]}).</p>
          )}

          {appointment.status === "COMPLETED" && appointment.student ? (
            <div className="rounded-lg border p-3">
              <div className="mb-2 text-sm font-medium">Session notes (confidential)</div>
              <Textarea placeholder="Summary *" value={session.summary} onChange={(e) => setSession({ ...session, summary: e.target.value })} className="mb-2" />
              <Textarea placeholder="Detailed notes" value={session.notes} onChange={(e) => setSession({ ...session, notes: e.target.value })} className="mb-2" />
              <div className="flex items-center gap-2">
                <Input placeholder="Outcome" value={session.outcome} onChange={(e) => setSession({ ...session, outcome: e.target.value })} />
                <label className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                  <input type="checkbox" checked={session.followUpRequired} onChange={(e) => setSession({ ...session, followUpRequired: e.target.checked })} />
                  Follow-up
                </label>
                <Button size="sm" onClick={saveSession} disabled={!session.summary}>Save</Button>
              </div>
            </div>
          ) : null}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
