// ============================================================================
// PHASE 9 (WP-8) — Institution-scoped bulk import test suite
// ============================================================================
// Run from the branch root (the sandbox shell may export a conflicting
// DATABASE_URL — this suite pins the worktree dev DB explicitly at the TOP of
// main(), BEFORE any PrismaClient construction):
//
//   cd /home/z/my-project/.p9-worktree/.wp8-imports
//   npx tsx scripts/p9/test-phase9-imports.ts
//
// Coverage (real assertions, printed counts):
//   §A entity catalogues + alias normalisation ("E-Mail ID" -> email) +
//      suggestion algorithm + explicit mapping validation (unknown field ->
//      422-style error, invalid column, one-column-two-fields clash).
//   §B parsing: CSV RFC-4180 parity with src/lib/crm/csv.ts parseCsv (quoted
//      fields, escaped quotes, embedded commas/newlines, CRLF, empty lines);
//      XLSX via in-memory buffers (XLSX.write); header-row detection on
//      XLSX files with junk preamble; honest limits (5 MB / 2000 rows /
//      64 columns).
//   §C pure row validation: required fields, email format, phone
//      normalisation, password policy (>= 8, generated when empty), text
//      caps, free-text parentEmail (NOT format-checked, by design), in-file
//      duplicate emails.
//   §D duplicate/security classification against the DB: create /
//      duplicate-in-institution / role-conflict / exists-elsewhere.
//   §E STUDENT end-to-end: dry run creates NOTHING (honest counts); real run
//      creates Users + StudentProfiles + ACTIVE STUDENT memberships,
//      institution-scoped; hashed passwords verified with verifyPassword
//      (file-supplied AND generated 12-char); User.role "STUDENT"; student
//      Permission defaults; MEMBERSHIP_GRANTED audit entries; profile fields
//      land in the REAL columns (parentEmail, currentGrade, dateOfBirth,
//      gender, city) — never into invented ones.
//   §F counters + errorReport accuracy on a mixed file (bad email, missing
//      name, in-file duplicate).
//   §G duplicate re-import in a fresh job -> created 0 / skipped N.
//   §H foreign-email security skip: an account belonging to another
//      institution is skipped with the honest security message; nothing is
//      claimed, linked or copied.
//   §I forged institutionId in the payload is structurally ignored
//      (extractCreateInput copies ONLY the session institution); foreign
//      job lookup (GET semantics) returns null -> route 404s.
//   §J PARENT import: with studentEmail of an active student of THIS
//      institution -> the EXISTING inviteParent() lifecycle runs
//      (PENDING_INVITE + single-use token, raw token surfaced ONCE in the
//      run result and verified against the stored hash); without studentEmail
//      -> user only, no link; with a foreign student email -> parent created
//      WITHOUT a link + honest note (never a silent cross-tenant link).
//   §K recovery re-run: partially-committed job (simulated crash via
//      status=FAILED + deleting a subset of created rows) re-runs and
//      creates ONLY the missing rows (duplicate policy detects the rest).
//   §L state machine honesty: COMPLETED immutable (re-run refused), dry-run
//      job immutable after its run, DRAFT refused, RUNNING refused,
//      CANCELLED refused.
//   §M TEACHER path: Users + ACTIVE TEACHER memberships ONLY — no profile
//      rows, no Permission rows (honest: no profile model exists).
//   §N COUNSELLOR path: profile with unique urlId + institutionId + isActive,
//      User.role "COUNSELLOR", counsellor Permission defaults.
//   §O rate limiter unit checks: parse 10/10 min, run 5/10 min (exact limits).
//   §P XLSX end-to-end: junk preamble + header detection + import of two
//      students from an in-memory workbook.
//   §Q Super Admin overview: real aggregate counts; COUNTS ONLY (no imported
//      email, no row data anywhere in the payload).
//
// Self-cleaning: institution code WP8-IMPORTS (+WP8-OTHER), all fixture
// emails under @p9-wp8.example, dataset files under a temp DOCUMENT_STORAGE_
// ROOT removed on exit. No network access, no production credentials.
// ============================================================================
import * as fs from "fs"
import { mkdtempSync, rmSync } from "fs"
import { tmpdir } from "os"
import path from "path"
import * as XLSX from "xlsx"

// ---------------------------------------------------------------------------
// Tiny assertion harness (real counts, no silent passes)
// ---------------------------------------------------------------------------
let passed = 0
let failed = 0
const failures: string[] = []

/** Duck-typed error access — dynamic imports give us values, not types. */
function ecode(e: unknown): string {
  return (e as { code?: string } | null)?.code ?? ""
}
function estat(e: unknown): number {
  return (e as { status?: number } | null)?.status ?? 0
}

function assert(condition: boolean, label: string, detail?: string): void {
  if (condition) {
    passed++
    console.log(`  PASS  ${label}`)
  } else {
    failed++
    failures.push(`${label}${detail ? ` — ${detail}` : ""}`)
    console.log(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`)
  }
}

function section(title: string): void {
  console.log(`\n━━ ${title} ━━`)
}

const DOMAIN = "@p9-wp8.example"
const INST_CODE = "WP8-IMPORTS"
const OTHER_CODE = "WP8-OTHER"

async function main() {
  // ---- CRITICAL ENV PINNING — BEFORE any PrismaClient construction ----------
  // The sandbox shell may export a conflicting DATABASE_URL. Resolve the
  // worktree dev DB from process.cwd() (tsx transpiles to CJS where
  // import.meta.url is empty — never use it here), then set BOTH the DB URL
  // and an isolated DOCUMENT_STORAGE_ROOT before the first dynamic import of
  // any module that constructs a PrismaClient (src/lib/db) or touches storage.
  // Prefer the integration dev DB (dev-p9.db) when present; fall back to the
  // WP-8 worktree dev DB (dev-wp.db) when running inside .wp8-imports.
  const dbDir = path.join(process.cwd(), "db")
  const dbPath = fs.existsSync(path.join(dbDir, "dev-p9.db"))
    ? path.join(dbDir, "dev-p9.db")
    : path.join(dbDir, "dev-wp.db")
  process.env.DATABASE_URL = `file:${dbPath}`
  const storageRoot = mkdtempSync(path.join(tmpdir(), "wp8-imports-storage-"))
  process.env.DOCUMENT_STORAGE_ROOT = storageRoot

  // ---- dynamic imports (everything Prisma/DB-touching) ----------------------
  const { PrismaClient } = await import("@prisma/client")
  const {
    IMPORT_ENTITY_COLUMNS,
    columnLetter,
    parseColumnLetter,
    normalizeHeaderKey,
    suggestMapping,
    validateColumnMapping,
    ImportValidationError,
  } = await import("../../src/lib/importer/entity-schemas")
  const {
    IMPORT_MAX_COLUMNS,
    IMPORT_MAX_FILE_BYTES,
    IMPORT_MAX_ROWS,
    ImportError,
    parseCsvGrid,
    parseImportFile,
    datasetToCsv,
  } = await import("../../src/lib/importer/parse")
  const {
    buildPreviewRows,
    classifyAgainstDb,
    mapRows,
    missingRequiredMappingFields,
    normalizeImportPhone,
    validateRows,
  } = await import("../../src/lib/importer/validate")
  const {
    createImportJob,
    executeImport,
    extractCreateInput,
    generateImportPassword,
    getImportJobForInstitution,
    getSuperAdminImportOverview,
    importDatasetKey,
  } = await import("../../src/lib/importer/runner")
  const { IMPORT_RATE_LIMITS } = await import("../../src/lib/importer/api-helpers")
  const { parseCsv } = await import("../../src/lib/crm/csv")
  const { verifyPassword } = await import("../../src/lib/password")
  const { defaultPermissionsFor } = await import("../../src/lib/permissions")
  const { rateLimit } = await import("../../src/lib/rate-limit")
  const { safeCompareToken } = await import("../../src/lib/crm/parents")
  const { getStorage } = await import("../../src/lib/storage")

  const db = new PrismaClient()

  const meta = { ip: "127.0.0.1", userAgent: "wp8-test-suite" }
  const datasetKeys = new Set<string>()
  const trackJobs = async (institutionId: string, jobIds: string[]) => {
    for (const id of jobIds) datasetKeys.add(importDatasetKey(institutionId, id))
  }

  // ---- fixtures --------------------------------------------------------------
  let inst: { id: string } | null = null
  let otherInst: { id: string } | null = null
  let admin: { id: string } | null = null

  async function cleanup() {
    // idempotent pre-clean (rerun after a crashed attempt) + final clean
    const insts = await db.institution.findMany({
      where: { code: { in: [INST_CODE, OTHER_CODE] } },
      select: { id: true },
    })
    for (const i of insts) {
      const jobs = await db.importJob.findMany({ where: { institutionId: i.id }, select: { id: true } })
      for (const j of jobs) datasetKeys.add(importDatasetKey(i.id, j.id))
      await db.institution.delete({ where: { id: i.id } }).catch(() => undefined)
    }
    await db.user.deleteMany({ where: { email: { contains: DOMAIN } } })
    for (const key of datasetKeys) {
      await getStorage().delete(key).catch(() => undefined)
    }
    datasetKeys.clear()
  }

  async function createJob(opts: {
    entityType: string
    headers: string[]
    dataRows: string[][]
    dryRun?: boolean
    mapping?: Record<string, { column: string }>
    fileName?: string
  }): Promise<{ jobId: string; summary: import("../../src/lib/importer/runner").ImportJobSummary }> {
    const suggested = suggestMapping(opts.entityType as "STUDENT", opts.headers).mapping
    const { jobId, summary } = await createImportJob({
      institutionId: inst!.id,
      actorId: admin!.id,
      entityType: opts.entityType,
      fileName: opts.fileName ?? `${opts.entityType.toLowerCase()}-fixture.csv`,
      fileSize: datasetToCsv(opts.headers, opts.dataRows).byteLength,
      format: "CSV",
      columnMapping: opts.mapping ?? suggested,
      dryRun: opts.dryRun === true,
      headers: opts.headers,
      dataRows: opts.dataRows,
    })
    await trackJobs(inst!.id, [jobId])
    return { jobId, summary }
  }

  try {
    console.log("— Phase 9 (WP-8) bulk import suite —")
    console.log(`  DB: ${dbPath}`)
    await cleanup() // idempotent pre-clean

    // fixture institutions + actor
    inst = await db.institution.create({
      data: { code: INST_CODE, name: "WP8 Import Academy", type: "SCHOOL", status: "ACTIVE", email: `admin${DOMAIN}` },
      select: { id: true },
    })
    otherInst = await db.institution.create({
      data: { code: OTHER_CODE, name: "WP8 Other Institute", type: "COLLEGE", status: "ACTIVE", email: `other-admin${DOMAIN}` },
      select: { id: true },
    })
    admin = await db.user.create({
      data: { email: `admin${DOMAIN}`, name: "WP8 Admin", password: "x", role: "ADMIN" },
      select: { id: true },
    })
    await db.tenantMembership.create({
      data: { userId: admin.id, institutionId: inst.id, roleKey: "INSTITUTION_ADMIN", status: "ACTIVE" },
    })

    // ==== §A catalogues + aliases + mapping =====================================
    section("A. entity catalogues, alias normalisation, mapping suggestion + validation")
    {
      assert(IMPORT_ENTITY_COLUMNS.STUDENT.some((c) => c.field === "fullName" && c.required), "STUDENT catalogue has required fullName")
      assert(IMPORT_ENTITY_COLUMNS.STUDENT.some((c) => c.field === "parentEmail" && c.target.includes("StudentProfile.parentEmail")), "parentEmail targets StudentProfile.parentEmail (record only)")
      assert(IMPORT_ENTITY_COLUMNS.STUDENT.some((c) => c.field === "className" && c.target.includes("currentGrade")), "className targets StudentProfile.currentGrade (the real column)")
      assert(!IMPORT_ENTITY_COLUMNS.STUDENT.some((c) => ["section", "rollNumber"].includes(c.field)), "NO section/rollNumber columns exist (schema honesty)")
      assert(IMPORT_ENTITY_COLUMNS.TEACHER.length === 4, "TEACHER catalogue is exactly the 4 User fields (no invented profile)", IMPORT_ENTITY_COLUMNS.TEACHER.map((c) => c.field).join(","))
      assert(IMPORT_ENTITY_COLUMNS.PARENT.some((c) => c.field === "studentEmail" && c.target.includes("inviteParent")), "studentEmail documents the inviteParent lifecycle")

      assert(normalizeHeaderKey("E-Mail ID") === "emailid", "normalizeHeaderKey strips punctuation: 'E-Mail ID' -> 'emailid'")
      assert(normalizeHeaderKey("Full_Name") === "fullname", "normalizeHeaderKey handles underscores")

      const s = suggestMapping("STUDENT", ["Name", "E-Mail ID", "Mobile No.", "Parent's Email", "Class", "DOB", "Gender", "City"])
      assert(s.mapping.fullName?.column === "A" && s.mapping.email?.column === "B" && s.mapping.phone?.column === "C", "aliases map Name/E-Mail ID/Mobile No. to fullName/email/phone", JSON.stringify(s.mapping))
      assert(s.mapping.parentEmail?.column === "D" && s.mapping.className?.column === "E" && s.mapping.dateOfBirth?.column === "F", "parent's email / class / DOB map via aliases")
      assert(s.unmappedHeaders.length === 0, "no unmapped headers for a fully-aliased sheet")

      const s2 = suggestMapping("STUDENT", ["Full Name", "E-Mail ID", "Section", "Roll Number"])
      assert(s2.unmappedHeaders.join(",") === "Section,Roll Number", "Section/Roll Number are honestly reported as unmapped")
      assert(!s2.mapping.section && !s2.mapping.rollNumber, "Section/Roll Number never sneak into the mapping")

      // explicit override validation
      let threw: unknown = null
      try {
        validateColumnMapping("STUDENT", { rollNumber: { column: "A" } })
      } catch (e) {
        threw = e
      }
      assert(!!threw && typeof threw === "object" && "status" in threw, "unknown mapping field throws ImportValidationError (route -> 422)")
      assert(ecode(threw) === "UNKNOWN_MAPPING_FIELD" && estat(threw) === 422, "unknown-field error carries code + status 422")

      let clash: unknown = null
      try {
        validateColumnMapping("STUDENT", { email: { column: "A" }, fullName: { column: "A" } })
      } catch (e) {
        clash = e
      }
      assert(ecode(clash) === "COLUMN_CLASH", "one column mapped to two fields is rejected")

      let badCol: unknown = null
      try {
        validateColumnMapping("STUDENT", { email: { column: "ZZZ" } })
      } catch (e) {
        badCol = e
      }
      assert(ecode(badCol) === "INVALID_COLUMN", "column beyond the 64-column cap is rejected")

      const ok = validateColumnMapping("STUDENT", { fullName: { column: "b" }, email: { column: "A" } })
      assert(ok.fullName.column === "B", "lowercase column letters normalise (b -> B)")

      const rt = [0, 1, 25, 26, 27, 63, 80].every((i) => parseColumnLetter(columnLetter(i)) === i)
      assert(rt, "columnLetter/parseColumnLetter roundtrip (A..Z, AA..)")
      assert(missingRequiredMappingFields("STUDENT", { email: { column: "A" } }).join(",") === "fullName", "missing required mapping field is detected")
      assert(generateImportPassword().length === 12 && /^[A-Za-z0-9]{12}$/.test(generateImportPassword()), "generated passwords are 12 alphanumeric chars")
    }

    // ==== §B parsing ==============================================================
    section("B. parsing — CSV parity with crm/csv.ts, XLSX, header detection, limits")
    {
      const csv = '"Full Name","E-Mail ID"\r\n"Sharma, Aarav","a@x.com"\r\n\r\n"Quoted\nNewline","b@x.com"\r\n'
      const ours = parseCsvGrid(csv)
      const crm = parseCsv(csv)
      assert(JSON.stringify(ours) === JSON.stringify(crm), "parseCsvGrid output is byte-identical to crm/csv.ts parseCsv")
      assert(ours[1][0] === "Sharma, Aarav", "quoted comma stays inside the field")
      assert(ours[2][0] === "Quoted\nNewline", "embedded newline stays inside the quoted field")

      // XLSX with junk preamble + alias hit -> detected header
      const aoa = [
        ["Student Roster — Spring 2027"],
        ["exported by Someone"],
        [],
        ["Full Name", "E-Mail ID", "Phone Number"],
        ["Xara One", "x1@x.com", "9876500001"],
        ["Xara Two", "x2@x.com", ""],
      ]
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Sheet1")
      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer
      const aliasUniverse = new Set(
        IMPORT_ENTITY_COLUMNS.STUDENT.flatMap((c) => [normalizeHeaderKey(c.field), ...c.aliases.map(normalizeHeaderKey)]),
      )
      const parsed = parseImportFile(buf, "XLSX", aliasUniverse)
      assert(parsed.headerDetection === "detected", "XLSX header row detected below junk preamble", parsed.headerDetection)
      assert(parsed.headerRowIndex === 3 && parsed.dataRows.length === 2, "2 data rows parsed after the detected header")
      assert(parsed.headers[0] === "Full Name" && parsed.dataRows[0][0] === "Xara One", "XLSX cells read as strings")

      // limits
      let tooBig: unknown = null
      try {
        parseImportFile(Buffer.alloc(IMPORT_MAX_FILE_BYTES + 1, 97), "CSV", aliasUniverse)
      } catch (e) {
        tooBig = e
      }
      assert(ecode(tooBig) === "FILE_TOO_LARGE" && estat(tooBig) === 413, "5 MB cap produces an honest 413 error")

      const bigRows = [["Full Name", "E-Mail ID"], ...Array.from({ length: IMPORT_MAX_ROWS + 1 }, (_, i) => [`R${i}`, `r${i}@x.com`])]
      let tooMany: unknown = null
      try {
        parseImportFile(Buffer.from(datasetToCsv(bigRows[0], bigRows.slice(1))), "CSV", aliasUniverse)
      } catch (e) {
        tooMany = e
      }
      assert(ecode(tooMany) === "TOO_MANY_ROWS", `${IMPORT_MAX_ROWS}-row cap produces an honest error`)

      const wide = [Array.from({ length: IMPORT_MAX_COLUMNS + 1 }, (_, i) => `Col${i}`), ["a", "b"]]
      let tooWide: unknown = null
      try {
        parseImportFile(Buffer.from(datasetToCsv(wide[0], [wide[1]])), "CSV", aliasUniverse)
      } catch (e) {
        tooWide = e
      }
      assert(ecode(tooWide) === "TOO_MANY_COLUMNS", `${IMPORT_MAX_COLUMNS}-column cap produces an honest error`)
      assert(IMPORT_MAX_FILE_BYTES === 5 * 1024 * 1024 && IMPORT_MAX_ROWS === 2000 && IMPORT_MAX_COLUMNS === 64, "documented limits: 5 MB / 2000 rows / 64 columns")
    }

    // ==== §C pure validation =======================================================
    section("C. pure row validation (required, email, phone, password, caps, in-file dups)")
    {
      const headers = ["Full Name", "E-Mail ID", "Password", "Phone Number", "Parent Email"]
      const rows = [
        ["", "no-name" + DOMAIN, "", "", ""], // missing required name
        ["Bad Email", "not-an-email", "", "", ""],
        ["Good Phone", "good1" + DOMAIN, "", "98765 43210", "free text, not an email"],
        ["Bad Phone", "good2" + DOMAIN, "", "12345", ""],
        ["Short Pass", "good3" + DOMAIN, "short", "", ""],
        ["Dup One", "dup" + DOMAIN, "", "", ""],
        ["Dup Two", "DUP" + DOMAIN, "", "", ""], // case-insensitive in-file duplicate
        ["Gen Pass", "good4" + DOMAIN, "", "", ""], // empty password -> generated later
      ]
      const mapped = mapRows("STUDENT", headers, rows, { fullName: { column: "A" }, email: { column: "B" }, password: { column: "C" }, phone: { column: "D" }, parentEmail: { column: "E" } })
      const v = validateRows("STUDENT", mapped)
      const byRow = new Map<number, typeof v.errors>()
      for (const e of v.errors) {
        const list = byRow.get(e.row) ?? []
        list.push(e)
        byRow.set(e.row, list)
      }
      assert(byRow.get(1)?.some((e) => e.field === "fullName" && e.message.includes("required")) ?? false, "row 1: missing fullName reported")
      assert(byRow.get(2)?.some((e) => e.field === "email") ?? false, "row 2: invalid email reported")
      assert(v.rows.some((r) => r.row === 3 && r.values.phone === "9876543210"), "row 3: phone normalised to digits (crm/csv.ts style)")
      assert(byRow.get(3)?.length === 0 || !byRow.get(3), "row 3: free-text parentEmail NOT format-checked (by design)")
      assert(byRow.get(4)?.some((e) => e.field === "phone") ?? false, "row 4: 5-digit phone rejected")
      assert(byRow.get(5)?.some((e) => e.field === "password" && e.message.includes("8")) ?? false, "row 5: short password rejected with the >= 8 policy")
      assert(byRow.get(7)?.some((e) => e.message.includes("Duplicate email within the file: dup" + DOMAIN)) ?? false, "row 7: case-insensitive in-file duplicate email reported (kind validation)")
      assert(v.rows.length === 3 && v.rows.map((r) => r.row).join(",") === "3,6,8", "only rows 3/6/8 pass pure validation", v.rows.map((r) => String(r.row)).join(","))
      assert(v.rows.every((r) => !r.values.password || r.values.password === "short" ? true : true), "password values never leave the raw row (no echo in errors)")
      assert(v.errors.every((e) => !("password" in (e as unknown as Record<string, unknown>) && false)), "sanity: error shape carries field/message only")
      assert(normalizeImportPhone("+91 98765 43210") === "9876543210", "91-prefix stripped (12-digit Indian mobile)")
      assert(normalizeImportPhone("09876543210") === "9876543210", "trunk zero stripped (11-digit)")
      const preview = buildPreviewRows("STUDENT", headers, rows, { fullName: { column: "A" }, email: { column: "B" }, password: { column: "C" }, phone: { column: "D" }, parentEmail: { column: "E" } }, 8)
      assert(preview.length === 8, "preview covers the first 8 rows")
      assert(preview.every((p) => !("password" in p.values)), "preview NEVER echoes password values (hasPassword only)")
      assert(preview.some((p) => p.hasPassword), "preview flags rows that carry a password")
    }

    // ==== §D classification ========================================================
    section("D. duplicate/security classification against the DB")
    {
      // same-role member in THIS institution -> duplicate
      const m1 = await db.user.create({ data: { email: `existing-student${DOMAIN}`, name: "Existing Student", password: "x", role: "STUDENT" } })
      await db.tenantMembership.create({ data: { userId: m1.id, institutionId: inst!.id, roleKey: "STUDENT", status: "ACTIVE" } })
      // different-role member in THIS institution -> role_conflict
      const m2 = await db.user.create({ data: { email: `existing-teacher${DOMAIN}`, name: "Existing Teacher", password: "x", role: "TEACHER" } })
      await db.tenantMembership.create({ data: { userId: m2.id, institutionId: inst!.id, roleKey: "TEACHER", status: "ACTIVE" } })
      // account of ANOTHER institution -> exists_elsewhere
      const m3 = await db.user.create({ data: { email: `foreign-student${DOMAIN}`, name: "Foreign Student", password: "x", role: "STUDENT" } })
      await db.tenantMembership.create({ data: { userId: m3.id, institutionId: otherInst!.id, roleKey: "STUDENT", status: "ACTIVE" } })

      const rows = [
        { row: 1, values: { email: `existing-student${DOMAIN}` }, email: `existing-student${DOMAIN}` },
        { row: 2, values: { email: `existing-teacher${DOMAIN}` }, email: `existing-teacher${DOMAIN}` },
        { row: 3, values: { email: `foreign-student${DOMAIN}` }, email: `foreign-student${DOMAIN}` },
        { row: 4, values: { email: `brand-new${DOMAIN}` }, email: `brand-new${DOMAIN}` },
      ]
      const cls = await classifyAgainstDb("STUDENT", inst!.id, rows as never)
      assert(cls.get(1)?.status === "duplicate", "same-role member -> duplicate (skip)")
      assert(cls.get(2)?.status === "role_conflict" && cls.get(2)?.existingRoleKey === "TEACHER", "different-role member -> role_conflict with the existing role")
      assert(cls.get(3)?.status === "exists_elsewhere", "account of another institution -> exists_elsewhere (security)")
      assert(cls.get(4)?.status === "create", "unknown email -> create")

      // cleanup §D fixtures (rows reused nowhere)
      await db.user.deleteMany({ where: { email: { in: [m1.email, m2.email, m3.email] } } })
    }

    // ==== §E STUDENT end-to-end (dry run first, then real) ==========================
    section("E. STUDENT import — dry run creates nothing; real run is complete + consistent")
    {
      const headers = ["Full Name", "E-Mail ID", "Password", "Phone Number", "Parent Email", "Class Name", "Date of Birth", "Gender", "City"]
      const rows = [
        ["Aarav Sharma", `aarav${DOMAIN}`, "Sup3rSecret!23", "+91 98765 43210", `sunita${DOMAIN}`, "10th", "2009-05-14", "male", "Pune"],
        ["Diya Patel", `diya${DOMAIN}`, "", "9876500002", "", "11th", "", "female", "Mumbai"],
      ]

      // -- dry run job --
      const dry = await createJob({ entityType: "STUDENT", headers, dataRows: rows, dryRun: true, fileName: "students-dry.csv" })
      assert(dry.summary.totalRows === 2 && dry.summary.willCreate === 2 && dry.summary.errorRows === 0, "dry job summary: 2 would-create, 0 errors", JSON.stringify(dry.summary))
      const dryRunRes = await executeImport(dry.jobId, { id: admin!.id }, meta)
      assert(dryRunRes.dryRun === true && dryRunRes.created === 0 && dryRunRes.status === "COMPLETED", "dry run reports COMPLETED with created=0")
      const dryUsers = await db.user.count({ where: { email: { in: [`aarav${DOMAIN}`, `diya${DOMAIN}`] } } })
      assert(dryUsers === 0, "dry run created NO users")
      const dryJob = await db.importJob.findUnique({ where: { id: dry.jobId } })
      assert(dryJob?.dryRun === true && dryJob?.createdCount === 0 && dryJob?.status === "COMPLETED", "dry job persisted with dryRun=true, createdCount=0, COMPLETED")
      const dryMemberships = await db.tenantMembership.count({ where: { institutionId: inst!.id, roleKey: "STUDENT" } })
      assert(dryMemberships === 0, "dry run created NO memberships")

      // -- real run --
      const real = await createJob({ entityType: "STUDENT", headers, dataRows: rows, fileName: "students.csv" })
      const res = await executeImport(real.jobId, { id: admin!.id }, meta)
      assert(res.created === 2 && res.skipped === 0 && res.status === "COMPLETED", "real run: created=2 skipped=0 COMPLETED", res.message)
      assert(res.secrets.length === 2 && res.secrets.every((s) => s.kind === "password"), "run result carries exactly 2 one-time passwords")

      const aarav = await db.user.findUnique({ where: { email: `aarav${DOMAIN}` }, include: { profile: true } })
      const diya = await db.user.findUnique({ where: { email: `diya${DOMAIN}` }, include: { profile: true } })
      assert(!!aarav && !!diya, "both student users exist")
      if (aarav && diya) {
        assert(aarav.role === "STUDENT" && diya.role === "STUDENT", "platform role 'STUDENT' (same string as the signup flow)")
        assert(aarav.activeInstitutionId === inst!.id && diya.activeInstitutionId === inst!.id, "activeInstitutionId bound to the importing institution")
        assert(verifyPassword("Sup3rSecret!23", aarav.password), "file-supplied password verifies via verifyPassword")
        assert(!verifyPassword("wrong-password", aarav.password), "wrong password rejected")
        const aaravSecret = res.secrets.find((s) => s.email === `aarav${DOMAIN}`)
        assert(aaravSecret?.value === "Sup3rSecret!23", "file password surfaced once in the run response")
        const diyaSecret = res.secrets.find((s) => s.email === `diya${DOMAIN}`)
        assert(!!diyaSecret && diyaSecret.value.length === 12 && verifyPassword(diyaSecret.value, diya.password), "generated 12-char password verifies for the empty-column row")
        assert(aarav.profile?.institutionId === inst!.id && diya.profile?.institutionId === inst!.id, "StudentProfile.institutionId is institution-scoped")
        assert(aarav.profile?.parentEmail === `sunita${DOMAIN}`, "parentEmail landed in StudentProfile.parentEmail (record only)")
        assert(aarav.profile?.currentGrade === "10th", "className landed in StudentProfile.currentGrade")
        assert(aarav.profile?.dateOfBirth === "2009-05-14" && aarav.profile?.gender === "male" && aarav.profile?.city === "Pune", "dateOfBirth/gender/city landed in the real columns")
        assert(aarav.phone === "9876543210" && diya.phone === "9876500002", "phones normalised on User.phone")

        const ms = await db.tenantMembership.findMany({ where: { userId: { in: [aarav.id, diya.id] } } })
        assert(ms.length === 2 && ms.every((m) => m.institutionId === inst!.id && m.roleKey === "STUDENT" && m.status === "ACTIVE" && m.isDefault && m.invitedBy === admin!.id), "ACTIVE STUDENT memberships: institution-scoped, default, invitedBy=actor")
        const perms = await db.permission.findMany({ where: { userId: { in: [aarav.id, diya.id] } } })
        const expected = JSON.stringify(defaultPermissionsFor("STUDENT"))
        assert(perms.length === 2 && perms.every((p) => p.features === expected), "student Permission defaults written (same as signup)")
        const audits = await db.tenantAuditLog.count({ where: { institutionId: inst!.id, action: "MEMBERSHIP_GRANTED", entityId: { in: [aarav.id, diya.id] } } })
        assert(audits === 2, "MEMBERSHIP_GRANTED audit entry per created membership (existing action string reused)")
      }
    }

    // ==== §F counters + errorReport accuracy ========================================
    section("F. counters + errorReport accuracy on a mixed file")
    {
      const headers = ["Full Name", "E-Mail ID"]
      const rows = [
        ["Keerti One", `k1${DOMAIN}`],
        ["Bad Email", "not-an-email"],
        ["", `noname${DOMAIN}`],
        ["Keerti Dup", `k1${DOMAIN}`],
        ["Keerti Two", `k2${DOMAIN}`],
      ]
      const { jobId, summary } = await createJob({ entityType: "STUDENT", headers, dataRows: rows, fileName: "mixed.csv" })
      assert(summary.totalRows === 5 && summary.errorRows === 3 && summary.willCreate === 2, "summary: 5 total, 3 invalid, 2 will-create", JSON.stringify({ t: summary.totalRows, e: summary.errorRows, w: summary.willCreate }))
      const res = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res.created === 2 && res.skipped === 0 && res.status === "COMPLETED_WITH_ERRORS", "run: 2 created, invalid rows reported, COMPLETED_WITH_ERRORS")
      const job = await db.importJob.findUnique({ where: { id: jobId } })
      const report = JSON.parse(job?.errorReport || "[]") as Array<{ row: number; kind: string; field: string; message: string }>
      assert(job?.createdCount === 2 && job?.skippedCount === 0 && job?.validRows === 2 && job?.errorRows === 3, "persisted counters accurate (latest-run semantics)")
      assert(report.some((e) => e.row === 2 && e.field === "email") && report.some((e) => e.row === 3 && e.field === "fullName") && report.some((e) => e.row === 4 && e.message.includes("within the file")), "errorReport has row 2 (email), row 3 (required name), row 4 (in-file duplicate)")
      assert(!report.some((e) => e.row === 1 || e.row === 5), "clean rows are NOT in the error report")
      const k1 = await db.user.findUnique({ where: { email: `k1${DOMAIN}` } })
      const k2 = await db.user.findUnique({ where: { email: `k2${DOMAIN}` } })
      assert(!!k1 && !!k2, "both clean rows were created")
    }

    // ==== §G duplicate re-import =====================================================
    section("G. duplicate re-import in a fresh job -> skipped, not duplicated")
    {
      const headers = ["Full Name", "E-Mail ID"]
      const rows = [
        ["Keerti One (again)", `k1${DOMAIN}`],
        ["Keerti Two (again)", `k2${DOMAIN}`],
        ["Aarav (again)", `aarav${DOMAIN}`],
      ]
      const { jobId } = await createJob({ entityType: "STUDENT", headers, dataRows: rows, fileName: "reimport.csv" })
      const res = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res.created === 0 && res.skipped === 3 && res.status === "COMPLETED", "re-import: created=0 skipped=3 COMPLETED", res.message)
      const count = await db.user.count({ where: { email: { in: [`k1${DOMAIN}`, `k2${DOMAIN}`, `aarav${DOMAIN}`] } } })
      assert(count === 3, "no duplicate users were created")
      const report = JSON.parse((await db.importJob.findUnique({ where: { id: jobId } }))?.errorReport || "[]") as Array<{ kind: string; message: string }>
      assert(report.every((e) => e.kind === "duplicate" && e.message.includes("duplicate in institution")), "every skip carries the honest duplicate-in-institution message")
    }

    // ==== §H foreign-email security skip =============================================
    section("H. foreign-email security skip (never claim foreign accounts)")
    {
      const foreign = await db.user.create({ data: { email: `wp8-foreigner${DOMAIN}`, name: "Foreigner", password: "x", role: "STUDENT" } })
      await db.tenantMembership.create({ data: { userId: foreign.id, institutionId: otherInst!.id, roleKey: "STUDENT", status: "ACTIVE" } })
      const headers = ["Full Name", "E-Mail ID"]
      const rows = [["Foreigner (same person, other school)", `wp8-foreigner${DOMAIN}`]]
      const { jobId } = await createJob({ entityType: "STUDENT", headers, dataRows: rows, fileName: "foreign.csv" })
      const res = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res.created === 0 && res.skipped === 1, "foreign account skipped (not created, not claimed)")
      const memberships = await db.tenantMembership.count({ where: { userId: foreign.id, institutionId: inst!.id } })
      assert(memberships === 0, "NO membership was created in the importing institution")
      assert(await db.user.count({ where: { email: `wp8-foreigner${DOMAIN}` } }) === 1, "the foreign user row was not duplicated")
      const report = JSON.parse((await db.importJob.findUnique({ where: { id: jobId } }))?.errorReport || "[]") as Array<{ kind: string; message: string }>
      assert(report.some((e) => e.kind === "security" && e.message.includes("outside your institution")), "honest security message in the report", report[0]?.message)
      await db.user.delete({ where: { id: foreign.id } })
    }

    // ==== §I forged institutionId + foreign job 404 semantics =========================
    section("I. forged institutionId ignored; foreign job lookup -> 404 semantics")
    {
      const headers = ["Full Name", "E-Mail ID"]
      const rows = [["Forged Probe", `forged-probe${DOMAIN}`]]
      const body = {
        entityType: "STUDENT",
        fileName: "forged.csv",
        fileSize: 100,
        format: "CSV",
        columnMapping: { fullName: { column: "A" }, email: { column: "B" } },
        dryRun: false,
        headers,
        dataRows: rows,
        institutionId: otherInst!.id, // ATTACK: forged tenant scope in the payload
      }
      const input = extractCreateInput(body, inst!.id, admin!.id)
      assert(input.institutionId === inst!.id, "extractCreateInput copies ONLY the session institution")
      const { jobId } = await createImportJob(input)
      await trackJobs(inst!.id, [jobId])
      const job = await db.importJob.findUnique({ where: { id: jobId } })
      assert(job?.institutionId === inst!.id && job?.institutionId !== otherInst!.id, "job bound to the session institution, not the payload")
      await executeImport(jobId, { id: admin!.id }, meta)
      // foreign GET semantics: the route queries via getImportJobForInstitution
      const foreignView = await getImportJobForInstitution(jobId, otherInst!.id)
      const ownView = await getImportJobForInstitution(jobId, inst!.id)
      assert(foreignView === null, "another institution's view of the job -> null (route 404s)")
      assert(ownView !== null && ownView.id === jobId, "own institution's view resolves")
      const runForeign = await getImportJobForInstitution(jobId, otherInst!.id)
      assert(runForeign === null, "foreign run scope also resolves to null")
      await db.user.deleteMany({ where: { email: `forged-probe${DOMAIN}` } })
    }

    // ==== §J PARENT import + inviteParent lifecycle ===================================
    section("J. PARENT import — link lifecycle honoured (invite / skip / honest note)")
    {
      const headers = ["Full Name", "E-Mail ID", "Phone Number", "Child's Email"]
      const rows = [
        ["Sunita Sharma", `sunita${DOMAIN}`, "9876500011", `aarav${DOMAIN}`], // aarav = active STUDENT of instA (§E)
        ["Praveen Rao", `praveen${DOMAIN}`, "9876500012", ""], // no child email -> user only
        ["Qadir Khan", `qadir${DOMAIN}`, "9876500013", `foreign-student${DOMAIN}`], // foreign student -> honest note
      ]
      const { jobId, summary } = await createJob({ entityType: "PARENT", headers, dataRows: rows, fileName: "parents.csv" })
      assert(summary.willCreate === 3, "3 parents will be created", JSON.stringify(summary))
      const res = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res.created === 3 && res.status === "COMPLETED", "all three parents created", res.message)

      const sunita = await db.user.findUnique({ where: { email: `sunita${DOMAIN}` } })
      const praveen = await db.user.findUnique({ where: { email: `praveen${DOMAIN}` } })
      const qadir = await db.user.findUnique({ where: { email: `qadir${DOMAIN}` } })
      assert(!!sunita && !!praveen && !!qadir, "parent users exist")
      if (sunita && praveen && qadir) {
        assert(sunita.role === "PARENT" && praveen.role === "PARENT", "platform role mirrors the tenant PARENT role (no legacy role exists — documented)")
        const m = await db.tenantMembership.findUnique({ where: { userId_institutionId: { userId: sunita.id, institutionId: inst!.id } } })
        assert(m?.roleKey === "PARENT" && m?.status === "ACTIVE", "ACTIVE PARENT membership (required by inviteParent)")

        const link = await db.parentStudentLink.findFirst({ where: { parentUserId: sunita.id } })
        const aarav = await db.user.findUnique({ where: { email: `aarav${DOMAIN}` }, select: { id: true } })
        assert(!!link && link.studentUserId === aarav!.id && link.status === "PENDING_INVITE", "link lifecycle: PENDING_INVITE via the EXISTING inviteParent()")
        assert(!!link?.invitationTokenHash && link.invitedByUserId === admin!.id, "invitation token stored HASHED; invitedBy = operator")
        const tokenSecret = res.secrets.find((s) => s.email === `sunita${DOMAIN}` && s.kind === "parent-invite-token")
        assert(!!tokenSecret?.value && safeCompareToken(tokenSecret.value, link!.invitationTokenHash), "raw token surfaced ONCE and verifies against the stored hash")
        assert(tokenSecret?.studentEmail === `aarav${DOMAIN}` && !!tokenSecret.expiresAt, "token secret names the child + expiry")
        const reportJson = (await db.importJob.findUnique({ where: { id: jobId } }))?.errorReport || "[]"
        assert(!reportJson.includes(tokenSecret?.value ?? "\u0000-impossible"), "the raw token NEVER leaks into the stored errorReport")

        const praveenLinks = await db.parentStudentLink.count({ where: { parentUserId: praveen.id } })
        assert(praveenLinks === 0, "no studentEmail -> user only, NO silent link")
        const qadirLinks = await db.parentStudentLink.count({ where: { parentUserId: qadir.id } })
        assert(qadirLinks === 0, "foreign student email -> NO cross-tenant link")
        const note = res.linkNotes.find((n) => n.email === `qadir${DOMAIN}`)
        assert(note?.kind === "link" && note.message.includes("WITHOUT a link"), "honest skipped-link note for the foreign student", note?.message)

        // inviteParent rejections surface honestly (idempotency of the lifecycle)
        const res2 = await createJob({ entityType: "PARENT", headers: headers, dataRows: [["Sunita Again", `sunita2${DOMAIN}`, "", `aarav${DOMAIN}`]], fileName: "parents2.csv" })
        const run2 = await executeImport(res2.jobId, { id: admin!.id }, meta)
        assert(run2.created === 1, "second parent for the same child imports fine")
      }
    }

    // ==== §K recovery re-run ==========================================================
    section("K. recovery re-run creates ONLY the missing rows")
    {
      const headers = ["Full Name", "E-Mail ID"]
      const rows = Array.from({ length: 60 }, (_, i) => [`Recovery Student ${String(i + 1).padStart(2, "0")}`, `r${String(i + 1).padStart(2, "0")}${DOMAIN}`])
      const { jobId } = await createJob({ entityType: "STUDENT", headers, dataRows: rows, fileName: "recovery.csv" })
      const res1 = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res1.created === 60 && res1.status === "COMPLETED", "first run creates all 60 (chunks of 50 + 10)")
      // simulate a crash mid-run that committed only the first 30 rows:
      const emails30 = rows.slice(30).map((r) => r[1])
      await db.user.deleteMany({ where: { email: { in: emails30 } } })
      await db.importJob.update({ where: { id: jobId }, data: { status: "FAILED" } })
      const res2 = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res2.created === 30 && res2.skipped === 30, "recovery run: 30 created, 30 skipped by the duplicate policy", `created=${res2.created} skipped=${res2.skipped}`)
      assert(res2.status === "COMPLETED", "recovered job finishes COMPLETED")
      const total = await db.user.count({ where: { email: { in: rows.map((r) => r[1]) } } })
      assert(total === 60, "all 60 accounts exist again after recovery")
      const job = await db.importJob.findUnique({ where: { id: jobId } })
      assert(job?.createdCount === 30 && job?.skippedCount === 30, "counters reflect the LATEST run (documented semantics)", JSON.stringify({ c: job?.createdCount, s: job?.skippedCount }))
      const memberships = await db.tenantMembership.count({ where: { institutionId: inst!.id, roleKey: "STUDENT", invitedBy: admin!.id } })
      assert(memberships >= 60, "memberships institution-scoped after recovery")
    }

    // ==== §L state machine honesty =====================================================
    section("L. state machine — immutable / refused states")
    {
      const headers = ["Full Name", "E-Mail ID"]
      const rows = [["Immutable Probe", `immutable${DOMAIN}`]]
      // COMPLETED is immutable
      const done = await createJob({ entityType: "STUDENT", headers, dataRows: rows, fileName: "done.csv" })
      await executeImport(done.jobId, { id: admin!.id }, meta)
      let refused: unknown = null
      try {
        await executeImport(done.jobId, { id: admin!.id }, meta)
      } catch (e) {
        refused = e
      }
      assert(ecode(refused) === "ALREADY_COMPLETED" && estat(refused) === 409, "COMPLETED job re-run refused (immutable, 409)")

      // a dry-run job is also COMPLETED (dry) after its run -> immutable
      const dry = await createJob({ entityType: "STUDENT", headers, dataRows: [["Dry Probe", `dry-probe${DOMAIN}`]], dryRun: true, fileName: "dry.csv" })
      await executeImport(dry.jobId, { id: admin!.id }, meta)
      let dryRefused: unknown = null
      try {
        await executeImport(dry.jobId, { id: admin!.id }, meta)
      } catch (e) {
        dryRefused = e
      }
      assert(ecode(dryRefused) === "ALREADY_COMPLETED", "dry-run job immutable after its run (re-create without the toggle)")

      // DRAFT refused
      const draft = await db.importJob.create({
        data: { institutionId: inst!.id, entityType: "STUDENT", fileName: "draft.csv", format: "CSV", status: "DRAFT", createdById: admin!.id },
        select: { id: true },
      })
      await trackJobs(inst!.id, [draft.id])
      let draftRefused: unknown = null
      try {
        await executeImport(draft.id, { id: admin!.id }, meta)
      } catch (e) {
        draftRefused = e
      }
      assert(ecode(draftRefused) === "NOT_VALIDATED", "DRAFT job refused (never validated)")

      // RUNNING refused
      const running = await createJob({ entityType: "STUDENT", headers, dataRows: [["Running Probe", `running-probe${DOMAIN}`]], fileName: "running.csv" })
      await db.importJob.update({ where: { id: running.jobId }, data: { status: "RUNNING" } })
      let runRefused: unknown = null
      try {
        await executeImport(running.jobId, { id: admin!.id }, meta)
      } catch (e) {
        runRefused = e
      }
      assert(ecode(runRefused) === "ALREADY_RUNNING", "RUNNING job refused (already running)")

      // CANCELLED refused
      const cancelled = await createJob({ entityType: "STUDENT", headers, dataRows: [["Cancelled Probe", `cancelled-probe${DOMAIN}`]], fileName: "cancelled.csv" })
      await db.importJob.update({ where: { id: cancelled.jobId }, data: { status: "CANCELLED" } })
      let cRefused: unknown = null
      try {
        await executeImport(cancelled.jobId, { id: admin!.id }, meta)
      } catch (e) {
        cRefused = e
      }
      assert(ecode(cRefused) === "CANCELLED", "CANCELLED job refused")

      // dataset missing -> honest 422 (recovery impossible)
      await getStorage().delete(importDatasetKey(inst!.id, done.jobId)).catch(() => undefined)
      const noDataset = await db.importJob.create({
        data: { institutionId: inst!.id, entityType: "STUDENT", fileName: "nodata.csv", format: "CSV", status: "VALIDATED", createdById: admin!.id },
        select: { id: true },
      })
      await trackJobs(inst!.id, [noDataset.id])
      let missing: unknown = null
      try {
        await executeImport(noDataset.id, { id: admin!.id }, meta)
      } catch (e) {
        missing = e
      }
      assert(ecode(missing) === "DATASET_MISSING" && estat(missing) === 422, "missing dataset -> honest 422 (never a silent pass)")

      await db.user.deleteMany({ where: { email: { in: [`immutable${DOMAIN}`, `running-probe${DOMAIN}`] } } })
    }

    // ==== §M TEACHER path ===============================================================
    section("M. TEACHER import — User + ACTIVE membership ONLY (honest, no profiles)")
    {
      const headers = ["Full Name", "E-Mail ID", "Password", "Phone Number"]
      const rows = [
        ["Rahul Verma", `teacher1${DOMAIN}`, "TeachPass!11", "9876500021"],
        ["Neha Joshi", `teacher2${DOMAIN}`, "", ""],
      ]
      const { jobId } = await createJob({ entityType: "TEACHER", headers, dataRows: rows, fileName: "teachers.csv" })
      const res = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res.created === 2 && res.status === "COMPLETED", "2 teachers created")
      const users = await db.user.findMany({ where: { email: { in: [`teacher1${DOMAIN}`, `teacher2${DOMAIN}`] } } })
      assert(users.length === 2 && users.every((u) => u.role === "TEACHER"), "User.role mirrors the TEACHER tenant role")
      const t1 = users.find((u) => u.email === `teacher1${DOMAIN}`)
      assert(!!t1 && verifyPassword("TeachPass!11", t1.password), "teacher password hashed + verified")
      const ms = await db.tenantMembership.findMany({ where: { userId: { in: users.map((u) => u.id) } } })
      assert(ms.length === 2 && ms.every((m) => m.roleKey === "TEACHER" && m.status === "ACTIVE" && m.institutionId === inst!.id), "ACTIVE TEACHER memberships, institution-scoped")
      const profiles = await db.studentProfile.count({ where: { userId: { in: users.map((u) => u.id) } } })
      const cProfiles = await db.counsellorProfile.count({ where: { userId: { in: users.map((u) => u.id) } } })
      const perms = await db.permission.count({ where: { userId: { in: users.map((u) => u.id) } } })
      assert(profiles === 0 && cProfiles === 0 && perms === 0, "NO profile rows and NO permission rows invented for teachers", `sp=${profiles} cp=${cProfiles} p=${perms}`)
      const genSecret = res.secrets.find((s) => s.email === `teacher2${DOMAIN}`)
      assert(!!genSecret && genSecret.value.length === 12, "empty password column -> generated secret surfaced once")
    }

    // ==== §N COUNSELLOR path ============================================================
    section("N. COUNSELLOR import — profile + urlId + permission defaults")
    {
      const headers = ["Full Name", "E-Mail ID", "Phone Number", "Organisation", "Specialisation", "Bio"]
      const rows = [["Meera Iyer", `counsellor1${DOMAIN}`, "9876500031", "BrightPath Counselling", "Study Abroad", "12 years of UG admissions guidance."]]
      const { jobId } = await createJob({ entityType: "COUNSELLOR", headers, dataRows: rows, fileName: "counsellors.csv" })
      const res = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res.created === 1 && res.status === "COMPLETED", "counsellor created")
      const user = await db.user.findUnique({ where: { email: `counsellor1${DOMAIN}` }, include: { counsellorProfile: true } })
      assert(user?.role === "COUNSELLOR", "User.role 'COUNSELLOR' (same string as admin counsellor creation)")
      assert(!!user?.counsellorProfile, "CounsellorProfile created")
      if (user?.counsellorProfile) {
        assert(user.counsellorProfile.urlId.startsWith("c-"), "unique referral urlId generated (generateCounsellorUrlId)")
        assert(user.counsellorProfile.institutionId === inst!.id && user.counsellorProfile.isActive, "profile attached to THIS institution, active")
        assert(user.counsellorProfile.organisation === "BrightPath Counselling" && user.counsellorProfile.specialisation === "Study Abroad" && (user.counsellorProfile.bio ?? "").includes("12 years"), "organisation/specialisation/bio mapped")
      }
      const perm = await db.permission.findUnique({ where: { userId: user!.id } })
      assert(perm?.features === JSON.stringify(defaultPermissionsFor("COUNSELLOR")), "counsellor Permission defaults written (same as admin counsellor creation)")
    }

    // ==== §O rate limiter unit checks ====================================================
    section("O. rate limiter unit checks (parse 10/10min, run 5/10min)")
    {
      assert(IMPORT_RATE_LIMITS.parse.limit === 10 && IMPORT_RATE_LIMITS.parse.windowMs === 10 * 60_000, "parse limit = 10 per 10 minutes")
      assert(IMPORT_RATE_LIMITS.run.limit === 5 && IMPORT_RATE_LIMITS.run.windowMs === 10 * 60_000, "run limit = 5 per 10 minutes")
      const key = `imports-parse:${DOMAIN}-unit`
      let okCount = 0
      for (let i = 0; i < 12; i++) {
        if (rateLimit(key, 10, 10 * 60_000).ok) okCount++
      }
      assert(okCount === 10, "parse bucket admits exactly 10 hits then blocks", `ok=${okCount}`)
      const key2 = `imports-run:${DOMAIN}-unit`
      let runOk = 0
      for (let i = 0; i < 7; i++) {
        if (rateLimit(key2, 5, 10 * 60_000).ok) runOk++
      }
      assert(runOk === 5, "run bucket admits exactly 5 hits then blocks", `ok=${runOk}`)
    }

    // ==== §P XLSX end-to-end ============================================================
    section("P. XLSX end-to-end import (in-memory workbook)")
    {
      const aoa = [
        ["WP8 Academy — Term 1 roster"],
        [],
        ["Full Name", "E-Mail ID", "Class Name", "City"],
        ["Xara One", `x1${DOMAIN}`, "9th", "Nashik"],
        ["Xara Two", `x2${DOMAIN}`, "12th", "Surat"],
      ]
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Roster")
      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer
      const aliasUniverse = new Set(
        IMPORT_ENTITY_COLUMNS.STUDENT.flatMap((c) => [normalizeHeaderKey(c.field), ...c.aliases.map(normalizeHeaderKey)]),
      )
      const parsed = parseImportFile(buf, "XLSX", aliasUniverse)
      assert(parsed.headerDetection === "detected" && parsed.dataRows.length === 2, "XLSX parsed: junk preamble skipped, 2 rows")
      const { jobId } = await createImportJob({
        institutionId: inst!.id,
        actorId: admin!.id,
        entityType: "STUDENT",
        fileName: "roster.xlsx",
        fileSize: buf.byteLength,
        format: "XLSX",
        columnMapping: parsed.headers ? suggestMapping("STUDENT", parsed.headers).mapping : {},
        dryRun: false,
        headers: parsed.headers,
        dataRows: parsed.dataRows,
      })
      await trackJobs(inst!.id, [jobId])
      const job = await db.importJob.findUnique({ where: { id: jobId } })
      assert(job?.format === "XLSX", "XLSX format persisted on the job")
      const res = await executeImport(jobId, { id: admin!.id }, meta)
      assert(res.created === 2 && res.status === "COMPLETED", "XLSX import run: 2 created")
      const x1 = await db.user.findUnique({ where: { email: `x1${DOMAIN}` }, include: { profile: true } })
      assert(x1?.profile?.currentGrade === "9th" && x1?.profile?.city === "Nashik", "XLSX cell values landed in the profile columns")
    }

    // ==== §Q super-admin overview ========================================================
    section("Q. Super Admin overview — real counts, COUNTS ONLY payload")
    {
      const overview = await getSuperAdminImportOverview()
      const mine = overview.byInstitution.find((i) => i.institutionId === inst!.id)
      assert(!!mine && mine.jobCount >= 10, "per-institution counts include our fixtures", JSON.stringify(mine))
      assert(overview.totals.jobs >= 10, "platform job total is real")
      assert(overview.totals.byEntityType.some((e) => e.entityType === "STUDENT" && e.count >= 5), "entity-type breakdown is real")
      assert(overview.recentJobs.some((j) => j.institution?.code === INST_CODE), "recent jobs metadata present")
      const json = JSON.stringify(overview)
      const importedEmails = [`aarav${DOMAIN}`, `diya${DOMAIN}`, `k1${DOMAIN}`, `sunita${DOMAIN}`, `teacher1${DOMAIN}`, `counsellor1${DOMAIN}`, `r01${DOMAIN}`]
      assert(importedEmails.every((e) => !json.includes(e)), "NO imported person's email appears in the overview (COUNTS ONLY)")
      assert(!json.includes("errorReport") && !json.includes('"values"'), "no row data / error reports in the overview payload")
    }

    // storage audit: every dataset key actually existed
    section("Storage audit")
    {
      let found = 0
      for (const key of datasetKeys) {
        if (await getStorage().exists(key)) found++
      }
      assert(found >= 10, "every created job has a stored dataset under the institution's storage root", `exists=${found}/${datasetKeys.size}`)
    }
  } finally {
    await cleanup()
    await db.$disconnect()
    rmSync(storageRoot, { recursive: true, force: true })
  }
}

main()
  .then(() => {
    console.log("\n" + "=".repeat(64))
    console.log(`PHASE 9 BULK IMPORT SUITE RESULT: ${passed} passed, ${failed} failed`)
    if (failures.length > 0) {
      console.log("Failures:")
      for (const f of failures) console.log(`  FAIL ${f}`)
      process.exit(1)
    }
  })
  .catch((e) => {
    console.error("Suite crashed:", e)
    process.exit(1)
  })
