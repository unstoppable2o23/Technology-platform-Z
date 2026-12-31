// ============================================================================
// PHASE 6 — Appointment lifecycle
// PATCH /api/institution/appointments/[id] — confirm/cancel/complete/no-show
//        or reschedule (creates a conflict-checked successor, keeps history)
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes run on the
// withUserTransaction client (tenant GUC set); guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse, parseDate } from "@/lib/crm/api"
import { requireCrmAccess } from "@/lib/crm/access"
import { changeAppointmentStatus, rescheduleAppointment } from "@/lib/crm/appointments"
import { requestMeta } from "@/lib/tenant/audit"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({
  action: z.enum(["confirm", "cancel", "complete", "no_show", "reschedule"]),
  newStart: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(5).max(480).optional(),
  cancelledReason: z.string().max(500).optional().nullable(),
  note: z.string().max(500).optional().nullable(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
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

      const isCounsellor = appointment.counsellorUserId === access.user.id
      const isStudent = appointment.studentUserId === access.user.id
      const canManageAny = await hasTenantPermission(access.user.id, access.institution.id, "appointments_manage_any")

      const body = schema.parse(await req.json())

      // students may only cancel their own booking
      if (!isCounsellor && !canManageAny) {
        if (!(isStudent && body.action === "cancel")) {
          return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
        }
      }

      if (body.action === "reschedule") {
        if (!body.newStart) {
          return NextResponse.json({ error: "VALIDATION", message: "newStart is required to reschedule" }, { status: 400 })
        }
        const successor = await rescheduleAppointment(
          access.institution.id,
          appointment.id,
          { newStart: new Date(body.newStart), durationMinutes: body.durationMinutes ?? 30, note: body.note ?? null },
          access.user.id,
          meta,
          tx,
        )
        return NextResponse.json({ appointment: successor })
      }

      const map = {
        confirm: "CONFIRMED",
        cancel: "CANCELLED",
        complete: "COMPLETED",
        no_show: "NO_SHOW",
      } as const
      const updated = await changeAppointmentStatus(
        access.institution.id,
        appointment.id,
        map[body.action],
        access.user.id,
        meta,
        { cancelledReason: body.cancelledReason ?? null },
        tx,
      )
      return NextResponse.json({ appointment: updated })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
