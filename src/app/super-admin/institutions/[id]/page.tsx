import { InstitutionDetailView } from "@/components/super-admin/institution-detail-view"
import { SuperAdminOnboardingCard } from "@/components/super-admin/onboarding-card"
import { OnboardingError, getOnboardingStatus, type OnboardingStatus } from "@/lib/onboarding/service"

/**
 * Phase 9 (WP-6): the page now server-fetches the institution's onboarding
 * read model via a DIRECT service call (computeInstitutionOnboarding — fresh
 * from database reality on every request, no HTTP round-trip) and renders the
 * Onboarding card ABOVE the untouched InstitutionDetailView. Unknown
 * institutions degrade to an honest note (the detail view still reports its
 * own 404); onboarding failures never break the detail view.
 */
export default async function SuperAdminInstitutionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  let onboarding: OnboardingStatus | null = null
  let onboardingError: string | null = null
  try {
    onboarding = await getOnboardingStatus(id)
  } catch (e) {
    onboardingError =
      e instanceof OnboardingError
        ? e.message
        : "Onboarding status could not be computed for this institution."
  }

  return (
    <div className="space-y-6">
      <SuperAdminOnboardingCard onboarding={onboarding} error={onboardingError} />
      <InstitutionDetailView id={id} />
    </div>
  )
}
