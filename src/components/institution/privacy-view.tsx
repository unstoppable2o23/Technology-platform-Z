"use client"

// Phase 8 — institution privacy operations view (§12): retention policy,
// consent overview, and administrative data export. Part of the existing
// settings area; emerald design system preserved.
import * as React from "react"

type PrivacyInfo = {
  institution: { name: string; code: string }
  auditLogRetentionDays: number | null
  retentionDefault: string
  parentConsents: Record<string, number>
  exportCapability: string
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" aria-label={title}>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  )
}

export function PrivacyView() {
  const [info, setInfo] = React.useState<PrivacyInfo | null>(null)
  const [days, setDays] = React.useState<string>("")
  const [msg, setMsg] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null)
  const [busy, setBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/institution/privacy", { cache: "no-store" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || "Failed to load")
      setInfo(data)
      setDays(data.auditLogRetentionDays == null ? "" : String(data.auditLogRetentionDays))
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Failed to load privacy settings" })
    }
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  async function saveRetention() {
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch("/api/institution/privacy", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: days === "" ? null : Number(days) }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || data.error || "Failed to save")
      setMsg({ kind: "ok", text: days === "" ? "Retention disabled — audit logs are retained." : `Retention set to ${days} days. The prune job runs when scheduled.` })
      void load()
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Failed to save" })
    } finally {
      setBusy(false)
    }
  }

  async function exportData() {
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch("/api/institution/privacy", { method: "POST" })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error((data && (data.message || data.error)) || "Export failed")
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `educompass-export-${info?.institution.code ?? "institution"}.json`
      a.click()
      URL.revokeObjectURL(url)
      setMsg({ kind: "ok", text: "Export downloaded (administrative data, JSON)." })
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Export failed" })
    } finally {
      setBusy(false)
    }
  }

  if (!info) {
    return (
      <p className="text-sm text-slate-500" role="status">
        {msg?.kind === "err" ? msg.text : "Loading privacy operations…"}
      </p>
    )
  }

  return (
    <div className="space-y-5" aria-label="Privacy operations">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Privacy operations</h2>
        <p className="text-xs text-slate-500">
          {info.institution.name} ({info.institution.code}) — technical controls only. Legal compliance (DPDP Act 2023 / GDPR) requires
          additional organisational measures; see the privacy readiness documentation.
        </p>
      </div>

      {msg && (
        <p role={msg.kind === "err" ? "alert" : "status"} className={`rounded border p-3 text-sm ${msg.kind === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>
          {msg.text}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Audit log retention">
          <label htmlFor="retention-days" className="block text-xs text-slate-600">
            Delete TenantAuditLog rows older than (days). Blank = retain until configured. Allowed: 90–3650.
          </label>
          <div className="flex gap-2">
            <input
              id="retention-days"
              type="number"
              min={90}
              max={3650}
              value={days}
              onChange={(e) => setDays(e.target.value)}
              placeholder="retain"
              className="w-40 rounded border border-slate-300 px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
            <button
              onClick={() => void saveRetention()}
              disabled={busy}
              className="rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
            >
              Save policy
            </button>
          </div>
          <p className="text-xs text-slate-500">Current default: {info.retentionDefault}</p>
        </Card>

        <Card title="Data export">
          <p className="text-xs text-slate-600">{info.exportCapability}. Excludes document bytes, counselling note contents and raw payment payloads.</p>
          <button
            onClick={() => void exportData()}
            disabled={busy}
            className="rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            Export institution data (JSON)
          </button>
        </Card>

        <Card title="Parent / guardian consents" subtitle="Explicit-link engagement model (Phase 6)">
          {Object.keys(info.parentConsents).length === 0 ? (
            <p className="text-sm text-slate-500">No parent links recorded yet.</p>
          ) : (
            <ul className="space-y-1">
              {Object.entries(info.parentConsents).map(([k, v]) => (
                <li key={k} className="flex justify-between text-sm">
                  <span className="text-slate-600">{k}</span>
                  <span className="font-medium text-slate-800">{v}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
