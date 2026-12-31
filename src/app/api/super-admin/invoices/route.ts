import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"

/**
 * GET /api/super-admin/invoices?status=&institutionId= — the platform-wide
 * invoice ledger (Super Admin). Institutions only ever see their own via
 * /api/institution/billing/*.
 *
 * PHASE 9 (WP-3c): Invoice is an RLS-protected tenant-owned table — the
 * platform-wide ledger runs inside withPlatformTransaction
 * (app.platform_role = 'super_admin'), the documented legitimate bypass.
 */
export async function GET(req: Request) {
  try {
    await requireSuperAdmin()
    const url = new URL(req.url)
    const status = url.searchParams.get("status") ?? undefined
    const institutionId = url.searchParams.get("institutionId") ?? undefined
    const invoices = await withPlatformTransaction(async (tx) =>
      tx.invoice.findMany({
        where: {
          ...(status ? { status } : {}),
          ...(institutionId ? { institutionId } : {}),
        },
        orderBy: { issuedAt: "desc" },
        take: 200,
        include: {
          institution: { select: { id: true, name: true, code: true } },
        },
      }),
    )
    return NextResponse.json({ invoices })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
