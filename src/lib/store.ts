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

/** Public tenant brand projection (host-resolved server-side, Phase 4). */
export type TenantBrandData = {
  institutionId: string
  code: string
  displayName: string
  shortName: string
  tagline: string
  welcomeMessage: string
  footerText: string | null
  contactEmail: string | null
  contactPhone: string | null
  websiteUrl: string | null
  logos: { main: string | null; dark: string | null; login: string | null; favicon: string | null }
}

interface AppState {
  view: ViewName
  params: ViewParams
  /** Internal flag — when true, setView skips pushing URL (programmatic nav) */
  _skipUrlSync: boolean
  setView: (view: ViewName, params?: ViewParams) => void
  /** Set view without updating the URL (used by popstate listener) */
  setViewFromUrl: (view: ViewName, params?: ViewParams) => void
  // guest exploration timer
  /** True once the guest's free exploration window has ended — navigation then requires an account */
  guestTimeExpired: boolean
  setGuestTimeExpired: (v: boolean) => void
  /** True while the auth session is being fetched on app start */
  sessionLoading: boolean
  setSessionLoading: (v: boolean) => void
  // auth modal
  authOpen: boolean
  authMode: "login" | "signup"
  setAuthOpen: (open: boolean, mode?: "login" | "signup") => void
  // mobile nav
  mobileNavOpen: boolean
  setMobileNavOpen: (open: boolean) => void
  // session (isSuperAdmin — PHASE 3, UI navigation only; server APIs
  // always re-check the flag fresh from the database)
  session: { id: string; email: string; name: string; role: string; isSuperAdmin?: boolean } | null
  setSession: (s: AppState["session"]) => void
  // onboarding
  onboardingOpen: boolean
  setOnboardingOpen: (open: boolean) => void
  // counsellor referral
  counsellorRef: string | null
  counsellorRefName: string | null
  setCounsellorRef: (id: string | null, name?: string | null) => void
  // Phase 4: white-label tenant brand (public projection, host-resolved)
  tenantBrand: TenantBrandData | null
  setTenantBrand: (b: TenantBrandData | null) => void
  // Phase 4: effective module state for the session user (/api/modules/me)
  moduleState: { enforced: boolean; modules: Record<string, boolean> } | null
  setModuleState: (m: { enforced: boolean; modules: Record<string, boolean> } | null) => void
}

export const useAppStore = create<AppState>((set, get) => ({
  view: "home",
  params: {},
  _skipUrlSync: false,
  setView: (view, params = {}) => {
    // Guest wall — once the free exploration window ends, guests must create
    // an account to continue exploring. Any navigation attempt instead opens
    // the signup form.
    if (get().guestTimeExpired && !get().session) {
      set({ authOpen: true, authMode: "signup", mobileNavOpen: false })
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
      return
    }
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
    // Called by the popstate listener — update state WITHOUT pushing URL.
    // Guest wall applies here too (back/forward navigation), but on a fresh
    // page load the flag is not yet set, so the initial URL sync still works.
    if (get().guestTimeExpired && !get().session) {
      if (typeof window !== "undefined") {
        // Keep the URL in sync with the view we are staying on.
        const path = viewToPath(get().view)
        window.history.replaceState({ view: get().view, params: get().params }, "", path)
      }
      set({ authOpen: true, authMode: "signup", mobileNavOpen: false })
      return
    }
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
  guestTimeExpired: false,
  setGuestTimeExpired: (guestTimeExpired) => set({ guestTimeExpired }),
  sessionLoading: true,
  setSessionLoading: (sessionLoading) => set({ sessionLoading }),
  onboardingOpen: false,
  setOnboardingOpen: (onboardingOpen) => set({ onboardingOpen }),
  counsellorRef: null,
  counsellorRefName: null,
  setCounsellorRef: (counsellorRef, counsellorRefName = null) => set({ counsellorRef, counsellorRefName }),
  tenantBrand: null,
  setTenantBrand: (tenantBrand) => set({ tenantBrand }),
  moduleState: null,
  setModuleState: (moduleState) => set({ moduleState }),
}))
