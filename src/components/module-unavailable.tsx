"use client"

/**
 * ModuleUnavailable — the friendly "module not enabled" state shown when an
 * institution member opens a page whose module the institution disabled.
 * (The API layer enforces the real boundary — this is UX, not security.)
 */

import { useAppStore, type ViewName } from "@/lib/store"
import { useTenantBrand } from "@/components/tenant-brand"
import { VIEW_MODULE_MAP, MODULE_LABELS } from "@/lib/tenant/module-view-map"
import { Puzzle } from "lucide-react"
import { Button } from "@/components/ui/button"

export function ModuleUnavailable({ view, onHome }: { view: ViewName; onHome?: () => void }) {
  const brand = useTenantBrand()
  const setView = useAppStore((s) => s.setView)
  const moduleKey = VIEW_MODULE_MAP[view]
  const moduleLabel = MODULE_LABELS[moduleKey] ?? moduleKey

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Puzzle className="h-7 w-7" />
      </div>
      <h2 className="mt-5 text-2xl font-bold">{moduleLabel} is not available</h2>
      <p className="mt-2 text-muted-foreground">
        {brand
          ? `${brand.displayName} has not enabled the ${moduleLabel} module for its members.`
          : `The ${moduleLabel} module is not enabled for your account.`}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        If you believe this is a mistake, please contact your institution administrator.
      </p>
      <Button
        className="mt-6"
        onClick={() => (onHome ? onHome() : setView("home"))}
      >
        Back to home
      </Button>
    </div>
  )
}
