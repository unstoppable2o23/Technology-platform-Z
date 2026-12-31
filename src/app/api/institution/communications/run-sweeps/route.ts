// ============================================================================
// PHASE 6 — Communication dispatch sweep + appointment reminder sweep
// POST /api/institution/communications/run-sweeps
// Institution-admin trigger; also callable by a platform cron (same audit).
// Dispatches due scheduled communications and runs APPOINTMENT_APPROACHING
// workflow reminders. Honest statuses only — nothing is marked sent without
// a delivery mechanism.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmAccess } from "@/lib/crm/access"
import { dispatchDueCommunications } from "@/lib/crm/communications"
import { runAppointmentSweeps } from "@/lib/crm/workflows"
import { requestMeta, logTenantAudit } from "@/lib/tenant/audit"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"
import { assertRateLimit } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const access = await requireCrmAccess("communication_centre")
    const meta = requestMeta(req)
    assertRateLimit(`crm-sweeps:${access.institution.id}`, 2, 60_000)

    const canComms = await hasTenantPermission(access.user.id, access.institution.id, "communications_send")
    if (!canComms) {
      return NextResponse.json({ error: "MISSING_PERMISSION" }, { status: 403 })
    }

    // PHASE 9 (WP-3b): both sweeps read/write RLS-family tables
    // (CommunicationRecord, WorkflowDefinition/Execution, CounsellingAppointment)
    // — they run inside the tenant transaction so RLS sees the GUC.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const dispatched = await dispatchDueCommunications(access.institution.id, tx)
      const reminders = await runAppointmentSweeps(access.institution.id, tx)

      await logTenantAudit({
        institutionId: access.institution.id,
        actorUserId: access.user.id,
        action: "CRM_SWEEPS_RUN",
        newValue: { dispatched: dispatched.length, reminders: reminders.length },
        ...meta,
      }, tx)

      return NextResponse.json({ dispatched, reminders })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
