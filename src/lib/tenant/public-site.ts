// ============================================================================
// Phase 4 — Institution public website configuration (foundation)
// ============================================================================
// A validated JSON blob (stored in the EXISTING InstitutionSetting KV model,
// key: publicSite) that configures the institution's branded public-facing
// presence:
//   - content fields for the public institutional page (/p/[code] and the
//     institution's own domain landing experience),
//   - which PUBLIC education features the institution exposes,
//   - footer details.
//
// This is deliberately a FOUNDATION, not a CMS: content is plain text
// (validated lengths, rendered escaped), banners/logos reuse the branding
// slots, and the page reuses existing EduCompass components.
// ============================================================================

import { z } from "zod"
import { db } from "@/lib/db"
import { INSTITUTION_SETTING_KEYS } from "@/lib/tenant/constants"

export const PUBLIC_FEATURE_KEYS = [
  "country_explorer",
  "university_explorer",
  "course_explorer",
  "career_library",
  "scholarships",
  "mock_tests",
  "psychometric_assessments",
] as const
export type PublicFeatureKey = (typeof PUBLIC_FEATURE_KEYS)[number]

const optionalUrl = z
  .union([z.string().trim().max(300), z.literal(""), z.null()])
  .refine((v) => v === null || v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Must be an http(s) URL or empty")
  .transform((v) => (v ? v : null))

export const publicSiteConfigSchema = z
  .object({
    enabled: z.boolean().default(false),
    headline: z.string().trim().max(120).default(""),
    subheadline: z.string().trim().max(200).default(""),
    about: z.array(z.string().trim().max(600)).max(6).default([]),
    bannerUrl: optionalUrl,
    ctaLabel: z.string().trim().max(40).default("Explore the portal"),
    contactEmail: z.union([z.string().trim().max(120), z.literal(""), z.null()]).transform((v) => v || null),
    contactPhone: z.union([z.string().trim().max(40), z.literal(""), z.null()]).transform((v) => v || null),
    address: z.string().trim().max(300).default(""),
    footerNote: z.string().trim().max(200).default(""),
    publicFeatures: z
      .array(z.enum(PUBLIC_FEATURE_KEYS))
      .max(PUBLIC_FEATURE_KEYS.length)
      .default([...PUBLIC_FEATURE_KEYS]),
  })
  .strict()

export type PublicSiteConfig = z.infer<typeof publicSiteConfigSchema>

export const DEFAULT_PUBLIC_SITE: PublicSiteConfig = {
  enabled: false,
  headline: "",
  subheadline: "",
  about: [],
  bannerUrl: null,
  ctaLabel: "Explore the portal",
  contactEmail: null,
  contactPhone: null,
  address: "",
  footerNote: "",
  publicFeatures: [...PUBLIC_FEATURE_KEYS],
}

/** Load + sanitize an institution's public site config (defaults on absence). */
export async function getPublicSiteConfig(institutionId: string): Promise<PublicSiteConfig> {
  const row = await db.institutionSetting.findUnique({
    where: { institutionId_key: { institutionId, key: INSTITUTION_SETTING_KEYS.PUBLIC_SITE } },
  })
  if (!row) return DEFAULT_PUBLIC_SITE
  try {
    const parsed = publicSiteConfigSchema.safeParse(JSON.parse(row.value))
    return parsed.success ? parsed.data : DEFAULT_PUBLIC_SITE
  } catch {
    return DEFAULT_PUBLIC_SITE
  }
}

/** Public-safe projection (no internals) for the public page + API. */
export function toPublicSitePayload(config: PublicSiteConfig) {
  return {
    enabled: config.enabled,
    headline: config.headline,
    subheadline: config.subheadline,
    about: config.about,
    bannerUrl: config.bannerUrl,
    ctaLabel: config.ctaLabel,
    contact: {
      email: config.contactEmail,
      phone: config.contactPhone,
      address: config.address,
    },
    footerNote: config.footerNote,
    publicFeatures: config.publicFeatures,
  }
}
