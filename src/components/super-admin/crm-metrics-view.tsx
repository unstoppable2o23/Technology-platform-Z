"use client"

// ============================================================================
// PHASE 6 — Super Admin CRM adoption metrics view (platform aggregates only)
// Institutions using CRM, active CRM users, lead/application volumes, enabled
// CRM modules and subscription plan distribution. NO student-level data.
// ============================================================================

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { GraduationCap, Users, ClipboardList, Puzzle, ShieldCheck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

type Metrics = {
  adoption: { institutionsTotal: number; institutionsUsingCrm: number; adoptionRate: number | null; activeCrmUsers: number }
  volumes: {
    totalLeads: number
    totalApplications: number
    perInstitution: Array<{ institutionId: string; name: string; code: string; status: string; leads: number; applications: number; lastLeadAt: string | null }>
  }
  crmModuleUsage: Record<string, number>
  planDistribution: Record<string, number>
  privacyNote: string
}

const MODULE_LABELS: Record<string, string> = {
  education_crm: "Education CRM",
  admission_management: "Admission Management",
  advanced_analytics: "Advanced Analytics",
  communication_centre: "Communication Centre",
  workflow_automation: "Workflow Automation",
  parent_engagement: "Parent Engagement",
  advanced_documents: "Advanced Documents",
}

export function CrmMetricsView() {
  const dataQ = useQuery({ queryKey: ["super-crm-metrics"], queryFn: () => fetchJson<Metrics>("/api/super-admin/crm-metrics") })
  const d = dataQ.data

  const cards = [
    { label: "Institutions using CRM", value: d?.adoption.institutionsUsingCrm, icon: GraduationCap, sub: d?.adoption.adoptionRate != null ? `${d.adoption.adoptionRate}% of ${d.adoption.institutionsTotal} active` : undefined },
    { label: "Active CRM users", value: d?.adoption.activeCrmUsers, icon: Users },
    { label: "Lead volume (platform)", value: d?.volumes.totalLeads, icon: ClipboardList },
    { label: "Application volume (platform)", value: d?.volumes.totalApplications, icon: ClipboardList },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">CRM Adoption</h1>
        <p className="text-sm text-muted-foreground">
          Aggregated platform metrics for education-CRM operations. Student records and counselling notes are never included.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="px-4 pb-1 pt-4">
              <CardDescription className="flex items-center gap-1.5 text-xs"><c.icon className="h-3.5 w-3.5" /> {c.label}</CardDescription>
              <CardTitle className="text-2xl">{dataQ.isLoading ? <Skeleton className="h-7 w-12" /> : c.value ?? 0}</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              {c.sub ? <span className="text-xs text-muted-foreground">{c.sub}</span> : null}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Puzzle className="h-4 w-4" /> Enabled CRM modules (institutions)</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            {d && Object.keys(d.crmModuleUsage).length > 0 ? (
              Object.entries(d.crmModuleUsage).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between text-xs">
                  <span>{MODULE_LABELS[k] ?? k}</span><Badge variant="secondary">{v}</Badge>
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-xs text-muted-foreground">No institution has explicitly enabled CRM modules yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Subscription plan distribution</CardTitle></CardHeader>
          <CardContent className="space-y-1.5">
            {d && Object.keys(d.planDistribution).length > 0 ? (
              Object.entries(d.planDistribution).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between text-xs">
                  <span>{k.replaceAll(":", " · ")}</span><Badge variant="secondary">{v}</Badge>
                </div>
              ))
            ) : (
              <p className="py-3 text-center text-xs text-muted-foreground">No subscriptions assigned yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Institutions</CardTitle></CardHeader>
        <CardContent>
          {dataQ.isLoading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
          ) : (d?.volumes.perInstitution.length ?? 0) === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">No active institutions.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Institution</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Leads</TableHead>
                  <TableHead>Applications</TableHead>
                  <TableHead className="hidden md:table-cell">Last lead</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(d?.volumes.perInstitution ?? []).map((i) => (
                  <TableRow key={i.institutionId}>
                    <TableCell><div className="font-medium">{i.name}</div><div className="text-xs text-muted-foreground">{i.code}</div></TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{i.status}</Badge></TableCell>
                    <TableCell>{i.leads}</TableCell>
                    <TableCell>{i.applications}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{i.lastLeadAt ? new Date(i.lastLeadAt).toLocaleDateString() : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {d?.privacyNote ?? "Aggregated metrics only."}
      </p>
    </div>
  )
}
