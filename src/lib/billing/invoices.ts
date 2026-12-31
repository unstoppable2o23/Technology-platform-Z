// ============================================================================
// PHASE 5 — Invoice engine
// ============================================================================
// Invoices are issued for successful subscription payments. Every
// institution-facing field (name, address, GSTIN) is SNAPSHOTTED at issue
// time — later billing-profile edits never rewrite financial history.
//
// GST is configurable platform-wide via SystemConfig (billing.gst.*) and is
// deliberately DISABLED by default: the applicable Indian tax treatment of
// SaaS subscriptions (place of supply, registration) must be configured and
// reviewed by the platform operator's tax advisor. No rate is hardcoded as
// a universal truth.

import { db } from "@/lib/db"
import type { Prisma } from "@prisma/client"
import { logTenantAudit, requestMeta } from "@/lib/tenant/audit"
import { TENANT_AUDIT_ACTIONS } from "@/lib/tenant/constants"
import {
  BILLING_CONFIG_KEYS,
  DEFAULT_BILLING_CONFIG,
  type InvoiceStatus,
  type PlatformBillingConfig,
} from "@/lib/billing/constants"
import { applyDiscountPercent, applyRateBps } from "@/lib/billing/money"
import { platformAuditInstitutionId } from "@/lib/billing/plans"

export class InvoiceServiceError extends Error {
  code: string
  status: number
  constructor(code: string, message: string, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

// ---- platform billing configuration (SystemConfig) -----------------------------

export async function getPlatformBillingConfig(): Promise<PlatformBillingConfig> {
  const rows = await db.systemConfig.findMany({
    where: { key: { in: Object.values(BILLING_CONFIG_KEYS) } },
  })
  const byKey = new Map(rows.map((r) => [r.key, r.value]))
  const readBool = (k: string, dflt: boolean) => {
    if (!byKey.has(k)) return dflt
    return byKey.get(k) === "true"
  }
  const readNum = (k: string, dflt: number) => {
    const raw = byKey.get(k)
    if (raw === undefined) return dflt
    const n = Number(JSON.parse(raw))
    return Number.isFinite(n) ? n : dflt
  }
  const readStr = (k: string, dflt: string | null) => {
    const raw = byKey.get(k)
    if (raw === undefined) return dflt
    try {
      const v = JSON.parse(raw)
      return typeof v === "string" && v.trim() ? v.trim() : dflt
    } catch {
      return dflt
    }
  }
  return {
    gstEnabled: readBool(BILLING_CONFIG_KEYS.GST_ENABLED, DEFAULT_BILLING_CONFIG.gstEnabled),
    gstRateBps: Math.max(0, Math.min(10000, readNum(BILLING_CONFIG_KEYS.GST_RATE_BPS, 0))),
    gstin: readStr(BILLING_CONFIG_KEYS.GSTIN, null),
    invoicePrefix: readStr(BILLING_CONFIG_KEYS.INVOICE_PREFIX, "INV") || "INV",
    billingEmail: readStr(BILLING_CONFIG_KEYS.BILLING_EMAIL, null),
  }
}

export async function setPlatformBillingConfig(
  patch: Partial<PlatformBillingConfig>,
  actor: { id: string },
  req?: Request,
): Promise<PlatformBillingConfig> {
  const current = await getPlatformBillingConfig()
  const next: PlatformBillingConfig = {
    gstEnabled: patch.gstEnabled ?? current.gstEnabled,
    gstRateBps: Math.max(0, Math.min(10000, Math.round(patch.gstRateBps ?? current.gstRateBps))),
    gstin: patch.gstin !== undefined ? (patch.gstin?.trim() || null) : current.gstin,
    invoicePrefix: (patch.invoicePrefix ?? current.invoicePrefix).replace(/[^A-Za-z0-9-]/g, "").slice(0, 10) || "INV",
    billingEmail: patch.billingEmail !== undefined ? (patch.billingEmail?.trim() || null) : current.billingEmail,
  }

  const upsert = (key: string, value: string) =>
    db.systemConfig.upsert({ where: { key }, update: { value }, create: { key, value } })
  await db.$transaction([
    upsert(BILLING_CONFIG_KEYS.GST_ENABLED, JSON.stringify(next.gstEnabled)),
    upsert(BILLING_CONFIG_KEYS.GST_RATE_BPS, JSON.stringify(next.gstRateBps)),
    upsert(BILLING_CONFIG_KEYS.GSTIN, JSON.stringify(next.gstin)),
    upsert(BILLING_CONFIG_KEYS.INVOICE_PREFIX, JSON.stringify(next.invoicePrefix)),
    upsert(BILLING_CONFIG_KEYS.BILLING_EMAIL, JSON.stringify(next.billingEmail)),
  ])

  await logTenantAudit({
    institutionId: await platformAuditInstitutionId(),
    actorUserId: actor.id,
    action: TENANT_AUDIT_ACTIONS.BILLING_SETTINGS_UPDATED,
    entityType: "SystemConfig",
    entityId: "billing",
    oldValue: current,
    newValue: next,
    ...(req ? requestMeta(req) : {}),
  })
  return next
}

// ---- invoice numbering ------------------------------------------------------------

/**
 * Sequential invoice number INV-YYYY-NNNNNN. The count+retry pattern is safe
 * under the unique constraint: a collision re-rolls with the next sequence.
 */
export async function generateInvoiceNumber(prefix = "INV", dbc: Prisma.TransactionClient = db): Promise<string> {
  const year = new Date().getFullYear()
  for (let attempt = 0; attempt < 25; attempt++) {
    const lastForYear = await dbc.invoice.findFirst({
      where: { number: { startsWith: `${prefix}-${year}-` } },
      orderBy: { number: "desc" },
      select: { number: true },
    })
    const lastSeq = lastForYear ? Number(lastForYear.number.split("-")[2]) : 0
    const seq = lastSeq + 1 + attempt
    const candidate = `${prefix}-${year}-${String(seq).padStart(6, "0")}`
    const exists = await dbc.invoice.findUnique({ where: { number: candidate }, select: { id: true } })
    if (!exists) return candidate
  }
  throw new InvoiceServiceError("INVOICE_NUMBER_EXHAUSTED", "Could not allocate an invoice number", 500)
}

// ---- issuance ------------------------------------------------------------------

export type IssueInvoiceInput = {
  institutionId: string
  subscriptionId?: string | null
  paymentId?: string | null
  planCode: string
  planName: string
  billingInterval: string
  periodStart: Date
  periodEnd: Date
  baseAmountMinor: number
  discountPercent?: number
  currency?: string
  /** UNPAID for manual/offline collection, PAID when a payment succeeded. */
  status?: InvoiceStatus
  paymentRef?: string | null
  dueAt?: Date | null
  notes?: string | null
  actorUserId?: string | null
}

/** Compute the amount breakdown (shared by issuance and previews). */
export function computeInvoiceTotals(baseAmountMinor: number, discountPercent: number, gst: PlatformBillingConfig) {
  const discountMinor = applyDiscountPercent(baseAmountMinor, discountPercent)
  const netMinor = baseAmountMinor - discountMinor
  const rateBps = gst.gstEnabled ? gst.gstRateBps : 0
  const taxAmountMinor = applyRateBps(netMinor, rateBps)
  return { discountMinor, taxRateBps: rateBps, taxAmountMinor, totalMinor: netMinor + taxAmountMinor }
}

/**
 * Issue an invoice.
 *
 * PHASE 9 (WP-3b) — RLS rewiring: `dbc` (additive, optional last parameter)
 * propagates the transaction-scoped tenant GUC (Invoice/BillingProfile/Payment
 * are RLS-family tables). Current callers (payments verification, sweeps) keep
 * the shared-client default — platform-scoped, wired for the tenant wrapper
 * when callers move inside transactions.
 */
export async function issueInvoice(input: IssueInvoiceInput, dbc: Prisma.TransactionClient = db) {
  const [gst, institution, billingProfile] = await Promise.all([
    getPlatformBillingConfig(),
    dbc.institution.findUnique({ where: { id: input.institutionId } }),
    dbc.billingProfile.findUnique({ where: { institutionId: input.institutionId } }),
  ])
  if (!institution) {
    throw new InvoiceServiceError("TENANT_NOT_FOUND", "Institution not found", 404)
  }

  const currency = input.currency ?? "INR"
  const totals = computeInvoiceTotals(baseAmountMinorSafe(input.baseAmountMinor), input.discountPercent ?? 0, gst)
  const number = await generateInvoiceNumber(gst.invoicePrefix, dbc)

  const addressSnapshot = billingProfile
    ? {
        billingName: billingProfile.billingName ?? institution.name,
        addressLine1: billingProfile.addressLine1 ?? institution.address ?? null,
        addressLine2: billingProfile.addressLine2 ?? null,
        city: billingProfile.city ?? null,
        state: billingProfile.state ?? null,
        postalCode: billingProfile.postalCode ?? null,
        country: billingProfile.country ?? "IN",
        phone: billingProfile.phone ?? institution.phone ?? null,
        email: billingProfile.billingEmail ?? institution.email ?? null,
      }
    : {
        billingName: institution.name,
        addressLine1: institution.address ?? null,
        phone: institution.phone ?? null,
        email: institution.email ?? null,
      }

  const invoice = await dbc.invoice.create({
    data: {
      number,
      institutionId: input.institutionId,
      subscriptionId: input.subscriptionId ?? null,
      paymentId: input.paymentId ?? null,
      planCode: input.planCode,
      planName: input.planName,
      billingInterval: input.billingInterval,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      baseAmountMinor: input.baseAmountMinor,
      discountMinor: totals.discountMinor,
      taxRateBps: totals.taxRateBps,
      taxAmountMinor: totals.taxAmountMinor,
      totalMinor: totals.totalMinor,
      currency,
      status: input.status ?? "UNPAID",
      dueAt: input.dueAt ?? null,
      paidAt: input.status === "PAID" ? new Date() : null,
      institutionName: institution.name,
      billingAddress: JSON.stringify(addressSnapshot),
      gstin: billingProfile?.taxExempt ? null : (billingProfile?.gstin ?? null),
      paymentRef: input.paymentRef ?? null,
      notes: input.notes ?? null,
    },
  })

  // Link the payment to its invoice (one invoice per payment).
  if (input.paymentId) {
    await dbc.payment.update({ where: { id: input.paymentId }, data: { invoiceId: invoice.id } })
  }

  await logTenantAudit({
    institutionId: input.institutionId,
    actorUserId: input.actorUserId ?? null,
    action: TENANT_AUDIT_ACTIONS.INVOICE_ISSUED,
    entityType: "Invoice",
    entityId: invoice.id,
    newValue: {
      number: invoice.number,
      planCode: invoice.planCode,
      totalMinor: invoice.totalMinor,
      currency,
      status: invoice.status,
    },
  }, dbc)

  return invoice
}

function baseAmountMinorSafe(v: number): number {
  return Math.max(0, Math.round(v))
}

// ---- queries (tenant-scoped at the API layer) ----------------------------------------

/** PHASE 9 (WP-3b): optional transaction client propagates the tenant GUC. */
export async function listInvoicesForInstitution(institutionId: string, dbc: Prisma.TransactionClient = db) {
  return dbc.invoice.findMany({
    where: { institutionId },
    orderBy: { issuedAt: "desc" },
    select: {
      id: true, number: true, planCode: true, planName: true, billingInterval: true,
      periodStart: true, periodEnd: true, baseAmountMinor: true, discountMinor: true,
      taxRateBps: true, taxAmountMinor: true, totalMinor: true, currency: true,
      status: true, issuedAt: true, dueAt: true, paidAt: true, paymentRef: true,
    },
  })
}

/** PHASE 9 (WP-3b): optional transaction client propagates the tenant GUC. */
export async function getInvoiceForInstitution(institutionId: string, invoiceId: string, dbc: Prisma.TransactionClient = db) {
  const invoice = await dbc.invoice.findUnique({ where: { id: invoiceId } })
  if (!invoice || invoice.institutionId !== institutionId) return null
  return invoice
}
