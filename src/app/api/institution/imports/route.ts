// ============================================================================
// PHASE 9 (WP-8) — /api/institution/imports
// ============================================================================
// POST — create + validate an import job.
//   JSON body: { entityType, fileName, fileSize, format, columnMapping,
//                dryRun, headers: string[], dataRows: string[][] }
//   The body carries the parsed grid from the wizard (headers + data rows).
//   SECURITY: the institution comes from the SESSION (requireActiveInstitution)
//   — an institutionId inside the payload is IGNORED, never trusted. The job
//   row is born VALIDATED with honest counters; nothing has been imported.
//
// GET — paginated import history for THIS institution only.
//
// Guard: institution scope + manage_institution_users. Rate limit:
// 10 creates / 10 min / user.
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireActiveInstitution } from "@/lib/tenant/guard"
import { assertRateLimit } from "@/lib/rate-limit"
import { createImportJob } from "@/lib/importer/runner"
import { IMPORT_RATE_LIMITS, importApiErrorResponse } from "@/lib/importer/api-helpers"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_users"] })
    assertRateLimit(`imports-create:${access.user.id}`, IMPORT_RATE_LIMITS.create.limit, IMPORT_RATE_LIMITS.create.windowMs)

    const body = (await req.json().catch(() => null)) as {
      entityType?: unknown
      fileName?: unknown
      fileSize?: unknown
      format?: unknown
      columnMapping?: unknown
      dryRun?: unknown
      headers?: unknown
      dataRows?: unknown
    } | null
    if (!body) {
      return NextResponse.json({ error: "VALIDATION", message: "A JSON body is required" }, { status: 400 })
    }

    // NOTE: any `institutionId` in the body is deliberately NOT read.
    const { jobId, summary, dryRun } = await createImportJob({
      institutionId: access.institution.id, // session institution — the ONLY scope
      actorId: access.user.id,
      entityType: typeof body.entityType === "string" ? body.entityType : "",
      fileName: typeof body.fileName === "string" ? body.fileName : "upload",
      fileSize: typeof body.fileSize === "number" && Number.isFinite(body.fileSize) ? Math.floor(body.fileSize) : null,
      format: typeof body.format === "string" ? body.format : "",
      columnMapping: body.columnMapping,
      dryRun: body.dryRun === true,
      headers: Array.isArray(body.headers) ? (body.headers as string[]) : [],
      dataRows: Array.isArray(body.dataRows) ? (body.dataRows as string[][]) : [],
    })

    return NextResponse.json(
      {
        ok: true,
        jobId,
        dryRun,
        summary,
        next: dryRun
          ? "Dry-run job created. Run it to see exactly what would happen — nothing will be created."
          : "Job validated. Run it to create the accounts.",
      },
      { status: 201 },
    )
  } catch (e) {
    return importApiErrorResponse(e)
  }
}

export async function GET(req: Request) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_users"] })
    const url = new URL(req.url)
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get("pageSize") || "20", 10) || 20))
    const status = url.searchParams.get("status")?.trim() || null
    const entityType = url.searchParams.get("entityType")?.trim() || null

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (status) where.status = status
    if (entityType) where.entityType = entityType

    const [total, jobs] = await Promise.all([
      db.importJob.count({ where }),
      db.importJob.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          entityType: true,
          fileName: true,
          fileSize: true,
          format: true,
          status: true,
          dryRun: true,
          totalRows: true,
          validRows: true,
          errorRows: true,
          createdCount: true,
          skippedCount: true,
          createdAt: true,
          startedAt: true,
          finishedAt: true,
          createdBy: { select: { name: true, email: true } },
        },
      }),
    ])

    return NextResponse.json({
      jobs,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    })
  } catch (e) {
    return importApiErrorResponse(e)
  }
}
