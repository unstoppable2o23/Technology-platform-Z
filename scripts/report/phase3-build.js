// phase3-build.js — assemble the EduCompass Phase 3 implementation report docx
// Same 3-section architecture as the Phase 1 deliverable (cover / TOC roman / body arabic)
"use strict"

const {
  Document, Packer, Paragraph, TextRun, Header, Footer,
  AlignmentType, PageNumber, NumberFormat, SectionType,
  TableOfContents,
} = require("docx")
const fs = require("fs")
const path = require("path")

const L = require("./lib.js")
const { S1, S2, S3, S4, S5, S6, S7 } = require("./content-phase3.js")

const OUT = "/home/z/my-project/download/EduCompass_Phase3_Super_Admin_Dashboard_Implementation_Report.docx"

const pgSize = { width: 11906, height: 16838 }
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 }

function reportHeader() {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 0, line: 240 },
      border: { bottom: { style: "single", size: 2, color: L.PALETTE.accent, space: 4 } },
      children: [new TextRun({
        text: "EduCompass — Phase 3: Super Admin Dashboard & Central Platform Management",
        size: 18, color: "606060", font: { ascii: "Arial", eastAsia: "SimSun" },
      })],
    })],
  })
}
function pageNumFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 0, line: 240 },
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: { ascii: "Arial" } })],
    })],
  })
}

const tocChildren = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 360 },
    children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: L.HEAD_FONT, color: L.PALETTE.primary })],
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
  new Paragraph({
    spacing: { before: 200 },
    children: [new TextRun({
      text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
      italics: true, size: 18, color: "888888", font: L.BODY_FONT,
    })],
  }),
]

const bodyChildren = [
  ...L.render(S1), ...L.render(S2), ...L.render(S3), ...L.render(S4),
  ...L.render(S5), ...L.render(S6), ...L.render(S7),
]

const cover = L.buildCoverR2({
  title: "EduCompass Phase 3 Implementation Report",
  subtitle: "Super Admin Dashboard & Central Platform Management — Delivered",
  englishLabel: "ENTERPRISE SAAS ENGINEERING REPORT",
  metaLines: [
    "Platform: EduCompass (technology-platform-z.vercel.app)",
    "Repository: unstoppable2o23/Technology-platform-Z",
    "Branch: phase-3-super-admin (from phase-2-multi-tenant)",
    "Tests: 93 new assertions · 149 regression assertions — all passing",
    "Date: 31 December 2026",
  ],
  footerRight: "CONFIDENTIAL — Prepared for Product Owner Review · Production deployment awaits explicit approval",
  palette: { bg: L.PALETTE.bg, accent: L.PALETTE.accent, ...L.PALETTE.cover },
})

const doc = new Document({
  creator: "EduCompass Engineering",
  title: "EduCompass Phase 3 — Super Admin Dashboard & Central Platform Management Implementation Report",
  description: "Phase 3 implementation: dashboard screens, APIs, security testing, RLS hardening status, modified files and deployment instructions",
  styles: {
    default: {
      document: {
        run: { font: L.BODY_FONT, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: L.HEAD_FONT, size: 32, bold: true, color: L.PALETTE.primary },
        paragraph: { spacing: { before: 400, after: 200, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: L.HEAD_FONT, size: 28, bold: true, color: L.PALETTE.primary },
        paragraph: { spacing: { before: 300, after: 140, line: 312 }, outlineLevel: 1 },
      },
      heading3: {
        run: { font: L.HEAD_FONT, size: 24, bold: true, color: L.PALETTE.primary },
        paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 2 },
      },
    },
  },
  sections: [
    {
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: cover,
    },
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: reportHeader() },
      footers: { default: pageNumFooter() },
      children: tocChildren,
    },
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: reportHeader() },
      footers: { default: pageNumFooter() },
      children: bodyChildren,
    },
  ],
})

Packer.toBuffer(doc).then((buf) => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, buf)
  console.log("WROTE", OUT, buf.length, "bytes")
}).catch((e) => { console.error(e); process.exit(1) })
