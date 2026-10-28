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

/**
 * Renders a university logo by fetching the institution's own favicon from
 * their official website domain. Falls back to an initials avatar if the
 * favicon can't be loaded.
 *
 * Copyright note: the favicon is fetched directly from the university's own
 * website via Google's favicon service. It is the institution's own published
 * branding, used here for identification in a directory context with a link
 * to their official site. All logos remain trademarks of their respective
 * owners.
 */
export function UniversityLogo({
  name,
  website,
  size = "md",
  className,
}: UniversityLogoProps) {
  const [errored, setErrored] = useState(false)

  // Extract domain from website URL for the favicon service
  const domain = (() => {
    if (!website) return ""
    try {
      const url = new URL(website.startsWith("http") ? website : `https://${website}`)
      return url.hostname
    } catch {
      return ""
    }
  })()

  // Build favicon URL (Google's favicon service — free, no API key, reliable)
  // sz=128 gives a reasonably large icon for directory use
  const faviconUrl = domain
    ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128`
    : ""

  // Generate initials from the university name
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("")

  const showLogo = faviconUrl && !errored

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
          src={faviconUrl}
          alt={`${name} logo`}
          className="h-full w-full object-contain p-1"
          loading="lazy"
          onError={() => setErrored(true)}
        />
      ) : (
        <span className="font-bold text-primary">{initials || <Building2 className="h-4 w-4" />}</span>
      )}
    </div>
  )
}
