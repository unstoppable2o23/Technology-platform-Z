// ============================================================================
// PHASE 9 (WP-8) — POST /api/institution/imports/parse
// ============================================================================
// multipart/form-data: `file` (CSV or XLSX) + `entityType` (+ optional
// `format`). Parses the upload, suggests a column mapping, previews the first
// 8 rows WITH pure validation reasons. Nothing is persisted here — job
// creation (and the authoritative duplicate/security classification) happens
// in POST /api/institution/imports.
//
// Guard: institution scope + manage_institution_users (same permission the
// user-management surfaces require). Rate limit: 10 parses / 10 min / user.
// ============================================================================

import { NextResponse } from "next/server"
import { requireActiveInstitution } from "@/lib/tenant/guard"
import { assertRateLimit } from "@/lib/rate-limit"
import {
  IMPORT_ENTITY_COLUMNS,
  IMPORT_ENTITY_TYPE_LABELS,
  entityAliasIndex,
  isImportEntityType,
  suggestMapping,
} from "@/lib/importer/entity-schemas"
import { isImportFormat, parseImportFile } from "@/lib/importer/parse"
import { buildPreviewRows } from "@/lib/importer/validate"
import { IMPORT_RATE_LIMITS, importApiErrorResponse } from "@/lib/importer/api-helpers"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_users"] })
    assertRateLimit(`imports-parse:${access.user.id}`, IMPORT_RATE_LIMITS.parse.limit, IMPORT_RATE_LIMITS.parse.windowMs)

    const form = await req.formData()
    const file = form.get("file")
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "VALIDATION", message: "Attach the CSV/XLSX file in the `file` field" },
        { status: 400 },
      )
    }
    const entityTypeRaw = form.get("entityType")
    if (!isImportEntityType(entityTypeRaw)) {
      return NextResponse.json(
        { error: "INVALID_ENTITY_TYPE", message: "entityType must be one of STUDENT, COUNSELLOR, TEACHER, PARENT" },
        { status: 422 },
      )
    }

    // Format: explicit form field wins; otherwise the file extension decides
    // (honest 422 when neither is conclusive).
    let formatRaw = form.get("format")
    if (typeof formatRaw !== "string" || !formatRaw) {
      const name = file.name.toLowerCase()
      formatRaw = name.endsWith(".xlsx") || name.endsWith(".xls") ? "XLSX" : name.endsWith(".csv") ? "CSV" : ""
    }
    if (!isImportFormat(formatRaw)) {
      return NextResponse.json(
        { error: "INVALID_FORMAT", message: "Could not determine the file format — pass format=CSV or format=XLSX" },
        { status: 422 },
      )
    }

    const bytes = Buffer.from(await file.arrayBuffer())
    const aliasUniverse = new Set(entityAliasIndex(entityTypeRaw).keys())
    const parsed = parseImportFile(bytes, formatRaw, aliasUniverse)
    const { mapping, unmappedHeaders } = suggestMapping(entityTypeRaw, parsed.headers)
    const preview = buildPreviewRows(entityTypeRaw, parsed.headers, parsed.dataRows, mapping, 8)

    return NextResponse.json({
      fileName: file.name,
      fileSize: file.size,
      format: formatRaw,
      entityType: entityTypeRaw,
      entityLabel: IMPORT_ENTITY_TYPE_LABELS[entityTypeRaw],
      headers: parsed.headers,
      // The full grid rides along so the stateless create call can echo it
      // back (bounded by IMPORT_MAX_ROWS x IMPORT_MAX_COLUMNS).
      dataRows: parsed.dataRows,
      headerDetection: parsed.headerDetection,
      totalRows: parsed.dataRows.length,
      suggestedMapping: mapping,
      unmappedHeaders,
      preview,
      // NOTE: preview validation is PURE (row-level) only — the duplicate /
      // security policy against existing accounts runs when the job is created.
      catalogue: IMPORT_ENTITY_COLUMNS[entityTypeRaw],
    })
  } catch (e) {
    return importApiErrorResponse(e)
  }
}
