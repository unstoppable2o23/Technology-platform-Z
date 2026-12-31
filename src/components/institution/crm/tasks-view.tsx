"use client"

// ============================================================================
// PHASE 6 — Tasks & follow-ups view (admin + counsellor dashboards)
// My tasks / team tasks, workload tab, overdue highlighting, recurring tasks.
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { CheckSquare, AlertTriangle, Plus, MessageSquare } from "lucide-react"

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
import { Textarea } from "@/components/ui/textarea"

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const
const STATUSES = ["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const

function priorityBadgeClass(p: string): string {
  switch (p) {
    case "URGENT": return "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
    case "HIGH": return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
    case "MEDIUM": return "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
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

type Task = {
  id: string
  title: string
  description: string | null
  priority: string
  status: string
  dueAt: string | null
  recurrence: string
  assignedTo?: { id: string; name: string } | null
  relatedLead?: { id: string; fullName: string } | null
  completedAt?: string | null
}

export function TasksView() {
  const qc = useQueryClient()
  const [mine, setMine] = React.useState(true)
  const [status, setStatus] = React.useState("all")
  const [priority, setPriority] = React.useState("all")
  const [overdue, setOverdue] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [detailId, setDetailId] = React.useState<string | null>(null)

  const listQ = useQuery({
    queryKey: ["tasks", mine, status, priority, overdue],
    queryFn: () =>
      fetchJson<{ tasks: Task[]; canManage: boolean }>(
        `/api/institution/tasks?mine=${mine}&status=${status}&priority=${priority}&overdue=${overdue}&pageSize=50`,
      ),
  })
  const workloadQ = useQuery({
    queryKey: ["task-workload"],
    queryFn: () =>
      fetchJson<{ workload: Array<{ userId: string; name: string; roleKey: string; open: number; inProgress: number; overdue: number; completedThisWeek: number }> }>(
        "/api/institution/tasks/workload",
      ).catch(() => ({ workload: [] })),
  })
  const staffQ = useQuery({
    queryKey: ["crm-staff"],
    queryFn: async () => {
      const res = await fetch("/api/institution/tasks/workload")
      if (!res.ok) return { workload: [] as Array<{ userId: string; name: string }> }
      return (await res.json()) as { workload: Array<{ userId: string; name: string }> }
    },
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["tasks"] })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks & Follow-ups</h1>
          <p className="text-sm text-muted-foreground">Institution-wide task management with priorities, deadlines and workload visibility.</p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="mr-1 h-4 w-4" /> New task</Button>
      </div>

      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="workload">Team workload</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap gap-2 pt-4">
              <Button size="sm" variant={mine ? "default" : "outline"} onClick={() => setMine(true)}>My tasks</Button>
              <Button size="sm" variant={!mine ? "default" : "outline"} onClick={() => setMine(false)}>All tasks</Button>
              <Button size="sm" variant={overdue ? "default" : "outline"} onClick={() => setOverdue(!overdue)}>
                <AlertTriangle className="mr-1 h-3.5 w-3.5" /> Overdue only
              </Button>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replaceAll("_", " ")}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All priorities</SelectItem>
                  {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-2">
              {listQ.isLoading ? (
                <div className="space-y-2 py-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : !listQ.data || (listQ.data?.tasks.length ?? 0) === 0 ? (
                <div className="py-10 text-center">
                  <CheckSquare className="mx-auto h-10 w-10 text-muted-foreground/40" />
                  <p className="mt-3 text-sm font-medium">No tasks found</p>
                  <p className="mt-1 text-xs text-muted-foreground">Create a task or adjust the filters.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Task</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Assignee</TableHead>
                      <TableHead>Due</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {listQ.data.tasks.map((t) => {
                      const overdueTask = t.status === "OPEN" && t.dueAt && new Date(t.dueAt) < new Date()
                      return (
                        <TableRow key={t.id} className={overdueTask ? "bg-rose-50/60 dark:bg-rose-950/20" : undefined}>
                          <TableCell>
                            <button className="text-left hover:underline" onClick={() => setDetailId(t.id)}>
                              <div className="font-medium">{t.title}</div>
                              {t.relatedLead ? <div className="text-xs text-muted-foreground">Lead: {t.relatedLead.fullName}</div> : null}
                            </button>
                          </TableCell>
                          <TableCell><Badge className={`text-[10px] ${priorityBadgeClass(t.priority)}`}>{t.priority}</Badge></TableCell>
                          <TableCell className="text-xs">{t.status.replaceAll("_", " ")}{t.recurrence !== "NONE" ? " ↻" : ""}</TableCell>
                          <TableCell className="hidden md:table-cell text-xs">{t.assignedTo?.name ?? "—"}</TableCell>
                          <TableCell className={`text-xs ${overdueTask ? "font-semibold text-rose-600" : ""}`}>
                            {t.dueAt ? new Date(t.dueAt).toLocaleDateString() : "—"}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workload">
          <Card>
            <CardContent className="pt-3">
              {!workloadQ.data || (workloadQ.data?.workload.length ?? 0) === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Workload view requires the tasks_manage permission.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Open</TableHead>
                      <TableHead>In progress</TableHead>
                      <TableHead>Overdue</TableHead>
                      <TableHead>Done (7d)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workloadQ.data.workload.map((w) => (
                      <TableRow key={w.userId}>
                        <TableCell className="font-medium">{w.name}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{w.roleKey.replaceAll("_", " ")}</TableCell>
                        <TableCell>{w.open}</TableCell>
                        <TableCell>{w.inProgress}</TableCell>
                        <TableCell className={w.overdue > 0 ? "font-semibold text-rose-600" : ""}>{w.overdue}</TableCell>
                        <TableCell>{w.completedThisWeek}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} staff={staffQ.data?.workload ?? []} onCreated={invalidate} />
      {detailId ? <TaskDialog id={detailId} canManage={listQ.data?.canManage ?? false} onClose={() => setDetailId(null)} onChanged={invalidate} /> : null}
    </div>
  )
}

function CreateTaskDialog({ open, onOpenChange, staff, onCreated }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  staff: Array<{ userId: string; name: string }>
  onCreated: () => void
}) {
  const [form, setForm] = React.useState({ title: "", description: "", priority: "MEDIUM", assignedToUserId: "", dueAt: "", recurrence: "NONE" })
  const [busy, setBusy] = React.useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      const res = await fetch("/api/institution/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          description: form.description || undefined,
          assignedToUserId: form.assignedToUserId || undefined,
          dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : undefined,
        }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success("Task created")
      onCreated()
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
        <DialogHeader><DialogTitle>New task</DialogTitle><DialogDescription>Assign to yourself or a teammate (assigning to others requires tasks_manage).</DialogDescription></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5"><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid gap-1.5"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1.5"><Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5"><Label>Due</Label><Input type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} /></div>
            <div className="grid gap-1.5"><Label>Recurrence</Label>
              <Select value={form.recurrence} onValueChange={(v) => setForm({ ...form, recurrence: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["NONE", "DAILY", "WEEKLY", "MONTHLY"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5"><Label>Assign to</Label>
            <Select value={form.assignedToUserId} onValueChange={(v) => setForm({ ...form, assignedToUserId: v })}>
              <SelectTrigger><SelectValue placeholder="Me" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">Me</SelectItem>
                {staff.map((s) => <SelectItem key={s.userId} value={s.userId}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !form.title}>{busy ? "Saving…" : "Create"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TaskDialog({ id, canManage, onClose, onChanged }: { id: string; canManage: boolean; onClose: () => void; onChanged: () => void }) {
  const qc = useQueryClient()
  const [comment, setComment] = React.useState("")

  const detailQ = useQuery({
    queryKey: ["task", id],
    queryFn: () =>
      fetchJson<{ task: Task; comments: Array<{ id: string; content: string; createdAt: string; author: { name: string } }>; allowedTransitions: string[] }>(
        `/api/institution/tasks/${id}`,
      ),
  })

  const invalidate = () => { void qc.invalidateQueries({ queryKey: ["task", id] }); onChanged() }

  const act = async (data: Record<string, unknown>) => {
    try {
      const res = await fetch(`/api/institution/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  const addComment = async () => {
    try {
      const res = await fetch(`/api/institution/tasks/${id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: comment }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      setComment("")
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  const t = detailQ.data?.task
  if (!detailQ.data || !t) return null

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description ?? "No description"} · {t.assignedTo?.name ?? "Unassigned"}{t.dueAt ? ` · due ${new Date(t.dueAt).toLocaleString()}` : ""}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            {(detailQ.data.allowedTransitions ?? []).map((s) => (
              <Button key={s} size="sm" variant="outline" onClick={() => act({ status: s })}>{s.replaceAll("_", " ")}</Button>
            ))}
            {canManage ? (
              <Select onValueChange={(v) => act({ assignedToUserId: v || null })}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Reassign…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unassigned</SelectItem>
                </SelectContent>
              </Select>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><MessageSquare className="h-3 w-3" /> Comments</div>
            {(detailQ.data.comments ?? []).map((c) => (
              <div key={c.id} className="rounded-lg border p-2 text-xs">
                <span className="font-medium">{c.author.name}</span>
                <span className="ml-2 text-muted-foreground">{new Date(c.createdAt).toLocaleString()}</span>
                <p className="mt-1">{c.content}</p>
              </div>
            ))}
            <div className="flex gap-2">
              <Input placeholder="Add a comment…" value={comment} onChange={(e) => setComment(e.target.value)} />
              <Button size="sm" onClick={addComment} disabled={!comment}>Post</Button>
            </div>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
