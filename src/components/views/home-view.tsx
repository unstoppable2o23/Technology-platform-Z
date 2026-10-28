"use client"

import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
import {
  Globe2,
  BookOpen,
  Building2,
  FileText,
  Award,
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
}[] = [
  {
    view: "abroad",
    title: "Study Abroad",
    desc: "Country-by-country guidance on visas, costs, intakes & post-study work.",
    icon: Globe2,
    tint: "bg-primary/10 text-primary",
  },
  {
    view: "courses",
    title: "Courses",
    desc: "Explore UG, PG, diploma & professional programs across fields.",
    icon: BookOpen,
    tint: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    view: "universities",
    title: "Universities",
    desc: "Browse top-ranked universities with admissions, fees & rankings.",
    icon: Building2,
    tint: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  },
  {
    view: "exams",
    title: "Entrance Exams",
    desc: "Patterns, syllabus, eligibility & dates for JEE, NEET, GRE, IELTS & more.",
    icon: FileText,
    tint: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    view: "scholarships",
    title: "Scholarships",
    desc: "Funding opportunities from governments, universities & private bodies.",
    icon: Award,
    tint: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  },
  {
    view: "tests",
    title: "Psychometric Assessments",
    desc: "Scientific career, personality & aptitude tests with detailed reports.",
    icon: Brain,
    tint: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:text-fuchsia-300",
  },
]

const STEPS = [
  {
    icon: Compass,
    title: "Explore",
    desc: "Browse countries, courses, universities, exams & scholarships in one place.",
  },
  {
    icon: Brain,
    title: "Assess",
    desc: "Take scientifically designed psychometric tests to discover your fit.",
  },
  {
    icon: ClipboardCheck,
    title: "Apply",
    desc: "Follow clear visa, document & admission checklists for each destination.",
  },
  {
    icon: Trophy,
    title: "Achieve",
    desc: "Track your journey, save favorites and reach your study & career goals.",
  },
]

export function HomeView() {
  const { setView } = useAppStore()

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
    { key: "countries", label: "Countries", icon: Globe2, value: stats?.countries },
    { key: "courses", label: "Courses", icon: BookOpen, value: stats?.courses },
    { key: "universities", label: "Universities", icon: Building2, value: stats?.universities },
    { key: "exams", label: "Exams", icon: FileText, value: stats?.exams },
    { key: "scholarships", label: "Scholarships", icon: Award, value: stats?.scholarships },
  ]

  const popularDestinations = (countries ?? []).slice(0, 6)

  return (
    <div className="flex flex-col">
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden">
        <div className="hero-grid absolute inset-0" aria-hidden />
        <div
          className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-background"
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
                  variant="secondary"
                  className="gap-1.5 rounded-full px-3 py-1 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  Your complete education & career companion
                </Badge>
              </motion.div>
              <motion.h1
                variants={fadeUp}
                className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl"
              >
                Your Complete Guide to Studying in{" "}
                <span className="gradient-text">India & Abroad</span>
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
                  className="h-11 px-6 text-sm"
                  onClick={() => setView("abroad")}
                >
                  <Globe2 className="h-4 w-4" />
                  Explore Countries
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 px-6 text-sm"
                  onClick={() => setView("recommendations")}
                >
                  <Compass className="h-4 w-4" />
                  Find Your Career Match
                </Button>
              </motion.div>
              <motion.div
                variants={fadeUp}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm text-muted-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  Trusted guidance
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-primary" />
                  Built for students
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-primary" />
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
                      <div
                        key={s.key}
                        className="rounded-xl border bg-card/60 p-4 transition-colors hover:border-primary/30"
                      >
                        <Icon className="h-5 w-5 text-primary" />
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
                      </div>
                    )
                  })}
                </div>

                <div className="mt-6 flex items-center gap-3 rounded-xl bg-primary/5 p-4">
                  <Brain className="h-5 w-5 shrink-0 text-primary" />
                  <div className="text-sm text-muted-foreground">
                    Plus{" "}
                    <span className="font-semibold text-foreground">
                      {statsLoading ? (
                        <Skeleton className="inline-block h-4 w-6 align-middle" />
                      ) : (
                        stats?.tests ?? 0
                      )}
                    </span>{" "}
                    psychometric assessments to map your career path.
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ---------- Stats band ---------- */}
      <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          variants={container}
          className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5"
        >
          {statsCards.map((s) => {
            const Icon = s.icon
            return (
              <motion.div key={s.key} variants={fadeUp}>
                <Card className="h-full gap-3 rounded-2xl p-4 sm:p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    {statsLoading ? (
                      <Skeleton className="h-8 w-12" />
                    ) : (
                      <span className="text-2xl font-bold tracking-tight sm:text-3xl">
                        {s.value ?? 0}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {s.label}
                  </p>
                </Card>
              </motion.div>
            )
          })}
        </motion.div>
      </section>

      {/* ---------- Feature cards ---------- */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mb-10 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">
            What we offer
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            One platform, every step of your journey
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
                  className="card-hover h-full cursor-pointer rounded-2xl"
                  onClick={() => setView(f.view)}
                >
                  <CardHeader className="gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${f.tint}`}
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
              <p className="text-sm font-semibold uppercase tracking-wide text-primary">
                Popular destinations
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                Where students go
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
          <Card className="relative overflow-hidden rounded-3xl border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6 sm:p-10">
            <div
              className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/15 blur-3xl"
              aria-hidden
            />
            <div className="relative flex flex-col items-start gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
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
                  <Badge variant="secondary" className="gap-1">
                    <Sparkles className="h-3 w-3" /> RIASEC / Holland
                  </Badge>
                  <Badge variant="secondary" className="gap-1">
                    <Sparkles className="h-3 w-3" /> Big Five Personality
                  </Badge>
                  <Badge variant="secondary" className="gap-1">
                    <Sparkles className="h-3 w-3" /> Aptitude & Direction
                  </Badge>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
                <Button
                  size="lg"
                  className="h-11 px-6"
                  onClick={() => setView("tests")}
                >
                  <Brain className="h-4 w-4" />
                  Take an Assessment
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-11 px-6"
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

      {/* ---------- How it works ---------- */}
      <section className="bg-muted/30">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mb-10 text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Your journey, in four steps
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
                  <Card className="relative h-full gap-3 rounded-2xl p-5">
                    <div className="absolute right-4 top-4 text-5xl font-black text-primary/10">
                      {i + 1}
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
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
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Ready when you are — start anywhere, finish ahead.
            </div>
            <Button size="lg" onClick={() => setView("abroad")}>
              <Globe2 className="h-4 w-4" />
              Start exploring
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
