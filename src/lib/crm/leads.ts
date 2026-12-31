// ============================================================================
// PHASE 6 — Lead service (create / dedup / assign / activity trail / import)
// ============================================================================
// All functions are tenant-scoped: callers pass the GUARDED institutionId
// (never a client-supplied one). Duplicate detection flags — it never
// silently drops enquiries. Every mutation appends a LeadActivity row and a
// TenantAuditLog entry (audit failures never block the operation).
// ============================================================================

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import {
  CRM_LEAD_STAGES,
  CRM_LEAD_STAGE_TRANSITIONS,
  CRM_CONVERSION_STAGES,
  type CrmLeadStage,
} from "@/lib/crm/constants"
import { normalizeEmail, normalizePhone, type LeadImportRow } from "@/lib/crm/csv"
import { fireWorkflowTrigger } from "@/lib/crm/workflows"

type TenantMeta = { ip: string | null; userAgent: string | null }

// ---- Duplicate detection -----------------------------------------------------

export type DuplicateMatch = {
  lead: { id: string; fullName: string; email: string | null; phone: string | null; stage: string; createdAt: Date }
  matchedOn: "EMAIL" | "PHONE"
}

/**
 * Detect duplicate enquiries WITHIN the institution by exact normalised
 * email or phone (active pipeline only — LOST leads do not block a fresh
 * enquiry). Tenant-scoped by construction.
 *
 * PHASE 9 (WP-3b) — RLS rewiring: `dbc` (additive, optional last parameter)
 * lets callers propagate the transaction-scoped tenant GUC. Institution-route
 * call sites pass the withUserTransaction client; other callers keep the
 * shared-client default (behaviour identical).
 */
export async function findLeadDuplicates(
  institutionId: string,
  email: string | null,
  phone: string | null,
  excludeLeadId?: string,
  dbc: Prisma.TransactionClient = db,
): Promise<DuplicateMatch[]> {
  const or: Array<Record<string, unknown>> = []
  if (email) or.push({ email })
  if (phone) or.push({ phone })
  if (or.length === 0) return []

  const candidates = await dbc.cRMLead.findMany({
    where: {
      institutionId,
      stage: { not: "LOST" },
      id: excludeLeadId ? { not: excludeLeadId } : undefined,
      OR: or,
    },
    select: { id: true, fullName: true, email: true, phone: true, stage: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 10,
  })

  return candidates.map((c) => ({
    lead: c,
    matchedOn: email && c.email === email ? "EMAIL" : "PHONE",
  }))
}

// ---- Creation ------------------------------------------------------------------

export type CreateLeadInput = {
  fullName: string
  email?: string | null
  phone?: string | null
  source: string
  details?: Record<string, unknown> | null
  assignedToUserId?: string | null
  studentUserId?: string | null
  followUpAt?: Date | null
  followUpNote?: string | null
  actorUserId: string | null
  /** true when the creation is automated (workflows/imports) */
  isSystem?: boolean
}

export type CreateLeadResult = {
  lead: Awaited<ReturnType<typeof db.cRMLead.create>>
  duplicates: DuplicateMatch[]
}

export async function createLead(
  institutionId: string,
  input: CreateLeadInput,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
): Promise<CreateLeadResult> {
  const email = normalizeEmail(input.email)
  const phone = normalizePhone(input.phone)
  if (!email && !phone) {
    throw new Error("VALIDATION: a lead needs at least one of email or phone")
  }

  const duplicates = await findLeadDuplicates(institutionId, email, phone, undefined, dbc)
  const duplicateOfId = duplicates[0]?.lead.id ?? null

  const lead = await dbc.cRMLead.create({
    data: {
      institutionId,
      fullName: input.fullName.slice(0, 120),
      email,
      phone,
      source: input.source,
      stage: "NEW_ENQUIRY",
      details: input.details ? JSON.stringify(input.details) : null,
      assignedToUserId: input.assignedToUserId ?? null,
      assignedAt: input.assignedToUserId ? new Date() : null,
      studentUserId: input.studentUserId ?? null,
      followUpAt: input.followUpAt ?? null,
      followUpNote: input.followUpNote ?? null,
      duplicateOfId,
      createdById: input.isSystem ? null : input.actorUserId,
    },
  })

  await dbc.leadActivity.create({
    data: {
      institutionId,
      leadId: lead.id,
      type: "NOTE",
      content: "Lead created",
      actorUserId: input.isSystem ? null : input.actorUserId,
    },
  })
  if (duplicateOfId) {
    await dbc.leadActivity.create({
      data: {
        institutionId,
        leadId: lead.id,
        type: "OTHER",
        content: `Flagged as possible duplicate of lead ${duplicateOfId}`,
        actorUserId: input.isSystem ? null : input.actorUserId,
      },
    })
  }

  await logTenantAudit({
    institutionId,
    actorUserId: input.actorUserId,
    action: "CRM_LEAD_CREATED",
    entityType: "CRMLead",
    entityId: lead.id,
    newValue: { fullName: lead.fullName, email: lead.email, phone: lead.phone, source: lead.source, duplicateOfId },
    ...meta,
  }, dbc)

  // Non-decisional automations (never throws into the request path).
  await fireWorkflowTrigger(institutionId, "LEAD_CREATED", "CRMLead", lead.id, {
    leadId: lead.id,
    fullName: lead.fullName,
  }, dbc).catch((e) => console.error("[crm] LEAD_CREATED workflow failed:", e))

  return { lead, duplicates }
}

// ---- Edit ---------------------------------------------------------------------

export type UpdateLeadInput = {
  fullName?: string
  email?: string | null
  phone?: string | null
  source?: string
  details?: Record<string, unknown> | null
  followUpAt?: Date | null
  followUpNote?: string | null
  lostReason?: string | null
}

export async function updateLead(
  institutionId: string,
  leadId: string,
  input: UpdateLeadInput,
  actorUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
) {
  const existing = await dbc.cRMLead.findFirst({ where: { id: leadId, institutionId } })
  if (!existing) throw new Error("NOT_FOUND")

  const data: Record<string, unknown> = {}
  const changes: Record<string, { from: unknown; to: unknown }> = {}

  if (input.fullName !== undefined && input.fullName !== existing.fullName) {
    data.fullName = input.fullName.slice(0, 120)
    changes.fullName = { from: existing.fullName, to: data.fullName }
  }
  if (input.email !== undefined) {
    const email = normalizeEmail(input.email)
    if (email !== existing.email) {
      data.email = email
      changes.email = { from: existing.email, to: email }
    }
  }
  if (input.phone !== undefined) {
    const phone = normalizePhone(input.phone)
    if (phone !== existing.phone) {
      data.phone = phone
      changes.phone = { from: existing.phone, to: phone }
    }
  }
  if (input.source !== undefined && input.source !== existing.source) {
    data.source = input.source
    changes.source = { from: existing.source, to: input.source }
  }
  if (input.followUpAt !== undefined) data.followUpAt = input.followUpAt
  if (input.followUpNote !== undefined) data.followUpNote = input.followUpNote
  if (input.lostReason !== undefined) data.lostReason = input.lostReason
  if (input.details !== undefined && input.details !== null) {
    data.details = JSON.stringify(input.details)
  }

  if (Object.keys(data).length === 0) return existing

  const updated = await dbc.cRMLead.update({ where: { id: leadId }, data })

  // Re-check duplicates when identity fields changed.
  if (data.email !== undefined || data.phone !== undefined) {
    const dups = await findLeadDuplicates(institutionId, updated.email, updated.phone, leadId, dbc)
    const dupId = dups[0]?.lead.id ?? null
    if (dupId !== existing.duplicateOfId) {
      await dbc.cRMLead.update({ where: { id: leadId }, data: { duplicateOfId: dupId } })
    }
  }

  if (data.source !== undefined) {
    await dbc.leadActivity.create({
      data: {
        institutionId,
        leadId,
        type: "SOURCE_CHANGE",
        content: `Source changed from ${existing.source} to ${data.source}`,
        actorUserId,
      },
    })
  }
  if (input.followUpAt !== undefined) {
    await dbc.leadActivity.create({
      data: {
        institutionId,
        leadId,
        type: input.followUpAt ? "FOLLOW_UP_SCHEDULED" : "FOLLOW_UP_DONE",
        content: input.followUpAt
          ? `Follow-up scheduled for ${input.followUpAt.toISOString()}${input.followUpNote ? ` — ${input.followUpNote}` : ""}`
          : "Follow-up cleared",
        actorUserId,
      },
    })
  }

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "CRM_LEAD_UPDATED",
    entityType: "CRMLead",
    entityId: leadId,
    oldValue: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.from])),
    newValue: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.to])),
    ...meta,
  }, dbc)

  return updated
}

// ---- Stage transitions ----------------------------------------------------------

export async function changeLeadStage(
  institutionId: string,
  leadId: string,
  toStage: CrmLeadStage,
  actorUserId: string,
  meta: TenantMeta,
  options: { lostReason?: string | null } = {},
  dbc: Prisma.TransactionClient = db,
) {
  const lead = await dbc.cRMLead.findFirst({ where: { id: leadId, institutionId } })
  if (!lead) throw new Error("NOT_FOUND")

  if (!(CRM_LEAD_STAGES as readonly string[]).includes(toStage)) {
    throw new Error("VALIDATION: unknown stage")
  }
  const from = lead.stage as CrmLeadStage
  const allowed = CRM_LEAD_STAGE_TRANSITIONS[from] ?? []
  if (!allowed.includes(toStage)) {
    throw new Error(`VALIDATION: cannot move lead from ${from} to ${toStage}`)
  }

  const data: Record<string, unknown> = { stage: toStage }
  if (toStage === "LOST") data.lostReason = options.lostReason ?? null
  if (toStage === "ENROLLED") data.convertedAt = new Date()
  if (toStage === "FOLLOW_UP_REQUIRED" && !lead.followUpAt) {
    // default follow-up horizon: 3 days
    const d = new Date()
    d.setDate(d.getDate() + 3)
    data.followUpAt = d
  }

  const updated = await dbc.cRMLead.update({ where: { id: leadId }, data })

  await dbc.leadActivity.create({
    data: {
      institutionId,
      leadId,
      type: "STATUS_CHANGE",
      content: `Stage: ${from} → ${toStage}${options.lostReason ? ` (reason: ${options.lostReason})` : ""}`,
      actorUserId,
    },
  })

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "CRM_LEAD_STAGE_CHANGED",
    entityType: "CRMLead",
    entityId: leadId,
    oldValue: { stage: from },
    newValue: { stage: toStage, lostReason: options.lostReason ?? null },
    ...meta,
  }, dbc)

  return updated
}

// ---- Assignment ------------------------------------------------------------------

export async function assignLead(
  institutionId: string,
  leadId: string,
  assignedToUserId: string | null,
  actorUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
) {
  const lead = await dbc.cRMLead.findFirst({ where: { id: leadId, institutionId } })
  if (!lead) throw new Error("NOT_FOUND")

  if (assignedToUserId) {
    // The assignee must hold an ACTIVE membership in THIS institution.
    const membership = await dbc.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: assignedToUserId, institutionId } },
      select: { status: true, roleKey: true },
    })
    if (!membership || membership.status !== "ACTIVE") {
      throw new Error("VALIDATION: assignee is not an active member of this institution")
    }
  }

  const updated = await dbc.cRMLead.update({
    where: { id: leadId },
    data: { assignedToUserId, assignedAt: assignedToUserId ? new Date() : null },
  })

  await dbc.leadActivity.create({
    data: {
      institutionId,
      leadId,
      type: "ASSIGNMENT",
      content: assignedToUserId ? `Lead assigned to user ${assignedToUserId}` : "Lead unassigned",
      actorUserId,
    },
  })

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "CRM_LEAD_ASSIGNED",
    entityType: "CRMLead",
    entityId: leadId,
    oldValue: { assignedToUserId: lead.assignedToUserId },
    newValue: { assignedToUserId },
    ...meta,
  }, dbc)

  return updated
}

/** Bulk assignment with a per-institution cap; returns per-lead outcomes. */
export async function bulkAssignLeads(
  institutionId: string,
  leadIds: string[],
  assignedToUserId: string | null,
  actorUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
) {
  const results: Array<{ leadId: string; ok: boolean; error?: string }> = []
  // membership verified ONCE — same institution for the whole batch
  if (assignedToUserId) {
    const membership = await dbc.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: assignedToUserId, institutionId } },
      select: { status: true },
    })
    if (!membership || membership.status !== "ACTIVE") {
      throw new Error("VALIDATION: assignee is not an active member of this institution")
    }
  }
  for (const leadId of leadIds.slice(0, 200)) {
    try {
      const lead = await dbc.cRMLead.findFirst({
        where: { id: leadId, institutionId },
        select: { id: true },
      })
      if (!lead) {
        results.push({ leadId, ok: false, error: "NOT_FOUND" })
        continue
      }
      await dbc.cRMLead.update({
        where: { id: leadId },
        data: { assignedToUserId, assignedAt: assignedToUserId ? new Date() : null },
      })
      await dbc.leadActivity.create({
        data: {
          institutionId,
          leadId,
          type: "ASSIGNMENT",
          content: assignedToUserId ? `Bulk-assigned to user ${assignedToUserId}` : "Bulk-unassigned",
          actorUserId,
        },
      })
      results.push({ leadId, ok: true })
    } catch (e) {
      results.push({ leadId, ok: false, error: e instanceof Error ? e.message : "ERROR" })
    }
  }

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "CRM_LEADS_BULK_ASSIGNED",
    entityType: "CRMLead",
    newValue: { count: results.filter((r) => r.ok).length, assignedToUserId, total: leadIds.length },
    ...meta,
  }, dbc)

  return results
}

// ---- Activities (communication history & notes) ----------------------------------

export async function addLeadActivity(
  institutionId: string,
  leadId: string,
  input: { type: string; content: string; occurredAt?: Date | null; markContacted?: boolean },
  actorUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
) {
  const lead = await dbc.cRMLead.findFirst({ where: { id: leadId, institutionId }, select: { id: true } })
  if (!lead) throw new Error("NOT_FOUND")

  const activity = await dbc.leadActivity.create({
    data: {
      institutionId,
      leadId,
      type: input.type,
      content: input.content.slice(0, 4000),
      occurredAt: input.occurredAt ?? new Date(),
      actorUserId,
    },
  })

  const data: Record<string, unknown> = {}
  if (["CALL", "EMAIL", "SMS", "MEETING", "WHATSAPP"].includes(input.type)) {
    data.lastContactedAt = input.occurredAt ?? new Date()
  }
  if (input.markContacted) data.lastContactedAt = input.occurredAt ?? new Date()
  if (Object.keys(data).length > 0) {
    await dbc.cRMLead.update({ where: { id: leadId }, data })
  }

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "CRM_LEAD_ACTIVITY_ADDED",
    entityType: "LeadActivity",
    entityId: activity.id,
    newValue: { leadId, type: input.type },
    ...meta,
  }, dbc)

  return activity
}

// ---- Conversion-rate helpers ------------------------------------------------------

export function isConvertedStage(stage: string): boolean {
  return (CRM_CONVERSION_STAGES as readonly string[]).includes(stage)
}

// ---- CSV import -------------------------------------------------------------------

export type ImportOutcome = {
  created: number
  duplicatesFlagged: number
  skipped: number
  errors: Array<{ rowNum: number; field: string; message: string }>
  leadIds: string[]
}

/**
 * Import validated rows. Rows matching an existing lead (email/phone) are
 * still imported but FLAGGED (duplicateOfId + activity note) — enquiries are
 * never silently dropped. Non-blocking automation fires per created lead.
 */
export async function importLeadRows(
  institutionId: string,
  rows: LeadImportRow[],
  actorUserId: string,
  meta: TenantMeta,
  dbc: Prisma.TransactionClient = db,
): Promise<ImportOutcome> {
  const outcome: ImportOutcome = { created: 0, duplicatesFlagged: 0, skipped: 0, errors: [], leadIds: [] }

  for (const row of rows) {
    try {
      const { lead, duplicates } = await createLead(
        institutionId,
        {
          fullName: row.fullName,
          email: row.email,
          phone: row.phone,
          source: row.source,
          details: row.notes ? { importNotes: row.notes } : null,
          actorUserId,
        },
        meta,
        dbc,
      )
      outcome.created += 1
      if (duplicates.length > 0) outcome.duplicatesFlagged += 1
      outcome.leadIds.push(lead.id)
    } catch (e) {
      outcome.skipped += 1
      outcome.errors.push({
        rowNum: row.rowNum,
        field: "row",
        message: e instanceof Error ? e.message : "Import failed",
      })
    }
  }

  await logTenantAudit({
    institutionId,
    actorUserId,
    action: "CRM_LEADS_IMPORTED",
    entityType: "CRMLead",
    newValue: { created: outcome.created, duplicatesFlagged: outcome.duplicatesFlagged, skipped: outcome.skipped },
    ...meta,
  }, dbc)

  return outcome
}

export { requestMeta }
