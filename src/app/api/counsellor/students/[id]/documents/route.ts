import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireCounsellor, verifyCounsellorStudentAccess } from "@/lib/session"
import { getUserPermissions } from "@/lib/permissions"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { logAudit } from "@/lib/audit"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Academic document review for COUNSELLORS and SUPER ADMINS.
 *
 *   GET   /api/counsellor/students/[id]/documents        — list a student's documents (with file data)
 *   PATCH /api/counsellor/students/[id]/documents        — review decision
 *         { documentId, verificationStatus, reviewNote? }
 *
 * Access rules:
 *   - Counsellor-level `student_management` permission required.
 *   - Counsellors only see students ASSIGNED to them (server-verified).
 *   - Super admins (ADMIN) see all students.
 *   - Every decision is written to the audit log.
 *
 * Statuses a reviewer may set: under-review | verified | verification-failed |
 * additional-info-required | documents-submitted.
 */

const REVIEWER_STATUSES = new Set([
  "under-review",
  "verified",
  "verification-failed",
  "additional-info-required",
  "documents-submitted",
])

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params

    const counsellorPerms = await getUserPermissions(user.id, user.role as "COUNSELLOR")
    if (counsellorPerms.student_management !== true) {
      return NextResponse.json({ error: "Student management disabled" }, { status: 403 })
    }

    // Assignment verification — server-side source of truth
    // PHASE 9 (WP-3c): the legacy ADMIN branch reads ANY student (cross-tenant
    // by design) — it runs inside withPlatformTransaction, the documented
    // legitimate bypass for platform-level administration. Counsellors go
    // through verifyCounsellorStudentAccess (user + tenant scope inside).
    const student =
      user.role === "ADMIN"
        ? await withPlatformTransaction((tx) =>
            tx.studentProfile.findUnique({ where: { id } }),
          )
        : await verifyCounsellorStudentAccess(user.id, id)
    if (!student) {
      return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })
    }

    const docs = await db.academicDocument.findMany({
      where: { studentProfileId: student.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        academicRecordId: true,
        docType: true,
        fileName: true,
        mimeType: true,
        sizeKb: true,
        data: true,
        verificationStatus: true,
        uploadNote: true,
        reviewNote: true,
        reviewedAt: true,
        createdAt: true,
      },
    })

    return NextResponse.json({
      documents: docs.map((d) => ({ ...d, data: `data:${d.mimeType};base64,${d.data}` })),
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Counsellor documents GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params

    const counsellorPerms = await getUserPermissions(user.id, user.role as "COUNSELLOR")
    if (counsellorPerms.student_management !== true) {
      return NextResponse.json({ error: "Student management disabled" }, { status: 403 })
    }

    // PHASE 9 (WP-3c): same ADMIN bypass as GET (see above).
    const student =
      user.role === "ADMIN"
        ? await withPlatformTransaction((tx) =>
            tx.studentProfile.findUnique({ where: { id } }),
          )
        : await verifyCounsellorStudentAccess(user.id, id)
    if (!student) {
      return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })
    }

    const body = await req.json().catch(() => ({}))
    const documentId = String(body.documentId || "")
    const verificationStatus = String(body.verificationStatus || "")
    const reviewNote = String(body.reviewNote || "").slice(0, 1000)

    if (!documentId || !REVIEWER_STATUSES.has(verificationStatus)) {
      return NextResponse.json({ error: "Invalid review request" }, { status: 400 })
    }

    const doc = await db.academicDocument.findUnique({
      where: { id: documentId },
      select: { id: true, studentProfileId: true, verificationStatus: true, fileName: true },
    })
    if (!doc || doc.studentProfileId !== student.id) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 })
    }

    const updated = await db.academicDocument.update({
      where: { id: doc.id },
      data: {
        verificationStatus,
        reviewNote: reviewNote || null,
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
      select: {
        id: true,
        verificationStatus: true,
        reviewNote: true,
        reviewedAt: true,
      },
    })

    // Audit trail of verification decisions
    await logAudit({
      actorId: user.id,
      targetUserId: student.userId,
      action: "DOCUMENT_VERIFICATION",
      scope: "INDIVIDUAL",
      oldValue: { verificationStatus: doc.verificationStatus },
      newValue: { verificationStatus, fileName: doc.fileName },
      note: reviewNote || undefined,
    }).catch(() => {})

    return NextResponse.json({ document: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Counsellor documents PATCH error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
