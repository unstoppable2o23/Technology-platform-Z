import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { getSessionUser } from "@/lib/session"
import { resolveTenantContextFor } from "@/lib/tenant/context"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { InstitutionShell } from "@/components/institution/shell"

export const metadata: Metadata = {
  title: "Institution Settings — EduCompass",
  description: "White-label configuration for your institution: branding, domains, modules, email templates and public website.",
  robots: { index: false, follow: false },
}

/**
 * Server-side access guard for the ENTIRE /institution/settings section.
 *
 * Requires an authenticated user holding an ACTIVE membership with the
 * manage_institution_settings permission in their ACTIVE institution —
 * resolved fresh from the database on every request (never from the JWT).
 * All mutating APIs under /api/institution/* enforce the same check
 * independently (requireActiveInstitution).
 */
export default async function InstitutionSettingsLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()
  if (!user) {
    redirect("/login")
  }

  const context = await resolveTenantContextFor(user)
  if (!context.activeInstitutionId) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm sm:p-12">
          <h1 className="text-2xl font-bold tracking-tight">No institution context</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            You are signed in as <span className="font-medium text-foreground">{user.email}</span>, but
            you do not have an active institution membership. Institution settings are available to
            institution administrators.
          </p>
          <a
            href="/"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Back to EduCompass
          </a>
        </div>
      </div>
    )
  }

  const allowed = await hasTenantPermission(user.id, context.activeInstitutionId, "manage_institution_settings")
  if (!allowed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm sm:p-12">
          <h1 className="text-2xl font-bold tracking-tight">Administrator access required</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            Your role in <span className="font-medium text-foreground">{context.activeInstitutionName}</span>{" "}
            does not include permission to manage institution settings. Contact an institution
            administrator if you need access.
          </p>
          <a
            href="/"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Back to EduCompass
          </a>
        </div>
      </div>
    )
  }

  const institution = await db.institution.findUnique({
    where: { id: context.activeInstitutionId },
    select: { id: true, name: true, code: true, status: true },
  })

  return (
    <InstitutionShell
      adminName={user.name || user.email}
      adminEmail={user.email}
      institution={institution ? { id: institution.id, name: institution.name, code: institution.code, status: institution.status } : null}
      roleLabel={context.activeRole ?? "Institution Admin"}
    >
      {children}
    </InstitutionShell>
  )
}
