"use client"

/**
 * InstitutionPublicPage — the branded public institutional page rendered from
 * the institution's public-website configuration (Step 9 foundation).
 * All content is plain validated text rendered through React (auto-escaped);
 * images are validated data URLs from the branding slots.
 */

import { GraduationCap, Mail, Phone, MapPin, ArrowRight } from "lucide-react"
import type { BrandingTheme } from "@/lib/tenant/branding"

type SitePayload = {
  enabled: boolean
  headline: string
  subheadline: string
  about: string[]
  bannerUrl: string | null
  ctaLabel: string
  contact: { email: string | null; phone: string | null; address: string }
  footerNote: string
  publicFeatures: string[]
}

const FEATURE_LABELS: Record<string, string> = {
  country_explorer: "Country Explorer",
  university_explorer: "University Explorer",
  course_explorer: "Course Explorer",
  career_library: "Career Library",
  scholarships: "Scholarships",
  mock_tests: "Mock Tests",
  psychometric_assessments: "Psychometric Assessments",
}

export function InstitutionPublicPage({
  institution,
  site,
}: {
  institution: {
    code: string
    name: string
    displayName: string
    tagline: string
    logos: { main: string | null; dark: string | null; login: string | null; favicon: string | null }
    theme: BrandingTheme
  }
  site: SitePayload
}) {
  const primary = institution.theme.colors.primary
  const background = institution.theme.colors.background
  const text = institution.theme.colors.text
  const logo = institution.logos.main ?? institution.logos.login

  return (
    <div className="min-h-screen" style={{ background, color: text }}>
      {/* Banner */}
      <header
        className="relative overflow-hidden text-white"
        style={{ background: `linear-gradient(140deg, ${primary}, ${shade(primary, -16)})` }}
      >
        {site.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={site.bannerUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
        ) : null}
        <div className="relative mx-auto max-w-5xl px-6 py-16">
          <div className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={institution.displayName} className="h-12 w-auto object-contain" />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                <GraduationCap className="h-6 w-6" />
              </div>
            )}
            <div className="leading-tight">
              <div className="text-xl font-bold">{institution.displayName}</div>
              <div className="text-xs uppercase tracking-wider opacity-80">{institution.tagline}</div>
            </div>
          </div>
          <h1 className="mt-8 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
            {site.headline || `Welcome to ${institution.displayName}`}
          </h1>
          {site.subheadline ? (
            <p className="mt-3 max-w-2xl text-base opacity-90">{site.subheadline}</p>
          ) : null}
          <a
            href="/login"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold"
            style={{ color: primary }}
          >
            {site.ctaLabel || "Explore the portal"}
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </header>

      {/* About */}
      {site.about.length > 0 ? (
        <section className="mx-auto max-w-5xl px-6 py-14">
          <h2 className="text-2xl font-bold">About {institution.displayName}</h2>
          <div className="mt-4 space-y-4">
            {site.about.map((paragraph, i) => (
              <p key={i} className="max-w-3xl leading-relaxed opacity-90">
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      ) : null}

      {/* Public features */}
      {site.publicFeatures.length > 0 ? (
        <section className="mx-auto max-w-5xl px-6 pb-14">
          <h2 className="text-2xl font-bold">Education features</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {site.publicFeatures.map((f) => (
              <span
                key={f}
                className="rounded-full px-4 py-1.5 text-sm font-medium"
                style={{ background: institution.theme.colors.accent, color: primary }}
              >
                {FEATURE_LABELS[f] ?? f}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {/* Contact + footer */}
      <footer className="border-t px-6 py-10" style={{ borderColor: `${text}22` }}>
        <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 text-sm opacity-90">
            {site.contact.email ? (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 opacity-70" />
                <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>
              </div>
            ) : null}
            {site.contact.phone ? (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 opacity-70" /> {site.contact.phone}
              </div>
            ) : null}
            {site.contact.address ? (
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 opacity-70" /> {site.contact.address}
              </div>
            ) : null}
          </div>
          <div className="text-xs opacity-70">
            {site.footerNote || `© ${new Date().getFullYear()} ${institution.displayName}`}
            {" · "}
            <a href="/" className="underline" style={{ color: primary }}>
              Powered by EduCompass
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}

function shade(hex: string, percent: number): string {
  const num = parseInt(hex.replace("#", ""), 16)
  const amt = Math.round(2.55 * percent)
  const r = Math.min(255, Math.max(0, (num >> 16) + amt))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt))
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt))
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}
