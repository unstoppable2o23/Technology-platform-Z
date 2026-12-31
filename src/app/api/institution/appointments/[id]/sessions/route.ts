// ============================================================================
// PHASE 6 — Counselling session notes
// POST /api/institution/appointments/[id]/sessions
// Confidential: visible to the author/counsellor and institution admin roles
// only; never included in platform-wide analytics.
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes run on the
// withUserTransaction client (tenant GUC set); guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmAccess } from "@/lib/crm/access"
import { recordCounsellingSession } from "@/lib/crm/appointments"
import { requestMeta } from "@/lib/tenant/audit"
import { withUserTransaction } from "@/lib/tenant/client"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({
  summary: z.string().min(1).max(4000),
  notes: z.string().max(8000).optional().nullable(),
  outcome: z.string().max(1000).optional().nullable(),
  followUpRequired: z.boolean().default(false),
  followUpAt: z.string().datetime().optional().nullable(),
  durationMinutes: z.number().int().min(1).max(480).optional().nullable(),
  studentUserId: z.string().min(1),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmAccess("education_crm")
    const { id } = await params
    const meta = requestMeta(req)

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const appointment = await tx.counsellingAppointment.findUnique({ where: { id } })
      if (!appointment) throw new Error("NOT_FOUND")
      if (appointment.institutionId !== access.institution.id) {
        return NextResponse.json({ error: "CROSS_TENANT_ACCESS" }, { status: 403 })
      }

      const body = schema.parse(await req.json())

      // only the appointment's counsellor (or the counsellor-of-record for
      // general sessions) may write notes
      if (appointment.counsellorUserId !== access.user.id && body.studentUserId !== appointment.studentUserId) {
        return NextResponse.json({ error: "MISSING_PERMISSION", message: "Only the appointment counsellor can record the session" }, { status: 403 })
      }

      const session = await recordCounsellingSession(
        access.institution.id,
        {
          appointmentId: appointment.id,
          counsellorUserId: appointment.counsellorUserId,
          studentUserId: body.studentUserId,
          authorUserId: access.user.id,
          summary: body.summary,
          notes: body.notes ?? null,
          outcome: body.outcome ?? null,
          followUpRequired: body.followUpRequired,
          followUpAt: body.followUpAt ? new Date(body.followUpAt) : null,
          durationMinutes: body.durationMinutes ?? null,
        },
        meta,
        tx,
      )
      return NextResponse.json({ session }, { status: 201 })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireCrmAccess("education_crm")
    const { id } = await params

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const appointment = await tx.counsellingAppointment.findUnique({ where: { id } })
      if (!appointment) throw new Error("NOT_FOUND")
      if (appointment.institutionId !== access.institution.id) {
        return NextResponse.json({ error: "CROSS_TENANT_ACCESS" }, { status: 403 })
      }

      const isCounsellor = appointment.counsellorUserId === access.user.id
      const isStudent = appointment.studentUserId === access.user.id
      if (!isCounsellor && !isStudent) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const sessions = await tx.counsellingSession.findMany({
        where: { appointmentId: appointment.id, institutionId: access.institution.id },
        orderBy: { createdAt: "desc" },
      })
      return NextResponse.json({ sessions })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
