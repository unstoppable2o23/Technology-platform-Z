// ============================================================================
// PHASE 6 — Secure document download (the ONLY way document bytes leave
// private storage)
// GET /api/institution/documents/[id]/download
// Every access is permission-checked and logged (DocumentAccessLog). No
// public URL ever exists for a document.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireDocumentsAccess, admissionsScope } from "@/lib/crm/access"
import { readDocumentBytes, logDocumentAccess } from "@/lib/crm/documents"
import { withUserTransaction } from "@/lib/tenant/client"

export const dynamic = "force-dynamic"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireDocumentsAccess()
    const { id } = await params

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const document = await tx.admissionDocument.findUnique({
        where: { id },
        select: { id: true, institutionId: true, applicationId: true },
      })
      if (!document) throw new Error("NOT_FOUND")

      const application = document.applicationId
        ? await tx.admissionApplication.findUnique({
            where: { id: document.applicationId },
            select: { counsellorUserId: true },
          })
        : null

      // assigned-only counsellors may download only their applications' documents
      const scope = await admissionsScope(access.user.id, access.institution.id)
      if (scope === "ASSIGNED" && application && application.counsellorUserId !== access.user.id) {
        await logDocumentAccess(access.institution.id, document.id, access.user.id, "DOWNLOAD_DENIED", tx)
        return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
      }

      const result = await readDocumentBytes(access.institution.id, document.id, tx)
      if (!result.found) {
        return NextResponse.json({ error: "NOT_FOUND", message: "Document content is unavailable" }, { status: 404 })
      }

      await logDocumentAccess(access.institution.id, document.id, access.user.id, "DOWNLOAD", tx)

      // content sanitisation: never render HTML inline
      const disposition = result.doc.mimeType === "application/pdf" ? "inline" : "attachment"
      return new NextResponse(new Uint8Array(result.bytes), {
        status: 200,
        headers: {
          "Content-Type": result.doc.mimeType,
          "Content-Length": String(result.bytes.length),
          "Content-Disposition": `${disposition}; filename="${result.doc.fileName.replace(/"/g, "")}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
