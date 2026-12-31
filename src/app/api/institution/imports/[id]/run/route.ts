// ============================================================================
// PHASE 9 (WP-8) — POST /api/institution/imports/[id]/run
// ============================================================================
// Executes a VALIDATED job (or recovers a FAILED / COMPLETED_WITH_ERRORS one).
// The job's institution scope comes from the DB row — request bodies can
// never redirect it. Dry-run jobs stay dry. COMPLETED jobs are immutable.
//
// The response carries ONE-TIME secrets: generated passwords and parent
// invitation tokens. They are returned exactly once (never stored in plain
// text anywhere) — the operator must hand them to the imported users.
//
// Guard: institution scope + manage_institution_users. Rate limit:
// 5 runs / 10 min / user.
// ============================================================================

import { NextResponse } from "next/server"
import { requireActiveInstitution } from "@/lib/tenant/guard"
import { assertRateLimit } from "@/lib/rate-limit"
import { requestMeta } from "@/lib/tenant/audit"
import { executeImport, getImportJobForInstitution } from "@/lib/importer/runner"
import { withTenantTransaction } from "@/lib/tenant/client"
import { IMPORT_RATE_LIMITS, importApiErrorResponse } from "@/lib/importer/api-helpers"

export const dynamic = "force-dynamic"
export const maxDuration = 300

type Ctx = { params: Promise<{ id: string }> }

export async function POST(req: Request, ctx: Ctx) {
  try {
    const access = await requireActiveInstitution({ permissions: ["manage_institution_users"] })
    assertRateLimit(`imports-run:${access.user.id}`, IMPORT_RATE_LIMITS.run.limit, IMPORT_RATE_LIMITS.run.windowMs)
    const { id } = await ctx.params

    // Foreign job -> 404 BEFORE executing (the runner re-checks membership).
    // PHASE 9 (WP-3b): ImportJob is an RLS-family table — the pre-check read
    // runs on the tenant transaction client.
    const job = await withTenantTransaction(access.institution.id, (tx) =>
      getImportJobForInstitution(id, access.institution.id, tx),
    )
    if (!job) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Import job not found" }, { status: 404 })
    }

    // PHASE 9 (WP-3b): executeImport receives the session institution so its
    // job-row bookkeeping and classification run inside tenant transactions
    // (RLS-safe); the per-chunk creation keeps its withUserTransaction wrapper.
    const result = await executeImport(job.id, { id: access.user.id }, requestMeta(req), {
      institutionId: access.institution.id,
    })
    return NextResponse.json(result)
  } catch (e) {
    return importApiErrorResponse(e)
  }
}
