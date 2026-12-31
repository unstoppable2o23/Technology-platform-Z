"use client"

// ============================================================================
// PHASE 6 — Workflow automation view
// FIXED trigger catalogue with enable/disable + validated config editors.
// The platform forbids decisional automations — this UI only exposes the
// safe action set the server accepts.
// ============================================================================

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Workflow, RefreshCw } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

type CatalogItem = {
  spec: {
    key: string
    label: string
    description: string
    configSchema: Record<string, string>
    availableActions: Array<{ action: string; label: string }>
    safeOnly: true
  }
  definition: { id: string; trigger: string; name: string; enabled: boolean; config: Record<string, unknown>; lastTriggeredAt: string | null } | null
}

export function WorkflowsView() {
  const qc = useQueryClient()
  const dataQ = useQuery({
    queryKey: ["workflows"],
    queryFn: () =>
      fetchJson<{ catalog: CatalogItem[]; executions: Array<{ id: string; trigger: string; status: string; entityType: string | null; entityId: string | null; outputActions: string | null; error: string | null; executedAt: string }> }>(
        "/api/institution/workflows?pageSize=25",
      ),
  })

  const invalidate = () => void qc.invalidateQueries({ queryKey: ["workflows"] })

  const runSweeps = async () => {
    try {
      const res = await fetch("/api/institution/communications/run-sweeps", { method: "POST" })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success("Sweeps executed — see the execution log")
      invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workflow Automation</h1>
          <p className="text-sm text-muted-foreground">
            Safe, auditable automations only — no action can approve admissions or edit sensitive student records.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={runSweeps}><RefreshCw className="mr-1 h-4 w-4" /> Run sweeps now</Button>
      </div>

      {dataQ.isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {(dataQ.data?.catalog ?? []).map((item) => (
            <WorkflowCard key={item.spec.key} item={item} onSaved={invalidate} />
          ))}
        </div>
      )}

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Workflow className="h-4 w-4" /> Execution log</CardTitle></CardHeader>
        <CardContent>
          {(dataQ.data?.executions.length ?? 0) === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">No workflow executions yet. Trigger automations through normal CRM activity or run the sweeps.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Trigger</TableHead><TableHead>Status</TableHead><TableHead className="hidden md:table-cell">Actions</TableHead><TableHead>When</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(dataQ.data?.executions ?? []).map((x) => (
                  <TableRow key={x.id}>
                    <TableCell className="text-xs font-medium">{x.trigger.replaceAll("_", " ")}</TableCell>
                    <TableCell>
                      <Badge className="text-[10px]" variant={x.status === "EXECUTED" ? "secondary" : x.status === "FAILED" ? "destructive" : "outline"}>{x.status}</Badge>
                      {x.error ? <div className="text-[10px] text-rose-600">{x.error}</div> : null}
                    </TableCell>
                    <TableCell className="hidden max-w-56 truncate text-[10px] text-muted-foreground md:table-cell">{x.outputActions ?? "—"}</TableCell>
                    <TableCell className="text-xs">{new Date(x.executedAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function WorkflowCard({ item, onSaved }: { item: CatalogItem; onSaved: () => void }) {
  const def = item.definition
  const [enabled, setEnabled] = React.useState(def?.enabled ?? false)
  const [name, setName] = React.useState(def?.name ?? item.spec.label)
  const [config, setConfig] = React.useState<Record<string, unknown>>(def?.config ?? {})
  const [busy, setBusy] = React.useState(false)

  const save = async (nextEnabled?: boolean) => {
    setBusy(true)
    try {
      const res = await fetch("/api/institution/workflows", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trigger: item.spec.key, name, enabled: nextEnabled ?? enabled, config }),
      })
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || body.error || "Failed")
      toast.success(`Workflow ${nextEnabled ?? enabled ? "enabled" : "saved"}`)
      onSaved()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm">{item.spec.label}</CardTitle>
            <CardDescription className="text-xs">{item.spec.description}</CardDescription>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={(v) => {
              setEnabled(v)
              void save(v)
            }}
            disabled={busy}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-2.5">
        <div className="flex flex-wrap gap-1">
          {item.spec.availableActions.map((a) => (
            <Badge key={a.action} variant="outline" className="text-[10px]">{a.label}</Badge>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(item.spec.configSchema).map(([key, type]) => (
            <div key={key} className="grid gap-1">
              <Label className="text-[11px] text-muted-foreground">{key}</Label>
              {type === "boolean" ? (
                <Switch
                  checked={config[key] === true}
                  onCheckedChange={(v) => setConfig({ ...config, [key]: v })}
                  className="scale-90 origin-left"
                />
              ) : (
                <Input
                  className="h-8 text-xs"
                  type={type === "number" ? "number" : "text"}
                  value={String(config[key] ?? "")}
                  onChange={(e) => setConfig({ ...config, [key]: type === "number" ? Number(e.target.value) : e.target.value })}
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between">
          {def?.lastTriggeredAt ? (
            <span className="text-[10px] text-muted-foreground">Last run: {new Date(def.lastTriggeredAt).toLocaleString()}</span>
          ) : (
            <span className="text-[10px] text-muted-foreground">Never triggered</span>
          )}
          <Button size="sm" variant="outline" onClick={() => save()} disabled={busy}>Save config</Button>
        </div>
      </CardContent>
    </Card>
  )
}
