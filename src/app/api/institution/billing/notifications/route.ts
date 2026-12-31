import { NextResponse } from "next/server"
import { tenantErrorResponse } from "@/lib/tenant/guard"
import { requireBillingAccess } from "@/lib/billing/access"
import { withUserTransaction } from "@/lib/tenant/client"

/**
 * GET /api/institution/billing/notifications — this institution's
 * subscription notification event records with previews.
 *
 * STATUS HONESTY: records carry status NO_PROVIDER_CONFIGURED — the platform
 * has no operational email provider yet, so nothing has been sent. The
 * rendered preview is the exact content a future provider will deliver.
 */
export async function GET(req: Request) {
  try {
    const access = await requireBillingAccess()
    const url = new URL(req.url)
    const id = url.searchParams.get("id")
    // PHASE 9 (WP-3b): SubscriptionNotification is an RLS-family table — reads
    // run on the tenant transaction client.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      if (id) {
        const notification = await tx.subscriptionNotification.findFirst({
          where: { id, institutionId: access.institution.id },
        })
        if (!notification) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 })
        return NextResponse.json({ notification })
      }
      const notifications = await tx.subscriptionNotification.findMany({
        where: { institutionId: access.institution.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      })
      return NextResponse.json({ notifications })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
