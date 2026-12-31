// ============================================================================
// PHASE 5 — Dependency-free invoice PDF generator
// ============================================================================
// Produces a clean A4 PDF invoice using ONLY the PDF base-14 fonts
// (Helvetica / Helvetica-Bold) — no font files, no external packages, so it
// works identically on Vercel edge-less Node and in local dev.
//
// ASCII SAFETY: the base-14 fonts use WinAnsi encoding, which has no ₹ glyph.
// All money is therefore rendered via formatMinorAscii() ("INR 1,234.00").
// Every string drawn is escaped for the PDF text operators; no user input
// can break out of the content stream.

import { formatMinorAscii } from "@/lib/billing/money"

type InvoicePdfData = {
  number: string
  issuedAt: Date
  dueAt: Date | null
  status: string
  institutionName: string
  billingAddress: string | null // JSON snapshot from Invoice.billingAddress
  gstin: string | null
  planCode: string
  planName: string
  billingInterval: string
  periodStart: Date
  periodEnd: Date
  baseAmountMinor: number
  discountMinor: number
  taxRateBps: number
  taxAmountMinor: number
  totalMinor: number
  currency: string
  paymentRef: string | null
  platformName?: string
  platformContact?: string | null
}

// A4 in PDF points
const W = 595.28
const H = 841.89
const M = 48 // margin

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")
}

function fmtDate(d: Date): string {
  return new Date(d).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "2-digit" })
}

/** Draw a (possibly long) address block with word wrap; returns the next y. */
function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ""
  for (const w of words) {
    if ((line + " " + w).trim().length > maxChars) {
      if (line) lines.push(line.trim())
      line = w
    } else {
      line = (line + " " + w).trim()
    }
  }
  if (line) lines.push(line.trim())
  return lines.slice(0, 8)
}

export function renderInvoicePdf(data: InvoicePdfData): Buffer {
  const ops: string[] = []
  const EMERALD = "0.05 0.47 0.36" // #0C785C-ish platform emerald
  const GREY = "0.42 0.45 0.44"
  const LIGHT = "0.95 0.96 0.95"

  const text = (
    x: number,
    y: number,
    size: number,
    str: string,
    opts: { bold?: boolean; grey?: boolean; alignRight?: boolean; width?: number } = {},
  ) => {
    const font = opts.bold ? "/F2" : "/F1"
    const color = opts.grey ? GREY : "0 0 0"
    let tx = x
    const s = esc(str)
    if (opts.alignRight && opts.width) {
      // approximate width: Helvetica avg char ~0.5em
      tx = x + (opts.width - s.length * size * 0.5)
    }
    ops.push(`BT ${color} rg ${font} ${size} Tf 1 0 0 1 ${tx.toFixed(2)} ${y.toFixed(2)} Tm (${s}) Tj ET`)
  }
  const line = (x1: number, y1: number, x2: number, y2: number, rgb = "0.85 0.87 0.86") =>
    ops.push(`${rgb} RG 0.8 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`)
  const band = (x: number, y: number, w: number, h: number, rgb: string) =>
    ops.push(`${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)

  // ---- header -------------------------------------------------------------
  band(M, H - M - 64, W - 2 * M, 64, EMERALD)
  text(M + 16, H - M - 28, 16, data.platformName || "EduCompass", { bold: true })
  // white header text
  ops.push(`BT 1 1 1 rg /F2 16 Tf 1 0 0 1 ${(M + 16).toFixed(2)} ${(H - M - 40).toFixed(2)} Tm (${esc(data.platformName || "EduCompass")}) Tj ET`)
  ops.push(`BT 1 1 1 rg /F1 10 Tf 1 0 0 1 ${(M + 16).toFixed(2)} ${(H - M - 54).toFixed(2)} Tm (Subscription invoice) Tj ET`)
  text(W - M - 130, H - M - 40, 10, `Status: ${data.status}`, { bold: true })

  // ---- institution + invoice meta -----------------------------------------
  let y = H - M - 100
  text(M, y, 9, "BILLED TO", { grey: true, bold: true })
  text(M, y - 14, 11, data.institutionName, { bold: true })
  let ay = y - 28
  if (data.billingAddress) {
    try {
      const addr = JSON.parse(data.billingAddress) as Record<string, string | null>
      const parts = [
        addr.addressLine1,
        addr.addressLine2,
        [addr.city, addr.state, addr.postalCode].filter(Boolean).join(" "),
        addr.country,
        addr.phone ? `Phone: ${addr.phone}` : null,
        addr.email ? `Email: ${addr.email}` : null,
      ].filter(Boolean) as string[]
      for (const p of parts) {
        text(M, ay, 9, p, { grey: true })
        ay -= 12
      }
    } catch {
      /* snapshot unreadable — skip */
    }
  }
  if (data.gstin) {
    text(M, ay, 9, `GSTIN: ${data.gstin}`, { grey: true })
    ay -= 12
  }

  const metaX = W - M - 190
  let my = y
  const metaRows: Array<[string, string]> = [
    ["Invoice number", data.number],
    ["Invoice date", fmtDate(data.issuedAt)],
    ["Due date", data.dueAt ? fmtDate(data.dueAt) : "—"],
    ["Billing period", `${fmtDate(data.periodStart)} - ${fmtDate(data.periodEnd)}`],
  ]
  for (const [k, v] of metaRows) {
    text(metaX, my, 9, k, { grey: true })
    text(metaX + 78, my, 9, v, { bold: true })
    my -= 14
  }

  // ---- line items table ------------------------------------------------------
  y = Math.min(ay, my) - 18
  band(M, y + 6, W - 2 * M, 24, LIGHT)
  text(M + 10, y + 13, 9, "DESCRIPTION", { bold: true })
  text(W - M - 190, y + 13, 9, "BILLING", { bold: true })
  text(W - M - 110, y + 13, 9, "AMOUNT", { bold: true })
  line(M, y + 4, W - M, y + 4)

  y -= 10
  const items: Array<[string, string, string]> = [
    [
      `${data.planName} (${data.planCode}) — subscription`,
      data.billingInterval === "ANNUAL" ? "Annual" : "Monthly",
      formatMinorAscii(data.baseAmountMinor, data.currency),
    ],
  ]
  if (data.discountMinor > 0) {
    items.push(["Manual discount", "—", `-${formatMinorAscii(data.discountMinor, data.currency)}`])
  }
  if (data.taxRateBps > 0 && data.taxAmountMinor > 0) {
    items.push([`Tax (GST ${(data.taxRateBps / 100).toFixed(2)}%)`, "—", formatMinorAscii(data.taxAmountMinor, data.currency)])
  }
  for (const [desc, interval, amount] of items) {
    y -= 18
    text(M + 10, y, 10, desc)
    text(W - M - 190, y, 10, interval, { grey: true })
    text(W - M - 110, y, 10, amount, { alignRight: true, width: 100 })
  }

  // ---- totals ------------------------------------------------------------------
  y -= 16
  line(W - M - 200, y + 24, W - M, y + 24)
  const totals: Array<[string, string]> = [
    ["Base amount", formatMinorAscii(data.baseAmountMinor, data.currency)],
    ...(data.discountMinor > 0 ? ([["Discount", `-${formatMinorAscii(data.discountMinor, data.currency)}`]] as Array<[string, string]>) : []),
    ...(data.taxRateBps > 0 && data.taxAmountMinor > 0
      ? ([[`Tax (${(data.taxRateBps / 100).toFixed(2)}%)`, formatMinorAscii(data.taxAmountMinor, data.currency)]] as Array<[string, string]>)
      : []),
    ["TOTAL", formatMinorAscii(data.totalMinor, data.currency)],
  ]
  for (let i = 0; i < totals.length; i++) {
    const [k, v] = totals[i]
    const isTotal = k === "TOTAL"
    y -= isTotal ? 22 : 16
    text(W - M - 200, y, isTotal ? 11 : 10, k, { bold: isTotal, grey: !isTotal })
    text(W - M - 110, y, isTotal ? 11 : 10, v, { bold: isTotal, alignRight: true, width: 100 })
  }

  if (data.paymentRef) {
    y -= 18
    text(W - M - 200, y, 9, `Payment reference: ${data.paymentRef}`, { grey: true })
  }

  // ---- footer --------------------------------------------------------------------
  const footerY = M + 24
  line(M, footerY + 14, W - M, footerY + 14)
  text(
    M,
    footerY,
    8,
    `${data.platformName || "EduCompass"}${data.platformContact ? ` — ${data.platformContact}` : ""} · This invoice was generated automatically by the EduCompass billing system.`,
    { grey: true },
  )

  const content = ops.join("\n")

  // ---- assemble the PDF objects --------------------------------------------------
  const objects: string[] = []
  const push = (body: string) => objects.push(body)

  push(`<< /Type /Catalog /Pages 2 0 R >>`) // 1
  push(`<< /Type /Pages /Kids [3 0 R] /Count 1 >>`) // 2
  push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] ` +
      `/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
  ) // 3
  push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`) // 4
  push(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`) // 5
  push(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`) // 6

  let pdf = "%PDF-1.4\n"
  const offsets: number[] = []
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, "latin1"))
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`
  }
  const xrefPos = Buffer.byteLength(pdf, "latin1")
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`

  return Buffer.from(pdf, "latin1")
}
