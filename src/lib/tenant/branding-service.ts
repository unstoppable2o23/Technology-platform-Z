// ============================================================================
// Phase 4 — White-label service layer (shared by institution-admin and
// Super Admin APIs)
// ============================================================================
// Every function takes an EXPLICIT institutionId + actor, so the same logic
// serves:
//   - institution administrators (institution = caller's ACTIVE institution,
//     resolved by the guard in the route — never from the client)
//   - platform Super Admins (institution = [id] path param, super-admin guard)
//
// All writes validate payloads with the zod schemas from branding.ts /
// email-templates.ts / public-site.ts and record a TenantAuditLog entry.
// ============================================================================

import { randomUUID } from "crypto"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import {
  DEFAULT_BRANDING_TEXT,
  DEFAULT_BRANDING_THEME,
  brandingTextSchema,
  brandingThemeSchema,
  isBrandingLogoSlot,
  sanitizeBrandingText,
  sanitizeBrandingTheme,
  validateLogoUpload,
} from "@/lib/tenant/branding"
import {
  INSTITUTION_SETTING_KEYS,
  MAX_DOMAINS_PER_INSTITUTION,
  TENANT_AUDIT_ACTIONS,
  isValidCustomHostname,
  isValidSubdomainLabel,
} from "@/lib/tenant/constants"
import { getInstitutionBrand, tenantRootDomain } from "@/lib/tenant/host"
import { emailTemplatesConfigSchema, unknownPlaceholders, DEFAULT_EMAIL_TEMPLATES } from "@/lib/tenant/email-templates"
import { publicSiteConfigSchema, DEFAULT_PUBLIC_SITE } from "@/lib/tenant/public-site"

export type Actor = { id: string } | null // null = system action

// ---- settings KV helpers -------------------------------------------------------

async function readSetting(institutionId: string, key: string): Promise<string | null> {
  const row = await db.institutionSetting.findUnique({
    where: { institutionId_key: { institutionId, key } },
  })
  return row?.value ?? null
}

async function writeSetting(institutionId: string, key: string, value: string) {
  await db.institutionSetting.upsert({
    where: { institutionId_key: { institutionId, key } },
    update: { value },
    create: { institutionId, key, value },
  })
}

async function deleteSetting(institutionId: string, key: string) {
  await db.institutionSetting.deleteMany({ where: { institutionId, key } })
}

// ---- branding ------------------------------------------------------------------

export async function getBrandingPayload(institutionId: string) {
  const brand = await getInstitutionBrand(institutionId)
  return {
    institution: {
      id: brand.institutionId,
      name: brand.institutionName,
      code: brand.code,
    },
    theme: brand.theme,
    text: {
      displayName: brand.displayName,
      shortName: brand.shortName,
      welcomeMessage: brand.welcomeMessage,
      tagline: brand.tagline,
      footerText: brand.footerText,
      contactEmail: brand.contactEmail,
      contactPhone: brand.contactPhone,
      websiteUrl: brand.websiteUrl,
      socialLinks: brand.socialLinks,
    },
    logos: brand.logos,
    isDefault: brand.isDefault,
    defaults: { theme: DEFAULT_BRANDING_THEME, text: DEFAULT_BRANDING_TEXT },
  }
}

/** PUT /branding — validate + persist theme and/or text blobs. */
export async function saveBranding(
  institutionId: string,
  actor: Actor,
  req: Request,
  body: { theme?: unknown; text?: unknown },
): Promise<NextResponse> {
  const oldTheme = sanitizeBrandingTheme(safeJson(await readSetting(institutionId, INSTITUTION_SETTING_KEYS.BRANDING_THEME)))
  const oldText = sanitizeBrandingText(safeJson(await readSetting(institutionId, INSTITUTION_SETTING_KEYS.BRANDING_TEXT)))

  const patch: { theme?: unknown; text?: unknown } = {}
  if ("theme" in body) patch.theme = body.theme
  if ("text" in body) patch.text = body.text

  if (patch.theme !== undefined) {
    const parsed = brandingThemeSchema.safeParse(patch.theme)
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_THEME", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
        { status: 400 },
      )
    }
    await writeSetting(institutionId, INSTITUTION_SETTING_KEYS.BRANDING_THEME, JSON.stringify(parsed.data))
  }
  if (patch.text !== undefined) {
    const parsed = brandingTextSchema.safeParse(patch.text)
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_TEXT", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
        { status: 400 },
      )
    }
    await writeSetting(institutionId, INSTITUTION_SETTING_KEYS.BRANDING_TEXT, JSON.stringify(parsed.data))
  }

  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.BRANDING_UPDATED,
    entityType: "InstitutionSetting",
    entityId: institutionId,
    oldValue: { theme: oldTheme, text: oldText },
    newValue: { theme: patch.theme !== undefined ? sanitizeBrandingTheme(patch.theme) : oldTheme, text: patch.text !== undefined ? sanitizeBrandingText(patch.text) : oldText },
    ...requestMeta(req),
  })

  return NextResponse.json({ ok: true, branding: await getBrandingPayload(institutionId) })
}

/** POST /branding/reset — remove all branding rows → EduCompass defaults. */
export async function resetBranding(institutionId: string, actor: Actor, req: Request): Promise<NextResponse> {
  const keys = [
    INSTITUTION_SETTING_KEYS.BRANDING_THEME,
    INSTITUTION_SETTING_KEYS.BRANDING_TEXT,
    INSTITUTION_SETTING_KEYS.BRANDING_LOGO_MAIN,
    INSTITUTION_SETTING_KEYS.BRANDING_LOGO_DARK,
    INSTITUTION_SETTING_KEYS.BRANDING_LOGO_LOGIN,
    INSTITUTION_SETTING_KEYS.BRANDING_FAVICON,
  ]
  for (const k of keys) await deleteSetting(institutionId, k)
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.BRANDING_RESET,
    entityType: "InstitutionSetting",
    entityId: institutionId,
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true, branding: await getBrandingPayload(institutionId) })
}

/** POST /branding/logo — multipart upload (slot + file). */
export async function setLogo(
  institutionId: string,
  actor: Actor,
  req: Request,
): Promise<NextResponse> {
  const form = await req.formData().catch(() => null)
  if (!form) return NextResponse.json({ error: "multipart/form-data required" }, { status: 400 })
  const slot = String(form.get("slot") ?? "")
  const file = form.get("file")
  if (!isBrandingLogoSlot(slot)) {
    return NextResponse.json({ error: "Invalid logo slot" }, { status: 400 })
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400 })
  }
  const bytes = Buffer.from(await file.arrayBuffer())
  const result = validateLogoUpload(slot, bytes, file.type || "")
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 })
  }
  const keyMap = {
    main: INSTITUTION_SETTING_KEYS.BRANDING_LOGO_MAIN,
    dark: INSTITUTION_SETTING_KEYS.BRANDING_LOGO_DARK,
    login: INSTITUTION_SETTING_KEYS.BRANDING_LOGO_LOGIN,
    favicon: INSTITUTION_SETTING_KEYS.BRANDING_FAVICON,
  } as const
  await writeSetting(institutionId, keyMap[slot], result.dataUrl)
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.BRANDING_LOGO_SET,
    entityType: "InstitutionSetting",
    entityId: `${institutionId}:${keyMap[slot]}`,
    newValue: { slot, mime: result.mime, bytes: result.bytes }, // never the image itself
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true, slot, dataUrl: result.dataUrl })
}

/** DELETE /branding/logo?slot=main — clear one slot. */
export async function removeLogo(institutionId: string, actor: Actor, req: Request): Promise<NextResponse> {
  const slot = new URL(req.url).searchParams.get("slot") ?? ""
  if (!isBrandingLogoSlot(slot)) {
    return NextResponse.json({ error: "Invalid logo slot" }, { status: 400 })
  }
  const keyMap = {
    main: INSTITUTION_SETTING_KEYS.BRANDING_LOGO_MAIN,
    dark: INSTITUTION_SETTING_KEYS.BRANDING_LOGO_DARK,
    login: INSTITUTION_SETTING_KEYS.BRANDING_LOGO_LOGIN,
    favicon: INSTITUTION_SETTING_KEYS.BRANDING_FAVICON,
  } as const
  await deleteSetting(institutionId, keyMap[slot])
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.BRANDING_LOGO_REMOVED,
    entityType: "InstitutionSetting",
    entityId: `${institutionId}:${keyMap[slot]}`,
    newValue: { slot },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true })
}

// ---- domains --------------------------------------------------------------------

export type DomainView = {
  id: string
  domain: string
  type: string
  isPrimary: boolean
  status: string // PENDING_VERIFICATION | VERIFIED | ACTIVE | DEACTIVATED
  active: boolean
  verified: boolean
  verificationToken: string
  verifiedAt: string | null
  lastCheckedAt: string | null
  lastError: string | null
  createdAt: string
  dnsInstructions: { recordType: string; host: string; value: string }[]
}

function domainView(row: {
  id: string; domain: string; type: string; isPrimary: boolean; active: boolean;
  verificationToken: string; verifiedAt: Date | null; lastCheckedAt: Date | null;
  lastError: string | null; createdAt: Date;
}): DomainView {
  const status = !row.verifiedAt ? "PENDING_VERIFICATION" : row.active ? "ACTIVE" : "DEACTIVATED"
  const root = tenantRootDomain()
  return {
    id: row.id,
    domain: row.domain,
    type: row.type,
    isPrimary: row.isPrimary,
    status,
    active: row.active,
    verified: !!row.verifiedAt,
    verificationToken: row.verificationToken,
    verifiedAt: row.verifiedAt?.toISOString() ?? null,
    lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
    dnsInstructions:
      row.type === "CUSTOM"
        ? [
            { recordType: "TXT", host: `_educompass-verify.${row.domain}`, value: row.verificationToken },
          ]
        : [],
  }
}

export async function listDomains(institutionId: string): Promise<NextResponse> {
  const rows = await db.institutionDomain.findMany({
    where: { institutionId },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
  })
  return NextResponse.json({
    domains: rows.map((r) => domainView(r)),
    rootDomain: tenantRootDomain(),
    maxDomains: MAX_DOMAINS_PER_INSTITUTION,
  })
}

export async function addDomain(
  institutionId: string,
  actor: Actor,
  req: Request,
  domainInput: string,
): Promise<NextResponse> {
  const hostname = String(domainInput || "").trim().toLowerCase()
  const root = tenantRootDomain()

  // Classify: subdomain of the platform root vs custom hostname.
  const asSubdomain = hostname.endsWith(`.${root}`) ? hostname.slice(0, -1 * (root.length + 1)) : null

  let type: "SUBDOMAIN" | "CUSTOM"
  if (asSubdomain !== null) {
    if (!isValidSubdomainLabel(asSubdomain)) {
      return NextResponse.json(
        { error: "INVALID_SUBDOMAIN", message: `"${asSubdomain}" is not available under ${root} (reserved, invalid or too short).` },
        { status: 400 },
      )
    }
    type = "SUBDOMAIN"
  } else {
    if (!isValidCustomHostname(hostname)) {
      return NextResponse.json({ error: "INVALID_HOSTNAME", message: "Enter a valid hostname such as portal.collegeB.edu (no scheme, port or path)." }, { status: 400 })
    }
    type = "CUSTOM"
  }

  const institution = await db.institution.findUnique({
    where: { id: institutionId },
    select: { status: true, _count: { select: { domains: true } } },
  })
  if (!institution) return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 })
  if (institution.status !== "ACTIVE") {
    return NextResponse.json({ error: "INSTITUTION_INACTIVE", message: "Only ACTIVE institutions can manage domains." }, { status: 403 })
  }
  if (institution._count.domains >= MAX_DOMAINS_PER_INSTITUTION) {
    return NextResponse.json({ error: "DOMAIN_LIMIT_REACHED", message: `Maximum ${MAX_DOMAINS_PER_INSTITUTION} domains per institution.` }, { status: 400 })
  }

  // Global uniqueness — the anti-takeover guarantee. A hostname already
  // owned by ANY institution (even unverified) can never be claimed.
  const existing = await db.institutionDomain.findUnique({ where: { domain: hostname } })
  if (existing) {
    return NextResponse.json(
      {
        error: existing.institutionId === institutionId ? "DOMAIN_ALREADY_OWNED" : "DOMAIN_TAKEN",
        message: "This hostname is already registered. Domains are globally unique.",
      },
      { status: 409 },
    )
  }

  const token = `educompass-verify-${randomUUID()}`
  const first = institution._count.domains === 0
  const row = await db.institutionDomain.create({
    data: {
      institutionId,
      domain: hostname,
      type,
      verificationToken: token,
      // Platform-managed subdomains need no DNS proof (the platform owns the
      // namespace + reserved-word screen) — verified and live immediately.
      verifiedAt: type === "SUBDOMAIN" ? new Date() : null,
      active: type === "SUBDOMAIN",
      isPrimary: first && type === "SUBDOMAIN",
    },
  })

  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.DOMAIN_ADDED,
    entityType: "InstitutionDomain",
    entityId: row.id,
    newValue: { domain: hostname, type, autoVerified: type === "SUBDOMAIN" },
    ...requestMeta(req),
  })

  return NextResponse.json({ ok: true, domain: domainView(row) }, { status: 201 })
}

/** Real DNS TXT verification for CUSTOM domains. */
export async function verifyDomain(institutionId: string, actor: Actor, req: Request, domainId: string): Promise<NextResponse> {
  const row = await db.institutionDomain.findUnique({ where: { id: domainId } })
  if (!row || row.institutionId !== institutionId) {
    return NextResponse.json({ error: "DOMAIN_NOT_FOUND" }, { status: 404 })
  }
  if (row.verifiedAt) {
    return NextResponse.json({ ok: true, alreadyVerified: true, domain: domainView(row) })
  }

  const { resolveTxt } = await import("dns/promises")
  const recordHost = `_educompass-verify.${row.domain}`
  let matched = false
  let error: string | null = null
  try {
    const records = await resolveTxt(recordHost)
    const flat = records.flat()
    matched = flat.some((v) => v.trim() === row.verificationToken)
    if (!matched) error = `TXT records found for ${recordHost} but none matched the verification token.`
  } catch (e) {
    error = `No TXT record found at ${recordHost} (DNS lookup failed).`
  }

  const updated = await db.institutionDomain.update({
    where: { id: row.id },
    data: {
      lastCheckedAt: new Date(),
      lastError: error,
      verifiedAt: matched ? new Date() : null,
    },
  })

  if (matched) {
    await logTenantAudit({
      institutionId,
      actorUserId: actor?.id ?? null,
      action: TENANT_AUDIT_ACTIONS.DOMAIN_VERIFIED,
      entityType: "InstitutionDomain",
      entityId: row.id,
      newValue: { domain: row.domain },
      ...requestMeta(req),
    })
    return NextResponse.json({ ok: true, verified: true, domain: domainView(updated) })
  }
  return NextResponse.json({ ok: false, verified: false, error, domain: domainView(updated) }, { status: 200 })
}

export async function setDomainActive(
  institutionId: string,
  actor: Actor,
  req: Request,
  domainId: string,
  active: boolean,
): Promise<NextResponse> {
  const row = await db.institutionDomain.findUnique({ where: { id: domainId } })
  if (!row || row.institutionId !== institutionId) {
    return NextResponse.json({ error: "DOMAIN_NOT_FOUND" }, { status: 404 })
  }
  if (active && !row.verifiedAt) {
    return NextResponse.json({ error: "NOT_VERIFIED", message: "Verify domain ownership before activation." }, { status: 400 })
  }
  const updated = await db.institutionDomain.update({ where: { id: row.id }, data: { active } })
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.DOMAIN_STATUS_CHANGED,
    entityType: "InstitutionDomain",
    entityId: row.id,
    oldValue: { active: row.active },
    newValue: { active },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true, domain: domainView(updated) })
}

export async function setDomainPrimary(institutionId: string, actor: Actor, req: Request, domainId: string): Promise<NextResponse> {
  const row = await db.institutionDomain.findUnique({ where: { id: domainId } })
  if (!row || row.institutionId !== institutionId) {
    return NextResponse.json({ error: "DOMAIN_NOT_FOUND" }, { status: 404 })
  }
  if (!row.verifiedAt || !row.active) {
    return NextResponse.json({ error: "NOT_ACTIVE", message: "Only verified, active domains can be primary." }, { status: 400 })
  }
  await db.$transaction([
    db.institutionDomain.updateMany({ where: { institutionId }, data: { isPrimary: false } }),
    db.institutionDomain.update({ where: { id: row.id }, data: { isPrimary: true } }),
  ])
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.DOMAIN_PRIMARY_CHANGED,
    entityType: "InstitutionDomain",
    entityId: row.id,
    newValue: { domain: row.domain },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true })
}

export async function removeDomain(institutionId: string, actor: Actor, req: Request, domainId: string): Promise<NextResponse> {
  const row = await db.institutionDomain.findUnique({ where: { id: domainId } })
  if (!row || row.institutionId !== institutionId) {
    return NextResponse.json({ error: "DOMAIN_NOT_FOUND" }, { status: 404 })
  }
  await db.institutionDomain.delete({ where: { id: row.id } })
  // Keep one primary if possible.
  if (row.isPrimary) {
    const next = await db.institutionDomain.findFirst({
      where: { institutionId, verifiedAt: { not: null }, active: true },
      orderBy: { createdAt: "asc" },
    })
    if (next) await db.institutionDomain.update({ where: { id: next.id }, data: { isPrimary: true } })
  }
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.DOMAIN_REMOVED,
    entityType: "InstitutionDomain",
    entityId: row.id,
    oldValue: { domain: row.domain },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true })
}

// ---- email templates --------------------------------------------------------------

export async function saveEmailTemplates(
  institutionId: string,
  actor: Actor,
  req: Request,
  body: unknown,
): Promise<NextResponse> {
  const parsed = emailTemplatesConfigSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_TEMPLATES", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
      { status: 400 },
    )
  }
  // Reject unknown placeholders per template.
  for (const t of DEFAULT_EMAIL_TEMPLATES) {
    const o = parsed.data[t.key]
    if (!o) continue
    const allowed = t.availablePlaceholders
    const bad = [...new Set([...unknownPlaceholders(o.subject, allowed), ...unknownPlaceholders(o.body, allowed)])]
    if (bad.length) {
      return NextResponse.json(
        { error: "UNKNOWN_PLACEHOLDERS", template: t.key, placeholders: bad },
        { status: 400 },
      )
    }
  }
  await writeSetting(institutionId, INSTITUTION_SETTING_KEYS.EMAIL_TEMPLATES, JSON.stringify(parsed.data))
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.EMAIL_TEMPLATES_UPDATED,
    entityType: "InstitutionSetting",
    entityId: `${institutionId}:${INSTITUTION_SETTING_KEYS.EMAIL_TEMPLATES}`,
    newValue: { templates: Object.keys(parsed.data) },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true })
}

// ---- public site -------------------------------------------------------------------

export async function savePublicSite(
  institutionId: string,
  actor: Actor,
  req: Request,
  body: unknown,
): Promise<NextResponse> {
  const parsed = publicSiteConfigSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_CONFIG", details: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) },
      { status: 400 },
    )
  }
  await writeSetting(institutionId, INSTITUTION_SETTING_KEYS.PUBLIC_SITE, JSON.stringify(parsed.data))
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.PUBLIC_SITE_UPDATED,
    entityType: "InstitutionSetting",
    entityId: `${institutionId}:${INSTITUTION_SETTING_KEYS.PUBLIC_SITE}`,
    newValue: { enabled: parsed.data.enabled, headline: parsed.data.headline },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true, config: parsed.data })
}

// ---- module availability ---------------------------------------------------------------

export async function setInstitutionModules(
  institutionId: string,
  actor: Actor,
  req: Request,
  modules: Array<{ moduleKey: string; enabled: boolean }>,
): Promise<NextResponse> {
  const { isInstitutionModuleKey, INSTITUTION_MODULE_CATALOGUE, INSTITUTION_MODULE_KEYS } = await import("@/lib/tenant/constants")
  if (!Array.isArray(modules) || modules.length === 0) {
    return NextResponse.json({ error: "modules array is required" }, { status: 400 })
  }
  for (const m of modules) {
    if (!isInstitutionModuleKey(m.moduleKey) || typeof m.enabled !== "boolean") {
      return NextResponse.json({ error: `Invalid module entry: ${JSON.stringify(m)}` }, { status: 400 })
    }
  }
  // Platform-level policy: institution admins cannot enable a module the
  // platform has withdrawn (config.platformEnabled === false).
  const rows = await db.institutionModule.findMany({ where: { institutionId } })
  const byKey = new Map(rows.map((r) => [r.moduleKey, r]))
  for (const m of modules) {
    const row = byKey.get(m.moduleKey!)
    let config: { platformEnabled?: boolean } = {}
    try {
      config = row?.config ? JSON.parse(row.config) : {}
    } catch {
      config = {}
    }
    if (m.enabled === true && config.platformEnabled === false) {
      return NextResponse.json(
        {
          error: "PLATFORM_DISABLED",
          moduleKey: m.moduleKey,
          message: "The platform has withdrawn this module for your institution. It cannot be enabled.",
        },
        { status: 403 },
      )
    }
  }

  // PHASE 5 — subscription entitlement layer: enabling a module the current
  // subscription plan does not entitle is rejected with a clear explanation
  // + upgrade hint (Super Admins manage plan entitlements centrally).
  const { getPlanEntitlements } = await import("@/lib/billing/entitlements")
  const entitlements = await getPlanEntitlements(institutionId)
  if (entitlements.enforced) {
    for (const m of modules) {
      if (m.enabled === true && !entitlements.modules[m.moduleKey!]) {
        return NextResponse.json(
          {
            error: "PLAN_NOT_ENTITLED",
            moduleKey: m.moduleKey,
            plan: { code: entitlements.planCode, name: entitlements.planName, status: entitlements.status },
            message:
              `The "${m.moduleKey}" module is not included in your current subscription plan ` +
              `(${entitlements.planName}). Contact your platform operator to upgrade the plan — ` +
              `Super Admins configure module availability per plan centrally.`,
          },
          { status: 403 },
        )
      }
    }
  }
  for (const m of modules) {
    await db.institutionModule.upsert({
      where: { institutionId_moduleKey: { institutionId, moduleKey: m.moduleKey! } },
      update: { enabled: m.enabled! },
      create: { institutionId, moduleKey: m.moduleKey!, enabled: m.enabled! },
    })
  }
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.INSTITUTION_MODULE_TOGGLED,
    entityType: "InstitutionModule",
    entityId: institutionId,
    newValue: { changes: modules },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true, updated: modules.length })
}

/** Super Admin only: platform-level module policy for an institution. */
export async function setModulePlatformPolicy(
  institutionId: string,
  actor: Actor,
  req: Request,
  moduleKey: string,
  platformEnabled: boolean,
): Promise<NextResponse> {
  const { isInstitutionModuleKey } = await import("@/lib/tenant/constants")
  if (!isInstitutionModuleKey(moduleKey)) {
    return NextResponse.json({ error: "Invalid moduleKey" }, { status: 400 })
  }
  const existing = await db.institutionModule.findUnique({
    where: { institutionId_moduleKey: { institutionId, moduleKey } },
  })
  let config: { platformEnabled?: boolean } = {}
  try {
    config = existing?.config ? JSON.parse(existing.config) : {}
  } catch {
    config = {}
  }
  const previousPolicy = config.platformEnabled // undefined = never set
  config.platformEnabled = platformEnabled
  // Platform withdrawal is a POLICY layer on top of the institution toggle:
  // it never overwrites the institution-level `enabled` value, so restoring
  // availability returns the module to the institution's own configuration.
  // (Effective availability = platformAllowed && enabled — see module-guard.)
  await db.institutionModule.upsert({
    where: { institutionId_moduleKey: { institutionId, moduleKey } },
    update: { config: JSON.stringify(config) },
    create: { institutionId, moduleKey, enabled: true, config: JSON.stringify(config) },
  })
  await logTenantAudit({
    institutionId,
    actorUserId: actor?.id ?? null,
    action: TENANT_AUDIT_ACTIONS.MODULE_PLATFORM_POLICY_CHANGED,
    entityType: "InstitutionModule",
    entityId: `${institutionId}:${moduleKey}`,
    oldValue: { platformEnabled: previousPolicy === undefined ? null : previousPolicy },
    newValue: { platformEnabled },
    ...requestMeta(req),
  })
  return NextResponse.json({ ok: true, moduleKey, platformEnabled })
}

function safeJson(value: string | null): unknown {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export { DEFAULT_PUBLIC_SITE }
