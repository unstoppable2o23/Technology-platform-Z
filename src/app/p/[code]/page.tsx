import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { db } from "@/lib/db"
import { getInstitutionBrand } from "@/lib/tenant/host"
import { getPublicSiteConfig, toPublicSitePayload } from "@/lib/tenant/public-site"
import { InstitutionPublicPage } from "@/components/public-institution-page"

export const dynamic = "force-dynamic"

type Props = { params: Promise<{ code: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  const institution = await db.institution.findUnique({
    where: { code },
    select: { name: true },
  })
  return { title: institution ? `${institution.name} — Portal` : "Institution" }
}

/**
 * /p/[code] — the PUBLIC branded institutional page (Step 9 foundation).
 * Server-rendered from the institution's public-website configuration.
 * Only ACTIVE institutions with an ENABLED public site are published.
 */
export default async function PublicInstitutionPage({ params }: Props) {
  const { code } = await params
  const institution = await db.institution.findUnique({
    where: { code },
    select: { id: true, name: true, status: true },
  })
  if (!institution) notFound()

  const config = await getPublicSiteConfig(institution.id)
  if (!config.enabled || institution.status !== "ACTIVE") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold">{institution.name}</h1>
          <p className="mt-3 text-muted-foreground">
            This institution has not published a public page yet.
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

  const brand = await getInstitutionBrand(institution.id)
  return (
    <InstitutionPublicPage
      institution={{
        code,
        name: institution.name,
        displayName: brand.displayName,
        tagline: brand.tagline,
        logos: brand.logos,
        theme: brand.theme,
      }}
      site={toPublicSitePayload(config)}
    />
  )
}
