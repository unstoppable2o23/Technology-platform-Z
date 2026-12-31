// ============================================================================
// PHASE 6 — Application documents (upload / list)
// GET  /api/institution/admissions/applications/[id]/documents
// POST /api/institution/admissions/applications/[id]/documents  (multipart)
//
// PHASE 9 (WP-3b) — RLS rewiring: tenant-owned reads/writes run on the
// withUserTransaction client (tenant GUC set); guards stay outside. The file
// upload itself (saveDocument's storage put) still happens through the
// storage facade — unchanged.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireDocumentsAccess, admissionsScope } from "@/lib/crm/access"
import { saveDocument, logDocumentAccess } from "@/lib/crm/documents"
import { requestMeta } from "@/lib/tenant/audit"
import { assertRecordTenant } from "@/lib/tenant/guard"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"
import { DOCUMENT_CATEGORIES, DOCUMENT_CATEGORY_LABELS } from "@/lib/crm/constants"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireDocumentsAccess()
    const { id } = await params

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const app = await tx.admissionApplication.findUnique({ where: { id }, select: { institutionId: true, counsellorUserId: true } })
      if (!app) throw new Error("NOT_FOUND")
      assertRecordTenant(app.institutionId, access.institution.id, "AdmissionApplication")

      const scope = await admissionsScope(access.user.id, access.institution.id)
      if (scope === "ASSIGNED" && app.counsellorUserId !== access.user.id) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const documents = await tx.admissionDocument.findMany({
        where: { applicationId: id, institutionId: access.institution.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true, category: true, title: true, fileName: true, mimeType: true,
          sizeKb: true, version: true, previousVersionId: true, verificationStatus: true,
          verifiedAt: true, rejectionReason: true, expiresAt: true, createdAt: true,
        },
      })

      return NextResponse.json({
        documents,
        categories: DOCUMENT_CATEGORIES.map((c) => ({ key: c, label: DOCUMENT_CATEGORY_LABELS[c] })),
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireDocumentsAccess()
    const { id } = await params
    const meta = requestMeta(req)
    assertRateLimit(`doc-upload:${access.user.id}`, 20, 60_000)

    // formData is read OUTSIDE the transaction (no DB access).
    const form = await req.formData()
    const file = form.get("file")
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "VALIDATION", message: "Attach the document in the `file` field" }, { status: 400 })
    }
    const category = String(form.get("category") ?? "")
    if (!(DOCUMENT_CATEGORIES as readonly string[]).includes(category)) {
      return NextResponse.json({ error: "VALIDATION", message: "Unknown document category" }, { status: 400 })
    }
    const title = String(form.get("title") ?? file.name).slice(0, 160)
    const isOfferLetter = category === "ADMISSION_LETTER"

    const bytes = Buffer.from(await file.arrayBuffer())

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const app = await tx.admissionApplication.findUnique({ where: { id }, select: { id: true, institutionId: true, counsellorUserId: true, applicationNumber: true } })
      if (!app) throw new Error("NOT_FOUND")
      assertRecordTenant(app.institutionId, access.institution.id, "AdmissionApplication")

      const scope = await admissionsScope(access.user.id, access.institution.id)
      if (scope === "ASSIGNED" && app.counsellorUserId !== access.user.id) {
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }
      if (isOfferLetter && scope !== "ALL") {
        return NextResponse.json(
          { error: "MISSING_PERMISSION", message: "Uploading offer letters requires the admissions manager role" },
          { status: 403 },
        )
      }

      const result = await saveDocument(
        {
          institutionId: access.institution.id,
          applicationId: app.id,
          category,
          title,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          uploadedByUserId: access.user.id,
        },
        bytes,
        meta,
        tx,
      )
      if (!result.ok) {
        return NextResponse.json({ error: "VALIDATION", message: result.error }, { status: 400 })
      }

      // attach as the application's offer letter
      if (isOfferLetter) {
        await tx.admissionApplication.update({
          where: { id: app.id },
          data: { offerLetterDocumentId: result.documentId, offeredAt: new Date() },
        })
      }

      await tx.admissionApplicationEvent.create({
        data: {
          institutionId: access.institution.id,
          applicationId: app.id,
          eventType: isOfferLetter ? "OFFER_UPLOADED" : "DOCUMENT_UPLOADED",
          description: `${title} (${DOCUMENT_CATEGORY_LABELS[category as keyof typeof DOCUMENT_CATEGORY_LABELS]})`,
          actorUserId: access.user.id,
        },
      })

      await logDocumentAccess(access.institution.id, result.documentId, access.user.id, "UPLOAD", tx)

      return NextResponse.json(
        { documentId: result.documentId, sizeKb: result.sizeKb, checksum: result.checksum },
        { status: 201 },
      )
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
