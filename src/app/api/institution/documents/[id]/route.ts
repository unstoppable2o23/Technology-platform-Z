// ============================================================================
// PHASE 6 — Document verification / rejection
// PATCH /api/institution/documents/[id]  (documents_verify permission)
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireDocumentsAccess } from "@/lib/crm/access"
import { logDocumentAccess } from "@/lib/crm/documents"
import { requestMeta, logTenantAudit } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { withUserTransaction } from "@/lib/tenant/client"
import { DOCUMENT_VERIFICATION_STATUSES } from "@/lib/crm/constants"
import { z } from "zod"

export const dynamic = "force-dynamic"

const schema = z.object({
  verificationStatus: z.enum(DOCUMENT_VERIFICATION_STATUSES),
  rejectionReason: z.string().max(500).optional().nullable(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireDocumentsAccess()
    const { id } = await params
    const meta = requestMeta(req)

    const body = schema.parse(await req.json())

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const doc = await tx.admissionDocument.findUnique({
        where: { id },
        select: { id: true, institutionId: true, verificationStatus: true, title: true, applicationId: true },
      })
      if (!doc) throw new Error("NOT_FOUND")
      assertRecordTenant(doc.institutionId, access.institution.id, "AdmissionDocument")

      // verify/reject needs the dedicated permission
      const { hasTenantPermission } = await import("@/lib/tenant/permissions")
      const canVerify = await hasTenantPermission(access.user.id, access.institution.id, "documents_verify")
      if (!canVerify) {
        await logDocumentAccess(access.institution.id, doc.id, access.user.id, "VERIFY_DENIED", tx)
        return NextResponse.json({ error: "MISSING_PERMISSION", message: "Document verification requires the documents_verify permission" }, { status: 403 })
      }

      if (body.verificationStatus === "REJECTED" && !body.rejectionReason) {
        return NextResponse.json({ error: "VALIDATION", message: "A rejection reason is required" }, { status: 400 })
      }

      const updated = await tx.admissionDocument.update({
        where: { id: doc.id },
        data: {
          verificationStatus: body.verificationStatus,
          rejectionReason: body.verificationStatus === "REJECTED" ? body.rejectionReason ?? null : null,
          verifiedByUserId: access.user.id,
          verifiedAt: new Date(),
        },
      })

      await logDocumentAccess(access.institution.id, doc.id, access.user.id, body.verificationStatus === "REJECTED" ? "REJECT" : "VERIFY", tx)

      if (doc.applicationId) {
        await tx.admissionApplicationEvent.create({
          data: {
            institutionId: access.institution.id,
            applicationId: doc.applicationId,
            eventType: body.verificationStatus === "REJECTED" ? "DOCUMENT_REJECTED" : "DOCUMENT_VERIFIED",
            description: `${doc.title}: ${body.verificationStatus}${body.rejectionReason ? ` — ${body.rejectionReason}` : ""}`,
            actorUserId: access.user.id,
          },
        })
      }

      await logTenantAudit({
        institutionId: access.institution.id,
        actorUserId: access.user.id,
        action: "DOCUMENT_VERIFICATION_CHANGED",
        entityType: "AdmissionDocument",
        entityId: doc.id,
        oldValue: { verificationStatus: doc.verificationStatus },
        newValue: { verificationStatus: body.verificationStatus, reason: body.rejectionReason ?? null },
        ...meta,
      }, tx)

      return NextResponse.json({ document: { id: updated.id, verificationStatus: updated.verificationStatus } })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
