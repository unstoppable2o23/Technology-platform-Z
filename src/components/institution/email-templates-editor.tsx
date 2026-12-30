"use client"

/**
 * EmailTemplatesEditor (Step 8) — template CONFIGURATION + PREVIEW system.
 *
 * IMPORTANT (honest capability statement): EduCompass has NO email delivery
 * provider integrated. This editor configures and previews templates; it does
 * NOT send emails and never claims to. When a provider is connected later,
 * these templates are the single source used by the delivery layer.
 *
 * Security: subjects/bodies are plain text with allowlisted {{placeholders}}
 * only; unknown placeholders are rejected on save; the preview renders fully
 * escaped (no HTML input, no template injection).
 */

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Eye, Loader2, Mail, RotateCcw, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

type TemplateRow = {
  key: string
  label: string
  description: string
  availablePlaceholders: string[]
  defaultSubject: string
  defaultBody: string
  override: { subject: string; body: string; footerOverride: string | null; enabled: boolean } | null
}

type Overrides = Record<string, { subject: string; body: string; footerOverride: string | null; enabled: boolean }>

export function EmailTemplatesEditor() {
  const [templates, setTemplates] = useState<TemplateRow[] | null>(null)
  const [placeholders, setPlaceholders] = useState<Record<string, string>>({})
  const [overrides, setOverrides] = useState<Overrides>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ subject: string; text: string; html: string } | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch("/api/institution/email-templates")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        setTemplates(data.templates)
        setPlaceholders(data.placeholders ?? {})
        setSelected(data.templates[0]?.key ?? null)
        const o: Overrides = {}
        for (const t of data.templates as TemplateRow[]) {
          if (t.override) o[t.key] = { ...t.override, footerOverride: t.override.footerOverride ?? "" }
        }
        setOverrides(o)
      })
      .catch((status) => {
        toast.error(status === 403 ? "You do not have permission to manage email templates." : "Failed to load templates.")
        setTemplates([])
      })
  }, [])

  const current = templates?.find((t) => t.key === selected) ?? null
  const effective = (t: TemplateRow) => overrides[t.key] ?? { subject: t.defaultSubject, body: t.defaultBody, footerOverride: "", enabled: true }
  const isOverridden = (t: TemplateRow) => !!overrides[t.key]

  const setOverride = (key: string, patch: Partial<Overrides[string]>) => {
    setOverrides((o) => {
      const base = o[key] ?? { subject: "", body: "", footerOverride: "", enabled: true }
      return { ...o, [key]: { ...base, ...patch } }
    })
  }

  const previewCurrent = useCallback(async () => {
    if (!current) return
    setPreviewing(true)
    try {
      const res = await fetch("/api/institution/email-templates/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateKey: current.key }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Preview failed")
        return
      }
      setPreview(data)
    } finally {
      setPreviewing(false)
    }
  }, [current])

  const save = useCallback(async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/institution/email-templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(overrides),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.details?.join("; ") || data.error || "Save failed")
        return
      }
      toast.success("Templates saved.")
    } finally {
      setSaving(false)
    }
  }, [overrides])

  const resetOne = (key: string) => {
    setOverrides((o) => {
      const copy = { ...o }
      delete copy[key]
      return copy
    })
  }

  if (!templates) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading templates…
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Email Templates</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure the institution-branded email templates used for student
            communication. Available placeholders are substituted automatically.
          </p>
        </div>
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save templates
        </Button>
      </div>

      {/* Honest capability notice */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <Mail className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Configuration + preview only.</strong> No email delivery provider is
          connected to EduCompass yet — nothing is sent from this system. These templates
          are stored, validated and previewed here; they will be used by the delivery
          integration when one is added.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Template list */}
        <div className="space-y-1.5">
          {templates.map((t) => (
            <button
              key={t.key}
              onClick={() => setSelected(t.key)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg border bg-card p-3 text-left text-sm transition-colors",
                selected === t.key ? "border-primary bg-primary/5 font-semibold" : "hover:bg-accent",
              )}
            >
              <span className="min-w-0 truncate">{t.label}</span>
              {isOverridden(t) ? (
                <span className="ml-2 shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  Custom
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {/* Editor */}
        {current ? (
          <div className="space-y-4">
            <div className="rounded-lg border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">{current.label}</h2>
                  <p className="text-xs text-muted-foreground">{current.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground">Enabled</Label>
                  <Switch
                    checked={effective(current).enabled}
                    onCheckedChange={(v) => setOverride(current.key, { enabled: v })}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <Label className="text-sm font-semibold">Subject</Label>
                  <Input
                    value={effective(current).subject}
                    onChange={(e) => setOverride(current.key, { subject: e.target.value })}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label className="text-sm font-semibold">Body</Label>
                  <textarea
                    value={effective(current).body}
                    onChange={(e) => setOverride(current.key, { body: e.target.value })}
                    rows={10}
                    className="mt-1.5 w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Plain text only — newlines are preserved. Available placeholders:{" "}
                    {current.availablePlaceholders.map((p) => (
                      <code key={p} className="mx-0.5 rounded bg-muted px-1">{`{{${p}}}`}</code>
                    ))}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-semibold">Footer override (optional)</Label>
                  <Input
                    value={effective(current).footerOverride ?? ""}
                    onChange={(e) => setOverride(current.key, { footerOverride: e.target.value })}
                    placeholder="Institution branding footer is used when empty"
                    className="mt-1.5"
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={previewCurrent} disabled={previewing}>
                  {previewing ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Eye className="mr-2 h-3.5 w-3.5" />}
                  Preview
                </Button>
                {isOverridden(current) ? (
                  <Button variant="ghost" size="sm" onClick={() => resetOne(current.key)}>
                    <RotateCcw className="mr-2 h-3.5 w-3.5" /> Reset to default
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Preview */}
            {preview ? (
              <div className="rounded-lg border bg-card">
                <div className="border-b px-4 py-3 text-sm font-semibold">Preview — {preview.subject}</div>
                <div className="p-4">
                  <div
                    className="overflow-hidden rounded-md border"
                    // Preview HTML is produced by renderEmailTemplate with full escaping.
                    dangerouslySetInnerHTML={{ __html: preview.html }}
                  />
                </div>
                <details className="border-t px-4 py-3">
                  <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
                    Plain-text version
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap text-xs">{preview.text}</pre>
                </details>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Placeholder reference */}
      <div className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold">Placeholder reference</h3>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {Object.entries(placeholders).map(([k, v]) => (
            <div key={k} className="text-xs">
              <code className="rounded bg-muted px-1 font-mono">{`{{${k}}}`}</code>{" "}
              <span className="text-muted-foreground">— {v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
