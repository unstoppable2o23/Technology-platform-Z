// ============================================================================
// PHASE 9 (WP-4) — Signed download route (the ONLY token-based way document
// bytes leave private storage)
// GET /api/files/[token]
// ============================================================================
// SECURITY DESIGN — the load-bearing rule:
//
//   A signed URL alone NEVER grants access.
//
// Every request walks the FULL gauntlet, in order:
//   1. Token verification: HMAC-SHA256 signature (constant-time compare) +
//      expiry + secret present. Invalid → 403, no detail leaked.
//   2. Authenticated session via the SAME Phase 6 guard chain
//      (requireDocumentsAccess → requireActiveInstitution → module gate →
//      permissions). Unauthenticated → 401.
//   3. Token↔session binding: token.userId MUST equal the session user id.
//      A forwarded, scraped or sold link is inert for anyone else.
//   4. Tenant-scoped resolution: the AdmissionDocument is resolved BY
//      storageKey within the CALLER's institution — a valid token for another
//      tenant's key simply does not resolve (404).
//   5. The SAME permission + assigned-scope checks the Phase 6 download route
//      performs (admissionsScope + counsellor-assignment match), mirrored
//      exactly, with the same DOWNLOAD_DENIED audit action on refusal.
//   6. DocumentAccessLog("DOWNLOAD") — every byte that leaves storage is
//      audited.
//   7. Streaming response with X-Content-Type-Options: nosniff,
//      Cache-Control: private, no-store, and the same Content-Disposition
//      policy as Phase 6 (inline ONLY for PDFs; everything else forces a
//      download so HTML/SVG can never render inline).
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireDocumentsAccess, admissionsScope } from "@/lib/crm/access"
import { readDocumentBytes, logDocumentAccess } from "@/lib/crm/documents"
import { verifyFileToken, assertTokenMatchesUser } from "@/lib/storage/signed"
import { FileTokenError } from "@/lib/storage/errors"

export const dynamic = "force-dynamic"

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params

    // 1. signature + expiry (cheap crypto first — garbage tokens never touch the DB)
    let payload: ReturnType<typeof verifyFileToken>
    try {
      payload = verifyFileToken(token)
    } catch (e) {
      if (e instanceof FileTokenError) {
        // Honest refusal without token internals: 403 INVALID_TOKEN.
        return NextResponse.json({ error: "INVALID_TOKEN", message: "This download link is invalid or has expired." }, { status: 403 })
      }
      throw e
    }

    // 2. authenticated session (same guard the Phase 6 download route uses)
    const access = await requireDocumentsAccess()

    // 3. token must belong to THIS session — the URL alone never grants access
    try {
      assertTokenMatchesUser(payload, access.user.id)
    } catch {
      return NextResponse.json(
        { error: "TOKEN_USER_MISMATCH", message: "This download link was issued to a different user." },
        { status: 403 },
      )
    }

    // 4. resolve the document BY KEY within the caller's institution (anti-IDOR)
    const document = await db.admissionDocument.findFirst({
      where: { storageKey: payload.key, institutionId: access.institution.id },
      select: { id: true, institutionId: true, applicationId: true },
    })
    if (!document) throw new Error("NOT_FOUND")

    // 5. mirrored Phase 6 permission + assigned-scope checks
    const application = document.applicationId
      ? await db.admissionApplication.findUnique({
          where: { id: document.applicationId },
          select: { counsellorUserId: true },
        })
      : null

    const scope = await admissionsScope(access.user.id, access.institution.id)
    if (scope === "ASSIGNED" && application && application.counsellorUserId !== access.user.id) {
      await logDocumentAccess(access.institution.id, document.id, access.user.id, "DOWNLOAD_DENIED")
      return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
    }

    // 6. read bytes through the storage service + audit the access
    const result = await readDocumentBytes(access.institution.id, document.id)
    if (!result.found) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Document content is unavailable" }, { status: 404 })
    }

    await logDocumentAccess(access.institution.id, document.id, access.user.id, "DOWNLOAD")

    // 7. stream with the same header policy as Phase 6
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
  } catch (e) {
    return crmErrorResponse(e)
  }
}
