// ============================================================================
// PHASE 6 — Parent & guardian engagement (explicit-link access control)
// ============================================================================
// IRON RULE: a parent sees ONLY students with an ACTIVE ParentStudentLink in
// the parent's institution. Knowing a student's email or id grants NOTHING.
//
// Link lifecycle:
//   invite (institution admin)     → PENDING_INVITE  (+ single-use token, hashed)
//   accept (authenticated parent)  → PENDING_CONSENT
//   consent (authenticated student, GRANT/DECLINE) → consentStatus
//   verify (institution admin)     → ACTIVE  (requires consentStatus=GRANTED)
//   revoke (institution admin)     → REVOKED (access ends immediately)
//
// Access helpers below are the ONLY way parent-facing APIs resolve student
// data; every read re-verifies link status from the DB.
// ============================================================================

import { createHash, randomBytes, timingSafeEqual } from "crypto"
import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { PARENT_ACCESS_SCOPES } from "@/lib/crm/constants"

export type TenantMeta = { ip: string | null; userAgent: string | null }

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

export function safeCompareToken(token: string, storedHash: string | null): boolean {
  if (!storedHash) return false
  const a = Buffer.from(hashToken(token))
  const b = Buffer.from(storedHash)
  return a.length === b.length && timingSafeEqual(a, b)
}

export type InviteParentInput = {
  institutionId: string
  studentUserId: string
  parentUserId: string
  relationship: string
  accessScope: Record<string, boolean>
  invitedByUserId: string
}

export type InviteParentResult =
  | { ok: true; linkId: string; invitationToken: string; expiresAt: Date }
  | { ok: false; error: string }

/**
 * Invite a parent for a student. The student must hold an ACTIVE membership
 * in the institution; the parent account must exist and hold a PARENT
 * membership (institution-level parent role from Phase 2). The invitation
 * token is returned ONCE and stored hashed.
 *
 * PHASE 9 (WP-3b) — RLS rewiring: `dbc` (additive, optional last parameter)
 * propagates the transaction-scoped tenant GUC; institution-route call sites
 * pass the withUserTransaction client, all other callers keep the shared
 * default (behaviour identical).
 */
export async function inviteParent(
  input: InviteParentInput,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
): Promise<InviteParentResult> {
  const studentMembership = await dbc.tenantMembership.findUnique({
    where: { userId_institutionId: { userId: input.studentUserId, institutionId: input.institutionId } },
    select: { status: true, roleKey: true },
  })
  if (!studentMembership || studentMembership.status !== "ACTIVE" || studentMembership.roleKey !== "STUDENT") {
    return { ok: false, error: "Student is not an active member of this institution" }
  }
  const parentMembership = await dbc.tenantMembership.findUnique({
    where: { userId_institutionId: { userId: input.parentUserId, institutionId: input.institutionId } },
    select: { status: true, roleKey: true },
  })
  if (!parentMembership || parentMembership.status !== "ACTIVE" || parentMembership.roleKey !== "PARENT") {
    return { ok: false, error: "The invited account does not hold an active PARENT membership in this institution" }
  }

  const existing = await dbc.parentStudentLink.findUnique({
    where: {
      institutionId_parentUserId_studentUserId: {
        institutionId: input.institutionId,
        parentUserId: input.parentUserId,
        studentUserId: input.studentUserId,
      },
    },
    select: { id: true, status: true },
  })
  if (existing && existing.status !== "REVOKED") {
    return { ok: false, error: `A ${existing.status} link already exists for this parent and student` }
  }

  // scope sanitisation — only platform-defined scopes pass
  const scope: Record<string, boolean> = {}
  for (const s of PARENT_ACCESS_SCOPES) {
    scope[s] = input.accessScope?.[s] === true
  }

  const token = randomBytes(24).toString("base64url")
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 14)

  const data = {
    relationship: input.relationship,
    status: "PENDING_INVITE" as const,
    invitedByUserId: input.invitedByUserId,
    accessScope: JSON.stringify(scope),
    consentStatus: "PENDING" as const,
    consentAt: null,
    consentMethod: null,
    verifiedByUserId: null,
    verifiedAt: null,
    invitationTokenHash: hashToken(token),
    tokenExpiresAt: expiresAt,
  }

  const link = existing
    ? await dbc.parentStudentLink.update({ where: { id: existing.id }, data })
    : await dbc.parentStudentLink.create({
        data: {
          institutionId: input.institutionId,
          parentUserId: input.parentUserId,
          studentUserId: input.studentUserId,
          ...data,
        },
        select: { id: true },
      })

  await logTenantAudit({
    institutionId: input.institutionId,
    actorUserId: input.invitedByUserId,
    action: "PARENT_LINK_INVITED",
    entityType: "ParentStudentLink",
    entityId: link.id,
    newValue: { parentUserId: input.parentUserId, studentUserId: input.studentUserId, scope },
    ...meta,
  }, dbc)

  return { ok: true, linkId: link.id, invitationToken: token, expiresAt }
}

/** Parent accepts the invitation (authenticated — the token alone is not enough). */
export async function acceptParentInvitation(
  parentUserId: string,
  institutionId: string,
  token: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
): Promise<{ ok: true; linkId: string } | { ok: false; error: string }> {
  const link = await dbc.parentStudentLink.findFirst({
    where: { parentUserId, institutionId, status: "PENDING_INVITE" },
    select: { id: true, invitationTokenHash: true, tokenExpiresAt: true },
  })
  if (!link) return { ok: false, error: "No pending invitation found" }
  if (!safeCompareToken(token, link.invitationTokenHash)) {
    return { ok: false, error: "Invalid invitation token" }
  }
  if (link.tokenExpiresAt && link.tokenExpiresAt.getTime() < Date.now()) {
    return { ok: false, error: "Invitation expired — ask the institution to resend" }
  }

  await dbc.parentStudentLink.update({
    where: { id: link.id },
    data: { status: "PENDING_CONSENT", invitationTokenHash: null },
  })

  await logTenantAudit({
    institutionId,
    actorUserId: parentUserId,
    action: "PARENT_LINK_ACCEPTED",
    entityType: "ParentStudentLink",
    entityId: link.id,
    ...meta,
  }, dbc)

  return { ok: true, linkId: link.id }
}

/** Student consents (or declines) to a specific parent link. */
export async function setStudentConsent(
  studentUserId: string,
  linkId: string,
  grant: boolean,
  method: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const link = await dbc.parentStudentLink.findFirst({
    where: { id: linkId, studentUserId, status: { in: ["PENDING_INVITE", "PENDING_CONSENT"] } },
    select: { id: true, institutionId: true, status: true },
  })
  if (!link) return { ok: false, error: "No link awaiting your consent" }

  await dbc.parentStudentLink.update({
    where: { id: link.id },
    data: {
      consentStatus: grant ? "GRANTED" : "DECLINED",
      consentAt: grant ? new Date() : null,
      consentMethod: method,
      // an invited-but-not-accepted link cannot pass verification
      status: "PENDING_CONSENT",
    },
  })

  await logTenantAudit({
    institutionId: link.institutionId,
    actorUserId: studentUserId,
    action: grant ? "PARENT_LINK_CONSENT_GRANTED" : "PARENT_LINK_CONSENT_DECLINED",
    entityType: "ParentStudentLink",
    entityId: link.id,
    newValue: { method },
    ...meta,
  }, dbc)

  return { ok: true }
}

/**
 * Institution verifies the guardianship claim → link goes ACTIVE. Requires
 * the student's consent to be GRANTED first.
 */
export async function verifyParentLink(
  institutionId: string,
  linkId: string,
  verifierUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const link = await dbc.parentStudentLink.findFirst({
    where: { id: linkId, institutionId },
    select: { id: true, status: true, consentStatus: true },
  })
  if (!link) return { ok: false, error: "Link not found" }
  if (link.consentStatus !== "GRANTED") {
    return { ok: false, error: "Student consent is required before the link can be verified" }
  }

  await dbc.parentStudentLink.update({
    where: { id: link.id },
    data: { status: "ACTIVE", verifiedByUserId: verifierUserId, verifiedAt: new Date() },
  })

  await logTenantAudit({
    institutionId,
    actorUserId: verifierUserId,
    action: "PARENT_LINK_VERIFIED",
    entityType: "ParentStudentLink",
    entityId: link.id,
    oldValue: { status: link.status },
    newValue: { status: "ACTIVE" },
    ...meta,
  }, dbc)

  return { ok: true }
}

export async function revokeParentLink(
  institutionId: string,
  linkId: string,
  actorUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
): Promise<void> {
  const link = await dbc.parentStudentLink.findFirst({
    where: { id: linkId, institutionId },
    select: { id: true, status: true },
  })
  if (!link) throw new Error("NOT_FOUND")
  await dbc.parentStudentLink.update({
    where: { id: link.id },
    data: { status: "REVOKED", invitationTokenHash: null },
  })
  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "PARENT_LINK_REVOKED",
    entityType: "ParentStudentLink",
    entityId: link.id,
    oldValue: { status: link.status },
    newValue: { status: "REVOKED" },
    ...meta,
  }, dbc)
}

// ---- Parent-facing access resolution (the ONLY sanctioned path) --------------

export type LinkedChild = {
  linkId: string
  institutionId: string
  studentUserId: string
  studentName: string
  relationship: string
  accessScope: Record<string, boolean>
}

/**
 * Resolve the parent's ACTIVE links. status=ACTIVE means consent GRANTED and
 * institution verification completed — anything else returns nothing.
 */
export async function listActiveParentLinks(parentUserId: string, dbc: Prisma.TransactionClient = db): Promise<LinkedChild[]> {
  const links = await dbc.parentStudentLink.findMany({
    where: { parentUserId, status: "ACTIVE" },
    include: { student: { select: { id: true, name: true } } },
  })
  return links.map((l) => ({
    linkId: l.id,
    institutionId: l.institutionId,
    studentUserId: l.studentUserId,
    studentName: l.student.name,
    relationship: l.relationship,
    accessScope: safeParseScope(l.accessScope),
  }))
}

/**
 * Authorise a parent's read of ONE student. Re-verifies the ACTIVE link in
 * the DB on every call — revocation takes effect immediately.
 */
export async function assertParentCanReadStudent(
  parentUserId: string,
  studentUserId: string,
  requiredScope?: (typeof PARENT_ACCESS_SCOPES)[number],
  dbc: Prisma.TransactionClient = db,
): Promise<{ ok: true; linkId: string; scope: Record<string, boolean> } | { ok: false }> {
  const link = await dbc.parentStudentLink.findFirst({
    where: { parentUserId, studentUserId, status: "ACTIVE" },
    select: { id: true, accessScope: true },
  })
  if (!link) return { ok: false }
  const scope = safeParseScope(link.accessScope)
  if (requiredScope && scope[requiredScope] !== true) return { ok: false }
  return { ok: true, linkId: link.id, scope }
}

function safeParseScope(json: string): Record<string, boolean> {
  try {
    const parsed = JSON.parse(json || "{}") as Record<string, unknown>
    const out: Record<string, boolean> = {}
    for (const s of PARENT_ACCESS_SCOPES) out[s] = parsed[s] === true
    return out
  } catch {
    return {}
  }
}
