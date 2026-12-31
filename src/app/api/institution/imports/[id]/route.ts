// ============================================================================
// PHASE 9 (WP-8) — GET /api/institution/imports/[id]
// ============================================================================
// Job detail + parsed error report for THIS institution only. A job from
// another institution answers 404 (no information leak — not 403).
// One-time secrets (passwords / invite tokens) are NEVER returned here: they
// exist only in the run response, once.
// ============================================================================

import { NextResponse } from "next/server"
import { requireActiveInstitution } from "@/lib/tenant/guard"
import { getImportJobForInstitution } from "@/lib/importer/runner"
import { withTenantTransaction } from "@/lib/tenant/client"
import { importApiErrorResponse } from "@/lib/importer/api-helpers"

export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_users"] })
    const { id } = await ctx.params

    // PHASE 9 (WP-3b): ImportJob is an RLS-family table — the detail read runs
    // on the tenant transaction client (foreign jobs answer 404 as before).
    const job = await withTenantTransaction(access.institution.id, (tx) =>
      getImportJobForInstitution(id, access.institution.id, tx),
    )
    if (!job) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Import job not found" }, { status: 404 })
    }

    let errorReport: unknown = []
    try {
      const parsed = JSON.parse(job.errorReport || "[]")
      if (Array.isArray(parsed)) errorReport = parsed
    } catch {
      errorReport = [] // corrupted report is never surfaced as a crash
    }

    const { errorReport: _raw, ...safeJob } = job
    void _raw
    return NextResponse.json({
      job: {
        ...safeJob,
        createdAt: job.createdAt,
        startedAt: job.startedAt,
        finishedAt: job.finishedAt,
        updatedAt: job.updatedAt,
      },
      errorReport,
      reRunnable:
        job.status === "VALIDATED" || job.status === "FAILED" || job.status === "COMPLETED_WITH_ERRORS",
    })
  } catch (e) {
    return importApiErrorResponse(e)
  }
}
