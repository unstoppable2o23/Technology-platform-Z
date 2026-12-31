// ============================================================================
// PHASE 9 (WP-8) — Institution-scoped bulk import: file parsing (CSV + XLSX)
// ============================================================================
// Turns an uploaded file into a grid of strings, enforcing the import limits
// with honest, specific errors. CSV parsing MIRRORS the RFC-4180 state
// machine of src/lib/crm/csv.ts (quoted fields, escaped quotes, embedded
// commas/newlines, CRLF, fully-empty trailing lines ignored) — only the
// limits differ, because entity imports accept bigger files than lead imports.
//
// LIMITS (all three produce honest errors, never silent truncation):
//   IMPORT_MAX_FILE_BYTES = 5 MB   — checked on the raw bytes BEFORE decoding
//   IMPORT_MAX_ROWS      = 2000    — data rows (header row excluded)
//   IMPORT_MAX_COLUMNS   = 64      — header cells per row
//
// XLSX: the FIRST worksheet only; cells are read as formatted strings
// (raw:false, so dates come out as displayed in the spreadsheet). Because
// real exports often carry title/junk rows above the header, the header row
// is DETECTED (see detectHeaderRow): within the first 8 non-empty rows we
// pick the first row that (a) has at least 2 non-empty cells and (b) matches
// at least one known alias of the entity's catalogue; if none matches we fall
// back to the first row with >= 2 non-empty cells and say so honestly.
// ============================================================================

import * as XLSX from "xlsx"

export const IMPORT_MAX_FILE_BYTES = 5 * 1024 * 1024 // 5 MB
export const IMPORT_MAX_ROWS = 2000
export const IMPORT_MAX_COLUMNS = 64

export const IMPORT_FORMATS = ["CSV", "XLSX"] as const
export type ImportFormat = (typeof IMPORT_FORMATS)[number]

export function isImportFormat(value: unknown): value is ImportFormat {
  return typeof value === "string" && (IMPORT_FORMATS as readonly string[]).includes(value)
}

export class ImportError extends Error {
  status: number
  code: string
  constructor(message: string, code: string, status = 422) {
    super(message)
    this.code = code
    this.status = status
  }
}

export type ParsedGrid = {
  /** Raw grid (header row(s) included) — used for preview rendering. */
  rows: string[][]
  /** Index (into rows) of the detected header row. */
  headerRowIndex: number
  /** Trimmed, non-empty-normalised header labels. */
  headers: string[]
  /** Data rows AFTER the header row. */
  dataRows: string[][]
  /** Honest note about how the header was found (shown in the UI). */
  headerDetection: "first-row" | "detected" | "fallback"
}

// ---- CSV (mirrors src/lib/crm/csv.ts parseCsv) -------------------------------

/**
 * RFC-4180 parser — same algorithm as crm/csv.ts: quoted fields, "" escapes,
 * embedded commas/newlines, CRLF and LF, fully-empty trailing lines ignored,
 * unclosed quote = hard error. Size/limits are import-specific.
 */
export function parseCsvGrid(input: string): string[][] {
  if (typeof input !== "string") throw new ImportError("CSV payload must be text", "INVALID_CSV")
  if (input.length > IMPORT_MAX_FILE_BYTES) {
    throw new ImportError(
      `CSV exceeds the import file limit of ${Math.floor(IMPORT_MAX_FILE_BYTES / (1024 * 1024))} MB`,
      "FILE_TOO_LARGE",
      413,
    )
  }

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
    // ignore fully-empty trailing lines (same behaviour as crm/csv.ts)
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
  if (inQuotes) throw new ImportError("Malformed CSV: unclosed quote", "MALFORMED_CSV")

  return rows
}

// ---- XLSX ---------------------------------------------------------------------

function xlsxGrid(buffer: Buffer): string[][] {
  let wb: XLSX.WorkBook
  try {
    wb = XLSX.read(buffer, { type: "buffer" })
  } catch {
    throw new ImportError("Could not read the workbook — is it a valid .xlsx file?", "INVALID_XLSX")
  }
  const firstSheetName = wb.SheetNames[0]
  if (!firstSheetName) throw new ImportError("The workbook has no sheets", "INVALID_XLSX")
  const sheet = wb.Sheets[firstSheetName]
  if (!sheet) throw new ImportError("The first worksheet could not be read", "INVALID_XLSX")
  // raw:false -> formatted strings (dates as displayed); defval:"" -> no holes.
  const grid = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: "" })
  return grid.map((r) => (Array.isArray(r) ? r.map((c) => (c === null || c === undefined ? "" : String(c))) : []))
}

// ---- Header-row detection ------------------------------------------------------

function nonEmptyCells(row: string[]): number {
  return row.filter((c) => (c ?? "").toString().trim() !== "").length
}

/**
 * Choose the header row inside `rows`. `aliasUniverse` is the set of
 * normalised aliases (entity catalogue) used to recognise a real header.
 * - CSV files: crm/csv.ts treats row 0 as the header — we keep that contract
 *   (rows above the first non-empty row simply do not exist in CSV).
 * - XLSX: scan the first 8 non-empty rows for an alias hit; fall back to the
 *   first row with >= 2 non-empty cells and report the fallback honestly.
 */
export function detectHeaderRow(
  rows: string[][],
  aliasUniverse: Set<string>,
  format: ImportFormat,
): { headerRowIndex: number; headerDetection: ParsedGrid["headerDetection"] } {
  const firstNonEmpty = rows.findIndex((r) => nonEmptyCells(r) > 0)
  if (firstNonEmpty === -1) return { headerRowIndex: -1, headerDetection: "first-row" }

  if (format === "CSV") return { headerRowIndex: firstNonEmpty, headerDetection: "first-row" }

  // XLSX: scan the first 8 non-empty rows for an alias hit.
  let scanned = 0
  for (let i = firstNonEmpty; i < rows.length && scanned < 8; i++, scanned++) {
    const row = rows[i]
    if (nonEmptyCells(row) < 2) continue
    const hits = row.some((cell) => aliasUniverse.has((cell ?? "").toString().trim().toLowerCase().replace(/[^a-z0-9]/g, "")))
    if (hits) return { headerRowIndex: i, headerDetection: "detected" }
  }
  // Fallback: first row with at least 2 non-empty cells (honest: reported as "fallback").
  for (let i = firstNonEmpty; i < rows.length; i++) {
    if (nonEmptyCells(rows[i]) >= 2) return { headerRowIndex: i, headerDetection: "fallback" }
  }
  return { headerRowIndex: firstNonEmpty, headerDetection: "first-row" }
}

// ---- Main entry -----------------------------------------------------------------

/**
 * Parse an uploaded file into a grid + detected header. Enforces every limit
 * with an honest error before anything else happens.
 */
export function parseImportFile(
  bytes: Buffer,
  format: ImportFormat,
  aliasUniverse: Set<string>,
): ParsedGrid {
  if (!bytes || bytes.byteLength === 0) {
    throw new ImportError("The uploaded file is empty", "EMPTY_FILE")
  }
  if (bytes.byteLength > IMPORT_MAX_FILE_BYTES) {
    throw new ImportError(
      `File exceeds the import limit of ${Math.floor(IMPORT_MAX_FILE_BYTES / (1024 * 1024))} MB (got ${(bytes.byteLength / (1024 * 1024)).toFixed(1)} MB)`,
      "FILE_TOO_LARGE",
      413,
    )
  }

  const grid = format === "CSV" ? parseCsvGrid(bytes.toString("utf8")) : xlsxGrid(bytes)
  if (grid.length === 0) throw new ImportError("The file contains no rows", "EMPTY_FILE")

  const { headerRowIndex, headerDetection } = detectHeaderRow(grid, aliasUniverse, format)
  if (headerRowIndex < 0) throw new ImportError("The file contains no rows", "EMPTY_FILE")

  const headerRaw = grid[headerRowIndex] ?? []
  const headers = headerRaw.map((h) => (h ?? "").toString().trim())
  const nonEmptyHeaders = headers.filter((h) => h !== "").length
  if (nonEmptyHeaders === 0) {
    throw new ImportError("The header row has no column names", "EMPTY_HEADER")
  }
  if (headers.length > IMPORT_MAX_COLUMNS) {
    throw new ImportError(
      `The file has ${headers.length} columns — the import limit is ${IMPORT_MAX_COLUMNS}. Remove extra columns and retry.`,
      "TOO_MANY_COLUMNS",
    )
  }

  const dataRows = grid
    .slice(headerRowIndex + 1)
    .map((r) => {
      // pad/truncate to the header width so column letters stay stable
      const row = r.slice(0, headers.length)
      while (row.length < headers.length) row.push("")
      return row
    })
    // drop fully-empty rows (spreadsheet exports often trail blank rows)
    .filter((r) => r.some((c) => (c ?? "").toString().trim() !== ""))

  if (dataRows.length > IMPORT_MAX_ROWS) {
    throw new ImportError(
      `The file has ${dataRows.length} data rows — the import limit is ${IMPORT_MAX_ROWS} rows per file.`,
      "TOO_MANY_ROWS",
      413,
    )
  }

  return { rows: grid, headerRowIndex, headers, dataRows, headerDetection }
}

/**
 * Serialise a parsed dataset back to RFC-4180 CSV — the storage format for a
 * job's dataset (format-agnostic: an XLSX upload is persisted as CSV so the
 * runner needs exactly one reader). Same escaping rules as crm/csv.ts toCsv.
 */
export function datasetToCsv(headers: string[], dataRows: string[][]): Buffer {
  const esc = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const lines = [headers.map(esc).join(",")]
  for (const r of dataRows) lines.push(r.map(esc).join(","))
  return Buffer.from(lines.join("\r\n") + "\r\n", "utf8")
}
