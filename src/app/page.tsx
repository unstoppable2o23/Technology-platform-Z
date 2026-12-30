"use client"

import { useEffect } from "react"
import { useAppStore } from "@/lib/store"
import { pathToView } from "@/lib/url-sync"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { AuthDialog } from "@/components/auth-dialog"
import { DisclaimerDialog } from "@/components/disclaimer-dialog"
import { OnboardingDialog } from "@/components/onboarding-dialog"
import { HomeView } from "@/components/views/home-view"
import { AbroadView } from "@/components/views/abroad-view"
import { CoursesView } from "@/components/views/courses-view"
import { UniversitiesView } from "@/components/views/universities-view"
import { ExamsView } from "@/components/views/exams-view"
import { ScholarshipsView } from "@/components/views/scholarships-view"
import { TestsView } from "@/components/views/tests-view"
import { CareersView } from "@/components/views/careers-view"
import { RecommendationsView } from "@/components/views/recommendations-view"
import { DashboardView } from "@/components/views/dashboard-view"
import { AdminView } from "@/components/views/admin-view"
import { MockTestsView } from "@/components/views/mock-tests-view"
import { Join1View } from "@/components/views/join1-view"
import { CounsellorDashboardView } from "@/components/views/counsellor-dashboard-view"
import { UserManagementView } from "@/components/views/user-management-view"
import { CourseFinderView } from "@/components/views/course-finder-view"
import { CareerPredictorView } from "@/components/views/career-predictor-view"
import { MyProfileView } from "@/components/views/my-profile-view"
import { InterviewPrepView } from "@/components/views/interview-prep-view"
import { AchievementsView } from "@/components/views/achievements-view"
import { OpportunitiesView } from "@/components/views/opportunities-view"
import { LearningRoadmapView } from "@/components/views/learning-roadmap-view"
import { PortfolioView } from "@/components/views/portfolio-view"
import { AnimatePresence, motion } from "framer-motion"
import { AuthRequiredNotice } from "@/components/auth-dialog-notice"
import { GuestTimer } from "@/components/guest-timer"
import { ModuleUnavailable } from "@/components/module-unavailable"
import { isViewAllowedForState } from "@/lib/tenant/module-view-map"

export default function Home() {
  const view = useAppStore((s) => s.view)
  const moduleState = useAppStore((s) => s.moduleState)
  const session = useAppStore((s) => s.session)
  const onboardingOpen = useAppStore((s) => s.onboardingOpen)
  const setOnboardingOpen = useAppStore((s) => s.setOnboardingOpen)
  const setView = useAppStore((s) => s.setView)
  const setViewFromUrl = useAppStore((s) => s.setViewFromUrl)
  const setCounsellorRef = useAppStore((s) => s.setCounsellorRef)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)

  // ---- URL ↔ View sync -------------------------------------------------
  // On mount: read the current URL path and set the view to match.
  // This makes every URL directly accessible and refresh-safe.
  useEffect(() => {
    if (typeof window === "undefined") return
    const path = window.location.pathname
    const urlView = pathToView(path)
    if (urlView && urlView !== useAppStore.getState().view) {
      setViewFromUrl(urlView)
    }
  }, [setViewFromUrl])

  // Listen for browser back/forward (popstate) and update the view.
  useEffect(() => {
    if (typeof window === "undefined") return
    const handlePopState = (e: PopStateEvent) => {
      const path = window.location.pathname
      const urlView = pathToView(path)
      if (urlView) {
        setViewFromUrl(urlView, e.state?.params || {})
      }
    }
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [setViewFromUrl])

  // ---- Counsellor referral deep-link handling ---------------------------
  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    const ref = params.get("ref")
    if (ref) {
      setCounsellorRef(ref, null)
      fetch(`/api/counsellor/resolve?urlId=${encodeURIComponent(ref)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && data.name) {
            setCounsellorRef(ref, data.name)
          }
        })
        .catch(() => {})
    }
  }, [setCounsellorRef])

  const isAuthRequired =
    (view === "dashboard" || view === "admin" || view === "counsellor" || view === "usermgmt") && !session

  const roleGuard =
    (view === "admin" || view === "usermgmt") && session?.role !== "ADMIN"
      ? "admin"
      : view === "counsellor" && session && session.role !== "COUNSELLOR" && session.role !== "ADMIN"
        ? "counsellor"
        : null

  const renderView = () => {
    if (isAuthRequired) {
      return <AuthRequiredNotice />
    }
    if (roleGuard === "admin") {
      return (
        <div className="mx-auto max-w-2xl px-4 py-24 text-center">
          <h2 className="text-2xl font-bold">Admin Access Required</h2>
          <p className="mt-2 text-muted-foreground">
            You need an administrator account to access this panel.
          </p>
        </div>
      )
    }
    if (roleGuard === "counsellor") {
      return (
        <div className="mx-auto max-w-2xl px-4 py-24 text-center">
          <h2 className="text-2xl font-bold">Counsellor Access Required</h2>
          <p className="mt-2 text-muted-foreground">
            You need a counsellor account to access the counsellor dashboard.
          </p>
        </div>
      )
    }
    // Phase 4: institution members see a friendly unavailable page when the
    // module is disabled for their institution (backend guards the APIs).
    if (!isViewAllowedForState(moduleState, view)) {
      return <ModuleUnavailable view={view} />
    }
    switch (view) {
      case "home":
        return <HomeView />
      case "abroad":
        return <AbroadView />
      case "courses":
        return <CoursesView />
      case "universities":
        return <UniversitiesView />
      case "exams":
        return <ExamsView />
      case "scholarships":
        return <ScholarshipsView />
      case "tests":
        return <TestsView />
      case "careers":
        return <CareersView />
      case "recommendations":
        return <RecommendationsView />
      case "dashboard":
        return <DashboardView />
      case "admin":
        return <AdminView />
      case "mocktests":
        return <MockTestsView />
      case "join1":
        return <Join1View />
      case "counsellor":
        return <CounsellorDashboardView />
      case "usermgmt":
        return <UserManagementView />
      case "finder":
        return <CourseFinderView />
      case "predictor":
        return <CareerPredictorView />
      case "my-profile":
        return <MyProfileView />
      case "interview-prep":
        return <InterviewPrepView />
      case "achievements":
        return <AchievementsView />
      case "opportunities":
        return <OpportunitiesView />
      case "roadmap":
        return <LearningRoadmapView />
      case "portfolio":
        return <PortfolioView />
      default:
        return <HomeView />
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {renderView()}
          </motion.div>
        </AnimatePresence>
      </main>
      <SiteFooter />
      <AuthDialog />
      <GuestTimer />
      <DisclaimerDialog />
      <OnboardingDialog
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onComplete={() => {
          setOnboardingOpen(false)
          setView("dashboard")
        }}
      />
      {/* Hidden helper: if a referral is in the store, prompt signup */}
      <ReferralPrompt />
    </div>
  )
}

/** When a counsellor referral is present (student arrived via share URL),
 *  surface a one-time prompt encouraging them to sign up / log in. */
function ReferralPrompt() {
  const counsellorRef = useAppStore((s) => s.counsellorRef)
  const counsellorRefName = useAppStore((s) => s.counsellorRefName)
  const session = useAppStore((s) => s.session)
  const guestTimeExpired = useAppStore((s) => s.guestTimeExpired)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)
  const setView = useAppStore((s) => s.setView)
  const setOnboardingOpen = useAppStore((s) => s.setOnboardingOpen)

  useEffect(() => {
    if (!counsellorRef) return
    if (session) {
      // Already logged in — nothing to prompt. Route them home.
      setView("home")
      return
    }
    // Show the auth dialog in signup mode so the student can register
    // and auto-link to the counsellor.
    const t = setTimeout(() => setAuthOpen(true, "signup"), 600)
    return () => clearTimeout(t)
  }, [counsellorRef, session, setAuthOpen, setView, setOnboardingOpen])

  if (!counsellorRef || session || guestTimeExpired) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] px-4 pb-4 sm:px-6 sm:pb-6">
      <div className="mx-auto max-w-2xl rounded-xl border border-primary/30 bg-primary/10 p-4 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-primary/15">
        <p className="text-sm font-medium text-foreground">
          {counsellorRefName ? `You were referred by ${counsellorRefName}.` : "You were referred by a counsellor."}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Sign up to get started — you&apos;ll be automatically linked to your counsellor.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            onClick={() => setAuthOpen(true, "signup")}
          >
            Sign up
          </button>
          <button
            className="rounded-lg bg-background px-3 py-1.5 text-xs font-medium border hover:bg-accent"
            onClick={() => setAuthOpen(true, "login")}
          >
            I already have an account
          </button>
        </div>
      </div>
    </div>
  )
}
