"use client"

/**
 * DomainsManager — custom domain & subdomain management (Step 5).
 *
 * - EduCompass-managed subdomains (<label>.<root>): reserved-word screened,
 *   auto-verified + activated instantly.
 * - Institution-owned custom domains: created PENDING with a DNS TXT
 *   verification token; Verify runs a REAL DNS lookup; only verified domains
 *   can be activated or set primary. Global uniqueness prevents takeover.
 *
 * NOTE (documented, not hidden): pointing a custom domain at the deployment
 * also requires hosting/DNS work outside the app — see the DNS instructions
 * panel and docs/phase4-domain-setup.md. Adding a domain here NEVER changes
 * production DNS by itself.
 */

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Check, Copy, Globe, Loader2, Plus, RefreshCcw, ShieldCheck, Star, Trash2, Ban } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type DomainView = {
  id: string
  domain: string
  type: "SUBDOMAIN" | "CUSTOM"
  isPrimary: boolean
  status: string // PENDING_VERIFICATION | ACTIVE | DEACTIVATED
  active: boolean
  verified: boolean
  verificationToken: string
  verifiedAt: string | null
  lastCheckedAt: string | null
  lastError: string | null
  createdAt: string
  dnsInstructions: { recordType: string; host: string; value: string }[]
}

const STATUS_BADGE: Record<string, string> = {
  PENDING_VERIFICATION: "bg-amber-100 text-amber-800 border-amber-200",
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  DEACTIVATED: "bg-slate-100 text-slate-600 border-slate-200",
}

export function DomainsManager() {
  const [domains, setDomains] = useState<DomainView[] | null>(null)
  const [rootDomain, setRootDomain] = useState("")
  const [maxDomains, setMaxDomains] = useState(10)
  const [newDomain, setNewDomain] = useState("")
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch("/api/institution/domains")
    if (!res.ok) {
      toast.error(res.status === 403 ? "You do not have permission to manage domains." : "Failed to load domains.")
      setDomains([])
      return
    }
    const data = await res.json()
    setDomains(data.domains)
    setRootDomain(data.rootDomain)
    setMaxDomains(data.maxDomains)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const add = useCallback(async () => {
    const value = newDomain.trim().toLowerCase()
    if (!value) return
    setBusy("add")
    try {
      const res = await fetch("/api/institution/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: value }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.message || data.error || "Failed to add domain")
        return
      }
      setNewDomain("")
      toast.success(
        data.domain.type === "SUBDOMAIN"
          ? `${data.domain.domain} is live (platform-managed subdomain).`
          : `${data.domain.domain} added — publish the DNS TXT record, then verify.`,
      )
      await load()
    } finally {
      setBusy(null)
    }
  }, [newDomain, load])

  const action = useCallback(
    async (id: string, act: string, confirmMsg?: string) => {
      if (confirmMsg && !confirm(confirmMsg)) return
      setBusy(id + act)
      try {
        const res = await fetch(`/api/institution/domains/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: act }),
        })
        const data = await res.json()
        if (!res.ok) {
          toast.error(data.message || data.error || "Action failed")
          return
        }
        if (act === "verify" && !data.verified) {
          toast.error(data.error || "Verification failed — check the DNS record and retry.")
        } else {
          toast.success(act === "verify" ? "Domain verified!" : "Domain updated.")
        }
        await load()
      } finally {
        setBusy(null)
      }
    },
    [load],
  )

  const remove = useCallback(
    async (id: string, domain: string) => {
      if (!confirm(`Remove ${domain}? Applications served from it will fall back to the platform.`)) return
      setBusy("del" + id)
      try {
        const res = await fetch(`/api/institution/domains/${id}`, { method: "DELETE" })
        const data = await res.json()
        if (!res.ok) {
          toast.error(data.error || "Failed to remove domain")
          return
        }
        toast.success("Domain removed.")
        await load()
      } finally {
        setBusy(null)
      }
    },
    [load],
  )

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Domains</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Point an EduCompass subdomain or your own domain at this institution&apos;s portal.
          Verified, active domains resolve to your branded experience — every other hostname
          keeps the standard EduCompass identity.
        </p>
      </div>

      {/* Add domain */}
      <div className="rounded-lg border bg-card p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder={`e.g. mycampus.${rootDomain || "educompass.com"} or portal.yourdomain.edu`}
            onKeyDown={(e) => e.key === "Enter" && void add()}
          />
          <Button onClick={add} disabled={busy === "add" || !newDomain.trim()} className="shrink-0">
            {busy === "add" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            Add domain
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Subdomains of <code className="rounded bg-muted px-1">{rootDomain || "educompass.com"}</code> are
          platform-managed and go live immediately after reserved-word screening. Custom domains
          require DNS TXT ownership verification. Maximum {maxDomains} domains.
        </p>
      </div>

      {/* Domain list */}
      {domains === null ? (
        <div className="flex min-h-[20vh] items-center justify-center text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading domains…
        </div>
      ) : domains.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card p-10 text-center">
          <Globe className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">No domains yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add your first subdomain above, e.g. <code>mycampus.{rootDomain || "educompass.com"}</code>
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {domains.map((d) => (
            <div key={d.id} className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span className="font-mono text-sm font-semibold">{d.domain}</span>
                <span
                  className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", STATUS_BADGE[d.status] ?? "bg-muted")}
                >
                  {d.status === "PENDING_VERIFICATION" ? "Pending verification" : d.status === "ACTIVE" ? "Active" : "Deactivated"}
                </span>
                {d.isPrimary ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    <Star className="h-3 w-3" /> Primary
                  </span>
                ) : null}
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {d.type === "SUBDOMAIN" ? "Platform subdomain" : "Custom domain"}
                </span>
                <div className="ml-auto flex items-center gap-1.5">
                  {d.type === "CUSTOM" && !d.verified ? (
                    <Button size="sm" variant="outline" onClick={() => void action(d.id, "verify")} disabled={busy === d.id + "verify"}>
                      {busy === d.id + "verify" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />}
                      Verify
                    </Button>
                  ) : null}
                  {d.verified ? (
                    d.active ? (
                      <Button size="sm" variant="ghost" onClick={() => void action(d.id, "deactivate", `Deactivate ${d.domain}? It will stop resolving to your portal.`)} disabled={busy !== null}>
                        <Ban className="mr-1.5 h-3.5 w-3.5" /> Deactivate
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => void action(d.id, "activate")} disabled={busy !== null}>
                        <Check className="mr-1.5 h-3.5 w-3.5" /> Activate
                      </Button>
                    )
                  ) : null}
                  {d.verified && d.active && !d.isPrimary ? (
                    <Button size="sm" variant="ghost" onClick={() => void action(d.id, "set-primary")} disabled={busy !== null}>
                      <Star className="mr-1.5 h-3.5 w-3.5" /> Set primary
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => void remove(d.id, d.domain)}
                    disabled={busy !== null}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* DNS instructions for pending custom domains */}
              {d.type === "CUSTOM" && !d.verified ? (
                <div className="mt-3 space-y-2 rounded-md bg-muted/50 p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" /> Prove ownership — publish this DNS record, then click Verify
                  </div>
                  {d.dnsInstructions.map((ins) => (
                    <div key={ins.host} className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-2 text-xs">
                      <span className="rounded bg-muted px-1.5 py-1 font-mono font-semibold">{ins.recordType}</span>
                      <div className="min-w-0">
                        <div className="font-mono">{ins.host}</div>
                        <div className="truncate font-mono text-muted-foreground">{ins.value}</div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          void navigator.clipboard?.writeText(ins.value)
                          toast.success("Token copied")
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  {d.lastError ? (
                    <div className="flex items-start gap-2 text-xs text-destructive">
                      <RefreshCcw className="mt-0.5 h-3 w-3" /> {d.lastError}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {d.type === "SUBDOMAIN" ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Platform-managed subdomain — verified automatically. DNS for{" "}
                  <code className="rounded bg-muted px-1">*.{rootDomain}</code> is operated by the EduCompass platform.
                </p>
              ) : d.verified ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Verified {d.verifiedAt ? new Date(d.verifiedAt).toLocaleString() : ""} — ask the platform operator
                  to point this hostname at the deployment (see the deployment guide).
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg border border-dashed bg-muted/30 p-4 text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">How routing works</p>
        <p className="mt-1">
          A request is served with your branding only when its hostname is a verified + active
          domain of this institution. Unverified, deactivated, or unknown hostnames get the
          standard EduCompass experience — a hostname can never be claimed by two institutions,
          and suspended institutions&apos; portals park safely.
        </p>
      </div>
    </div>
  )
}
