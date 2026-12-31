import { NextResponse } from "next/server"
import { z } from "zod"
import { tenantErrorResponse } from "@/lib/tenant/guard"
import { requireBillingAccess } from "@/lib/billing/access"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import { withUserTransaction } from "@/lib/tenant/client"

/** GET /api/institution/billing/profile — the institution's billing/GST details. */
export async function GET() {
  try {
    const access = await requireBillingAccess()
    // PHASE 9 (WP-3b): BillingProfile is an RLS-family table — read on the
    // tenant transaction client.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const profile = await tx.billingProfile.findUnique({
        where: { institutionId: access.institution.id },
      })
      return NextResponse.json({ profile })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

const profileSchema = z.object({
  billingName: z.string().trim().max(200).optional().nullable(),
  billingEmail: z.string().trim().email().max(200).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  addressLine1: z.string().trim().max(200).optional().nullable(),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  country: z.string().trim().length(2).transform((v) => v.toUpperCase()).optional(),
  gstin: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9A-Z]{0,15}$/, "GSTIN must be 15 uppercase alphanumeric characters (or empty)")
    .optional()
    .nullable(),
  pan: z
    .string()
    .trim()
    .max(10)
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]?$/, "PAN must be in the standard format (or empty)")
    .optional()
    .nullable(),
  taxExempt: z.boolean().optional(),
})

/** PUT /api/institution/billing/profile — update billing details (audited). */
export async function PUT(req: Request) {
  try {
    const access = await requireBillingAccess()
    const parsed = profileSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_INPUT", message: parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 },
      )
    }
    const d = parsed.data
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const previous = await tx.billingProfile.findUnique({
        where: { institutionId: access.institution.id },
      })
      const profile = await tx.billingProfile.upsert({
        where: { institutionId: access.institution.id },
        update: {
          ...(d.billingName !== undefined ? { billingName: d.billingName } : {}),
          ...(d.billingEmail !== undefined ? { billingEmail: d.billingEmail } : {}),
          ...(d.phone !== undefined ? { phone: d.phone } : {}),
          ...(d.addressLine1 !== undefined ? { addressLine1: d.addressLine1 } : {}),
          ...(d.addressLine2 !== undefined ? { addressLine2: d.addressLine2 } : {}),
          ...(d.city !== undefined ? { city: d.city } : {}),
          ...(d.state !== undefined ? { state: d.state } : {}),
          ...(d.postalCode !== undefined ? { postalCode: d.postalCode } : {}),
          ...(d.country !== undefined ? { country: d.country } : {}),
          ...(d.gstin !== undefined ? { gstin: d.gstin } : {}),
          ...(d.pan !== undefined ? { pan: d.pan } : {}),
          ...(d.taxExempt !== undefined ? { taxExempt: d.taxExempt } : {}),
        },
        create: {
          institutionId: access.institution.id,
          billingName: d.billingName ?? null,
          billingEmail: d.billingEmail ?? null,
          phone: d.phone ?? null,
          addressLine1: d.addressLine1 ?? null,
          addressLine2: d.addressLine2 ?? null,
          city: d.city ?? null,
          state: d.state ?? null,
          postalCode: d.postalCode ?? null,
          country: d.country ?? "IN",
          gstin: d.gstin ?? null,
          pan: d.pan ?? null,
          taxExempt: d.taxExempt ?? false,
        },
      })
    await logTenantAudit({
      institutionId: access.institution.id,
      actorUserId: access.user.id,
      action: TENANT_AUDIT_ACTIONS.BILLING_PROFILE_UPDATED,
      entityType: "BillingProfile",
      entityId: profile.id,
      oldValue: previous
        ? { gstin: previous.gstin, taxExempt: previous.taxExempt, billingName: previous.billingName }
        : null,
      newValue: { gstin: profile.gstin, taxExempt: profile.taxExempt, billingName: profile.billingName },
      ...requestMeta(req),
    }, tx)
    return NextResponse.json({ profile })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
