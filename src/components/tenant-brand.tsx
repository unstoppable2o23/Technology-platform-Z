"use client"

/**
 * Tenant brand access for client components (header, footer, login page…).
 * The brand is loaded once by <Providers> from /api/tenant/resolve (public,
 * host-resolved server-side) and kept in the app store. When no institution
 * domain is active, the platform EduCompass identity is used.
 */

import { GraduationCap } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAppStore } from "@/lib/store"
import { VIEW_MODULE_MAP } from "@/lib/tenant/module-view-map"

export function useTenantBrand() {
  return useAppStore((s) => s.tenantBrand)
}

export function useModuleAllowed(moduleKey: string): boolean {
  const state = useAppStore((s) => s.moduleState)
  if (!state || !state.enforced) return true
  return state.modules[moduleKey] !== false
}

export function useViewAllowed(view: string): boolean {
  const state = useAppStore((s) => s.moduleState)
  if (!state || !state.enforced) return true
  const key = VIEW_MODULE_MAP[view]
  if (!key) return true
  return state.modules[key] !== false
}

/**
 * Institution logo / platform fallback mark.
 * The image source is a validated data URL produced by validateLogoUpload
 * (magic-byte checked, script-screened for SVG) — rendered via <img> only.
 */
export function BrandMark({
  className,
  size = 32,
  variant = "main",
}: {
  className?: string
  size?: number
  variant?: "main" | "login"
}) {
  const brand = useTenantBrand()
  const src = variant === "login" ? brand?.logos.login ?? brand?.logos.main : brand?.logos.main
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={src}
        alt={brand?.displayName ?? "EduCompass"}
        style={{ height: size, width: "auto", maxWidth: size * 4 }}
        className={cn("object-contain", className)}
      />
    )
  }
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm",
        className,
      )}
      style={{ height: size, width: size }}
    >
      <GraduationCap style={{ height: size * 0.55, width: size * 0.55 }} />
    </div>
  )
}
