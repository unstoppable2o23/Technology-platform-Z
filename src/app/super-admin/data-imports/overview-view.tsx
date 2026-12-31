"use client"

// ============================================================================
// PHASE 9 (WP-8) — Super Admin > Data imports (read-only aggregates)
// ============================================================================
// COUNTS ONLY by design: total jobs, per-status and per-entity breakdowns,
// per-institution import counters and the 25 most recent jobs as metadata.
// No row data, no imported emails, no error reports are ever fetched here —
// tenant data stays inside tenant APIs. Scope is enforced by the platform
// Super Admin guard server-side.
// ============================================================================

import * as React from "react"
import { FileSpreadsheet, Loader2, RefreshCcw } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"

type Overview = {
  totals: {
    jobs: number
    byStatus: Array<{ status: string; count: number }>
    byEntityType: Array<{ entityType: string; count: number }>
  }
  byInstitution: Array<{
    institutionId: string
    institutionName: string
    institutionCode: string
    jobCount: number
    totalRows: number
    createdCount: number
    skippedCount: number
  }>
  recentJobs: Array<{
    id: string
    entityType: string
    status: string
    dryRun: boolean
    format: string
    totalRows: number
    validRows: number
    errorRows: number
    createdCount: number
    skippedCount: number
    createdAt: string
    institution: { id: string; name: string; code: string }
    createdBy: { name: string; email: string } | null
  }>
}

const STATUS_STYLES: Record<string, string> = {
  VALIDATED: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  RUNNING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  COMPLETED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  COMPLETED_WITH_ERRORS: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  FAILED: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  CANCELLED: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
}

export function DataImportsOverviewView() {
  const { toast } = useToast()
  const [data, setData] = React.useState<Overview | null>(null)
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/super-admin/data-imports/overview", { method: "POST" })
      const json = (await res.json().catch(() => null)) as (Overview & { error?: string; message?: string }) | null
      if (!res.ok) throw new Error(json?.message || json?.error || `Request failed (${res.status})`)
      setData(json)
    } catch (e) {
      toast({ title: "Could not load the overview", description: e instanceof Error ? e.message : String(e), variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }, [toast])

  React.useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <FileSpreadsheet className="h-6 w-6" aria-hidden /> Data imports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Platform-wide bulk-import aggregates. Counts only — row data and imported emails stay inside each
            institution&rsquo;s own admin surface.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <RefreshCcw className="mr-2 h-4 w-4" aria-hidden />}
          Refresh
        </Button>
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading aggregates…
        </div>
      ) : !data ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No data available.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Import jobs (all institutions)</CardDescription>
                <CardTitle className="text-3xl">{data.totals.jobs}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {data.totals.byStatus.map((s) => (
                    <Badge key={s.status} className={STATUS_STYLES[s.status] ?? ""}>
                      {s.status.replace(/_/g, " ")}: {s.count}
                    </Badge>
                  ))}
                  {data.totals.byStatus.length === 0 && <span className="text-xs text-muted-foreground">No jobs yet</span>}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>By entity type</CardDescription>
                <CardTitle className="text-3xl">{data.totals.byEntityType.reduce((a, b) => a + b.count, 0)}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {data.totals.byEntityType.map((s) => (
                    <Badge key={s.entityType} variant="outline">{s.entityType}: {s.count}</Badge>
                  ))}
                  {data.totals.byEntityType.length === 0 && <span className="text-xs text-muted-foreground">No jobs yet</span>}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Rows created (latest runs)</CardDescription>
                <CardTitle className="text-3xl">{data.recentJobs.reduce((a, j) => a + j.createdCount, 0)}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">Across the 25 most recent jobs shown below.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Rows skipped by policy</CardDescription>
                <CardTitle className="text-3xl">{data.recentJobs.reduce((a, j) => a + j.skippedCount, 0)}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">Duplicates in institution + foreign-account security skips.</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Per-institution import activity</CardTitle>
              <CardDescription>Aggregated counters only — no member data.</CardDescription>
            </CardHeader>
            <CardContent>
              {data.byInstitution.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No institution has imported anything yet.</p>
              ) : (
                <div className="max-h-96 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Institution</TableHead>
                        <TableHead>Code</TableHead>
                        <TableHead>Jobs</TableHead>
                        <TableHead>Total rows</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Skipped</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.byInstitution.map((i) => (
                        <TableRow key={i.institutionId}>
                          <TableCell className="max-w-64 truncate" title={i.institutionName}>{i.institutionName}</TableCell>
                          <TableCell className="font-mono text-xs">{i.institutionCode}</TableCell>
                          <TableCell>{i.jobCount}</TableCell>
                          <TableCell>{i.totalRows}</TableCell>
                          <TableCell>{i.createdCount}</TableCell>
                          <TableCell>{i.skippedCount}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent import jobs</CardTitle>
              <CardDescription>Metadata of the 25 most recent jobs across the platform. No row contents are shown, ever.</CardDescription>
            </CardHeader>
            <CardContent>
              {data.recentJobs.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No jobs yet.</p>
              ) : (
                <div className="max-h-96 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Institution</TableHead>
                        <TableHead>Entity</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Format</TableHead>
                        <TableHead>Rows</TableHead>
                        <TableHead>Created / Skipped</TableHead>
                        <TableHead>By</TableHead>
                        <TableHead>When</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.recentJobs.map((j) => (
                        <TableRow key={j.id}>
                          <TableCell className="max-w-48 truncate" title={j.institution.name}>{j.institution.name}</TableCell>
                          <TableCell>
                            {j.entityType}
                            {j.dryRun && <Badge variant="outline" className="ml-2">dry</Badge>}
                          </TableCell>
                          <TableCell><Badge className={STATUS_STYLES[j.status] ?? ""}>{j.status.replace(/_/g, " ")}</Badge></TableCell>
                          <TableCell>{j.format}</TableCell>
                          <TableCell>{j.totalRows} ({j.errorRows} invalid)</TableCell>
                          <TableCell>{j.createdCount} / {j.skippedCount}</TableCell>
                          <TableCell className="max-w-40 truncate" title={j.createdBy?.email ?? ""}>{j.createdBy?.name || "—"}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">{new Date(j.createdAt).toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
