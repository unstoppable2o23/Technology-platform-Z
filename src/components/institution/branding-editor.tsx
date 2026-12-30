"use client"

/**
 * BrandingEditor — the white-label configuration interface (Steps 2 + 3).
 *
 * Tabs:
 *   Logos       — upload / clear main, dark, login logos + favicon
 *   Colours     — the 8 validated colour tokens
 *   Typography  — allowlisted font families, weights, size preset
 *   Messages    — display name, welcome message, tagline, contact info…
 *
 * A LIVE PREVIEW panel mirrors the running app (sidebar / header / cards /
 * buttons) with the IN-PROGRESS (unsaved) theme applied through the same
 * validated CSS-variable projection used in production — so what you see is
 * exactly what saving produces. Nothing is stored until Save; Reset restores
 * the EduCompass defaults. Every value is validated server-side again (zod)
 * — this UI is convenience, not the security boundary.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import {
  AlertTriangle,
  Check,
  Image as ImageIcon,
  Loader2,
  Monitor,
  Palette,
  RefreshCcw,
  Save,
  Type,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  BRANDING_COLOR_KEYS,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_PRESETS,
  HEADING_WEIGHTS,
  type BrandingText,
  type BrandingTheme,
} from "@/lib/tenant/branding"
import { cn } from "@/lib/utils"

type BrandingPayload = {
  institution: { id: string; name: string; code: string }
  theme: BrandingTheme
  text: BrandingText
  logos: { main: string | null; dark: string | null; login: string | null; favicon: string | null }
  isDefault: boolean
  defaults: { theme: BrandingTheme; text: BrandingText }
}

const COLOR_LABELS: Record<string, string> = {
  primary: "Primary colour",
  secondary: "Secondary colour",
  accent: "Accent (highlights)",
  background: "Background",
  sidebar: "Sidebar",
  header: "Header",
  text: "Text",
  button: "Buttons",
}

const COLOR_HINTS: Record<string, string> = {
  primary: "Buttons, links, active states",
  secondary: "Subtle surfaces, chips",
  accent: "Hover backgrounds, badges",
  background: "Page background",
  sidebar: "Navigation sidebar",
  header: "Top navigation bar",
  text: "Main text colour",
  button: "Call-to-action buttons",
}

export function BrandingEditor() {
  const [payload, setPayload] = useState<BrandingPayload | null>(null)
  const [theme, setTheme] = useState<BrandingTheme | null>(null)
  const [text, setText] = useState<BrandingText | null>(null)
  const [logos, setLogos] = useState<BrandingPayload["logos"] | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({})

  useEffect(() => {
    fetch("/api/institution/branding")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data: BrandingPayload) => {
        setPayload(data)
        setTheme(data.theme)
        setText(data.text)
        setLogos(data.logos)
      })
      .catch((status) => {
        toast.error(status === 403 ? "You do not have permission to manage branding." : "Failed to load branding.")
      })
  }, [])

  const patchTheme = (patch: Partial<BrandingTheme>) => {
    setTheme((t) => (t ? { ...t, ...patch } : t))
    setDirty(true)
  }
  const patchText = (patch: Partial<BrandingText>) => {
    setText((t) => (t ? { ...t, ...patch } : t))
    setDirty(true)
  }

  const save = useCallback(async () => {
    if (!theme || !text) return
    setSaving(true)
    try {
      const res = await fetch("/api/institution/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme, text }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error === "INVALID_THEME" || data.error === "INVALID_TEXT"
          ? `Invalid values: ${data.details?.join("; ")}`
          : data.error || "Save failed")
        return
      }
      setPayload(data.branding)
      setTheme(data.branding.theme)
      setText(data.branding.text)
      setDirty(false)
      toast.success("Branding saved — reload your institution portal to see it live.")
    } finally {
      setSaving(false)
    }
  }, [theme, text])

  const reset = useCallback(async () => {
    if (!confirm("Reset ALL branding (colours, typography, messages and logos) to the EduCompass defaults?")) return
    setResetting(true)
    try {
      const res = await fetch("/api/institution/branding", { method: "POST" })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Reset failed")
        return
      }
      setPayload(data.branding)
      setTheme(data.branding.theme)
      setText(data.branding.text)
      setLogos(data.branding.logos)
      setDirty(false)
      toast.success("Branding reset to EduCompass defaults.")
    } finally {
      setResetting(false)
    }
  }, [])

  const uploadLogo = useCallback(async (slot: string, file: File) => {
    setUploading(slot)
    try {
      const form = new FormData()
      form.append("slot", slot)
      form.append("file", file)
      const res = await fetch("/api/institution/branding/logo", { method: "POST", body: form })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Upload failed")
        return
      }
      setLogos((l) => (l ? { ...l, [slot]: data.dataUrl } : l))
      toast.success(`${COLOR_LABELS[slot] ?? slot} updated.`)
    } finally {
      setUploading(null)
    }
  }, [])

  const clearLogo = useCallback(async (slot: string) => {
    const res = await fetch(`/api/institution/branding/logo?slot=${slot}`, { method: "DELETE" })
    const data = await res.json()
    if (!res.ok) {
      toast.error(data.error || "Failed to clear logo")
      return
    }
    setLogos((l) => (l ? { ...l, [slot]: null } : l))
  }, [])

  if (!payload || !theme || !text || !logos) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading branding…
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Institution Branding</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure the white-label identity of{" "}
            <span className="font-medium text-foreground">{payload.institution.name}</span>. Changes
            affect only your institution — never other tenants, never the main platform.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={reset} disabled={resetting || dirty}>
            {resetting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCcw className="mr-2 h-4 w-4" />}
            Reset to defaults
          </Button>
          <Button onClick={save} disabled={!dirty || saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save changes
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Editor */}
        <Tabs defaultValue="logos" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="logos" className="gap-1.5"><ImageIcon className="h-3.5 w-3.5" /> Logos</TabsTrigger>
            <TabsTrigger value="colors" className="gap-1.5"><Palette className="h-3.5 w-3.5" /> Colours</TabsTrigger>
            <TabsTrigger value="type" className="gap-1.5"><Type className="h-3.5 w-3.5" /> Typography</TabsTrigger>
            <TabsTrigger value="text" className="gap-1.5"><Monitor className="h-3.5 w-3.5" /> Messages</TabsTrigger>
          </TabsList>

          {/* ---- Logos ---- */}
          <TabsContent value="logos" className="mt-4 space-y-4">
            <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
              Accepted: PNG, JPEG, GIF, WebP, ICO or SVG (SVGs with scripts are rejected) · max 512 KB
              per logo, 128 KB for favicons. Images are validated server-side.
            </div>
            {(["main", "dark", "login", "favicon"] as const).map((slot) => (
              <div key={slot} className="flex items-center justify-between gap-4 rounded-lg border bg-card p-4">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{COLOR_LABELS[slot] ?? slot}</div>
                  <div className="mt-2 flex h-14 items-center justify-center rounded-md border bg-[repeating-conic-gradient(#f0f0f0_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-2">
                    {logos[slot] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logos[slot]!} alt={slot} className="max-h-12 w-auto object-contain" />
                    ) : (
                      <span className="text-xs text-muted-foreground">Not set — EduCompass default is used</span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <input
                    ref={(el) => { fileInputs.current[slot] = el }}
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/x-icon"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void uploadLogo(slot, f)
                      e.target.value = ""
                    }}
                  />
                  <Button variant="outline" size="sm" onClick={() => fileInputs.current[slot]?.click()} disabled={uploading === slot}>
                    {uploading === slot ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                    Upload
                  </Button>
                  {logos[slot] ? (
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void clearLogo(slot)}>
                      Remove
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </TabsContent>

          {/* ---- Colours ---- */}
          <TabsContent value="colors" className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {BRANDING_COLOR_KEYS.map((key) => (
                <div key={key} className="rounded-lg border bg-card p-4">
                  <Label className="text-sm font-semibold">{COLOR_LABELS[key]}</Label>
                  <p className="mb-3 text-xs text-muted-foreground">{COLOR_HINTS[key]}</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={theme.colors[key]}
                      onChange={(e) => {
                        patchTheme({ colors: { ...theme.colors, [key]: e.target.value } })
                      }}
                      className="h-9 w-12 cursor-pointer rounded-md border bg-transparent p-1"
                      aria-label={`${COLOR_LABELS[key]} picker`}
                    />
                    <Input
                      value={theme.colors[key]}
                      onChange={(e) => {
                        const v = e.target.value.toLowerCase()
                        if (/^#[0-9a-f]{0,6}$/.test(v)) {
                          patchTheme({ colors: { ...theme.colors, [key]: v } })
                        }
                      }}
                      className="font-mono text-sm"
                      maxLength={7}
                    />
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          {/* ---- Typography ---- */}
          <TabsContent value="type" className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border bg-card p-4">
                <Label className="text-sm font-semibold">Heading font family</Label>
                <p className="mb-2 text-xs text-muted-foreground">Applied to headings via --tenant-font-heading</p>
                <select
                  value={theme.typography.headingFamily}
                  onChange={(e) => patchTheme({ typography: { ...theme.typography, headingFamily: e.target.value as BrandingTheme["typography"]["headingFamily"] } })}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {FONT_FAMILY_OPTIONS.map((f) => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <Label className="text-sm font-semibold">Body font family</Label>
                <p className="mb-2 text-xs text-muted-foreground">Applied to body text via --tenant-font-body</p>
                <select
                  value={theme.typography.fontFamily}
                  onChange={(e) => patchTheme({ typography: { ...theme.typography, fontFamily: e.target.value as BrandingTheme["typography"]["fontFamily"] } })}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {FONT_FAMILY_OPTIONS.map((f) => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <Label className="text-sm font-semibold">Heading weight</Label>
                <select
                  value={theme.typography.headingWeight}
                  onChange={(e) => patchTheme({ typography: { ...theme.typography, headingWeight: e.target.value as BrandingTheme["typography"]["headingWeight"] } })}
                  className="mt-2 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {HEADING_WEIGHTS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
              <div className="rounded-lg border bg-card p-4">
                <Label className="text-sm font-semibold">Body weight</Label>
                <select
                  value={theme.typography.bodyWeight}
                  onChange={(e) => patchTheme({ typography: { ...theme.typography, bodyWeight: e.target.value as BrandingTheme["typography"]["bodyWeight"] } })}
                  className="mt-2 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {HEADING_WEIGHTS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
              <div className="rounded-lg border bg-card p-4 sm:col-span-2">
                <Label className="text-sm font-semibold">Font size preset</Label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {FONT_SIZE_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      onClick={() => patchTheme({ typography: { ...theme.typography, fontScale: p.key } })}
                      className={cn(
                        "rounded-md border px-3 py-2 text-sm transition-colors",
                        theme.typography.fontScale === p.key
                          ? "border-primary bg-primary/10 font-medium text-primary"
                          : "hover:bg-accent",
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>

          {/* ---- Messages / general ---- */}
          <TabsContent value="text" className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ["displayName", "Institution display name", "Shown in the header, login page and browser title (max 80 chars)"],
                ["shortName", "Short name", "Compact name used in tight spaces (max 30 chars)"],
                ["welcomeMessage", "Welcome message", "Shown on the login page hero (max 200 chars)"],
                ["tagline", "Tagline", "Small uppercase subtitle under the name (max 160 chars)"],
                ["footerText", "Footer text", "Optional footer line (max 200 chars)"],
                ["contactEmail", "Contact email", "Shown in the footer and on the login page"],
                ["contactPhone", "Contact phone", "Shown in the footer"],
                ["websiteUrl", "Website URL", "Institution's own website (https://…)"],
              ] as const).map(([field, label, hint]) => (
                <div key={field} className={cn("rounded-lg border bg-card p-4", field === "welcomeMessage" || field === "tagline" || field === "footerText" ? "sm:col-span-2" : "")}>
                  <Label className="text-sm font-semibold">{label}</Label>
                  <p className="mb-2 text-xs text-muted-foreground">{hint}</p>
                  <Input
                    type={field === "contactEmail" ? "email" : field === "websiteUrl" ? "url" : "text"}
                    value={String((text as unknown as Record<string, string | null>)[field] ?? "")}
                    onChange={(e) => patchText({ [field]: e.target.value } as unknown as Partial<BrandingText>)}
                  />
                </div>
              ))}
            </div>
            <div className="rounded-lg border bg-card p-4">
              <Label className="text-sm font-semibold">Social media links</Label>
              <p className="mb-3 text-xs text-muted-foreground">Optional https:// links shown with your public page.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["twitter", "linkedin", "facebook", "instagram", "youtube"] as const).map((k) => (
                  <div key={k}>
                    <Label className="text-xs capitalize text-muted-foreground">{k}</Label>
                    <Input
                      type="url"
                      value={text.socialLinks[k] ?? ""}
                      onChange={(e) => patchText({ socialLinks: { ...text.socialLinks, [k]: e.target.value } })}
                      placeholder="https://…"
                    />
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Live preview */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-xl border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <Monitor className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-semibold">Live preview</span>
              <span className={cn("ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium", dirty ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800")}>
                {dirty ? "Unsaved changes" : "Saved"}
              </span>
            </div>
            <div className="p-4">
              <ThemePreview theme={theme} text={text} logo={logos.main ?? logos.login} />
            </div>
            <div className="border-t px-4 py-3 text-xs text-muted-foreground">
              Preview applies the same validated token projection used in
              production. Platform-level surfaces (dark mode) stay readable —
              only the hue tokens are bridged in dark mode.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Mini application preview — mirrors the real component structure with the
// in-progress theme projected through the SAME css-var bridge.
// ---------------------------------------------------------------------------
function ThemePreview({ theme, text, logo }: { theme: BrandingTheme; text: BrandingText; logo: string | null }) {
  const [dark, setDark] = useState(false)
  const style = useMemo(() => {
    const c = theme.colors
    const t = theme.typography
    const scale = FONT_SIZE_PRESETS.find((p) => p.key === t.fontScale)?.scale ?? 1
    const darkSurface = dark
    const bg = darkSurface ? "#101915" : c.background
    const surface = darkSurface ? "#16221e" : "#ffffff"
    const fg = darkSurface ? "#e8f5ee" : c.text
    const mutedFg = darkSurface ? "#8a9d93" : "#5a6b63"
    const sidebarBg = darkSurface ? "#121b17" : c.sidebar
    const headerBg = darkSurface ? "#131d18" : c.header
    const secondary = darkSurface ? "#1e2c27" : c.secondary
    const accent = darkSurface ? "#1a3a2e" : c.accent
    return {
      "--pv-bg": bg,
      "--pv-surface": surface,
      "--pv-fg": fg,
      "--pv-muted": mutedFg,
      "--pv-sidebar": sidebarBg,
      "--pv-header": headerBg,
      "--pv-secondary": secondary,
      "--pv-accent": accent,
      "--pv-primary": darkSurface ? lighten(c.primary, 0.12) : c.primary,
      "--pv-on-primary": readable(c.primary),
      "--pv-border": darkSurface ? "rgba(255,255,255,.1)" : "#e0e8e4",
      "--pv-font-heading": FONT_FAMILY_OPTIONS.find((f) => f.key === t.headingFamily)?.stack ?? "inherit",
      "--pv-font-body": FONT_FAMILY_OPTIONS.find((f) => f.key === t.fontFamily)?.stack ?? "inherit",
      "--pv-scale": String(scale),
      fontSize: `calc(14px * ${scale})`,
    } as React.CSSProperties
  }, [theme, dark])

  const t = theme.typography
  return (
    <div>
      <button
        onClick={() => setDark((d) => !d)}
        className="mb-2 rounded-md border px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-accent"
        style={{ borderColor: "var(--pv-border)" }}
      >
        {dark ? "☀ Light preview" : "🌙 Dark preview"}
      </button>
      <div className="overflow-hidden rounded-lg border" style={{ borderColor: "var(--pv-border)", background: "var(--pv-bg)", color: "var(--pv-fg)", fontFamily: "var(--pv-font-body)" }}>
        {/* header */}
        <div className="flex items-center gap-2 border-b px-3 py-2" style={{ background: "var(--pv-header)", borderColor: "var(--pv-border)" }}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="h-6 w-auto object-contain" />
          ) : (
            <div className="flex h-6 w-6 items-center justify-center rounded-md text-white" style={{ background: "var(--pv-primary)" }}>
              <Check className="h-3.5 w-3.5" />
            </div>
          )}
          <span style={{ fontFamily: "var(--pv-font-heading)", fontWeight: t.headingWeight === "bold" ? 700 : 600 }}>
            {text.displayName || "EduCompass"}
          </span>
          <span className="ml-auto rounded px-2 py-1 text-[10px] font-semibold" style={{ background: "var(--pv-primary)", color: "var(--pv-on-primary)" }}>
            Log in
          </span>
        </div>
        <div className="flex">
          {/* sidebar */}
          <div className="hidden w-32 flex-col gap-1 border-r p-2 sm:flex" style={{ background: "var(--pv-sidebar)", borderColor: "var(--pv-border)" }}>
            {["Dashboard", "Assessments", "Universities", "Career Match"].map((item, i) => (
              <div
                key={item}
                className="rounded px-2 py-1 text-[11px]"
                style={i === 0 ? { background: "var(--pv-accent)", color: "var(--pv-primary)" } : { color: "var(--pv-muted)" }}
              >
                {item}
              </div>
            ))}
          </div>
          {/* body */}
          <div className="flex-1 space-y-2 p-3">
            <div style={{ fontFamily: "var(--pv-font-heading)", fontWeight: 700, fontSize: "1.1em" }}>
              Welcome back, Priya
            </div>
            <div className="rounded-md border p-2" style={{ background: "var(--pv-surface)", borderColor: "var(--pv-border)" }}>
              <div className="text-[11px]" style={{ color: "var(--pv-muted)" }}>{text.welcomeMessage || "Your complete guide to studying in India and abroad."}</div>
              <div className="mt-2 flex gap-1.5">
                <span className="rounded-md px-2.5 py-1 text-[10px] font-semibold" style={{ background: "var(--pv-primary)", color: "var(--pv-on-primary)" }}>
                  {text.tagline || "Get started"}
                </span>
                <span className="rounded-md border px-2.5 py-1 text-[10px]" style={{ borderColor: "var(--pv-border)", color: "var(--pv-muted)" }}>
                  Learn more
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-md border p-2" style={{ background: "var(--pv-surface)", borderColor: "var(--pv-border)" }}>
                  <div className="h-1.5 w-6 rounded" style={{ background: "var(--pv-primary)" }} />
                  <div className="mt-1.5 h-1 w-full rounded" style={{ background: "var(--pv-secondary)" }} />
                  <div className="mt-1 h-1 w-2/3 rounded" style={{ background: "var(--pv-secondary)" }} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t px-3 py-1.5 text-[10px]" style={{ borderColor: "var(--pv-border)", background: "var(--pv-secondary)", color: "var(--pv-muted)" }}>
          {text.footerText || `© ${new Date().getFullYear()} ${text.displayName || "EduCompass"}`}
        </div>
      </div>
      {contrastWarnings(theme).length > 0 ? (
        <div className="mt-2 flex items-start gap-2 rounded-md bg-amber-50 p-2 text-[11px] text-amber-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <div>
            <strong>Contrast warning:</strong> {contrastWarnings(theme).join(" · ")} — consider
            adjusting for readability.
          </div>
        </div>
      ) : null}
    </div>
  )
}

function readable(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const adj = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const l = 0.2126 * adj(r) + 0.7152 * adj(g) + 0.0722 * adj(b)
  return l > 0.45 ? "#0f1f1a" : "#ffffff"
}

function lighten(hex: string, amount: number): string {
  const num = parseInt(hex.replace("#", ""), 16)
  const r = Math.round(((num >> 16) & 0xff) + (255 - ((num >> 16) & 0xff)) * amount)
  const g = Math.round((((num >> 8) & 0xff) + (255 - ((num >> 8) & 0xff)) * amount))
  const b = Math.round(((num & 0xff) + (255 - (num & 0xff)) * amount))
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}

function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const r = parseInt(hex.slice(1, 3), 16) / 255
    const g = parseInt(hex.slice(3, 5), 16) / 255
    const b = parseInt(hex.slice(5, 7), 16) / 255
    const adj = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * adj(r) + 0.7152 * adj(g) + 0.0722 * adj(b)
  }
  const l1 = lum(a)
  const l2 = lum(b)
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
  return (hi + 0.05) / (lo + 0.05)
}

function contrastWarnings(theme: BrandingTheme): string[] {
  const warnings: string[] = []
  const c = theme.colors
  if (contrastRatio(readable(c.primary), c.primary) < 4.5) warnings.push("primary button text")
  if (contrastRatio(c.text, c.background) < 4.5) warnings.push("text on background")
  if (contrastRatio(c.text, "#ffffff") < 4.5) warnings.push("text on cards")
  return warnings
}
