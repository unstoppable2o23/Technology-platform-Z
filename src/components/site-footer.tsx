"use client"

import { useAppStore, type ViewName } from "@/lib/store"
import { Mail, Phone, MapPin, ShieldCheck } from "lucide-react"
import { BrandMark, useTenantBrand } from "@/components/tenant-brand"
import { isViewAllowedForState } from "@/lib/tenant/module-view-map"

const footerLinks: { title: string; links: { label: string; view?: ViewName }[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Study Abroad", view: "abroad" },
      { label: "Courses", view: "courses" },
      { label: "Universities", view: "universities" },
      { label: "Entrance Exams", view: "exams" },
    ],
  },
  {
    title: "Plan & Fund",
    links: [
      { label: "Scholarships", view: "scholarships" },
      { label: "Career Library", view: "careers" },
      { label: "Psychometric Tests", view: "tests" },
      { label: "Career Match", view: "recommendations" },
    ],
  },
  {
    title: "Account",
    links: [{ label: "Student Dashboard", view: "dashboard" }],
  },
]

export function SiteFooter() {
  const setView = useAppStore((s) => s.setView)
  const tenantBrand = useTenantBrand()
  const moduleState = useAppStore((s) => s.moduleState)
  const visibleSections = footerLinks
    .map((s) => ({ ...s, links: s.links.filter((l) => !l.view || isViewAllowedForState(moduleState, l.view)) }))
    .filter((s) => s.links.length > 0)

  const openDisclaimer = () => {
    if (typeof window !== "undefined" && (window as any).openDisclaimer) {
      ;(window as any).openDisclaimer()
    }
  }

  return (
    <footer className="mt-auto border-t border-border/60 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BrandMark size={36} />
              <span className="text-lg font-bold">{tenantBrand?.displayName ?? "EduCompass"}</span>
            </div>
            <p className="text-sm text-muted-foreground">
              {tenantBrand?.welcomeMessage ??
                "Your complete guide to studying in India and abroad. Explore courses, universities, exams, scholarships, and discover your ideal career path."}
            </p>
          </div>

          {visibleSections.map((section) => (
            <div key={section.title}>
              <h3 className="mb-3 text-sm font-semibold">{section.title}</h3>
              <ul className="space-y-2">
                {section.links.map((link) => (
                  <li key={link.label}>
                    <button
                      onClick={() => link.view && setView(link.view)}
                      className="text-sm text-muted-foreground transition-colors hover:text-primary"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3 className="mb-3 text-sm font-semibold">Contact</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> {tenantBrand?.contactEmail ?? "hello@educompass.com"}
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4" /> {tenantBrand?.contactPhone ?? "+91 98765 43210"}
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4" /> Bengaluru, India
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border/60 pt-6 text-sm text-muted-foreground sm:flex-row">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p>
              © {new Date().getFullYear()}{" "}
              {tenantBrand?.displayName ?? "EduCompass"}.{" "}
              {tenantBrand?.footerText || "All rights reserved."}
            </p>
            <button
              onClick={openDisclaimer}
              className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-primary"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Disclaimer &amp; Data Sources
            </button>
          </div>
          <p>Built for students, by educators.</p>
        </div>
      </div>
    </footer>
  )
}
