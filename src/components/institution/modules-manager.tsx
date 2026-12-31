"use client"

/**
 * InstitutionModulesManager (Step 7C).
 *
 * Institution administrators view and configure the availability of the 19
 * existing modules for THEIR institution. Platform-level policy is enforced
 * server-side: modules the platform has withdrawn (platformAllowed=false)
 * cannot be enabled here — the PUT is rejected with 403 PLATFORM_DISABLED.
 */

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Loader2, Puzzle, Save, ShieldAlert } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

type ModuleRow = {
  moduleKey: string
  label: string
  platformDefault: boolean
  enabled: boolean
  platformAllowed: boolean
  /** PHASE 5: false = not included in the current subscription plan. */
  planEntitled?: boolean
  planName?: string | null
  configured: boolean
}

export function InstitutionModulesManager() {
  const [modules, setModules] = useState<ModuleRow[] | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch("/api/institution/modules")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => setModules(data.modules))
      .catch((status) => {
        toast.error(status === 403 ? "You do not have permission to manage modules." : "Failed to load modules.")
        setModules([])
      })
  }, [])

  const toggle = (key: string, enabled: boolean) => {
    setModules((ms) =>
      ms ? ms.map((m) => (m.moduleKey === key ? { ...m, enabled } : m)) : ms,
    )
    setDirty(true)
  }

  const save = useCallback(async () => {
    if (!modules) return
    setSaving(true)
    try {
      const res = await fetch("/api/institution/modules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modules: modules.map((m) => ({ moduleKey: m.moduleKey, enabled: m.enabled })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.message || data.error || "Save failed")
        await fetch("/api/institution/modules")
          .then((r) => r.json())
          .then((d) => setModules(d.modules))
        setDirty(false)
        return
      }
      toast.success("Module availability saved — members see the change on next page load.")
      setDirty(false)
    } finally {
      setSaving(false)
    }
  }, [modules])

  if (!modules) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading modules…
      </div>
    )
  }

  const enabledCount = modules.filter((m) => m.enabled).length

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Modules</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose which of the {modules.length} EduCompass modules are available to your
            members. Disabled modules disappear from navigation and their APIs reject
            requests from your members. Platform-level users keep full access.
          </p>
        </div>
        <Button onClick={save} disabled={!dirty || saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save changes
        </Button>
      </div>

      <div className="rounded-lg border bg-card p-3 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{enabledCount}</span> of {modules.length} modules enabled
        {dirty ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Unsaved changes</span> : null}
      </div>

      <div className="grid gap-2">
        {modules.map((m) => (
          <div
            key={m.moduleKey}
            className={cn(
              "flex items-center justify-between gap-4 rounded-lg border bg-card p-4",
              !m.platformAllowed && "opacity-75",
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  m.enabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                )}
              >
                <Puzzle className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold">{m.label}</div>
                <div className="text-xs text-muted-foreground">
                  {!m.platformAllowed
                    ? "Withdrawn by the platform — contact EduCompass support"
                    : m.planEntitled === false
                      ? `Not included in your plan (${m.planName ?? "current subscription"}) — contact the platform operator to upgrade`
                      : m.enabled
                        ? "Available to your members"
                        : "Hidden from your members"}
                </div>
              </div>
            </div>
            {m.platformAllowed && m.planEntitled !== false ? (
              <Switch checked={m.enabled} onCheckedChange={(v) => toggle(m.moduleKey, v)} />
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                <ShieldAlert className="h-3 w-3" />
                {m.platformAllowed ? "Not in plan" : "Platform-locked"}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
