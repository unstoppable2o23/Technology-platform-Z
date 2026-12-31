// ============================================================================
// PHASE 6 — Parent link lifecycle actions (institution side)
// PATCH /api/institution/parents/links/[id] — action: verify | revoke
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireParentEngagementAccess } from "@/lib/crm/access"
import { verifyParentLink, revokeParentLink } from "@/lib/crm/parents"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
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

    const link = await db.parentStudentLink.findUnique({ where: { id } })
    if (!link) throw new Error("NOT_FOUND")
    assertRecordTenant(link.institutionId, access.institution.id, "ParentStudentLink")

    const body = schema.parse(await req.json())

    if (body.action === "verify") {
      const result = await verifyParentLink(access.institution.id, link.id, access.user.id, meta)
      if (!result.ok) {
        return NextResponse.json({ error: "VALIDATION", message: result.error }, { status: 400 })
      }
      return NextResponse.json({ status: "ACTIVE" })
    }

    await revokeParentLink(access.institution.id, link.id, access.user.id, meta)
    return NextResponse.json({ status: "REVOKED" })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
