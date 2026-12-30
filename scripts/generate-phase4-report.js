// ============================================================================
// EduCompass — Phase 4 White-Label Implementation Report (.docx)
// Generated with the docx skill (R1 cover recipe + DM-1 tech palette).
// ============================================================================
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, BorderStyle, WidthType, ShadingType,
  TableLayoutType, PageBreak, Header, Footer, NumberFormat, PageNumber,
  TableOfContents,
} = require("docx")
const fs = require("fs")
const path = require("path")

// ---- palette (DM-1 Deep Cyan — tech / digital transformation) ----------------
const P = {
  bg: "162235",
  accent: "1B6B7A",
  accentBright: "37DCF2",
  titleColor: "FFFFFF",
  subtitleColor: "B0B8C0",
  metaColor: "90989F",
  footerColor: "687078",
  table: { headerBg: "1B6B7A", headerText: "FFFFFF", accentLine: "1B6B7A", innerLine: "C8DDE2", surface: "EDF3F5" },
  heading: "0F3B46",
  text: "1A2426",
  muted: "5A6B70",
}

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }
const noBorders = { top: NB, bottom: NB, left: NB, right: NB }
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB }

// ---- cover helpers (from design-system.md) -----------------------------------
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title]
  const words = title.split(" ")
  const lines = []
  let cur = ""
  for (const w of words) {
    if ((cur + " " + w).trim().length > charsPerLine && cur) {
      lines.push(cur.trim())
      cur = w
    } else {
      cur = (cur + " " + w).trim()
    }
  }
  if (cur) lines.push(cur.trim())
  // no single-word orphan on the last line
  if (lines.length > 1 && lines[lines.length - 1].split(" ").length === 1 && lines[lines.length - 1].length < 10) {
    const prev = lines[lines.length - 2].split(" ")
    const moved = prev.pop()
    lines[lines.length - 2] = prev.join(" ")
    lines[lines.length - 1] = moved + " " + lines[lines.length - 1]
  }
  return lines
}

function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  // English: average char width ~ pt * 11 twips (narrower than CJK)
  const charWidth = (pt) => pt * 11
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt))
  let titlePt = preferredPt
  let lines
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt)
    if (cpl < 4) { titlePt -= 2; continue }
    lines = splitTitleLines(title, cpl)
    if (lines.length <= 3) break
    titlePt -= 2
  }
  if (!lines || lines.length > 3) {
    lines = splitTitleLines(title, charsPerLine(minPt))
    titlePt = minPt
  }
  return { titlePt, titleLines: lines }
}

function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false,
    hasEnglishLabel = false, metaLineCount = 0,
    fixedHeight = 800, pageHeight = 16838,
  } = params
  const SAFETY = 1200
  const usableHeight = pageHeight - SAFETY
  const titleHeight = titleLineCount * (titlePt * 23 + 200)
  const subtitleHeight = hasSubtitle ? 12 * 23 + 600 : 0
  const englishLabelHeight = hasEnglishLabel ? 9 * 23 + 600 : 0
  const metaHeight = metaLineCount * (10 * 23 + 100)
  const implicitParaHeight = 3 * 300
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight
  const safeRemaining = Math.max(usableHeight - contentHeight, 400)
  const FOOTER_MIN = 800
  const rawTop = Math.floor(safeRemaining * 0.45)
  const rawBottom = Math.floor(safeRemaining * 0.45)
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN)
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400)
  return { topSpacing, bottomSpacing }
}

function buildCoverR1(config) {
  const pal = config.palette
  const padL = 1200, padR = 800
  const availableWidth = 11906 - padL - padR - 300
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24)
  const titleSize = titlePt * 2
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  })
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: pal.accentBright, space: 12 }
  const children = []
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }))
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: pal.accentBright, space: 8 } },
      children: [new TextRun({
        text: config.englishLabel.split("").join("  "),
        size: 18, color: pal.accentBright, font: { ascii: "Calibri", eastAsia: "SimHei" },
      })],
    }))
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({
        text: titleLines[i], size: titleSize, bold: true,
        color: pal.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" },
      })],
    }))
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: pal.subtitleColor, font: { ascii: "Arial" } })],
    }))
  }
  for (const line of config.metaLines || []) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: pal.metaColor, font: { ascii: "Arial" } })],
    }))
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }))
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: pal.accentBright, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: pal.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: pal.footerColor, font: { ascii: "Arial" } }),
    ],
  }))
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({ shading: { type: ShadingType.CLEAR, fill: pal.bg }, borders: noBorders, children })],
    })],
  })]
}

// ---- content helpers -----------------------------------------------------------
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 160 },
    children: [new TextRun({ text, bold: true, size: 30, color: P.heading, font: { ascii: "Arial" } })],
  })
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2, spacing: { before: 260, after: 120 },
    children: [new TextRun({ text, bold: true, size: 24, color: P.heading, font: { ascii: "Arial" } })],
  })
}
function para(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 120, line: 312 },
    children: [new TextRun({ text, size: 21, color: opts.color || P.text, font: { ascii: "Calibri" } })],
  })
}
function bullet(label, text) {
  return new Paragraph({
    spacing: { after: 80, line: 312 },
    indent: { left: 360 },
    children: [
      new TextRun({ text: "•  ", bold: true, color: P.accent, size: 21 }),
      new TextRun({ text: label ? label + " — " : "", bold: true, size: 21, color: P.text, font: { ascii: "Calibri" } }),
      new TextRun({ text, size: 21, color: P.text, font: { ascii: "Calibri" } }),
    ],
  })
}
function code(text) {
  return new Paragraph({
    spacing: { after: 60, line: 276 },
    indent: { left: 360 },
    shading: { type: ShadingType.CLEAR, fill: P.table.surface },
    children: [new TextRun({ text, size: 18, color: P.heading, font: { ascii: "Courier New" } })],
  })
}

const cellMargins = { top: 80, bottom: 80, left: 120, right: 120 }
function makeTable(header, rows, widths) {
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: header.map((text, i) => new TableCell({
      margins: cellMargins,
      shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
      borders: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.table.accentLine } },
      width: widths ? { size: widths[i], type: WidthType.PERCENTAGE } : undefined,
      children: [new Paragraph({
        children: [new TextRun({ text, bold: true, size: 19, color: P.table.headerText, font: { ascii: "Calibri" } })],
      })],
    })),
  })
  const bodyRows = rows.map((r) => new TableRow({
    cantSplit: true,
    children: r.map((text, i) => new TableCell({
      margins: cellMargins,
      shading: { type: ShadingType.CLEAR, fill: "FFFFFF" },
      borders: { bottom: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine } },
      width: widths ? { size: widths[i], type: WidthType.PERCENTAGE } : undefined,
      children: [new Paragraph({
        children: [new TextRun({ text: String(text), size: 19, color: P.text, font: { ascii: "Calibri" } })],
      })],
    })),
  }))
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 8, color: P.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 8, color: P.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [headerRow, ...bodyRows],
  })
}
function tableTitle(text) {
  return new Paragraph({
    keepNext: true, spacing: { before: 200, after: 100 },
    children: [new TextRun({ text, bold: true, size: 20, color: P.heading, font: { ascii: "Calibri" } })],
  })
}

// ---- document content ------------------------------------------------------------
const cover = buildCoverR1({
  title: "EduCompass Phase 4: White-Label Engine and Institution Branding",
  subtitle: "Implementation Report — Complete White-Label Configuration, Domain Routing, Theme Application and Module Enforcement",
  englishLabel: "IMPLEMENTATION REPORT",
  metaLines: [
    "Project: EduCompass — Education Technology SaaS Platform",
    "Repository: unstoppable2o23/Technology-platform-Z",
    "Branch: phase-4-white-label (from phase-3-super-admin)",
    "Live application: technology-platform-z.vercel.app (production untouched)",
    "Date: 31 December 2026",
  ],
  footerLeft: "EduCompass Platform Engineering",
  footerRight: "Phase 4 — Confidential",
  palette: { bg: P.bg, accent: P.accentBright, titleColor: P.titleColor, subtitleColor: P.subtitleColor, metaColor: P.metaColor, footerColor: P.footerColor },
})

const body = []

// ---- 1. Executive summary ----
body.push(h1("1. Executive Summary"))
body.push(para("Phase 4 transformed EduCompass into a fully configurable white-label education technology SaaS platform. Institutions can now operate the platform under their own identity — logo, favicon, colours, typography, welcome messaging, login experience, dashboard appearance and public website — while the application retains one central codebase, one authentication system and one underlying architecture."))
body.push(para("Beyond static branding, the phase made the Phase 3 module availability toggles fully functional: disabled modules are now hidden from institution members on the frontend and rejected by the mapped API routes on the backend, with platform-level policy control retained by the Super Admin. A complete domain management system maps verified hostnames to institutions, and every administrative action is recorded in the TenantAuditLog."))
body.push(para("All work was performed on the development branch phase-4-white-label (created from phase-3-super-admin). Production (main), production DNS and the production database were NOT touched, and no production deployment was made — deployment awaits explicit approval."))

body.push(tableTitle("Table 1 — Phase 4 deliverables at a glance"))
body.push(makeTable(
  ["Deliverable", "Route / Location", "Status"],
  [
    ["Branding engine (validated tokens)", "src/lib/tenant/branding.ts", "Complete"],
    ["Branding admin UI + live preview", "/institution/settings/branding", "Complete"],
    ["Domain + subdomain management", "/institution/settings/domains", "Complete"],
    ["Module availability configuration", "/institution/settings/modules", "Complete"],
    ["Email template config + preview", "/institution/settings/emails", "Complete (config/preview only)"],
    ["Public website configuration", "/institution/settings/website + /p/[code]", "Complete (foundation)"],
    ["White-label login page engine", "/login + /api/tenant/*", "Complete"],
    ["Tenant-aware theme application", "Root layout + all surfaces", "Complete"],
    ["Module enforcement (API layer)", "46 API route files", "Complete"],
    ["Super Admin central management", "/super-admin/institutions/[id]", "Complete"],
    ["Custom domain verification", "Real DNS TXT verification", "Complete"],
    ["Production wildcard routing", "Vercel / DNS configuration", "Documented (docs/phase4-domain-setup.md)"],
  ],
  [40, 38, 22],
))

// ---- 2. Branch strategy ----
body.push(h1("2. Branch Strategy and Development Rules"))
body.push(bullet("New branch", "phase-4-white-label, created from phase-3-super-admin. All earlier branches (main, phase-2-multi-tenant, phase-3-super-admin) are preserved."))
body.push(bullet("main untouched", "No merges into main; production auto-deploy from main is therefore unchanged."))
body.push(bullet("No production data", "No production database migration was executed; reversible SQL files are provided (see Section 3)."))
body.push(bullet("No DNS changes", "No production DNS records were created or modified; routing configuration requirements are documented instead."))
body.push(bullet("Backups", "The development database was backed up to db/backups/pre-phase4-20261230-210036.db before applying the schema change."))
body.push(bullet("Commits", "The phase is delivered as 13 focused commits on the development branch, each buildable and type-checked."))

// ---- 3. Database ----
body.push(h1("3. Database Changes"))
body.push(h2("3.1 New model: InstitutionDomain"))
body.push(para("The only schema change is the new InstitutionDomain table — hostname-to-institution routing with ownership verification. Branding, email templates and the public-site configuration deliberately REUSE the existing InstitutionSetting KV model (validated JSON blobs under documented keys), so no duplicate settings tables were created."))
body.push(code("model InstitutionDomain {"))
body.push(code("  id             String   @id @default(cuid())"))
body.push(code("  institutionId  String"))
body.push(code("  domain         String   @unique   // normalized; global uniqueness = anti-takeover"))
body.push(code("  type           String   @default(\"CUSTOM\") // SUBDOMAIN | CUSTOM"))
body.push(code("  isPrimary      Boolean  @default(false)"))
body.push(code("  verificationToken String @unique"))
body.push(code("  verifiedAt     DateTime?  // null = unverified -> never resolves"))
body.push(code("  active         Boolean  @default(false)"))
body.push(code("  /* + lastCheckedAt, lastError, createdAt, updatedAt */"))
body.push(code("}"))
body.push(bullet("Global uniqueness", "A hostname can never be assigned to two institutions — the unique index enforces it at the database level (anti domain-takeover)."))
body.push(bullet("Resolution rule", "Only rows with verifiedAt set, active = true and an ACTIVE institution are used for tenant resolution. Everything else falls back to the platform experience."))
body.push(bullet("Verification lifecycle", "SUBDOMAIN rows (platform-managed *.educompass.com) are auto-verified after reserved-word screening; CUSTOM rows must prove ownership via a DNS TXT record containing the verification token."))
body.push(h2("3.2 Reversible migration files"))
body.push(makeTable(
  ["File", "Purpose"],
  [
    ["db/sql/phase4-postgres-up.sql", "Creates institution_domains with unique + lookup indexes (PostgreSQL). RLS intentionally NOT applied — this is platform routing configuration, readable only as verified+active rows."],
    ["db/sql/phase4-postgres-down.sql", "Complete reversal: drops the table and prunes the Phase 4 settings keys."],
  ],
  [38, 62],
))
body.push(para("The development SQLite database was updated with prisma db push after a file backup; production PostgreSQL is untouched and the SQL files above are provided for the (approval-gated) production migration."))

// ---- 4. Branding engine ----
body.push(h1("4. Institution Branding Engine"))
body.push(para("The branding engine is built around validated theme tokens — never arbitrary CSS, HTML or JavaScript. Institution administrators customise four groups of tokens, with a live preview that applies the exact same CSS-variable projection used in production."))
body.push(bullet("Logos", "Four slots (main / dark-background / login / favicon). Uploads are validated server-side by magic-byte inspection: only real PNG, JPEG, GIF, WebP and ICO rasters are accepted; SVGs are accepted only after a script/construct screen (script tags, event handlers, javascript: URIs). Size caps: 512 KB per logo, 128 KB favicons."))
body.push(bullet("Colours", "Eight tokens — primary, secondary, accent, background, sidebar, header, text, button — each strictly a 6-digit hex value; anything else is rejected with a 400 and field-level details."))
body.push(bullet("Typography", "Curated allowlist of eight system-safe font stacks, heading/body weights, and three font-size presets. No external font loading, no arbitrary font-family strings."))
body.push(bullet("General identity", "Display name, short name, welcome message, tagline, footer text, contact information, website URL and social links — all length-capped and URL-validated."))
body.push(bullet("Default fallback", "When no institution branding exists (or a stored row is corrupted), the EduCompass platform identity is used. Every read re-sanitizes values, so a tampered row can never inject styles or break a page."))
body.push(bullet("Isolation", "Branding is stored per institution (InstitutionSetting, unique per institution+key) and resolved per hostname — updating institution A never affects institution B (verified by tests)."))

// ---- 5. Admin UI ----
body.push(h1("5. White-Label Administration Interface"))
body.push(para("The new /institution/settings section is available to authenticated users holding an ACTIVE membership with the manage_institution_settings permission in their active institution. Access is enforced server-side by the section layout, and independently by every /api/institution/* endpoint."))
body.push(tableTitle("Table 2 — Administration routes"))
body.push(makeTable(
  ["Route", "Function"],
  [
    ["/institution/settings", "Overview of all white-label configuration areas"],
    ["/institution/settings/branding", "Logo, colour, typography and message editors with a live theme preview (light + dark), contrast warnings, save and reset-to-defaults"],
    ["/institution/settings/domains", "Add/remove domains, DNS TXT instructions, real verification, activate/deactivate, set primary"],
    ["/institution/settings/modules", "Toggle the 19 modules for the institution; platform-withdrawn modules are locked"],
    ["/institution/settings/emails", "Configure and preview the 8 branded email templates (see Section 9 for the delivery note)"],
    ["/institution/settings/website", "Public website configuration: banner, about, contact, public features"],
  ],
  [34, 66],
))
body.push(para("The interface reuses the Phase 3 Super Admin design language (shadcn sidebar shell, status badges, tables and toasts) and is fully responsive. Super Admin can additionally view and manage any institution's branding centrally through the new Branding tab of the institution detail page."))

// ---- 6. Login engine ----
body.push(h1("6. Custom Login Page Engine"))
body.push(para("The new /login route renders a branded, split-panel login experience. When a request arrives on a verified institution domain, the page shows that institution's logo, name, colours, welcome message and tagline; on the platform's own domain it renders the standard EduCompass identity. The existing modal login on the main app continues to work unchanged."))
body.push(bullet("Same authentication system", "The form signs in through the EXISTING NextAuth credentials provider — no separate authentication database, no weakened security, no new session type."))
body.push(bullet("Trusted tenant resolution", "The institution is resolved server-side from the request hostname; a client can never present an institution id and have it trusted as tenant identity."))
body.push(bullet("Post-login membership check", "After a successful sign-in on an institution domain, the server verifies the user holds an ACTIVE membership in THAT institution. Members are automatically switched into the right tenant context; non-members receive a secure institution-selection flow (their own institutions, the main platform, or joining with the institution code) — the domain alone never grants tenant access."))
body.push(bullet("Suspended institutions", "Verified domains of non-ACTIVE institutions render a neutral 'portal temporarily unavailable' page — no branding, no tenant data."))

// ---- 7. Domains ----
body.push(h1("7. Custom Domain and Subdomain Management"))
body.push(tableTitle("Table 3 — Domain lifecycle and protections"))
body.push(makeTable(
  ["Capability / protection", "Implementation"],
  [
    ["Add domain", "Platform subdomains (<label>.educompass.com) after reserved-word screening (60+ reserved labels rejected); custom hostnames validated as RFC-1123 (no scheme, port or path)"],
    ["Ownership verification", "DNS TXT record _educompass-verify.<domain> containing a per-domain token; the Verify button performs a REAL DNS TXT lookup (dns/promises)"],
    ["Anti-takeover", "Global unique index on the hostname + 409 responses for duplicates — including unverified claims"],
    ["Unverified domains", "Never resolve to tenant data — visitors get the platform default"],
    ["Activation", "Only VERIFIED domains can be activated or set primary; deactivation is reversible"],
    ["Limits", "Maximum 10 domains per institution; only ACTIVE institutions may manage domains"],
    ["Header trust", "Hostname taken from x-forwarded-host/host with documented trusted-proxy assumptions (Vercel platform edge) — see the deployment guide"],
  ],
  [34, 66],
))
body.push(para("Important deployment note (documented in docs/phase4-domain-setup.md): application-level routing is complete and tested, but subdomains and custom domains only reach the deployment after the hosting platform is configured — attaching the root domain, adding a wildcard domain (*.educompass.com) and pointing DNS at the Vercel project. No such production change was made; it requires explicit approval."))

// ---- 8. Theme ----
body.push(h1("8. Tenant-Aware Theme Application"))
body.push(para("The root layout resolves the tenant from the request hostname on every render and, for institution domains, injects a validated CSS-variable block into the document head. The projection bridges the tenant identity onto the existing design tokens, so every existing component — buttons, cards, sidebar, header, navigation, footer, forms, reports — adopts the institution identity without component rewrites."))
body.push(bullet("Token bridging", "Light mode bridges the full token set; dark mode bridges only hue tokens and keeps the platform's dark surfaces, guaranteeing readable dark mode with any tenant colour."))
body.push(bullet("No cross-request caching", "Resolution runs per request through React's request-scoped cache only; a concurrent request on another hostname can never observe this request's tenant (tested)."))
body.push(bullet("Fonts and metadata", "The document title, description and favicon follow the tenant brand; theme changes take effect on the next page load of the institution's domain."))
body.push(bullet("Default environment preserved", "The platform domain, guests and platform-level users keep the standard EduCompass theme and behaviours — the regression suites confirm it."))

// ---- 9. modules ----
body.push(h1("9. Module Activation and Enforcement"))
body.push(para("Phase 3 stored 19 per-institution module toggles without enforcing them. Phase 4 makes them functional at three levels:"))
body.push(bullet("Frontend", "Navigation groups, dashboard shortcuts, next-steps, dashboard cards and footer links are filtered by the user's effective module state (fetched from /api/modules/me); opening a disabled module's URL shows a friendly 'not enabled for your institution' page with the institution's name."))
body.push(bullet("Backend (the security boundary)", "A central guard (src/lib/tenant/module-guard.ts) is injected as the first statement of every exported handler across the 46 API route files mapped to the 19 modules. Institution members requesting a disabled module receive 403 MODULE_DISABLED and a TenantAuditLog entry; guests and platform-level users are unaffected, and per-route authentication/role checks continue to apply unchanged."))
body.push(bullet("Administrative", "Institution admins configure availability at /institution/settings/modules; the platform policy lever (config.platformEnabled, Super Admin only) can withdraw a module platform-wide — the institution admin then cannot enable it (server-enforced 403 PLATFORM_DISABLED)."))
body.push(tableTitle("Table 4 — The 19 modules and their enforced API surfaces"))
body.push(makeTable(
  ["Module", "Primary enforced API routes"],
  [
    ["Student Dashboard", "/api/dashboard"],
    ["Counsellor Dashboard", "/api/counsellor/{profile,students,followups,notes}"],
    ["Study Abroad", "/api/study-abroad/recommend"],
    ["Country Explorer", "/api/countries, /api/countries/list"],
    ["University Explorer", "/api/universities"],
    ["Course Explorer", "/api/courses, /api/courses/{search,compare}, /api/mapping/courses"],
    ["Career Match", "/api/recommendations, /api/smart-recommendations, /api/mapping/careers"],
    ["Future Career Predictor", "/api/careers/predict"],
    ["AI Course Finder", "/api/courses/finder"],
    ["Psychometric Assessments", "/api/tests, /api/tests/{my,[id],purchase,submit}, attempts"],
    ["Scholarships", "/api/scholarships"],
    ["Career Library", "/api/careers"],
    ["Mock Tests", "/api/exams"],
    ["Learning Roadmap", "Frontend enforcement + shared profile API (guarded under Unified Profile)"],
    ["Interview Preparation", "/api/interview-practice, /api/interview-questions"],
    ["Student Portfolio", "/api/projects, /api/projects/[id]"],
    ["Achievements & Certifications", "/api/achievements, /api/certifications (+ [id])"],
    ["Opportunities", "/api/external-resources"],
    ["Unified Student Profile", "/api/profile, /api/profile/{skills,activity,documents,link-counsellor,share-consent}"],
  ],
  [34, 66],
))

// ---- 10. emails ----
body.push(h1("10. Institution Email Branding"))
body.push(para("Eight institution-branded templates are provided: welcome, account activation, password recovery, student registration, counselling appointment, assessment reminder, institution announcement and application reminder. Templates support the institution logo, name, colours, contact information, a configurable footer and approved dynamic placeholders ({{studentName}}, {{institutionName}}, {{portalUrl}} and eight more)."))
body.push(bullet("Honest capability statement", "EduCompass has NO email delivery provider integrated today. In line with the phase brief, the system implements template configuration and live preview only — it does not pretend to send email, and no send path exists. When a provider is connected later, these templates are the single source for the delivery layer."))
body.push(bullet("Safety", "Subjects and bodies are plain text with allowlisted placeholders only; unknown placeholders are rejected on save (400), and the preview renders with full HTML escaping — template injection and XSS are structurally impossible."))

// ---- 11. public website ----
body.push(h1("11. Institution Public Website Configuration"))
body.push(para("Institutions can publish a branded public page (enabled toggle, headline, subheadline, up to six about paragraphs, banner image URL, CTA label, contact details, footer note and a selection of public education features). The page is served at /p/<institution-code> and reuses the institution's branding slots and theme. This is deliberately a foundation for future institution-specific landing pages — not a CMS."))

// ---- 12. security ----
body.push(h1("12. Security Analysis"))
body.push(tableTitle("Table 5 — Security requirements and their enforcement"))
body.push(makeTable(
  ["Requirement", "Enforcement"],
  [
    ["Tenant-specific branding access", "Server layout guard + requireActiveInstitution(manage_institution_settings) on every write; student/unauthenticated access tested and rejected"],
    ["Cross-tenant branding/settings changes", "No client-supplied institution ids on the institution path (the caller's ACTIVE institution is always used); the Super Admin path requires the platform flag — tested"],
    ["Domain ownership verification", "Real DNS TXT lookup before activation; unverified domains never resolve — tested"],
    ["Domain takeover", "Global unique index + 409 DOMAIN_TAKEN for any duplicate claim, including unverified — tested"],
    ["IDOR / cross-tenant requests", "All tenant data continues through Phase 2/3 guards; Phase 3 security suite re-run and green"],
    ["Safe image uploads", "Magic-byte validation, size caps, SVG script screening, img-tag-only usage, no storage credentials exposed, images never embedded in audit logs — tested"],
    ["Safe theme configuration", "Strict hex colours, allowlisted font stacks, numeric presets; every read re-sanitized; injection attempts rejected (400) — tested"],
    ["Safe email template rendering", "Plain-text templates, allowlisted placeholders, escaped preview — tested"],
    ["Server-side module authorisation", "Central guard on all mapped API routes; frontend hiding is convenience only — tested with 403 assertions"],
    ["Host-header trust", "Vercel platform edge assumed (documented); self-hosting guidance in the deployment guide"],
  ],
  [36, 64],
))
body.push(h2("12.1 PostgreSQL RLS status"))
body.push(para("RLS remains intentionally DISABLED — the same documented posture as Phase 3. Phase 2's guard layer (requireInstitutionAccess + assertRecordTenant + withTenantTransaction) remains the enforced isolation mechanism, and the full Phase 3 security suite (66 checks) plus the RLS policy suite (27 checks) re-ran green on this branch. The remaining preconditions for FORCE RLS are unchanged: auditing every tenant query onto withTenantTransaction, verifying transaction-scoped app.current_institution_id on all paths, pool context-leak review, and the Super Admin bypass design. The new InstitutionDomain table is platform routing configuration (public resolution of verified+active rows only) and is intentionally NOT covered by tenant RLS policies."))

// ---- 13. tests ----
body.push(h1("13. Test Results"))
body.push(para("Every suite was executed against the live dev server in this environment (TENANT_ROOT_DOMAIN=testroot.local). All results:"))
body.push(tableTitle("Table 6 — Test suite results"))
body.push(makeTable(
  ["Suite", "Checks", "Result"],
  [
    ["Phase 4 — White-label engine (new)", "92", "ALL PASSED"],
    ["Phase 2 — Tenancy regression", "43", "ALL PASSED"],
    ["Phase 2 — Security E2E regression", "42", "ALL PASSED"],
    ["Phase 3 — Super Admin security regression", "66", "ALL PASSED"],
    ["Phase 3 — RLS policy suite", "27", "ALL PASSED"],
    ["Unified student profile regression", "68", "ALL PASSED"],
    ["All-tools E2E regression", "23", "ALL PASSED"],
    ["TypeScript (tsc --noEmit)", "47 pre-existing", "No NEW errors introduced"],
    ["Production build (next build)", "All routes", "SUCCESS (all new routes compile; dynamic rendering)"],
  ],
  [46, 18, 36],
))
body.push(para("The Phase 4 suite covers: branding A/B isolation, default fallback, invalid-value rejection (non-hex colours, non-allowlisted fonts, over-length fields), logo magic-byte and SVG-scripting rejection, permission matrix (student 403 / unauthenticated 401 / admin 200 / Super Admin central edit), domain lifecycle (reserved words, invalid hostnames, duplicates, takeover attempts, real-DNS verification failure for unresolvable domains, verified resolution, deactivate/reactivate, primary selection, suspended-institution parking), branded and platform /login rendering, member auto-switch and non-member selection flow, module enforcement matrix (member 403 / guest 200 / platform user 200 / other-institution 200 / platform-withdrawal 403), email template configuration/preview/unknown-placeholder rejection, public website configuration and page rendering, and the complete audit trail for all new actions."))
body.push(para("Two real defects were found by the suite and fixed during the run: a zod round-trip nullability bug (stored null values were rejected on re-validation, silently falling back to platform defaults) and a platform-policy restore that kept a forced disable. Both fixes are covered by the now-green suite."))

// ---- 14. APIs ----
body.push(h1("14. API Reference"))
body.push(tableTitle("Table 7 — New endpoints"))
body.push(makeTable(
  ["Endpoint", "Access", "Purpose"],
  [
    ["GET/PUT/POST /api/institution/branding", "Inst. admin (manage_institution_settings)", "Read / validate+save theme+text / reset to defaults"],
    ["POST/DELETE /api/institution/branding/logo", "Inst. admin", "Upload (multipart, magic-byte validated) / clear a logo slot"],
    ["GET/POST /api/institution/domains", "Inst. admin", "List / add domains (subdomain screening, uniqueness, tokens)"],
    ["PATCH/DELETE /api/institution/domains/[id]", "Inst. admin", "verify (real DNS TXT) / activate / deactivate / set-primary / remove"],
    ["GET/PUT /api/institution/modules", "Inst. admin", "View / set module availability (platform-withdrawn rejected)"],
    ["GET/PUT /api/institution/email-templates", "Inst. admin", "View catalogue + placeholders / save validated overrides"],
    ["POST /api/institution/email-templates/preview", "Inst. admin", "Escaped live preview of one template"],
    ["GET/PUT /api/institution/website", "Inst. admin", "Public site configuration"],
    ["GET/PUT/POST /api/super-admin/institutions/[id]/branding", "Super Admin", "Central view / edit / reset of an institution's branding"],
    ["GET/POST /api/super-admin/institutions/[id]/domains", "Super Admin", "Central domain list / add on behalf"],
    ["PATCH/DELETE /api/super-admin/institutions/[id]/domains/[domainId]", "Super Admin", "Central domain lifecycle actions"],
    ["PUT /api/super-admin/institutions/[id]/modules", "Super Admin", "Phase 3 form preserved + new {moduleKey, platformEnabled} platform policy"],
    ["GET /api/modules/me", "Any (guest-safe)", "Caller's effective module state (enforced flag + map)"],
    ["GET /api/tenant/resolve", "Public", "Host-based tenant resolution (public projection + caller membership state)"],
    ["POST /api/tenant/post-login", "Authenticated", "Domain membership check + secure auto-switch or 403 selection flow"],
    ["GET /api/institutions/[code]/public-site", "Public", "Public projection of the public website configuration"],
  ],
  [40, 22, 38],
))
body.push(para("Modified existing endpoints: the Super Admin institution modules PUT (extended, backward compatible). 46 existing student/counsellor API route files gained the central module guard as their first statement; no existing route contract changed. All Phase 2/3 endpoints are unchanged (regression suites green)."))

// ---- 15. files ----
body.push(h1("15. Changed and New Files"))
body.push(tableTitle("Table 8 — New files (28)"))
body.push(makeTable(
  ["Area", "Files"],
  [
    ["Core libraries", "src/lib/tenant/{branding,host,module-guard,module-view-map,branding-service,email-templates,public-site}.ts"],
    ["Institution APIs", "src/app/api/institution/branding/**, domains/**, modules, email-templates/**, website"],
    ["Super Admin APIs", "src/app/api/super-admin/institutions/[id]/{branding,domains/**}/route.ts"],
    ["Tenant APIs", "src/app/api/{tenant/{resolve,post-login},modules/me}/route.ts"],
    ["Public APIs + pages", "src/app/api/institutions/[code]/public-site, src/app/p/[code]/page.tsx"],
    ["Login engine", "src/app/login/page.tsx, src/components/branded-login.tsx"],
    ["Admin UI", "src/app/institution/settings/** (6 pages), src/components/institution/{shell,branding-editor,domains-manager,modules-manager,email-templates-editor,website-editor}.tsx"],
    ["Super Admin UI", "src/components/super-admin/branding-tab.tsx"],
    ["Shared UI", "src/components/{tenant-brand,module-unavailable,public-institution-page}.tsx"],
    ["Database", "db/sql/phase4-postgres-{up,down}.sql"],
    ["Docs + tests", "docs/phase4-domain-setup.md, scripts/test-phase4-whitelabel.ts, scripts/phase4-*.py (4 transform scripts)"],
  ],
  [26, 74],
))
body.push(tableTitle("Table 9 — Modified files (11 core)"))
body.push(makeTable(
  ["File", "Change"],
  [
    ["prisma/schema.prisma", "InstitutionDomain model + Institution.domains relation"],
    ["src/lib/tenant/constants.ts", "Domain types/validators, reserved words, setting keys, 13 new audit actions"],
    ["src/lib/tenant/module-guard.ts / module-view-map.ts", "Central guard + shared view map (created, then split for client safety)"],
    ["src/app/layout.tsx", "Async layout: host-resolved tenant theme injection + tenant-aware metadata/favicon"],
    ["src/app/globals.css", "Default --tenant-* tokens"],
    ["src/components/{providers,site-header,site-footer}.tsx", "Brand + module state loading; branded, module-filtered navigation and footer"],
    ["src/app/page.tsx + dashboard-view.tsx", "ModuleUnavailable view + module-filtered shortcuts/steps/CTAs"],
    ["src/components/super-admin/{institution-detail-view,api}.tsx", "Branding tab, platform policy lock, platformAllowed type"],
    ["src/app/api/super-admin/institutions/[id]/modules/route.ts", "Extended with platform policy form"],
    ["46 API route files", "Central module guard injected (deterministic script, idempotent)"],
    ["package.json", "test:whitelabel script"],
  ],
  [34, 66],
))

// ---- 16. limitations ----
body.push(h1("16. Known Limitations"))
body.push(bullet("Hosting configuration required", "Application-level domain routing is complete, but schoolA.educompass.com only reaches the deployment after the platform operator attaches the root + wildcard domain in Vercel and configures DNS (documented step-by-step; approval-gated)."))
body.push(bullet("Email delivery not integrated", "Templates are configured and previewed; no provider (SMTP/SES/Resend/Postmark) is connected, so nothing is sent. The UI states this explicitly."))
body.push(bullet("Public website is a foundation", "Headline/about/contact/features only — no CMS, no custom page hierarchy (per the phase scope)."))
body.push(bullet("Learning Roadmap data path", "The roadmap view is frontend-enforced and shares the unified profile API (guarded under Unified Profile) — there is no separate roadmap-only API to guard."))
body.push(bullet("Module enforcement scope", "Enforcement applies to institution members; public platform content APIs remain open to anonymous visitors by design (the default EduCompass environment is preserved)."))
body.push(bullet("RLS disabled (documented)", "Same posture as Phase 3 — guard-layer isolation with the query-rewiring preconditions still pending (Section 12.1)."))
body.push(bullet("DNS verification timing", "Verification is on-demand (button); DNS propagation delays are surfaced as actionable errors rather than silently accepted."))

// ---- 17. deployment ----
body.push(h1("17. Deployment Requirements and Approval Gates"))
body.push(bullet("Nothing deployed", "This phase is committed only to phase-4-white-label. Production (main) is untouched and continues serving the current release."))
body.push(bullet("Production database migration (approval-gated)", "Apply db/sql/phase4-postgres-up.sql (or the equivalent prisma migrate on the Postgres schema) after taking a backup; it is additive and reversible via the down file."))
body.push(bullet("Domain activation (approval-gated)", "Follow docs/phase4-domain-setup.md: attach the root domain, add the wildcard domain, publish DNS records, then register the wildcard as platform-managed subdomains per institution."))
body.push(bullet("Environment variables", "TENANT_ROOT_DOMAIN (default educompass.com) and optionally PLATFORM_HOSTS; no secrets are required by the white-label engine."))
body.push(bullet("Verification workflow", "Custom domains are verified by the institution admin via the documented DNS TXT record — no platform operator action required beyond Vercel domain attachment."))
body.push(bullet("Suggested rollout order", "Merge phase-2, then phase-3, then phase-4 into main (or a single integration branch), re-run the full regression battery, then deploy; domain/DNS configuration can follow at any time since it is external to the application."))

// ---- assemble ----
const doc = new Document({
  styles: {
    default: {
      document: { run: { font: "Calibri", size: 21, color: P.text } },
    },
  },
  features: { updateFields: true },
  sections: [
    {
      properties: {
        page: { margin: { top: 0, bottom: 0, left: 0, right: 0 } },
        titlePage: false,
      },
      children: cover,
    },
    {
      properties: {
        page: {
          margin: { top: 1200, bottom: 1200, left: 1100, right: 1100 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: {
        default: new Header({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: P.table.innerLine } },
            children: [new TextRun({ text: "EduCompass — Phase 4 White-Label Implementation Report", size: 16, color: P.muted, font: { ascii: "Calibri" } })],
          })],
        }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: "Page ", size: 16, color: P.muted, font: { ascii: "Calibri" } }),
              new TextRun({ children: [PageNumber.CURRENT], size: 16, color: P.muted, font: { ascii: "Calibri" } }),
              new TextRun({ text: " of ", size: 16, color: P.muted, font: { ascii: "Calibri" } }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: P.muted, font: { ascii: "Calibri" } }),
            ],
          })],
        }),
      },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 200 },
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "Table of Contents", bold: true, size: 30, color: P.heading, font: { ascii: "Arial" } })],
        }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
            italics: true, size: 18, color: "888888",
          })],
        }),
        new Paragraph({ children: [new PageBreak()] }),
        ...body,
      ],
    },
  ],
})

const OUT = path.resolve("/home/z/my-project/download/Phase4_White_Label_Implementation_Report.docx")
Packer.toBuffer(doc).then((buf) => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, buf)
  console.log("WROTE", OUT, buf.length, "bytes")
})
