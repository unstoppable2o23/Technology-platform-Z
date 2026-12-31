// ============================================================================
// PHASE 6 — CRM bulk assignment
// POST /api/institution/crm/leads/bulk-assign  (crm_manage_all permission)
//
// PHASE 9 (WP-3b) — RLS rewiring: the whole batch runs inside the
// withUserTransaction client (tenant GUC set); guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmLeadsAccess } from "@/lib/crm/access"
import { bulkAssignLeads } from "@/lib/crm/leads"
import { requestMeta } from "@/lib/tenant/audit"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({
  leadIds: z.array(z.string().min(1)).min(1).max(200),
  assignedToUserId: z.string().min(1).nullable(),
})

export async function POST(req: Request) {
  try {
    const access = await requireCrmLeadsAccess("manage_all")
    const meta = requestMeta(req)
    assertRateLimit(`crm-bulk-assign:${access.user.id}`, 10, 60_000)

    const body = schema.parse(await req.json())
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const results = await bulkAssignLeads(
        access.institution.id,
        body.leadIds,
        body.assignedToUserId,
        access.user.id,
        meta,
        tx,
      )
      const ok = results.filter((r) => r.ok).length
      return NextResponse.json({ results, assigned: ok, failed: results.length - ok })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
