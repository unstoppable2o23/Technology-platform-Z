import type { Metadata } from "next"
import { resolveTenantFromHost } from "@/lib/tenant/host"
import { BrandedLogin } from "@/components/branded-login"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const resolution = await resolveTenantFromHost()
  if (resolution.status === "tenant") {
    return {
      title: `Sign in — ${resolution.brand.displayName}`,
      description: resolution.brand.welcomeMessage,
    }
  }
  return { title: "Sign in — EduCompass" }
}

/**
 * /login — the white-label login experience.
 *
 * The institution is resolved SERVER-SIDE from the request hostname (trusted
 * resolution — a client can never claim a tenant id). Anonymous visitors see
 * the institution's public branding (name, logo, colours, welcome message);
 * the underlying authentication is the EXISTING EduCompass NextAuth
 * credentials provider — no separate auth database, no weakened security.
 *
 * On the platform's own domain the page renders the standard EduCompass
 * identity, keeping the public login workflow working unchanged.
 */
export default async function LoginPage() {
  const resolution = await resolveTenantFromHost()

  if (resolution.status === "tenant_unavailable") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold">This portal is temporarily unavailable</h1>
          <p className="mt-3 text-muted-foreground">
            The institution portal you are trying to reach is currently not active. Please
            contact your institution administrator, or continue on the main EduCompass platform.
          </p>
          <a
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Continue to EduCompass
          </a>
        </div>
      </div>
    )
  }

  const brand = resolution.status === "tenant" ? resolution.brand : null
  return (
    <BrandedLogin
      brand={
        brand
          ? {
              institutionId: brand.institutionId,
              code: brand.code,
              displayName: brand.displayName,
              shortName: brand.shortName,
              tagline: brand.tagline,
              welcomeMessage: brand.welcomeMessage,
              contactEmail: brand.contactEmail,
              logos: brand.logos,
              theme: brand.theme,
            }
          : null
      }
    />
  )
}
