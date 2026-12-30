// ============================================================================
// Phase 4 — Institution branding engine (validated theme tokens)
// ============================================================================
// Single source of truth for the white-label theme model:
//   - DEFAULT_BRANDING: the EduCompass platform identity, used whenever an
//     institution has no (or invalid) branding of its own.
//   - Strict zod schemas: ONLY validated theme tokens reach the database —
//     never arbitrary CSS, HTML or JS. Every read is re-sanitized so a
//     corrupted row can never inject styles into a page.
//   - CSS variable projection: branding → --tenant-* overrides of the
//     existing shadcn/global tokens (globals.css), applied per-request by
//     the root layout. No cross-request caching anywhere.
// ============================================================================

import { z } from "zod"

// ---- Colour tokens -----------------------------------------------------------

/** Every colour is a strict 6-digit hex value. Nothing else is accepted. */
const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a 6-digit hex value, e.g. #00754a")
  .transform((s) => s.toLowerCase())

export const BRANDING_COLOR_KEYS = [
  "primary",
  "secondary",
  "accent",
  "background",
  "sidebar",
  "header",
  "text",
  "button",
] as const
export type BrandingColorKey = (typeof BRANDING_COLOR_KEYS)[number]

// ---- Typography ---------------------------------------------------------------

/**
 * Font families are limited to a curated allowlist of system-available
 * stacks. No external font loading, no arbitrary font-family strings —
 * this keeps white-label typography safe (no CSS injection) and fast
 * (no additional webfont requests).
 */
export const FONT_FAMILY_OPTIONS = [
  {
    key: "geist",
    label: "Geist Sans (EduCompass default)",
    stack: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
  },
  {
    key: "system",
    label: "System UI",
    stack: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  },
  {
    key: "helvetica",
    label: "Helvetica / Arial",
    stack: "Helvetica Neue, Arial, sans-serif",
  },
  {
    key: "georgia",
    label: "Georgia (serif headings feel)",
    stack: "Georgia, Cambria, Times New Roman, serif",
  },
  {
    key: "garamond",
    label: "Garamond / Book (classic serif)",
    stack: "EB Garamond, Garamond, Book Antiqua, Georgia, serif",
  },
  {
    key: "trebuchet",
    label: "Trebuchet MS (friendly)",
    stack: "'Trebuchet MS', Verdana, sans-serif",
  },
  {
    key: "verdana",
    label: "Verdana (high legibility)",
    stack: "Verdana, Geneva, sans-serif",
  },
  {
    key: "mono",
    label: "Monospace (Geist Mono)",
    stack: "var(--font-geist-mono), ui-monospace, SFMono-Regular, monospace",
  },
] as const
export type FontFamilyKey = (typeof FONT_FAMILY_OPTIONS)[number]["key"]

export function fontStackFor(key: string): string {
  return FONT_FAMILY_OPTIONS.find((f) => f.key === key)?.stack ?? FONT_FAMILY_OPTIONS[0].stack
}

const fontFamilyKey = z.enum([
  "geist", "system", "helvetica", "georgia", "garamond", "trebuchet", "verdana", "mono",
])

export const FONT_SIZE_PRESETS = [
  { key: "sm", label: "Compact (94%)", scale: 0.94 },
  { key: "md", label: "Standard (100%)", scale: 1 },
  { key: "lg", label: "Comfortable (108%)", scale: 1.08 },
] as const
export type FontSizePresetKey = (typeof FONT_SIZE_PRESETS)[number]["key"]
const fontSizeKey = z.enum(["sm", "md", "lg"])

export const HEADING_WEIGHTS = ["normal", "medium", "semibold", "bold", "extrabold"] as const
const headingWeight = z.enum(HEADING_WEIGHTS)
export const CSS_WEIGHT: Record<(typeof HEADING_WEIGHTS)[number], number> = {
  normal: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800,
}

// ---- Text / identity tokens -----------------------------------------------------

const safeShortText = (max: number) => z.string().trim().max(max)
const optionalUrl = z
  .union([z.string().trim().max(300), z.literal(""), z.null()])
  .refine((v) => v === null || v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Must be an http(s) URL or empty")
  .transform((v) => (v ? v : null))

// ---- Schemas -----------------------------------------------------------------

export const brandingThemeSchema = z
  .object({
    colors: z.object({
      primary: hexColor,
      secondary: hexColor,
      accent: hexColor,
      background: hexColor,
      sidebar: hexColor,
      header: hexColor,
      text: hexColor,
      button: hexColor,
    }),
    typography: z.object({
      fontFamily: fontFamilyKey,
      headingFamily: fontFamilyKey,
      headingWeight: headingWeight,
      bodyWeight: headingWeight,
      fontScale: fontSizeKey,
    }),
  })
  .strict()

export type BrandingTheme = z.infer<typeof brandingThemeSchema>

export const brandingTextSchema = z
  .object({
    displayName: safeShortText(80),
    shortName: safeShortText(30),
    welcomeMessage: safeShortText(200),
    tagline: safeShortText(160),
    footerText: safeShortText(200),
    contactEmail: z.union([safeShortText(120), z.literal(""), z.null()]).transform((v) => v || null),
    contactPhone: z.union([safeShortText(40), z.literal(""), z.null()]).transform((v) => v || null),
    websiteUrl: optionalUrl,
    socialLinks: z
      .object({
        twitter: optionalUrl,
        linkedin: optionalUrl,
        facebook: optionalUrl,
        instagram: optionalUrl,
        youtube: optionalUrl,
      })
      .strict(),
  })
  .strict()

export type BrandingText = z.infer<typeof brandingTextSchema>

// ---- Defaults (platform identity) ---------------------------------------------

export const DEFAULT_BRANDING_THEME: BrandingTheme = {
  colors: {
    primary: "#00754a", // Pantone 348 C — EduCompass emerald
    secondary: "#f0f5f2",
    accent: "#e8f5ee",
    background: "#fafdfb",
    sidebar: "#f8fbf9",
    header: "#ffffff",
    text: "#0f1f1a",
    button: "#00754a",
  },
  typography: {
    fontFamily: "geist",
    headingFamily: "geist",
    headingWeight: "bold",
    bodyWeight: "normal",
    fontScale: "md",
  },
}

export const DEFAULT_BRANDING_TEXT: BrandingText = {
  displayName: "EduCompass",
  shortName: "EduCompass",
  welcomeMessage: "Your complete guide to studying in India and abroad.",
  tagline: "Study & Career Guidance",
  footerText: "",
  contactEmail: null,
  contactPhone: null,
  websiteUrl: null,
  socialLinks: { twitter: null, linkedin: null, facebook: null, instagram: null, youtube: null },
}

/** Logo slots and their validation rules. */
export const BRANDING_LOGO_SLOTS = ["main", "dark", "login", "favicon"] as const
export type BrandingLogoSlot = (typeof BRANDING_LOGO_SLOTS)[number]

export function isBrandingLogoSlot(v: unknown): v is BrandingLogoSlot {
  return typeof v === "string" && (BRANDING_LOGO_SLOTS as readonly string[]).includes(v)
}

export const LOGO_UPLOAD_LIMITS: Record<BrandingLogoSlot, { maxBytes: number; label: string }> = {
  main: { maxBytes: 512 * 1024, label: "Main logo (light background)" },
  dark: { maxBytes: 512 * 1024, label: "Logo for dark backgrounds" },
  login: { maxBytes: 512 * 1024, label: "Login page logo" },
  favicon: { maxBytes: 128 * 1024, label: "Favicon" },
}

// ---- Sanitizers (used on EVERY read, not only on write) ----------------------

/**
 * Re-validate a stored theme blob. Any invalid token falls back to the
 * platform default for that token — a corrupted row can never take the page
 * down or inject styles.
 */
export function sanitizeBrandingTheme(raw: unknown): BrandingTheme {
  const parsed = brandingThemeSchema.safeParse(raw)
  if (parsed.success) return parsed.data
  // Field-level fallback: keep every valid token, default the rest.
  const input = (raw ?? {}) as Record<string, any>
  const colorsIn = input.colors ?? {}
  const typoIn = input.typography ?? {}
  const merged: BrandingTheme = {
    colors: { ...DEFAULT_BRANDING_THEME.colors, ...stripInvalid(colorsIn, hexColor) },
    typography: {
      ...DEFAULT_BRANDING_THEME.typography,
      ...stripInvalid(typoIn, z.object({ fontFamily: fontFamilyKey, headingFamily: fontFamilyKey, headingWeight: headingWeight, bodyWeight: headingWeight, fontScale: fontSizeKey }).partial()),
    },
  }
  const reparsed = brandingThemeSchema.safeParse(merged)
  return reparsed.success ? reparsed.data : DEFAULT_BRANDING_THEME
}

export function sanitizeBrandingText(raw: unknown): BrandingText {
  const parsed = brandingTextSchema.safeParse(raw)
  if (parsed.success) return parsed.data
  const input = (raw ?? {}) as Record<string, any>
  const merged: BrandingText = {
    ...DEFAULT_BRANDING_TEXT,
    ...stripInvalid(input, brandingTextSchema.partial()),
    socialLinks: {
      ...DEFAULT_BRANDING_TEXT.socialLinks,
      ...stripInvalid(input.socialLinks ?? {}, z.object({ twitter: optionalUrl, linkedin: optionalUrl, facebook: optionalUrl, instagram: optionalUrl, youtube: optionalUrl }).partial()),
    },
  }
  const reparsed = brandingTextSchema.safeParse(merged)
  return reparsed.success ? reparsed.data : DEFAULT_BRANDING_TEXT
}

/** Keep only the keys of `obj` that pass `schema` (schema must be an object schema). */
function stripInvalid<T extends Record<string, unknown>>(obj: T, schema: z.ZodTypeAny): Partial<T> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj ?? {})) {
    const single = schema.safeParse({ [k]: v })
    if (single.success) out[k] = (single.data as Record<string, unknown>)[k]
  }
  return out as Partial<T>
}

// ---- CSS projection -----------------------------------------------------------

function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const adj = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * adj(r) + 0.7152 * adj(g) + 0.0722 * adj(b)
}

/** WCAG contrast ratio between two hex colours. */
export function contrastRatio(a: string, b: string): number {
  const l1 = luminance(a)
  const l2 = luminance(b)
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
  return (hi + 0.05) / (lo + 0.05)
}

/** Best readable foreground (near-black or near-white) on a colour. */
export function readableOn(bg: string): string {
  return luminance(bg) > 0.45 ? "#0f1f1a" : "#ffffff"
}

/**
 * Project a validated theme onto the CSS custom properties consumed by the
 * existing design system. The output is a plain object of CSS variable →
 * value; values are guaranteed by the schemas above to be hex colours /
 * allowlisted font stacks / numeric scales — never attacker-controlled CSS.
 */
export function themeToCssVars(theme: BrandingTheme): Record<string, string> {
  const c = theme.colors
  const t = theme.typography
  const scale = FONT_SIZE_PRESETS.find((p) => p.key === t.fontScale)?.scale ?? 1
  const headingStack = fontStackFor(t.headingFamily)
  const bodyStack = fontStackFor(t.fontFamily)
  return {
    "--tenant-primary": c.primary,
    "--tenant-secondary": c.secondary,
    "--tenant-accent": c.accent,
    "--tenant-background": c.background,
    "--tenant-sidebar": c.sidebar,
    "--tenant-header": c.header,
    "--tenant-text": c.text,
    "--tenant-button": c.button,
    "--tenant-on-primary": readableOn(c.primary),
    "--tenant-on-button": readableOn(c.button),
    "--tenant-on-accent": readableOn(c.accent),
    "--tenant-font-heading": headingStack,
    "--tenant-font-body": bodyStack,
    "--tenant-heading-weight": String(CSS_WEIGHT[t.headingWeight]),
    "--tenant-body-weight": String(CSS_WEIGHT[t.bodyWeight]),
    "--tenant-font-scale": String(scale),
    // Bridge onto the existing design tokens so every existing component
    // (buttons, cards, sidebar, header…) picks the tenant identity up
    // without any component rewrites.
    "--primary": c.primary,
    "--primary-foreground": readableOn(c.primary),
    "--ring": c.primary,
    "--sidebar": c.sidebar,
    "--sidebar-primary": c.primary,
    "--sidebar-primary-foreground": readableOn(c.primary),
    "--sidebar-ring": c.primary,
  }
}

/** Serialize the CSS variables into a style string for inline injection. */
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
}

// ---- Logo upload validation ----------------------------------------------------

const MAGIC_BYTES: Array<{ mime: string; ext: string; test: (b: Buffer) => boolean }> = [
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/gif", ext: "gif", test: (b) => b.subarray(0, 3).toString("ascii") === "GIF8" },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
  { mime: "image/x-icon", ext: "ico", test: (b) => b[0] === 0x00 && b[1] === 0x00 && b[2] === 0x01 && b[3] === 0x00 },
]

export type LogoValidationResult =
  | { ok: true; dataUrl: string; mime: string; bytes: number }
  | { ok: false; error: string }

/**
 * Validate an uploaded image (raw bytes + declared mime) for a logo slot.
 * Rejects anything that is not a real PNG/JPEG/GIF/WebP/ICO raster, or a
 * statically-screened SVG. Size caps per slot. Returns a data URL that is
 * safe to use in <img src> (never innerHTML).
 */
export function validateLogoUpload(
  slot: BrandingLogoSlot,
  bytes: Buffer,
  declaredMime: string,
): LogoValidationResult {
  const limit = LOGO_UPLOAD_LIMITS[slot]
  if (!bytes || bytes.length === 0) return { ok: false, error: "Empty upload" }
  if (bytes.length > limit.maxBytes) {
    return { ok: false, error: `File exceeds the ${Math.round(limit.maxBytes / 1024)} KB limit for this slot` }
  }

  const isSvg =
    (declaredMime === "image/svg+xml" || bytes.subarray(0, 100).toString("utf8").trimStart().startsWith("<")) &&
    /<svg[\s>]/i.test(bytes.toString("utf8", 0, Math.min(bytes.length, 2048)))

  if (isSvg) {
    // SVG can embed scripts — only allow it as an <img> source AND strip
    // every scripting vector outright.
    const text = bytes.toString("utf8")
    if (/<script[\s>]|javascript:|on[a-z]+\s*=/i.test(text)) {
      return { ok: false, error: "SVG contains scripting constructs which are not allowed" }
    }
    return { ok: true, dataUrl: `data:image/svg+xml;base64,${bytes.toString("base64")}`, mime: "image/svg+xml", bytes: bytes.length }
  }

  const match = MAGIC_BYTES.find((m) => m.test(bytes))
  if (!match) {
    return { ok: false, error: "Unsupported or corrupted image file (PNG, JPEG, GIF, WebP, ICO or SVG only)" }
  }
  return {
    ok: true,
    dataUrl: `data:${match.mime};base64,${bytes.toString("base64")}`,
    mime: match.mime,
    bytes: bytes.length,
  }
}

/** Validate a stored data URL on read — defence against a tampered row. */
export function sanitizeStoredImage(raw: unknown, maxBytes = 512 * 1024): string | null {
  if (typeof raw !== "string" || !raw.startsWith("data:image/")) return null
  if (raw.length > maxBytes * 1.4 + 64) return null
  if (!/^data:image\/(png|jpeg|gif|webp|svg\+xml|x-icon);base64,[A-Za-z0-9+/=]+$/.test(raw)) return null
  return raw
}
