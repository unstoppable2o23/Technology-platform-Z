// ============================================================================
// PHASE 9 (WP-8) — POST /api/super-admin/data-imports/overview
// ============================================================================
// Platform-wide bulk-import aggregates for the Super Admin "Data imports"
// page. COUNTS ONLY:
//   - totals (jobs, per status, per entity type)
//   - per-institution import counts (job/row/created/skipped counters)
//   - the 25 most recent jobs as metadata rows (status, counters, institution
//     name/code, created-by name) — NO row data, NO emails of imported
//     people, NO error reports. Tenant data stays inside tenant APIs.
//
// Guard: the existing platform Super Admin guard (requireSuperAdmin) +
// platform transaction (RLS-safe).
// ============================================================================

import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { getSuperAdminImportOverview } from "@/lib/importer/runner"

export const dynamic = "force-dynamic"

export async function POST() {
  try {
    await requireSuperAdmin()
    // PHASE 3: ImportJob rows live in an RLS-protected table — read them
    // inside a platform transaction, same posture as the other super-admin APIs.
    const overview = await withPlatformTransaction(() => getSuperAdminImportOverview())
    return NextResponse.json(overview)
  } catch (e) {
    return tenantErrorResponse(e)
  }
}
