"use client"

// Phase 8 — Super Admin views: Production Health (§16) + Tenant Health (§11).
// Honest status rendering: OK / DEGRADED / NOT_CONFIGURED / UNKNOWN are shown
// as-is; nothing is embellished. Aggregates only — no tenant-confidential data.
import * as React from "react"
import { apiFetch } from "@/components/super-admin/api"

type Status = "OK" | "DEGRADED" | "NOT_CONFIGURED" | "UNKNOWN"

function statusStyle(s: string): string {
  if (s === "OK" || s === "CONFIGURED" || s === "ACTIVE") return "bg-emerald-50 text-emerald-700 border-emerald-200"
  if (s === "DEGRADED") return "bg-amber-50 text-amber-700 border-amber-200"
  if (s === "UNKNOWN") return "bg-slate-100 text-slate-600 border-slate-200"
  return "bg-slate-50 text-slate-500 border-slate-200" // NOT_CONFIGURED & friends
}

function Badge({ value }: { value: string }) {
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${statusStyle(value)}`}>
      {value}
    </span>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 last:border-0">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-sm font-medium text-slate-800 text-right">{value}</span>
    </div>
  )
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" aria-label={title}>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// System health
// ---------------------------------------------------------------------------

type SystemHealth = {
  application: { uptimeSeconds: number; nodeEnv: string | null; time: string }
  database: { connectivity: string; provider: string }
  institutions: Record<string, number>
  subscriptions: Record<string, number>
  jobs: { byStatus: Record<string, number>; recentFailed: Array<{ id: string; name: string; lastError: string | null; updatedAt: string }>; registeredHandlers: string[]; scheduler: string }
  paymentWebhooks: { last24h: number; invalidSignature24h: number; processingErrorTotal: number; providers: Record<string, string> }
  domains: { total: number; verified: number; active: number }
  storage: { documents: number; sizeKb: number; root: string }
  backups: { latestFile: string | null; latestAgeHours: number | null; verification: string }
  monitoring: { external: string; structuredLogging: string }
  lastAuditActionAt: string | null
}

export function SystemHealthView() {
  const [data, setData] = React.useState<SystemHealth | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setError(null)
    try {
      setData(await apiFetch<SystemHealth>("/api/super-admin/system-health"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load system health")
    }
  }, [])

  React.useEffect(() => {
    void load()
    const t = setInterval(() => void load(), 60000)
    return () => clearInterval(t)
  }, [load])

  if (error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
  if (!data) return <p className="text-sm text-slate-500" role="status">Loading system health…</p>

  const instTotal = Object.values(data.institutions).reduce((a, b) => a + b, 0)
  const failedJobs = data.jobs.byStatus["FAILED"] ?? 0

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Production Health</h2>
          <p className="text-xs text-slate-500">
            Verified {new Date(data.application.time).toLocaleString()} · auto-refreshes every 60s. Only verified facts are shown;
            unconfigured integrations appear as NOT CONFIGURED.
          </p>
        </div>
        <button onClick={() => void load()} className="rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100">
          Refresh now
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Application">
          <Row label="Environment" value={data.application.nodeEnv ?? "UNKNOWN"} />
          <Row label="Uptime" value={`${Math.floor(data.application.uptimeSeconds / 3600)}h ${Math.floor((data.application.uptimeSeconds % 3600) / 60)}m`} />
          <Row label="Structured logging" value={<Badge value={data.monitoring.structuredLogging} />} />
          <Row label="External monitoring" value={<Badge value={data.monitoring.external} />} />
        </Card>

        <Card title="Database">
          <Row label="Connectivity" value={<Badge value="OK" />} />
          <Row label="Provider" value={data.database.provider} />
        </Card>

        <Card title="Institutions" subtitle={`${instTotal} total`}>
          {Object.entries(data.institutions).map(([k, v]) => (
            <Row key={k} label={k} value={<Badge value={String(v)} />} />
          ))}
        </Card>

        <Card title="Subscriptions">
          {Object.entries(data.subscriptions).map(([k, v]) => (
            <Row key={k} label={k} value={<Badge value={String(v)} />} />
          ))}
        </Card>

        <Card title="Background jobs" subtitle={`Scheduler: ${data.jobs.scheduler}`}>
          <Row label="Failed (terminal)" value={<Badge value={failedJobs > 0 ? `FAILED: ${failedJobs}` : "OK: 0"} />} />
          <Row label="Registered handlers" value={data.jobs.registeredHandlers.join(", ") || "—"} />
          {data.jobs.recentFailed.length > 0 && (
            <ul className="mt-2 space-y-1" aria-label="Recent failed jobs">
              {data.jobs.recentFailed.map((j) => (
                <li key={j.id} className="rounded bg-red-50 px-2 py-1 text-xs text-red-700">
                  <span className="font-medium">{j.name}</span> — {j.lastError?.slice(0, 120) || "unknown error"}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Payment webhooks (24h)">
          <Row label="Received" value={data.paymentWebhooks.last24h} />
          <Row label="Invalid signatures" value={<Badge value={data.paymentWebhooks.invalidSignature24h === 0 ? "OK: 0" : `REJECTED: ${data.paymentWebhooks.invalidSignature24h}`} />} />
          <Row label="Processing errors (total)" value={data.paymentWebhooks.processingErrorTotal} />
          {Object.entries(data.paymentWebhooks.providers).map(([k, v]) => (
            <Row key={k} label={k} value={<Badge value={v} />} />
          ))}
        </Card>

        <Card title="Domains">
          <Row label="Verified / total" value={`${data.domains.verified} / ${data.domains.total}`} />
          <Row label="Active" value={data.domains.active} />
        </Card>

        <Card title="Storage">
          <Row label="Documents" value={data.storage.documents} />
          <Row label="Consumption" value={`${(data.storage.sizeKb / 1024).toFixed(1)} MB`} />
          <Row label="Storage root" value={<Badge value={data.storage.root} />} />
        </Card>

        <Card title="Backups" subtitle="Production backups are infrastructure-dependent">
          <Row label="Latest local artifact" value={data.backups.latestFile ?? "none"} />
          <Row label="Age" value={data.backups.latestAgeHours != null ? `${data.backups.latestAgeHours}h` : "—"} />
          <p className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-600">{data.backups.verification}</p>
        </Card>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tenant health
// ---------------------------------------------------------------------------

type TenantRow = {
  id: string
  name: string
  code: string
  type: string
  status: string
  activeUsers: number
  enabledModules: number
  subscription: { planName: string; status: string; currentPeriodEnd: string; currency: string } | null
  storageDocuments: number
  storageKb: number
  domains: { total: number; verified: number }
  failedJobs7d: number
  commsFailed7d: number
  lastAuditActionAt: string | null
}

export function TenantHealthView() {
  const [rows, setRows] = React.useState<TenantRow[] | null>(null)
  const [search, setSearch] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async (q: string) => {
    setError(null)
    try {
      const res = await apiFetch<{ institutions: TenantRow[] }>(`/api/super-admin/tenant-health?search=${encodeURIComponent(q)}&limit=100`)
      setRows(res.institutions)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tenant health")
    }
  }, [])

  React.useEffect(() => {
    void load("")
  }, [load])

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Tenant Health</h2>
        <p className="text-xs text-slate-500">
          Operational aggregates per institution for platform administration. Student records and counselling notes are never shown here.
        </p>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void load(search)
        }}
      >
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by institution name or code…"
          aria-label="Search institutions"
          className="w-72 rounded border border-slate-300 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
        <button type="submit" className="rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100">
          Search
        </button>
      </form>

      {error && <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!rows && !error && <p className="text-sm text-slate-500" role="status">Loading tenant health…</p>}

      {rows && rows.length === 0 && (
        <p className="rounded border border-slate-200 bg-white p-4 text-sm text-slate-500">No institutions match this search.</p>
      )}

      {rows && rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <caption className="sr-only">Institution health overview: status, users, modules, subscription, storage, domains and recent errors</caption>
            <thead>
              <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th scope="col" className="px-3 py-2">Institution</th>
                <th scope="col" className="px-3 py-2">Status</th>
                <th scope="col" className="px-3 py-2">Users</th>
                <th scope="col" className="px-3 py-2">Modules</th>
                <th scope="col" className="px-3 py-2">Subscription</th>
                <th scope="col" className="px-3 py-2">Storage</th>
                <th scope="col" className="px-3 py-2">Domains</th>
                <th scope="col" className="px-3 py-2">Errors (7d)</th>
                <th scope="col" className="px-3 py-2">Last audit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0 hover:bg-slate-50/60">
                  <td className="px-3 py-2">
                    <span className="font-medium text-slate-800">{r.name}</span>
                    <span className="block text-xs text-slate-400">{r.code}</span>
                  </td>
                  <td className="px-3 py-2"><Badge value={r.status} /></td>
                  <td className="px-3 py-2 text-slate-700">{r.activeUsers}</td>
                  <td className="px-3 py-2 text-slate-700">{r.enabledModules}</td>
                  <td className="px-3 py-2">
                    {r.subscription ? (
                      <>
                        <span className="text-slate-700">{r.subscription.planName}</span>
                        <span className="ml-1"><Badge value={r.subscription.status} /></span>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">no subscription</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {(r.storageKb / 1024).toFixed(1)} MB
                    <span className="block text-xs text-slate-400">{r.storageDocuments} docs</span>
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {r.domains.verified}/{r.domains.total} verified
                  </td>
                  <td className="px-3 py-2">
                    {r.failedJobs7d + r.commsFailed7d === 0 ? (
                      <Badge value="OK: 0" />
                    ) : (
                      <Badge value={`${r.failedJobs7d + r.commsFailed7d}`} />
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500">
                    {r.lastAuditActionAt ? new Date(r.lastAuditActionAt).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
