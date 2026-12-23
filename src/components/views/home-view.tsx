"use client"

import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
import {
  Globe2,
  BookOpen,
  Building2,
  FileText,
  Award,
  ArrowUpRight,
  LogIn,
  LayoutDashboard,
  Bookmark,
  Brain,
  Compass,
  GraduationCap,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  MapPin,
  TrendingUp,
  Users,
  ClipboardCheck,
  Trophy,
  CheckCircle2,
  Briefcase,
  MessageSquare,
  Route,
  FolderKanban,
  Target,
  Wrench,
  FileDown,
  CalendarClock,
  UserCheck,
  Lock,
} from "lucide-react"
import { useAppStore, type ViewName } from "@/lib/store"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { CountryFlag } from "@/components/country-flag"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

type Stats = {
  countries: number
  courses: number
  universities: number
  exams: number
  scholarships: number
  tests: number
  courseByCountry?: Record<string, number>
  uniByCountry?: Record<string, number>
}

type CountryCard = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
  capital: string | null
  popularCourses: string[]
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
}

const container = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.07, delayChildren: 0.05 },
  },
}

const FEATURES: {
  view: ViewName
  title: string
  desc: string
  icon: React.ElementType
  tint: string
  gradient: string
}[] = [
  {
    view: "abroad",
    title: "Study Abroad",
    desc: "Country-by-country guidance on visas, costs, intakes & post-study work.",
    icon: Globe2,
    tint: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    gradient: "from-emerald-500 to-teal-500",
  },
  {
    view: "courses",
    title: "Courses",
    desc: "Explore UG, PG, diploma & professional programs across fields.",
    icon: BookOpen,
    tint: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    gradient: "from-sky-500 to-cyan-500",
  },
  {
    view: "universities",
    title: "Universities",
    desc: "Browse top-ranked universities with admissions, fees & rankings.",
    icon: Building2,
    tint: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    gradient: "from-violet-500 to-purple-500",
  },
  {
    view: "exams",
    title: "Entrance Exams",
    desc: "Patterns, syllabus, eligibility & dates for JEE, NEET, GRE, IELTS & more.",
    icon: FileText,
    tint: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    gradient: "from-amber-500 to-orange-500",
  },
  {
    view: "scholarships",
    title: "Scholarships",
    desc: "Funding opportunities from governments, universities & private bodies.",
    icon: Award,
    tint: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    gradient: "from-rose-500 to-pink-500",
  },
  {
    view: "careers",
    title: "Career Library",
    desc: "Explore 140+ careers with roadmaps, skills, salaries & pathways.",
    icon: Briefcase,
    tint: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:text-fuchsia-300",
    gradient: "from-fuchsia-500 to-pink-500",
  },
  {
    view: "tests",
    title: "Psychometric Assessments",
    desc: "Scientific career, personality & aptitude tests with detailed reports.",
    icon: Brain,
    tint: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
    gradient: "from-indigo-500 to-blue-500",
  },
  {
    view: "mocktests",
    title: "Mock Tests",
    desc: "Free practice tests for IELTS, TOEFL, SAT, GRE, GMAT & more — with instant scoring.",
    icon: ClipboardCheck,
    tint: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
    gradient: "from-teal-500 to-emerald-500",
  },
  {
    view: "recommendations",
    title: "Career Match",
    desc: "Get personalised course & university recommendations based on your profile.",
    icon: Compass,
    tint: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300",
    gradient: "from-cyan-500 to-blue-500",
  },
]

const STEPS = [
  {
    icon: Compass,
    title: "Explore",
    desc: "Browse countries, courses, universities, exams & scholarships in one place.",
    tint: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    ring: "text-sky-500",
  },
  {
    icon: Brain,
    title: "Assess",
    desc: "Take scientifically designed psychometric tests to discover your fit.",
    tint: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    ring: "text-violet-500",
  },
  {
    icon: ClipboardCheck,
    title: "Apply",
    desc: "Follow clear visa, document & admission checklists for each destination.",
    tint: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    ring: "text-amber-500",
  },
  {
    icon: Trophy,
    title: "Achieve",
    desc: "Track your journey, save favorites and reach your study & career goals.",
    tint: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    ring: "text-rose-500",
  },
]

// ---- Services showcase data ----
const SERVICES: {
  icon: React.ElementType
  title: string
  description: string
  features: string[]
  view: ViewName | null
  available: boolean
}[] = [
  {
    icon: Sparkles,
    title: "AI Course Finder",
    description: "Multidisciplinary course discovery with personalized recommendations",
    features: ["Skill-based recommendations", "Learning interests", "Skills to develop", "Career-aligned courses"],
    view: "finder",
    available: true,
  },
  {
    icon: Target,
    title: "Career Predictor",
    description: "Discover careers that match your profile and interests",
    features: ["Career assessments", "Career exploration", "Compatibility scoring", "Skill gap identification"],
    view: "predictor",
    available: true,
  },
  {
    icon: Compass,
    title: "Career Match",
    description: "Find opportunities that match your education and skills",
    features: ["Career opportunities", "Qualification matching", "Industry exploration", "Career recommendations"],
    view: "recommendations",
    available: true,
  },
  {
    icon: Globe2,
    title: "Study in India & Abroad",
    description: "Explore countries, universities and courses worldwide",
    features: ["Country discovery", "University exploration", "Course information", "Admission guidance"],
    view: "abroad",
    available: true,
  },
  {
    icon: ClipboardCheck,
    title: "Exams & Mock Tests",
    description: "Prepare for entrance and competitive examinations",
    features: ["Entrance examinations", "Competitive exams", "Exam eligibility", "Free mock tests"],
    view: "exams",
    available: true,
  },
  {
    icon: Award,
    title: "Scholarships",
    description: "Discover funding opportunities and financial assistance",
    features: ["Scholarship discovery", "Eligibility information", "Financial assistance", "Application guidance"],
    view: "scholarships",
    available: true,
  },
  {
    icon: MessageSquare,
    title: "Interview Preparation",
    description: "Practice with curated questions and self-evaluation rubrics",
    features: ["HR questions", "Technical questions", "Sample answers", "Practice sessions"],
    view: "interview-prep",
    available: true,
  },
  {
    icon: FolderKanban,
    title: "Achievements & Certifications",
    description: "Showcase your accomplishments and verified credentials",
    features: ["Academic achievements", "Project showcase", "Certification tracking", "Verification status"],
    view: "achievements",
    available: true,
  },
  {
    icon: FileDown,
    title: "My Portfolio",
    description: "Auto-built portfolio from your profile, projects and certificates",
    features: ["Unified profile summary", "Projects & achievements", "Print-ready PDF", "Privacy controlled"],
    view: "portfolio",
    available: true,
  },
  {
    icon: Route,
    title: "Learning Roadmap",
    description: "Structured learning paths based on your career goals",
    features: ["Skill development", "Career-focused learning", "Recommended courses", "Progress tracking"],
    view: "roadmap",
    available: true,
  },
  {
    icon: Briefcase,
    title: "Opportunities",
    description: "Curated directory of verified internship and job portals",
    features: ["Internship portals", "Job opportunities", "Skill development", "Career resources"],
    view: "opportunities",
    available: true,
  },
  {
    icon: Brain,
    title: "Psychometric Assessments",
    description: "Scientific career, personality and aptitude tests",
    features: ["Interest assessments", "Personality tests", "Aptitude tests", "Career guidance"],
    view: "tests",
    available: true,
  },
  {
    icon: Wrench,
    title: "My Profile",
    description: "One unified profile that powers all EduCompass features",
    features: ["Academic background", "Skills & proficiency", "Career interests", "Preferences"],
    view: "my-profile",
    available: true,
  },
  {
    icon: CalendarClock,
    title: "Counsellor Booking",
    description: "Book one-on-one sessions with verified education counsellors",
    features: ["Verified counsellors", "Session scheduling", "Guided planning", "Progress reviews"],
    view: null,
    available: false,
  },
]

const HOW_IT_WORKS_STEPS: { icon: React.ElementType; title: string; description: string }[] = [
  {
    icon: Compass,
    title: "Discover EduCompass",
    description: "Explore courses, universities, countries, careers, exams and scholarships — no login needed.",
  },
  {
    icon: Wrench,
    title: "Create Your Profile",
    description: "One simple guided form collects your background, skills, interests and goals.",
  },
  {
    icon: Sparkles,
    title: "Discover Opportunities",
    description: "Use AI Course Finder, Career Predictor and Career Match to find your fit.",
  },
  {
    icon: BookOpen,
    title: "Receive Guidance",
    description: "Follow learning pathways, preparation material and verified resources.",
  },
  {
    icon: TrendingUp,
    title: "Track Your Progress",
    description: "Revisit your dashboard anytime to see progress, saves and recommendations.",
  },
]

// ---- Dashboard demonstrations (student / counsellor) ----
type DemoStep = {
  icon: React.ElementType
  title: string
  how: string
  where: string
  action?: ViewName | "login"
}

const STUDENT_DEMO_STEPS: DemoStep[] = [
  {
    icon: LogIn,
    title: "Log in",
    how: "Click Log in at the top right and enter your email and password. New here? Sign up takes under a minute.",
    where: "Header → Log in / Sign up",
    action: "login",
  },
  {
    icon: LayoutDashboard,
    title: "Open your dashboard",
    how: "After logging in, choose Dashboard from the profile menu (top right). It is your personal home base — saves, progress and recommendations.",
    where: "Profile menu → Dashboard",
    action: "dashboard",
  },
  {
    icon: Wrench,
    title: "Complete your academic profile",
    how: "Fill in your grade, school, marks, study plans, skills and interests. Every tool reads these answers — enter once, use everywhere.",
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
    title: "View your recommendations",
    how: "Results appear instantly in each tool. Save what you like — saved careers, courses and universities all collect on your dashboard.",
    where: "Dashboard → Saved items",
    action: "dashboard",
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

const COUNSELLOR_DEMO_STEPS: DemoStep[] = [
  {
    icon: LogIn,
    title: "Log in as a counsellor",
    how: "Counsellor accounts are activated by the platform admin. Sign in with the credentials from your activation email.",
    where: "Header → Log in",
    action: "login",
  },
  {
    icon: LayoutDashboard,
    title: "Open the counsellor dashboard",
    how: "After signing in, choose Counsellor Dashboard from the profile menu. Your students, follow-ups and referral link load in one view.",
    where: "Profile menu → Counsellor Dashboard",
    action: "counsellor",
  },
  {
    icon: Users,
    title: "View assigned students",
    how: "The dashboard opens with your assigned students — everyone who signed up with your referral link — plus their latest activity.",
    where: "Dashboard home → Assigned students",
    action: "counsellor",
  },
  {
    icon: GraduationCap,
    title: "Review academic profiles",
    how: "Click any student and open the Academic tab to see grade, school, marks, study plans, budget and preferences.",
    where: "Student → Academic tab",
    action: "counsellor",
  },
  {
    icon: Brain,
    title: "Understand assessment results",
    how: "The Tests & Reports tab shows each student's completed psychometric assessments, scores and career-fit signals.",
    where: "Student → Tests & Reports tab",
    action: "counsellor",
  },
  {
    icon: Compass,
    title: "Review recommendations",
    how: "The Career Journey tab collects the courses, careers and universities the student is exploring, with their top matches.",
    where: "Student → Career Journey tab",
    action: "counsellor",
  },
  {
    icon: MessageSquare,
    title: "Record counselling notes",
    how: "In the Notes tab, write session outcomes and next steps. Notes are private to you — students never see them.",
    where: "Student → Notes tab",
    action: "counsellor",
  },
  {
    icon: TrendingUp,
    title: "Track student progress",
    how: "The Progress tab shows onboarding status, assessments completed and overall momentum for every student.",
    where: "Student → Progress tab",
    action: "counsellor",
  },
  {
    icon: CalendarClock,
    title: "Manage follow-ups",
    how: "Set a follow-up date on any note. The Follow-up agenda on your dashboard home lists what is due — overdue first.",
    where: "Dashboard home → Follow-up agenda",
    action: "counsellor",
  },
]

function DashboardDemoSection({
  label,
  title,
  subtitle,
  footnote,
  steps,
  accent,
}: {
  label: string
  title: string
  subtitle: string
  footnote: string
  steps: DemoStep[]
  accent: "emerald" | "violet"
}) {
  const { setView, setAuthOpen } = useAppStore()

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

  const run = (step: DemoStep) => {
    if (!step.action) return
    if (step.action === "login") setAuthOpen(true, "login")
    else setView(step.action)
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.5 }}
        className="mb-10 text-center"
      >
        <Badge className={badgeCls}>
          {label}
        </Badge>
        <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-base text-muted-foreground">{subtitle}</p>
      </motion.div>

      <motion.div
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        variants={container}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {steps.map((step, idx) => {
          const Icon = step.icon
          return (
            <motion.div key={step.title} variants={fadeUp}>
              <Card className="card-hover flex h-full flex-col rounded-2xl p-5">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${chip}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Step {idx + 1}
                  </span>
                </div>
                <CardTitle className="mt-3 text-base">{step.title}</CardTitle>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{step.how}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    {step.where}
                  </span>
                  {step.action && (
                    <Button size="sm" className={btnCls} onClick={() => run(step)}>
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

      <p className="mt-6 text-center text-xs text-muted-foreground">{footnote}</p>
    </section>
  )
}

export function HomeView() {
  const { setView, setAuthOpen } = useAppStore()

  const { data: stats, isLoading: statsLoading } = useQuery<Stats>({
    queryKey: ["stats"],
    queryFn: async () => {
      const res = await fetch("/api/stats")
      if (!res.ok) throw new Error("Failed to load stats")
      return res.json()
    },
    staleTime: 5 * 60 * 1000,
  })

  const { data: countries } = useQuery<CountryCard[]>({
    queryKey: ["countries", "home"],
    queryFn: async () => {
      const res = await fetch("/api/countries")
      if (!res.ok) throw new Error("Failed to load countries")
      return res.json()
    },
    staleTime: 5 * 60 * 1000,
    meta: {
      onError: () => toast.error("Couldn't load popular destinations"),
    },
  })

  const statsCards = [
    { key: "countries", label: "Countries", icon: Globe2, value: stats?.countries, view: "abroad" as ViewName, tint: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
    { key: "courses", label: "Courses", icon: BookOpen, value: stats?.courses, view: "courses" as ViewName, tint: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
    { key: "universities", label: "Universities", icon: Building2, value: stats?.universities, view: "universities" as ViewName, tint: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
    { key: "exams", label: "Exams", icon: FileText, value: stats?.exams, view: "exams" as ViewName, tint: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
    { key: "scholarships", label: "Scholarships", icon: Award, value: stats?.scholarships, view: "scholarships" as ViewName, tint: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  ]

  const popularDestinations = (countries ?? []).slice(0, 6)

  return (
    <div className="flex flex-col">
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden">
        <div className="hero-grid absolute inset-0" aria-hidden />
        <div className="hero-blobs absolute inset-0" aria-hidden />
        <div
          className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background"
          aria-hidden
        />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 sm:pt-20 lg:px-8 lg:pb-24 lg:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <motion.div
              initial="hidden"
              animate="show"
              variants={container}
              className="flex flex-col gap-6"
            >
              <motion.div variants={fadeUp}>
                <Badge
                  className="gap-1.5 rounded-full border-0 bg-gradient-to-r from-[#00754a] to-[#0a84d8] px-3 py-1 text-xs text-white shadow-sm"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Your complete education & career companion
                </Badge>
              </motion.div>
              <motion.h1
                variants={fadeUp}
                className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl"
              >
                Your Complete Guide to Studying in{" "}
                <span className="gradient-text-rainbow">India & Abroad</span>
              </motion.h1>
              <motion.p
                variants={fadeUp}
                className="max-w-xl text-base text-muted-foreground sm:text-lg"
              >
                Discover countries, courses, universities, exams and
                scholarships — then match your path with scientifically
                designed psychometric assessments.
              </motion.p>
              <motion.div
                variants={fadeUp}
                className="flex flex-wrap gap-3"
              >
                <Button
                  size="lg"
                  className="btn-gradient h-11 border-0 px-6 text-sm text-white shadow-md"
                  onClick={() => setView("abroad")}
                >
                  <Globe2 className="h-4 w-4" />
                  Explore Countries
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 border-violet-500/40 px-6 text-sm text-violet-600 hover:bg-violet-500/10 hover:text-violet-700 dark:text-violet-300 dark:hover:bg-violet-500/15"
                  onClick={() => setView("recommendations")}
                >
                  <Compass className="h-4 w-4" />
                  Find Your Career Match
                </Button>
                {/* Join the 1% CTA */}
                <Button
                  size="lg"
                  className="h-11 gap-2 rounded-xl border-0 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-6 text-sm font-bold text-white shadow-lg transition-all hover:scale-105 hover:shadow-xl"
                  onClick={() => setView("join1")}
                >
                  <Trophy className="h-4 w-4" />
                  Join the 1%
                </Button>
              </motion.div>
              <motion.div
                variants={fadeUp}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm text-muted-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  Trusted guidance
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-sky-500" />
                  Built for students
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-violet-500" />
                  Career-first approach
                </span>
              </motion.div>
            </motion.div>

            {/* Floating stats / highlight card */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, ease: "easeOut", delay: 0.15 }}
              className="relative"
            >
              <div className="absolute -inset-4 rounded-3xl bg-primary/10 blur-2xl" aria-hidden />
              <Card className="relative gap-0 rounded-2xl border-primary/15 p-6 shadow-lg sm:p-8">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Platform overview
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      Everything in one place
                    </p>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                    <GraduationCap className="h-6 w-6" />
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4">
                  {statsCards.slice(0, 4).map((s) => {
                    const Icon = s.icon
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setView(s.view)}
                        aria-label={`Browse ${s.label}`}
                        className="group/tile rounded-xl border bg-card/60 p-4 text-left transition-all hover:border-primary/40 hover:bg-primary/5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        <div className="flex items-center justify-between">
                          <Icon className="h-5 w-5 text-primary" />
                          <ArrowUpRight className="h-4 w-4 text-muted-foreground/40 transition-all group-hover/tile:-translate-y-0.5 group-hover/tile:translate-x-0.5 group-hover/tile:text-primary" />
                        </div>
                        <div className="mt-2 flex items-end gap-1">
                          {statsLoading ? (
                            <Skeleton className="h-7 w-12" />
                          ) : (
                            <span className="text-2xl font-bold tracking-tight">
                              {s.value ?? 0}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {s.label}
                        </p>
                      </button>
                    )
                  })}
                </div>

                <div className="mt-6 flex items-center gap-3 rounded-xl bg-primary/5 p-4">
                  <Brain className="h-5 w-5 shrink-0 text-primary" />
                  <div className="text-sm text-muted-foreground">
                    Plus{" "}
                    <span className="font-semibold text-foreground">
                      psychometric assessments
                    </span>{" "}
                    to map your career path.
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="gradient-band">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mb-10 text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              How EduCompass works, in <span className="gradient-text-rainbow">four moves</span>
            </h2>
          </div>

          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            variants={container}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {STEPS.map((step, i) => {
              const Icon = step.icon
              return (
                <motion.div key={step.title} variants={fadeUp}>
                  <Card className="card-hover relative h-full gap-3 rounded-2xl p-5">
                    <div className={`absolute right-4 top-4 text-5xl font-black ${step.ring} opacity-10`}>
                      {i + 1}
                    </div>
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${step.tint}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="mt-2 text-lg">{step.title}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed">
                      {step.desc}
                    </CardDescription>
                  </Card>
                </motion.div>
              )
            })}
          </motion.div>

          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Ready when you are — start anywhere, finish ahead.
            </div>
            <Button size="lg" className="btn-gradient border-0 text-white shadow-md" onClick={() => setView("abroad")}>
              <Globe2 className="h-4 w-4" />
              Start exploring
            </Button>
          </div>
        </div>
      </section>

      {/* ---------- Feature cards ---------- */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-10 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
            What we offer
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            One platform, <span className="gradient-text">every step</span> of your journey
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            From picking a country to cracking an exam and funding your degree —
            EduCompass brings it all together.
          </p>
        </div>

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          variants={container}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {FEATURES.map((f) => {
            const Icon = f.icon
            return (
              <motion.div key={f.view} variants={fadeUp}>
                <Card
                  className="card-hover group relative h-full cursor-pointer overflow-hidden rounded-2xl"
                  onClick={() => setView(f.view)}
                >
                  {/* Colorful top gradient bar on hover */}
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${f.gradient} opacity-0 transition-opacity group-hover:opacity-100`} />
                  <CardHeader className="gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${f.gradient} text-white shadow-md`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-lg">{f.title}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed">
                      {f.desc}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                      Explore
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </motion.div>
      </section>

      {/* ---------- Popular destinations ---------- */}
      <section className="bg-muted/30">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                Popular destinations
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                Where <span className="gradient-text">students go</span>
              </h2>
              <p className="mt-3 max-w-2xl text-muted-foreground">
                Curated guidance for the most sought-after study destinations
                across the globe.
              </p>
            </div>
            <Button
              variant="outline"
              className="shrink-0"
              onClick={() => setView("abroad")}
            >
              View all countries
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          {!countries ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-40 rounded-2xl" />
              ))}
            </div>
          ) : (
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: "-60px" }}
              variants={container}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {popularDestinations.map((c) => (
                <motion.div key={c.id} variants={fadeUp}>
                  <Card
                    className="card-hover h-full cursor-pointer gap-0 rounded-2xl p-5"
                    onClick={() => setView("abroad", { code: c.code })}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CountryFlag code={c.code} name={c.name} size="xl" className="rounded-md shadow-sm" />
                        <div>
                          <CardTitle className="text-base">{c.name}</CardTitle>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            {c.region ?? "—"}
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {stats?.courseByCountry?.[c.id] ?? c.popularCourses?.length ?? 0} courses
                      </Badge>
                    </div>
                    <CardContent className="mt-4 px-0">
                      <div className="flex flex-wrap gap-1.5">
                        {(c.popularCourses ?? []).slice(0, 3).map((p) => (
                          <Badge
                            key={p}
                            variant="outline"
                            className="font-normal text-muted-foreground"
                          >
                            {p}
                          </Badge>
                        ))}
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                        Explore country
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </section>

      {/* ---------- Assessment CTA ---------- */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
        >
          <Card className="relative overflow-hidden rounded-3xl border-violet-500/20 bg-gradient-to-br from-emerald-500/10 via-violet-500/8 to-amber-500/10 p-6 sm:p-10">
            <div
              className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl"
              aria-hidden
            />
            <div className="relative flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md">
                  <Brain className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    Not sure which career fits you?
                  </h2>
                  <p className="mt-2 max-w-2xl text-muted-foreground">
                    Take our scientifically designed psychometric assessments —
                    covering interests, personality, and aptitude — and get a
                    detailed report with career recommendations. Premium,
                    evidence-based tests you can trust.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge className="gap-1 border-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <Sparkles className="h-3 w-3" /> RIASEC / Holland
                  </Badge>
                  <Badge className="gap-1 border-0 bg-violet-500/15 text-violet-700 dark:text-violet-300">
                    <Sparkles className="h-3 w-3" /> Big Five Personality
                  </Badge>
                  <Badge className="gap-1 border-0 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <Sparkles className="h-3 w-3" /> Aptitude & Direction
                  </Badge>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
                <Button
                  size="lg"
                  className="h-11 border-0 bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 text-white shadow-md hover:from-violet-600 hover:to-fuchsia-600"
                  onClick={() => setView("tests")}
                >
                  <Brain className="h-4 w-4" />
                  Take an Assessment
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 border-emerald-500/40 px-6 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
                  onClick={() => setView("recommendations")}
                >
                  <Compass className="h-4 w-4" />
                  Career Match
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>
      </section>

      {/* ---------- All Services Showcase ---------- */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="mb-10 text-center"
        >
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Everything You Need to Shape Your Future
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-muted-foreground">
            From choosing the right university to discovering your ideal career, EduCompass brings
            your complete education and career journey together in one place.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((svc, idx) => {
            const Icon = svc.icon
            return (
              <motion.div
                key={svc.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.3) }}
              >
                <Card
                  className={cn(
                    "group flex h-full flex-col transition-all hover:shadow-md",
                    svc.available
                      ? "hover:border-primary/30"
                      : "border-dashed bg-muted/30",
                  )}
                >
                  <CardHeader className="pb-3">
                    <div className="mb-2 flex items-start justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="h-5 w-5" />
                      </div>
                      {svc.available ? (
                        <Badge className="gap-1 border-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Available
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="gap-1">
                          <CalendarClock className="h-3 w-3" />
                          Coming Soon
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-base">{svc.title}</CardTitle>
                    <CardDescription className="text-xs">{svc.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between pt-0">
                    <ul className="space-y-1">
                      {svc.features.map((f) => (
                        <li key={f} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-primary/60" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    {svc.available && svc.view ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-3 -ml-2 self-start text-primary hover:text-primary"
                        onClick={() => setView(svc.view!)}
                      >
                        Explore <ArrowRight className="ml-1 h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Lock className="h-3 w-3" />
                        In development — check back soon
                      </p>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* ---------- How It Works ---------- */}
      <section className="border-y bg-muted/30">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5 }}
            className="mb-10 text-center"
          >
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              Student journey
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Your Journey with EduCompass
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground">
              Five simple steps — from discovery to progress tracking.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {HOW_IT_WORKS_STEPS.map((step, idx) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
                className="relative text-center"
              >
                {/* Connector line (desktop) */}
                {idx < HOW_IT_WORKS_STEPS.length - 1 && (
                  <div className="absolute left-[60%] top-8 hidden h-0.5 w-[80%] bg-gradient-to-r from-primary/30 to-transparent lg:block" />
                )}
                <div className="relative mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                  <step.icon className="h-7 w-7" />
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-background text-[10px] font-bold text-primary ring-2 ring-primary/20">
                    {idx + 1}
                  </span>
                </div>
                <h3 className="font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Student Dashboard Demonstration ---------- */}
      <DashboardDemoSection
        label="Student Dashboard"
        title="How to use your Student Dashboard"
        subtitle="Nine simple steps — from logging in to your printable portfolio. Every “Try it” button opens the real screen, so you can follow along as you read."
        footnote="No guesswork — each step shows exactly where to click. Guests can preview every tool before signing up."
        steps={STUDENT_DEMO_STEPS}
        accent="emerald"
      />

      {/* ---------- Counsellor Dashboard Demonstration ---------- */}
      <DashboardDemoSection
        label="Counsellor Dashboard"
        title="How to use your Counsellor Dashboard"
        subtitle="A separate walkthrough for counsellors — from signing in to tracking every student's progress and follow-ups."
        footnote="Counsellor accounts are activated by the platform administrator. Students control what they share with you."
        steps={COUNSELLOR_DEMO_STEPS}
        accent="violet"
      />

      {/* ---------- Vibrant final CTA banner ---------- */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="cta-gradient relative overflow-hidden rounded-3xl p-8 text-center text-white shadow-xl sm:p-14"
        >
          {/* Floating decorative shapes */}
          <div className="float-slow pointer-events-none absolute -left-8 top-6 h-24 w-24 rounded-2xl bg-white/15 backdrop-blur-sm" aria-hidden />
          <div className="float-slow-delay pointer-events-none absolute -right-6 bottom-8 h-20 w-20 rounded-full bg-white/15 backdrop-blur-sm" aria-hidden />
          <div className="float-slow pointer-events-none absolute right-16 top-10 h-12 w-12 rounded-lg bg-white/10" aria-hidden />
          <div className="relative flex flex-col items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <GraduationCap className="h-8 w-8 text-white" />
            </div>
            <h2 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
              Your future starts with one step
            </h2>
            <p className="max-w-xl text-base text-white/90 sm:text-lg">
              Join thousands of students exploring their path with EduCompass —
              countries, courses, careers, scholarships & more, all in one place.
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <Button
                size="lg"
                className="border-0 bg-white px-6 text-emerald-700 shadow-md hover:bg-white/90"
                onClick={() => setView("abroad")}
              >
                <Globe2 className="h-4 w-4" />
                Start Exploring
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/50 bg-white/10 px-6 text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
                onClick={() => setView("recommendations")}
              >
                <Compass className="h-4 w-4" />
                Find Your Match
              </Button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ---------- For Counsellors ---------- */}
      <section className="border-t bg-muted/30">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.4 }}
          >
            <Card className="overflow-hidden border-primary/20">
              <CardContent className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Users className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold sm:text-2xl">Are you a counsellor?</h2>
                    <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                      Get your own referral link, guide your students from one dashboard, and see
                      every student&apos;s journey at a glance — profiles, assessments,
                      recommendations, notes and follow-ups. Students control what they share.
                    </p>
                    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                      <li className="flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-primary" />
                        Assigned-student privacy
                      </li>
                      <li className="flex items-center gap-1.5">
                        <ClipboardCheck className="h-3.5 w-3.5 text-primary" />
                        Session notes & follow-ups
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Target className="h-3.5 w-3.5 text-primary" />
                        Assessment & recommendation review
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-stretch gap-2 sm:flex-row">
                  <Button
                    size="lg"
                    className="h-11 px-6"
                    onClick={() => setAuthOpen(true, "login")}
                  >
                    <UserCheck className="mr-2 h-4 w-4" />
                    Counsellor Login
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-11 px-6"
                    onClick={() => setAuthOpen(true, "signup")}
                  >
                    New here? Sign up
                  </Button>
                </div>
              </CardContent>
            </Card>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Counsellor accounts are activated by the platform administrator. After activation,
              sign in and open the Counsellor Dashboard from the profile menu to get your referral
              URL.
            </p>
          </motion.div>
        </div>
      </section>
    </div>
  )
}
