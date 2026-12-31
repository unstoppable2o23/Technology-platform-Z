// ============================================================================
// PHASE 6 — Parent link lifecycle actions (institution side)
// PATCH /api/institution/parents/links/[id] — action: verify | revoke
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes run on the
// withUserTransaction client (tenant GUC set); guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireParentEngagementAccess } from "@/lib/crm/access"
import { verifyParentLink, revokeParentLink } from "@/lib/crm/parents"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { withUserTransaction } from "@/lib/tenant/client"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({
  action: z.enum(["verify", "revoke"]),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireParentEngagementAccess()
    const { id } = await params
    const meta = requestMeta(req)

    const body = schema.parse(await req.json())

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const link = await tx.parentStudentLink.findUnique({ where: { id } })
      if (!link) throw new Error("NOT_FOUND")
      assertRecordTenant(link.institutionId, access.institution.id, "ParentStudentLink")

      if (body.action === "verify") {
        const result = await verifyParentLink(access.institution.id, link.id, access.user.id, meta, tx)
        if (!result.ok) {
          return NextResponse.json({ error: "VALIDATION", message: result.error }, { status: 400 })
        }
        return NextResponse.json({ status: "ACTIVE" })
      }

      await revokeParentLink(access.institution.id, link.id, access.user.id, meta, tx)
      return NextResponse.json({ status: "REVOKED" })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
