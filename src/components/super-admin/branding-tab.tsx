"use client"

/**
 * SuperAdminBrandingTab — central branding management for a single
 * institution (Step 3: "Super Admin must be able to view and manage
 * institution branding through the central administrative interface").
 *
 * Uses the /api/super-admin/institutions/[id]/branding endpoints (same
 * validated service layer as the institution-admin interface). Every write
 * is audited in TenantAuditLog.
 */

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Loader2, Palette, RefreshCcw, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiFetch } from "@/components/super-admin/api"
import { BRANDING_COLOR_KEYS } from "@/lib/tenant/branding"

type BrandingPayload = {
  institution: { id: string; name: string; code: string }
  theme: { colors: Record<string, string>; typography: Record<string, string> }
  text: {
    displayName: string
    shortName: string
    tagline: string
    welcomeMessage: string
    footerText: string
    contactEmail: string | null
    contactPhone: string | null
    websiteUrl: string | null
  }
  logos: { main: string | null; dark: string | null; login: string | null; favicon: string | null }
  isDefault: boolean
}

const COLOR_LABELS: Record<string, string> = {
  primary: "Primary",
  secondary: "Secondary",
  accent: "Accent",
  background: "Background",
  sidebar: "Sidebar",
  header: "Header",
  text: "Text",
  button: "Buttons",
}

export function BrandingSection({ id }: { id: string }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ["super-admin", "institution-branding", id],
    queryFn: () => apiFetch<BrandingPayload>(`/api/super-admin/institutions/${id}/branding`),
  })

  const [theme, setTheme] = React.useState<BrandingPayload["theme"] | null>(null)
  const [text, setText] = React.useState<BrandingPayload["text"] | null>(null)
  const [dirty, setDirty] = React.useState(false)

  React.useEffect(() => {
    if (data && !theme) {
      setTheme(structuredClone(data.theme))
      setText({ ...data.text })
    }
  }, [data, theme])

  const save = useMutation({
    mutationFn: async () => {
      await apiFetch(`/api/super-admin/institutions/${id}/branding`, {
        method: "PUT",
        body: JSON.stringify({ theme, text }),
      })
    },
    onSuccess: () => {
      toast.success("Institution branding saved")
      setDirty(false)
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution-branding", id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const reset = useMutation({
    mutationFn: async () => {
      await apiFetch(`/api/super-admin/institutions/${id}/branding`, { method: "POST" })
    },
    onSuccess: () => {
      toast.success("Branding reset to EduCompass defaults")
      setTheme(null)
      setText(null)
      setDirty(false)
      void qc.invalidateQueries({ queryKey: ["super-admin", "institution-branding", id] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (isLoading) {
    return (
      <div className="flex min-h-[20vh] items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading branding…
      </div>
    )
  }
  if (!data || !theme || !text) {
    return <div className="text-sm text-muted-foreground">Branding unavailable.</div>
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Palette className="h-4 w-4" /> Branding — {data.institution.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            {data.isDefault
              ? "Using EduCompass defaults — no institution branding configured."
              : "Custom branding is active on this institution's verified domains."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={reset.isPending}
            onClick={() => {
              if (confirm("Reset this institution's branding to EduCompass defaults?")) reset.mutate()
            }}
          >
            <RefreshCcw className="size-4" /> Reset
          </Button>
          <Button size="sm" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            <Save className="size-4" /> {save.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      {/* Current logos */}
      <div className="flex flex-wrap gap-3">
        {(["main", "dark", "login", "favicon"] as const).map((slot) => (
          <div key={slot} className="flex items-center gap-2 rounded-lg border bg-card p-2">
            <div className="flex h-10 w-20 items-center justify-center rounded bg-muted">
              {data.logos[slot] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.logos[slot]!} alt={slot} className="max-h-8 w-auto object-contain" />
              ) : (
                <span className="text-[10px] text-muted-foreground">default</span>
              )}
            </div>
            <span className="text-xs capitalize text-muted-foreground">{slot}</span>
          </div>
        ))}
      </div>

      {/* Colours */}
      <div>
        <Label className="text-sm font-semibold">Colours</Label>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {BRANDING_COLOR_KEYS.map((key) => (
            <div key={key} className="flex items-center gap-2 rounded-lg border bg-card p-2">
              <input
                type="color"
                value={theme.colors[key]}
                onChange={(e) => {
                  setTheme({ ...theme, colors: { ...theme.colors, [key]: e.target.value } })
                  setDirty(true)
                }}
                className="h-8 w-10 cursor-pointer rounded border bg-transparent p-0.5"
                aria-label={COLOR_LABELS[key]}
              />
              <div className="min-w-0">
                <div className="text-xs font-medium">{COLOR_LABELS[key]}</div>
                <div className="font-mono text-[10px] text-muted-foreground">{theme.colors[key]}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Identity texts */}
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ["displayName", "Display name"],
          ["shortName", "Short name"],
          ["tagline", "Tagline"],
          ["welcomeMessage", "Welcome message"],
          ["footerText", "Footer text"],
          ["contactEmail", "Contact email"],
          ["contactPhone", "Contact phone"],
          ["websiteUrl", "Website URL"],
        ] as const).map(([field, label]) => (
          <div key={field} className={field === "welcomeMessage" || field === "footerText" ? "sm:col-span-2" : ""}>
            <Label className="text-xs text-muted-foreground">{label}</Label>
            <Input
              value={(text as unknown as Record<string, string | null>)[field] ?? ""}
              onChange={(e) => {
                setText({ ...text, [field]: e.target.value })
                setDirty(true)
              }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
