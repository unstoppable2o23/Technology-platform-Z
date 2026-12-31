// ============================================================================
// PHASE 6 — Safe CSV utilities (RFC 4180 parser + serialiser + validation)
// ============================================================================
// Hand-rolled parser (no new dependency): handles quoted fields, escaped
// quotes, embedded commas/newlines and CRLF. Import rows are validated
// server-side before anything touches the database.
// ============================================================================

import { CRM_LEAD_SOURCES, CRM_IMPORT_MAX_ROWS } from "@/lib/crm/constants"

/** Parse a CSV document into rows of fields. Throws on obviously broken input. */
export function parseCsv(input: string): string[][] {
  if (typeof input !== "string") throw new Error("CSV payload must be text")
  if (input.length > 2_000_000) throw new Error("CSV too large (max 2 MB)")

  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false
  let i = 0

  const pushField = () => {
    row.push(field)
    field = ""
  }
  const pushRow = () => {
    // ignore fully-empty trailing lines
    if (row.length === 1 && row[0].trim() === "") {
      row = []
      return
    }
    rows.push(row)
    row = []
  }

  while (i < input.length) {
    const ch = input[i]
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i += 1
        continue
      }
      field += ch
      i += 1
      continue
    }
    if (ch === '"') {
      inQuotes = true
      i += 1
      continue
    }
    if (ch === ",") {
      pushField()
      i += 1
      continue
    }
    if (ch === "\r") {
      if (input[i + 1] === "\n") i += 1
      pushField()
      pushRow()
      i += 1
      continue
    }
    if (ch === "\n") {
      pushField()
      pushRow()
      i += 1
      continue
    }
    field += ch
    i += 1
  }
  // final field/row (no trailing newline)
  if (field.length > 0 || row.length > 0) {
    pushField()
    pushRow()
  }
  if (inQuotes) throw new Error("Malformed CSV: unclosed quote")

  return rows
}

/** Serialise rows into RFC-4180 CSV (quotes when needed). */
export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v)
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.map(esc).join(",")]
  for (const r of rows) lines.push(r.map(esc).join(","))
  return lines.join("\r\n") + "\r\n"
}

// ---- Lead import validation --------------------------------------------------

export type LeadImportRow = {
  rowNum: number
  fullName: string
  email: string | null
  phone: string | null
  source: string
  stage: string
  notes: string | null
}

export type LeadImportRowError = {
  rowNum: number
  field: string
  message: string
}

export type ParsedLeadImport = {
  rows: LeadImportRow[]
  errors: LeadImportRowError[]
  headers: string[]
}

/** Lowercase + trim an email; null when absent/invalid. */
export function normalizeEmail(raw: string | undefined | null): string | null {
  if (!raw) return null
  const v = raw.trim().toLowerCase()
  if (!v) return null
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : null
}

/** Keep digits only (drop spaces, dashes, +91-style prefixes → 10-15 digits). */
export function normalizePhone(raw: string | undefined | null): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D+/g, "")
  if (!digits) return null
  // strip a leading country code 91 for 12-digit Indian mobiles (keep 10),
  // and a leading trunk zero for 11-digit inputs
  let v = digits
  if (v.length === 12 && v.startsWith("91")) v = v.slice(2)
  if (v.length === 11 && v.startsWith("0")) v = v.slice(1)
  if (v.length < 7 || v.length > 15) return null
  return v
}

const IMPORT_HEADER_ALIASES: Record<string, string> = {
  full_name: "fullName",
  fullname: "fullName",
  name: "fullName",
  email: "email",
  "e-mail": "email",
  phone: "phone",
  mobile: "phone",
  contact: "phone",
  source: "source",
  stage: "stage",
  notes: "notes",
  note: "notes",
}

/**
 * Validate the CSV for lead import. Every problem is COLLECTED (row +
 * field + message) — the caller decides whether to proceed with the valid
 * subset. Row cap enforced (CRM_IMPORT_MAX_ROWS).
 */
export function validateLeadImportCsv(csv: string): ParsedLeadImport {
  const parsed = parseCsv(csv)
  if (parsed.length === 0) throw new Error("CSV is empty")

  const headerRow = parsed[0].map((h) => h.trim().toLowerCase())
  const col = new Map<string, number>()
  headerRow.forEach((h, idx) => {
    const canonical = IMPORT_HEADER_ALIASES[h]
    if (canonical && !col.has(canonical)) col.set(canonical, idx)
  })

  const errors: LeadImportRowError[] = []
  if (!col.has("fullName")) {
    errors.push({ rowNum: 1, field: "header", message: 'CSV must include a "full_name" (or "name") column' })
    return { rows: [], errors, headers: headerRow }
  }
  if (!col.has("email") && !col.has("phone")) {
    errors.push({
      rowNum: 1,
      field: "header",
      message: 'CSV must include an "email" and/or "phone" column so enquiries can be reached',
    })
    return { rows: [], errors, headers: headerRow }
  }

  const body = parsed.slice(1)
  if (body.length > CRM_IMPORT_MAX_ROWS) {
    throw new Error(`CSV exceeds the import limit of ${CRM_IMPORT_MAX_ROWS} rows per file`)
  }

  const rows: LeadImportRow[] = []
  const seenEmails = new Set<string>()
  const seenPhones = new Set<string>()

  for (let r = 0; r < body.length; r++) {
    const rowNum = r + 2 // 1-based incl. header
    const cells = body[r]
    const get = (name: string) => (col.has(name) ? (cells[col.get(name)!] ?? "").trim() : "")

    const fullNameRaw = get("fullName")
    if (!fullNameRaw) {
      errors.push({ rowNum, field: "full_name", message: "Full name is required" })
      continue
    }
    if (fullNameRaw.length > 120) {
      errors.push({ rowNum, field: "full_name", message: "Full name too long (max 120 chars)" })
      continue
    }

    const email = normalizeEmail(get("email"))
    const emailRaw = get("email")
    if (emailRaw && !email) {
      errors.push({ rowNum, field: "email", message: `Invalid email address: "${emailRaw.slice(0, 60)}"` })
      continue
    }

    const phone = normalizePhone(get("phone"))
    const phoneRaw = get("phone")
    if (phoneRaw && !phone) {
      errors.push({ rowNum, field: "phone", message: `Invalid phone number: "${phoneRaw.slice(0, 30)}"` })
      continue
    }
    if (!email && !phone) {
      errors.push({ rowNum, field: "email/phone", message: "At least one of email or phone is required" })
      continue
    }

    // in-file duplicate detection (exact email / phone)
    if (email && seenEmails.has(email)) {
      errors.push({ rowNum, field: "email", message: `Duplicate email within the file: ${email}` })
      continue
    }
    if (phone && seenPhones.has(phone)) {
      errors.push({ rowNum, field: "phone", message: `Duplicate phone within the file: ${phone}` })
      continue
    }
    if (email) seenEmails.add(email)
    if (phone) seenPhones.add(phone)

    const sourceRaw = get("source").toUpperCase()
    let source = "MANUAL_ENTRY"
    if (sourceRaw) {
      if ((CRM_LEAD_SOURCES as readonly string[]).includes(sourceRaw)) {
        source = sourceRaw
      } else {
        errors.push({
          rowNum,
          field: "source",
          message: `Unknown source "${sourceRaw}" — use one of: ${CRM_LEAD_SOURCES.join(", ")}`,
        })
        continue
      }
    }

    const notes = get("notes") || null

    rows.push({
      rowNum,
      fullName: fullNameRaw,
      email,
      phone,
      source,
      stage: "NEW_ENQUIRY",
      notes,
    })
  }

  return { rows, errors, headers: headerRow }
}
