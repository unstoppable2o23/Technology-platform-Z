// ============================================================================
// PHASE 6 — Parent-student link management (institution side)
// GET  /api/institution/parents/links — list links (parent_engagement module)
// POST /api/institution/parents/links — invite a parent for a student
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse, paginationParams } from "@/lib/crm/api"
import { requireParentEngagementAccess } from "@/lib/crm/access"
import { inviteParent } from "@/lib/crm/parents"
import { requestMeta } from "@/lib/tenant/audit"
import { PARENT_RELATIONSHIPS, PARENT_ACCESS_SCOPES } from "@/lib/crm/constants"
import { assertRateLimit } from "@/lib/rate-limit"
import { z } from "zod"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireParentEngagementAccess()
    const url = new URL(req.url)
    const { skip, take, page, pageSize } = paginationParams(url)
    const status = url.searchParams.get("status")

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (status) where.status = status

    const [total, links] = await Promise.all([
      db.parentStudentLink.count({ where }),
      db.parentStudentLink.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: {
          parent: { select: { id: true, name: true, email: true } },
          student: { select: { id: true, name: true, email: true } },
        },
      }),
    ])

    return NextResponse.json({
      links,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      availableScopes: PARENT_ACCESS_SCOPES,
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const schema = z.object({
  studentUserId: z.string().min(1),
  parentUserId: z.string().min(1),
  relationship: z.enum(PARENT_RELATIONSHIPS).default("GUARDIAN"),
  accessScope: z.record(z.string(), z.boolean()).default({}),
})

export async function POST(req: Request) {
  try {
    const access = await requireParentEngagementAccess()
    const meta = requestMeta(req)
    assertRateLimit(`parent-invite:${access.user.id}`, 10, 60_000)

    const body = schema.parse(await req.json())
    const result = await inviteParent(
      {
        institutionId: access.institution.id,
        studentUserId: body.studentUserId,
        parentUserId: body.parentUserId,
        relationship: body.relationship,
        accessScope: body.accessScope,
        invitedByUserId: access.user.id,
      },
      meta,
    )
    if (!result.ok) {
      return NextResponse.json({ error: "VALIDATION", message: result.error }, { status: 400 })
    }

    // the raw token is returned ONCE — only its hash is stored
    return NextResponse.json(
      { linkId: result.linkId, invitationToken: result.invitationToken, expiresAt: result.expiresAt },
      { status: 201 },
    )
  } catch (e) {
    return crmErrorResponse(e)
  }
}
