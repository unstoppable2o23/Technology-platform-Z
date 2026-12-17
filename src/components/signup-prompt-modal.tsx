"use client"

/**
 * Signup Prompt Modal — shown to guests when they reach restricted content.
 * Professional, consistent design. Can be closed to continue exploring.
 */

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Check, Sparkles } from "lucide-react"

const BENEFITS = [
  "Personalized course recommendations",
  "Complete career assessments & matches",
  "Skill development roadmaps",
  "Saved courses, universities & careers",
  "Interview preparation with practice tracking",
  "Student portfolio builder",
]

export function SignupPromptModal({
  open,
  onClose,
  onCreateAccount,
  onLogin,
  title = "Unlock Your Complete EduCompass Experience",
  description = "Create your free student account to access personalized education and career guidance.",
}: {
  open: boolean
  onClose: () => void
  onCreateAccount: () => void
  onLogin: () => void
  title?: string
  description?: string
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription className="text-sm">{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          {BENEFITS.map((b) => (
            <div key={b} className="flex items-center gap-2 text-sm">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10">
                <Check className="h-3 w-3 text-primary" />
              </div>
              <span className="text-foreground/80">{b}</span>
            </div>
          ))}
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button onClick={onCreateAccount} className="w-full">
            Create Free Account
          </Button>
          <Button variant="outline" onClick={onLogin} className="w-full">
            Already Registered? Log In
          </Button>
          <button
            type="button"
            onClick={onClose}
            className="mt-1 text-xs text-muted-foreground hover:text-foreground"
          >
            Continue exploring as guest
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
