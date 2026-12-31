// ============================================================================
// PHASE 6 — Parent invitation acceptance (parent side, authenticated)
// POST /api/parent/links/accept  { token }
// The token alone is NOT enough: the caller must be an authenticated PARENT
// member of the link's institution, and must match the link's parentUserId.
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireUser } from "@/lib/session"
import { acceptParentInvitation } from "@/lib/crm/parents"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRateLimit } from "@/lib/rate-limit"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({ token: z.string().min(10).max(200) })

export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const meta = requestMeta(req)
    assertRateLimit(`parent-accept:${user.id}`, 10, 60_000)

    const body = schema.parse(await req.json())

    // find pending invitations for THIS parent (any of their institutions)
    const memberships = await db.tenantMembership.findMany({
      where: { userId: user.id, status: "ACTIVE", roleKey: "PARENT" },
      select: { institutionId: true },
    })
    if (memberships.length === 0) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "You do not hold an active parent membership in any institution" },
        { status: 403 },
      )
    }

    for (const m of memberships) {
      const result = await acceptParentInvitation(user.id, m.institutionId, body.token, meta)
      if (result.ok) {
        return NextResponse.json({ accepted: true, linkId: result.linkId })
      }
    }

    return NextResponse.json(
      { error: "VALIDATION", message: "No pending invitation matched this token for your accounts" },
      { status: 400 },
    )
  } catch (e) {
    return crmErrorResponse(e)
  }
}
