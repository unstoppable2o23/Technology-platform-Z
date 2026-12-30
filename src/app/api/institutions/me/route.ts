import { NextResponse } from "next/server"
import { getTenantContext } from "@/lib/tenant/context"
import {
  INSTITUTION_TYPE_LABELS,
  TENANT_ROLE_LABELS,
  type InstitutionType,
  type TenantRole,
} from "@/lib/tenant/constants"

/**
 * GET /api/institutions/me — the caller's tenant context (STEP 5).
 *
 * Returns every institution membership (any status — the UI can show
 * "pending approval" states) plus the resolved ACTIVE institution context.
 * Tenant scope is resolved fresh from the DB on every call; the JWT only
 * identifies the user.
 */
export async function GET() {
  try {
    const ctx = await getTenantContext()
    if (!ctx) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 })

    return NextResponse.json({
      user: { id: ctx.user.id, email: ctx.user.email, name: ctx.user.name },
      activeInstitution: ctx.activeInstitutionId
        ? {
            id: ctx.activeInstitutionId,
            name: ctx.activeInstitutionName,
            role: ctx.activeRole,
            roleLabel: ctx.activeRole ? TENANT_ROLE_LABELS[ctx.activeRole] : null,
          }
        : null,
      memberships: ctx.memberships.map((m) => ({
        institutionId: m.institutionId,
        institutionName: m.institutionName,
        institutionCode: m.institutionCode,
        institutionType: m.institutionType,
        institutionTypeLabel:
          INSTITUTION_TYPE_LABELS[m.institutionType as InstitutionType] ?? m.institutionType,
        institutionStatus: m.institutionStatus,
        roleKey: m.roleKey,
        roleLabel: TENANT_ROLE_LABELS[m.roleKey as TenantRole] ?? m.roleKey,
        status: m.status,
        isDefault: m.isDefault,
        // A membership is live only when BOTH the membership and the
        // institution are ACTIVE.
        live: m.status === "ACTIVE" && m.institutionStatus === "ACTIVE",
      })),
    })
  } catch (e) {
    console.error("GET /api/institutions/me error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
