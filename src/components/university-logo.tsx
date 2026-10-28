"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { Building2 } from "lucide-react"

interface UniversityLogoProps {
  /** University name — used for alt text and initials fallback */
  name: string
  /** University website URL — e.g. "https://www.mit.edu" */
  website?: string | null
  /** Size variant */
  size?: "sm" | "md" | "lg"
  className?: string
}

const SIZE_CLASSES = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-14 w-14 text-base",
}

// Pixel sizes for each variant — used for the image request
const SIZE_PX = {
  sm: 64,
  md: 96,
  lg: 128,
}

/**
 * Renders a university logo by fetching the institution's branding from
 * multiple sources (in priority order for best quality). Falls back to an
 * initials avatar if no logo can be loaded.
 *
 * Source priority (highest quality first):
 * 1. Clearbit Logo API — serves high-resolution company/university logos by domain
 * 2. Google Favicon service (sz=128) — favicons scaled up
 *
 * Copyright note: logos are fetched from the institution's own website domain
 * via public services. Used for identification in a directory context with
 * links to official websites. All logos remain trademarks of their respective
 * owners.
 */
export function UniversityLogo({
  name,
  website,
  size = "md",
  className,
}: UniversityLogoProps) {
  const [sourceIndex, setSourceIndex] = useState(0)
  const [allFailed, setAllFailed] = useState(false)

  // Extract domain from website URL
  const domain = (() => {
    if (!website) return ""
    try {
      const url = new URL(website.startsWith("http") ? website : `https://${website}`)
      return url.hostname
    } catch {
      return ""
    }
  })()

  const px = SIZE_PX[size]

  // Ordered list of logo sources — tried in sequence until one loads.
  // DuckDuckGo serves higher-resolution icons than Google's favicon service.
  const sources: string[] = domain
    ? [
        // 1. DuckDuckGo Icons — higher-res (often 128×128+), more reliable
        `https://icons.duckduckgo.com/ip3/${domain}.ico`,
        // 2. Google favicon at max available size (fallback)
        `https://www.google.com/s2/favicons?domain=${domain}&sz=256`,
      ]
    : []

  const currentSrc = sources[sourceIndex]

  // Generate initials from the university name
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("")

  const handleError = () => {
    if (sourceIndex < sources.length - 1) {
      setSourceIndex((i) => i + 1)
    } else {
      setAllFailed(true)
    }
  }

  // If the loaded image is too small (≤32px), it will look blurry when
  // upscaled — fall through to the next source or initials.
  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.naturalWidth <= 32 && img.naturalHeight <= 32) {
      // Too small — try next source or fall back to initials
      if (sourceIndex < sources.length - 1) {
        setSourceIndex((i) => i + 1)
      } else {
        setAllFailed(true)
      }
    }
  }

  const showLogo = currentSrc && !allFailed

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10",
        SIZE_CLASSES[size],
        className
      )}
      role="img"
      aria-label={`${name} logo`}
    >
      {showLogo ? (
        <img
          key={currentSrc}
          src={currentSrc}
          alt={`${name} logo`}
          width={px}
          height={px}
          className="h-full w-full object-contain p-1.5 [image-rendering:-webkit-optimize-contrast]"
          loading="lazy"
          onLoad={handleLoad}
          onError={handleError}
        />
      ) : (
        <span className="font-bold text-primary">
          {initials || <Building2 className="h-4 w-4" />}
        </span>
      )}
    </div>
  )
}
