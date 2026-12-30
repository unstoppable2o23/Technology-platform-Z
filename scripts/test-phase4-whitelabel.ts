/**
 * ============================================================================
 * PHASE 4 — WHITE-LABEL ENGINE TEST SUITE (live HTTP)
 * ============================================================================
 * Runs against a LIVE dev server. The server MUST be started with:
 *
 *   TENANT_ROOT_DOMAIN=testroot.local npm run dev
 *
 * (see docs/phase4-domain-setup.md) then:
 *
 *   BASE_URL=http://localhost:3000 npx tsx scripts/test-phase4-whitelabel.ts
 *
 * Coverage:
 *   A. Branding — A/B isolation, defaults, invalid values rejected, safe logo
 *      upload, permission model (student/unauth/super-admin)
 *   B. Domains — subdomain lifecycle, reserved words, duplicates, takeover
 *      prevention, unverified non-resolution, real-DNS verify failure,
 *      verified resolution, deactivate/reactivate, suspended institution
 *      parking, primary domain
 *   C. Modules — /api/modules/me state, disabled module API 403 for members,
 *      guests/platform users unaffected, other institution unaffected,
 *      platform policy (withdraw → institution cannot enable)
 *   D. Login engine — branded /login per host, platform /login, post-login
 *      membership check + auto-switch, non-member selection flow
 *   E. Email templates — list, save, unknown placeholder rejection, preview,
 *      permission model
 *   F. Public website — config save, public projection, /p/[code] page
 *   G. Audit trail — TenantAuditLog entries for Phase 4 actions
 *
 * Test data uses @e2e-phase4.local emails; self-cleaning before/after.
 */
import { PrismaClient } from "@prisma/client"

const BASE = process.env.BASE_URL || "http://localhost:3000"
const ROOT = process.env.TENANT_ROOT_DOMAIN || "testroot.local"
const prisma = new PrismaClient()

const HOST_A = `phase4a.${ROOT}`
const HOST_B = `phase4b.${ROOT}`
const CUSTOM_HOST = "phase4custom.e2e-phase4.invalid" // RFC-6761-safe, DNS will not resolve

let passed = 0
let failed = 0
const failures: string[] = []
function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}
function section(t: string) {
  console.log(`\n━━ ${t} ━━`)
}

type Ctx = { instA: string; instB: string; adminA: string; adminB: string; studentA: string; studentB: string; superAdmin: string; platform: string }

async function registerUser(email: string, password: string) {
  return fetch(`${BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: email.split("@")[0], email, password }),
  })
}

async function loginUser(email: string, password: string): Promise<string> {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  const csrfToken = (await csrfRes.json()).csrfToken
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ")
  const login = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...(csrfCookie ? { Cookie: csrfCookie } : {}) },
    body: new URLSearchParams({ email, password, csrfToken, callbackUrl: `${BASE}/`, json: "true" }),
    redirect: "manual",
  })
  const cookies = (login.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).filter((c) => c.includes("session-token"))
  if (!cookies.length) throw new Error(`Login failed for ${email} (${login.status})`)
  return cookies.join("; ")
}

/** API call with a HOST override (simulates visiting the institution's domain). */
async function apiHost(
  path: string,
  host: string,
  opts: { method?: string; cookie?: string; body?: unknown } = {},
) {
  return fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Host: host,
      "x-forwarded-host": host,
      ...(opts.cookie ? { Cookie: opts.cookie } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    redirect: "manual",
  })
}

async function api(path: string, opts: { method?: string; cookie?: string; body?: unknown } = {}) {
  return fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(opts.cookie ? { Cookie: opts.cookie } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    redirect: "manual",
  })
}

// --- test data ---------------------------------------------------------------

const PASSWORD = "phase4-pass-123"

async function setup(): Promise<Ctx> {
  // Clean leftovers from previous runs (idempotent)
  const oldInsts = await prisma.institution.findMany({ where: { code: { startsWith: "PHASE4-" } } })
  for (const i of oldInsts) await prisma.institution.delete({ where: { id: i.id } })
  for (const email of [
    "admin4a@e2e-phase4.local", "admin4b@e2e-phase4.local",
    "student4a@e2e-phase4.local", "student4b@e2e-phase4.local",
    "super4@e2e-phase4.local", "platform4@e2e-phase4.local",
  ]) {
    await prisma.user.deleteMany({ where: { email } })
  }

  const mk = (code: string, name: string) =>
    prisma.institution.create({
      data: { code, name, type: "SCHOOL", status: "ACTIVE", email: `${code.toLowerCase()}@e2e-phase4.local` },
    })
  const instA = await mk("PHASE4-A", "Phase 4 School Alpha")
  const instB = await mk("PHASE4-B", "Phase 4 School Beta")

  // users via the real signup API (password hashing)
  for (const e of ["admin4a@e2e-phase4.local", "admin4b@e2e-phase4.local", "student4a@e2e-phase4.local", "student4b@e2e-phase4.local", "super4@e2e-phase4.local", "platform4@e2e-phase4.local"]) {
    const r = await registerUser(e, PASSWORD)
    if (!r.ok) throw new Error(`signup failed for ${e}: ${r.status}`)
  }
  const adminA = (await prisma.user.findUniqueOrThrow({ where: { email: "admin4a@e2e-phase4.local" } })).id
  const adminB = (await prisma.user.findUniqueOrThrow({ where: { email: "admin4b@e2e-phase4.local" } })).id
  const studentA = (await prisma.user.findUniqueOrThrow({ where: { email: "student4a@e2e-phase4.local" } })).id
  const studentB = (await prisma.user.findUniqueOrThrow({ where: { email: "student4b@e2e-phase4.local" } })).id
  const superAdmin = (await prisma.user.findUniqueOrThrow({ where: { email: "super4@e2e-phase4.local" } })).id
  const platform = (await prisma.user.findUniqueOrThrow({ where: { email: "platform4@e2e-phase4.local" } })).id
  await prisma.user.update({ where: { id: superAdmin }, data: { isSuperAdmin: true } })

  // memberships (ACTIVE) + active tenant pointers
  const member = (userId: string, institutionId: string, roleKey: string) =>
    prisma.tenantMembership.create({ data: { userId, institutionId, roleKey, status: "ACTIVE" } })
  await member(adminA, instA.id, "INSTITUTION_ADMIN")
  await member(adminB, instB.id, "INSTITUTION_ADMIN")
  await member(studentA, instA.id, "STUDENT")
  await member(studentB, instB.id, "STUDENT")
  await prisma.user.update({ where: { id: adminA }, data: { activeInstitutionId: instA.id } })
  await prisma.user.update({ where: { id: studentA }, data: { activeInstitutionId: instA.id } })
  await prisma.user.update({ where: { id: adminB }, data: { activeInstitutionId: instB.id } })
  await prisma.user.update({ where: { id: studentB }, data: { activeInstitutionId: instB.id } })

  return { instA: instA.id, instB: instB.id, adminA, adminB, studentA, studentB, superAdmin, platform }
}

async function cleanup(ctx: Ctx) {
  await prisma.institution.deleteMany({ where: { id: { in: [ctx.instA, ctx.instB] } } })
  await prisma.user.deleteMany({ where: { id: { in: [ctx.adminA, ctx.adminB, ctx.studentA, ctx.studentB, ctx.superAdmin, ctx.platform] } } })
}

// --- the suite ---------------------------------------------------------------

async function run() {
  const ctx = await setup()
  let cookieAdminA: string, cookieAdminB: string, cookieStudentA: string, cookieStudentB: string, cookieSuper: string, cookiePlatform: string
  try {
    cookieAdminA = await loginUser("admin4a@e2e-phase4.local", PASSWORD)
    cookieAdminB = await loginUser("admin4b@e2e-phase4.local", PASSWORD)
    cookieStudentA = await loginUser("student4a@e2e-phase4.local", PASSWORD)
    cookieStudentB = await loginUser("student4b@e2e-phase4.local", PASSWORD)
    cookieSuper = await loginUser("super4@e2e-phase4.local", PASSWORD)
    cookiePlatform = await loginUser("platform4@e2e-phase4.local", PASSWORD)

    // =====================================================================
    section("B1. Domain lifecycle (subdomains)")
    // =====================================================================
    // (via super-admin API on behalf of the institutions — tests that path too)
    let r = await api(`/api/super-admin/institutions/${ctx.instA}/domains`, {
      method: "POST", cookie: cookieSuper, body: { domain: HOST_A },
    })
    assert(r.status === 201, "subdomain added via Super Admin (201)", `got ${r.status}`)
    let created = await r.json()
    assert(created.domain?.verified === true && created.domain?.active === true, "subdomain auto-verified + active")

    r = await api("/api/institution/domains", { method: "POST", cookie: cookieAdminA, body: { domain: "www" + "." + ROOT } })
    assert(r.status === 400, "reserved subdomain rejected (400)", `got ${r.status}`)
    r = await api("/api/institution/domains", { method: "POST", cookie: cookieAdminA, body: { domain: "not valid host" } })
    assert(r.status === 400, "invalid hostname rejected (400)", `got ${r.status}`)
    r = await api("/api/institution/domains", { method: "POST", cookie: cookieAdminA, body: { domain: HOST_A } })
    assert(r.status === 409, "duplicate domain rejected (409)", `got ${r.status}`)
    r = await api("/api/institution/domains", { method: "POST", cookie: cookieAdminB, body: { domain: HOST_A } })
    assert(r.status === 409 && (await r.json()).error === "DOMAIN_TAKEN", "takeover attempt by institution B rejected (409 DOMAIN_TAKEN)")

    // B's own subdomain via institution-admin API
    r = await api("/api/institution/domains", { method: "POST", cookie: cookieAdminB, body: { domain: HOST_B } })
    assert(r.status === 201, "institution admin adds own subdomain (201)", `got ${r.status}`)
    created = await r.json()
    const domainBId: string = created.domain?.id

    // unauthenticated / student cannot manage domains
    r = await api("/api/institution/domains", { method: "POST", body: { domain: `x.${ROOT}` } })
    assert(r.status === 401, "unauthenticated domain add rejected (401)", `got ${r.status}`)
    r = await api("/api/institution/domains", { method: "POST", cookie: cookieStudentB, body: { domain: `y.${ROOT}` } })
    assert(r.status === 403, "student cannot manage domains (403)", `got ${r.status}`)

    // =====================================================================
    section("B2. Custom domains — verification & resolution")
    // =====================================================================
    r = await api("/api/institution/domains", { method: "POST", cookie: cookieAdminA, body: { domain: CUSTOM_HOST } })
    assert(r.status === 201, "custom domain added (PENDING)", `got ${r.status}`)
    const customRow = await r.json()
    assert(customRow.domain?.verified === false, "custom domain starts unverified")
    assert(Array.isArray(customRow.domain?.dnsInstructions) && customRow.domain.dnsInstructions.length === 1, "DNS TXT instructions returned")

    // Verify runs a REAL DNS lookup — .invalid cannot resolve → stays unverified
    r = await api(`/api/institution/domains/${customRow.domain.id}`, { method: "PATCH", cookie: cookieAdminA, body: { action: "verify" } })
    const verifyData = await r.json()
    assert(r.status === 200 && verifyData.verified === false, "real DNS verify fails safely for unresolvable domain", JSON.stringify(verifyData).slice(0, 120))

    // Unverified domain must NOT resolve to tenant data
    let res = await apiHost("/api/tenant/resolve", CUSTOM_HOST)
    let body: any = await res.json()
    assert(res.status === 200 && body.status === "platform", "unverified custom domain does not resolve (platform default)")

    // Simulate completed DNS verification (test technique: direct DB)
    await prisma.institutionDomain.update({
      where: { id: customRow.domain.id },
      data: { verifiedAt: new Date(), active: true },
    })
    res = await apiHost("/api/tenant/resolve", CUSTOM_HOST)
    body = await res.json()
    assert(body.status === "tenant" && body.institution?.name === "Phase 4 School Alpha", "verified+active custom domain resolves")

    // Deactivate → stops resolving
    r = await api(`/api/institution/domains/${customRow.domain.id}`, { method: "PATCH", cookie: cookieAdminA, body: { action: "deactivate" } })
    assert(r.status === 200, "domain deactivated")
    res = await apiHost("/api/tenant/resolve", CUSTOM_HOST)
    body = await res.json()
    assert(body.status === "platform", "deactivated domain no longer resolves")

    // Remove
    r = await api(`/api/institution/domains/${customRow.domain.id}`, { method: "DELETE", cookie: cookieAdminA })
    assert(r.status === 200, "custom domain removed")
    const count = await prisma.institutionDomain.count({ where: { domain: CUSTOM_HOST } })
    assert(count === 0, "domain row deleted")

    // =====================================================================
    section("A1. Branding — resolution & isolation")
    // =====================================================================
    // Platform host → platform default
    res = await api("/api/tenant/resolve")
    body = await res.json()
    assert(body.status === "platform", "platform host resolves to platform default")

    // Host A (default branding) → institution name, default theme
    res = await apiHost("/api/tenant/resolve", HOST_A)
    body = await res.json()
    assert(body.status === "tenant" && body.institution?.displayName === "Phase 4 School Alpha", "host A resolves to institution A")
    assert(body.institution?.theme?.colors?.primary === "#00754a", "no branding saved → EduCompass default theme")

    // Admin A sets branding (theme + text)
    const themeA = {
      colors: { primary: "#1d4ed8", secondary: "#eef2ff", accent: "#dbeafe", background: "#f8faff", sidebar: "#eef2ff", header: "#ffffff", text: "#0f172a", button: "#b91c1c" },
      typography: { fontFamily: "georgia", headingFamily: "georgia", headingWeight: "bold", bodyWeight: "normal", fontScale: "lg" },
    }
    const textA = {
      displayName: "Alpha Academy", shortName: "Alpha", welcomeMessage: "Welcome to Alpha Academy!", tagline: "Guidance Redefined",
      footerText: "© Alpha Academy", contactEmail: "hello@alpha.test", contactPhone: "+91 11111 11111", websiteUrl: "https://alpha.test",
      socialLinks: { twitter: "", linkedin: "https://linkedin.com/school/alpha", facebook: "", instagram: "", youtube: "" },
    }
    r = await api("/api/institution/branding", { method: "PUT", cookie: cookieAdminA, body: { theme: themeA, text: textA } })
    assert(r.status === 200, "admin A saves branding", `got ${r.status}`)

    // A resolves with new branding; B unchanged; B's own admin sets different branding
    res = await apiHost("/api/tenant/resolve", HOST_A)
    body = await res.json()
    assert(body.institution?.displayName === "Alpha Academy" && body.institution?.theme?.colors?.primary === "#1d4ed8", "host A shows updated branding")
    res = await apiHost("/api/tenant/resolve", HOST_B)
    body = await res.json()
    assert(body.institution?.displayName === "Phase 4 School Beta" && body.institution?.theme?.colors?.primary === "#00754a", "updating A does NOT affect B")

    const themeB = {
      colors: { primary: "#7c2d12", secondary: "#fef3e2", accent: "#ffedd5", background: "#fffdf8", sidebar: "#fef3e2", header: "#ffffff", text: "#1c1917", button: "#7c2d12" },
      typography: { fontFamily: "system", headingFamily: "system", headingWeight: "semibold", bodyWeight: "normal", fontScale: "md" },
    }
    r = await api("/api/institution/branding", { method: "PUT", cookie: cookieAdminB, body: { theme: themeB } })
    assert(r.status === 200, "admin B saves own branding")
    res = await apiHost("/api/tenant/resolve", HOST_B)
    body = await res.json()
    assert(body.institution?.theme?.colors?.primary === "#7c2d12", "B resolves with own branding")
    res = await apiHost("/api/tenant/resolve", HOST_A)
    body = await res.json()
    assert(body.institution?.theme?.colors?.primary === "#1d4ed8", "A still shows own branding (no leakage)")

    // =====================================================================
    section("A2. Branding — validation & permissions")
    // =====================================================================
    r = await api("/api/institution/branding", {
      method: "PUT", cookie: cookieAdminA,
      body: { theme: { ...themeA, colors: { ...themeA.colors, primary: "javascript:alert(1)" } } },
    })
    assert(r.status === 400, "non-hex colour rejected (400)", `got ${r.status}`)
    r = await api("/api/institution/branding", {
      method: "PUT", cookie: cookieAdminA,
      body: { theme: { ...themeA, typography: { ...themeA.typography, fontFamily: "hackery; background:url(x)" } } },
    })
    assert(r.status === 400, "non-allowlisted font family rejected (400)", `got ${r.status}`)
    r = await api("/api/institution/branding", {
      method: "PUT", cookie: cookieAdminA,
      body: { text: { ...textA, displayName: "x".repeat(200) } },
    })
    assert(r.status === 400, "over-length display name rejected (400)", `got ${r.status}`)
    r = await api("/api/institution/branding", { method: "PUT", body: { theme: themeA } })
    assert(r.status === 401, "unauthenticated branding PUT rejected (401)", `got ${r.status}`)
    r = await api("/api/institution/branding", { method: "PUT", cookie: cookieStudentA, body: { theme: themeA } })
    assert(r.status === 403, "student branding PUT rejected (403)", `got ${r.status}`)
    // cross-tenant: admin A cannot touch institution B (super-admin path)
    r = await api(`/api/super-admin/institutions/${ctx.instB}/branding`, { method: "PUT", cookie: cookieAdminA, body: { theme: themeA } })
    assert(r.status === 403, "institution admin cannot use Super Admin branding API (403)", `got ${r.status}`)

    // Super Admin CAN manage centrally
    r = await api(`/api/super-admin/institutions/${ctx.instB}/branding`, { cookie: cookieSuper })
    assert(r.status === 200, "Super Admin views institution branding")
    r = await api(`/api/super-admin/institutions/${ctx.instB}/branding`, {
      method: "PUT", cookie: cookieSuper,
      body: { text: { displayName: "Beta Institute", shortName: "Beta", welcomeMessage: "Welcome to Beta", tagline: "Beta", footerText: "", contactEmail: "", contactPhone: "", websiteUrl: "", socialLinks: { twitter: "", linkedin: "", facebook: "", instagram: "", youtube: "" } } },
    })
    assert(r.status === 200, "Super Admin edits institution branding")

    // =====================================================================
    section("A3. Logo upload — validation")
    // =====================================================================
    const form = new FormData()
    form.append("slot", "main")
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    )
    form.append("file", new Blob([png], { type: "image/png" }), "logo.png")
    r = await fetch(`${BASE}/api/institution/branding/logo`, { method: "POST", headers: { Cookie: cookieAdminA }, body: form })
    assert(r.status === 200, "valid PNG logo accepted", `got ${r.status}`)

    const badForm = new FormData()
    badForm.append("slot", "main")
    badForm.append("file", new Blob([Buffer.from("this is not an image at all")], { type: "text/plain" }), "evil.txt")
    r = await fetch(`${BASE}/api/institution/branding/logo`, { method: "POST", headers: { Cookie: cookieAdminA }, body: badForm })
    assert(r.status === 400, "non-image upload rejected by magic-byte check (400)", `got ${r.status}`)

    const svgForm = new FormData()
    svgForm.append("slot", "main")
    const evilSvg = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script></svg>`
    svgForm.append("file", new Blob([evilSvg], { type: "image/svg+xml" }), "evil.svg")
    r = await fetch(`${BASE}/api/institution/branding/logo`, { method: "POST", headers: { Cookie: cookieAdminA }, body: svgForm })
    assert(r.status === 400, "SVG with scripting constructs rejected (400)", `got ${r.status}`)

    // Logo is served through resolve (img data URL)
    res = await apiHost("/api/tenant/resolve", HOST_A)
    body = await res.json()
    assert(typeof body.institution?.logos?.main === "string" && body.institution.logos.main.startsWith("data:image/png"), "logo data URL served on resolve")

    // Reset A's branding → back to defaults (B untouched)
    r = await api("/api/institution/branding", { method: "POST", cookie: cookieAdminA })
    assert(r.status === 200, "branding reset")
    res = await apiHost("/api/tenant/resolve", HOST_A)
    body = await res.json()
    assert(body.institution?.theme?.colors?.primary === "#00754a" && body.institution?.logos?.main === null, "A back to EduCompass defaults after reset")
    res = await apiHost("/api/tenant/resolve", HOST_B)
    body = await res.json()
    assert(body.institution?.displayName === "Beta Institute", "B unchanged by A's reset")
    // restore A's branding for later sections
    await api("/api/institution/branding", { method: "PUT", cookie: cookieAdminA, body: { theme: themeA, text: textA } })

    // =====================================================================
    section("B3. Suspended institution — safe parking")
    // =====================================================================
    await prisma.institution.update({ where: { id: ctx.instA }, data: { status: "SUSPENDED" } })
    res = await apiHost("/api/tenant/resolve", HOST_A)
    body = await res.json()
    assert(body.status === "tenant_unavailable", "suspended institution domain → tenant_unavailable (no branding, no data)")
    let page = await fetch(`${BASE}/login`, { headers: { Host: HOST_A, "x-forwarded-host": HOST_A }, redirect: "manual" })
    const html = await page.text()
    assert(page.status === 200 && html.includes("temporarily unavailable"), "suspended institution /login shows neutral unavailable page")
    await prisma.institution.update({ where: { id: ctx.instA }, data: { status: "ACTIVE" } })
    res = await apiHost("/api/tenant/resolve", HOST_A)
    body = await res.json()
    assert(body.status === "tenant", "reactivated institution resolves again")

    // Primary domain handling
    r = await api(`/api/institution/domains/${domainBId}`, { method: "PATCH", cookie: cookieAdminB, body: { action: "set-primary" } })
    assert(r.status === 200, "verified active domain set as primary")
    r = await api("/api/institution/domains", { cookie: cookieAdminB })
    const bDomains = (await r.json()).domains
    assert(bDomains.find((d: { id: string }) => d.id === domainBId)?.isPrimary === true, "primary flag persisted")

    // =====================================================================
    section("C. Module enforcement (backend)")
    // =====================================================================
    // Admin A disables career_library for institution A
    r = await api("/api/institution/modules", {
      method: "PUT", cookie: cookieAdminA,
      body: { modules: [{ moduleKey: "career_library", enabled: false }] },
    })
    assert(r.status === 200, "admin A disables career_library")

    // Student A's module state reflects it
    r = await api("/api/modules/me", { cookie: cookieStudentA })
    let mods: any = await r.json()
    assert(mods.enforced === true && mods.modules.career_library === false, "/api/modules/me shows enforcement for member")

    // API guard: student A blocked; guest + platform user + student B fine
    r = await api("/api/careers", { cookie: cookieStudentA })
    assert(r.status === 403 && (await r.json()).error === "MODULE_DISABLED", "disabled module API returns 403 MODULE_DISABLED for member", `got ${r.status}`)
    r = await api("/api/careers")
    assert(r.status === 200, "guest access preserved for public module API", `got ${r.status}`)
    r = await api("/api/careers", { cookie: cookiePlatform })
    assert(r.status === 200, "platform-level user unaffected by tenant module policy", `got ${r.status}`)
    r = await api("/api/careers", { cookie: cookieStudentB })
    assert(r.status === 200, "institution B student unaffected (isolation)", `got ${r.status}`)
    r = await api("/api/exams", { cookie: cookieStudentA })
    assert(r.status === 200, "other modules keep working for student A", `got ${r.status}`)
    r = await api("/api/dashboard", { cookie: cookieStudentA })
    assert(r.status === 200, "dashboard API works (student_dashboard enabled)", `got ${r.status}`)
    r = await api("/api/profile", { cookie: cookieStudentA })
    assert(r.status === 200, "profile API works (unified_profile enabled)", `got ${r.status}`)

    // Platform policy: Super Admin withdraws scholarships platform-wide for A
    r = await api(`/api/super-admin/institutions/${ctx.instA}/modules`, {
      method: "PUT", cookie: cookieSuper, body: { moduleKey: "scholarships", platformEnabled: false },
    })
    assert(r.status === 200, "Super Admin withdraws scholarships (platform policy)")
    r = await api("/api/institution/modules", {
      method: "PUT", cookie: cookieAdminA,
      body: { modules: [{ moduleKey: "scholarships", enabled: true }] },
    })
    assert(r.status === 403 && (await r.json()).error === "PLATFORM_DISABLED", "institution admin cannot enable platform-withdrawn module (403)")
    r = await api("/api/scholarships", { cookie: cookieStudentA })
    assert(r.status === 403, "withdrawn module rejects member requests", `got ${r.status}`)
    r = await api("/api/scholarships", { cookie: cookieStudentB })
    assert(r.status === 200, "platform policy only affects institution A", `got ${r.status}`)
    // restore
    await api(`/api/super-admin/institutions/${ctx.instA}/modules`, {
      method: "PUT", cookie: cookieSuper, body: { moduleKey: "scholarships", platformEnabled: true },
    })
    r = await api("/api/scholarships", { cookie: cookieStudentA })
    assert(r.status === 200, "restoring platform policy re-enables module")
    // module list view for admin shows platformAllowed
    r = await api("/api/institution/modules", { cookie: cookieAdminA })
    mods = await r.json()
    const row = mods.modules.find((m: { moduleKey: string }) => m.moduleKey === "career_library")
    assert(row?.enabled === false && row?.platformAllowed === true, "institution modules view shows state + platform policy")

    // =====================================================================
    section("D. Login engine")
    // =====================================================================
    page = await fetch(`${BASE}/login`, { headers: { Host: HOST_A, "x-forwarded-host": HOST_A }, redirect: "manual" })
    const loginHtmlA = await page.text()
    assert(page.status === 200 && loginHtmlA.includes("Alpha Academy"), "/login on host A shows institution A branding")
    page = await fetch(`${BASE}/login`, { redirect: "manual" })
    const loginHtmlPlatform = await page.text()
    assert(page.status === 200 && loginHtmlPlatform.includes("EduCompass"), "/login on platform host shows EduCompass")

    // post-login: member auto-switch
    await prisma.user.update({ where: { id: ctx.studentA }, data: { activeInstitutionId: null } })
    r = await apiHost("/api/tenant/post-login", HOST_A, { method: "POST", cookie: cookieStudentA })
    body = await r.json()
    assert(r.status === 200 && body.status === "member" && body.switched === true, "member post-login auto-switches active institution")
    const me = await (await api("/api/institutions/me", { cookie: cookieStudentA })).json()
    assert(me.activeInstitution?.id === ctx.instA, "active institution pointer updated server-side")

    // post-login: non-member → 403 + selection flow data
    r = await apiHost("/api/tenant/post-login", HOST_A, { method: "POST", cookie: cookieStudentB })
    body = await r.json()
    assert(r.status === 403 && body.status === "not_member" && body.institution?.name, "non-member post-login → 403 with institution name (selection flow)")

    // membership flag on resolve
    res = await apiHost("/api/tenant/resolve", HOST_A, { cookie: cookieStudentA })
    body = await res.json()
    assert(body.membership?.active === true && body.membership?.role === "STUDENT", "resolve exposes membership state to the authenticated caller")
    res = await apiHost("/api/tenant/resolve", HOST_A, { cookie: cookieStudentB })
    body = await res.json()
    assert(body.membership?.active === false, "non-member resolve shows membership.active=false")

    // =====================================================================
    section("E. Email templates")
    // =====================================================================
    r = await api("/api/institution/email-templates", { cookie: cookieAdminA })
    assert(r.status === 200, "admin loads template list")
    let templates = (await r.json())
    assert(templates.templates?.length === 8, "8 templates in catalogue", `got ${templates.templates?.length}`)
    assert(templates.delivery?.configured === false, "delivery capability honestly reported as not configured")

    r = await api("/api/institution/email-templates", {
      method: "PUT", cookie: cookieAdminA,
      body: { welcome: { subject: "Welcome to {{institutionName}}", body: "Hi {{studentName}}, welcome to {{institutionName}}!", footerOverride: "", enabled: true } },
    })
    assert(r.status === 200, "valid template override saved")

    r = await api("/api/institution/email-templates/preview", {
      method: "POST", cookie: cookieAdminA, body: { templateKey: "welcome" },
    })
    const preview = await r.json()
    assert(r.status === 200 && preview.subject === "Welcome to Alpha Academy", "preview renders with institution branding")

    r = await api("/api/institution/email-templates", {
      method: "PUT", cookie: cookieAdminA,
      body: { welcome: { subject: "{{evil}}", body: "x", footerOverride: "", enabled: true } },
    })
    assert(r.status === 400, "unknown placeholder rejected (400)", `got ${r.status}`)
    r = await api("/api/institution/email-templates", { cookie: cookieStudentA })
    assert(r.status === 403, "student cannot access template config (403)", `got ${r.status}`)

    // =====================================================================
    section("F. Public website")
    // =====================================================================
    r = await api("/api/institution/website", {
      method: "PUT", cookie: cookieAdminA,
      body: {
        enabled: true, headline: "Alpha Academy Portal", subheadline: "Plan your career with us",
        about: ["We are Alpha Academy."], bannerUrl: null, ctaLabel: "Enter portal",
        contactEmail: "hello@alpha.test", contactPhone: "", address: "Alpha Street 1",
        footerNote: "© Alpha", publicFeatures: ["career_library", "scholarships"],
      },
    })
    assert(r.status === 200, "public site config saved")
    r = await api("/api/institutions/PHASE4-A/public-site")
    const pub = await r.json()
    assert(pub.enabled === true && pub.site?.headline === "Alpha Academy Portal", "public projection serves enabled config")
    page = await fetch(`${BASE}/p/PHASE4-A`, { redirect: "manual" })
    const pubHtml = await page.text()
    assert(page.status === 200 && pubHtml.includes("Alpha Academy Portal"), "/p/[code] page renders configured headline")
    r = await api("/api/institutions/PHASE4-B/public-site")
    assert((await r.json()).enabled === false, "institution B public site disabled by default")

    // =====================================================================
    section("G. Audit trail")
    // =====================================================================
    const audits = await prisma.tenantAuditLog.findMany({
      where: { institutionId: ctx.instA, action: { in: ["BRANDING_UPDATED", "BRANDING_RESET", "BRANDING_LOGO_SET", "DOMAIN_ADDED", "EMAIL_TEMPLATES_UPDATED", "PUBLIC_SITE_UPDATED", "MODULE_PLATFORM_POLICY_CHANGED", "MODULE_ACCESS_DENIED", "INSTITUTION_MODULE_TOGGLED", "TENANT_CONTEXT_AUTO_SWITCHED"] } },
      select: { action: true },
    })
    const found = new Set(audits.map((a) => a.action))
    for (const action of ["BRANDING_UPDATED", "BRANDING_RESET", "BRANDING_LOGO_SET", "DOMAIN_ADDED", "EMAIL_TEMPLATES_UPDATED", "PUBLIC_SITE_UPDATED", "INSTITUTION_MODULE_TOGGLED", "MODULE_PLATFORM_POLICY_CHANGED", "MODULE_ACCESS_DENIED", "TENANT_CONTEXT_AUTO_SWITCHED"]) {
      assert(found.has(action), `audit log recorded ${action}`)
    }
    // Audit values must never embed logo data URLs
    const bigAudit = await prisma.tenantAuditLog.findFirst({
      where: { institutionId: ctx.instA, oldValue: { contains: "data:image" } },
    })
    assert(bigAudit === null, "audit entries never embed image payloads")
  } finally {
    await cleanup(ctx)
  }
}

run()
  .catch((e) => {
    failed++
    failures.push(`SUITE ERROR: ${e?.message ?? e}`)
    console.error("\nSUITE ERROR:", e)
  })
  .finally(async () => {
    await prisma.$disconnect()
    console.log(`\n${"=".repeat(60)}`)
    console.log(`PASSED: ${passed}   FAILED: ${failed}`)
    if (failures.length) {
      console.log("\nFailures:")
      failures.forEach((f) => console.log(`  ✘ ${f}`))
      process.exit(1)
    }
    process.exit(0)
  })
