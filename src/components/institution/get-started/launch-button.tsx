"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Rocket, TriangleAlert } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

/**
 * Client island for the get-started page: the ONLY interactive control of the
 * otherwise server-rendered onboarding wizard.
 *
 * - Disabled until all 8 pre-steps are done AND the institution is not
 *   already launched (truth arrives as props from the server computation).
 * - Confirm dialog before the destructive-ish one-way action.
 * - Honest error display: server-provided message + missingKeys rendered
 *   verbatim; never a generic "something went wrong".
 * - On success: toast + router.refresh() so the server-rendered checklist
 *   re-computes from database reality (no client-side status patching).
 */
export function LaunchInstitutionButton({
  preStepsDone,
  alreadyLaunched,
  completedCount,
}: {
  preStepsDone: boolean
  alreadyLaunched: boolean
  completedCount: number
}) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<{ message: string; missingKeys?: string[] } | null>(null)

  if (alreadyLaunched) {
    return (
      <div className="flex items-center gap-2 text-sm font-medium text-emerald-700" role="status">
        <Rocket className="h-4 w-4" aria-hidden />
        Institution launched
      </div>
    )
  }

  async function launch() {
    setPending(true)
    setError(null)
    try {
      const res = await fetch("/api/institution/onboarding/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; onboarding?: unknown; error?: string; message?: string; missingKeys?: string[] }
        | null
      if (!res.ok || !data?.ok) {
        const missing = data?.missingKeys?.length
          ? `Missing: ${data.missingKeys.join(", ")}`
          : undefined
        setError({
          message: [data?.message || data?.error || `Launch failed (${res.status})`, missing]
            .filter(Boolean)
            .join(" — "),
          missingKeys: data?.missingKeys,
        })
        return
      }
      toast.success("Institution launched — congratulations.")
      setOpen(false)
      router.refresh() // server components re-compute from the database
    } catch {
      setError({ message: "Network error — the launch request did not complete." })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
        disabled={!preStepsDone}
        className="bg-emerald-600 text-white hover:bg-emerald-700"
        aria-describedby={preStepsDone ? undefined : "launch-disabled-hint"}
      >
        <Rocket className="h-4 w-4" aria-hidden />
        Launch institution
      </Button>
      {!preStepsDone ? (
        <span id="launch-disabled-hint" className="text-xs text-muted-foreground">
          Complete all 8 steps first ({completedCount}/8 done).
        </span>
      ) : null}
      <Dialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Launch your institution on EduCompass?</DialogTitle>
            <DialogDescription>
              Launching marks your institution as live on the platform. All eight onboarding steps
              have been verified against current data. This action is recorded in your institution
              audit trail and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <div className="flex items-start gap-2">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <div>
                  <p className="font-medium">Launch failed</p>
                  <p className="mt-1">{error.message}</p>
                  {error.missingKeys?.length ? (
                    <ul className="mt-1 list-inside list-disc text-xs">
                      {error.missingKeys.map((k) => (
                        <li key={k}>{k}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button
              onClick={() => void launch()}
              disabled={pending}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {pending ? "Launching…" : "Confirm launch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
