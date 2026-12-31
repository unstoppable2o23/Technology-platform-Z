import { CheckCircle2, CircleDashed, Rocket, ShieldQuestion } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { OnboardingStatus } from "@/lib/onboarding/service"

/**
 * Phase 9 (WP-6) — Super Admin "Onboarding" card.
 *
 * Server component (no interactivity): receives the onboarding status that the
 * institution detail page fetched via a DIRECT service call
 * (computeInstitutionOnboarding — no HTTP round-trip, no client fetch) and
 * renders the 9-step progress above the untouched InstitutionDetailView.
 *
 * Read-only by design: launching is an institution-side action (POST
 * /api/institution/onboarding/launch), so platform staff observe progress and
 * evidence without a second launch path.
 */
function formatWhen(iso?: string): string {
  if (!iso) return ""
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function SuperAdminOnboardingCard({
  onboarding,
  error,
}: {
  onboarding: OnboardingStatus | null
  /** Honest failure note (e.g. INSTITUTION_NOT_FOUND) — never a fake card. */
  error?: string | null
}) {
  if (error || !onboarding) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-muted-foreground" aria-hidden />
            <CardTitle className="text-base">Onboarding</CardTitle>
          </div>
          <CardDescription role="status">
            {error ?? "Onboarding status unavailable."}
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const percent = Math.round((onboarding.completedCount / 9) * 100)

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-emerald-700" aria-hidden />
            <CardTitle className="text-base">Onboarding</CardTitle>
          </div>
          {onboarding.launchedAt ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <Rocket className="h-3 w-3" aria-hidden />
              Launched {formatWhen(onboarding.launchedAt)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              <ShieldQuestion className="h-3 w-3" aria-hidden />
              Not launched
            </span>
          )}
        </div>
        <CardDescription>
          {onboarding.completedCount} of 9 steps complete
          {onboarding.launchedAt
            ? " — launched. Incomplete steps below reflect data that changed after launch (shown honestly)."
            : ` — ${9 - onboarding.completedCount} remaining before the institution admin can launch.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-emerald-100"
          role="progressbar"
          aria-valuenow={onboarding.completedCount}
          aria-valuemin={0}
          aria-valuemax={9}
          aria-label={`Onboarding: ${onboarding.completedCount} of 9 steps complete`}
        >
          <div
            className="h-full rounded-full bg-emerald-600 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <ul className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {onboarding.steps.map((step) => (
            <li key={step.key} className="flex items-start gap-2 text-sm">
              {step.done ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Completed" />
              ) : (
                <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" aria-label="Not completed" />
              )}
              <div className="min-w-0">
                <div className="truncate font-medium text-foreground">{step.label}</div>
                <div className="text-xs text-muted-foreground">
                  {step.done ? (step.at ? formatWhen(step.at) : "Done") : "Pending"}
                  {step.detail ? ` · ${step.detail}` : ""}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
