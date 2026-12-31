// ============================================================================
// PHASE 6 — Communication detail + cancellation of scheduled sends
// GET   /api/institution/communications/[id]
// PATCH /api/institution/communications/[id]  (action: cancel — scheduled only)
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCommunicationsAccess } from "@/lib/crm/access"
import { requestMeta, logTenantAudit } from "@/lib/tenant/audit"
import { z } from "zod"

export const dynamic = "force-dynamic"

async function load(id: string, institutionId: string) {
  const rec = await db.communicationRecord.findUnique({
    where: { id },
    include: { createdBy: { select: { id: true, name: true } } },
  })
  if (!rec) throw new Error("NOT_FOUND")
  if (rec.institutionId !== institutionId) throw new Error("CROSS_TENANT_ACCESS")
  return rec
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCommunicationsAccess()
    const { id } = await params
    const record = await load(id, access.institution.id)
    return NextResponse.json({ record })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const schema = z.object({ action: z.literal("cancel") })

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCommunicationsAccess()
    const { id } = await params
    const meta = requestMeta(req)
    const record = await load(id, access.institution.id)

    const body = schema.parse(await req.json())
    if (record.status !== "SCHEDULED") {
      return NextResponse.json({ error: "VALIDATION", message: "Only scheduled communications can be cancelled" }, { status: 400 })
    }

    const updated = await db.communicationRecord.update({
      where: { id: record.id },
      data: { status: "CANCELLED" },
    })

    await logTenantAudit({
      institutionId: access.institution.id,
      actorUserId: access.user.id,
      action: "COMMUNICATION_CANCELLED",
      entityType: "CommunicationRecord",
      entityId: record.id,
      oldValue: { status: record.status },
      newValue: { status: "CANCELLED" },
      ...meta,
    })

    return NextResponse.json({ record: updated })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
