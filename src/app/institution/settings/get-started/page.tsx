import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, CheckCircle2, CircleDashed, Rocket } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getSessionUser } from "@/lib/session"
import { resolveTenantContextFor } from "@/lib/tenant/context"
import { OnboardingError, ONBOARDING_LAUNCH_PRECONDITIONS, getOnboardingStatus, type OnboardingStatus } from "@/lib/onboarding/service"
import { LaunchInstitutionButton } from "@/components/institution/get-started/launch-button"

export const metadata: Metadata = {
  title: "Get started — EduCompass",
  description: "Automated onboarding checklist: bring your institution live on EduCompass, step by step.",
  robots: { index: false, follow: false },
}

/**
 * Phase 9 (WP-6) — /institution/settings/get-started
 *
 * Server-rendered onboarding wizard. The 9-step checklist is computed from
 * DATABASE REALITY by getOnboardingStatus() on every request (never from a
 * cached row), so what the operator sees is always the truth. The single
 * interactive element — the Launch button — is a small client island
 * (LaunchInstitutionButton) that POSTs and then router.refresh()es so the
 * server re-computes.
 *
 * Access: the settings layout already requires an ACTIVE institution +
 * manage_institution_settings; this page re-resolves the tenant context
 * server-side (same pattern as the layout) and degrades to honest notices
 * rather than guessing.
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

function StepRow({ step, index }: { step: OnboardingStatus["steps"][number]; index: number }) {
  return (
    <li className="flex items-start gap-3 py-3" aria-current={step.done ? undefined : "step"}>
      <span className="mt-0.5 shrink-0">
        {step.done ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Completed" />
        ) : (
          <CircleDashed className="h-5 w-5 text-muted-foreground/60" aria-label="Not completed" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-foreground">
            {index + 1}. {step.label}
          </span>
          {step.done ? (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
              Done{step.at ? ` · ${formatWhen(step.at)}` : ""}
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{step.description}</p>
        {step.detail ? (
          <p className="mt-1 text-xs text-emerald-800/80">
            <span className="font-medium">Evidence: </span>
            {step.detail}
          </p>
        ) : null}
        {!step.done ? (
          <Link
            href={step.href}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
          >
            Go to {step.href.replace("/institution/settings", "").replace("/", "") || "settings"}
            <ArrowRight className="h-3 w-3" aria-hidden />
          </Link>
        ) : null}
      </div>
    </li>
  )
}

export default async function GetStartedPage() {
  const user = await getSessionUser()
  if (!user) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle>Sign in required</CardTitle>
            <CardDescription>Your session expired — sign in again to view onboarding.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const context = await resolveTenantContextFor(user)
  if (!context.activeInstitutionId) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle>No institution context</CardTitle>
            <CardDescription>
              You do not currently operate in an ACTIVE institution, so there is no onboarding to show.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  let status: OnboardingStatus
  try {
    status = await getOnboardingStatus(context.activeInstitutionId)
  } catch (e) {
    const message =
      e instanceof OnboardingError
        ? e.message
        : "The onboarding status could not be computed. Please try again."
    return (
      <div className="mx-auto max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle>Onboarding unavailable</CardTitle>
            <CardDescription role="alert">{message}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const preStepsDone = ONBOARDING_LAUNCH_PRECONDITIONS.every((key) =>
    status.steps.find((s) => s.key === key)?.done,
  )
  const preDoneCount = ONBOARDING_LAUNCH_PRECONDITIONS.filter(
    (key) => status.steps.find((s) => s.key === key)?.done,
  ).length
  const percent = Math.round((status.completedCount / 9) * 100)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Get started</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bring {status.institutionName} ({status.institutionCode}) live on EduCompass. Every step
            below is verified against your institution&apos;s actual data — nothing is assumed.
          </p>
        </div>
        {status.launchedAt ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Rocket className="h-3.5 w-3.5" aria-hidden />
            Launched {formatWhen(status.launchedAt)}
          </span>
        ) : null}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Onboarding progress</CardTitle>
          <CardDescription>
            {status.completedCount} of 9 steps complete
            {status.launchedAt
              ? " — launched. If a step below is incomplete, its underlying data changed after launch and is shown honestly."
              : preStepsDone
                ? " — all prerequisites verified, ready to launch."
                : ` — ${9 - status.completedCount} step(s) remaining.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100"
            role="progressbar"
            aria-valuenow={status.completedCount}
            aria-valuemin={0}
            aria-valuemax={9}
            aria-label={`Onboarding progress: ${status.completedCount} of 9 steps complete`}
          >
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {percent}% complete{status.status !== "ACTIVE" ? ` · institution ${status.status.toLowerCase()}` : ""}
            </span>
            <span>{preDoneCount}/8 launch prerequisites</span>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <LaunchInstitutionButton
              preStepsDone={preStepsDone}
              alreadyLaunched={status.launchedAt !== null}
              completedCount={preDoneCount}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-1">
          <CardTitle className="text-base">Checklist</CardTitle>
          <CardDescription>
            Computed live from the database — completed steps show the evidence and the timestamp
            your institution&apos;s records provide.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border/60">
            {status.steps.map((step, i) => (
              <StepRow key={step.key} step={step} index={i} />
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
