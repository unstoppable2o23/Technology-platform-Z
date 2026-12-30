// lib.js — docx building blocks for the EduCompass SaaS audit report
// Follows docx skill: design-system R2 recipe (MIN-1), common-rules, docx-js-core.
"use strict"

const {
  Paragraph, TextRun, Table, TableRow, TableCell, TableLayoutType,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
} = require("docx")

// ---- MIN-1 Warm Gold palette (consulting) -------------------------------
const PALETTE = {
  bg: "F3F1ED",
  primary: "000000",
  accent: "D6C096",
  body: "000000",
  secondary: "606060",
  cover: { titleColor: "000000", subtitleColor: "606060", metaColor: "707070", footerColor: "A0A0A0" },
  table: { headerBg: "D6C096", headerText: "1A1A1A", accentLine: "000000", innerLine: "DDD8CC", surface: "F5F3ED" },
}

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }
const noBorders = { top: NB, bottom: NB, left: NB, right: NB }
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB }

const BODY_FONT = { ascii: "Times New Roman", eastAsia: "SimSun" }
const HEAD_FONT = { ascii: "Arial", eastAsia: "SimHei" }

// ---- Cover title layout (design-system calcTitleLayout, latin-aware) ----
// English text chars are ~0.55x the width of a CJK glyph at the same pt size,
// so charWidth applies a latinFactor when the title is Latin-dominant.
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const isLatin = !/[\u4e00-\u9fff]/.test(title)
  const latinFactor = isLatin ? 0.58 : 1
  const charWidth = (pt) => pt * 20 * latinFactor
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt))
  let titlePt = preferredPt
  let lines
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt)
    if (cpl < 2) { titlePt -= 2; continue }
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

function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title]
  const breakAfter = new Set([..."，。、；：！？", ..."的与和及之在于为", ..."-_—–·/", ..." \t"])
  const lines = []
  let remaining = title
  while (remaining.length > charsPerLine) {
    let breakAt = -1
    for (let i = charsPerLine; i >= Math.floor(charsPerLine * 0.6); i--) {
      if (i < remaining.length && breakAfter.has(remaining[i - 1])) { breakAt = i; break }
    }
    if (breakAt === -1) {
      const limit = Math.min(remaining.length, Math.ceil(charsPerLine * 1.3))
      for (let i = charsPerLine + 1; i < limit; i++) {
        if (breakAfter.has(remaining[i - 1])) { breakAt = i; break }
      }
    }
    if (breakAt === -1) breakAt = charsPerLine
    lines.push(remaining.slice(0, breakAt).trim())
    remaining = remaining.slice(breakAt).trim()
  }
  if (remaining) lines.push(remaining)
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop()
    lines[lines.length - 1] += last
  }
  return lines
}

function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false,
    hasEnglishLabel = false, metaLineCount = 0,
    fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0,
  } = params
  const SAFETY = 1200
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY
  const titleHeight = titleLineCount * (titlePt * 23 + 200)
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0
  const metaHeight = metaLineCount * (10 * 23 + 100)
  const implicitParaHeight = 3 * 300
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight
  const remainingSpace = usableHeight - contentHeight
  const safeRemaining = Math.max(remainingSpace, 400)
  const FOOTER_MIN = 800
  const rawTop = Math.floor(safeRemaining * 0.45)
  const rawBottom = Math.floor(safeRemaining * 0.45)
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN)
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400)
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0)
  return { topSpacing, midSpacing, bottomSpacing }
}

// ---- Cover Recipe R2: Double-Rule Frame (consulting deliverable) ---------
function buildCoverR2(config) {
  const P = config.palette
  const padL = 1400, padR = 1400
  const { titlePt, titleLines } = calcTitleLayout(config.title, 11906 - padL - padR, 40, 24)
  const titleSize = titlePt * 2
  const thickBorder = { style: BorderStyle.SINGLE, size: 18, color: P.accent, space: 20 }
  const children = []
  // 1. Top rule
  children.push(new Paragraph({
    indent: { left: padL - 400, right: padR - 400 }, spacing: { before: 1200, after: 200 },
    border: { top: thickBorder }, children: [],
  }))
  // 2. Whitespace
  children.push(new Paragraph({ spacing: { before: 1800 } }))
  // 3. English label
  if (config.englishLabel) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: 500 },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "),
        size: 18, color: P.accent, font: { ascii: "Arial" }, characterSpacing: 40 })],
    }))
  }
  // 4. Main title
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: i < titleLines.length - 1 ? 80 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: P.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }))
  }
  // 5. Subtitle
  if (config.subtitle) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: 400 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.subtitleColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }))
  }
  // 6. Whitespace
  children.push(new Paragraph({ spacing: { before: 1200 } }))
  // 7. Meta lines — 18pt
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100, line: Math.ceil(18 * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: line, size: 36, color: P.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }))
  }
  // 8. Whitespace
  children.push(new Paragraph({ spacing: { before: 2000 } }))
  // 9. Footer + bottom rule
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    indent: { left: padL - 400, right: padR - 400 }, spacing: { before: 200 },
    border: { bottom: thickBorder },
    children: [new TextRun({ text: config.footerRight || "", size: 18, color: P.footerColor, font: { ascii: "Arial" } })],
  }))
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders,
        verticalAlign: "top",
        children,
      })],
    })],
  })]
}

// ---- Body building blocks ------------------------------------------------
function runsOf(content, defaults = {}) {
  if (typeof content === "string") {
    return [new TextRun({ text: content, ...defaults })]
  }
  return content.map((r) => new TextRun({
    text: r.t, bold: !!r.b, italics: !!r.i,
    ...(r.color ? { color: r.color } : {}),
    ...(r.size ? { size: r.size } : {}),
  }))
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 200, line: 312 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: PALETTE.accent, space: 6 } },
    children: [new TextRun({ text, bold: true, size: 32, color: PALETTE.primary, font: HEAD_FONT })],
  })
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 140, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: PALETTE.primary, font: HEAD_FONT })],
  })
}
function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 24, color: PALETTE.primary, font: HEAD_FONT })],
  })
}
function body(content, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: opts.after !== undefined ? opts.after : 160, line: 312 },
    children: runsOf(content, { size: 24, color: PALETTE.body, font: BODY_FONT }),
  })
}
function note(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { after: 140, line: 288 },
    children: [new TextRun({ text, italics: true, size: 18, color: "888888", font: BODY_FONT })],
  })
}
function bullet(content, level = 0) {
  return new Paragraph({
    bullet: { level },
    alignment: AlignmentType.LEFT,
    spacing: { after: 80, line: 312 },
    children: runsOf(content, { size: 24, color: PALETTE.body, font: BODY_FONT }),
  })
}

// Callout: single paragraph with left accent bar + light surface fill
function callout(label, text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { before: 120, after: 160, line: 300 },
    indent: { left: 240 },
    shading: { type: ShadingType.CLEAR, fill: PALETTE.table.surface },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: PALETTE.accent, space: 10 } },
    children: [
      new TextRun({ text: label + "  ", bold: true, size: 22, color: PALETTE.primary, font: HEAD_FONT }),
      new TextRun({ text, size: 22, color: PALETTE.body, font: BODY_FONT }),
    ],
  })
}

// Standard data table
function dataTable({ headers, rows, widths, fontSize = 20, headerSize = 20, colAlign }) {
  const colCount = headers.length
  const ws = widths || Array(colCount).fill(Math.floor(100 / colCount))
  const mkCell = (content, i, isHeader) => new TableCell({
    width: { size: ws[i], type: WidthType.PERCENTAGE },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: isHeader
      ? { type: ShadingType.CLEAR, fill: PALETTE.table.headerBg }
      : undefined,
    children: [new Paragraph({
      alignment: (colAlign && colAlign[i]) || AlignmentType.LEFT,
      spacing: { line: 264, after: 0 },
      children: runsOf(isHeader ? String(content) : content, {
        size: isHeader ? headerSize : fontSize,
        bold: isHeader,
        color: isHeader ? PALETTE.table.headerText : PALETTE.body,
        font: isHeader ? HEAD_FONT : BODY_FONT,
      }),
    })],
  })
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: PALETTE.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: PALETTE.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: PALETTE.table.innerLine },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: PALETTE.table.innerLine },
    },
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((t, i) => mkCell(t, i, true)) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((t, i) => mkCell(t, i, false)) })),
    ],
  })
}

function tableCaption(text) {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 160, after: 100, line: 288 },
    children: [new TextRun({ text, bold: true, size: 20, color: PALETTE.secondary, font: HEAD_FONT })],
  })
}

// DSL interpreter: converts content spec array into docx children
function render(spec) {
  const out = []
  for (const el of spec) {
    if (el.h1 !== undefined) out.push(h1(el.h1))
    else if (el.h2 !== undefined) out.push(h2(el.h2))
    else if (el.h3 !== undefined) out.push(h3(el.h3))
    else if (el.p !== undefined) out.push(body(el.p, el.opts || {}))
    else if (el.note !== undefined) out.push(note(el.note))
    else if (el.bullets !== undefined) for (const b of el.bullets) out.push(bullet(b, el.level || 0))
    else if (el.fact !== undefined) out.push(callout("VERIFIED", el.fact))
    else if (el.rec !== undefined) out.push(callout("RECOMMENDATION", el.rec))
    else if (el.table !== undefined) {
      if (el.table.caption) out.push(tableCaption(el.table.caption))
      out.push(dataTable(el.table))
      if (el.table.after !== undefined) out.push(note(el.table.after))
      else out.push(new Paragraph({ spacing: { after: 120 }, children: [] }))
    }
  }
  return out
}

module.exports = {
  PALETTE, NB, noBorders, allNoBorders, BODY_FONT, HEAD_FONT,
  calcTitleLayout, splitTitleLines, calcCoverSpacing, buildCoverR2,
  h1, h2, h3, body, note, bullet, callout, dataTable, tableCaption, render,
}
