// ============================================================================
// PHASE 6 — Admission applications collection
// GET  /api/institution/admissions/applications — list + filters + pagination
// POST /api/institution/admissions/applications — register an application
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes (AdmissionApplication,
// AdmissionApplicationEvent, CRMLead, TenantMembership) run on the
// withUserTransaction client so the tenant GUC is set; guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { crmErrorResponse, paginationParams, parseDate } from "@/lib/crm/api"
import { requireAdmissionsAccess, admissionsScope } from "@/lib/crm/access"
import { requestMeta } from "@/lib/tenant/audit"
import { logTenantAudit } from "@/lib/tenant/audit"
import { ADMISSION_STATUSES } from "@/lib/crm/constants"
import { fireWorkflowTrigger } from "@/lib/crm/workflows"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"
import { normalizeEmail, normalizePhone } from "@/lib/crm/csv"
import { z } from "zod"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireAdmissionsAccess("view_assigned")
    const url = new URL(req.url)
    const { skip, take, page, pageSize } = paginationParams(url)

    const scope = await admissionsScope(access.user.id, access.institution.id)
    if (scope === "NONE") return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })

    const status = url.searchParams.get("status")
    const q = url.searchParams.get("q")?.trim()
    const from = parseDate(url.searchParams.get("from"))
    const to = parseDate(url.searchParams.get("to"))

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (scope === "ASSIGNED") where.counsellorUserId = access.user.id
    if (status && (ADMISSION_STATUSES as readonly string[]).includes(status)) where.status = status
    if (q) {
      where.OR = [
        { applicantName: { contains: q } },
        { applicationNumber: { contains: q.toUpperCase() } },
        { applicantEmail: { contains: q.toLowerCase() } },
      ]
    }
    if (from || to) {
      where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) }
    }

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const [total, applications] = await Promise.all([
        tx.admissionApplication.count({ where }),
        tx.admissionApplication.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          include: {
            counsellor: { select: { id: true, name: true } },
            student: { select: { id: true, name: true } },
            lead: { select: { id: true, fullName: true } },
            _count: { select: { documents: true, events: true } },
          },
        }),
      ])

      return NextResponse.json({
        applications,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
        scope,
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const createSchema = z.object({
  applicantName: z.string().min(1).max(120),
  applicantEmail: z.string().max(200).optional().nullable(),
  applicantPhone: z.string().max(40).optional().nullable(),
  programmeInterest: z.string().max(160).optional().nullable(),
  intakeTerm: z.string().max(80).optional().nullable(),
  leadId: z.string().optional().nullable(),
  studentUserId: z.string().optional().nullable(),
  counsellorUserId: z.string().optional().nullable(),
  submitNow: z.boolean().optional(),
})

/** Generate APP-YYYY-NNNNNN inside the tenant transaction with collision retry. */
async function nextApplicationNumber(tx: Prisma.TransactionClient): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `APP-${year}-`
  const last = await tx.admissionApplication.findFirst({
    where: { applicationNumber: { startsWith: prefix } },
    orderBy: { applicationNumber: "desc" },
    select: { applicationNumber: true },
  })
  const next = last ? Number(last.applicationNumber.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(next).padStart(6, "0")}`
}

export async function POST(req: Request) {
  try {
    const access = await requireAdmissionsAccess()
    const meta = requestMeta(req)
    assertRateLimit(`admissions-create:${access.user.id}`, 30, 60_000)

    const body = createSchema.parse(await req.json())
    const email = normalizeEmail(body.applicantEmail)
    const phone = normalizePhone(body.applicantPhone)

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      // linked accounts must belong to THIS institution
      if (body.studentUserId) {
        const m = await tx.tenantMembership.findUnique({
          where: { userId_institutionId: { userId: body.studentUserId, institutionId: access.institution.id } },
          select: { status: true, roleKey: true },
        })
        if (!m || m.status !== "ACTIVE" || m.roleKey !== "STUDENT") {
          return NextResponse.json(
            { error: "VALIDATION", message: "studentUserId is not an active student of this institution" },
            { status: 400 },
          )
        }
      }
      if (body.leadId) {
        const lead = await tx.cRMLead.findUnique({ where: { id: body.leadId }, select: { institutionId: true } })
        if (!lead || lead.institutionId !== access.institution.id) {
          return NextResponse.json({ error: "VALIDATION", message: "leadId does not belong to this institution" }, { status: 400 })
        }
      }

      const submittedAt = body.submitNow ? new Date() : null
      const status = body.submitNow ? "SUBMITTED" : "DRAFT"

      const application = await tx.admissionApplication.create({
        data: {
          institutionId: access.institution.id,
          applicationNumber: await nextApplicationNumber(tx),
          applicantName: body.applicantName,
          applicantEmail: email,
          applicantPhone: phone,
          programmeInterest: body.programmeInterest ?? null,
          intakeTerm: body.intakeTerm ?? null,
          leadId: body.leadId ?? null,
          studentUserId: body.studentUserId ?? null,
          counsellorUserId: body.counsellorUserId ?? null,
          status,
          submittedAt,
        },
      })

      await tx.admissionApplicationEvent.create({
        data: {
          institutionId: access.institution.id,
          applicationId: application.id,
          eventType: "CREATED",
          toStatus: status,
          description: submittedAt ? "Application registered and submitted" : "Application registered as draft",
          actorUserId: access.user.id,
        },
      })

      await logTenantAudit({
        institutionId: access.institution.id,
        actorUserId: access.user.id,
        action: "ADMISSION_APPLICATION_CREATED",
        entityType: "AdmissionApplication",
        entityId: application.id,
        newValue: { applicationNumber: application.applicationNumber, status },
        ...meta,
      }, tx)

      if (submittedAt) {
        await fireWorkflowTrigger(
          access.institution.id,
          "APPLICATION_SUBMITTED",
          "AdmissionApplication",
          application.id,
          { applicationId: application.id, applicationNumber: application.applicationNumber },
          tx,
        ).catch((e) => console.error("[crm] APPLICATION_SUBMITTED workflow failed:", e))
      }

      return NextResponse.json({ application }, { status: 201 })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
