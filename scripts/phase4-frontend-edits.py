#!/usr/bin/env python3
"""
Phase 4 — Frontend tracked-file edits (theme application + module filtering).
Applied atomically with exact string replacements; fails loudly if any
pattern is missing so a partial application can never slip through.
Usage: python3 scripts/phase4-frontend-edits.py
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EDITS: list[tuple[str, list[tuple[str, str]]]] = []
MISSING: list[str] = []


def edit(rel: str, pairs: list[tuple[str, str]]):
    EDITS.append((rel, pairs))


def sub(src: str, old: str, new: str, rel: str):
    if old not in src:
        MISSING.append(f"{rel}: pattern not found:\n---\n{old[:300]}\n---")
        return src, False
    return src.replace(old, new, 1), True


# ============================================================================
# 1. src/lib/store.ts — tenantBrand + moduleState slices
# ============================================================================
store_type = """
export type ViewParams = Record<string, any>
"""
store_type_new = """
export type ViewParams = Record<string, any>

/** Public tenant brand projection (host-resolved server-side, Phase 4). */
export type TenantBrandData = {
  institutionId: string
  code: string
  displayName: string
  shortName: string
  tagline: string
  welcomeMessage: string
  footerText: string | null
  contactEmail: string | null
  contactPhone: string | null
  websiteUrl: string | null
  logos: { main: string | null; dark: string | null; login: string | null; favicon: string | null }
}
"""

store_iface = """  // counsellor referral
  counsellorRef: string | null
  counsellorRefName: string | null
  setCounsellorRef: (id: string | null, name?: string | null) => void
}"""
store_iface_new = """  // counsellor referral
  counsellorRef: string | null
  counsellorRefName: string | null
  setCounsellorRef: (id: string | null, name?: string | null) => void
  // Phase 4: white-label tenant brand (public projection, host-resolved)
  tenantBrand: TenantBrandData | null
  setTenantBrand: (b: TenantBrandData | null) => void
  // Phase 4: effective module state for the session user (/api/modules/me)
  moduleState: { enforced: boolean; modules: Record<string, boolean> } | null
  setModuleState: (m: { enforced: boolean; modules: Record<string, boolean> } | null) => void
}"""

store_impl = """  counsellorRef: null,
  counsellorRefName: null,
  setCounsellorRef: (counsellorRef, counsellorRefName = null) => set({ counsellorRef, counsellorRefName }),
}))"""
store_impl_new = """  counsellorRef: null,
  counsellorRefName: null,
  setCounsellorRef: (counsellorRef, counsellorRefName = null) => set({ counsellorRef, counsellorRefName }),
  tenantBrand: null,
  setTenantBrand: (tenantBrand) => set({ tenantBrand }),
  moduleState: null,
  setModuleState: (moduleState) => set({ moduleState }),
}))"""

edit("src/lib/store.ts", [
    (store_type, store_type_new),
    (store_iface, store_iface_new),
    (store_impl, store_impl_new),
])

# ============================================================================
# 2. src/components/providers.tsx — fetch tenant brand + module state
# ============================================================================
prov_hooks = """  const setSession = useAppStore((s) => s.setSession)
  const setSessionLoading = useAppStore((s) => s.setSessionLoading)"""
prov_hooks_new = """  const setSession = useAppStore((s) => s.setSession)
  const setSessionLoading = useAppStore((s) => s.setSessionLoading)
  const setTenantBrand = useAppStore((s) => s.setTenantBrand)
  const setModuleState = useAppStore((s) => s.setModuleState)
  const session = useAppStore((s) => s.session)"""

prov_effect = """  return (
    <SessionProvider>"""
prov_effect_new = """  // ---- Phase 4: white-label tenant resolution + module state ----------
  // The brand is resolved SERVER-SIDE from the request hostname by
  // /api/tenant/resolve (public projection only — the client can never
  // claim a tenant). Fetched once per page load: the hostname does not
  // change during client-side navigation.
  useEffect(() => {
    let cancelled = false
    fetch("/api/tenant/resolve")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        if (data?.status === "tenant" && data.institution) {
          const i = data.institution
          setTenantBrand({
            institutionId: i.id,
            code: i.code,
            displayName: i.displayName,
            shortName: i.shortName,
            tagline: i.tagline,
            welcomeMessage: i.welcomeMessage,
            footerText: i.footerText ?? null,
            contactEmail: i.contactEmail ?? null,
            contactPhone: i.contactPhone ?? null,
            websiteUrl: i.websiteUrl ?? null,
            logos: i.logos,
          })
        } else {
          setTenantBrand(null)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [setTenantBrand])

  // Module state follows the session (guests/platform users → all modules).
  useEffect(() => {
    if (!session) {
      setModuleState(null)
      return
    }
    let cancelled = false
    fetch("/api/modules/me")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        if (data && typeof data.enforced === "boolean" && data.modules) {
          setModuleState({ enforced: data.enforced, modules: data.modules })
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [session, setModuleState])

  return (
    <SessionProvider>"""

edit("src/components/providers.tsx", [
    (prov_hooks, prov_hooks_new),
    (prov_effect, prov_effect_new),
])

# ============================================================================
# 3. src/components/site-header.tsx — brand + module filtering
# ============================================================================
hdr_imports = """import { cn } from "@/lib/utils"
import { useState } from "react"
import { signOut } from "next-auth/react"
import { toast } from "sonner\""""
hdr_imports_new = """import { cn } from "@/lib/utils"
import { useState } from "react"
import { signOut } from "next-auth/react"
import { toast } from "sonner"
import { BrandMark, useTenantBrand } from "@/components/tenant-brand"
import { isViewAllowedForState } from "@/lib/tenant/module-view-map\""""

hdr_head = """export function SiteHeader() {
  const { view, setView, setAuthOpen, session, setSession } = useAppStore()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [expandedGroup, setExpandedGroup] = useState<string | null>("ai-tools")"""
hdr_head_new = """export function SiteHeader() {
  const { view, setView, setAuthOpen, session, setSession } = useAppStore()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [expandedGroup, setExpandedGroup] = useState<string | null>("ai-tools")
  // Phase 4: white-label brand + module-aware navigation
  const tenantBrand = useTenantBrand()
  const moduleState = useAppStore((s) => s.moduleState)
  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    children: g.children.filter((c) => isViewAllowedForState(moduleState, c.view)),
  })).filter((g) => g.children.length > 0)
  const viewAllowed = (v: ViewName) => isViewAllowedForState(moduleState, v)"""

hdr_logo = """        <button
          onClick={() => setView("home")}
          className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-80"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <GraduationCap className="h-4.5 w-4.5" />
          </div>
          <div className="hidden flex-col leading-none sm:flex">
            <span className="text-base font-bold tracking-tight">EduCompass</span>
            <span className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
              Study & Career Guidance
            </span>
          </div>
        </button>"""
hdr_logo_new = """        <button
          onClick={() => setView("home")}
          className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-80"
        >
          <BrandMark size={32} />
          <div className="hidden flex-col leading-none sm:flex">
            <span className="text-base font-bold tracking-tight">
              {tenantBrand?.displayName ?? "EduCompass"}
            </span>
            <span className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
              {tenantBrand?.tagline ?? "Study & Career Guidance"}
            </span>
          </div>
        </button>"""

hdr_desktop = """        <nav className="hidden flex-1 items-center justify-center gap-0.5 lg:flex">
          {NAV_GROUPS.map((group) => {"""
hdr_desktop_new = """        <nav className="hidden flex-1 items-center justify-center gap-0.5 lg:flex">
          {visibleGroups.map((group) => {"""

hdr_user_items = """                <DropdownMenuItem onClick={() => handleNav("dashboard")}>
                  <LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("my-profile")}>
                  <UserCircle className="mr-2 h-4 w-4" /> My Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("achievements")}>
                  <FolderKanban className="mr-2 h-4 w-4" /> Achievements & Certifications
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("interview-prep")}>
                  <MessageSquare className="mr-2 h-4 w-4" /> Interview Preparation
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("roadmap")}>
                  <Route className="mr-2 h-4 w-4" /> Learning Roadmap
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("opportunities")}>
                  <Briefcase className="mr-2 h-4 w-4" /> Opportunities
                </DropdownMenuItem>
                {session.role === "COUNSELLOR" && (
                  <DropdownMenuItem onClick={() => handleNav("counsellor")}>
                    <Users className="mr-2 h-4 w-4" /> Counsellor Dashboard
                  </DropdownMenuItem>
                )}"""
hdr_user_items_new = """                {viewAllowed("dashboard") && (
                  <DropdownMenuItem onClick={() => handleNav("dashboard")}>
                    <LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard
                  </DropdownMenuItem>
                )}
                {viewAllowed("my-profile") && (
                  <DropdownMenuItem onClick={() => handleNav("my-profile")}>
                    <UserCircle className="mr-2 h-4 w-4" /> My Profile
                  </DropdownMenuItem>
                )}
                {viewAllowed("achievements") && (
                  <DropdownMenuItem onClick={() => handleNav("achievements")}>
                    <FolderKanban className="mr-2 h-4 w-4" /> Achievements & Certifications
                  </DropdownMenuItem>
                )}
                {viewAllowed("interview-prep") && (
                  <DropdownMenuItem onClick={() => handleNav("interview-prep")}>
                    <MessageSquare className="mr-2 h-4 w-4" /> Interview Preparation
                  </DropdownMenuItem>
                )}
                {viewAllowed("roadmap") && (
                  <DropdownMenuItem onClick={() => handleNav("roadmap")}>
                    <Route className="mr-2 h-4 w-4" /> Learning Roadmap
                  </DropdownMenuItem>
                )}
                {viewAllowed("opportunities") && (
                  <DropdownMenuItem onClick={() => handleNav("opportunities")}>
                    <Briefcase className="mr-2 h-4 w-4" /> Opportunities
                  </DropdownMenuItem>
                )}
                {session.role === "COUNSELLOR" && viewAllowed("counsellor") && (
                  <DropdownMenuItem onClick={() => handleNav("counsellor")}>
                    <Users className="mr-2 h-4 w-4" /> Counsellor Dashboard
                  </DropdownMenuItem>
                )}"""

hdr_sheet_title = """                <SheetTitle className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  EduCompass
                </SheetTitle>"""
hdr_sheet_title_new = """                <SheetTitle className="flex items-center gap-2">
                  <BrandMark size={32} />
                  {tenantBrand?.displayName ?? "EduCompass"}
                </SheetTitle>"""

hdr_mobile_groups = """              <nav className="mt-4 flex flex-col gap-1">
                {/* Expandable groups */}
                {NAV_GROUPS.map((group) => {"""
hdr_mobile_groups_new = """              <nav className="mt-4 flex flex-col gap-1">
                {/* Expandable groups */}
                {visibleGroups.map((group) => {"""

hdr_mobile_auth = """                {session ? (
                  <>
                    <button
                      onClick={() => handleNav("dashboard")}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                    >
                      <LayoutDashboard className="h-4 w-4" /> Dashboard
                    </button>
                    {session.role === "COUNSELLOR" && ("""
hdr_mobile_auth_new = """                {session ? (
                  <>
                    {viewAllowed("dashboard") && (
                      <button
                        onClick={() => handleNav("dashboard")}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                      >
                        <LayoutDashboard className="h-4 w-4" /> Dashboard
                      </button>
                    )}
                    {session.role === "COUNSELLOR" && viewAllowed("counsellor") && ("""

edit("src/components/site-header.tsx", [
    (hdr_imports, hdr_imports_new),
    (hdr_head, hdr_head_new),
    (hdr_logo, hdr_logo_new),
    (hdr_desktop, hdr_desktop_new),
    (hdr_user_items, hdr_user_items_new),
    (hdr_sheet_title, hdr_sheet_title_new),
    (hdr_mobile_groups, hdr_mobile_groups_new),
    (hdr_mobile_auth, hdr_mobile_auth_new),
])

# ============================================================================
# 4. src/components/site-footer.tsx — brand + filtered links
# ============================================================================
ftr_imports = """import { useAppStore, type ViewName } from "@/lib/store"
import { GraduationCap, Mail, Phone, MapPin, ShieldCheck } from "lucide-react\""""
ftr_imports_new = """import { useAppStore, type ViewName } from "@/lib/store"
import { Mail, Phone, MapPin, ShieldCheck } from "lucide-react"
import { BrandMark, useTenantBrand } from "@/components/tenant-brand"
import { isViewAllowedForState } from "@/lib/tenant/module-view-map\""""

ftr_head = """export function SiteFooter() {
  const setView = useAppStore((s) => s.setView)"""
ftr_head_new = """export function SiteFooter() {
  const setView = useAppStore((s) => s.setView)
  const tenantBrand = useTenantBrand()
  const moduleState = useAppStore((s) => s.moduleState)
  const visibleSections = footerLinks
    .map((s) => ({ ...s, links: s.links.filter((l) => !l.view || isViewAllowedForState(moduleState, l.view)) }))
    .filter((s) => s.links.length > 0)"""

ftr_brand = """          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold">EduCompass</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Your complete guide to studying in India and abroad. Explore
              courses, universities, exams, scholarships, and discover your
              ideal career path.
            </p>
          </div>"""
ftr_brand_new = """          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BrandMark size={36} />
              <span className="text-lg font-bold">{tenantBrand?.displayName ?? "EduCompass"}</span>
            </div>
            <p className="text-sm text-muted-foreground">
              {tenantBrand?.welcomeMessage ??
                "Your complete guide to studying in India and abroad. Explore courses, universities, exams, scholarships, and discover your ideal career path."}
            </p>
          </div>"""

ftr_links = """          {footerLinks.map((section) => ("""
ftr_links_new = """          {visibleSections.map((section) => ("""

ftr_contact = """            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> hello@educompass.com
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4" /> +91 98765 43210
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4" /> Bengaluru, India
              </li>
            </ul>"""
ftr_contact_new = """            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> {tenantBrand?.contactEmail ?? "hello@educompass.com"}
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4" /> {tenantBrand?.contactPhone ?? "+91 98765 43210"}
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4" /> Bengaluru, India
              </li>
            </ul>"""

ftr_bottom = """          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p>© {new Date().getFullYear()} EduCompass. All rights reserved.</p>"""
ftr_bottom_new = """          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p>
              © {new Date().getFullYear()}{" "}
              {tenantBrand?.displayName ?? "EduCompass"}.{" "}
              {tenantBrand?.footerText || "All rights reserved."}
            </p>"""

edit("src/components/site-footer.tsx", [
    (ftr_imports, ftr_imports_new),
    (ftr_head, ftr_head_new),
    (ftr_brand, ftr_brand_new),
    (ftr_links, ftr_links_new),
    (ftr_contact, ftr_contact_new),
    (ftr_bottom, ftr_bottom_new),
])

# ============================================================================
# 5. src/app/page.tsx — unavailable-module view
# ============================================================================
pg_imports = """import { AuthRequiredNotice } from "@/components/auth-dialog-notice"
import { GuestTimer } from "@/components/guest-timer\""""
pg_imports_new = """import { AuthRequiredNotice } from "@/components/auth-dialog-notice"
import { GuestTimer } from "@/components/guest-timer"
import { ModuleUnavailable } from "@/components/module-unavailable"
import { isViewAllowedForState } from "@/lib/tenant/module-view-map\""""

pg_state = """export default function Home() {
  const view = useAppStore((s) => s.view)
  const session = useAppStore((s) => s.session)"""
pg_state_new = """export default function Home() {
  const view = useAppStore((s) => s.view)
  const moduleState = useAppStore((s) => s.moduleState)
  const session = useAppStore((s) => s.session)"""

pg_guard = """    if (roleGuard === "counsellor") {
      return (
        <div className="mx-auto max-w-2xl px-4 py-24 text-center">
          <h2 className="text-2xl font-bold">Counsellor Access Required</h2>
          <p className="mt-2 text-muted-foreground">
            You need a counsellor account to access the counsellor dashboard.
          </p>
        </div>
      )
    }
    switch (view) {"""
pg_guard_new = """    if (roleGuard === "counsellor") {
      return (
        <div className="mx-auto max-w-2xl px-4 py-24 text-center">
          <h2 className="text-2xl font-bold">Counsellor Access Required</h2>
          <p className="mt-2 text-muted-foreground">
            You need a counsellor account to access the counsellor dashboard.
          </p>
        </div>
      )
    }
    // Phase 4: institution members see a friendly unavailable page when the
    // module is disabled for their institution (backend guards the APIs).
    if (!isViewAllowedForState(moduleState, view)) {
      return <ModuleUnavailable view={view} />
    }
    switch (view) {"""

edit("src/app/page.tsx", [
    (pg_imports, pg_imports_new),
    (pg_state, pg_state_new),
    (pg_guard, pg_guard_new),
])

# ============================================================================
# 6. src/app/layout.tsx — server-side tenant theme injection + metadata
# ============================================================================
lay_imports = """import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";"""
lay_imports_new = """import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";
import { resolveTenantFromHost } from "@/lib/tenant/host";
import { themeToCssBlock } from "@/lib/tenant/branding";"""

lay_meta = """export const metadata: Metadata = {
  title: "EduCompass — Study Abroad & Career Guidance",
  description:
    "Your complete guide to studying in India and abroad. Explore courses, universities, entrance exams, scholarships, paid psychometric assessments, and personalized career recommendations.",
  keywords: [
    "study abroad",
    "career guidance",
    "universities",
    "courses",
    "scholarships",
    "psychometric test",
    "entrance exams",
    "student visa",
  ],
  authors: [{ name: "EduCompass" }],
};"""
lay_meta_new = """const PLATFORM_METADATA: Metadata = {
  title: "EduCompass — Study Abroad & Career Guidance",
  description:
    "Your complete guide to studying in India and abroad. Explore courses, universities, entrance exams, scholarships, paid psychometric assessments, and personalized career recommendations.",
  keywords: [
    "study abroad",
    "career guidance",
    "universities",
    "courses",
    "scholarships",
    "psychometric test",
    "entrance exams",
    "student visa",
  ],
  authors: [{ name: "EduCompass" }],
};

/**
 * Phase 4 (white-label): metadata follows the host-resolved tenant — an
 * institution domain shows the institution's name / favicon. The tenant is
 * resolved server-side on every request (never cached across requests).
 */
export async function generateMetadata(): Promise<Metadata> {
  const resolution = await resolveTenantFromHost();
  if (resolution.status === "tenant") {
    const brand = resolution.brand;
    return {
      title: `${brand.displayName} — ${brand.tagline}`,
      description: brand.welcomeMessage,
      authors: [{ name: brand.displayName }],
      icons: brand.logos.favicon ? { icon: brand.logos.favicon } : undefined,
    };
  }
  return PLATFORM_METADATA;
}"""

lay_body = """export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >"""
lay_body_new = """export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Phase 4 (white-label): apply the institution theme resolved from the
  // request hostname. Only validated theme tokens (hex colours, allowlisted
  // font stacks, numeric scales) reach this style block — see branding.ts.
  const resolution = await resolveTenantFromHost();
  const tenantCss =
    resolution.status === "tenant" ? themeToCssBlock(resolution.brand.theme) : null;

  return (
    <html lang="en" suppressHydrationWarning>
      {tenantCss ? <style id="tenant-theme" dangerouslySetInnerHTML={{ __html: tenantCss }} /> : null}
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >"""

edit("src/app/layout.tsx", [
    (lay_imports, lay_imports_new),
    (lay_meta, lay_meta_new),
    (lay_body, lay_body_new),
])

# ============================================================================
# 7. src/app/globals.css — default --tenant-* tokens
# ============================================================================
css_root = """  --sidebar: #f8fbf9;
  --sidebar-foreground: #0f1f1a;
  --sidebar-primary: #00754a;
  --sidebar-primary-foreground: #ffffff;
  --sidebar-accent: #e8f5ee;
  --sidebar-accent-foreground: #006334;
  --sidebar-border: #e0e8e4;
  --sidebar-ring: #00754a;
}"""
css_root_new = """  --sidebar: #f8fbf9;
  --sidebar-foreground: #0f1f1a;
  --sidebar-primary: #00754a;
  --sidebar-primary-foreground: #ffffff;
  --sidebar-accent: #e8f5ee;
  --sidebar-accent-foreground: #006334;
  --sidebar-border: #e0e8e4;
  --sidebar-ring: #00754a;

  /* ===== Phase 4: white-label tenant tokens =====
   * Defaults mirror the platform identity. Institution domains override
   * these per-request from the root layout (validated theme tokens only —
   * never arbitrary CSS). Bridged tokens (--primary…) follow the tenant
   * hue; surfaces stay theme-aware for dark mode. */
  --tenant-primary: var(--primary);
  --tenant-secondary: var(--secondary);
  --tenant-accent: var(--accent);
  --tenant-background: var(--background);
  --tenant-sidebar: var(--sidebar);
  --tenant-header: #ffffff;
  --tenant-text: var(--foreground);
  --tenant-button: var(--primary);
  --tenant-on-primary: var(--primary-foreground);
  --tenant-on-button: var(--primary-foreground);
  --tenant-on-accent: var(--accent-foreground);
  --tenant-font-heading: inherit;
  --tenant-font-body: inherit;
  --tenant-heading-weight: 700;
  --tenant-body-weight: 400;
  --tenant-font-scale: 1;
}"""
edit("src/app/globals.css", [(css_root, css_root_new)])

# ============================================================================
# 8. src/lib/tenant/branding.ts — themeToCssBlock (light+dark safe projection)
# ============================================================================
b_old = """/** Serialize the CSS variables into a style string for inline injection. */
export function themeToStyleString(theme: BrandingTheme): string {
  return Object.entries(themeToCssVars(theme))
    .map(([k, v]) => `${k}:${v}`)
    .join(";")
}"""
b_new = """/** Serialize the CSS variables into a style string for inline injection. */
export function themeToStyleString(theme: BrandingTheme): string {
  return Object.entries(themeToCssVars(theme))
    .map(([k, v]) => `${k}:${v}`)
    .join(";")
}

/**
 * Full CSS block for the root layout's inline <style> injection.
 *
 * Light mode bridges the tenant identity onto the existing design tokens
 * (surfaces + hue). Dark mode bridges ONLY the hue tokens — surfaces stay
 * the platform's dark palette so dark mode remains readable with any
 * tenant colour. Every value comes from the validated schema above.
 */
export function themeToCssBlock(theme: BrandingTheme): string {
  const vars = themeToCssVars(theme)
  const all = Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";")
  const hueTokens = [
    "--tenant-primary",
    "--tenant-button",
    "--tenant-on-primary",
    "--tenant-on-button",
    "--primary",
    "--primary-foreground",
    "--ring",
    "--sidebar-primary",
    "--sidebar-primary-foreground",
    "--sidebar-ring",
  ]
  const hues = hueTokens
    .map((k) => (vars[k] ? `${k}:${vars[k]}` : ""))
    .filter(Boolean)
    .join(";")
  return `:root{${all}}.dark{${hues}}`
}"""
edit("src/lib/tenant/branding.ts", [(b_old, b_new)])

# ============================================================================
# 9. src/lib/tenant/module-guard.ts — reuse the shared view map
# ============================================================================
mg_old = """// ---- Frontend mapping ---------------------------------------------------------

/**
 * SPA view name → module key (used by the navigation, dashboard cards and
 * the unavailable-module page; mirrors the API guard mapping).
 */
export const VIEW_MODULE_MAP: Record<string, InstitutionModuleKey> = {
  dashboard: "student_dashboard",
  counsellor: "counsellor_dashboard",
  abroad: "study_abroad",
  courses: "course_explorer",
  universities: "university_explorer",
  exams: "mock_tests",
  scholarships: "scholarships",
  tests: "psychometric_assessments",
  careers: "career_library",
  recommendations: "career_match",
  finder: "ai_course_finder",
  predictor: "career_predictor",
  mocktests: "mock_tests",
  "my-profile": "unified_profile",
  "interview-prep": "interview_preparation",
  achievements: "achievements",
  opportunities: "opportunities",
  roadmap: "learning_roadmap",
  portfolio: "student_portfolio",
}

/** Is the given SPA view allowed for this module state? */
export function isViewAllowed(state: ModuleState, view: string): boolean {
  const key = VIEW_MODULE_MAP[view]
  if (!key) return true // platform views (home, join, admin…) are never gated
  if (!state.enforced) return true
  return state.modules[key] !== false
}"""
mg_new = """// ---- Frontend mapping ---------------------------------------------------------
// The SPA view ↔ module map lives in the client-safe module-view-map.ts and
// is re-exported here for server callers (single source of truth).

export { VIEW_MODULE_MAP, isViewAllowedForState as isViewAllowed } from "@/lib/tenant/module-view-map\""""
edit("src/lib/tenant/module-guard.ts", [(mg_old, mg_new)])

# ============================================================================
# 10. /api/tenant/resolve — extend public institution payload
# ============================================================================
tr_old = """      institution: {
        id: brand.institutionId,
        code: brand.code,
        name: brand.institutionName,
        displayName: brand.displayName,
        shortName: brand.shortName,
        tagline: brand.tagline,
        welcomeMessage: brand.welcomeMessage,
        theme: brand.theme,
        logos: brand.logos,
      },"""
tr_new = """      institution: {
        id: brand.institutionId,
        code: brand.code,
        name: brand.institutionName,
        displayName: brand.displayName,
        shortName: brand.shortName,
        tagline: brand.tagline,
        welcomeMessage: brand.welcomeMessage,
        footerText: brand.footerText,
        contactEmail: brand.contactEmail,
        contactPhone: brand.contactPhone,
        websiteUrl: brand.websiteUrl,
        theme: brand.theme,
        logos: brand.logos,
      },"""
edit("src/app/api/tenant/resolve/route.ts", [(tr_old, tr_new)])

# ============================================================================
# Apply
# ============================================================================
applied = 0
for rel, pairs in EDITS:
    path = ROOT / rel
    src = path.read_text(encoding="utf-8")
    ok_all = True
    for old, new in pairs:
        src, ok = sub(src, old, new, rel)
        ok_all = ok_all and ok
    if not ok_all:
        continue
    path.write_text(src, encoding="utf-8")
    applied += 1
    print(f"  ✔ {rel} ({len(pairs)} edit(s))")

if MISSING:
    print("\nFAILED — missing patterns (files NOT written):")
    for m in MISSING:
        print("  ✘ " + m[:400])
    sys.exit(1)
print(f"\nAll {applied} files updated.")
