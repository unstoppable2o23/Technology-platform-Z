// Phase 8 — institution privacy operations page (§12).
// Server-side guard: only INSTITUTION_ADMIN / PRINCIPAL_DIRECTOR of the
// ACTIVE institution reach the client view; everyone else gets an honest
// denial card (never a UI-only illusion). Guarding happens BEFORE any JSX is
// constructed (no JSX inside try/catch — react-hooks/error-boundaries rule).
import { requireActiveInstitution, TenantError, type InstitutionAccess } from "@/lib/tenant/guard"
import { PrivacyView } from "@/components/institution/privacy-view"
import { getSessionUser } from "@/lib/session"

export const metadata = { title: "Privacy Operations — Institution Settings" }

export default async function PrivacyPage() {
  let access: InstitutionAccess | null = null
  let denied: string | null = null

  const user = await getSessionUser()
  if (!user) {
    denied = "Sign in required. Privacy operations are restricted to institution administrators."
  } else {
    try {
      access = await requireActiveInstitution({ anyOfRoles: ["INSTITUTION_ADMIN", "PRINCIPAL_DIRECTOR"] })
    } catch (e) {
      const code = e instanceof TenantError ? e.code : "FORBIDDEN"
      denied = `Access denied (${code}). Privacy operations require the institution administrator role.`
    }
  }

  if (denied || !access) {
    return (
      <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800" role="alert">
        {denied ?? "Access denied."}
      </div>
    )
  }

  return (
    <div>
      <p className="mb-4 text-xs text-slate-500">
        Signed in as {access.membership.roleKey} of {access.institution.name}
      </p>
      <PrivacyView />
    </div>
  )
}

export const dynamic = "force-dynamic"
