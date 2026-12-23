"use client"

/**
 * Dashboard Tutorials
 * ===================
 * Step-by-step walkthroughs rendered INSIDE the respective dashboards:
 *  - StudentDashboardDemo    → student dashboard (/dashboard)  — STUDENT role only
 *  - CounsellorDashboardDemo → counsellor dashboard (/counsellor) — COUNSELLOR role only
 *
 * Every "Try it" button opens a real screen of the application — no fake
 * screenshots or mock dashboards are used. Guests and administrators never
 * see these tutorials (role gating is applied by the parent views).
 */

import { useState } from "react"
import { motion } from "framer-motion"
import {
  Wrench,
  Sparkles,
  Target,
  Compass,
  Bookmark,
  Route,
  FolderKanban,
  Link2,
  Users,
  GraduationCap,
  Brain,
  MessageSquare,
  TrendingUp,
  CalendarClock,
  MapPin,
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  ListChecks,
} from "lucide-react"

import { useAppStore, type ViewName } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Card, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/** Tabs that a counsellor walkthrough step can open on the real dashboard. */
export type CounsellorDemoTab =
  | "home"
  | "profile"
  | "academic"
  | "career"
  | "tests"
  | "progress"
  | "notes"

type DemoStep = {
  icon: React.ElementType
  title: string
  how: string
  where: string
  action?: ViewName
  tab?: CounsellorDemoTab
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
}

const container = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.04 },
  },
}

// ---- Student steps (shown on the student dashboard) -----------------------
const STUDENT_DEMO_STEPS: DemoStep[] = [
  {
    icon: LayoutDashboard,
    title: "Access your dashboard",
    how: "You are here! Sign in and open Student Dashboard from the profile menu anytime — this is your home base for everything EduCompass.",
    where: "Profile menu → Student Dashboard",
  },
  {
    icon: Wrench,
    title: "Complete your academic profile",
    how: "Open My Profile and fill in your grade, school, marks and study plans. Every tool reads these answers — enter once, use everywhere.",
    where: "Profile menu → My Profile",
    action: "my-profile",
  },
  {
    icon: ListChecks,
    title: "Manage your skills & interests",
    how: "In My Profile, add the skills you already have — with proficiency levels — plus the subjects and careers that interest you most.",
    where: "My Profile → Skills & interests",
    action: "my-profile",
  },
  {
    icon: Sparkles,
    title: "Explore AI Course Finder",
    how: "Pick your academic background, subjects and interests — the finder shortlists matching courses with eligibility checks and skill gaps.",
    where: "AI Tools → AI Course Finder",
    action: "finder",
  },
  {
    icon: Target,
    title: "Explore Career Predictor",
    how: "Answer the guided questions and the predictor scores careers against your profile, with clear match reasons you can trust.",
    where: "AI Tools → Career Predictor",
    action: "predictor",
  },
  {
    icon: Compass,
    title: "Use Career Match",
    how: "Career Match turns your profile into course and university recommendations ranked by how well they fit you.",
    where: "Career → Career Match",
    action: "recommendations",
  },
  {
    icon: Bookmark,
    title: "View your recommendations",
    how: "Results appear instantly in each tool. Save what you like — saved careers, courses and universities all collect in the Saved Items tab of this dashboard.",
    where: "This dashboard → Saved Items tab",
  },
  {
    icon: Route,
    title: "Track your learning progress",
    how: "Open the Learning Roadmap for a step-by-step path to your goal career, and tick off skills as you build them.",
    where: "Resources → Learning Roadmap",
    action: "roadmap",
  },
  {
    icon: FolderKanban,
    title: "Access & print your portfolio",
    how: "Everything you save stays in your account. Open My Portfolio to view and print a ready PDF of your profile, projects and certificates.",
    where: "Profile menu → My Portfolio",
    action: "portfolio",
  },
]

// ---- Counsellor steps (shown on the counsellor dashboard) -----------------
const COUNSELLOR_DEMO_STEPS: DemoStep[] = [
  {
    icon: LayoutDashboard,
    title: "Access the counsellor dashboard",
    how: "You are here! Sign in with your activated counsellor account and open Counsellor Dashboard from the profile menu — everything lives on this one screen.",
    where: "Profile menu → Counsellor Dashboard",
  },
  {
    icon: Users,
    title: "View your assigned students",
    how: "Your assigned students appear on the dashboard home — everyone who signed up with your referral link — with profile completion and latest activity at a glance.",
    where: "Dashboard home → Assigned students",
    tab: "home",
  },
  {
    icon: GraduationCap,
    title: "Review academic profiles",
    how: "Click any student and open the Academic tab to see grade, school, marks, study plans, budget and preferences.",
    where: "Student → Academic tab",
    tab: "academic",
  },
  {
    icon: Brain,
    title: "Understand assessment results",
    how: "The Tests & Reports tab shows each student's completed psychometric assessments, scores and career-fit signals.",
    where: "Student → Tests & Reports tab",
    tab: "tests",
  },
  {
    icon: Compass,
    title: "Review recommendations",
    how: "The Career Journey tab collects the courses, careers and universities the student is exploring, with their top matches.",
    where: "Student → Career Journey tab",
    tab: "career",
  },
  {
    icon: MessageSquare,
    title: "Record counselling notes",
    how: "In the Notes tab, write session outcomes and next steps. Notes are private to you — students never see them.",
    where: "Student → Notes tab",
    tab: "notes",
  },
  {
    icon: TrendingUp,
    title: "Monitor student progress",
    how: "The Progress tab shows onboarding status, assessments completed and overall momentum for every student.",
    where: "Student → Progress tab",
    tab: "progress",
  },
  {
    icon: CalendarClock,
    title: "Manage follow-ups",
    how: "Set a follow-up date on any note. The Follow-up agenda on your dashboard home lists what is due — overdue first.",
    where: "Dashboard home → Follow-up agenda",
    tab: "home",
  },
  {
    icon: Link2,
    title: "Support students on their journey",
    how: "Copy your referral URL from the dashboard header and share it — students who sign up with it are guided by you from day one, through education and career decisions.",
    where: "Dashboard header → Copy referral URL",
    tab: "home",
  },
]

// ---- Shared shell ----------------------------------------------------------
function DashboardDemo({
  label,
  title,
  subtitle,
  steps,
  accent,
  showTryIt,
  onOpenTab,
  footnote,
}: {
  label: string
  title: string
  subtitle: string
  steps: DemoStep[]
  accent: "emerald" | "violet"
  showTryIt: boolean
  onOpenTab?: (tab: CounsellorDemoTab) => void
  footnote?: string
}) {
  const [open, setOpen] = useState(true)
  const setView = useAppStore((s) => s.setView)

  const chip =
    accent === "emerald"
      ? "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
      : "bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
  const badgeCls =
    accent === "emerald"
      ? "border-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : "border-0 bg-violet-500/15 text-violet-700 dark:text-violet-300"
  const btnCls =
    accent === "emerald"
      ? "h-10 border-0 bg-emerald-600 text-xs text-white shadow-sm hover:bg-emerald-700"
      : "h-10 border-0 bg-violet-600 text-xs text-white shadow-sm hover:bg-violet-700"

  return (
    <section className="mt-10 rounded-2xl border bg-muted/30 p-4 sm:p-6">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 text-left"
      >
        <div className="min-w-0">
          <Badge className={badgeCls}>
            <LayoutDashboard className="mr-1 h-3 w-3" />
            {label}
          </Badge>
          <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground">
          <ChevronDown
            className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")}
          />
        </span>
      </button>

      {open && (
        <>
          <motion.div
            initial="hidden"
            animate="show"
            variants={container}
            className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {steps.map((step, idx) => {
              const Icon = step.icon
              return (
                <motion.div key={step.title} variants={fadeUp}>
                  <Card className="flex h-full flex-col rounded-2xl p-5">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${chip}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        Step {idx + 1}
                      </span>
                    </div>
                    <CardTitle className="mt-3 text-base">{step.title}</CardTitle>
                    <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {step.how}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground ring-1 ring-border">
                        <MapPin className="h-3 w-3" />
                        {step.where}
                      </span>
                      {showTryIt && step.action && (
                        <Button size="sm" className={btnCls} onClick={() => setView(step.action!)}>
                          Try it
                          <ArrowRight className="ml-1 h-3.5 w-3.5" />
                        </Button>
                      )}
                      {!showTryIt && onOpenTab && step.tab && (
                        <Button
                          size="sm"
                          className={btnCls}
                          onClick={() => onOpenTab(step.tab!)}
                        >
                          Open
                          <ArrowRight className="ml-1 h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </Card>
                </motion.div>
              )
            })}
          </motion.div>
          {footnote && (
            <p className="mt-4 flex items-start gap-1.5 text-xs text-muted-foreground">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {footnote}
            </p>
          )}
        </>
      )}
    </section>
  )
}

export function StudentDashboardDemo() {
  return (
    <DashboardDemo
      label="Student Dashboard"
      title="How to use your Student Dashboard"
      subtitle="Nine simple steps — from opening your dashboard to your printable portfolio. Every “Try it” button opens the real screen, so you can follow along as you read."
      steps={STUDENT_DEMO_STEPS}
      accent="emerald"
      showTryIt
      footnote="You can collapse this guide at any time and reopen it whenever you need it — using your dashboard never depends on completing the tutorial."
    />
  )
}

export function CounsellorDashboardDemo({
  onOpenTab,
}: {
  onOpenTab?: (tab: CounsellorDemoTab) => void
}) {
  return (
    <DashboardDemo
      label="Counsellor Dashboard"
      title="How to use your Counsellor Dashboard"
      subtitle="Nine steps — from signing in to tracking every student's progress and follow-ups. Each “Open” button takes you straight to the real screen."
      steps={COUNSELLOR_DEMO_STEPS}
      accent="violet"
      showTryIt={false}
      onOpenTab={onOpenTab}
      footnote="You are already on the real dashboard — each card above names the exact tab, section or button to use. Collapse this guide anytime and reopen it whenever you need it."
    />
  )
}
