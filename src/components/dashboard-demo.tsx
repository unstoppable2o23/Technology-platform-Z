"use client"

/**
 * Dashboard Demonstrations
 * ========================
 * Step-by-step walkthroughs rendered INSIDE the respective dashboards:
 *  - StudentDashboardDemo        → student dashboard (/dashboard)
 *  - CounsellorDashboardDemo     → counsellor dashboard (/counsellor)
 *
 * Every "Try it" button opens a real screen of the application — no fake
 * screenshots or mock dashboards are used.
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
} from "lucide-react"

import { useAppStore, type ViewName } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Card, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

type DemoStep = {
  icon: React.ElementType
  title: string
  how: string
  where: string
  action?: ViewName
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
    icon: Wrench,
    title: "Complete your academic profile",
    how: "Open My Profile and fill in your grade, school, marks, study plans, skills and interests. Every tool reads these answers — enter once, use everywhere.",
    where: "Profile menu → My Profile",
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
    title: "Use Career Predictor",
    how: "Answer the guided questions and the predictor scores careers against your profile, with clear match reasons you can trust.",
    where: "AI Tools → Career Predictor",
    action: "predictor",
  },
  {
    icon: Compass,
    title: "Explore Career Match",
    how: "Career Match turns your profile into course and university recommendations ranked by how well they fit you.",
    where: "Career → Career Match",
    action: "recommendations",
  },
  {
    icon: Bookmark,
    title: "Collect your recommendations",
    how: "Results appear instantly in each tool. Save what you like — saved careers, courses and universities all collect in the Saved tab of this dashboard.",
    where: "This dashboard → Saved tab",
  },
  {
    icon: Route,
    title: "Track skills & learning progress",
    how: "Open the Learning Roadmap for a step-by-step path to your goal career, and tick off skills as you build them.",
    where: "Resources → Learning Roadmap",
    action: "roadmap",
  },
  {
    icon: FolderKanban,
    title: "Saved info & portfolio",
    how: "Everything you save stays in your account. Open My Portfolio to view and print a ready PDF of your profile, projects and certificates.",
    where: "Profile menu → My Portfolio",
    action: "portfolio",
  },
]

// ---- Counsellor steps (shown on the counsellor dashboard) -----------------
const COUNSELLOR_DEMO_STEPS: DemoStep[] = [
  {
    icon: Link2,
    title: "Share your referral link",
    how: "Copy your referral URL from the dashboard header and share it with your students — anyone who signs up with it is automatically assigned to you.",
    where: "Dashboard header → Copy referral URL",
  },
  {
    icon: Users,
    title: "View assigned students",
    how: "Your assigned students appear here — everyone who signed up with your referral link — with profile completion and their latest activity at a glance.",
    where: "Dashboard home → Assigned students",
  },
  {
    icon: GraduationCap,
    title: "Review academic profiles",
    how: "Click any student and open the Academic tab to see grade, school, marks, study plans, budget and preferences.",
    where: "Student → Academic tab",
  },
  {
    icon: Brain,
    title: "Understand assessment results",
    how: "The Tests & Reports tab shows each student's completed psychometric assessments, scores and career-fit signals.",
    where: "Student → Tests & Reports tab",
  },
  {
    icon: Compass,
    title: "Review recommendations",
    how: "The Career Journey tab collects the courses, careers and universities the student is exploring, with their top matches.",
    where: "Student → Career Journey tab",
  },
  {
    icon: MessageSquare,
    title: "Record counselling notes",
    how: "In the Notes tab, write session outcomes and next steps. Notes are private to you — students never see them.",
    where: "Student → Notes tab",
  },
  {
    icon: TrendingUp,
    title: "Track student progress",
    how: "The Progress tab shows onboarding status, assessments completed and overall momentum for every student.",
    where: "Student → Progress tab",
  },
  {
    icon: CalendarClock,
    title: "Manage follow-ups",
    how: "Set a follow-up date on any note. The Follow-up agenda on your dashboard home lists what is due — overdue first.",
    where: "Dashboard home → Follow-up agenda",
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
}: {
  label: string
  title: string
  subtitle: string
  steps: DemoStep[]
  accent: "emerald" | "violet"
  showTryIt: boolean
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
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </motion.div>
      )}
    </section>
  )
}

export function StudentDashboardDemo() {
  return (
    <DashboardDemo
      label="Student Dashboard"
      title="How to use your Student Dashboard"
      subtitle="Seven simple steps — from completing your profile to your printable portfolio. Every “Try it” button opens the real screen, so you can follow along as you read."
      steps={STUDENT_DEMO_STEPS}
      accent="emerald"
      showTryIt
    />
  )
}

export function CounsellorDashboardDemo() {
  return (
    <DashboardDemo
      label="Counsellor Dashboard"
      title="How to use your Counsellor Dashboard"
      subtitle="Eight steps — from sharing your referral link to tracking every student's progress and follow-ups."
      steps={COUNSELLOR_DEMO_STEPS}
      accent="violet"
      showTryIt={false}
    />
  )
}
