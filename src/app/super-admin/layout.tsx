import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSessionUser } from "@/lib/session"
import { isPlatformSuperAdmin } from "@/lib/tenant/guard"
import { SuperAdminShell } from "@/components/super-admin/shell"

export const metadata: Metadata = {
  title: "Platform Administration — EduCompass",
  description: "EduCompass Super Admin dashboard — institutions, users, modules and audit logs.",
  robots: { index: false, follow: false },
}

/**
 * Server-side access guard for the ENTIRE /super-admin section.
 *
 * Verifies, on every request, that the visitor is an authenticated platform
 * Super Admin (User.isSuperAdmin or the SUPER_ADMIN_EMAILS allowlist — both
 * resolved fresh from the database, never from the JWT). Unauthenticated
 * visitors go back to the main app; authenticated non-super-admins get an
 * explicit access-denied screen.
 *
 * This guard is defence-in-depth: every /api/super-admin/* endpoint enforces
 * the same check independently (requireSuperAdmin), so even a direct API
 * call or a manipulated URL can never reach tenant data without the flag.
 */
export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser()
  if (!user) {
    redirect("/?auth=super-admin")
  }

  const isSuperAdmin = await isPlatformSuperAdmin(user)
  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm sm:p-12">
          <h1 className="text-2xl font-bold tracking-tight">Platform access required</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            You are signed in as <span className="font-medium text-foreground">{user.email}</span>, but
            this area is reserved for EduCompass platform Super Admins. If you believe you should
            have access, contact the platform operator.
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

  return (
    <SuperAdminShell adminName={user.name || user.email} adminEmail={user.email}>
      {children}
    </SuperAdminShell>
  )
}
