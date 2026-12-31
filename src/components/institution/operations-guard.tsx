import { getSessionUser } from "@/lib/session"
import { resolveTenantContextFor } from "@/lib/tenant/context"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import type { TenantPermissionKey } from "@/lib/tenant/constants"

/**
 * Server-side guard for a single operations page: requires an ACTIVE
 * institution context and ANY-OF the given permissions. Renders an honest
 * denial card (never a redirect loop) when the caller lacks access.
 * This is the page-level gate; the API routes enforce the same rules again.
 */
export async function guardOperationsPage(
  anyOfPermissions: TenantPermissionKey[],
): Promise<{ ok: true } | { ok: false; denial: React.ReactNode }> {
  const user = await getSessionUser()
  if (!user) {
    return {
      ok: false,
      denial: <DeniedCard title="Sign in required" message="Sign in with your institution account to view this page." />,
    }
  }
  const context = await resolveTenantContextFor(user)
  if (!context.activeInstitutionId) {
    return {
      ok: false,
      denial: <DeniedCard title="No institution context" message="You need an active institution membership to view this page." />,
    }
  }
  const results = await Promise.all(
    anyOfPermissions.map((p) => hasTenantPermission(user.id, context.activeInstitutionId!, p)),
  )
  if (!results.some(Boolean)) {
    return {
      ok: false,
      denial: (
        <DeniedCard
          title="Access restricted"
          message={`Your role (${context.activeRole ?? "member"}) does not include the permissions this page requires. Contact an institution administrator.`}
        />
      ),
    }
  }
  return { ok: true }
}

export function DeniedCard({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-sm sm:p-12">
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">{message}</p>
        <a href="/" className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          Back to EduCompass
        </a>
      </div>
    </div>
  )
}
