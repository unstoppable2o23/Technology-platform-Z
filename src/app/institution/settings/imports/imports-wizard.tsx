"use client"

// ============================================================================
// PHASE 9 (WP-8) — Institution bulk-import wizard (client island)
// ============================================================================
// pick entity -> upload (CSV/XLSX) -> mapping (auto-suggested, editable) ->
// validation preview (per-row pass/fail reasons) -> dry-run toggle + create ->
// run -> result (created/skipped/errors + ONE-TIME secrets) -> history below.
//
// Honest UI notes surfaced to the operator:
//   - the preview validation is row-level only; the duplicate/security policy
//     against existing accounts runs when the job is created;
//   - one-time secrets (passwords / parent invite tokens) are shown ONCE;
//   - completed dry runs are immutable — re-create the job without the toggle
//     to actually import.
// ============================================================================

import * as React from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Info,
  KeyRound,
  Loader2,
  Play,
  RotateCcw,
  Upload,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"

// ---- types (mirror the API payloads) ----------------------------------------

type EntityType = "STUDENT" | "COUNSELLOR" | "TEACHER" | "PARENT"

type CatalogueColumn = {
  field: string
  label: string
  required: boolean
  type: string
  example: string
  target: string
  maxLength: number
}

type PreviewRow = {
  row: number
  values: Record<string, string>
  hasPassword: boolean
  errors: Array<{ field: string; message: string }>
}

type ParseResponse = {
  fileName: string
  fileSize: number
  format: string
  entityType: EntityType
  headers: string[]
  dataRows: string[][]
  headerDetection: string
  totalRows: number
  suggestedMapping: Record<string, { column: string }>
  unmappedHeaders: string[]
  preview: PreviewRow[]
  catalogue: CatalogueColumn[]
}

type RowError = { row: number; field: string; message: string; kind: string; email?: string }

type Summary = {
  entityType: EntityType
  totalRows: number
  validRows: number
  errorRows: number
  willCreate: number
  wouldSkip: { duplicate: number; roleConflict: number; existsElsewhere: number }
  rowErrors: RowError[]
}

type SecretReveal = {
  row: number
  email: string
  kind: "password" | "parent-invite-token"
  value: string
  studentEmail?: string
  expiresAt?: string
}

type RunResult = {
  ok: boolean
  jobId: string
  dryRun: boolean
  status: string
  created: number
  skipped: number
  linkInvitesPlanned: number
  linkNotes: RowError[]
  secrets: SecretReveal[]
  errors: RowError[]
  message: string
}

type JobRow = {
  id: string
  entityType: string
  fileName: string
  fileSize: number | null
  format: string
  status: string
  dryRun: boolean
  totalRows: number
  validRows: number
  errorRows: number
  createdCount: number
  skippedCount: number
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  createdBy: { name: string; email: string } | null
}

const ENTITIES: Array<{ value: EntityType; label: string; blurb: string }> = [
  { value: "STUDENT", label: "Students", blurb: "Full student accounts + profiles. parentEmail is a record only — it never creates a parent account." },
  { value: "COUNSELLOR", label: "Counsellors", blurb: "Counsellor accounts with profiles and referral URLs (same setup as admin-created counsellors)." },
  { value: "TEACHER", label: "Teachers", blurb: "Teacher accounts + active membership. There is no teacher profile model — nothing else is created." },
  { value: "PARENT", label: "Parents", blurb: "Parent accounts. An optional child email sends the standard link invitation (student consent still required)." },
]

const STATUS_STYLES: Record<string, string> = {
  VALIDATED: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  RUNNING: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  COMPLETED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  COMPLETED_WITH_ERRORS: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  FAILED: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  CANCELLED: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
}

const RE_RUNNABLE = new Set(["VALIDATED", "FAILED", "COMPLETED_WITH_ERRORS"])

function columnLetters(count: number): string[] {
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    let n = i
    let s = ""
    do {
      s = String.fromCharCode(65 + (n % 26)) + s
      n = Math.floor(n / 26) - 1
    } while (n >= 0)
    out.push(s)
  }
  return out
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const data = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Request failed (${res.status})`)
  }
  return data as T
}

// ==============================================================================

export function ImportsWizard({ institutionName }: { institutionName: string }) {
  const { toast } = useToast()
  const [entity, setEntity] = React.useState<EntityType | null>(null)
  const [file, setFile] = React.useState<File | null>(null)
  const [parsing, setParsing] = React.useState(false)
  const [parsed, setParsed] = React.useState<ParseResponse | null>(null)
  const [mapping, setMapping] = React.useState<Record<string, string>>({})
  const [dryRun, setDryRun] = React.useState(false)
  const [creating, setCreating] = React.useState(false)
  const [createdJobId, setCreatedJobId] = React.useState<string | null>(null)
  const [createdSummary, setCreatedSummary] = React.useState<Summary | null>(null)
  const [running, setRunning] = React.useState(false)
  const [runResult, setRunResult] = React.useState<RunResult | null>(null)
  const [historyRefresh, setHistoryRefresh] = React.useState(0)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const resetWizard = () => {
    setEntity(null)
    setFile(null)
    setParsed(null)
    setMapping({})
    setDryRun(false)
    setCreatedJobId(null)
    setCreatedSummary(null)
    setRunResult(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleParse = async () => {
    if (!entity || !file) return
    setParsing(true)
    setParsed(null)
    setRunResult(null)
    setCreatedJobId(null)
    setCreatedSummary(null)
    try {
      const form = new FormData()
      form.append("file", file)
      form.append("entityType", entity)
      const data = await apiJson<ParseResponse>("/api/institution/imports/parse", {
        method: "POST",
        body: form,
      })
      setParsed(data)
      const auto: Record<string, string> = {}
      for (const [field, col] of Object.entries(data.suggestedMapping)) auto[field] = col.column
      setMapping(auto)
    } catch (e) {
      toast({ title: "Could not parse the file", description: e instanceof Error ? e.message : String(e), variant: "destructive" })
    } finally {
      setParsing(false)
    }
  }

  const handleCreate = async () => {
    if (!parsed) return
    setCreating(true)
    try {
      const columnMapping: Record<string, { column: string }> = {}
      for (const [field, column] of Object.entries(mapping)) {
        if (column) columnMapping[field] = { column }
      }
      const data = await apiJson<{ jobId: string; dryRun: boolean; summary: Summary }>("/api/institution/imports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: parsed.entityType,
          fileName: parsed.fileName,
          fileSize: parsed.fileSize,
          format: parsed.format,
          columnMapping,
          dryRun,
          headers: parsed.headers,
          dataRows: parsed.dataRows,
        }),
      })
      setCreatedJobId(data.jobId)
      setCreatedSummary(data.summary)
      toast({ title: dryRun ? "Dry-run job created" : "Import job validated", description: `${data.summary.willCreate} row(s) ready to create.` })
    } catch (e) {
      toast({ title: "Validation failed", description: e instanceof Error ? e.message : String(e), variant: "destructive" })
    } finally {
      setCreating(false)
    }
  }

  const handleRun = async (jobId: string) => {
    setRunning(true)
    try {
      const data = await apiJson<RunResult>(`/api/institution/imports/${jobId}/run`, { method: "POST" })
      setRunResult(data)
      toast({ title: "Run finished", description: data.message })
      setHistoryRefresh((n) => n + 1)
    } catch (e) {
      toast({ title: "Run failed", description: e instanceof Error ? e.message : String(e), variant: "destructive" })
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <FileSpreadsheet className="h-6 w-6" aria-hidden /> Data imports
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Bulk-import students, counsellors, teachers or parents into {institutionName} from CSV or XLSX.
          Imports are institution-scoped: rows for people who already belong to your institution are skipped,
          and accounts that live outside it are never claimed.
        </p>
      </div>

      {/* ---- Step 1: entity + upload ---- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Choose what to import</CardTitle>
          <CardDescription>Pick an entity type, then upload a CSV or XLSX file (max 5 MB, 2,000 rows, 64 columns).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ENTITIES.map((e) => (
              <button
                key={e.value}
                type="button"
                onClick={() => {
                  setEntity(e.value)
                  setParsed(null)
                  setRunResult(null)
                  setCreatedJobId(null)
                  setCreatedSummary(null)
                }}
                aria-pressed={entity === e.value}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  entity === e.value
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <div className="text-sm font-semibold">{e.label}</div>
                <div className="mt-1 text-xs text-muted-foreground">{e.blurb}</div>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="import-file">Spreadsheet (.csv or .xlsx)</Label>
              <Input
                id="import-file"
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(ev) => {
                  setFile(ev.target.files?.[0] ?? null)
                  setParsed(null)
                  setRunResult(null)
                  setCreatedJobId(null)
                  setCreatedSummary(null)
                }}
                disabled={!entity}
              />
            </div>
            <Button onClick={handleParse} disabled={!entity || !file || parsing}>
              {parsing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Upload className="mr-2 h-4 w-4" aria-hidden />}
              {parsing ? "Parsing…" : "Parse file"}
            </Button>
            <Button variant="ghost" onClick={resetWizard} disabled={parsing || creating || running}>
              <RotateCcw className="mr-2 h-4 w-4" aria-hidden /> Start over
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ---- Step 2: mapping ---- */}
      {parsed && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Map columns</CardTitle>
            <CardDescription>
              {parsed.totalRows} data row(s) · {parsed.headers.length} column(s) · header row{" "}
              {parsed.headerDetection === "detected" ? "auto-detected" : parsed.headerDetection === "fallback" ? "guessed (no known header found — check the preview)" : "first row"}
              {" · "}
              {parsed.format}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {parsed.unmappedHeaders.length > 0 && (
              <Alert>
                <Info className="h-4 w-4" aria-hidden />
                <AlertTitle>Unrecognised columns (left unmapped)</AlertTitle>
                <AlertDescription>
                  {parsed.unmappedHeaders.join(", ")} — not importable for this entity. Note: StudentProfile has no
                  section / rollNumber columns, so those can never be imported.
                </AlertDescription>
              </Alert>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {parsed.catalogue.map((col) => (
                <div key={col.field} className="space-y-1.5">
                  <Label htmlFor={`map-${col.field}`}>
                    {col.label}
                    {col.required ? <span className="ml-1 text-red-600">*</span> : <span className="ml-1 text-xs text-muted-foreground">(optional)</span>}
                  </Label>
                  <Select
                    value={mapping[col.field] ?? ""}
                    onValueChange={(v) => setMapping((m) => ({ ...m, [col.field]: v === "-" ? "" : v }))}
                  >
                    <SelectTrigger id={`map-${col.field}`} aria-label={`Column for ${col.label}`}>
                      <SelectValue placeholder="Not mapped" />
                    </SelectTrigger>
                    <SelectContent className="max-h-64">
                      <SelectItem value="-">Not mapped</SelectItem>
                      {columnLetters(parsed.headers.length).map((letter, idx) => (
                        <SelectItem key={letter} value={letter}>
                          {letter} — {parsed.headers[idx] || "(unnamed)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{col.target}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---- Step 3: preview ---- */}
      {parsed && parsed.preview.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Validation preview (first 8 rows)</CardTitle>
            <CardDescription>
              Row-level checks only. Duplicate/security checks against existing accounts run when the job is created.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Row</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="w-56">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.preview.map((p) => (
                    <TableRow key={p.row}>
                      <TableCell>{p.row}</TableCell>
                      <TableCell className="max-w-48 truncate" title={p.values.fullName ?? ""}>{p.values.fullName || "—"}</TableCell>
                      <TableCell className="max-w-56 truncate" title={p.values.email ?? ""}>{p.values.email || "—"}</TableCell>
                      <TableCell>
                        {p.errors.length === 0 ? (
                          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Pass</Badge>
                        ) : (
                          <div className="space-y-1">
                            {p.errors.map((er, i) => (
                              <div key={i} className="text-xs text-red-600 dark:text-red-400">
                                <span className="font-medium">{er.field}:</span> {er.message}
                              </div>
                            ))}
                          </div>
                        )}
                        {p.hasPassword && <div className="mt-1 text-xs text-muted-foreground">Password provided in file</div>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---- Step 4: dry-run toggle + create ---- */}
      {parsed && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">4. Create &amp; run</CardTitle>
            <CardDescription>Validate the whole file against your institution, then run.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3">
              <Switch id="dry-run" checked={dryRun} onCheckedChange={setDryRun} />
              <div>
                <Label htmlFor="dry-run">Dry run (validate and count — create nothing)</Label>
                <p className="text-xs text-muted-foreground">
                  A dry run reports exactly what a real run would do. Dry-run jobs are immutable once run — re-create
                  the job without the toggle to actually import.
                </p>
              </div>
            </div>

            <Button onClick={handleCreate} disabled={creating || Object.keys(mapping).length === 0}>
              {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden />}
              {creating ? "Validating…" : dryRun ? "Create dry-run job" : "Create import job"}
            </Button>

            {createdSummary && createdJobId && (
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant="outline">{createdSummary.entityType}</Badge>
                  <span><strong>{createdSummary.willCreate}</strong> would be created</span>
                  <span>· <strong>{createdSummary.wouldSkip.duplicate}</strong> duplicate(s) in institution</span>
                  <span>· <strong>{createdSummary.wouldSkip.roleConflict}</strong> role conflict(s)</span>
                  <span>· <strong>{createdSummary.wouldSkip.existsElsewhere}</strong> outside your institution (security skip)</span>
                  <span>· <strong>{createdSummary.errorRows}</strong> invalid row(s)</span>
                </div>
                {createdSummary.rowErrors.length > 0 && (
                  <div className="max-h-40 overflow-y-auto rounded-md border bg-muted/40 p-2 text-xs">
                    {createdSummary.rowErrors.slice(0, 50).map((er, i) => (
                      <div key={i} className="py-0.5">
                        Row {er.row} · <span className="font-medium">{er.field}</span> · {er.message}
                      </div>
                    ))}
                    {createdSummary.rowErrors.length > 50 && <div className="py-0.5 text-muted-foreground">…see the job detail for the full report</div>}
                  </div>
                )}
                <Button onClick={() => handleRun(createdJobId)} disabled={running}>
                  {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Play className="mr-2 h-4 w-4" aria-hidden />}
                  {running ? "Running…" : dryRun ? "Run dry run" : "Run import now"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ---- Step 5: result ---- */}
      {runResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              {runResult.status === "COMPLETED" ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden />
              ) : (
                <AlertTriangle className="h-5 w-5 text-orange-600" aria-hidden />
              )}
              Result — {runResult.dryRun ? "dry run" : "run"} {runResult.status}
            </CardTitle>
            <CardDescription>{runResult.message}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-4 text-sm">
              <span>Created: <strong>{runResult.created}</strong></span>
              <span>Skipped: <strong>{runResult.skipped}</strong></span>
              {runResult.dryRun && runResult.linkInvitesPlanned > 0 && (
                <span>Link invitations that would be sent: <strong>{runResult.linkInvitesPlanned}</strong></span>
              )}
            </div>

            {runResult.secrets.length > 0 && (
              <div className="space-y-2">
                <Alert>
                  <KeyRound className="h-4 w-4" aria-hidden />
                  <AlertTitle>One-time secrets — copy them now</AlertTitle>
                  <AlertDescription>
                    Passwords and parent invitation tokens are shown ONCE and never stored. Deliver them to the
                    imported users through your secure channel.
                  </AlertDescription>
                </Alert>
                <div className="max-h-72 overflow-y-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Row</TableHead>
                        <TableHead>Account</TableHead>
                        <TableHead>Secret</TableHead>
                        <TableHead className="w-20">Copy</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {runResult.secrets.map((s, i) => (
                        <TableRow key={`${s.row}-${s.kind}-${i}`}>
                          <TableCell>{s.row}</TableCell>
                          <TableCell className="max-w-56 truncate" title={s.email}>{s.email}</TableCell>
                          <TableCell>
                            <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{s.kind === "password" ? "Password" : "Invite token"}</code>{" "}
                            <code className="break-all rounded bg-muted px-1.5 py-0.5 text-xs">{s.value}</code>
                            {s.studentEmail && <div className="mt-1 text-xs text-muted-foreground">for linking with {s.studentEmail}{s.expiresAt ? ` (expires ${new Date(s.expiresAt).toLocaleString()})` : ""}</div>}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                void navigator.clipboard?.writeText(s.value)
                                toast({ title: "Copied", description: `Secret for ${s.email} copied to the clipboard.` })
                              }}
                            >
                              <Copy className="h-4 w-4" aria-hidden />
                              <span className="sr-only">Copy secret for {s.email}</span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {runResult.linkNotes.length > 0 && (
              <div className="rounded-md border p-3 text-sm">
                <div className="mb-1 font-medium">Link notes (honest, nothing was silently linked)</div>
                {runResult.linkNotes.map((n, i) => (
                  <div key={i} className="py-0.5 text-xs text-muted-foreground">Row {n.row}: {n.message}</div>
                ))}
              </div>
            )}

            {runResult.errors.length > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-md border bg-muted/40 p-2 text-xs">
                <div className="mb-1 font-medium">Row problems</div>
                {runResult.errors.slice(0, 100).map((er, i) => (
                  <div key={i} className="py-0.5">Row {er.row} · <span className="font-medium">{er.field}</span> · {er.message}</div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Separator />

      <ImportHistory onRun={handleRun} running={running} refreshSignal={historyRefresh} />
    </div>
  )
}

// ---- history ------------------------------------------------------------------

function ImportHistory({ onRun, running, refreshSignal }: { onRun: (jobId: string) => void; running: boolean; refreshSignal: number }) {
  const { toast } = useToast()
  const [page, setPage] = React.useState(1)
  const [expanded, setExpanded] = React.useState<string | null>(null)
  const [detail, setDetail] = React.useState<{ job: JobRow & { institutionId?: string }; errorReport: RowError[] } | null>(null)

  const [data, setData] = React.useState<{ jobs: JobRow[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } } | null>(null)
  const [loading, setLoading] = React.useState(true)

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const d = await apiJson<{ jobs: JobRow[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }>(
        `/api/institution/imports?page=${page}&pageSize=10`,
      )
      setData(d)
    } catch (e) {
      toast({ title: "Could not load history", description: e instanceof Error ? e.message : String(e), variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }, [page, toast])

  React.useEffect(() => {
    void load()
  }, [load, refreshSignal])

  const openDetail = async (jobId: string) => {
    if (expanded === jobId) {
      setExpanded(null)
      setDetail(null)
      return
    }
    try {
      const d = await apiJson<{ job: JobRow; errorReport: RowError[] }>(`/api/institution/imports/${jobId}`)
      setExpanded(jobId)
      setDetail(d)
    } catch (e) {
      toast({ title: "Could not load the job", description: e instanceof Error ? e.message : String(e), variant: "destructive" })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Import history</CardTitle>
        <CardDescription>Previous imports for your institution. Re-run failed or partial jobs — already-created rows are skipped automatically.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading history…
          </div>
        ) : !data || data.jobs.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No imports yet.</p>
        ) : (
          <div className="max-h-96 overflow-y-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Rows</TableHead>
                  <TableHead>Created / Skipped</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.jobs.map((job) => (
                  <TableRow key={job.id} className="cursor-pointer" onClick={() => void openDetail(job.id)}>
                    <TableCell className="max-w-48 truncate" title={job.fileName}>
                      {job.fileName}
                      {job.dryRun && <Badge variant="outline" className="ml-2">dry</Badge>}
                    </TableCell>
                    <TableCell>{job.entityType}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_STYLES[job.status] ?? ""}>{job.status}</Badge>
                    </TableCell>
                    <TableCell>{job.totalRows} ({job.errorRows} invalid)</TableCell>
                    <TableCell>{job.createdCount} / {job.skippedCount}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{new Date(job.createdAt).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      {RE_RUNNABLE.has(job.status) && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={running}
                          onClick={(ev) => {
                            ev.stopPropagation()
                            onRun(job.id)
                          }}
                        >
                          <Play className="mr-1 h-3 w-3" aria-hidden />
                          {job.status === "VALIDATED" ? "Run" : "Retry"}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {data && data.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} jobs)</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}

        {detail && (
          <div className="rounded-md border p-3">
            <div className="mb-2 text-sm font-medium">Error report — {detail.job.fileName}</div>
            {detail.errorReport.length === 0 ? (
              <p className="text-xs text-muted-foreground">No row problems recorded.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto text-xs">
                {detail.errorReport.map((er, i) => (
                  <div key={i} className="border-b py-1 last:border-b-0">
                    <Badge variant="outline" className="mr-2 uppercase">{er.kind}</Badge>
                    Row {er.row} · <span className="font-medium">{er.field}</span> · {er.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
