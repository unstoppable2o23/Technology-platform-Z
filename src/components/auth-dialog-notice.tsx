"use client"

import { useAppStore } from "@/lib/store"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"

export function AuthRequiredNotice() {
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)
  const setView = useAppStore((s) => s.setView)
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Lock className="h-8 w-8" />
      </div>
      <h2 className="text-2xl font-bold">Please sign in to continue</h2>
      <p className="mt-2 text-muted-foreground">
        You need an account to access this section. Log in or create a free
        account to get started.
      </p>
      <div className="mt-6 flex gap-3">
        <Button onClick={() => setAuthOpen(true, "login")}>Log in</Button>
        <Button variant="outline" onClick={() => setView("home")}>
          Back to home
        </Button>
      </div>
    </div>
  )
}
