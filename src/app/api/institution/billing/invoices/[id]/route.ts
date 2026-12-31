import { NextResponse } from "next/server"
import { tenantErrorResponse } from "@/lib/tenant/guard"
import { requireBillingAccess } from "@/lib/billing/access"
import { getInvoiceForInstitution, getPlatformBillingConfig } from "@/lib/billing/invoices"
import { renderInvoicePdf } from "@/lib/billing/invoice-pdf"
import { withUserTransaction } from "@/lib/tenant/client"

type Ctx = { params: Promise<{ id: string }> }

/**
 * GET /api/institution/billing/invoices/[id] — one of the institution's OWN
 * invoices (JSON), or the downloadable PDF with ?format=pdf.
 *
 * Tenant isolation: the invoice is looked up scoped to the caller's session
 * institution — an id belonging to another institution returns 404 (no
 * information leak), enforced server-side.
 *
 * PHASE 9 (WP-3b) — RLS rewiring: the Invoice read runs on the
 * withUserTransaction client (tenant GUC set); the guard and the platform
 * billing config (SystemConfig, policy-free) stay outside.
 */
export async function GET(req: Request, ctx: Ctx) {
  try {
    const access = await requireBillingAccess()
    const { id } = await ctx.params

    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const invoice = await getInvoiceForInstitution(access.institution.id, id, tx)
      if (!invoice) {
        return NextResponse.json({ error: "INVOICE_NOT_FOUND" }, { status: 404 })
      }

      const url = new URL(req.url)
      if (url.searchParams.get("format") === "pdf") {
        const config = await getPlatformBillingConfig()
        let billingAddress = invoice.billingAddress
        if (!billingAddress) {
          billingAddress = JSON.stringify({ institutionName: invoice.institutionName })
        }
        const pdf = renderInvoicePdf({
          number: invoice.number,
          issuedAt: invoice.issuedAt,
          dueAt: invoice.dueAt,
          status: invoice.status,
          institutionName: invoice.institutionName,
          billingAddress,
          gstin: invoice.gstin,
          planCode: invoice.planCode,
          planName: invoice.planName,
          billingInterval: invoice.billingInterval,
          periodStart: invoice.periodStart,
          periodEnd: invoice.periodEnd,
          baseAmountMinor: invoice.baseAmountMinor,
          discountMinor: invoice.discountMinor,
          taxRateBps: invoice.taxRateBps,
          taxAmountMinor: invoice.taxAmountMinor,
          totalMinor: invoice.totalMinor,
          currency: invoice.currency,
          paymentRef: invoice.paymentRef,
          platformContact: config.billingEmail,
        })
        const disposition = url.searchParams.get("download") === "1" ? "attachment" : "inline"
        return new NextResponse(new Uint8Array(pdf), {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `${disposition}; filename="${invoice.number}.pdf"`,
            "Cache-Control": "private, no-store",
          },
        })
      }

      return NextResponse.json({ invoice })
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
