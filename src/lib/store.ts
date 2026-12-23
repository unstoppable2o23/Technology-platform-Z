import { create } from "zustand"
import { viewToPath } from "@/lib/url-sync"

export type ViewName =
  | "home"
  | "abroad"
  | "courses"
  | "universities"
  | "exams"
  | "scholarships"
  | "tests"
  | "careers"
  | "recommendations"
  | "dashboard"
  | "admin"
  | "auth"
  | "mocktests"
  | "join1"
  | "counsellor"
  | "usermgmt"
  | "finder"
  | "predictor"
  | "my-profile"
  | "interview-prep"
  | "achievements"
  | "opportunities"
  | "roadmap"
  | "portfolio"

export type ViewParams = Record<string, any>

interface AppState {
  view: ViewName
  params: ViewParams
  /** Internal flag — when true, setView skips pushing URL (programmatic nav) */
  _skipUrlSync: boolean
  setView: (view: ViewName, params?: ViewParams) => void
  /** Set view without updating the URL (used by popstate listener) */
  setViewFromUrl: (view: ViewName, params?: ViewParams) => void
  // auth modal
  authOpen: boolean
  authMode: "login" | "signup"
  setAuthOpen: (open: boolean, mode?: "login" | "signup") => void
  // mobile nav
  mobileNavOpen: boolean
  setMobileNavOpen: (open: boolean) => void
  // session
  session: { id: string; email: string; name: string; role: string } | null
  setSession: (s: AppState["session"]) => void
  // onboarding
  onboardingOpen: boolean
  setOnboardingOpen: (open: boolean) => void
  // counsellor referral
  counsellorRef: string | null
  counsellorRefName: string | null
  setCounsellorRef: (id: string | null, name?: string | null) => void
}

export const useAppStore = create<AppState>((set, get) => ({
  view: "home",
  params: {},
  _skipUrlSync: false,
  setView: (view, params = {}) => {
    set({ view, params, mobileNavOpen: false })
    // Update the browser URL to match the new view
    if (typeof window !== "undefined" && !get()._skipUrlSync) {
      const path = viewToPath(view)
      const currentPath = window.location.pathname
      if (path !== currentPath) {
        window.history.pushState({ view, params }, "", path)
      }
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  },
  setViewFromUrl: (view, params = {}) => {
    // Called by the popstate listener — update state WITHOUT pushing URL
    set({ _skipUrlSync: true, view, params, mobileNavOpen: false })
    // Reset the flag on the next tick
    setTimeout(() => set({ _skipUrlSync: false }), 0)
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0 })
    }
  },
  authOpen: false,
  authMode: "login",
  setAuthOpen: (authOpen, authMode = "login") => set({ authOpen, authMode }),
  mobileNavOpen: false,
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  session: null,
  setSession: (session) => set({ session }),
  onboardingOpen: false,
  setOnboardingOpen: (onboardingOpen) => set({ onboardingOpen }),
  counsellorRef: null,
  counsellorRefName: null,
  setCounsellorRef: (counsellorRef, counsellorRefName = null) => set({ counsellorRef, counsellorRefName }),
}))
