import { create } from "zustand"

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
  | "certifications"
  | "portfolio"
  | "roadmap"
  | "opportunities"

export type ViewParams = Record<string, any>

interface AppState {
  view: ViewName
  params: ViewParams
  setView: (view: ViewName, params?: ViewParams) => void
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
  // counsellor referral — populated when a student arrives via /?ref=<urlId>
  // or /counsellor/<urlId>. The signup flow auto-links the new student to
  // this counsellor.
  counsellorRef: string | null
  counsellorRefName: string | null
  setCounsellorRef: (id: string | null, name?: string | null) => void
}

export const useAppStore = create<AppState>((set) => ({
  view: "home",
  params: {},
  setView: (view, params = {}) => {
    set({ view, params, mobileNavOpen: false })
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" })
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
