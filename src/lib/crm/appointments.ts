// ============================================================================
// PHASE 6 — Counselling appointments (scheduling, conflicts, sessions)
// ============================================================================
// Conflict prevention is enforced INSIDE a transaction: overlapping
// REQUESTED/CONFIRMED bookings for the same counsellor are rejected. The
// institution timezone is resolved from InstitutionSetting("timezone") with
// the Phase 6 default (Asia/Kolkata).
// ============================================================================

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { DEFAULT_INSTITUTION_TIMEZONE } from "@/lib/crm/constants"

export type TenantMeta = { ip: string | null; userAgent: string | null }

export async function getInstitutionTimezone(institutionId: string, dbc: Prisma.TransactionClient = db): Promise<string> {
  const row = await dbc.institutionSetting.findUnique({
    where: { institutionId_key: { institutionId, key: "timezone" } },
    select: { value: true },
  })
  return row?.value || DEFAULT_INSTITUTION_TIMEZONE
}

/** Overlapping booking check — shared by create and reschedule. */
async function hasConflictingBooking(
  tx: Prisma.TransactionClient,
  institutionId: string,
  counsellorUserId: string,
  start: Date,
  end: Date,
  excludeAppointmentId?: string,
): Promise<boolean> {
  const conflict = await tx.counsellingAppointment.findFirst({
    where: {
      institutionId,
      counsellorUserId,
      status: { in: ["REQUESTED", "CONFIRMED"] },
      id: excludeAppointmentId ? { not: excludeAppointmentId } : undefined,
      // classic interval overlap: existing.start < new.end AND existing.end > new.start
      scheduledStart: { lt: end },
      scheduledEnd: { gt: start },
    },
    select: { id: true },
  })
  return conflict !== null
}

export type BookAppointmentInput = {
  counsellorUserId: string
  studentUserId?: string | null
  requestedByUserId: string
  title: string
  purpose?: string | null
  scheduledStart: Date
  durationMinutes: number
  meetingMode: string
  locationOrLink?: string | null
  /** REQUESTED by students; institution staff may directly CONFIRM */
  initialStatus?: "REQUESTED" | "CONFIRMED"
}

export async function bookAppointment(
  institutionId: string,
  input: BookAppointmentInput,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
) {
  const duration = Math.max(5, Math.min(480, Math.round(input.durationMinutes)))
  const end = new Date(input.scheduledStart.getTime() + duration * 60_000)
  const timezone = await getInstitutionTimezone(institutionId, dbc)

  // counsellor must be an ACTIVE member of THIS institution
  const membership = await dbc.tenantMembership.findUnique({
    where: { userId_institutionId: { userId: input.counsellorUserId, institutionId } },
    select: { status: true, roleKey: true },
  })
  if (!membership || membership.status !== "ACTIVE") {
    throw new Error("VALIDATION: counsellor is not an active member of this institution")
  }
  if (input.studentUserId) {
    const studentMembership = await dbc.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: input.studentUserId, institutionId } },
      select: { status: true },
    })
    if (!studentMembership || studentMembership.status !== "ACTIVE") {
      throw new Error("VALIDATION: student is not an active member of this institution")
    }
  }
  if (input.scheduledStart.getTime() <= Date.now() - 60_000) {
    throw new Error("VALIDATION: appointment cannot be scheduled in the past")
  }

  // PHASE 9 (WP-3b): when the caller already provides a transaction client
  // (withUserTransaction), the conflict-check + create run on THAT client — the
  // outer transaction provides the atomicity. Standalone callers keep the
  // original dedicated db.$transaction (behaviour identical).
  const createInClient = async (client: Prisma.TransactionClient) => {
    const conflict = await hasConflictingBooking(
      client,
      institutionId,
      input.counsellorUserId,
      input.scheduledStart,
      end,
    )
    if (conflict) {
      throw new Error("CONFLICT: the counsellor already has a booking overlapping this time slot")
    }
    return client.counsellingAppointment.create({
      data: {
        institutionId,
        counsellorUserId: input.counsellorUserId,
        studentUserId: input.studentUserId ?? null,
        requestedByUserId: input.requestedByUserId,
        title: input.title.slice(0, 160),
        purpose: input.purpose?.slice(0, 2000) ?? null,
        scheduledStart: input.scheduledStart,
        scheduledEnd: end,
        status: input.initialStatus ?? "REQUESTED",
        meetingMode: input.meetingMode,
        locationOrLink: input.locationOrLink?.slice(0, 500) ?? null,
        timezone,
      },
    })
  }
  const appointment = dbc === db ? await db.$transaction((tx) => createInClient(tx)) : await createInClient(dbc)

  await logTenantAudit({
    institutionId,
    actorUserId: input.requestedByUserId,
    action: "APPOINTMENT_BOOKED",
    entityType: "CounsellingAppointment",
    entityId: appointment.id,
    newValue: {
      counsellorUserId: input.counsellorUserId,
      studentUserId: input.studentUserId ?? null,
      start: input.scheduledStart.toISOString(),
      end: end.toISOString(),
      status: appointment.status,
    },
    ...meta,
  }, dbc)

  return appointment
}

export type RescheduleAppointmentInput = {
  newStart: Date
  durationMinutes: number
  note?: string | null
}

/**
 * Reschedule = mark the original RESCHEDULED + create a CONFIRMED successor
 * linked via rescheduledFromId (history preserved, conflicts re-checked).
 */
export async function rescheduleAppointment(
  institutionId: string,
  appointmentId: string,
  input: RescheduleAppointmentInput,
  actorUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
) {
  const original = await dbc.counsellingAppointment.findFirst({
    where: { id: appointmentId, institutionId },
  })
  if (!original) throw new Error("NOT_FOUND")
  if (!["REQUESTED", "CONFIRMED"].includes(original.status)) {
    throw new Error("VALIDATION: only REQUESTED or CONFIRMED appointments can be rescheduled")
  }

  const duration = Math.max(5, Math.min(480, Math.round(input.durationMinutes)))
  const newEnd = new Date(input.newStart.getTime() + duration * 60_000)

  // PHASE 9 (WP-3b): identical transaction-client strategy to bookAppointment —
  // conflict-check + successor create run on the caller's transaction client
  // when provided (the outer transaction is the atomicity boundary), else the
  // original dedicated db.$transaction.
  const rescheduleInClient = async (client: Prisma.TransactionClient) => {
    const conflict = await hasConflictingBooking(
      client,
      institutionId,
      original.counsellorUserId,
      input.newStart,
      newEnd,
      original.id,
    )
    if (conflict) {
      throw new Error("CONFLICT: the counsellor already has a booking overlapping the new time slot")
    }
    await client.counsellingAppointment.update({
      where: { id: original.id },
      data: { status: "RESCHEDULED" },
    })
    return client.counsellingAppointment.create({
      data: {
        institutionId,
        counsellorUserId: original.counsellorUserId,
        studentUserId: original.studentUserId,
        requestedByUserId: original.requestedByUserId,
        title: original.title,
        purpose: original.purpose,
        scheduledStart: input.newStart,
        scheduledEnd: newEnd,
        status: "CONFIRMED",
        meetingMode: original.meetingMode,
        locationOrLink: original.locationOrLink,
        timezone: original.timezone,
        rescheduledFromId: original.id,
      },
    })
  }
  const successor = dbc === db ? await db.$transaction((tx) => rescheduleInClient(tx)) : await rescheduleInClient(dbc)

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "APPOINTMENT_RESCHEDULED",
    entityType: "CounsellingAppointment",
    entityId: successor.id,
    oldValue: { appointmentId: original.id, start: original.scheduledStart.toISOString() },
    newValue: { start: input.newStart.toISOString(), end: newEnd.toISOString(), note: input.note ?? null },
    ...meta,
  }, dbc)

  return successor
}

export async function changeAppointmentStatus(
  institutionId: string,
  appointmentId: string,
  toStatus: "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW",
  actorUserId: string,
  meta: TenantMeta,
  options: { cancelledReason?: string | null; followUpAt?: Date | null } = {},
  dbc: Prisma.TransactionClient = db,
) {
  const appointment = await dbc.counsellingAppointment.findFirst({
    where: { id: appointmentId, institutionId },
  })
  if (!appointment) throw new Error("NOT_FOUND")

  const allowed: Record<string, string[]> = {
    REQUESTED: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW"],
  }
  if (!allowed[appointment.status]?.includes(toStatus)) {
    throw new Error(`VALIDATION: cannot move appointment from ${appointment.status} to ${toStatus}`)
  }

  const updated = await dbc.counsellingAppointment.update({
    where: { id: appointmentId },
    data: {
      status: toStatus,
      cancelledReason: toStatus === "CANCELLED" ? options.cancelledReason?.slice(0, 500) ?? null : null,
      followUpAt: options.followUpAt ?? appointment.followUpAt,
    },
  })

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "APPOINTMENT_STATUS_CHANGED",
    entityType: "CounsellingAppointment",
    entityId: appointmentId,
    oldValue: { status: appointment.status },
    newValue: { status: toStatus, cancelledReason: options.cancelledReason ?? null },
    ...meta,
  }, dbc)

  return updated
}

/** Session notes — written by the counsellor after a COMPLETED appointment. */
export async function recordCounsellingSession(
  institutionId: string,
  input: {
    appointmentId?: string | null
    counsellorUserId: string
    studentUserId: string
    authorUserId: string
    summary: string
    notes?: string | null
    outcome?: string | null
    followUpRequired: boolean
    followUpAt?: Date | null
    durationMinutes?: number | null
  },
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
) {
  if (input.appointmentId) {
    const appt = await dbc.counsellingAppointment.findFirst({
      where: { id: input.appointmentId, institutionId },
      select: { id: true, status: true, counsellorUserId: true },
    })
    if (!appt) throw new Error("NOT_FOUND")
    if (appt.status !== "COMPLETED" && appt.status !== "CONFIRMED") {
      throw new Error("VALIDATION: session notes can only be recorded for completed/confirmed appointments")
    }
  }

  const session = await dbc.counsellingSession.create({
    data: {
      institutionId,
      appointmentId: input.appointmentId ?? null,
      counsellorUserId: input.counsellorUserId,
      studentUserId: input.studentUserId,
      authorUserId: input.authorUserId,
      summary: input.summary.slice(0, 4000),
      notes: input.notes?.slice(0, 8000) ?? null,
      outcome: input.outcome?.slice(0, 1000) ?? null,
      followUpRequired: input.followUpRequired === true,
      followUpAt: input.followUpRequired ? input.followUpAt ?? null : null,
      durationMinutes: input.durationMinutes ?? null,
    },
  })

  if (input.followUpRequired) {
    await dbc.institutionTask.create({
      data: {
        institutionId,
        title: `Counselling follow-up: session ${session.id.slice(-6)}`,
        description: input.summary.slice(0, 500),
        priority: "MEDIUM",
        status: "OPEN",
        assignedToUserId: input.counsellorUserId,
        createdByUserId: input.authorUserId,
        dueAt: input.followUpAt ?? null,
        relatedStudentUserId: input.studentUserId,
      },
    })
  }

  await logTenantAudit({
    institutionId,
    actorUserId: input.authorUserId,
    action: "COUNSELLING_SESSION_RECORDED",
    entityType: "CounsellingSession",
    entityId: session.id,
    newValue: { appointmentId: input.appointmentId ?? null, followUpRequired: input.followUpRequired },
    ...meta,
  }, dbc)

  return session
}
