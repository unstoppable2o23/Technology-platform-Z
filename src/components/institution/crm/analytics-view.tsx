"use client"

// ============================================================================
// PHASE 6 — Institutional analytics view
// Date range + counsellor filters, metric cards, source/stage breakdowns,
// workload table, CSV report download. Everything from real DB aggregates;
// empty data shows honest zeros / "no data" states.
// ============================================================================

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { BarChart3, Download } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

type Analytics = {
  window: { from: string; to: string; counsellorUserId: string | null }
  leads: { totalEnquiries: number; newLeads: number; convertedLeads: number; conversionRate: number | null; followUpsTotal: number; followUpsDone: number; followUpCompletionRate: number | null }
  applications: { total: number; pending: number; admissionsConfirmed: number; enrolled: number }
  counselling: { appointments: number; completed: number; completionRate: number | null }
  bySource: Record<string, number>
  byStage: Record<string, number>
  counsellorWorkload: Array<{ counsellorUserId: string; name: string; leads: number; applications: number; appointments: number }>
}

export function AnalyticsView() {
  const [from, setFrom] = React.useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 90)
    return d.toISOString().slice(0, 10)
  })
  const [to, setTo] = React.useState(() => new Date().toISOString().slice(0, 10))
  const [counsellor, setCounsellor] = React.useState("all")

  const dataQ = useQuery({
    queryKey: ["analytics", from, to, counsellor],
    queryFn: () =>
      fetchJson<Analytics>(
        `/api/institution/analytics?from=${from}T00:00:00.000Z&to=${to}T23:59:59.999Z&counsellorUserId=${counsellor === "all" ? "" : counsellor}`,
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

  const d = dataQ.data
  const cards = [
    { label: "Total enquiries", value: d?.leads.totalEnquiries },
    { label: "New leads", value: d?.leads.newLeads },
    { label: "Conversion rate", value: d?.leads.conversionRate != null ? `${d.leads.conversionRate}%` : "no data" },
    { label: "Applications received", value: d?.applications.total },
    { label: "Applications pending", value: d?.applications.pending },
    { label: "Admissions confirmed", value: d?.applications.admissionsConfirmed },
    { label: "Enrolled students", value: d?.applications.enrolled },
    { label: "Counselling appointments", value: d?.counselling.appointments },
    { label: "Follow-up completion", value: d?.leads.followUpCompletionRate != null ? `${d.leads.followUpCompletionRate}%` : "no data" },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Institutional Analytics</h1>
          <p className="text-sm text-muted-foreground">Real database statistics — nothing is fabricated; missing data shows honestly.</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href={`/api/institution/analytics?from=${from}T00:00:00.000Z&to=${to}T23:59:59.999Z&format=csv`} download>
            <Download className="mr-1 h-4 w-4" /> Download report (CSV)
          </a>
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-4">
          <div className="grid gap-1.5"><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" /></div>
          <div className="grid gap-1.5"><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" /></div>
          <div className="grid gap-1.5"><Label>Counsellor</Label>
            <Select value={counsellor} onValueChange={setCounsellor}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All counsellors</SelectItem>
                {(staffQ.data?.workload ?? []).map((s) => <SelectItem key={s.userId} value={s.userId}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="px-3 pb-1 pt-3">
              <CardDescription className="text-xs">{c.label}</CardDescription>
              <CardTitle className="text-xl">
                {dataQ.isLoading ? <Skeleton className="h-6 w-12" /> : c.value ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-2" />
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Lead sources</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            {d && Object.entries(d.bySource).length > 0 ? (
              Object.entries(d.bySource).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between text-xs">
                  <span>{k.replaceAll("_", " ")}</span><Badge variant="secondary">{v}</Badge>
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-xs text-muted-foreground">No lead data in this window.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Application stages</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            {d && Object.entries(d.byStage).length > 0 ? (
              Object.entries(d.byStage).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between text-xs">
                  <span>{k.replaceAll("_", " ")}</span><Badge variant="secondary">{v}</Badge>
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-xs text-muted-foreground">No application data in this window.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Counsellor workload (window)</CardTitle></CardHeader>
        <CardContent>
          {d && d.counsellorWorkload.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Counsellor</TableHead><TableHead>Leads</TableHead><TableHead>Applications</TableHead><TableHead>Appointments</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {d.counsellorWorkload.map((w) => (
                  <TableRow key={w.counsellorUserId}>
                    <TableCell className="font-medium">{w.name}</TableCell>
                    <TableCell>{w.leads}</TableCell>
                    <TableCell>{w.applications}</TableCell>
                    <TableCell>{w.appointments}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="py-4 text-center text-xs text-muted-foreground">No counsellor activity in this window.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
