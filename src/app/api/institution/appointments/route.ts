// ============================================================================
// PHASE 6 — Counselling appointments collection
// GET  /api/institution/appointments?view=day|week|month&date=ISO[&counsellorUserId=]
// POST /api/institution/appointments — book (conflict-checked inside a tx)
//
// Who can book:
//   - institution staff (counsellors/admins etc.): for any member student
//   - STUDENT members: request an appointment with a counsellor of their own
//     institution (status REQUESTED until a counsellor confirms)
// Students see their own appointments; counsellors see their own unless they
// hold appointments_manage_any.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmAccess } from "@/lib/crm/access"
import { bookAppointment } from "@/lib/crm/appointments"
import { requestMeta } from "@/lib/tenant/audit"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"
import { APPOINTMENT_MEETING_MODES } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export async function GET(req: Request) {
  try {
    const access = await requireCrmAccess("education_crm")
    const url = new URL(req.url)
    const view = (url.searchParams.get("view") ?? "week").toLowerCase()
    const dateParam = url.searchParams.get("date")
    const base = dateParam ? new Date(dateParam) : new Date()
    if (Number.isNaN(base.getTime())) {
      return NextResponse.json({ error: "VALIDATION", message: "Invalid date" }, { status: 400 })
    }

    const canSeeAll = await hasTenantPermission(access.user.id, access.institution.id, "appointments_manage_any")
    const requestedCounsellor = url.searchParams.get("counsellorUserId")

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (!canSeeAll) {
      where.OR = [{ counsellorUserId: access.user.id }, { studentUserId: access.user.id }]
    } else if (requestedCounsellor && requestedCounsellor !== "all") {
      where.counsellorUserId = requestedCounsellor
    }

    // window per calendar view
    let from: Date
    let to: Date
    if (view === "day") {
      from = startOfDay(base)
      to = new Date(from.getTime() + 24 * 3600_000)
    } else if (view === "month") {
      from = new Date(base.getFullYear(), base.getMonth(), 1)
      to = new Date(base.getFullYear(), base.getMonth() + 1, 1)
    } else {
      // week: Monday-start week containing `base`
      from = startOfDay(base)
      const dow = (from.getDay() + 6) % 7
      from.setDate(from.getDate() - dow)
      to = new Date(from.getTime() + 7 * 24 * 3600_000)
    }
    where.scheduledStart = { gte: from, lt: to }
    where.status = { not: "CANCELLED" }

    // PHASE 9 (WP-3b): CounsellingAppointment is RLS-family — read on the
    // tenant transaction client.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const appointments = await tx.counsellingAppointment.findMany({
        where,
        orderBy: { scheduledStart: "asc" },
        include: {
          counsellor: { select: { id: true, name: true } },
          student: { select: { id: true, name: true } },
          sessions: { select: { id: true, followUpRequired: true } },
        },
      })

      return NextResponse.json({
        appointments,
        window: { from: from.toISOString(), to: to.toISOString(), view },
        canSeeAll,
        timezone: access.institution.status === "ACTIVE" ? undefined : undefined,
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const bookSchema = z.object({
  counsellorUserId: z.string().min(1),
  studentUserId: z.string().optional().nullable(),
  title: z.string().min(1).max(160),
  purpose: z.string().max(2000).optional().nullable(),
  scheduledStart: z.string().datetime(),
  durationMinutes: z.number().int().min(5).max(480),
  meetingMode: z.enum(APPOINTMENT_MEETING_MODES).default("IN_PERSON"),
  locationOrLink: z.string().max(500).optional().nullable(),
  confirmNow: z.boolean().optional(),
})

export async function POST(req: Request) {
  try {
    const access = await requireCrmAccess("education_crm")
    const meta = requestMeta(req)
    assertRateLimit(`appt-book:${access.user.id}`, 15, 60_000)

    const body = bookSchema.parse(await req.json())

    // role resolution: staff can book for any student; students book for themselves
    const role = access.membership.roleKey
    const isStaff = role !== "STUDENT" && role !== "PARENT"
    const studentUserId = isStaff ? (body.studentUserId ?? null) : access.user.id
    if (!isStaff && body.studentUserId && body.studentUserId !== access.user.id) {
      return NextResponse.json(
        { error: "FORBIDDEN", message: "Students can only book appointments for themselves" },
        { status: 403 },
      )
    }

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      // students must pick a counsellor FROM THEIR OWN institution
      const counsellorMembership = await tx.tenantMembership.findUnique({
        where: { userId_institutionId: { userId: body.counsellorUserId, institutionId: access.institution.id } },
        select: { status: true, roleKey: true },
      })
      if (!counsellorMembership || counsellorMembership.status !== "ACTIVE") {
        return NextResponse.json({ error: "VALIDATION", message: "Selected counsellor is not active in this institution" }, { status: 400 })
      }

      const appointment = await bookAppointment(
        access.institution.id,
        {
          counsellorUserId: body.counsellorUserId,
          studentUserId,
          requestedByUserId: access.user.id,
          title: body.title,
          purpose: body.purpose ?? null,
          scheduledStart: new Date(body.scheduledStart),
          durationMinutes: body.durationMinutes,
          meetingMode: body.meetingMode,
          locationOrLink: body.locationOrLink ?? null,
          initialStatus: isStaff && body.confirmNow ? "CONFIRMED" : "REQUESTED",
        },
        meta,
        tx,
      )

      return NextResponse.json({ appointment }, { status: 201 })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
