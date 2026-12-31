import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertStorageWithinLimit, UsageLimitError } from "@/lib/billing/usage"
import { DOC_TYPES } from "@/lib/education-systems"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Academic document upload / list / delete for the authenticated STUDENT.
 *
 *   GET    /api/profile/documents          — own documents (metadata only)
 *   POST   /api/profile/documents          — multipart upload (file, docType, note?, academicRecordId?)
 *   DELETE /api/profile/documents?id=...   — remove an own document (not one under review)
 *
 * Verification is a staff decision: uploads land as "documents-submitted"
 * and counsellors / super admins move them through the workflow. Uploaded
 * files are visible ONLY to the owning student and authorized staff.
 */

const MAX_BYTES = 3 * 1024 * 1024 // 3 MB — small academic documents (PDFs / images)
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
])

// PHASE 9 (WP-3c): own StudentProfile read under user scope (RLS phase3
// grants users their own profile via app.current_user_id).
async function ownProfile(userId: string) {
  return withUserTransaction(userId, null, (tx) =>
    tx.studentProfile.findUnique({ where: { userId } }),
  )
}

export async function GET() {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await ownProfile(user.id)
    if (!profile) return NextResponse.json({ documents: [] })
    const docs = await db.academicDocument.findMany({
      where: { studentProfileId: profile.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        docType: true,
        fileName: true,
        mimeType: true,
        sizeKb: true,
        verificationStatus: true,
        uploadNote: true,
        reviewNote: true,
        academicRecordId: true,
        reviewedAt: true,
        createdAt: true,
      },
    })
    return NextResponse.json({ documents: docs })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Documents GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await ownProfile(user.id)
    if (!profile) {
      return NextResponse.json({ error: "Student profile not found" }, { status: 404 })
    }

    const form = await req.formData().catch(() => null)
    if (!form) {
      return NextResponse.json({ error: "Multipart form data required" }, { status: 400 })
    }
    const file = form.get("file")
    const docType = String(form.get("docType") || "")
    const uploadNote = String(form.get("uploadNote") || "").slice(0, 500)
    const academicRecordId = String(form.get("academicRecordId") || "")

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "A document file is required" }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Document is too large — maximum size is 3 MB" },
        { status: 413 }
      )
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "Document is empty" }, { status: 400 })
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported file type — upload PDF, PNG, JPG or WEBP" },
        { status: 415 }
      )
    }
    if (!DOC_TYPES.includes(docType as (typeof DOC_TYPES)[number])) {
      return NextResponse.json({ error: "Unknown document type" }, { status: 400 })
    }

    // PHASE 5 — storage usage limit: uploading one more document must stay
    // inside the institution's plan storage (platform-level students with
    // no institution are unaffected). Reads of existing documents are
    // never blocked.
    if (profile.institutionId) {
      try {
        await assertStorageWithinLimit(profile.institutionId, file.size / 1024, user)
      } catch (e) {
        if (e instanceof UsageLimitError) {
          return NextResponse.json(
            {
              error: e.code,
              message: e.message,
              kind: e.kind,
              planCode: e.planCode,
              usage: e.usage,
              upgradeHint: "Contact your institution administrator or the platform operator to upgrade the plan.",
            },
            { status: e.status },
          )
        }
        throw e
      }
    }

    // When linked to an academic record, verify ownership of that record
    let recordId: string | null = null
    if (academicRecordId) {
      const record = await db.academicRecord.findUnique({
        where: { id: academicRecordId },
        select: { id: true, studentProfileId: true },
      })
      if (!record || record.studentProfileId !== profile.id) {
        return NextResponse.json({ error: "Academic record not found" }, { status: 404 })
      }
      recordId = record.id
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const doc = await db.academicDocument.create({
      data: {
        studentProfileId: profile.id,
        academicRecordId: recordId,
        docType,
        fileName: file.name.slice(0, 200),
        mimeType: file.type,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        data: buffer.toString("base64"),
        verificationStatus: "documents-submitted",
        uploadNote: uploadNote || null,
      },
      select: {
        id: true,
        docType: true,
        fileName: true,
        sizeKb: true,
        verificationStatus: true,
        createdAt: true,
      },
    })

    return NextResponse.json({ document: doc }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Document POST error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await ownProfile(user.id)
    if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 })

    const id = new URL(req.url).searchParams.get("id") || ""
    const doc = await db.academicDocument.findUnique({
      where: { id },
      select: { id: true, studentProfileId: true, verificationStatus: true },
    })
    if (!doc || doc.studentProfileId !== profile.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    if (doc.verificationStatus === "under-review" || doc.verificationStatus === "verified") {
      return NextResponse.json(
        { error: "This document is being reviewed or verified and cannot be removed" },
        { status: 409 }
      )
    }
    await db.academicDocument.delete({ where: { id: doc.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Document DELETE error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
