// ============================================================================
// PHASE 6 — Admission application detail + lifecycle transitions
// GET   /api/institution/admissions/applications/[id] — detail + timeline + docs
// PATCH /api/institution/admissions/applications/[id] — status change / assign
//
// SECURITY: APPROVED / REJECTED / OFFERED decisions REQUIRE the
// admissions_manage_all permission on the SERVER. Counsellors
// (admissions_view_assigned) may advance pre-decision stages only, and only
// on applications assigned to them. Enrolment completion links the EXISTING
// student profile — it never creates a new identity.
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes
// (AdmissionApplication/Event/Document, TenantMembership) run on the
// withUserTransaction client so the tenant GUC is set; guards stay outside.
// ============================================================================

import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireAdmissionsAccess, admissionsScope } from "@/lib/crm/access"
import { requestMeta, logTenantAudit } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { withUserTransaction } from "@/lib/tenant/client"
import {
  ADMISSION_STATUSES,
  ADMISSION_STATUS_TRANSITIONS,
  ADMISSION_DECISION_STATUSES,
  type AdmissionStatus,
} from "@/lib/crm/constants"
import { fireWorkflowTrigger } from "@/lib/crm/workflows"
import { z } from "zod"

export const dynamic = "force-dynamic"

async function loadApplication(tx: Prisma.TransactionClient, id: string, institutionId: string) {
  const app = await tx.admissionApplication.findUnique({
    where: { id },
    include: {
      counsellor: { select: { id: true, name: true, email: true } },
      student: { select: { id: true, name: true, email: true } },
      lead: { select: { id: true, fullName: true } },
      offerLetterDocument: { select: { id: true, title: true, fileName: true } },
    },
  })
  if (!app) throw new Error("NOT_FOUND")
  assertRecordTenant(app.institutionId, institutionId, "AdmissionApplication")
  return app
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireAdmissionsAccess("view_assigned")
    const { id } = await params

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const app = await loadApplication(tx, id, access.institution.id)

      const scope = await admissionsScope(access.user.id, access.institution.id)
      if (scope === "ASSIGNED" && app.counsellorUserId !== access.user.id) {
        return NextResponse.json({ error: "CROSS_TENANT_ACCESS" }, { status: 403 })
      }

      const [events, documents] = await Promise.all([
        tx.admissionApplicationEvent.findMany({
          where: { applicationId: app.id, institutionId: access.institution.id },
          orderBy: { createdAt: "asc" },
          include: { actor: { select: { id: true, name: true } } },
        }),
        tx.admissionDocument.findMany({
          where: { applicationId: app.id, institutionId: access.institution.id },
          orderBy: { createdAt: "desc" },
          select: {
            id: true, category: true, title: true, fileName: true, mimeType: true,
            sizeKb: true, version: true, verificationStatus: true, verifiedAt: true,
            rejectionReason: true, expiresAt: true, createdAt: true,
          },
        }),
      ])

      // allowed transitions for THIS caller (decisions need manage_all)
      const canDecide = scope === "ALL"
      const allowed = canDecide
        ? (ADMISSION_STATUS_TRANSITIONS[app.status as AdmissionStatus] ?? [])
        : (ADMISSION_STATUS_TRANSITIONS[app.status as AdmissionStatus] ?? []).filter(
            (s) => !(ADMISSION_DECISION_STATUSES as readonly string[]).includes(s) && s !== "SUBMITTED",
          )

      return NextResponse.json({ application: app, events, documents, scope, allowedTransitions: allowed })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const patchSchema = z.object({
  status: z.enum(ADMISSION_STATUSES).optional(),
  counsellorUserId: z.string().optional().nullable(),
  decisionNote: z.string().max(1000).optional().nullable(),
  withdrawnReason: z.string().max(500).optional().nullable(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireAdmissionsAccess("view_assigned")
    const { id } = await params
    const meta = requestMeta(req)

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const app = await loadApplication(tx, id, access.institution.id)

      const scope = await admissionsScope(access.user.id, access.institution.id)
      if (scope === "ASSIGNED" && app.counsellorUserId !== access.user.id) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const body = patchSchema.parse(await req.json())

      // counsellor assignment — manage_all only
      if (body.counsellorUserId !== undefined) {
        if (scope !== "ALL") {
          return NextResponse.json({ error: "MISSING_PERMISSION", message: "Only institution admissions managers can assign counsellors" }, { status: 403 })
        }
        if (body.counsellorUserId) {
          const m = await tx.tenantMembership.findUnique({
            where: { userId_institutionId: { userId: body.counsellorUserId, institutionId: access.institution.id } },
            select: { status: true },
          })
          if (!m || m.status !== "ACTIVE") {
            return NextResponse.json({ error: "VALIDATION", message: "Counsellor is not an active member" }, { status: 400 })
          }
        }
        const updated = await tx.admissionApplication.update({
          where: { id: app.id },
          data: { counsellorUserId: body.counsellorUserId },
        })
        await tx.admissionApplicationEvent.create({
          data: {
            institutionId: access.institution.id,
            applicationId: app.id,
            eventType: "COUNSELLOR_ASSIGNED",
            description: body.counsellorUserId ? `Counsellor assigned` : "Counsellor unassigned",
            actorUserId: access.user.id,
          },
        })
        await logTenantAudit({
          institutionId: access.institution.id,
          actorUserId: access.user.id,
          action: "ADMISSION_COUNSELLOR_ASSIGNED",
          entityType: "AdmissionApplication",
          entityId: app.id,
          oldValue: { counsellorUserId: app.counsellorUserId },
          newValue: { counsellorUserId: body.counsellorUserId },
          ...meta,
        }, tx)
        return NextResponse.json({ application: updated })
      }

      // status transition
      if (!body.status) {
        return NextResponse.json({ error: "VALIDATION", message: "Nothing to update" }, { status: 400 })
      }
      const to = body.status as AdmissionStatus
      const from = app.status as AdmissionStatus
      const allowed = ADMISSION_STATUS_TRANSITIONS[from] ?? []
      if (!allowed.includes(to)) {
        return NextResponse.json(
          { error: "VALIDATION", message: `Cannot move application from ${from} to ${to}` },
          { status: 400 },
        )
      }

      // DECISION GATING — server-side, not UI hiding
      if ((ADMISSION_DECISION_STATUSES as readonly string[]).includes(to) && scope !== "ALL") {
        return NextResponse.json(
          { error: "MISSING_PERMISSION", message: "Admission decisions require the admissions manager role" },
          { status: 403 },
        )
      }

      const now = new Date()
      const data: Record<string, unknown> = { status: to }
      if (to === "SUBMITTED" && !app.submittedAt) data.submittedAt = now
      if (ADMISSION_DECISION_STATUSES.includes(to)) {
        data.decidedByUserId = access.user.id
        data.decidedAt = now
        data.decisionNote = body.decisionNote ?? null
      }
      if (to === "OFFERED") data.offeredAt = now
      if (to === "ACCEPTED") data.acceptedAt = now
      if (to === "WITHDRAWN") data.withdrawnReason = body.withdrawnReason ?? null

      const updated = await tx.admissionApplication.update({ where: { id: app.id }, data })

      await tx.admissionApplicationEvent.create({
        data: {
          institutionId: access.institution.id,
          applicationId: app.id,
          eventType: to === "SUBMITTED" ? "SUBMITTED" : to === "WITHDRAWN" ? "WITHDRAWN" : "STATUS_CHANGED",
          fromStatus: from,
          toStatus: to,
          description:
            body.decisionNote ??
            body.withdrawnReason ??
            `Status: ${from} → ${to}`,
          actorUserId: access.user.id,
        },
      })

      await logTenantAudit({
        institutionId: access.institution.id,
        actorUserId: access.user.id,
        action: to === "APPROVED" || to === "REJECTED" || to === "OFFERED" ? "ADMISSION_DECISION_RECORDED" : "ADMISSION_STATUS_CHANGED",
        entityType: "AdmissionApplication",
        entityId: app.id,
        oldValue: { status: from },
        newValue: { status: to, decisionNote: body.decisionNote ?? null },
        ...meta,
      }, tx)

      // non-decisional automations (same transaction — RLS-safe)
      if (to === "SUBMITTED") {
        await fireWorkflowTrigger(
          access.institution.id,
          "APPLICATION_SUBMITTED",
          "AdmissionApplication",
          app.id,
          { applicationId: app.id, applicationNumber: app.applicationNumber },
          tx,
        ).catch((e) => console.error("[crm] APPLICATION_SUBMITTED workflow failed:", e))
      }
      if (to === "DOCUMENTS_REQUIRED") {
        await fireWorkflowTrigger(
          access.institution.id,
          "DOCUMENT_MISSING",
          "AdmissionApplication",
          app.id,
          { applicationId: app.id, applicationNumber: app.applicationNumber },
          tx,
        ).catch((e) => console.error("[crm] DOCUMENT_MISSING workflow failed:", e))
      }
      if (to === "OFFERED") {
        await fireWorkflowTrigger(
          access.institution.id,
          "ADMISSION_OFFERED",
          "AdmissionApplication",
          app.id,
          { applicationId: app.id, applicationNumber: app.applicationNumber, leadId: app.leadId },
          tx,
        ).catch((e) => console.error("[crm] ADMISSION_OFFERED workflow failed:", e))
      }

      return NextResponse.json({ application: updated })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
