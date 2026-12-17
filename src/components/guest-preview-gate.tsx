"use client"

/**
 * GuestPreviewGate — wraps limited preview results for guests.
 * Shows the limited content, then a signup prompt to unlock full results.
 * For logged-in users, shows everything without the prompt.
 */

import { useIsGuest, useSignupPrompt } from "@/lib/guest-access"
import { SignupPromptModal } from "@/components/signup-prompt-modal"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Lock, Sparkles } from "lucide-react"

export function GuestPreviewGate({
  children,
  previewCount,
  totalCount,
  featureName,
  promptTitle,
  promptDescription,
}: {
  children: React.ReactNode
  previewCount: number
  totalCount: number
  featureName: string
  promptTitle?: string
  promptDescription?: string
}) {
  const isGuest = useIsGuest()
  const { isOpen, showPrompt, closePrompt, createAccount, login } = useSignupPrompt()

  // Logged-in users see everything
  if (!isGuest) return <>{children}</>

  // Guests see limited results + prompt
  return (
    <>
      {children}
      {/* Signup prompt banner */}
      <Card className="mt-6 border-primary/30 bg-primary/5">
        <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            <Lock className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-base">
              {promptTitle || `Discover More with EduCompass`}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground max-w-md">
              {promptDescription ||
                `You're seeing ${previewCount} of ${totalCount} ${featureName}. Create your free account to unlock detailed personalized recommendations.`}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={showPrompt}>
              <Sparkles className="mr-1 h-4 w-4" /> Create Free Account
            </Button>
            <Button variant="outline" onClick={showPrompt}>
              Log In
            </Button>
          </div>
        </CardContent>
      </Card>
      <SignupPromptModal
        open={isOpen}
        onClose={closePrompt}
        onCreateAccount={createAccount}
        onLogin={login}
        title={promptTitle}
        description={promptDescription}
      />
    </>
  )
}
