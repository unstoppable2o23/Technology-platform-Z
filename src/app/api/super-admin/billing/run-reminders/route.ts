import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { runRenewalReminderScan } from "@/lib/billing/notifications"
import { sweepExpiredSubscriptions } from "@/lib/billing/subscriptions"

/**
 * POST /api/super-admin/billing/run-reminders — run the billing job now:
 *   1. sweep subscriptions whose period ended (ACTIVE→PAST_DUE→EXPIRED),
 *   2. create renewal/trial-expiry notification records for the next 7 days.
 *
 * The response is explicit that notification RECORDS are created — no email
 * is sent (no delivery provider is configured on this platform).
 */
export async function POST() {
  try {
    await requireSuperAdmin()
    const swept = await sweepExpiredSubscriptions()
    const reminders = await runRenewalReminderScan()
    return NextResponse.json({ swept, reminders })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
