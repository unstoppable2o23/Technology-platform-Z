import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { runDunningReminderScan, runRenewalReminderScan } from "@/lib/billing/notifications"
import { sweepExpiredSubscriptions } from "@/lib/billing/subscriptions"

/**
 * POST /api/super-admin/billing/run-reminders — run the billing job now:
 *   1. sweep subscriptions whose period ended (ACTIVE→PAST_DUE→EXPIRED,
 *      lapsed trials converted only with a verified payment),
 *   2. create renewal/trial-expiry notification records for the next 7 days,
 *   3. PHASE 9: create dunning payment reminders for PAST_DUE subscriptions
 *      at grace days 1/3/6 (idempotent per subscription + episode + threshold).
 *
 * The response is explicit that notification RECORDS are created — delivery
 * status on each row is the REAL email outcome (no provider configured →
 * NO_PROVIDER_CONFIGURED; never "SENT" unless a provider really delivered).
 */
export async function POST() {
  try {
    await requireSuperAdmin()
    const swept = await sweepExpiredSubscriptions()
    const reminders = await runRenewalReminderScan()
    const dunning = await runDunningReminderScan()
    return NextResponse.json({ swept, reminders, dunning })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
