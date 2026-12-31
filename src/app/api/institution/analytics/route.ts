// ============================================================================
// PHASE 6 — Institutional analytics (REAL aggregates only)
// GET /api/institution/analytics?from=&to=&counsellorUserId=&format=json|csv
// Every number is computed from live database rows. When there is no data,
// the honest zero/empty values are returned (never fabricated).
// Requires the advanced_analytics module + view_institution_analytics.
//
// PHASE 9 (WP-3b) — RLS rewiring: the whole aggregation runs on the
// withUserTransaction client (CRMLead/LeadActivity/AdmissionApplication/
// CounsellingAppointment/TenantMembership are RLS-family tables); guards stay
// outside.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse, parseDate } from "@/lib/crm/api"
import { requireAnalyticsAccess } from "@/lib/crm/access"
import { toCsv } from "@/lib/crm/csv"
import { withUserTransaction } from "@/lib/tenant/client"
import { CRM_CONVERSION_STAGES } from "@/lib/crm/constants"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET(req: Request) {
  try {
    const access = await requireAnalyticsAccess()
    const url = new URL(req.url)
    const institutionId = access.institution.id

    const from = parseDate(url.searchParams.get("from")) ?? new Date(Date.now() - 90 * 24 * 3600_000)
    const to = parseDate(url.searchParams.get("to")) ?? new Date()
    const counsellorUserId = url.searchParams.get("counsellorUserId")
    const format = url.searchParams.get("format") ?? "json"

    const leadWhere: Record<string, unknown> = { institutionId, createdAt: { gte: from, lte: to } }
    const leadWorkWhere: Record<string, unknown> = { institutionId, createdAt: { gte: from, lte: to } }
    if (counsellorUserId) leadWorkWhere.assignedToUserId = counsellorUserId

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      // counsellor filter must be a member of THIS institution
      if (counsellorUserId) {
        const m = await tx.tenantMembership.findUnique({
          where: { userId_institutionId: { userId: counsellorUserId, institutionId } },
          select: { status: true },
        })
        if (!m || m.status !== "ACTIVE") {
          return NextResponse.json({ error: "VALIDATION", message: "Counsellor filter must be an active member" }, { status: 400 })
        }
      }

      const [totalEnquiries, newLeads, convertedLeads, totalApplications, pendingApplications, admissionsConfirmed, enrolled, appointmentCount, completedAppointments, followUpsTotal, followUpsDone, bySource, byStage, workload] =
        await Promise.all([
          tx.cRMLead.count({ where: leadWhere }),
          tx.cRMLead.count({ where: { ...leadWhere, stage: "NEW_ENQUIRY" } }),
          tx.cRMLead.count({ where: { ...leadWorkWhere, stage: { in: [...CRM_CONVERSION_STAGES] } } }),
          tx.admissionApplication.count({ where: { institutionId, createdAt: { gte: from, lte: to } } }),
          tx.admissionApplication.count({
            where: {
              institutionId,
              status: { in: ["SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_REQUIRED"] },
            },
          }),
          tx.admissionApplication.count({
            where: { institutionId, status: { in: ["OFFERED", "ACCEPTED"] }, decidedAt: { gte: from, lte: to } },
          }),
          tx.admissionApplication.count({
            where: { institutionId, status: "ENROLLED", enrolledAt: { gte: from, lte: to } },
          }),
          tx.counsellingAppointment.count({
            where: {
              institutionId,
              scheduledStart: { gte: from, lte: to },
              ...(counsellorUserId ? { counsellorUserId } : {}),
            },
          }),
          tx.counsellingAppointment.count({
            where: {
              institutionId,
              status: "COMPLETED",
              scheduledStart: { gte: from, lte: to },
              ...(counsellorUserId ? { counsellorUserId } : {}),
            },
          }),
          tx.cRMLead.count({ where: { ...leadWhere, followUpAt: { not: null } } }),
          tx.leadActivity.count({
            where: { institutionId, type: "FOLLOW_UP_DONE", occurredAt: { gte: from, lte: to } },
          }),
          tx.cRMLead.groupBy({ by: ["source"], where: leadWhere, _count: { _all: true } }),
          tx.cRMLead.groupBy({ by: ["stage"], where: leadWhere, _count: { _all: true } }),
          tx.tenantMembership.findMany({
            where: { institutionId, status: "ACTIVE", roleKey: "COUNSELLOR" },
            select: { userId: true, user: { select: { name: true } } },
          }).then((members) =>
            Promise.all(
              members.map(async (m) => ({
                counsellorUserId: m.userId,
                name: m.user.name,
                leads: await tx.cRMLead.count({
                  where: { institutionId, assignedToUserId: m.userId, createdAt: { gte: from, lte: to } },
                }),
                applications: await tx.admissionApplication.count({
                  where: { institutionId, counsellorUserId: m.userId, createdAt: { gte: from, lte: to } },
                }),
                appointments: await tx.counsellingAppointment.count({
                  where: { institutionId, counsellorUserId: m.userId, scheduledStart: { gte: from, lte: to } },
                }),
              })),
            ),
          ),
        ])

      const metrics = {
        window: { from: from.toISOString(), to: to.toISOString(), counsellorUserId: counsellorUserId ?? null },
        leads: {
          totalEnquiries,
          newLeads,
          convertedLeads,
          conversionRate: totalEnquiries === 0 ? null : Math.round((convertedLeads / totalEnquiries) * 1000) / 10,
          followUpsTotal,
          followUpsDone,
          followUpCompletionRate: followUpsTotal === 0 ? null : Math.round((followUpsDone / followUpsTotal) * 1000) / 10,
        },
        applications: {
          total: totalApplications,
          pending: pendingApplications,
          admissionsConfirmed,
          enrolled,
        },
        counselling: {
          appointments: appointmentCount,
          completed: completedAppointments,
          completionRate: appointmentCount === 0 ? null : Math.round((completedAppointments / appointmentCount) * 1000) / 10,
        },
        bySource: Object.fromEntries(bySource.map((r) => [r.source, r._count._all])),
        byStage: Object.fromEntries(byStage.map((r) => [r.stage, r._count._all])),
        counsellorWorkload: workload,
      }

      if (format === "csv") {
        const rows: (string | number | null)[][] = [
          ["metric", "value"],
          ["window_from", from.toISOString()],
          ["window_to", to.toISOString()],
          ["total_enquiries", totalEnquiries],
          ["new_leads", newLeads],
          ["converted_leads", convertedLeads],
          ["conversion_rate_pct", metrics.leads.conversionRate ?? "n/a"],
          ["follow_up_completion_pct", metrics.leads.followUpCompletionRate ?? "n/a"],
          ["applications_total", totalApplications],
          ["applications_pending", pendingApplications],
          ["admissions_confirmed", admissionsConfirmed],
          ["enrolled", enrolled],
          ["counselling_appointments", appointmentCount],
          ["counselling_completed", completedAppointments],
          ...Object.entries(metrics.bySource).map(([k, v]) => [`source_${k.toLowerCase()}`, v]),
          ...Object.entries(metrics.byStage).map(([k, v]) => [`stage_${k.toLowerCase()}`, v]),
          ...workload.map((w) => [`workload_${w.name}`, `leads=${w.leads};applications=${w.applications};appointments=${w.appointments}`]),
        ]
        const csv = toCsv(["metric", "value"], rows)
        return new NextResponse(csv, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="analytics-${new Date().toISOString().slice(0, 10)}.csv"`,
          },
        })
      }

      return NextResponse.json(metrics)
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
