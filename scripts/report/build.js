// build.js — assemble the EduCompass SaaS audit & proposal docx
// 3-section architecture: Cover (no page#) / Front matter (TOC, roman) / Body (arabic from 1)
"use strict"

const {
  Document, Packer, Paragraph, TextRun, Header, Footer,
  AlignmentType, PageNumber, NumberFormat, SectionType, PageBreak,
  TableOfContents,
} = require("docx")
const fs = require("fs")
const path = require("path")

const L = require("./lib.js")
const { S1, S2, S3, S4 } = require("./content1.js")
const { S5, S6, S7, S8 } = require("./content2.js")
const { S9, S10, S11, S12 } = require("./content3.js")

const OUT = "/home/z/my-project/download/EduCompass_SaaS_Transformation_Audit_and_Proposal.docx"

const pgSize = { width: 11906, height: 16838 }
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 }

// ---- Header / footer builders --------------------------------------------
function reportHeader() {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 0, line: 240 },
      border: { bottom: { style: "single", size: 2, color: L.PALETTE.accent, space: 4 } },
      children: [new TextRun({
        text: "EduCompass Enterprise SaaS Transformation — Technical Audit & Implementation Proposal",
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

// ---- Front matter: TOC -----------------------------------------------------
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
  // No trailing PageBreak here: the body is its own NEXT_PAGE section, and a
  // PageBreak + section break would create a blank page (postcheck rule).
]

// ---- Body ------------------------------------------------------------------
const bodyChildren = [
  ...L.render(S1), ...L.render(S2), ...L.render(S3), ...L.render(S4),
  ...L.render(S5), ...L.render(S6), ...L.render(S7), ...L.render(S8),
  ...L.render(S9), ...L.render(S10), ...L.render(S11), ...L.render(S12),
]

// ---- Cover -----------------------------------------------------------------
const cover = L.buildCoverR2({
  title: "EduCompass SaaS Transformation",
  subtitle: "Technical Audit & Multi-Tenant White-Label Implementation Proposal",
  englishLabel: "ENTERPRISE SAAS ENGINEERING REPORT",
  metaLines: [
    "Platform: EduCompass (technology-platform-z.vercel.app)",
    "Repository: unstoppable2o23/Technology-platform-Z",
    "Engagement: Source-Code Audit & Transformation Design",
    "Prepared by: Senior Architect / Full-Stack Engineering",
    "Date: 31 December 2026",
  ],
  footerRight: "CONFIDENTIAL — Prepared for Product Owner Review · No code was modified during this audit",
  palette: { bg: L.PALETTE.bg, accent: L.PALETTE.accent, ...L.PALETTE.cover },
})

// ---- Document ----------------------------------------------------------------
const doc = new Document({
  creator: "EduCompass Engineering",
  title: "EduCompass Enterprise SaaS Transformation — Technical Audit & Implementation Proposal",
  description: "Read-only source-code audit and 13-phase multi-tenant white-label SaaS transformation proposal",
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
    // Section 1: Cover — margin 0, no footer, no pageNumbers
    {
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: cover,
    },
    // Section 2: Front matter (TOC) — Roman numerals
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: reportHeader() },
      footers: { default: pageNumFooter() },
      children: tocChildren,
    },
    // Section 3: Body — Arabic numerals, restart at 1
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
