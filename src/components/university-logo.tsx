"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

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
 * The initials are always rendered as a background layer — the logo image
 * is layered on top once it successfully loads. This means there's never a
 * broken/empty state: users always see either the logo or clean initials.
 *
 * Source priority (highest quality first):
 * 1. DuckDuckGo Icons — higher-res icons, reliable
 * 2. Google Favicon service (sz=256) — fallback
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
  const [logoVisible, setLogoVisible] = useState(false)

  // Extract domain from website URL
  const domain = (() => {
    if (!website) return ""
    try {
      const url = new URL(
        website.startsWith("http") ? website : `https://${website}`
      )
      return url.hostname
    } catch {
      return ""
    }
  })()

  const px = SIZE_PX[size]

  // Domain without "www." prefix — some icon services find better icons
  // for the bare domain (e.g. nus.edu.sg vs www.nus.edu.sg)
  const bareDomain = domain.replace(/^www\./, "")

  // Ordered list of logo sources — tried in sequence until one loads.
  // icon.horse often finds higher-quality icons than DuckDuckGo/Google for
  // non-Western university domains (.edu.cn, .edu.hk, .edu.sg).
  const sources: string[] = domain
    ? [
        // 1. icon.horse — finds high-quality icons from the site itself
        `https://icon.horse/icon/${domain}`,
        // 2. icon.horse with bare domain (no www)
        `https://icon.horse/icon/${bareDomain}`,
        // 3. DuckDuckGo Icons
        `https://icons.duckduckgo.com/ip3/${domain}.ico`,
        // 4. Google favicon at max available size
        `https://www.google.com/s2/favicons?domain=${domain}&sz=256`,
        // 5. Google favicon with bare domain
        `https://www.google.com/s2/favicons?domain=${bareDomain}&sz=256`,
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
      setLogoVisible(false)
      if (sourceIndex < sources.length - 1) {
        setSourceIndex((i) => i + 1)
      } else {
        setAllFailed(true)
      }
    } else {
      // Good quality — show the logo
      setLogoVisible(true)
    }
  }

  const hasLogo = currentSrc && !allFailed && logoVisible

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/10",
        SIZE_CLASSES[size],
        className
      )}
      role="img"
      aria-label={`${name} logo`}
    >
      {/* Initials layer — always visible as the background/fallback */}
      <span className="font-bold text-primary">{initials}</span>

      {/* Logo image layer — rendered on top once it loads successfully */}
      {hasLogo && currentSrc && (
        <img
          key={currentSrc}
          src={currentSrc}
          alt={`${name} logo`}
          width={px}
          height={px}
          className="absolute inset-0 h-full w-full object-contain p-1.5 [image-rendering:-webkit-optimize-contrast]"
          loading="lazy"
          onLoad={handleLoad}
          onError={handleError}
        />
      )}

      {/* Hidden preloader img — loads the next candidate without showing it.
          Once it loads successfully (good quality), logoVisible flips to true
          and the visible img renders on top. */}
      {currentSrc && !allFailed && !logoVisible && (
        <img
          src={currentSrc}
          alt=""
          className="hidden"
          onLoad={handleLoad}
          onError={handleError}
        />
      )}
    </div>
  )
}
