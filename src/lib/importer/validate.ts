// ============================================================================
// PHASE 9 (WP-8) — Institution-scoped bulk import: row validation + duplicate
// policy
// ============================================================================
// Two layers, kept separate on purpose:
//
//   1. PURE row validation (validateRows) — required fields, email format,
//      phone shape, password policy, length caps, and WITHIN-FILE duplicate
//      emails. No database access (same collect-don't-abort style as
//      src/lib/crm/csv.ts validateLeadImportCsv: every problem is recorded
//      with row + field + message and the caller decides what to do).
//
//   2. DATABASE classification (classifyAgainstDb) — how each row relates to
//      accounts/memberships that already exist:
//        "create"           — email is brand new platform-wide
//        "duplicate"        — email already holds a membership in THIS
//                             institution with the SAME role -> skipped
//        "role_conflict"    — email already holds a DIFFERENT-role membership
//                             in THIS institution -> skipped (role changes go
//                             through user management, not a spreadsheet)
//        "exists_elsewhere" — email belongs to an EXISTING platform account
//                             with no membership here -> skipped for SECURITY.
//                             We never claim, merge with, or link a foreign
//                             account; the row is skipped with an honest note.
//
// Row numbering: `row` is the 1-based DATA row (header excluded) — stable
// across preview / run / recovery, and the same number used in errorReport.
// Passwords are never copied into errors, previews or the error report.
// ============================================================================

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import {
  IMPORT_ENTITY_COLUMNS,
  normalizeHeaderKey,
  parseColumnLetter,
  ENTITY_TENANT_ROLE,
  type ImportEntityType,
} from "./entity-schemas"

export type ImportErrorKind = "validation" | "duplicate" | "security" | "link" | "system"

export type RowError = {
  row: number
  field: string
  message: string
  kind: ImportErrorKind
  email?: string
}

export type MappedRow = {
  row: number
  values: Record<string, string>
}

export type ParsedEntityRow = {
  row: number
  /** Normalised per-field values (emails lowercased, phone digits-only). */
  values: Record<string, string>
  /** Lowercase email — required on every entity (login identity). */
  email: string
}

export type RowValidation = {
  rows: ParsedEntityRow[]
  errors: RowError[]
}

// ---- mapping application -----------------------------------------------------

/**
 * Apply an explicit mapping to the data grid. Unmapped fields come through as
 * "" so the per-row validation reports them honestly. Columns beyond the
 * grid width yield "" (the mapping validator already caps letters at
 * IMPORT_MAX_COLUMNS; row validation surfaces empty required values).
 */
export function mapRows(
  entityType: ImportEntityType,
  headers: string[],
  dataRows: string[][],
  mapping: Record<string, { column: string }>,
): MappedRow[] {
  const catalogue = IMPORT_ENTITY_COLUMNS[entityType]
  const indexByField = new Map<string, number>()
  for (const col of catalogue) {
    const m = mapping[col.field]
    if (!m) continue
    const idx = parseColumnLetter(m.column)
    if (idx === null) continue
    indexByField.set(col.field, idx)
  }
  return dataRows.map((cells, i) => {
    const values: Record<string, string> = {}
    for (const col of catalogue) {
      const idx = indexByField.get(col.field)
      const raw = idx !== undefined && idx < cells.length ? cells[idx] ?? "" : ""
      values[col.field] = raw.toString().trim()
    }
    return { row: i + 1, values }
  })
}

/** True when a required catalogue field has no column in the mapping. */
export function missingRequiredMappingFields(
  entityType: ImportEntityType,
  mapping: Record<string, { column: string }>,
): string[] {
  return IMPORT_ENTITY_COLUMNS[entityType]
    .filter((c) => c.required && !mapping[c.field])
    .map((c) => c.field)
}

// ---- value normalisation (mirrors src/lib/crm/csv.ts) ---------------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Keep digits only; strip 91-prefix (12-digit) / trunk zero (11-digit). */
export function normalizeImportPhone(raw: string): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D+/g, "")
  if (!digits) return null
  let v = digits
  if (v.length === 12 && v.startsWith("91")) v = v.slice(2)
  if (v.length === 11 && v.startsWith("0")) v = v.slice(1)
  if (v.length < 7 || v.length > 15) return null
  return v
}

// ---- pure validation -------------------------------------------------------------

const PASSWORD_MIN = 8 // platform standard (signup, Phase 8 hardening)

/**
 * Validate every mapped row (pure — no DB). Collects errors; valid rows are
 * returned normalised. In-file duplicate emails are errors (crm/csv.ts style):
 * the SECOND occurrence fails, the first is kept.
 */
export function validateRows(entityType: ImportEntityType, mapped: MappedRow[]): RowValidation {
  const catalogue = IMPORT_ENTITY_COLUMNS[entityType]
  const errors: RowError[] = []
  const rows: ParsedEntityRow[] = []
  const seenEmails = new Set<string>()

  for (const m of mapped) {
    const v = m.values
    const rowErrors: RowError[] = []
    const addError = (field: string, message: string, kind: ImportErrorKind = "validation") => {
      rowErrors.push({ row: m.row, field, message, kind })
    }

    // ---- required ----
    for (const col of catalogue) {
      if (!col.required) continue
      if (!v[col.field]) {
        addError(col.field, `${col.label} is required`)
      }
    }

    // ---- per-type checks ----
    const email = (v.email || "").toLowerCase()
    if (email && !EMAIL_RE.test(email)) {
      addError("email", `Invalid email address: "${v.email.slice(0, 60)}"`)
    }

    let phone: string | null = null
    if (v.phone) {
      phone = normalizeImportPhone(v.phone)
      if (!phone) addError("phone", `Invalid phone number: "${v.phone.slice(0, 30)}"`)
    }

    if (v.password) {
      if (v.password.length < PASSWORD_MIN) {
        addError("password", `Password must be at least ${PASSWORD_MIN} characters (leave the column empty to auto-generate a 12-character password)`)
      } else if (v.password.length > 128) {
        addError("password", "Password too long (max 128 characters)")
      }
    }

    // ---- length caps on text fields ----
    for (const col of catalogue) {
      if (col.type === "password") continue
      const value = v[col.field]
      if (value && value.length > col.maxLength) {
        addError(col.field, `${col.label} too long (max ${col.maxLength} characters)`)
      }
    }

    // email-format enforcement where the field type says email
    if (v.studentEmail && !EMAIL_RE.test(v.studentEmail.toLowerCase())) {
      addError("studentEmail", `Invalid email address: "${v.studentEmail.slice(0, 60)}"`)
    }

    // NOTE: parentEmail (STUDENT entity) is deliberately NOT format-checked —
    // StudentProfile.parentEmail is free text by schema.

    // ---- within-file duplicate emails ----
    // Kind "validation" (data problem — the row could never be imported);
    // kind "duplicate" is reserved for the DATABASE skip policy (row was
    // valid but the person already exists in this institution).
    if (email && EMAIL_RE.test(email) && !rowErrors.some((e) => e.field === "email")) {
      if (seenEmails.has(email)) {
        addError("email", `Duplicate email within the file: ${email}`)
      } else {
        seenEmails.add(email)
      }
    }

    if (rowErrors.length > 0) {
      errors.push(...rowErrors)
      continue
    }

    const values: Record<string, string> = { ...v }
    values.email = email
    if (phone) values.phone = phone
    if (values.studentEmail) values.studentEmail = values.studentEmail.toLowerCase()
    rows.push({ row: m.row, values, email })
  }

  return { rows, errors }
}

// ---- preview (parse endpoint) ---------------------------------------------------

export type PreviewRow = {
  row: number
  /** Field values; the password value is NEVER included (hasPassword only). */
  values: Record<string, string>
  hasPassword: boolean
  errors: Array<{ field: string; message: string }>
}

/**
 * Validate a mapping against the first `limit` data rows for the parse-time
 * preview. PURE validation only — duplicate/security policy against the
 * database runs when the job is created (stated honestly in the response).
 */
export function buildPreviewRows(
  entityType: ImportEntityType,
  headers: string[],
  dataRows: string[][],
  mapping: Record<string, { column: string }>,
  limit = 8,
): PreviewRow[] {
  const mapped = mapRows(entityType, headers, dataRows, mapping)
  const validation = validateRows(entityType, mapped.slice(0, limit))
  const errorsByRow = new Map<number, Array<{ field: string; message: string }>>()
  for (const e of validation.errors) {
    const list = errorsByRow.get(e.row) ?? []
    list.push({ field: e.field, message: e.message })
    errorsByRow.set(e.row, list)
  }
  const preview: PreviewRow[] = []
  for (const row of validation.rows) {
    const { password: _pw, ...safeValues } = row.values
    void _pw
    preview.push({
      row: row.row,
      values: safeValues,
      hasPassword: Boolean(mapped[row.row - 1]?.values.password),
      errors: errorsByRow.get(row.row) ?? [],
    })
  }
  // Rows that failed validation entirely are still shown (with reasons) so
  // the operator can fix the file before creating a job.
  const validRows = new Set(validation.rows.map((r) => r.row))
  for (const m of mapped.slice(0, limit)) {
    if (validRows.has(m.row)) continue
    const { password: _pw, ...safeValues } = m.values
    void _pw
    preview.push({
      row: m.row,
      values: safeValues,
      hasPassword: Boolean(m.values.password),
      errors: (errorsByRow.get(m.row) ?? []).filter(
        // dedupe: validateRows may report the same problem twice for skipped rows
        (e, i, arr) => arr.findIndex((x) => x.field === e.field && x.message === e.message) === i,
      ),
    })
  }
  return preview.sort((a, b) => a.row - b.row)
}

// ---- database classification ------------------------------------------------------

export type RowClassification = {
  status: "create" | "duplicate" | "role_conflict" | "exists_elsewhere"
  existingRoleKey?: string
  membershipStatus?: string
}

/**
 * Classify valid rows against existing accounts/memberships — the duplicate +
 * security policy. One row per email; batched queries (SQLite variable limit
 * respected). `security` skips never mutate or link anything.
 */
export async function classifyAgainstDb(
  entityType: ImportEntityType,
  institutionId: string,
  rows: ParsedEntityRow[],
  dbc: Prisma.TransactionClient = db,
): Promise<Map<number, RowClassification>> {
  const out = new Map<number, RowClassification>()
  if (rows.length === 0) return out

  const emails = Array.from(new Set(rows.map((r) => r.email)))
  const usersByEmail = new Map<string, { id: string; email: string }>()
  for (let i = 0; i < emails.length; i += 500) {
    const chunk = emails.slice(i, i + 500)
    const found = await dbc.user.findMany({
      where: { email: { in: chunk } },
      select: { id: true, email: true },
    })
    for (const u of found) usersByEmail.set(u.email.toLowerCase(), u)
  }

  const memberUserIds = Array.from(usersByEmail.values()).map((u) => u.id)
  const membershipsByUser = new Map<string, { roleKey: string; status: string }>()
  for (let i = 0; i < memberUserIds.length; i += 500) {
    const chunk = memberUserIds.slice(i, i + 500)
    const ms = await dbc.tenantMembership.findMany({
      where: { institutionId, userId: { in: chunk } },
      select: { userId: true, roleKey: true, status: true },
    })
    for (const m of ms) membershipsByUser.set(m.userId, { roleKey: m.roleKey, status: m.status })
  }

  const targetRole = ENTITY_TENANT_ROLE[entityType]
  for (const row of rows) {
    const user = usersByEmail.get(row.email)
    if (!user) {
      out.set(row.row, { status: "create" })
      continue
    }
    const membership = membershipsByUser.get(user.id)
    if (!membership) {
      // Existing platform account with NO membership here — never claimed.
      out.set(row.row, { status: "exists_elsewhere" })
      continue
    }
    if (membership.roleKey === targetRole && membership.status === "ACTIVE") {
      out.set(row.row, { status: "duplicate", existingRoleKey: membership.roleKey, membershipStatus: membership.status })
      continue
    }
    out.set(row.row, {
      status: "role_conflict",
      existingRoleKey: membership.roleKey,
      membershipStatus: membership.status,
    })
  }
  return out
}

/** Human message for a classification — used by preview AND the error report. */
export function classificationMessage(
  entityType: ImportEntityType,
  c: RowClassification,
): { field: string; message: string; kind: ImportErrorKind } {
  const role = ENTITY_TENANT_ROLE[entityType]
  switch (c.status) {
    case "duplicate":
      return {
        field: "email",
        message: `Already a ${c.existingRoleKey} member of this institution — skipped (duplicate in institution)`,
        kind: "duplicate",
      }
    case "role_conflict":
      return {
        field: "email",
        message: `Already a member of this institution as ${c.existingRoleKey} (membership ${c.membershipStatus}) — cannot import as ${role}; change roles in user management`,
        kind: "duplicate",
      }
    case "exists_elsewhere":
      return {
        field: "email",
        message: "Email belongs to an existing platform account outside your institution — skipped (security): imports never claim or link foreign accounts",
        kind: "security",
      }
    default:
      return { field: "email", message: "", kind: "validation" }
  }
}

// re-export for callers that only import validate.ts
export { normalizeHeaderKey }
