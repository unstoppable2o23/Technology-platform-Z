"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCcw, ScrollText, Search } from "lucide-react"

import {
  apiFetch,
  auditActionLabel,
  formatDateTime,
  type AuditLogsResponse,
  type ModulesResponse,
} from "@/components/super-admin/api"
import { InstitutionMention } from "@/components/super-admin/links"
import { EmptyState, TablePagination, TableSkeleton } from "@/components/super-admin/widgets"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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

/**
 * Platform audit logs (PHASE 3) — reads TenantAuditLog records through
 * /api/super-admin/audit-logs (which sanitises responses: no IP addresses,
 * no user agents, no auth data). Covers institution created / approved /
 * suspended / reactivated, memberships, settings and module changes.
 */
export function AuditLogsView() {
  const [q, setQ] = React.useState("")
  const [debouncedQ, setDebouncedQ] = React.useState("")
  const [action, setAction] = React.useState("ALL")
  const [institutionId, setInstitutionId] = React.useState("ALL")
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(25)

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [q])

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    ...(action !== "ALL" ? { action } : {}),
    ...(institutionId !== "ALL" ? { institutionId } : {}),
    ...(debouncedQ ? { q: debouncedQ } : {}),
  })

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["super-admin", "audit-logs", params.toString()],
    queryFn: () => apiFetch<AuditLogsResponse>(`/api/super-admin/audit-logs?${params.toString()}`),
  })

  const { data: institutionsData } = useQuery({
    queryKey: ["super-admin", "modules"],
    queryFn: () => apiFetch<ModulesResponse>("/api/super-admin/modules"),
    staleTime: 60_000,
  })

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit logs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every administrative action across the platform — institution lifecycle changes, user
          associations, settings and module updates.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search actor or institution…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search audit logs"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Select
              value={action}
              onValueChange={(v) => {
                setAction(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[230px]" aria-label="Filter by action">
                <SelectValue placeholder="Action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All actions</SelectItem>
                {(data?.availableActions ?? []).map((a) => (
                  <SelectItem key={a.action} value={a.action}>
                    {auditActionLabel(a.action)} ({a.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={institutionId}
              onValueChange={(v) => {
                setInstitutionId(v)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full lg:w-[210px]" aria-label="Filter by institution">
                <SelectValue placeholder="Institution" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All institutions</SelectItem>
                {(institutionsData?.institutions ?? []).map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-6">
            <p className="text-sm text-destructive">Failed to load audit logs.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCcw className="size-4" /> Retry
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : !data || data.logs.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={q || action !== "ALL" || institutionId !== "ALL" ? "No entries match your filters" : "No audit entries yet"}
          description={
            q || action !== "ALL" || institutionId !== "ALL"
              ? "Try a different search, action or institution filter."
              : "Administrative actions are recorded automatically as soon as they happen."
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table className="min-w-[940px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[150px] pl-4">Date &amp; time</TableHead>
                    <TableHead className="min-w-[170px]">Action</TableHead>
                    <TableHead className="min-w-[160px]">Administrator</TableHead>
                    <TableHead className="min-w-[150px]">Institution</TableHead>
                    <TableHead className="min-w-[150px] pr-4">Affected record &amp; details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.logs.map((log) => (
                    <TableRow key={log.id} className={isFetching ? "opacity-60 transition-opacity" : undefined}>
                      <TableCell className="whitespace-nowrap pl-4 text-sm text-muted-foreground">
                        {formatDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="whitespace-nowrap text-xs font-medium">
                          {auditActionLabel(log.action)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {log.actor ? (
                          <>
                            <p className="text-sm font-medium">{log.actor.name ?? log.actor.email}</p>
                            <p className="text-xs text-muted-foreground">{log.actor.email}</p>
                          </>
                        ) : (
                          <span className="text-sm text-muted-foreground">System</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {log.institution ? (
                          <InstitutionMention id={log.institution.id} name={log.institution.name} />
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[340px] pr-4">
                        <details>
                          <summary className="cursor-pointer truncate text-xs text-muted-foreground">
                            {log.entityType ?? "—"}
                            {log.entityId ? ` · ${log.entityId.slice(0, 14)}…` : ""}
                          </summary>
                          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 text-[11px]">
                            {JSON.stringify({ oldValue: log.oldValue, newValue: log.newValue }, null, 2)}
                          </pre>
                        </details>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {data && data.total > 0 ? (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={data.total}
          onPageChange={setPage}
          onPageSizeChange={(s) => {
            setPageSize(s)
            setPage(1)
          }}
        />
      ) : null}
    </div>
  )
}
