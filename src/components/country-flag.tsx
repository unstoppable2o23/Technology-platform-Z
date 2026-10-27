"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

interface CountryFlagProps {
  /** ISO 3166-1 alpha-2 country code, e.g. "US", "GB", "IN" */
  code?: string | null
  /** Country name, for alt text */
  name?: string | null
  className?: string
  size?: "xs" | "sm" | "md" | "lg" | "xl"
  /** Render as a rounded "chip" (good for inline use in text) */
  rounded?: boolean
}

// Flag images are 3:2 aspect ratio. Sizes follow common UI needs.
const SIZE_CLASSES: Record<NonNullable<CountryFlagProps["size"]>, string> = {
  xs: "h-3 w-[18px]", // ~12x18
  sm: "h-3.5 w-[21px]", // ~14x21
  md: "h-4 w-6", // ~16x24
  lg: "h-6 w-9", // ~24x36
  xl: "h-10 w-16", // ~40x64
}

/**
 * Renders a real country flag as an SVG image (from flagcdn.com) keyed by the
 * country's ISO 3166-1 alpha-2 code. Falls back to a globe emoji if the code
 * is missing or the image fails to load.
 *
 * Use this instead of flag emoji — flag emoji don't render on Windows
 * (they show as two-letter codes), so SVG images are far more reliable.
 */
export function CountryFlag({
  code,
  name,
  className,
  size = "sm",
  rounded = false,
}: CountryFlagProps) {
  const [errored, setErrored] = useState(false)
  const c = (code || "").trim().toLowerCase()
  const showImg = c && !errored

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden align-middle",
        rounded ? "rounded-full" : "rounded-[3px]",
        SIZE_CLASSES[size],
        className
      )}
      aria-label={name ? `${name} flag` : undefined}
      role={name ? "img" : undefined}
    >
      {showImg ? (
        <img
          src={`https://flagcdn.com/${c}.svg`}
          alt={name ? `${name} flag` : ""}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setErrored(true)}
        />
      ) : (
        <span className="text-[0.9em] leading-none">🌍</span>
      )}
    </span>
  )
}
