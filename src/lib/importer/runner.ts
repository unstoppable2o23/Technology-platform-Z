// ============================================================================
// PHASE 9 (WP-8) — Institution-scoped bulk import: job creation + execution
// ============================================================================
// Responsibilities:
//   - createImportJob(): validates mapping + rows, persists the dataset (via
//     the Phase 9 storage service) and the ImportJob row, runs the duplicate/
//     security classification and returns an honest summary.
//   - executeImport(): executes a VALIDATED (or FAILED / COMPLETED_WITH_ERRORS
//     recovery) job. The job's institutionId ALWAYS comes from the DB row —
//     never from any request body. Rows are created in chunks of 50 inside
//     withUserTransaction(actorId, institutionId, …) so PostgreSQL RLS sees
//     the actor + tenant GUCs.
//   - Records created are CONSISTENT with the existing flows:
//       STUDENT     -> User.role "STUDENT" + StudentProfile + Permission
//                      (student defaults) — same as /api/auth/signup
//       COUNSELLOR  -> User.role "COUNSELLOR" + CounsellorProfile (unique
//                      urlId) + Permission (counsellor defaults) — same as
//                      /api/admin/counsellors
//       TEACHER     -> User.role "TEACHER" + ACTIVE TEACHER membership ONLY
//                      (no profile model exists — honest)
//       PARENT      -> User.role "PARENT" + ACTIVE PARENT membership; when
//                      studentEmail points at an ACTIVE student of the SAME
//                      institution, the EXISTING inviteParent() lifecycle is
//                      invoked (PENDING_INVITE + single-use token, raw token
//                      surfaced ONCE). Never a silent link.
//   - Duplicate policy (also the recovery mechanism): rows whose email already
//     holds a membership in this institution are SKIPPED, so re-running a
//     failed job only creates the rows that are genuinely missing.
//
// COUNTER SEMANTICS (exact):
//   totalRows / validRows / errorRows — file-level facts from job creation.
//   createdCount / skippedCount       — reflect the MOST RECENT run (a
//     successful full run reconciles created + skipped + invalid = totalRows;
//     a recovery run reports that run's own activity).
//
// SECURITY:
//   - The dataset (which contains submitted passwords) is stored under a
//     server-generated key inside the institution's storage root. It is
//     readable only server-side; signed downloads do not apply to import
//     datasets and the key is never sent to the client.
//   - Passwords appear ONCE in the run response, never in errorReport,
//     previews, logs or audit entries. Parent invite tokens likewise.
//   - "exists_elsewhere" rows are skipped — imports never claim, merge or
//     link platform accounts belonging to other institutions.
// ============================================================================

import { randomBytes } from "crypto"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/password"
import { generateCounsellorUrlId, defaultPermissionsFor } from "@/lib/permissions"
import { withTenantTransaction, withUserTransaction } from "@/lib/tenant/client"
import type { Prisma } from "@prisma/client"
import { logTenantAudit } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import { inviteParent } from "@/lib/crm/parents"
import { getStorage, StorageError } from "@/lib/storage"
import {
  IMPORT_ENTITY_COLUMNS,
  ENTITY_TENANT_ROLE,
  IMPORT_ENTITY_TYPE_LABELS,
  isImportEntityType,
  suggestMapping,
  validateColumnMapping,
  type ColumnMapping,
  type ImportEntityType,
} from "./entity-schemas"
import {
  IMPORT_MAX_COLUMNS,
  IMPORT_MAX_ROWS,
  datasetToCsv,
  parseCsvGrid,
  isImportFormat,
  ImportError,
  type ImportFormat,
} from "./parse"
import {
  classifyAgainstDb,
  classificationMessage,
  mapRows,
  missingRequiredMappingFields,
  validateRows,
  type RowError,
} from "./validate"

/** Rows per creation transaction. */
const IMPORT_CHUNK_SIZE = 50

/** Where a job's dataset lives (server-generated key; never client-supplied). */
export function importDatasetKey(institutionId: string, jobId: string): string {
  return `imports/${institutionId}/${jobId}/dataset.csv`
}

/** 12-character alphanumeric password (generated when the column is empty). */
export function generateImportPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  const bytes = randomBytes(12)
  let out = ""
  for (let i = 0; i < 12; i++) out += alphabet[bytes[i] % alphabet.length]
  return out
}

/**
 * Platform User.role per entity. STUDENT/COUNSELLOR reuse the exact strings
 * the existing signup / counsellor-creation flows store. TEACHER/PARENT have
 * no legacy platform role (User.role is a free string) — the tenant role
 * string is stored so user lists read honestly; tenant capability ALWAYS
 * comes from TenantMembership.roleKey, and no Permission feature row is
 * created for TEACHER/PARENT (the legacy feature catalogue has no entries
 * for them).
 */
const PLATFORM_ROLE_FOR_ENTITY: Record<ImportEntityType, string> = {
  STUDENT: "STUDENT",
  COUNSELLOR: "COUNSELLOR",
  TEACHER: "TEACHER",
  PARENT: "PARENT",
}

// ---- shared shapes -------------------------------------------------------------

export type ImportJobSummary = {
  entityType: ImportEntityType
  totalRows: number
  validRows: number
  errorRows: number
  willCreate: number
  wouldSkip: { duplicate: number; roleConflict: number; existsElsewhere: number }
  rowErrors: RowError[]
  headers: string[]
  suggestedMapping: ColumnMapping
  unmappedHeaders: string[]
}

export type SecretReveal = {
  row: number
  email: string
  kind: "password" | "parent-invite-token"
  value: string
  studentEmail?: string
  expiresAt?: string
}

export type RunResult = {
  ok: boolean
  jobId: string
  dryRun: boolean
  status: string
  created: number
  skipped: number
  linkInvitesPlanned: number
  linkNotes: RowError[]
  secrets: SecretReveal[]
  errors: RowError[]
  message: string
}

type DbTx = Parameters<Parameters<typeof db.$transaction>[0]>[0]

function cellTooLong(cells: string[]): boolean {
  return cells.some((c) => (c ?? "").length > 1000)
}

// ---- dataset storage ------------------------------------------------------------

async function putDataset(institutionId: string, jobId: string, headers: string[], dataRows: string[][]): Promise<void> {
  const buffer = datasetToCsv(headers, dataRows)
  try {
    await getStorage().put(importDatasetKey(institutionId, jobId), buffer, { contentType: "text/csv" })
  } catch (e) {
    const detail = e instanceof StorageError ? `${e.message}` : e instanceof Error ? e.message : String(e)
    throw new ImportError(
      `The import dataset could not be stored (${detail}). Without it, run/recovery is impossible — nothing was created.`,
      "STORAGE_UNAVAILABLE",
      503,
    )
  }
}

async function loadDataset(institutionId: string, jobId: string): Promise<{ headers: string[]; dataRows: string[][] }> {
  const storage = getStorage()
  const key = importDatasetKey(institutionId, jobId)
  let buffer: Buffer
  try {
    buffer = await storage.get(key)
  } catch {
    throw new ImportError(
      "The stored import dataset is missing — this job cannot be executed or recovered. Create a new import.",
      "DATASET_MISSING",
      422,
    )
  }
  const grid = parseCsvGrid(buffer.toString("utf8"))
  const headers = (grid[0] ?? []).map((h) => h ?? "")
  const dataRows = grid.slice(1).map((r) => {
    const row = r.slice(0, headers.length)
    while (row.length < headers.length) row.push("")
    return row
  })
  return { headers, dataRows }
}

// ---- job creation -----------------------------------------------------------------

export type CreateImportJobInput = {
  /** From the SESSION institution — any institutionId inside the raw payload is ignored. */
  institutionId: string
  actorId: string
  entityType: string
  fileName: string
  fileSize: number | null
  format: string
  columnMapping: unknown
  dryRun: boolean
  headers: string[]
  dataRows: string[][]
}

/**
 * Extract the create payload THE EXACT WAY the route does. The institutionId
 * comes ONLY from the caller (the session-resolved institution) — a forged
 * institutionId inside the raw JSON body is structurally impossible to read
 * here: it is never copied into the result.
 */
export function extractCreateInput(body: unknown, institutionId: string, actorId: string): CreateImportJobInput {
  const b = (body ?? {}) as Record<string, unknown>
  return {
    institutionId, // session scope — body.institutionId is deliberately ignored
    actorId,
    entityType: typeof b.entityType === "string" ? b.entityType : "",
    fileName: typeof b.fileName === "string" ? b.fileName : "upload",
    fileSize: typeof b.fileSize === "number" && Number.isFinite(b.fileSize) ? Math.floor(b.fileSize) : null,
    format: typeof b.format === "string" ? b.format : "",
    columnMapping: b.columnMapping,
    dryRun: b.dryRun === true,
    headers: Array.isArray(b.headers) ? (b.headers as string[]) : [],
    dataRows: Array.isArray(b.dataRows) ? (b.dataRows as string[][]) : [],
  }
}

/**
 * Create + validate an import job. The job is born VALIDATED (validation is
 * part of creation) with honest counters; nothing has been imported yet —
 * execution happens through executeImport().
 */
export async function createImportJob(input: CreateImportJobInput): Promise<{ jobId: string; summary: ImportJobSummary; dryRun: boolean }> {
  if (!isImportEntityType(input.entityType)) {
    throw new ImportError(
      `entityType must be one of STUDENT, COUNSELLOR, TEACHER, PARENT`,
      "INVALID_ENTITY_TYPE",
    )
  }
  const entityType = input.entityType
  if (!isImportFormat(input.format)) {
    throw new ImportError("format must be CSV or XLSX", "INVALID_FORMAT")
  }
  if (!Array.isArray(input.headers) || input.headers.length === 0) {
    throw new ImportError("headers are required (from the parse step)", "INVALID_HEADERS")
  }
  if (input.headers.length > IMPORT_MAX_COLUMNS) {
    throw new ImportError(`Too many columns (max ${IMPORT_MAX_COLUMNS})`, "TOO_MANY_COLUMNS")
  }
  if (!Array.isArray(input.dataRows)) {
    throw new ImportError("dataRows must be an array of row arrays", "INVALID_ROWS")
  }
  if (input.dataRows.length > IMPORT_MAX_ROWS) {
    throw new ImportError(
      `Too many rows: ${input.dataRows.length} (limit ${IMPORT_MAX_ROWS} per file)`,
      "TOO_MANY_ROWS",
      413,
    )
  }
  if (input.dataRows.some((r) => !Array.isArray(r) || cellTooLong(r))) {
    throw new ImportError("A row is not an array or contains a cell longer than 1000 characters", "INVALID_ROWS")
  }

  // ---- explicit mapping validation (unknown field -> 422) ----
  const mapping = validateColumnMapping(entityType, input.columnMapping)
  const missing = missingRequiredMappingFields(entityType, mapping)
  if (missing.length > 0) {
    const labels = missing.map((f) => IMPORT_ENTITY_COLUMNS[entityType].find((c) => c.field === f)?.label ?? f)
    throw new ImportError(
      `Required field(s) not mapped: ${missing.join(", ")} (${labels.join(", ")}) — map every required column before importing`,
      "REQUIRED_FIELD_UNMAPPED",
    )
  }

  // ---- persist the job first (id needed for the storage key), then the dataset ----
  // PHASE 9 (WP-3b): ImportJob is an RLS-family table — every job-row query
  // runs inside a short withTenantTransaction so RLS sees the tenant GUC.
  // The dataset STORAGE call stays outside transactions (filesystem/provider
  // I/O must not hold a DB transaction open).
  const job = await withTenantTransaction(input.institutionId, (tx) =>
    tx.importJob.create({
      data: {
        institutionId: input.institutionId,
        entityType,
        fileName: (input.fileName || "upload").slice(0, 200),
        fileSize: input.fileSize ?? null,
        format: input.format,
        columnMapping: JSON.stringify(mapping),
        status: "VALIDATED",
        dryRun: input.dryRun === true,
        createdById: input.actorId,
      },
      select: { id: true },
    }),
  )

  try {
    await putDataset(input.institutionId, job.id, input.headers, input.dataRows)
  } catch (e) {
    // Do not leave an unrunnable job behind — honest failure, nothing created.
    await withTenantTransaction(input.institutionId, (tx) =>
      tx.importJob.delete({ where: { id: job.id } }),
    ).catch(() => undefined)
    throw e
  }

  // ---- validate + classify ----
  const mapped = mapRows(entityType, input.headers, input.dataRows, mapping)
  const validation = validateRows(entityType, mapped)
  const classification = await withTenantTransaction(input.institutionId, (tx) =>
    classifyAgainstDb(entityType, input.institutionId, validation.rows, tx),
  )

  const rowErrors: RowError[] = [...validation.errors]
  let willCreate = 0
  let duplicate = 0
  let roleConflict = 0
  let existsElsewhere = 0
  for (const row of validation.rows) {
    const c = classification.get(row.row) ?? { status: "create" as const }
    if (c.status === "create") {
      willCreate++
      continue
    }
    if (c.status === "duplicate") duplicate++
    if (c.status === "role_conflict") roleConflict++
    if (c.status === "exists_elsewhere") existsElsewhere++
    const msg = classificationMessage(entityType, c)
    rowErrors.push({ row: row.row, field: msg.field, message: msg.message, kind: msg.kind, email: row.email })
  }

  const suggested = suggestMapping(entityType, input.headers)
  const summary: ImportJobSummary = {
    entityType,
    totalRows: input.dataRows.length,
    validRows: willCreate,
    errorRows: validation.errors.length,
    willCreate,
    wouldSkip: { duplicate, roleConflict, existsElsewhere },
    rowErrors,
    headers: input.headers,
    suggestedMapping: suggested.mapping,
    unmappedHeaders: suggested.unmappedHeaders,
  }

  await withTenantTransaction(input.institutionId, (tx) =>
    tx.importJob.update({
      where: { id: job.id },
      data: {
        totalRows: summary.totalRows,
        validRows: summary.validRows,
        errorRows: summary.errorRows,
        errorReport: JSON.stringify(rowErrors),
      },
    }),
  )

  return { jobId: job.id, summary, dryRun: input.dryRun === true }
}

// ---- job lookup (tenant-scoped) ---------------------------------------------------

/**
 * Load a job FOR AN INSTITUTION. A job from another institution returns null
 * -> the route answers 404 (no information leak, not 403).
 */
export async function getImportJobForInstitution(jobId: string, institutionId: string, dbc: Prisma.TransactionClient = db) {
  if (typeof jobId !== "string" || !jobId) return null
  return dbc.importJob.findFirst({
    where: { id: jobId, institutionId },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  })
}

// ---- execution ---------------------------------------------------------------------

const RUNNABLE_STATUSES = new Set(["VALIDATED", "FAILED", "COMPLETED_WITH_ERRORS"])

function mergeErrorReports(prev: string | null, next: RowError[]): RowError[] {
  const key = (e: RowError) => `${e.row}|${e.kind}|${e.field}`
  const map = new Map<string, RowError>()
  if (prev) {
    try {
      const parsed = JSON.parse(prev) as RowError[]
      if (Array.isArray(parsed)) for (const e of parsed) map.set(key(e), e)
    } catch {
      // corrupted report — start fresh rather than crash a recovery run
    }
  }
  for (const e of next) map.set(key(e), e)
  return Array.from(map.values()).sort((a, b) => a.row - b.row || a.field.localeCompare(b.field))
}

type ParentLinkTodo = { row: number; parentUserId: string; parentEmail: string; studentEmail: string }

async function findActiveStudentInInstitution(email: string, institutionId: string, dbc: Prisma.TransactionClient) {
  return dbc.user.findFirst({
    where: {
      email,
      tenantMemberships: { some: { institutionId, roleKey: "STUDENT", status: "ACTIVE" } },
    },
    select: { id: true, email: true, name: true },
  })
}

/**
 * Execute an import job. Institutional scope comes from the JOB ROW — the
 * caller cannot redirect it. Dry runs validate + count and create NOTHING.
 * Recovery re-runs are naturally idempotent: rows whose membership already
 * exists are skipped by the duplicate policy.
 */
export async function executeImport(
  jobId: string,
  actor: { id: string },
  meta: { ip: string | null; userAgent: string | null },
  opts?: { institutionId?: string | null },
): Promise<RunResult> {
  // PHASE 9 (WP-3b): ImportJob is an RLS-family table. The initial job fetch
  // needs the tenant GUC BEFORE the row is known — institution-scoped callers
  // (the run route) pass opts.institutionId; other callers keep the historical
  // shared-client fetch (behaviour identical on SQLite).
  const job = opts?.institutionId
    ? await withTenantTransaction(opts.institutionId, (tx) => tx.importJob.findUnique({ where: { id: jobId } }))
    : await db.importJob.findUnique({ where: { id: jobId } })
  if (!job) throw new ImportError("Import job not found", "NOT_FOUND", 404)

  // Defense in depth: the runner re-verifies the actor is an ACTIVE member of
  // the job's institution (the route already enforced the permission). Both
  // reads run inside a short tenant transaction (GUC set).
  const actorMembership = await withTenantTransaction(job.institutionId, (tx) =>
    tx.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: actor.id, institutionId: job.institutionId } },
      select: { status: true },
    }),
  )
  if (!actorMembership || actorMembership.status !== "ACTIVE") {
    throw new ImportError("You are not an active member of this job's institution", "NOT_A_MEMBER", 403)
  }

  if (job.status === "COMPLETED") {
    throw new ImportError("This job already completed successfully — completed jobs are immutable. Create a new import instead.", "ALREADY_COMPLETED", 409)
  }
  if (job.status === "RUNNING") {
    throw new ImportError("This job is already running", "ALREADY_RUNNING", 409)
  }
  if (job.status === "CANCELLED") {
    throw new ImportError("This job was cancelled and cannot be re-run", "CANCELLED", 409)
  }
  if (job.status === "DRAFT") {
    throw new ImportError("This job was never validated — create a new import", "NOT_VALIDATED", 422)
  }
  if (!RUNNABLE_STATUSES.has(job.status)) {
    throw new ImportError(`Job status ${job.status} cannot be run`, "NOT_RUNNABLE", 422)
  }
  if (!isImportEntityType(job.entityType)) {
    throw new ImportError("Job has an unknown entityType", "INVALID_ENTITY_TYPE", 422)
  }
  const entityType = job.entityType
  const dryRun = job.dryRun === true

  // Mapping from the job row (validated again — it is also re-validated per run).
  let mapping: ColumnMapping
  try {
    mapping = validateColumnMapping(entityType, JSON.parse(job.columnMapping || "{}"))
  } catch (e) {
    throw new ImportError(
      e instanceof ImportError ? e.message : "The stored column mapping is invalid",
      "INVALID_MAPPING",
      422,
    )
  }

  const { headers, dataRows } = await loadDataset(job.institutionId, job.id)
  const mapped = mapRows(entityType, headers, dataRows, mapping)
  const validation = validateRows(entityType, mapped)
  const classification = await withTenantTransaction(job.institutionId, (tx) =>
    classifyAgainstDb(entityType, job.institutionId, validation.rows, tx),
  )

  // ---- this run's error report entries (validation + skips) ----
  const runErrors: RowError[] = [...validation.errors]
  const toCreate: (typeof validation.rows)[number][] = []
  let skipped = 0
  for (const row of validation.rows) {
    const c = classification.get(row.row) ?? { status: "create" as const }
    if (c.status === "create") {
      toCreate.push(row)
      continue
    }
    skipped++
    const msg = classificationMessage(entityType, c)
    runErrors.push({ row: row.row, field: msg.field, message: msg.message, kind: msg.kind, email: row.email })
  }

  // Dry runs stop HERE: everything is counted, nothing is touched.
  let linkInvitesPlanned = 0
  if (dryRun) {
    for (const row of toCreate) {
      if (entityType === "PARENT" && row.values.studentEmail) {
        const student = await withTenantTransaction(job.institutionId, (tx) =>
          findActiveStudentInInstitution(row.values.studentEmail, job.institutionId, tx),
        )
        if (student) linkInvitesPlanned++
      }
    }
    const merged = mergeErrorReports(job.errorReport, runErrors)
    await withTenantTransaction(job.institutionId, (tx) =>
      tx.importJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          startedAt: job.startedAt ?? new Date(),
          finishedAt: new Date(),
          createdCount: 0,
          skippedCount: skipped,
          errorRows: validation.errors.length,
          errorReport: JSON.stringify(merged),
        },
      }),
    )
    return {
      ok: true,
      jobId: job.id,
      dryRun: true,
      status: "COMPLETED",
      created: 0,
      skipped,
      linkInvitesPlanned,
      linkNotes: [],
      secrets: [],
      errors: runErrors,
      message:
        `Dry run — nothing was created. ${toCreate.length} row(s) would be created, ${skipped} would be skipped` +
        (linkInvitesPlanned > 0 ? `, ${linkInvitesPlanned} parent link invitation(s) would be sent` : "") +
        ".",
    }
  }

  // ---- real run ----
  await withTenantTransaction(job.institutionId, (tx) =>
    tx.importJob.update({
      where: { id: job.id },
      data: { status: "RUNNING", startedAt: job.startedAt ?? new Date() },
    }),
  )

  let created = 0
  const secrets: SecretReveal[] = []
  const creationErrors: RowError[] = []
  const linkNotes: RowError[] = []
  const roleKey = ENTITY_TENANT_ROLE[entityType]
  const platformRole = PLATFORM_ROLE_FOR_ENTITY[entityType]

  try {
    for (let i = 0; i < toCreate.length; i += IMPORT_CHUNK_SIZE) {
      const chunk = toCreate.slice(i, i + IMPORT_CHUNK_SIZE)
      const parentTodos: ParentLinkTodo[] = []

      await withUserTransaction(actor.id, job.institutionId, async (tx) => {
        for (const row of chunk) {
          try {
            const plainPassword = row.values.password || generateImportPassword()
            const studentProfileData = entityType === "STUDENT"
              ? {
                  institutionId: job.institutionId,
                  ...(row.values.parentEmail ? { parentEmail: row.values.parentEmail } : {}),
                  ...(row.values.className ? { currentGrade: row.values.className } : {}),
                  ...(row.values.dateOfBirth ? { dateOfBirth: row.values.dateOfBirth } : {}),
                  ...(row.values.gender ? { gender: row.values.gender } : {}),
                  ...(row.values.city ? { city: row.values.city } : {}),
                }
              : null
            const counsellorProfileData = entityType === "COUNSELLOR"
              ? {
                  urlId: generateCounsellorUrlId(),
                  institutionId: job.institutionId,
                  isActive: true,
                  ...(row.values.organisation ? { organisation: row.values.organisation } : {}),
                  ...(row.values.specialisation ? { specialisation: row.values.specialisation } : {}),
                  ...(row.values.bio ? { bio: row.values.bio } : {}),
                }
              : null

            const user = await tx.user.create({
              data: {
                name: row.values.fullName,
                email: row.values.email,
                password: hashPassword(plainPassword),
                role: platformRole,
                phone: row.values.phone || null,
                activeInstitutionId: job.institutionId,
                ...(studentProfileData ? { profile: { create: studentProfileData } } : {}),
                ...(counsellorProfileData ? { counsellorProfile: { create: counsellorProfileData } } : {}),
                tenantMemberships: {
                  create: {
                    institutionId: job.institutionId,
                    roleKey,
                    status: "ACTIVE",
                    isDefault: true,
                    invitedBy: actor.id,
                  },
                },
              },
              select: { id: true, email: true },
            })

            // Legacy feature permissions — same defaults the existing flows set.
            if (entityType === "STUDENT") {
              await tx.permission.create({
                data: { userId: user.id, features: JSON.stringify(defaultPermissionsFor("STUDENT")) },
              })
            } else if (entityType === "COUNSELLOR") {
              await tx.permission.create({
                data: { userId: user.id, features: JSON.stringify(defaultPermissionsFor("COUNSELLOR")) },
              })
            }

            // Per-membership audit, same action string the membership-grant flow uses.
            await logTenantAudit(
              {
                institutionId: job.institutionId,
                actorUserId: actor.id,
                action: TENANT_AUDIT_ACTIONS.MEMBERSHIP_GRANTED,
                entityType: "TenantMembership",
                entityId: user.id,
                newValue: { email: user.email, roleKey, status: "ACTIVE", via: "bulk-import", jobId: job.id },
                ...meta,
              },
              tx,
            )

            created++
            secrets.push({ row: row.row, email: user.email, kind: "password", value: plainPassword })

            if (entityType === "PARENT" && row.values.studentEmail) {
              parentTodos.push({
                row: row.row,
                parentUserId: user.id,
                parentEmail: user.email,
                studentEmail: row.values.studentEmail,
              })
            }
          } catch (e) {
            // One bad row must not roll back the chunk.
            const raw = e instanceof Error ? e.message : String(e)
            const friendly = raw.includes("Unique constraint")
              ? `Account with this email already exists (created by someone else mid-import): ${row.values.email}`
              : raw.slice(0, 240)
            creationErrors.push({ row: row.row, field: "row", message: `Could not create: ${friendly}`, kind: "validation", email: row.values.email })
          }
        }
      })

      // AFTER commit — parent-link resolution + inviteParent run inside a
      // short tenant transaction (GUC set for the TenantMembership lookup and
      // the ParentStudentLink write). The link lifecycle itself is NOT modified.
      for (const todo of parentTodos) {
        const student = await withTenantTransaction(job.institutionId, (tx) =>
          findActiveStudentInInstitution(todo.studentEmail, job.institutionId, tx),
        )
        if (!student) {
          linkNotes.push({
            row: todo.row,
            field: "studentEmail",
            message: `Student ${todo.studentEmail} is not an active student of your institution — parent ${todo.parentEmail} was created WITHOUT a link (imports never link across institutions). Use Parent Engagement to invite a link.`,
            kind: "link",
            email: todo.parentEmail,
          })
          continue
        }
        const invite = await withTenantTransaction(job.institutionId, (tx) =>
          inviteParent(
            {
              institutionId: job.institutionId,
              studentUserId: student.id,
              parentUserId: todo.parentUserId,
              relationship: "GUARDIAN",
              accessScope: {},
              invitedByUserId: actor.id,
            },
            meta,
            tx,
          ),
        )
        if (invite.ok) {
          secrets.push({
            row: todo.row,
            email: todo.parentEmail,
            kind: "parent-invite-token",
            value: invite.invitationToken,
            studentEmail: todo.studentEmail,
            expiresAt: invite.expiresAt.toISOString(),
          })
        } else {
          linkNotes.push({
            row: todo.row,
            field: "studentEmail",
            message: `Parent ${todo.parentEmail} was created, but the link invitation was NOT created: ${invite.error}`,
            kind: "link",
            email: todo.parentEmail,
          })
        }
      }
    }
  } catch (e) {
    // Chunk-level crash (connection, RLS, unexpected): mark FAILED honestly.
    const raw = e instanceof Error ? e.message : String(e)
    const merged = mergeErrorReports(job.errorReport, [
      ...runErrors,
      ...creationErrors,
      { row: 0, field: "job", message: `Import failed mid-run: ${raw.slice(0, 240)} — re-run this job to create the remaining rows (already-created rows are skipped by the duplicate policy).`, kind: "system" },
    ])
    await withTenantTransaction(job.institutionId, (tx) =>
      tx.importJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          finishedAt: new Date(),
          createdCount: created,
          skippedCount: skipped,
          errorRows: merged.filter((x) => x.kind === "validation").length,
          errorReport: JSON.stringify(merged),
        },
      }),
    )
    throw new ImportError(
      `Import failed mid-run after creating ${created} row(s): ${raw.slice(0, 200)} — the job is marked FAILED; re-run it to finish (recovery skips already-created rows).`,
      "IMPORT_FAILED",
      500,
    )
  }

  // ---- final counters + report (LATEST RUN semantics) ----
  const merged = mergeErrorReports(job.errorReport, [...runErrors, ...creationErrors, ...linkNotes])
  const hasValidationErrors = merged.some((x) => x.kind === "validation")
  const status = hasValidationErrors ? "COMPLETED_WITH_ERRORS" : "COMPLETED"
  await withTenantTransaction(job.institutionId, (tx) =>
    tx.importJob.update({
      where: { id: job.id },
      data: {
        status,
        finishedAt: new Date(),
        createdCount: created,
        skippedCount: skipped,
        errorRows: merged.filter((x) => x.kind === "validation").length,
        errorReport: JSON.stringify(merged),
      },
    }),
  )

  const message =
    `Imported ${created} row(s), skipped ${skipped} (duplicates/security policy)` +
    (creationErrors.length > 0 ? `, ${creationErrors.length} row(s) failed` : "") +
    (linkNotes.length > 0 ? `, ${linkNotes.length} link note(s)` : "") +
    "." +
    (hasValidationErrors ? " Rows with invalid data were reported and were NOT imported." : "")

  return {
    ok: true,
    jobId: job.id,
    dryRun: false,
    status,
    created,
    skipped,
    linkInvitesPlanned: 0,
    linkNotes,
    secrets,
    errors: [...runErrors, ...creationErrors],
    message,
  }
}

// ---- super-admin overview (COUNTS ONLY — no row data) ------------------------------

export type SuperAdminImportOverview = {
  totals: {
    jobs: number
    byStatus: Array<{ status: string; count: number }>
    byEntityType: Array<{ entityType: string; count: number }>
  }
  byInstitution: Array<{
    institutionId: string
    institutionName: string
    institutionCode: string
    jobCount: number
    totalRows: number
    createdCount: number
    skippedCount: number
  }>
  recentJobs: Array<{
    id: string
    entityType: string
    status: string
    dryRun: boolean
    format: string
    totalRows: number
    validRows: number
    errorRows: number
    createdCount: number
    skippedCount: number
    createdAt: string
    institution: { id: string; name: string; code: string }
    createdBy: { name: string; email: string } | null
  }>
}

/**
 * Platform-wide import aggregates. COUNTS ONLY: no emails, no error reports,
 * no row payloads — tenant data stays inside tenant APIs.
 */
export async function getSuperAdminImportOverview(): Promise<SuperAdminImportOverview> {
  const [jobCount, byStatus, byEntityType, byInstitutionRaw, recent] = await Promise.all([
    db.importJob.count(),
    db.importJob.groupBy({ by: ["status"], _count: { _all: true } }),
    db.importJob.groupBy({ by: ["entityType"], _count: { _all: true } }),
    db.importJob.groupBy({
      by: ["institutionId"],
      _count: { _all: true },
      _sum: { totalRows: true, createdCount: true, skippedCount: true },
      orderBy: { _count: { institutionId: "desc" } },
    }),
    db.importJob.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        entityType: true,
        status: true,
        dryRun: true,
        format: true,
        totalRows: true,
        validRows: true,
        errorRows: true,
        createdCount: true,
        skippedCount: true,
        createdAt: true,
        institution: { select: { id: true, name: true, code: true } },
        createdBy: { select: { name: true, email: true } },
      },
    }),
  ])

  const institutions = await db.institution.findMany({
    where: { id: { in: byInstitutionRaw.map((b) => b.institutionId) } },
    select: { id: true, name: true, code: true },
  })
  const instById = new Map(institutions.map((i) => [i.id, i]))

  return {
    totals: {
      jobs: jobCount,
      byStatus: byStatus
        .map((s) => ({ status: s.status, count: s._count._all }))
        .sort((a, b) => b.count - a.count),
      byEntityType: byEntityType
        .map((s) => ({ entityType: s.entityType, count: s._count._all }))
        .sort((a, b) => b.count - a.count),
    },
    byInstitution: byInstitutionRaw.map((b) => ({
      institutionId: b.institutionId,
      institutionName: instById.get(b.institutionId)?.name ?? "(deleted institution)",
      institutionCode: instById.get(b.institutionId)?.code ?? "—",
      jobCount: b._count._all,
      totalRows: b._sum.totalRows ?? 0,
      createdCount: b._sum.createdCount ?? 0,
      skippedCount: b._sum.skippedCount ?? 0,
    })),
    recentJobs: recent.map((j) => ({
      id: j.id,
      entityType: j.entityType,
      status: j.status,
      dryRun: j.dryRun,
      format: j.format,
      totalRows: j.totalRows,
      validRows: j.validRows,
      errorRows: j.errorRows,
      createdCount: j.createdCount,
      skippedCount: j.skippedCount,
      createdAt: j.createdAt.toISOString(),
      institution: j.institution
        ? { id: j.institution.id, name: j.institution.name, code: j.institution.code }
        : { id: "", name: "(deleted)", code: "—" },
      createdBy: j.createdBy ? { name: j.createdBy.name, email: j.createdBy.email } : null,
    })),
  }
}

// re-exports so routes/tests have one import surface
export { IMPORT_ENTITY_COLUMNS, IMPORT_ENTITY_TYPE_LABELS, suggestMapping }
export type { ImportEntityType, ImportFormat }
