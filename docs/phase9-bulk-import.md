# Phase 9 — Bulk Import (institution-scoped)

Institution admins can import **students, counsellors, teachers and parents**
from CSV or XLSX files. Every imported record belongs to the authenticated
institution — the institution id is taken from the server session on every
request and any institution id supplied by the browser is ignored.

## Surfaces

| Surface | Who | Path |
| --- | --- | --- |
| Import wizard (upload → map → preview → run → result) | Institution admin (`manage_institution_users`) | `/institution/settings/imports` |
| Import history + recovery | Institution admin | same page, below the wizard |
| Platform-wide overview (counts only) | Super Admin | `/super-admin/data-imports` |

## APIs

| Method & path | Purpose | Limits |
| --- | --- | --- |
| `POST /api/institution/imports/parse` (multipart) | header detection, mapping suggestion, 8-row preview, validation of preview rows | 10 / 10 min |
| `POST /api/institution/imports` | create + validate a job (`entityType`, `fileName`, `format`, `columnMapping`, `dryRun`) | — |
| `POST /api/institution/imports/[id]/run` | execute the job (batch creation) | 5 / 10 min |
| `GET /api/institution/imports` | job history (paginated) | — |
| `GET /api/institution/imports/[id]` | job detail incl. per-row error report | tenant-checked (foreign job ids → 404) |
| `POST /api/super-admin/data-imports/overview` | platform aggregates — counts only, no row data | super-admin guard |

## Limits & processing

- Max file size **5 MB**, max **2000** data rows, max 64 columns.
- Rows are created in **chunks of 50**; per-row errors are captured in the job's
  `errorReport` JSON (`[{row, field, message, kind, email?}]`) and never abort
  the whole batch.
- Passwords: hashed with the platform PBKDF2 helper; a random 12-character
  password is generated when the column is empty (the clear value is returned
  ONCE in the run response for new accounts — never stored in clear).

## Column catalogue

`fullName` and `email` are required for every entity type. Optional columns
(the authoritative catalogue lives in `src/lib/importer/entity-schemas.ts` and
drives the mapping UI):

| Entity | Optional columns → target |
| --- | --- |
| STUDENT | `password` → `User.password` (hashed); `phone` → `User.phone`; `parentEmail` → `StudentProfile.parentEmail` (free text — does NOT create a parent account); `className` → `StudentProfile.currentGrade`; `dateOfBirth`, `gender`, `city` → StudentProfile columns |
| COUNSELLOR | `password`, `phone`; `organisation` → `CounsellorProfile`; `specialisation`; `bio` |
| TEACHER | `password`, `phone` — creates `User` + ACTIVE `TEACHER` `TenantMembership` only (no teacher profile model exists — stated honestly) |
| PARENT | `password`, `phone`, `studentEmail` |

Header auto-matching: aliases are compared lowercase with punctuation stripped
(e.g. "E-Mail ID" matches `email`). Unmapped *known* fields are reported; an
explicit mapping that references an unknown field is rejected (422).

### Duplicate & security policy

1. **Within-file** duplicate emails → every duplicate row errors.
2. **Email exists with a membership in THIS institution** (same role) →
   `duplicate in institution` → skipped, never recreated (this is what makes
   recovery safe).
3. **Email exists without membership in this institution** (platform-wide
   unique emails) → skipped with the security note *"email exists outside your
   institution"* — foreign accounts are never claimed, linked or modified.
4. Student `rollNumber`-style uniqueness: StudentProfile has **no rollNumber
   column** (honesty note in code); if the schema gains one, the catalogue and
   this policy must be extended together.
5. A forged `institutionId` in any request body is ignored; jobs are always
   bound to the session's institution and GET-by-id is tenant-checked (404 for
   foreign jobs) — covered by the regression suite.

### PARENT links

Importing a parent with `studentEmail` **does not silently link** the pair: the
runner calls the existing `inviteParent()` lifecycle (PENDING_INVITE +
single-use token). The raw invitation token is returned once in the run
response, exactly like the manual invite endpoint. Without `studentEmail` (or
when the student is not in this institution) the parent account is created and
the link is reported as skipped with a note.

## Job lifecycle

```
DRAFT → VALIDATED → RUNNING → COMPLETED | COMPLETED_WITH_ERRORS
                  ↘ FAILED (job-level failure; re-runnable)
dryRun=true → validates and counts, creates nothing
COMPLETED / COMPLETED dry-run → immutable (re-run refused)
FAILED / COMPLETED_WITH_ERRORS → recovery re-run: already-created rows are
detected by the duplicate policy and skipped, only remaining rows are created
```

Counters on the job row (`totalRows`, `validRows`, `errorRows`, `createdCount`,
`skippedCount`) are updated as the run progresses; the run response and job
detail expose them plus the full error report.

## Operator how-to (institution admin)

1. `/institution/settings/imports` → pick the entity type.
2. Upload a `.csv`/`.xlsx` file (first sheet; row 1 = headers).
3. Check the suggested column mapping; adjust the dropdowns if needed.
4. Review the validation preview (green = will import; red = per-row reason).
5. Optionally run a **dry run** first (validates all rows, writes nothing).
6. Run the import. Download the error report if any rows failed, fix the file,
   and re-run — existing rows are skipped automatically (safe recovery).
7. Share one-time passwords/parent invitation tokens from the run result
   immediately; they are shown once.

## Honest limitations

- XLSX parsing reads values as displayed text; formula results are read, not
  formulas. Styled merges beyond the first sheet are out of scope.
- No `section`/`rollNumber` columns exist in StudentProfile — those spreadsheet
  columns are deliberately not mapped anywhere rather than written into a wrong
  field (schema extension is a prerequisite; documented in code).
- TEACHER import has no profile model to populate by design.
- The Super Admin overview is aggregate counts only — student-level data is
  never surfaced there (tenant isolation).
