// ============================================================================
// PHASE 6 — Communication centre
// GET  /api/institution/communications — history with honest statuses
// POST /api/institution/communications — prepare + deliver (or schedule)
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse, paginationParams, parseDate } from "@/lib/crm/api"
import { requireCommunicationsAccess } from "@/lib/crm/access"
import { prepareCommunication, providerStatuses, type Recipient } from "@/lib/crm/communications"
import { requestMeta, logTenantAudit } from "@/lib/tenant/audit"
import { assertRateLimit } from "@/lib/rate-limit"
import { COMMUNICATION_CHANNELS, COMMUNICATION_AUDIENCES } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireCommunicationsAccess()
    const url = new URL(req.url)
    const { skip, take, page, pageSize } = paginationParams(url)

    const channel = url.searchParams.get("channel")
    const status = url.searchParams.get("status")

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (channel && (COMMUNICATION_CHANNELS as readonly string[]).includes(channel)) where.channel = channel
    if (status) where.status = status

    const [total, records] = await Promise.all([
      db.communicationRecord.count({ where }),
      db.communicationRecord.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: { createdBy: { select: { id: true, name: true } } },
      }),
    ])

    return NextResponse.json({
      records,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      providers: providerStatuses(),
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const recipientSchema = z.object({
  userId: z.string().optional().nullable(),
  email: z.string().max(200).optional().nullable(),
  label: z.string().min(1).max(120),
})

const createSchema = z.object({
  channel: z.enum(COMMUNICATION_CHANNELS),
  audienceType: z.enum(COMMUNICATION_AUDIENCES),
  subject: z.string().max(200).optional().nullable(),
  body: z.string().min(1).max(20_000),
  recipients: z.array(recipientSchema).min(1).max(500),
  scheduledFor: z.string().datetime().optional().nullable(),
  relatedStudentUserId: z.string().optional().nullable(),
  relatedLeadId: z.string().optional().nullable(),
  relatedApplicationId: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  try {
    const access = await requireCommunicationsAccess()
    const meta = requestMeta(req)
    assertRateLimit(`comms-send:${access.user.id}`, 10, 60_000)

    const body = createSchema.parse(await req.json())

    // parent announcements must target ACTIVELY LINKED parents only
    if (body.channel === "ANNOUNCEMENT_PARENT") {
      const activeLinks = await db.parentStudentLink.count({
        where: { institutionId: access.institution.id, status: "ACTIVE" },
      })
      if (activeLinks === 0) {
        return NextResponse.json(
          { error: "VALIDATION", message: "No active parent links exist yet — parent announcements cannot be delivered" },
          { status: 400 },
        )
      }
    }

    // recipient userIds must belong to THIS institution (anti cross-tenant leak)
    const userIds = body.recipients.map((r) => r.userId).filter((x): x is string => Boolean(x))
    if (userIds.length > 0) {
      const memberships = await db.tenantMembership.count({
        where: { institutionId: access.institution.id, status: "ACTIVE", userId: { in: userIds } },
      })
      if (memberships !== userIds.length) {
        return NextResponse.json(
          { error: "VALIDATION", message: "One or more recipients are not active members of this institution" },
          { status: 400 },
        )
      }
    }

    const result = await prepareCommunication({
      institutionId: access.institution.id,
      channel: body.channel,
      audienceType: body.audienceType,
      subject: body.subject ?? null,
      body: body.body,
      recipients: body.recipients as Recipient[],
      scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
      relatedStudentUserId: body.relatedStudentUserId ?? null,
      relatedLeadId: body.relatedLeadId ?? null,
      relatedApplicationId: body.relatedApplicationId ?? null,
      createdById: access.user.id,
    })

    await logTenantAudit({
      institutionId: access.institution.id,
      actorUserId: access.user.id,
      action: "COMMUNICATION_PREPARED",
      entityType: "CommunicationRecord",
      entityId: result.id,
      newValue: { channel: body.channel, audienceType: body.audienceType, status: result.status, recipients: result.recipientCount },
      ...meta,
    })

    return NextResponse.json(result, { status: 201 })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
