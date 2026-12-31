"use client"

/**
 * WebsiteEditor (Step 9) — the institution public website configuration.
 * A FOUNDATION (not a CMS): headline/about/contact + which public education
 * features to surface. The result powers /p/<institution-code> and the
 * institution's own domain landing page. Content is plain validated text
 * rendered escaped.
 */

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { ExternalLink, Globe, Loader2, Plus, Save, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

type SiteConfig = {
  enabled: boolean
  headline: string
  subheadline: string
  about: string[]
  bannerUrl: string | null
  ctaLabel: string
  contactEmail: string | null
  contactPhone: string | null
  address: string
  footerNote: string
  publicFeatures: string[]
}

const FEATURES = [
  { key: "country_explorer", label: "Country Explorer" },
  { key: "university_explorer", label: "University Explorer" },
  { key: "course_explorer", label: "Course Explorer" },
  { key: "career_library", label: "Career Library" },
  { key: "scholarships", label: "Scholarships" },
  { key: "mock_tests", label: "Mock Tests" },
  { key: "psychometric_assessments", label: "Psychometric Assessments" },
]

export function WebsiteEditor() {
  const [config, setConfig] = useState<SiteConfig | null>(null)
  const [institutionCode, setInstitutionCode] = useState("")
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    fetch("/api/institution/website")
      .then(async (r) => {
        const me = await fetch("/api/institutions/me").then((res) => res.json()).catch(() => null)
        if (me?.memberships) {
          const active = me.memberships.find((m: { live: boolean }) => m.live)
          if (active) setInstitutionCode(active.institutionCode)
        }
        return r.ok ? r.json() : Promise.reject(r.status)
      })
      .then((data) => setConfig({ ...data.config, contactEmail: data.config.contact.email, contactPhone: data.config.contact.phone }))
      .catch((status) => {
        toast.error(status === 403 ? "You do not have permission to manage the public website." : "Failed to load configuration.")
      })
  }, [])

  const patch = (p: Partial<SiteConfig>) => {
    setConfig((c) => (c ? { ...c, ...p } : c))
    setDirty(true)
  }

  const save = useCallback(async () => {
    if (!config) return
    setSaving(true)
    try {
      const payload = {
        ...config,
        contactEmail: config.contactEmail ?? "",
        contactPhone: config.contactPhone ?? "",
      }
      const res = await fetch("/api/institution/website", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.details?.join("; ") || data.error || "Save failed")
        return
      }
      toast.success("Public website configuration saved.")
      setDirty(false)
    } finally {
      setSaving(false)
    }
  }, [config])

  if (!config) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading configuration…
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Public Website</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure the public-facing institutional page — a branded landing experience
            at <code className="rounded bg-muted px-1">/p/{institutionCode || "your-code"}</code>{" "}
            and your institution domain. This is a foundation for future institution-specific
            landing pages, not a full CMS.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {institutionCode ? (
            <Button variant="outline" asChild>
              <a href={`/p/${institutionCode}`} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> View page
              </a>
            </Button>
          ) : null}
          <Button onClick={save} disabled={!dirty || saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save
          </Button>
        </div>
      </div>

      {/* Publish toggle */}
      <div className="flex items-center justify-between rounded-lg border bg-card p-4">
        <div>
          <div className="text-sm font-semibold">Publish public page</div>
          <div className="text-xs text-muted-foreground">
            When enabled, the public page is live at /p/{institutionCode || "…"} for ACTIVE institutions.
          </div>
        </div>
        <Switch checked={config.enabled} onCheckedChange={(v) => patch({ enabled: v })} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-4 sm:col-span-2">
          <Label className="text-sm font-semibold">Headline</Label>
          <Input
            value={config.headline}
            onChange={(e) => patch({ headline: e.target.value })}
            placeholder={`Welcome to your institution`}
            className="mt-1.5"
          />
          <Label className="mt-4 text-sm font-semibold">Subheadline</Label>
          <Input
            value={config.subheadline}
            onChange={(e) => patch({ subheadline: e.target.value })}
            placeholder="Guidance, assessments and career planning for our students"
            className="mt-1.5"
          />
        </div>

        {/* About paragraphs */}
        <div className="rounded-lg border bg-card p-4 sm:col-span-2">
          <Label className="text-sm font-semibold">About your institution</Label>
          <p className="mb-2 text-xs text-muted-foreground">Up to 6 short paragraphs. Plain text — rendered safely.</p>
          <div className="space-y-2">
            {config.about.map((para, i) => (
              <div key={i} className="flex items-start gap-2">
                <Input
                  value={para}
                  onChange={(e) => {
                    const about = [...config.about]
                    about[i] = e.target.value
                    patch({ about })
                  }}
                  placeholder="Paragraph…"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-destructive"
                  aria-label={`Remove paragraph ${i + 1}`}
                  onClick={() => patch({ about: config.about.filter((_, j) => j !== i) })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          {config.about.length < 6 ? (
            <Button variant="outline" size="sm" className="mt-2" onClick={() => patch({ about: [...config.about, ""] })}>
              <Plus className="mr-2 h-3.5 w-3.5" /> Add paragraph
            </Button>
          ) : null}
        </div>

        <div className="rounded-lg border bg-card p-4">
          <Label className="text-sm font-semibold">Call-to-action label</Label>
          <Input
            value={config.ctaLabel}
            onChange={(e) => patch({ ctaLabel: e.target.value })}
            placeholder="Explore the portal"
            className="mt-1.5"
          />
          <Label className="mt-4 text-sm font-semibold">Banner image URL (optional)</Label>
          <Input
            type="url"
            value={config.bannerUrl ?? ""}
            onChange={(e) => patch({ bannerUrl: e.target.value || null })}
            placeholder="https://…"
            className="mt-1.5"
          />
        </div>

        <div className="rounded-lg border bg-card p-4">
          <Label className="text-sm font-semibold">Contact details</Label>
          <Input
            type="email"
            value={config.contactEmail ?? ""}
            onChange={(e) => patch({ contactEmail: e.target.value || null })}
            placeholder="Contact email"
            className="mt-1.5"
          />
          <Input
            value={config.contactPhone ?? ""}
            onChange={(e) => patch({ contactPhone: e.target.value || null })}
            placeholder="Contact phone"
            className="mt-1.5"
          />
          <Input
            value={config.address}
            onChange={(e) => patch({ address: e.target.value })}
            placeholder="Address"
            className="mt-1.5"
          />
          <Label className="mt-4 text-sm font-semibold">Footer note</Label>
          <Input
            value={config.footerNote}
            onChange={(e) => patch({ footerNote: e.target.value })}
            placeholder="© 2027 Your Institution"
            className="mt-1.5"
          />
        </div>

        {/* Public features */}
        <div className="rounded-lg border bg-card p-4 sm:col-span-2">
          <Label className="text-sm font-semibold">Public education features</Label>
          <p className="mb-3 text-xs text-muted-foreground">
            Which EduCompass features to surface on the public page. (Full module access for
            members is managed under <strong>Modules</strong>.)
          </p>
          <div className="flex flex-wrap gap-2">
            {FEATURES.map((f) => {
              const on = config.publicFeatures.includes(f.key)
              return (
                <button
                  key={f.key}
                  onClick={() =>
                    patch({
                      publicFeatures: on
                        ? config.publicFeatures.filter((k) => k !== f.key)
                        : [...config.publicFeatures, f.key],
                    })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    on ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent",
                  )}
                >
                  <Globe className="h-3 w-3" /> {f.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
