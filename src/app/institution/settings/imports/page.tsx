// ============================================================================
// PHASE 9 (WP-8) — /institution/settings/imports — bulk import wizard
// ============================================================================
// Server-side guard (BEFORE any JSX is constructed — no JSX inside try/catch):
// the ACTIVE institution + manage_institution_users permission are resolved
// fresh from the database on every request, matching the user-management
// surfaces. Everyone else gets an honest denial card, never a UI illusion.
// The wizard itself is a small client island below (imports-wizard.tsx).
// ============================================================================

import { requireActiveInstitution, TenantError, type InstitutionAccess } from "@/lib/tenant/guard"
import { getSessionUser } from "@/lib/session"
import { ImportsWizard } from "./imports-wizard"

export const metadata = { title: "Data Imports — Institution Settings" }

export default async function InstitutionImportsPage() {
  let access: InstitutionAccess | null = null
  let denied: string | null = null

  const user = await getSessionUser()
  if (!user) {
    denied = "Sign in required. Bulk imports are restricted to institution administrators."
  } else {
    try {
      access = await requireActiveInstitution({ permissions: ["manage_institution_users"] })
    } catch (e) {
      const code = e instanceof TenantError ? e.code : "FORBIDDEN"
      denied = `Access denied (${code}). Bulk imports require the manage_institution_users permission in your active institution.`
    }
  }

  if (denied || !access) {
    return (
      <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" role="alert">
        {denied ?? "Access denied."}
      </div>
    )
  }

  return (
    <div>
      <p className="mb-4 text-xs text-muted-foreground">
        Signed in as {access.membership.roleKey} of {access.institution.name} ({access.institution.code})
      </p>
      <ImportsWizard institutionName={access.institution.name} />
    </div>
  )
}

export const dynamic = "force-dynamic"
