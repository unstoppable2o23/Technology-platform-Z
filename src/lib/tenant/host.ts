// ============================================================================
// Phase 4 — Trusted hostname → institution (tenant) resolution
// ============================================================================
// THE security-relevant routing decision of the white-label engine. Rules:
//
//   1. The hostname comes from SERVER-side request headers only. Clients can
//      never submit an "institution id" and have it trusted as tenant
//      identity.
//   2. Only domains that are (a) stored in InstitutionDomain, (b) VERIFIED
//      (verifiedAt set), (c) ACTIVE (active=true) and (d) belong to an
//      ACTIVE institution are ever resolved. Anything else falls back to
//      the platform experience — unverified domains never reach tenant data.
//   3. Suspended/inactive institutions resolve to a NEUTRAL "unavailable"
//      state: no branding, no tenant data — their portal is parked safely.
//   4. No cross-request caching: every call hits the DB through Prisma and
//      React's request-scoped cache() only. A concurrent request for another
//      host can never observe this request's tenant.
// ============================================================================

import { cache } from "react"
import { headers } from "next/headers"
import { db } from "@/lib/db"
import {
  DEFAULT_BRANDING_TEXT,
  DEFAULT_BRANDING_THEME,
  sanitizeBrandingText,
  sanitizeBrandingTheme,
  sanitizeStoredImage,
  type BrandingText,
  type BrandingTheme,
} from "@/lib/tenant/branding"
import { INSTITUTION_SETTING_KEYS } from "@/lib/tenant/constants"

// ---- Platform host configuration ---------------------------------------------

/**
 * The platform's own hostnames. Requests to these are NEVER tenant-resolved —
 * they keep the default EduCompass experience.
 * Populated from env (PLATFORM_HOSTS, NEXT_PUBLIC_APP_URL, VERCEL_URL) plus
 * localhost variants for development.
 */
export function platformHosts(): string[] {
  const hosts = new Set<string>()
  const add = (h: string | undefined) => {
    if (!h) return
    const clean = normalizeHostname(h)
    if (clean) hosts.add(clean)
  }
  add(process.env.PLATFORM_HOSTS)
  add(process.env.NEXT_PUBLIC_APP_URL?.replace(/^https?:\/\//, ""))
  add(process.env.VERCEL_URL)
  // The platform root domain itself (and www.) is the platform host; its
  // subdomains are tenant candidates resolved through InstitutionDomain.
  const root = tenantRootDomain()
  add(root)
  add(`www.${root}`)
  hosts.add("localhost")
  hosts.add("127.0.0.1")
  hosts.add("::1")
  return [...hosts]
}

/**
 * Root domain under which EduCompass-managed institution subdomains live.
 * Configurable so development/tests can use *.localhost / *.testroot.local.
 */
export function tenantRootDomain(): string {
  return normalizeHostname(process.env.TENANT_ROOT_DOMAIN || "educompass.com") || "educompass.com"
}

/** Is this one of the platform's own hostnames (never tenant-resolved)? */
export function isPlatformHost(hostname: string): boolean {
  const h = normalizeHostname(hostname)
  if (!h) return true
  if (h.endsWith(".vercel.app")) return true // deployment + preview URLs
  return platformHosts().includes(h)
}

/** Lowercase, port-less, trailing-dot-less hostname. Empty string = invalid. */
export function normalizeHostname(raw: string | null | undefined): string {
  if (!raw) return ""
  let h = raw.trim().toLowerCase()
  if (h.includes("://")) h = h.split("://")[1] ?? ""
  h = h.split("/")[0].split("?")[0]
  h = h.replace(/:\d+$/, "")
  h = h.replace(/\.$/, "")
  if (!/^[a-z0-9.-]+$/.test(h)) return ""
  return h
}

/**
 * Extract the request hostname from server headers.
 * Prefers x-forwarded-host (set by the Vercel proxy — the platform owns the
 * edge, so the value is trustworthy there), falls back to the host header.
 */
export function hostnameFromHeaders(h: Headers): string {
  const fwd = h.get("x-forwarded-host")
  if (fwd) {
    // x-forwarded-host can carry a comma list (client-supplied spoofing
    // attempt); only the FIRST entry is meaningful and, on Vercel, is
    // overwritten by the platform proxy. On untrusted self-hosted proxies an
    // operator must set PLATFORM_HOSTS/TRUST_XFH=false accordingly (documented
    // in docs/phase4-domain-setup.md).
    const first = fwd.split(",")[0]?.trim()
    const n = normalizeHostname(first)
    if (n) return n
  }
  return normalizeHostname(h.get("host"))
}

// ---- Branding payload ----------------------------------------------------------

export type InstitutionBrand = {
  institutionId: string
  code: string
  institutionName: string
  displayName: string
  shortName: string
  tagline: string
  welcomeMessage: string
  footerText: string
  contactEmail: string | null
  contactPhone: string | null
  websiteUrl: string | null
  socialLinks: BrandingText["socialLinks"]
  logos: { main: string | null; dark: string | null; login: string | null; favicon: string | null }
  theme: BrandingTheme
  isDefault: boolean // true = platform default branding (no institution)
}

export type TenantResolution =
  | { status: "platform" }
  | { status: "tenant"; brand: InstitutionBrand }
  | { status: "tenant_unavailable" } // domain resolves but institution not ACTIVE

/** Load + sanitize the full brand of an institution (request-scoped cache). */
export const getInstitutionBrand = cache(async (institutionId: string): Promise<InstitutionBrand> => {
  const institution = await db.institution.findUnique({
    where: { id: institutionId },
    select: { id: true, name: true, code: true, status: true },
  })
  if (!institution) return defaultBrand()

  const rows = await db.institutionSetting.findMany({
    where: { institutionId, key: { in: Object.values(INSTITUTION_SETTING_KEYS) } },
  })
  const byKey = new Map(rows.map((r) => [r.key, r.value]))

  const themeRaw = safeJson(byKey.get(INSTITUTION_SETTING_KEYS.BRANDING_THEME))
  const textRaw = safeJson(byKey.get(INSTITUTION_SETTING_KEYS.BRANDING_TEXT))
  const theme = themeRaw ? sanitizeBrandingTheme(themeRaw) : DEFAULT_BRANDING_THEME
  const text = textRaw ? sanitizeBrandingText(textRaw) : null

  return {
    institutionId: institution.id,
    code: institution.code,
    institutionName: institution.name,
    displayName: text?.displayName || institution.name,
    shortName: text?.shortName || institution.name,
    tagline: text?.tagline || DEFAULT_BRANDING_TEXT.tagline,
    welcomeMessage: text?.welcomeMessage || DEFAULT_BRANDING_TEXT.welcomeMessage,
    footerText: text?.footerText || "",
    contactEmail: text?.contactEmail ?? null,
    contactPhone: text?.contactPhone ?? null,
    websiteUrl: text?.websiteUrl ?? null,
    socialLinks: text?.socialLinks ?? DEFAULT_BRANDING_TEXT.socialLinks,
    logos: {
      main: sanitizeStoredImage(byKey.get(INSTITUTION_SETTING_KEYS.BRANDING_LOGO_MAIN)),
      dark: sanitizeStoredImage(byKey.get(INSTITUTION_SETTING_KEYS.BRANDING_LOGO_DARK)),
      login: sanitizeStoredImage(byKey.get(INSTITUTION_SETTING_KEYS.BRANDING_LOGO_LOGIN)),
      favicon: sanitizeStoredImage(byKey.get(INSTITUTION_SETTING_KEYS.BRANDING_FAVICON), 128 * 1024),
    },
    theme,
    isDefault: false,
  }
})

function defaultBrand(): InstitutionBrand {
  return {
    institutionId: "",
    code: "",
    institutionName: "EduCompass",
    displayName: DEFAULT_BRANDING_TEXT.displayName,
    shortName: DEFAULT_BRANDING_TEXT.shortName,
    tagline: DEFAULT_BRANDING_TEXT.tagline,
    welcomeMessage: DEFAULT_BRANDING_TEXT.welcomeMessage,
    footerText: "",
    contactEmail: null,
    contactPhone: null,
    websiteUrl: null,
    socialLinks: DEFAULT_BRANDING_TEXT.socialLinks,
    logos: { main: null, dark: null, login: null, favicon: null },
    theme: DEFAULT_BRANDING_THEME,
    isDefault: true,
  }
}

function safeJson(value: string | undefined): unknown {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

/**
 * Resolve the tenant for the CURRENT request from its hostname.
 * Server-only: reads next/headers. Never trusts client input.
 */
export async function resolveTenantFromHost(): Promise<TenantResolution> {
  const h = await headers()
  const hostname = hostnameFromHeaders(h)
  if (!hostname || isPlatformHost(hostname)) return { status: "platform" }

  const row = await db.institutionDomain.findUnique({
    where: { domain: hostname },
    include: { institution: { select: { id: true, status: true } } },
  })

  // Unknown / unverified / deactivated hostname → platform default.
  if (!row || !row.verifiedAt || !row.active) return { status: "platform" }

  if (row.institution.status !== "ACTIVE") {
    // Verified domain of a non-ACTIVE institution: park the portal safely —
    // no branding, no tenant data, no information beyond "unavailable".
    return { status: "tenant_unavailable" }
  }

  return { status: "tenant", brand: await getInstitutionBrand(row.institution.id) }
}

/** Same resolution logic for an explicit hostname (tests, API routes). */
export async function resolveTenantForHostname(hostname: string): Promise<TenantResolution> {
  const h = normalizeHostname(hostname)
  if (!h || isPlatformHost(h)) return { status: "platform" }
  const row = await db.institutionDomain.findUnique({
    where: { domain: h },
    include: { institution: { select: { id: true, status: true } } },
  })
  if (!row || !row.verifiedAt || !row.active) return { status: "platform" }
  if (row.institution.status !== "ACTIVE") return { status: "tenant_unavailable" }
  return { status: "tenant", brand: await getInstitutionBrand(row.institution.id) }
}
