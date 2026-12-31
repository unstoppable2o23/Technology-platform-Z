// ============================================================================
// PHASE 6 — Secure student/admission document management
// ============================================================================
// Storage posture (matches the Phase 6 brief):
//   - Bytes live in a PRIVATE storage root (env DOCUMENT_STORAGE_ROOT,
//     default <repo>/.private-docs) which is NEVER web-served — it sits
//     outside public/ and no static route exposes it.
//   - There are NO public document URLs. Downloads stream exclusively through
//     the authorised API route, which re-checks tenant + permission and writes
//     a DocumentAccessLog row for every access.
//   - Uploads are validated: extension allowlist, MIME allowlist, magic-byte
//     sniffing for pdf/png/jpeg, size cap, SHA-256 checksum.
//   - Production note: swapping DOCUMENT_STORAGE_ROOT for an S3/GCS adapter
//     keeps every call site unchanged (the storageKey abstraction).
// ============================================================================

import { createHash, randomUUID } from "crypto"
import { mkdir, writeFile, readFile, stat, unlink } from "fs/promises"
import path from "path"
import { db } from "@/lib/db"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { DOCUMENT_MAX_SIZE_MB } from "@/lib/crm/constants"

export type TenantMeta = { ip: string | null; userAgent: string | null }

const ALLOWED_EXTENSIONS = new Set([
  "pdf", "jpg", "jpeg", "png", "webp", "doc", "docx", "xls", "xlsx", "csv", "txt",
])
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "text/plain",
])

export function documentStorageRoot(): string {
  return process.env.DOCUMENT_STORAGE_ROOT || path.join(process.cwd(), ".private-docs")
}

/** Magic-byte sniffing — cheap content-type verification for the common cases. */
function detectMagicType(buf: Buffer): string | null {
  if (buf.length < 12) return null
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return "application/pdf"
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg"
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png"
  const riff = buf.slice(0, 4).toString("ascii")
  const webp = buf.slice(8, 12).toString("ascii")
  if (riff === "RIFF" && webp === "WEBP") return "image/webp"
  if (buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)) {
    // zip container: docx/xlsx share it — extension disambiguates
    return "zip-container"
  }
  return null
}

export type UploadDocumentInput = {
  institutionId: string
  applicationId?: string | null
  studentProfileId?: string | null
  category: string
  title: string
  fileName: string
  mimeType: string
  expiresAt?: Date | null
  uploadedByUserId: string
  /** previous AdmissionDocument id when this is a new version */
  previousVersionId?: string | null
  previousVersion?: number
}

export type UploadDocumentResult =
  | { ok: true; documentId: string; sizeKb: number; checksum: string }
  | { ok: false; error: string }

export async function saveDocument(
  input: UploadDocumentInput,
  bytes: Buffer,
  meta: TenantMeta,
): Promise<UploadDocumentResult> {
  if (!bytes || bytes.length === 0) return { ok: false, error: "Empty file" }
  const maxBytes = DOCUMENT_MAX_SIZE_MB * 1024 * 1024
  if (bytes.length > maxBytes) {
    return { ok: false, error: `File exceeds the ${DOCUMENT_MAX_SIZE_MB} MB limit` }
  }

  const ext = path.extname(input.fileName).slice(1).toLowerCase()
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { ok: false, error: `File type ".${ext}" is not allowed` }
  }
  if (!ALLOWED_MIME.has(input.mimeType)) {
    return { ok: false, error: `MIME type "${input.mimeType}" is not allowed` }
  }

  const magic = detectMagicType(bytes)
  if (magic === "application/pdf" && input.mimeType !== "application/pdf") {
    return { ok: false, error: "Content is a PDF but was declared as something else" }
  }
  if (magic === "image/jpeg" && input.mimeType !== "image/jpeg") {
    return { ok: false, error: "Content is a JPEG image but was declared as something else" }
  }
  if (magic === "image/png" && input.mimeType !== "image/png") {
    return { ok: false, error: "Content is a PNG image but was declared as something else" }
  }
  if (magic === "image/webp" && input.mimeType !== "image/webp") {
    return { ok: false, error: "Content is a WebP image but was declared as something else" }
  }
  if (magic === "zip-container" && !ext.startsWith("doc") && !ext.startsWith("xls")) {
    return { ok: false, error: "Unexpected archive content" }
  }

  const checksum = createHash("sha256").update(bytes).digest("hex")
  const now = new Date()
  const storageKey = path.posix.join(
    input.institutionId,
    String(now.getFullYear()),
    `${randomUUID()}.${ext}`,
  )
  const absPath = path.join(documentStorageRoot(), storageKey)
  await mkdir(path.dirname(absPath), { recursive: true })
  await writeFile(absPath, bytes)

  const version = (input.previousVersion ?? 0) + 1

  const doc = await db.admissionDocument.create({
    data: {
      institutionId: input.institutionId,
      applicationId: input.applicationId ?? null,
      studentProfileId: input.studentProfileId ?? null,
      category: input.category,
      title: input.title.slice(0, 160),
      fileName: path.basename(input.fileName).slice(0, 200),
      mimeType: input.mimeType,
      sizeKb: Math.ceil(bytes.length / 1024),
      storageKey,
      checksumSha256: checksum,
      version,
      previousVersionId: input.previousVersionId ?? null,
      verificationStatus: "PENDING",
      expiresAt: input.expiresAt ?? null,
      uploadedByUserId: input.uploadedByUserId,
    },
    select: { id: true },
  })

  await logTenantAudit({
    institutionId: input.institutionId,
    actorUserId: input.uploadedByUserId,
    action: "DOCUMENT_UPLOADED",
    entityType: "AdmissionDocument",
    entityId: doc.id,
    newValue: {
      category: input.category,
      sizeKb: Math.ceil(bytes.length / 1024),
      version,
      applicationId: input.applicationId ?? null,
    },
    ...meta,
  })

  return { ok: true, documentId: doc.id, sizeKb: Math.ceil(bytes.length / 1024), checksum }
}

/** Read document bytes (callers have ALREADY passed tenant + access checks). */
export async function readDocumentBytes(
  institutionId: string,
  documentId: string,
): Promise<{ found: true; doc: { fileName: string; mimeType: string; sizeKb: number; storageKey: string }; bytes: Buffer } | { found: false }> {
  const doc = await db.admissionDocument.findFirst({
    where: { id: documentId, institutionId },
    select: { fileName: true, mimeType: true, sizeKb: true, storageKey: true },
  })
  if (!doc) return { found: false }
  // storageKey is server-managed; guard against traversal just in case
  if (doc.storageKey.includes("..")) return { found: false }
  try {
    const absPath = path.join(documentStorageRoot(), doc.storageKey)
    await stat(absPath)
    const bytes = await readFile(absPath)
    return { found: true, doc, bytes }
  } catch {
    return { found: false }
  }
}

export async function deleteDocumentBytes(storageKey: string): Promise<void> {
  if (storageKey.includes("..")) return
  try {
    await unlink(path.join(documentStorageRoot(), storageKey))
  } catch {
    // best-effort cleanup
  }
}

export async function logDocumentAccess(
  institutionId: string,
  documentId: string,
  accessedByUserId: string,
  action: string,
): Promise<void> {
  try {
    await db.documentAccessLog.create({
      data: { institutionId, documentId, accessedByUserId, action },
    })
  } catch (e) {
    console.error("[crm] document access log failed:", e)
  }
}
