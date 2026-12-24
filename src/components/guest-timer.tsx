"use client"

/**
 * GuestTimer — 100-second free exploration window for visitors.
 *
 * While a guest browses, a subtle floating pill shows the remaining preview
 * time. When the window expires the signup form opens automatically and a
 * persistent banner prompts the guest to create an account to continue
 * exploring the platform. Logged-in users never see any of this.
 */

import { Hourglass, Lock, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAppStore } from "@/lib/store"
import { useGuestExplorationTimer, GUEST_EXPLORE_SECONDS } from "@/lib/guest-access"
import { cn } from "@/lib/utils"

export function GuestTimer() {
  const { secondsLeft } = useGuestExplorationTimer()
  const session = useAppStore((s) => s.session)
  const sessionLoading = useAppStore((s) => s.sessionLoading)
  const guestTimeExpired = useAppStore((s) => s.guestTimeExpired)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)

  // Never shown to logged-in users (or while the session is still loading).
  if (session || sessionLoading) return null

  // ---- Expired: persistent signup prompt -------------------------------
  if (guestTimeExpired) {
    return (
      <div
        className="fixed inset-x-0 bottom-0 z-[60] px-4 pb-4 sm:px-6 sm:pb-6"
        role="alert"
        aria-live="polite"
      >
        <div className="mx-auto flex max-w-2xl flex-col items-stretch gap-3 rounded-xl border border-amber-500/40 bg-background/95 p-4 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
              <Lock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="text-sm font-semibold">
                Your free exploration time has ended
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                You explored EduCompass as a guest for {GUEST_EXPLORE_SECONDS}{" "}
                seconds. Create a free account to continue exploring the
                platform — it takes less than a minute.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <Button size="sm" onClick={() => setAuthOpen(true, "signup")}>
              <Sparkles className="mr-1 h-3.5 w-3.5" />
              Sign up free
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAuthOpen(true, "login")}
            >
              Log in
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (secondsLeft === null) return null

  // ---- Running: subtle countdown pill -----------------------------------
  const minutes = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60
  const urgent = secondsLeft <= 10
  const warn = secondsLeft <= 30

  return (
    <button
      type="button"
      onClick={() => setAuthOpen(true, "signup")}
      title="Free guest preview — sign up anytime to keep full access"
      aria-label={`Guest preview: ${secondsLeft} seconds remaining. Sign up to continue exploring.`}
      className={cn(
        "fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium shadow-md backdrop-blur transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        urgent
          ? "animate-pulse border-red-500/50 bg-red-500/15 text-red-700 dark:border-red-400/50 dark:bg-red-500/15 dark:text-red-300"
          : warn
            ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-300"
            : "border-border bg-background/80 text-muted-foreground hover:text-foreground",
      )}
    >
      <Hourglass className="h-3.5 w-3.5" />
      <span suppressHydrationWarning>
        Guest preview · {minutes}:{String(secs).padStart(2, "0")}
      </span>
    </button>
  )
}
