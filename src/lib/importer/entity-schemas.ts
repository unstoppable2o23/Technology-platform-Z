// ============================================================================
// PHASE 9 (WP-8) — Institution-scoped bulk import: per-entity column catalogue
// ============================================================================
// Single source of truth for WHAT can be imported for each entity type
// (STUDENT | COUNSELLOR | TEACHER | PARENT), which spreadsheet columns map to
// which target fields, and how free-text headers ("E-Mail ID", "Full Name",
// "Mobile No.") are recognised as canonical fields through alias matching.
//
// HONEST SCHEMA NOTES (verified against prisma/schema.prisma):
//   - StudentProfile has NO `section` / `rollNumber` columns. They are
//     deliberately NOT in this catalogue — mapping them is an unknown-field
//     error (ImportValidationError -> HTTP 422). Do not "creatively" map
//     them into unrelated columns.
//   - `className` maps to StudentProfile.currentGrade (the real grade field,
//     e.g. "10th", "UG").
//   - `parentEmail` is FREE TEXT on StudentProfile.parentEmail. It does NOT
//     create a parent account and does NOT create a ParentStudentLink. The
//     ONLY sanctioned linking path is the PARENT entity's `studentEmail`
//     column, which goes through the existing inviteParent() lifecycle in
//     src/lib/crm/parents.ts (PENDING_INVITE + single-use token).
//   - TEACHER has no profile model: an import creates User + ACTIVE TEACHER
//     TenantMembership ONLY. Nothing else is invented.
//
// Alias matching: headers and aliases are both normalised by
// normalizeHeaderKey() (lowercase, strip every non [a-z0-9] character), so
// "E-Mail ID" -> "emailid", "Full Name" -> "fullname". First matching header
// wins per field (left-to-right spreadsheet order).
// ============================================================================

import { IMPORT_MAX_COLUMNS } from "./parse"

export const IMPORT_ENTITY_TYPES = ["STUDENT", "COUNSELLOR", "TEACHER", "PARENT"] as const
export type ImportEntityType = (typeof IMPORT_ENTITY_TYPES)[number]

export function isImportEntityType(value: unknown): value is ImportEntityType {
  return typeof value === "string" && (IMPORT_ENTITY_TYPES as readonly string[]).includes(value)
}

export const IMPORT_ENTITY_TYPE_LABELS: Record<ImportEntityType, string> = {
  STUDENT: "Students",
  COUNSELLOR: "Counsellors",
  TEACHER: "Teachers",
  PARENT: "Parents",
}

export type ImportColumnType = "text" | "email" | "phone" | "password"

/**
 * One importable column.
 *  field   — canonical mapping key (what the API/DB store in columnMapping)
 *  target  — honest documentation of where the value lands
 *  aliases — human header spellings; compared punctuation-stripped lowercase
 */
export type ImportColumn = {
  field: string
  label: string
  required: boolean
  type: ImportColumnType
  aliases: string[]
  example: string
  target: string
  maxLength: number
}

const STUDENT_COLUMNS: ImportColumn[] = [
  { field: "fullName", label: "Full name", required: true, type: "text", aliases: ["full name", "fullname", "name", "student name", "student"], example: "Aarav Sharma", target: "User.name", maxLength: 120 },
  { field: "email", label: "Email", required: true, type: "email", aliases: ["email", "e-mail", "e mail", "email id", "e-mail id", "mail id", "email address", "mail"], example: "aarav@example.com", target: "User.email (platform-unique, login)", maxLength: 320 },
  { field: "password", label: "Password", required: false, type: "password", aliases: ["password", "pass", "pwd", "login password"], example: "(empty = generated 12-char)", target: "User.password (hashed; raw value returned ONCE in the run response)", maxLength: 128 },
  { field: "phone", label: "Phone", required: false, type: "phone", aliases: ["phone", "phone number", "phone no", "mobile", "mobile number", "mobile no", "contact", "contact number", "contact no", "tel", "telephone"], example: "+91 98765 43210", target: "User.phone", maxLength: 30 },
  { field: "parentEmail", label: "Parent email (record only)", required: false, type: "text", aliases: ["parent email", "parentemail", "parents email", "guardian email", "parent mail"], example: "parent@example.com", target: "StudentProfile.parentEmail — free text record; does NOT create a parent account or a link", maxLength: 120 },
  { field: "className", label: "Class / grade", required: false, type: "text", aliases: ["class", "class name", "grade", "current grade", "standard"], example: "10th", target: "StudentProfile.currentGrade", maxLength: 60 },
  { field: "dateOfBirth", label: "Date of birth", required: false, type: "text", aliases: ["date of birth", "dob", "birth date", "birthday"], example: "2009-05-14", target: "StudentProfile.dateOfBirth (free text: ISO date or description)", maxLength: 40 },
  { field: "gender", label: "Gender", required: false, type: "text", aliases: ["gender", "sex"], example: "female", target: "StudentProfile.gender (free text)", maxLength: 40 },
  { field: "city", label: "City", required: false, type: "text", aliases: ["city", "town", "location"], example: "Pune", target: "StudentProfile.city", maxLength: 80 },
  // NOTE: there is deliberately NO section / rollNumber column — StudentProfile
  // has no such columns (see header comment).
]

const COUNSELLOR_COLUMNS: ImportColumn[] = [
  { field: "fullName", label: "Full name", required: true, type: "text", aliases: ["full name", "fullname", "name", "counsellor name", "counselor name"], example: "Meera Iyer", target: "User.name", maxLength: 120 },
  { field: "email", label: "Email", required: true, type: "email", aliases: ["email", "e-mail", "e mail", "email id", "e-mail id", "mail id", "email address", "mail"], example: "meera@example.com", target: "User.email (platform-unique, login)", maxLength: 320 },
  { field: "password", label: "Password", required: false, type: "password", aliases: ["password", "pass", "pwd", "login password"], example: "(empty = generated 12-char)", target: "User.password (hashed; raw value returned ONCE in the run response)", maxLength: 128 },
  { field: "phone", label: "Phone", required: false, type: "phone", aliases: ["phone", "phone number", "mobile", "mobile number", "contact", "contact number", "contact no"], example: "+91 90000 00002", target: "User.phone", maxLength: 30 },
  { field: "organisation", label: "Organisation", required: false, type: "text", aliases: ["organisation", "organization", "org", "company", "firm"], example: "BrightPath Counselling", target: "CounsellorProfile.organisation", maxLength: 120 },
  { field: "specialisation", label: "Specialisation", required: false, type: "text", aliases: ["specialisation", "specialization", "specialty", "specialty area", "focus area"], example: "Study Abroad", target: "CounsellorProfile.specialisation", maxLength: 80 },
  { field: "bio", label: "Bio", required: false, type: "text", aliases: ["bio", "biography", "about", "about me", "profile summary"], example: "12 years of UG admissions guidance.", target: "CounsellorProfile.bio", maxLength: 1000 },
]

const TEACHER_COLUMNS: ImportColumn[] = [
  { field: "fullName", label: "Full name", required: true, type: "text", aliases: ["full name", "fullname", "name", "teacher name", "staff name"], example: "Rahul Verma", target: "User.name", maxLength: 120 },
  { field: "email", label: "Email", required: true, type: "email", aliases: ["email", "e-mail", "e mail", "email id", "e-mail id", "mail id", "email address", "mail"], example: "rahul@example.com", target: "User.email (platform-unique, login)", maxLength: 320 },
  { field: "password", label: "Password", required: false, type: "password", aliases: ["password", "pass", "pwd", "login password"], example: "(empty = generated 12-char)", target: "User.password (hashed; raw value returned ONCE in the run response)", maxLength: 128 },
  { field: "phone", label: "Phone", required: false, type: "phone", aliases: ["phone", "phone number", "mobile", "mobile number", "contact", "contact number", "contact no"], example: "+91 90000 00003", target: "User.phone", maxLength: 30 },
  // HONEST: a teacher import creates User + ACTIVE TEACHER TenantMembership
  // ONLY — the platform has no teacher profile model, so no subject/employee-id
  // columns exist. Claims to the contrary would be false.
]

const PARENT_COLUMNS: ImportColumn[] = [
  { field: "fullName", label: "Full name", required: true, type: "text", aliases: ["full name", "fullname", "name", "parent name", "guardian name"], example: "Sunita Sharma", target: "User.name", maxLength: 120 },
  { field: "email", label: "Email", required: true, type: "email", aliases: ["email", "e-mail", "e mail", "email id", "e-mail id", "mail id", "email address", "mail"], example: "sunita@example.com", target: "User.email (platform-unique, login)", maxLength: 320 },
  { field: "password", label: "Password", required: false, type: "password", aliases: ["password", "pass", "pwd", "login password"], example: "(empty = generated 12-char)", target: "User.password (hashed; raw value returned ONCE in the run response)", maxLength: 128 },
  { field: "phone", label: "Phone", required: false, type: "phone", aliases: ["phone", "phone number", "mobile", "mobile number", "contact", "contact number", "contact no"], example: "+91 90000 00004", target: "User.phone", maxLength: 30 },
  { field: "studentEmail", label: "Child's email (link invitation)", required: false, type: "email", aliases: ["student email", "studentemail", "childs email", "child email", "ward email", "student mail"], example: "aarav@example.com", target: "PARENT-STUDENT LINK via the existing inviteParent() lifecycle (PENDING_INVITE + single-use token) — ONLY when that student holds an ACTIVE STUDENT membership in YOUR institution; otherwise an honest skipped-link note", maxLength: 320 },
]

export const IMPORT_ENTITY_COLUMNS: Record<ImportEntityType, ImportColumn[]> = {
  STUDENT: STUDENT_COLUMNS,
  COUNSELLOR: COUNSELLOR_COLUMNS,
  TEACHER: TEACHER_COLUMNS,
  PARENT: PARENT_COLUMNS,
}

/** The TenantMembership roleKey each entity import grants. */
export const ENTITY_TENANT_ROLE: Record<ImportEntityType, string> = {
  STUDENT: "STUDENT",
  COUNSELLOR: "COUNSELLOR",
  TEACHER: "TEACHER",
  PARENT: "PARENT",
}

// ---- Alias normalisation + suggestion algorithm -----------------------------

/**
 * Lowercase and strip EVERYTHING that is not a letter or digit — exactly the
 * style src/lib/crm/csv.ts uses for its header aliases. "E-Mail ID" and
 * "e_mail_id" both become "emailid".
 */
export function normalizeHeaderKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "")
}

/** normalizedAlias -> field for one entity (built from the catalogue). */
export function entityAliasIndex(entityType: ImportEntityType): Map<string, string> {
  const idx = new Map<string, string>()
  for (const col of IMPORT_ENTITY_COLUMNS[entityType]) {
    idx.set(normalizeHeaderKey(col.field), col.field) // canonical field name is always accepted
    for (const alias of col.aliases) {
      const key = normalizeHeaderKey(alias)
      if (key && !idx.has(key)) idx.set(key, col.field)
    }
  }
  return idx
}

export type ColumnMapping = Record<string, { column: string }>

/**
 * Suggest a mapping for the given raw header row. Left-to-right; the first
 * header matching an unmapped field's alias wins. Unrecognised headers are
 * returned so the operator can map them (or learn they are not importable).
 */
export function suggestMapping(
  entityType: ImportEntityType,
  headers: string[],
): { mapping: ColumnMapping; unmappedHeaders: string[] } {
  const aliasIdx = entityAliasIndex(entityType)
  const usedFields = new Set<string>()
  const mapping: ColumnMapping = {}
  const unmappedHeaders: string[] = []
  headers.forEach((header, index) => {
    const field = aliasIdx.get(normalizeHeaderKey(header ?? ""))
    if (!field || usedFields.has(field)) {
      if ((header ?? "").trim()) unmappedHeaders.push(header)
      return
    }
    usedFields.add(field)
    mapping[field] = { column: columnLetter(index) }
  })
  return { mapping, unmappedHeaders }
}

// ---- Excel-style column letters ---------------------------------------------

/** 0 -> "A", 1 -> "B", … 25 -> "Z", 26 -> "AA" (matches spreadsheet columns). */
export function columnLetter(index: number): string {
  let n = Math.floor(index)
  if (n < 0) n = 0
  let out = ""
  do {
    out = String.fromCharCode(65 + (n % 26)) + out
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return out
}

/** Inverse of columnLetter(); returns null for garbage (not a throw — callers decide). */
export function parseColumnLetter(raw: string): number | null {
  if (typeof raw !== "string") return null
  const v = raw.trim().toUpperCase()
  if (!/^[A-Z]{1,3}$/.test(v)) return null
  let n = 0
  for (const ch of v) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

// ---- Explicit mapping validation ---------------------------------------------

export class ImportValidationError extends Error {
  status = 422
  code: string
  details?: Record<string, unknown>
  constructor(message: string, code = "INVALID_MAPPING", details?: Record<string, unknown>) {
    super(message)
    this.code = code
    this.details = details
  }
}

/**
 * Validate an EXPLICIT mapping override. Unknown target fields are a hard
 * error (ImportValidationError -> HTTP 422): silently ignoring them would let
 * an operator believe "rollNumber" was imported when StudentProfile has no
 * such column. Also enforces: every mapped column letter parses, every field
 * is mapped to at most one column, required fields MAY be absent here (row
 * validation will flag missing values per row with honest messages).
 */
export function validateColumnMapping(
  entityType: ImportEntityType,
  raw: unknown,
): ColumnMapping {
  const catalogue = IMPORT_ENTITY_COLUMNS[entityType]
  const knownFields = new Set(catalogue.map((c) => c.field))
  if (raw === null || raw === undefined || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ImportValidationError("columnMapping must be an object of { field: { column } }")
  }
  const entries = Object.entries(raw as Record<string, unknown>)
  const out: ColumnMapping = {}
  const seenColumns = new Map<string, string>() // column letter -> field (one column, one field)
  for (const [field, value] of entries) {
    if (!knownFields.has(field)) {
      throw new ImportValidationError(
        `Unknown mapping field "${field}" for ${entityType} imports — allowed fields: ${catalogue.map((c) => c.field).join(", ")}`,
        "UNKNOWN_MAPPING_FIELD",
        { field },
      )
    }
    const column = (value as { column?: unknown } | undefined)?.column
    if (typeof column !== "string" || !column.trim()) {
      throw new ImportValidationError(`Mapping for "${field}" must include a column letter (e.g. "A")`)
    }
    const idx = parseColumnLetter(column)
    if (idx === null || idx >= IMPORT_MAX_COLUMNS) {
      throw new ImportValidationError(
        `Mapping for "${field}" has an invalid column "${column}" (use spreadsheet letters like A, B, … AA; max ${columnLetter(IMPORT_MAX_COLUMNS - 1)})`,
        "INVALID_COLUMN",
      )
    }
    const letter = columnLetter(idx)
    const clash = seenColumns.get(letter)
    if (clash) {
      throw new ImportValidationError(
        `Column ${letter} is mapped to both "${clash}" and "${field}" — one column can feed only one field`,
        "COLUMN_CLASH",
      )
    }
    seenColumns.set(letter, field)
    out[field] = { column: letter }
  }
  return out
}

