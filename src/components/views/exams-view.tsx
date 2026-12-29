"use client"

import { useState, useEffect, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { motion } from "framer-motion"
import {
  FileText,
  Building2,
  Calendar,
  Clock,
  Award,
  ExternalLink,
  BookOpen,
  ListChecks,
  GraduationCap,
  Search,
  RotateCcw,
  Globe,
  Target,
  Sparkles,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { useStudentProfile } from "@/hooks/use-student-profile"
import { examMatch } from "@/lib/profile-signals"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type ImportantDate = { event: string; date: string }

type Exam = {
  id: string
  name: string
  category: string
  conductingBody: string | null
  description: string
  eligibility: string
  examPattern: string
  syllabus: string | null
  applicationProcess: string
  frequency: string | null
  officialWebsite: string | null
  importantDates: ImportantDate[]
  preparationTips: string | null
  avgDifficulty: string | null
}

const CATEGORIES = [
  "All",
  "Engineering",
  "Medical",
  "Management",
  "Language",
  "Aptitude",
  "Language/Aptitude",
] as const

function difficultyClass(d: string | null | undefined): string {
  if (d === "Hard") return "bg-destructive/10 text-destructive border-destructive/20"
  if (d === "Moderate")
    return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
  if (d === "Easy")
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
  return ""
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="size-4 text-primary" />
        {title}
      </div>
      <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
        {children}
      </div>
    </div>
  )
}

function ExamSkeletonCard() {
  return (
    <Card className="rounded-2xl">
      <CardContent className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-10 w-full" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-24" />
        </div>
      </CardContent>
    </Card>
  )
}

export function ExamsView() {
  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [category, setCategory] = useState<string>("All")
  const [selected, setSelected] = useState<Exam | null>(null)

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ---
  // Exams the student explicitly planned (onboarding) surface first with a
  // "Your planned exam" badge; category-aligned exams follow. Applies only
  // while no filter/search is active so it never fights the user's intent.
  const { profile, signals } = useStudentProfile()
  const hasExamSignals =
    !!profile && (signals.examNames.length > 0 || signals.examCategories.length > 0)
  const personalizing = hasExamSignals && category === "All" && !q

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setQ(qInput.trim()), 300)
    return () => clearTimeout(t)
  }, [qInput])

  const { data, isLoading, isError, refetch, isFetching } = useQuery<Exam[]>({
    queryKey: ["exams", { q, category }],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (q) params.set("q", q)
      if (category && category !== "All") params.set("category", category)
      const res = await fetch(`/api/exams?${params.toString()}`)
      if (!res.ok) throw new Error("Failed to load exams")
      return res.json()
    },
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  })

  useEffect(() => {
    if (isError) toast.error("Failed to load exams. Please retry.")
  }, [isError])

  const exams = data ?? []
  // Order planned exams first, then category-recommended, then the rest.
  const orderedExams = useMemo(() => {
    if (!personalizing) return exams
    const rank = (e: Exam) => {
      const m = examMatch(e, signals)
      return m === "planned" ? 0 : m === "recommended" ? 1 : 2
    }
    return [...exams]
      .map((e, i) => ({ e, i, r: rank(e) }))
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map((x) => x.e)
  }, [exams, personalizing, signals])
  const resetFilters = () => {
    setQInput("")
    setCategory("All")
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      {/* Header */}
      <header className="mb-8 space-y-3">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
          <FileText className="size-3.5" />
          EXAMS &amp; TESTS
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Entrance Exams &amp; <span className="gradient-text">Competitive Tests</span>
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          A curated library of Indian and international entrance, aptitude, and
          language proficiency exams — from JEE, NEET, CAT, and GATE to GRE,
          GMAT, IELTS, TOEFL, and SAT. Explore eligibility, patterns, syllabus,
          important dates, and proven preparation strategies.
        </p>
      </header>

      {/* Personalised banner */}
      {personalizing && (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <span className="font-medium">Personalised from your profile:</span>{" "}
            {signals.examNames.length > 0
              ? `your planned exams (${signals.examNames.join(", ")}) are shown first.`
              : `exams matching your ${signals.educationLevelLabel || "background"} are highlighted first.`}
          </div>
        </div>
      )}

      {/* Filter bar */}
      <Card className="mb-8 rounded-2xl">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Search exams by name or description..."
                className="pl-9"
                aria-label="Search exams"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full sm:w-[220px]" aria-label="Filter by category">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c === "All" ? "All Categories" : c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={resetFilters}
              className="w-full sm:w-auto"
            >
              <RotateCcw className="size-4" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results meta */}
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {isLoading ? (
            "Loading exams..."
          ) : (
            <>
              Showing <span className="font-semibold text-foreground">{exams.length}</span>{" "}
              {exams.length === 1 ? "exam" : "exams"}
              {category !== "All" && (
                <>
                  {" "}in <span className="font-semibold text-foreground">{category}</span>
                </>
              )}
              {q && (
                <>
                  {" "}matching <span className="font-semibold text-foreground">“{q}”</span>
                </>
              )}
            </>
          )}
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RotateCcw className={cn("size-4", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ExamSkeletonCard key={i} />
          ))}
        </div>
      ) : exams.length === 0 ? (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="rounded-full bg-muted p-4">
              <Search className="size-6 text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-base font-semibold">No exams found</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Try adjusting your search or category filter.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={resetFilters}>
              <RotateCcw className="size-4" />
              Clear filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {orderedExams.map((exam, idx) => (
            <motion.div
              key={exam.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.3) }}
            >
              <Card
                className="card-hover h-full cursor-pointer rounded-2xl"
                onClick={() => setSelected(exam)}
                tabIndex={0}
                role="button"
                aria-label={`View details for ${exam.name}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    setSelected(exam)
                  }
                }}
              >
                <CardContent className="flex h-full flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="secondary" className="rounded-full">
                      {exam.category}
                    </Badge>
                    {personalizing && examMatch(exam, signals) === "planned" ? (
                      <Badge className="rounded-full font-medium">
                        <Sparkles className="size-3" />
                        Your planned exam
                      </Badge>
                    ) : personalizing && examMatch(exam, signals) === "recommended" ? (
                      <Badge variant="outline" className="rounded-full font-medium border-primary/40 text-primary">
                        <Target className="size-3" />
                        Recommended for you
                      </Badge>
                    ) : (
                      exam.avgDifficulty && (
                        <Badge
                          variant="outline"
                          className={cn("rounded-full font-medium", difficultyClass(exam.avgDifficulty))}
                        >
                          <Target className="size-3" />
                          {exam.avgDifficulty}
                        </Badge>
                      )
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold leading-snug text-foreground">
                      {exam.name}
                    </h3>
                    {exam.conductingBody && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Building2 className="size-3.5" />
                        {exam.conductingBody}
                      </p>
                    )}
                  </div>

                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {exam.description}
                  </p>

                  <div className="mt-auto flex items-center justify-between pt-2">
                    {exam.frequency ? (
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="size-3.5" />
                        {exam.frequency}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="text-sm font-medium text-primary">
                      View details →
                    </span>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {/* Detail dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto scroll-thin p-0 sm:max-w-3xl">
          {selected && <ExamDetail exam={selected} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ExamDetail({ exam }: { exam: Exam }) {
  return (
    <div>
      {/* Hero header */}
      <div className="border-b bg-gradient-to-br from-primary/5 via-transparent to-chart-2/5 p-6">
        <DialogHeader className="gap-3 p-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="rounded-full">
              {exam.category}
            </Badge>
            {exam.avgDifficulty && (
              <Badge
                variant="outline"
                className={cn("rounded-full font-medium", difficultyClass(exam.avgDifficulty))}
              >
                <Target className="size-3" />
                {exam.avgDifficulty}
              </Badge>
            )}
          </div>
          <DialogTitle className="text-2xl font-bold tracking-tight">
            {exam.name}
          </DialogTitle>
          {exam.conductingBody && (
            <DialogDescription className="flex items-center gap-1.5 text-sm">
              <Building2 className="size-4" />
              Conducted by {exam.conductingBody}
            </DialogDescription>
          )}
        </DialogHeader>

        {/* Quick facts */}
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          {exam.frequency && (
            <div className="flex items-center gap-1.5 rounded-lg border bg-background/60 px-3 py-1.5">
              <Clock className="size-3.5 text-primary" />
              <span className="font-medium">{exam.frequency}</span>
            </div>
          )}
          {exam.officialWebsite && (
            <Button asChild size="sm" className="h-8">
              <a
                href={exam.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="size-3.5" />
                Official Website
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="p-6 pt-4">
        <Tabs defaultValue="overview" className="gap-4">
          <TabsList className="scroll-thin h-auto w-full overflow-x-auto">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="eligibility">Eligibility</TabsTrigger>
            <TabsTrigger value="pattern">Pattern</TabsTrigger>
            <TabsTrigger value="dates">Dates</TabsTrigger>
            <TabsTrigger value="prep">Preparation</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-5">
            <Section icon={FileText} title="About">
              {exam.description}
            </Section>
            {exam.syllabus && (
              <Section icon={BookOpen} title="Syllabus">
                {exam.syllabus}
              </Section>
            )}
            <Section icon={ListChecks} title="Application Process">
              {exam.applicationProcess}
            </Section>
          </TabsContent>

          <TabsContent value="eligibility" className="space-y-5">
            <Section icon={GraduationCap} title="Eligibility Criteria">
              {exam.eligibility}
            </Section>
          </TabsContent>

          <TabsContent value="pattern" className="space-y-5">
            <Section icon={Target} title="Exam Pattern">
              {exam.examPattern}
            </Section>
          </TabsContent>

          <TabsContent value="dates" className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Calendar className="size-4 text-primary" />
              Important Dates
            </div>
            {exam.importantDates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No important dates listed. Visit the official website for the
                latest schedule.
              </p>
            ) : (
              <ol className="relative space-y-3 border-l border-border pl-5">
                {exam.importantDates.map((d, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[26px] top-1.5 size-3 rounded-full border-2 border-primary bg-background" />
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="text-sm font-medium text-foreground">
                        {d.event}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {d.date}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </TabsContent>

          <TabsContent value="prep" className="space-y-5">
            <Section icon={Sparkles} title="Preparation Tips">
              {exam.preparationTips ?? "No preparation tips available."}
            </Section>
            {exam.officialWebsite && (
              <Button asChild variant="outline" size="sm">
                <a
                  href={exam.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Globe className="size-4" />
                  Visit official website
                </a>
              </Button>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
