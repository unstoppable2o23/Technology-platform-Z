// ============================================================================
// PHASE 6 — Secure student/admission document management
// PHASE 9 (WP-4) — byte transport now routes through the storage service
//   facade (getStorage()): LOCAL private disk by default, or Supabase Storage
//   when the operator configures it. Validation, checksums, DB shape and the
//   audit trail are UNCHANGED from Phase 6, byte-for-byte.
// ============================================================================
// Storage posture (matches the Phase 6 brief, extended by Phase 9):
//   - Bytes live in a PRIVATE storage root (env DOCUMENT_STORAGE_ROOT,
//     default <repo>/.private-docs) which is NEVER web-served — it sits
//     outside public/ and no static route exposes it. With the Supabase
//     adapter configured, bytes live in a PRIVATE bucket reachable only with
//     the service-role key (server-side only).
//   - There are NO public document URLs. Downloads stream exclusively through
//     the authorised API route (and, since Phase 9, the token-bound
//     /api/files/[token] route that re-checks session + tenant + permission),
//     which writes a DocumentAccessLog row for every access.
//   - Uploads are validated: extension allowlist, MIME allowlist, magic-byte
//     sniffing for pdf/png/jpeg, size cap, SHA-256 checksum.
//   - PHASE 9: uploads for plan-limited institutions additionally pass
//     assertStorageWithinLimit (Phase 5 storage accounting). Institutions
//     WITHOUT an enforced plan (unlimited) are unaffected — the check returns
//     early when the plan's storage limit is unlimited.
//   - Swapping storage providers via STORAGE_PROVIDER keeps every call site
//     unchanged (the storageKey abstraction).
// ============================================================================

import { createHash, randomUUID } from "crypto"
import path from "path"
import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { DOCUMENT_MAX_SIZE_MB } from "@/lib/crm/constants"
import { getStorage, localDocumentStorageRoot } from "@/lib/storage"
import { assertStorageWithinLimit, UsageLimitError } from "@/lib/billing/usage"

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

/**
 * Phase 6 export preserved for operators/tools: the LOCAL private root.
 * (Active bytes may live in Supabase Storage when configured — this reports
 * the local root path, which is where LOCAL-provider bytes live.)
 */
export function documentStorageRoot(): string {
  return localDocumentStorageRoot()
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
  dbc: Prisma.TransactionClient = db,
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

  const sizeKb = Math.ceil(bytes.length / 1024)

  // PHASE 9 — plan-limited storage enforcement. Unlimited plans (no
  // subscription or an unlimited storage entitlement) return early inside
  // assertStorageWithinLimit and are completely unaffected. A reached limit
  // is converted into the existing { ok: false, error } result shape so the
  // exported contract stays intact; the honest usage numbers ride in the
  // message itself.
  try {
    await assertStorageWithinLimit(input.institutionId, sizeKb, { id: input.uploadedByUserId }, dbc)
  } catch (e) {
    if (e instanceof UsageLimitError) {
      return {
        ok: false,
        error: `${e.message} Current usage vs limits: ${JSON.stringify(e.usage)}`,
      }
    }
    throw e
  }

  const checksum = createHash("sha256").update(bytes).digest("hex")
  const now = new Date()
  const storageKey = path.posix.join(
    input.institutionId,
    String(now.getFullYear()),
    `${randomUUID()}.${ext}`,
  )

  // PHASE 9 — bytes move through the storage service facade (atomic local
  // writes or the Supabase adapter). A failed put throws before any DB row is
  // created — identical ordering to the Phase 6 direct-write behaviour.
  await getStorage().put(storageKey, bytes, { contentType: input.mimeType })

  const version = (input.previousVersion ?? 0) + 1

  const doc = await dbc.admissionDocument.create({
    data: {
      institutionId: input.institutionId,
      applicationId: input.applicationId ?? null,
      studentProfileId: input.studentProfileId ?? null,
      category: input.category,
      title: input.title.slice(0, 160),
      fileName: path.basename(input.fileName).slice(0, 200),
      mimeType: input.mimeType,
      sizeKb,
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
      sizeKb,
      version,
      applicationId: input.applicationId ?? null,
    },
    ...meta,
  }, dbc)

  return { ok: true, documentId: doc.id, sizeKb, checksum }
}

/** Read document bytes (callers have ALREADY passed tenant + access checks). */
export async function readDocumentBytes(
  institutionId: string,
  documentId: string,
  dbc: Prisma.TransactionClient = db,
): Promise<{ found: true; doc: { fileName: string; mimeType: string; sizeKb: number; storageKey: string }; bytes: Buffer } | { found: false }> {
  const doc = await dbc.admissionDocument.findFirst({
    where: { id: documentId, institutionId },
    select: { fileName: true, mimeType: true, sizeKb: true, storageKey: true },
  })
  if (!doc) return { found: false }
  // storageKey is server-managed; guard against traversal just in case
  if (doc.storageKey.includes("..")) return { found: false }
  try {
    // PHASE 9 — bytes come from the storage service facade. A missing object
    // (LOCAL ENOENT or provider 404) or any StorageError maps to the same
    // { found: false } result the Phase 6 callers already handle as 404.
    const bytes = await getStorage().get(doc.storageKey)
    return { found: true, doc, bytes }
  } catch {
    return { found: false }
  }
}

export async function deleteDocumentBytes(storageKey: string): Promise<void> {
  if (storageKey.includes("..")) return
  try {
    await getStorage().delete(storageKey)
  } catch {
    // best-effort cleanup (unchanged Phase 6 posture)
  }
}

export async function logDocumentAccess(
  institutionId: string,
  documentId: string,
  accessedByUserId: string,
  action: string,
  dbc: Prisma.TransactionClient = db,
): Promise<void> {
  try {
    await dbc.documentAccessLog.create({
      data: { institutionId, documentId, accessedByUserId, action },
    })
  } catch (e) {
    console.error("[crm] document access log failed:", e)
  }
}
