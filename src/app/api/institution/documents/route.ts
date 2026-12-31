// ============================================================================
// PHASE 6 — Institution-wide document registry
// GET /api/institution/documents?category=&verificationStatus=&applicationId=
// Lists document METADATA only — bytes flow exclusively through /download.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse, paginationParams } from "@/lib/crm/api"
import { requireDocumentsAccess } from "@/lib/crm/access"
import { withUserTransaction } from "@/lib/tenant/client"
import { DOCUMENT_CATEGORIES, DOCUMENT_VERIFICATION_STATUSES } from "@/lib/crm/constants"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    const access = await requireDocumentsAccess()
    const url = new URL(req.url)
    const { skip, take, page, pageSize } = paginationParams(url)

    const category = url.searchParams.get("category")
    const verificationStatus = url.searchParams.get("verificationStatus")
    const applicationId = url.searchParams.get("applicationId")
    const q = url.searchParams.get("q")?.trim()

    const where: Record<string, unknown> = { institutionId: access.institution.id }
    if (category && (DOCUMENT_CATEGORIES as readonly string[]).includes(category)) where.category = category
    if (verificationStatus && (DOCUMENT_VERIFICATION_STATUSES as readonly string[]).includes(verificationStatus)) {
      where.verificationStatus = verificationStatus
    }
    if (applicationId) where.applicationId = applicationId
    if (q) where.OR = [{ title: { contains: q } }, { fileName: { contains: q } }]

    // PHASE 9 (WP-3b): AdmissionDocument reads run on the tenant transaction client.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const [total, documents] = await Promise.all([
        tx.admissionDocument.count({ where }),
        tx.admissionDocument.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: {
            id: true, applicationId: true, studentProfileId: true, category: true,
            title: true, fileName: true, mimeType: true, sizeKb: true, version: true,
            verificationStatus: true, verifiedAt: true, rejectionReason: true,
            expiresAt: true, createdAt: true,
            application: { select: { applicationNumber: true, applicantName: true } },
          },
        }),
      ])

      return NextResponse.json({
        documents,
        pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
