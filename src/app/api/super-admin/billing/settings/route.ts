import { NextResponse } from "next/server"
import { z } from "zod"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { billingErrorResponse } from "@/lib/billing/errors"
import { getPlatformBillingConfig, setPlatformBillingConfig } from "@/lib/billing/invoices"

/**
 * GET /api/super-admin/billing/settings — platform billing configuration
 * (GST on/off + rate, GSTIN, invoice prefix, billing contact).
 *
 * GST NOTE: rates are NOT hardcoded — the platform operator (with their tax
 * advisor) configures what applies; default is tax disabled / 0 bps.
 */
export async function GET() {
  try {
    await requireSuperAdmin()
    return NextResponse.json({ config: await getPlatformBillingConfig() })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

const configSchema = z.object({
  gstEnabled: z.boolean().optional(),
  gstRateBps: z.number().int().min(0).max(10000).optional(),
  gstin: z.string().trim().max(20).nullable().optional(),
  invoicePrefix: z.string().trim().max(10).optional(),
  billingEmail: z.string().trim().email().nullable().optional(),
})

/** PUT /api/super-admin/billing/settings — update the configuration (audited). */
export async function PUT(req: Request) {
  try {
    const admin = await requireSuperAdmin()
    const parsed = configSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_INPUT", message: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 },
      )
    }
    return NextResponse.json({ config: await setPlatformBillingConfig(parsed.data, { id: admin.id }, req) })
  } catch (e) {
    return billingErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
