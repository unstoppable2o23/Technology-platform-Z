// ============================================================================
// PHASE 5 — Money helpers (integer minor units only)
// ============================================================================
// Every monetary value in the billing system is an INTEGER in minor units
// (paise for INR, cents for USD). Floating point and decimal strings are
// NEVER used for stored amounts — this module is the single place where
// minor units are converted for humans and parsed from user input.

/** Currency display symbols (PDF-safe — see invoice-pdf.ts note on ₹). */
const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
}

export function currencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? currency.toUpperCase()
}

/** "123450" paise + INR -> "₹1,234.50" */
export function formatMinor(amountMinor: number, currency = "INR"): string {
  const sign = amountMinor < 0 ? "-" : ""
  const abs = Math.abs(Math.round(amountMinor))
  const major = Math.floor(abs / 100)
  const minor = abs % 100
  return `${sign}${currencySymbol(currency)}${major.toLocaleString("en-IN")}.${String(minor).padStart(2, "0")}`
}

/** "123450" paise + INR -> "INR 1,234.50" (ASCII-safe, for PDFs) */
export function formatMinorAscii(amountMinor: number, currency = "INR"): string {
  const sign = amountMinor < 0 ? "-" : ""
  const abs = Math.abs(Math.round(amountMinor))
  const major = Math.floor(abs / 100)
  const minor = abs % 100
  return `${sign}${currency.toUpperCase()} ${major.toLocaleString("en-IN")}.${String(minor).padStart(2, "0")}`
}

/**
 * Parse a human-entered major-unit price ("1499", "1,499.50", "₹1499")
 * into integer minor units. Returns null when the input is not a valid,
 * non-negative price (never silently coerces).
 */
export function parseMajorToMinor(input: unknown): number | null {
  if (typeof input === "number" && Number.isFinite(input)) {
    if (input < 0) return null
    return Math.round(input * 100)
  }
  if (typeof input !== "string") return null
  const cleaned = input.replace(/[₹$€£,\s]/g, "")
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

/** Basis-point rate application on minor units with banker-safe rounding. */
export function applyRateBps(amountMinor: number, rateBps: number): number {
  if (rateBps === 0) return 0
  return Math.round((amountMinor * rateBps) / 10_000)
}

/** Apply a whole-percent discount; rounds to the nearest minor unit. */
export function applyDiscountPercent(amountMinor: number, discountPercent: number): number {
  if (discountPercent <= 0) return 0
  const pct = Math.min(100, Math.max(0, Math.round(discountPercent)))
  return Math.round((amountMinor * pct) / 100)
}
