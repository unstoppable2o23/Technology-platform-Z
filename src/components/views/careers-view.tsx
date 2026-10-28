"use client"

import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useAppStore } from "@/lib/store"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { motion } from "framer-motion"
import {
  Search,
  X,
  Briefcase,
  TrendingUp,
  Wallet,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  ArrowRight,
  Sparkles,
  BookOpen,
  Building2,
  FileText,
  Compass,
} from "lucide-react"

type CareerPathStage = {
  stage: "Entry" | "Mid" | "Senior"
  role: string
  description: string
}

type Career = {
  id: string
  name: string
  slug: string
  category: string
  icon: string | null
  summary: string
  description: string
  workNature: string
  keySkills: string[]
  educationPath: string[]
  careerPath: CareerPathStage[]
  avgSalary: string | null
  outlook: string | null
  relatedFields: string[]
  relatedExams: string[]
  pros: string[]
  cons: string[]
}

const CATEGORIES = [
  "Engineering & Technology",
  "IT & Software",
  "Business & Management",
  "Medicine & Health",
  "Science & Research",
  "Design & Creative",
  "Media & Communication",
  "Finance & Commerce",
  "Civil Services, Defence & Law",
  "Education & Social",
  "Aviation & Maritime",
  "Agriculture & Food",
  "Hospitality & Tourism",
  "Sports",
]

function CareerCardSkeleton() {
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <Skeleton className="h-9 w-9 rounded-lg" />
        <Skeleton className="mt-2 h-5 w-3/4" />
        <Skeleton className="mt-1 h-3 w-1/2" />
      </CardHeader>
      <CardContent className="space-y-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
      </CardContent>
    </Card>
  )
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Briefcase className="h-8 w-8" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">No careers found</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Try a different search term or category to explore more careers.
      </p>
      <Button variant="outline" className="mt-5" onClick={onReset}>
        <X className="mr-1 h-4 w-4" /> Clear filters
      </Button>
    </div>
  )
}

export function CareersView() {
  const setView = useAppStore((s) => s.setView)

  const [q, setQ] = useState("")
  const [debouncedQ, setDebouncedQ] = useState("")
  const [category, setCategory] = useState("all")
  const [selected, setSelected] = useState<Career | null>(null)

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300)
    return () => clearTimeout(t)
  }, [q])

  // Build query string
  const queryString = useMemo(() => {
    const p = new URLSearchParams()
    if (debouncedQ) p.set("q", debouncedQ)
    if (category && category !== "all") p.set("category", category)
    return p.toString()
  }, [debouncedQ, category])

  const { data: careers = [], isLoading, isError, refetch } = useQuery<Career[]>({
    queryKey: ["careers", queryString],
    queryFn: async () => {
      const r = await fetch(`/api/careers?${queryString}`)
      if (!r.ok) throw new Error("Failed to load careers")
      return r.json()
    },
  })

  const clearFilters = () => {
    setQ("")
    setCategory("all")
  }

  const hasFilters = q.trim() !== "" || category !== "all"

  // Group careers by category for display when no search/filter
  const grouped = useMemo(() => {
    if (hasFilters) return null
    const map: Record<string, Career[]> = {}
    for (const c of careers) {
      if (!map[c.category]) map[c.category] = []
      map[c.category].push(c)
    }
    return map
  }, [careers, hasFilters])

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Briefcase className="h-3.5 w-3.5" />
          Global Career Library
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="gradient-text">Explore 120+ Careers</span>
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Browse a comprehensive library of careers across 14 categories. Each
          career includes a roadmap, work nature, key skills, salary outlook,
          and links to relevant courses, universities, and entrance exams.
        </p>
      </header>

      {/* Filter bar */}
      <div className="sticky top-16 z-30 -mx-4 mb-8 px-4 sm:mx-0 sm:px-0">
        <Card className="rounded-2xl bg-card/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <CardContent className="gap-3 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search careers (e.g. data scientist, pilot, CA)..."
                  className="pl-9"
                  aria-label="Search careers"
                />
                {q && (
                  <button
                    onClick={() => setQ("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger
                  className="w-full lg:w-[260px]"
                  aria-label="Filter by category"
                >
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent className="max-h-80 scroll-thin">
                  <SelectItem value="all">All categories</SelectItem>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="shrink-0"
                >
                  <X className="mr-1 h-4 w-4" /> Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Result count */}
      <div className="mb-5">
        <p className="text-sm text-muted-foreground">
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
              Loading careers...
            </span>
          ) : isError ? (
            <span className="text-destructive">
              Failed to load.{" "}
              <button
                onClick={() => refetch()}
                className="underline hover:no-underline"
              >
                Retry
              </button>
            </span>
          ) : (
            <>
              <span className="font-semibold text-foreground">{careers.length}</span>{" "}
              career{careers.length === 1 ? "" : "s"} found
            </>
          )}
        </p>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <CareerCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <EmptyState onReset={clearFilters} />
      ) : careers.length === 0 ? (
        <EmptyState onReset={clearFilters} />
      ) : grouped ? (
        // Grouped by category (no filters)
        <div className="space-y-12">
          {Object.entries(grouped).map(([cat, items]) => (
            <section key={cat}>
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold tracking-tight">
                <span className="text-primary">{cat}</span>
                <Badge variant="secondary" className="ml-1">{items.length}</Badge>
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {items.map((c, idx) => (
                  <CareerCard
                    key={c.id}
                    career={c}
                    onClick={() => setSelected(c)}
                    delay={Math.min(idx * 0.02, 0.2)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        // Filtered flat grid
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {careers.map((c, idx) => (
            <CareerCard
              key={c.id}
              career={c}
              onClick={() => setSelected(c)}
              delay={Math.min(idx * 0.02, 0.25)}
            />
          ))}
        </div>
      )}

      {/* Career detail dialog */}
      <Dialog
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto scroll-thin sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Briefcase className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1 pr-8">
                    <Badge variant="secondary" className="bg-primary/10 text-primary">
                      {selected.category}
                    </Badge>
                    <DialogTitle className="mt-2 text-2xl leading-tight">
                      {selected.name}
                    </DialogTitle>
                    <DialogDescription className="mt-1">
                      {selected.summary}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5">
                {/* Description */}
                <section>
                  <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Overview
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {selected.description}
                  </p>
                </section>

                {/* Work nature */}
                <section>
                  <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Work Nature
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {selected.workNature}
                  </p>
                </section>

                {/* Salary + outlook quick facts */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {selected.avgSalary && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Wallet className="h-3.5 w-3.5" /> Salary Range
                      </div>
                      <p className="mt-1 text-sm font-semibold">{selected.avgSalary}</p>
                    </div>
                  )}
                  {selected.outlook && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <TrendingUp className="h-3.5 w-3.5" /> Outlook
                      </div>
                      <p className="mt-1 text-sm font-semibold">{selected.outlook}</p>
                    </div>
                  )}
                </div>

                {/* Key skills */}
                {selected.keySkills.length > 0 && (
                  <section>
                    <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Key Skills
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {selected.keySkills.map((s, i) => (
                        <Badge key={i} variant="secondary" className="bg-primary/10 text-primary">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </section>
                )}

                {/* Education path */}
                {selected.educationPath.length > 0 && (
                  <section>
                    <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      <GraduationCap className="h-3.5 w-3.5" /> Education Path
                    </h3>
                    <ol className="relative space-y-3 border-l border-border pl-6">
                      {selected.educationPath.map((step, i) => (
                        <li key={i} className="relative">
                          <span className="absolute -left-[27px] flex h-4 w-4 items-center justify-center rounded-full border-2 border-primary bg-background text-[10px] font-bold text-primary">
                            {i + 1}
                          </span>
                          <p className="text-sm leading-relaxed text-foreground/90">{step}</p>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                {/* Career path / roadmap */}
                {selected.careerPath.length > 0 && (
                  <section>
                    <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      <Compass className="h-3.5 w-3.5" /> Career Roadmap
                    </h3>
                    <div className="space-y-3">
                      {selected.careerPath.map((stage, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-border bg-muted/30 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-primary">
                              {stage.stage}
                            </p>
                            <Badge variant="outline">{stage.role}</Badge>
                          </div>
                          <p className="mt-1 text-sm leading-relaxed text-foreground/80">
                            {stage.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Pros & cons */}
                {(selected.pros.length > 0 || selected.cons.length > 0) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {selected.pros.length > 0 && (
                      <section>
                        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-emerald-600">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Pros
                        </h3>
                        <ul className="space-y-1.5">
                          {selected.pros.map((p, i) => (
                            <li key={i} className="flex items-start gap-1.5 text-sm text-foreground/90">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                              {p}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    {selected.cons.length > 0 && (
                      <section>
                        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-rose-600">
                          <AlertCircle className="h-3.5 w-3.5" /> Cons
                        </h3>
                        <ul className="space-y-1.5">
                          {selected.cons.map((c, i) => (
                            <li key={i} className="flex items-start gap-1.5 text-sm text-foreground/90">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                              {c}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                  </div>
                )}

                {/* Related fields + exams */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {selected.relatedFields.length > 0 && (
                    <section>
                      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                        <BookOpen className="h-3.5 w-3.5" /> Related Fields
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {selected.relatedFields.map((f, i) => (
                          <Badge key={i} variant="outline">{f}</Badge>
                        ))}
                      </div>
                    </section>
                  )}
                  {selected.relatedExams.length > 0 && (
                    <section>
                      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                        <FileText className="h-3.5 w-3.5" /> Related Exams
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {selected.relatedExams.map((e, i) => (
                          <Badge key={i} variant="outline">{e}</Badge>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </div>

              <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    const firstField = selected.relatedFields[0]
                    setSelected(null)
                    setView("exams")
                  }}
                >
                  <FileText className="mr-1 h-4 w-4" /> Related Exams
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
                <Button
                  onClick={() => {
                    const firstField = selected.relatedFields[0]
                    setSelected(null)
                    setView("universities", { field: firstField })
                  }}
                >
                  <Building2 className="mr-1 h-4 w-4" /> Universities for this field
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Helper note */}
      <div className="mt-12 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Tip:</span> Not sure
          which career fits you? Take a{" "}
          <button
            onClick={() => setView("tests")}
            className="font-medium text-primary underline hover:no-underline"
          >
            psychometric assessment
          </button>{" "}
          to discover careers aligned with your interests and aptitude, or use{" "}
          <button
            onClick={() => setView("recommendations")}
            className="font-medium text-primary underline hover:no-underline"
          >
            Career Match
          </button>{" "}
          for personalised recommendations.
        </p>
      </div>
    </div>
  )
}

function CareerCard({
  career,
  onClick,
  delay,
}: {
  career: Career
  onClick: () => void
  delay: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay }}
    >
      <Card
        className="card-hover group h-full cursor-pointer rounded-2xl"
        onClick={onClick}
      >
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Briefcase className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base leading-snug">
                {career.name}
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs">
                {career.category}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {career.summary}
          </p>
          {career.keySkills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {career.keySkills.slice(0, 3).map((s, i) => (
                <Badge
                  key={i}
                  variant="secondary"
                  className="bg-primary/10 text-primary"
                >
                  {s}
                </Badge>
              ))}
              {career.keySkills.length > 3 && (
                <Badge variant="outline">+{career.keySkills.length - 3}</Badge>
              )}
            </div>
          )}
          {career.avgSalary && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Wallet className="h-3.5 w-3.5" />
              <span className="line-clamp-1">{career.avgSalary}</span>
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
