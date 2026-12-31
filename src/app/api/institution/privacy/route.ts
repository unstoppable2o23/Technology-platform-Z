// ============================================================================
// Phase 8 — Privacy operations API (§12): retention policy + data export.
//   GET  /api/institution/privacy   — current retention config + consent stats
//   PUT  /api/institution/privacy   — update audit-log retention days (90..3650)
//   POST /api/institution/privacy   — request a JSON export of this
//                                     institution's OWN administrative data
// Access: INSTITUTION_ADMIN / PRINCIPAL_DIRECTOR of the ACTIVE institution.
// The export NEVER includes: document bytes, counselling session note contents,
// raw payment gateway payloads, or another institution's records.
//
// PHASE 9 (WP-3b) — RLS rewiring: every tenant-owned query (InstitutionSetting,
// ParentStudentLink, TenantMembership, CRMLead, AdmissionApplication,
// InstitutionTask, CounsellingAppointment, CommunicationRecord,
// WorkflowDefinition) runs on the withUserTransaction client so the tenant GUC
// is set; the Institution read is policy-free but equally correct on tx.
// ============================================================================
import { NextRequest, NextResponse } from "next/server"
import { requireActiveInstitution, tenantErrorResponse, TenantError } from "@/lib/tenant/guard"
import { INSTITUTION_SETTING_KEYS, TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit, RateLimitExceeded } from "@/lib/rate-limit"
import { logger } from "@/lib/observability/logger"

const RETENTION_KEY = INSTITUTION_SETTING_KEYS.PRIVACY_AUDIT_RETENTION_DAYS
const EXPORT_ROW_CAP = 5000

export async function GET() {
  try {
    const access = await requireActiveInstitution({ anyOfRoles: ["INSTITUTION_ADMIN", "PRINCIPAL_DIRECTOR"] })
    const institutionId = access.institution.id
    return withUserTransaction(access.user.id, institutionId, async (tx) => {
      const row = await tx.institutionSetting.findUnique({
        where: { institutionId_key: { institutionId, key: RETENTION_KEY } },
      })
      const retentionDays = row ? (Number.isFinite(Number(row.value)) ? Number(row.value) : null) : null
      const consents = await tx.parentStudentLink.groupBy({
        by: ["status"],
        where: { institutionId },
        _count: { _all: true },
      })
      return NextResponse.json(
        {
          institution: { id: institutionId, name: access.institution.name, code: access.institution.code },
          auditLogRetentionDays: retentionDays,
          retentionDefault: "retain until manually configured (no automatic deletion)",
          parentConsents: Object.fromEntries(consents.map((c) => [c.status, c._count._all])),
          exportCapability: "administrative data export available via POST (JSON, no document bytes)",
        },
        { headers: { "Cache-Control": "no-store" } },
      )
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export async function PUT(req: NextRequest) {
  try {
    const access = await requireActiveInstitution({ anyOfRoles: ["INSTITUTION_ADMIN", "PRINCIPAL_DIRECTOR"] })
    const institutionId = access.institution.id
    const body = await req.json().catch(() => ({}))

    return withUserTransaction(access.user.id, institutionId, async (tx) => {
      if (body.days === null || body.days === undefined || body.days === "none") {
        const existing = await tx.institutionSetting.findUnique({
          where: { institutionId_key: { institutionId, key: RETENTION_KEY } },
        })
        if (existing) await tx.institutionSetting.delete({ where: { id: existing.id } })
        await logTenantAudit(
          {
            institutionId,
            actorUserId: access.user.id,
            action: TENANT_AUDIT_ACTIONS.PRIVACY_RETENTION_UPDATED,
            entityType: "InstitutionSetting",
            entityId: RETENTION_KEY,
            newValue: { days: null, note: "retention disabled — retain until configured" },
            ...requestMeta(req),
          },
          tx,
        )
        return NextResponse.json({ ok: true, auditLogRetentionDays: null })
      }

      const days = Number(body.days)
      if (!Number.isInteger(days) || days < 90 || days > 3650) {
        return NextResponse.json(
          { error: "VALIDATION", message: "Retention days must be an integer between 90 and 3650, or null to disable." },
          { status: 400 },
        )
      }
      const oldRow = await tx.institutionSetting.findUnique({
        where: { institutionId_key: { institutionId, key: RETENTION_KEY } },
      })
      const oldValue = oldRow ? (Number.isFinite(Number(oldRow.value)) ? Number(oldRow.value) : null) : null
      await tx.institutionSetting.upsert({
        where: { institutionId_key: { institutionId, key: RETENTION_KEY } },
        create: { institutionId, key: RETENTION_KEY, value: String(days) },
        update: { value: String(days) },
      })
      await logTenantAudit({
        institutionId,
        actorUserId: access.user.id,
        action: TENANT_AUDIT_ACTIONS.PRIVACY_RETENTION_UPDATED,
        entityType: "InstitutionSetting",
        entityId: RETENTION_KEY,
        oldValue: oldValue == null ? null : { days: oldValue },
        newValue: { days },
        ...requestMeta(req),
      }, tx)
      return NextResponse.json({ ok: true, auditLogRetentionDays: days })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const access = await requireActiveInstitution({ anyOfRoles: ["INSTITUTION_ADMIN", "PRINCIPAL_DIRECTOR"] })
    const institutionId = access.institution.id
    assertRateLimit(`privacy-export:${institutionId}`, 2, 5 * 60_000) // 2 exports / 5 min / institution

    return withUserTransaction(access.user.id, institutionId, async (tx) => {
      const [institution, settings, modules, memberships, leads, applications, tasks, appointments, comms, workflows] =
        await Promise.all([
          tx.institution.findUnique({
            where: { id: institutionId },
            select: { id: true, code: true, name: true, type: true, email: true, phone: true, address: true, website: true, status: true, createdAt: true },
          }),
          tx.institutionSetting.findMany({
            where: { institutionId },
            select: { key: true, value: true, updatedAt: true },
            take: EXPORT_ROW_CAP,
          }),
          tx.institutionModule.findMany({ where: { institutionId }, select: { moduleKey: true, enabled: true, updatedAt: true }, take: EXPORT_ROW_CAP }),
          tx.tenantMembership.findMany({
            where: { institutionId },
            select: { roleKey: true, status: true, isDefault: true, createdAt: true, user: { select: { name: true, email: true, role: true } } },
            take: EXPORT_ROW_CAP,
          }),
          tx.cRMLead.findMany({ where: { institutionId }, take: EXPORT_ROW_CAP, orderBy: { createdAt: "asc" } }),
          tx.admissionApplication.findMany({
            where: { institutionId },
            take: EXPORT_ROW_CAP,
            orderBy: { createdAt: "asc" },
            select: { id: true, applicationNumber: true, status: true, counsellorUserId: true, createdAt: true, decidedAt: true, decisionNote: true },
          }),
          tx.institutionTask.findMany({ where: { institutionId }, take: EXPORT_ROW_CAP, orderBy: { createdAt: "asc" } }),
          tx.counsellingAppointment.findMany({
            where: { institutionId },
            take: EXPORT_ROW_CAP,
            orderBy: { createdAt: "asc" },
            select: { id: true, status: true, scheduledStart: true, scheduledEnd: true, meetingMode: true, counsellorUserId: true, studentUserId: true, createdAt: true },
          }),
          tx.communicationRecord.findMany({
            where: { institutionId },
            take: EXPORT_ROW_CAP,
            orderBy: { createdAt: "asc" },
            select: { id: true, channel: true, subject: true, status: true, provider: true, createdAt: true, scheduledFor: true, sentAt: true },
          }),
          tx.workflowDefinition.findMany({ where: { institutionId }, select: { id: true, name: true, trigger: true, enabled: true, updatedAt: true }, take: EXPORT_ROW_CAP }),
        ])

      await logTenantAudit({
        institutionId,
        actorUserId: access.user.id,
        action: TENANT_AUDIT_ACTIONS.PRIVACY_DATA_EXPORTED,
        entityType: "Institution",
        entityId: institutionId,
        newValue: { format: "json", scope: "administrative" },
        ...requestMeta(req),
      }, tx)
      logger.info("privacy.export", { institutionId, actorUserId: access.user.id })

      const payload = {
        generatedAt: new Date().toISOString(),
        exportedBy: { role: access.membership.roleKey },
        institution,
        settings,
        modules,
        users: memberships,
        crmLeads: leads,
        admissionApplications: applications,
        tasks,
        appointments,
        communications: comms,
        workflows,
        exclusions: [
          "document bytes (available only through the audited secure-download endpoint)",
          "counselling session note contents (restricted confidential records)",
          "raw payment gateway payloads (financial records kept in billing tables only)",
          "platform-level tenant audit logs (governed by the retention policy)",
        ],
      }

      return new NextResponse(JSON.stringify(payload, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="educompass-export-${institution?.code ?? institutionId}.json"`,
          "Cache-Control": "no-store",
        },
      })
    })
  } catch (e) {
    if (e instanceof RateLimitExceeded) {
      return NextResponse.json({ error: "RATE_LIMITED", message: "Export rate limit reached — try again in a few minutes." }, { status: 429 })
    }
    if (e instanceof TenantError) return tenantErrorResponse(e)
    logger.error("privacy.export_error", { error: e instanceof Error ? e.message : String(e) })
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
