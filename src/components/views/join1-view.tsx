"use client"

import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
import {
  Trophy,
  GraduationCap,
  Globe2,
  CheckCircle2,
  ArrowRight,
  Award,
  FileText,
  Languages,
  PenLine,
  Users2,
  Sparkles,
  CalendarClock,
  TrendingUp,
} from "lucide-react"
import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { CountryFlag } from "@/components/country-flag"
import { UniversityLogo } from "@/components/university-logo"

type Uni = {
  id: string
  name: string
  qsRanking: number | null
  city: string | null
  website: string | null
  tuitionFeeRange: string | null
  acceptanceRate: string | null
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
}

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
}

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
}

const ADMISSION_STEPS = [
  {
    icon: GraduationCap,
    title: "Academic Excellence (GPA)",
    desc: "Maintain a top-tier GPA (3.7+/4.0 or 85%+). Top universities expect consistently outstanding academic records across all years of schooling.",
    detail: "Target: 3.8+ GPA / 90%+ in your board exams",
    color: "from-emerald-500 to-teal-500",
  },
  {
    icon: FileText,
    title: "Standardized Tests (SAT / GRE / GMAT)",
    desc: "Score in the top percentile on the relevant standardized test. For undergrad: SAT (1500+) or ACT (33+). For graduate: GRE (320+) or GMAT (720+).",
    detail: "Target: SAT 1530+ / GRE 325+ / GMAT 730+",
    color: "from-sky-500 to-cyan-500",
  },
  {
    icon: Languages,
    title: "English Proficiency (IELTS / TOEFL)",
    desc: "Demonstrate exceptional English skills. IELTS 7.5+ (no band below 7.0) or TOEFL iBT 105+. Some universities also accept PTE Academic (73+) or Duolingo (130+).",
    detail: "Target: IELTS 7.5+ / TOEFL 105+",
    color: "from-violet-500 to-purple-500",
  },
  {
    icon: PenLine,
    title: "Statement of Purpose (SOP) & Essays",
    desc: "Write compelling, authentic essays that showcase your unique story, academic passions, leadership, and fit with the university. This is often the deciding factor.",
    detail: "Spend 4-6 weeks crafting each essay; get expert feedback",
    color: "from-amber-500 to-orange-500",
  },
  {
    icon: Users2,
    title: "Letters of Recommendation (LORs)",
    desc: "Secure 2-3 strong letters from teachers, professors, or supervisors who know you well and can speak to your academic abilities, character, and achievements.",
    detail: "Choose recommenders who know you deeply; brief them early",
    color: "from-rose-500 to-pink-500",
  },
  {
    icon: Sparkles,
    title: "Extracurriculars & Achievements",
    desc: "Showcase meaningful extracurricular activities: research projects, internships, competitions (Olympiads, hackathons), leadership roles, community service, or entrepreneurial ventures.",
    detail: "Quality over quantity — show depth and impact",
    color: "from-fuchsia-500 to-pink-500",
  },
  {
    icon: CalendarClock,
    title: "Application Deadlines & Submission",
    desc: "Track and meet all deadlines precisely. Most top universities have Early Action/Early Decision (Oct-Nov) and Regular Decision (Dec-Jan) rounds. Submit 2 weeks before the deadline.",
    detail: "Early: Oct-Nov | Regular: Dec-Jan | Submit early!",
    color: "from-teal-500 to-emerald-500",
  },
]

export function Join1View() {
  const setView = useAppStore((s) => s.setView)

  const { data: universities, isLoading } = useQuery<Uni[]>({
    queryKey: ["universities", "top-qs"],
    queryFn: async () => {
      const res = await fetch("/api/universities?sort=ranking&limit=50")
      if (!res.ok) throw new Error("Failed to load universities")
      const data = await res.json()
      return (data.items || []).filter((u: Uni) => u.qsRanking && u.qsRanking <= 30)
    },
    staleTime: 5 * 60 * 1000,
  })

  return (
    <div className="flex flex-col">
      {/* ===== Hero ===== */}
      <section className="relative overflow-hidden">
        <div className="hero-blobs absolute inset-0" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 sm:pt-16 lg:px-8 lg:pb-14 lg:pt-20">
          <motion.div initial="hidden" animate="show" variants={container} className="flex flex-col items-center text-center">
            <motion.div variants={fadeUp}>
              <Badge className="gap-1.5 rounded-full border-0 bg-gradient-to-r from-[#00754a] to-[#0a84d8] px-3 py-1 text-xs text-white shadow-sm">
                <Trophy className="h-3.5 w-3.5" />
                Top 1% — QS World Rankings 2025
              </Badge>
            </motion.div>
            <motion.h1 variants={fadeUp} className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Join the <span className="gradient-text-rainbow">1%</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Your roadmap to the world's most prestigious universities — the top 1% of QS-ranked institutions. Explore the elite list and follow a proven, step-by-step admission guide to get there.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                size="lg"
                className="btn-gradient h-12 border-0 px-8 text-base text-white shadow-lg"
                onClick={() => {
                  document.getElementById("top-unis")?.scrollIntoView({ behavior: "smooth" })
                }}
              >
                <Trophy className="h-5 w-5" />
                View Top Universities
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-12 border-violet-500/40 px-8 text-base text-violet-600 hover:bg-violet-500/10 dark:text-violet-300"
                onClick={() => {
                  document.getElementById("admission-guide")?.scrollIntoView({ behavior: "smooth" })
                }}
              >
                <GraduationCap className="h-5 w-5" />
                Admission Guide
              </Button>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ===== Section 1: Top 1% QS Universities ===== */}
      <section id="top-unis" className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">
            QS World Rankings
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Top 1% <span className="gradient-text">Universities</span>
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            These are the world's most prestigious institutions — ranked in the top 30 globally by QS.
            Admission is highly competitive but not impossible with the right preparation.
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-2xl" />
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
            {universities?.map((uni, idx) => (
              <motion.div key={uni.id} variants={fadeUp}>
                <Card
                  className="card-hover group relative h-full cursor-pointer overflow-hidden rounded-2xl"
                  onClick={() => setView("universities")}
                >
                  {/* Rank gradient bar */}
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 opacity-80" />
                  <CardHeader>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <UniversityLogo name={uni.name} website={uni.website} size="md" />
                        <div className="min-w-0 flex-1">
                          <CardTitle className="line-clamp-2 text-base leading-snug">
                            {uni.name}
                          </CardTitle>
                          <CardDescription className="mt-1 flex items-center gap-1">
                            {uni.country && (
                              <CountryFlag code={uni.country.code} name={uni.country.name} size="xs" />
                            )}
                            <span className="truncate">
                              {uni.city ? `${uni.city}, ` : ""}{uni.country?.name ?? ""}
                            </span>
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md">
                        <span className="text-lg font-black">#{uni.qsRanking}</span>
                      </div>
                      <div className="flex-1 space-y-1">
                        {uni.acceptanceRate && (
                          <div className="flex items-center gap-1.5 text-xs">
                            <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-muted-foreground">Acceptance:</span>
                            <span className="font-semibold text-foreground">{uni.acceptanceRate}</span>
                          </div>
                        )}
                        {uni.tuitionFeeRange && (
                          <div className="flex items-center gap-1.5 text-xs">
                            <Award className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-muted-foreground">Tuition:</span>
                            <span className="truncate font-medium text-foreground">{uni.tuitionFeeRange}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-medium text-muted-foreground">
                        QS World Rank
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-xs"
                        onClick={(e) => {
                          e.stopPropagation()
                          setView("universities")
                        }}
                      >
                        Explore
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>

      {/* ===== Section 2: Step-by-Step Admission Guide ===== */}
      <section id="admission-guide" className="bg-muted/30">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="mb-10 text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              Admission Roadmap
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Your <span className="gradient-text-rainbow">Step-by-Step</span> Guide
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
              Getting into the top 1% requires strategic preparation. Follow these 7 essential steps —
              start early (12-18 months before your target intake).
            </p>
          </div>

          {/* Timeline */}
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            variants={container}
            className="relative mx-auto max-w-3xl"
          >
            {/* Vertical line */}
            <div className="absolute left-6 top-0 h-full w-0.5 bg-gradient-to-b from-emerald-500 via-violet-500 to-amber-500 sm:left-8" />

            <div className="space-y-6">
              {ADMISSION_STEPS.map((step, i) => {
                const Icon = step.icon
                return (
                  <motion.div key={i} variants={fadeUp} className="relative pl-16 sm:pl-24">
                    {/* Step number circle */}
                    <div className={`absolute left-0 top-0 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br ${step.color} text-white shadow-lg sm:h-16 sm:w-16`}>
                      <Icon className="h-5 w-5 sm:h-7 sm:w-7" />
                    </div>

                    {/* Step content */}
                    <Card className="card-hover rounded-2xl">
                      <CardHeader className="gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                            {i + 1}
                          </span>
                          <CardTitle className="text-base sm:text-lg">{step.title}</CardTitle>
                        </div>
                        <CardDescription className="text-sm leading-relaxed">
                          {step.desc}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                          <span className="text-sm font-medium text-primary">{step.detail}</span>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
          </motion.div>

          {/* CTA at the bottom */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mt-12 flex flex-col items-center gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center sm:p-8"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#00754a] to-[#0a84d8] text-white shadow-md">
              <Globe2 className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-bold sm:text-2xl">
              Ready to start your journey?
            </h3>
            <p className="max-w-md text-sm text-muted-foreground">
              Explore universities, take mock tests, find scholarships, and get personalized career recommendations — all in one place.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                size="lg"
                className="btn-gradient border-0 text-white shadow-md"
                onClick={() => setView("universities")}
              >
                <GraduationCap className="h-4 w-4" />
                Explore Universities
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => setView("mocktests")}
              >
                <FileText className="h-4 w-4" />
                Take a Mock Test
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => setView("recommendations")}
              >
                <Sparkles className="h-4 w-4" />
                Career Match
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  )
}
