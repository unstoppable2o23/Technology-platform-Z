"use client"

import { useAppStore } from "@/lib/store"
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
import { AnimatePresence, motion } from "framer-motion"
import { AuthRequiredNotice } from "@/components/auth-dialog-notice"

export default function Home() {
  const view = useAppStore((s) => s.view)
  const session = useAppStore((s) => s.session)
  const onboardingOpen = useAppStore((s) => s.onboardingOpen)
  const setOnboardingOpen = useAppStore((s) => s.setOnboardingOpen)
  const setView = useAppStore((s) => s.setView)

  const isAuthRequired =
    (view === "dashboard" || view === "admin") && !session

  const isAdminRequired = view === "admin" && session?.role !== "ADMIN"

  const renderView = () => {
    if (isAuthRequired) {
      return <AuthRequiredNotice />
    }
    if (isAdminRequired) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-24 text-center">
          <h2 className="text-2xl font-bold">Admin Access Required</h2>
          <p className="mt-2 text-muted-foreground">
            You need an administrator account to access this panel.
          </p>
        </div>
      )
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
      <DisclaimerDialog />
      <OnboardingDialog
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onComplete={() => {
          setOnboardingOpen(false)
          setView("dashboard")
        }}
      />
    </div>
  )
}
