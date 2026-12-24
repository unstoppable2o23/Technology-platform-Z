"use client"

import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useAppStore } from "@/lib/store"
import {
  CAREER_CATEGORIES,
  CAREER_MOTIVATIONS,
  categoryLabel,
  resolveCareerCategory,
  type CareerCategoryId,
} from "@/lib/career-categories"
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
  Route,
  Wand2,
  Target,
  Check,
  Loader2,
  ChevronDown,
  ChevronUp,
  Code2,
  Brain,
  Cog,
  Stethoscope,
  Palette,
  Scale,
  Landmark,
  FlaskConical,
  Sprout,
  Newspaper,
  UtensilsCrossed,
  Megaphone,
  Leaf,
  Trophy,
  Plane,
  type LucideIcon,
} from "lucide-react"

type CareerStage = {
  stage: string
  role?: string
  description?: string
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
  careerPath: CareerStage[]
  avgSalary: string | null
  outlook: string | null
  relatedFields: string[]
  relatedExams: string[]
  pros: string[]
  cons: string[]
}

type Prediction = {
  career: {
    id: string
    name: string
    slug: string
    summary: string
    keySkills: string[]
  }
  score: number
  reasons: string[]
}

type CourseLink = {
  course: {
    id: string
    title: string
    level: string
    field: string | null
    duration: string | null
    avgFees: string | null
  }
  relevance: number
  reason: string
  pathwayNote?: string
}

type CourseMapResponse = {
  career: { id: string; name: string; slug: string; category: string }
  courses: CourseLink[]
  totalCoursesConsidered: number
}

type CareerGroup = {
  id: string
  label: string
  blurb: string
  icon: string
  items: Career[]
}

/** Lucide icon components keyed by the icon names in CAREER_CATEGORIES. */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Code2,
  Brain,
  Cog,
  Stethoscope,
  Briefcase,
  Palette,
  GraduationCap,
  Scale,
  Landmark,
  FlaskConical,
  Sprout,
  Newspaper,
  UtensilsCrossed,
  Megaphone,
  Building2,
  Leaf,
  Trophy,
  Plane,
}

function CategoryIcon({
  iconName,
  className,
}: {
  iconName: string
  className?: string
}) {
  const Icon = CATEGORY_ICONS[iconName] ?? Briefcase
  return <Icon className={className} aria-hidden="true" />
}

// Course levels as stored in the course database, in display order.
const LEVEL_ORDER = ["UG", "PG", "DIPLOMA", "DOCTORAL", "PROFESSIONAL"]
const LEVEL_LABELS: Record<string, string> = {
  UG: "Undergraduate (UG)",
  PG: "Postgraduate (PG)",
  DIPLOMA: "Diploma",
  DOCTORAL: "Doctoral",
  PROFESSIONAL: "Professional & Certificate",
}

function levelLabel(level: string): string {
  const key = (level || "").toUpperCase()
  return LEVEL_LABELS[key] ?? level
}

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
  const session = useAppStore((s) => s.session)

  const [q, setQ] = useState("")
  const [debouncedQ, setDebouncedQ] = useState("")
  const [categoryId, setCategoryId] = useState<string>("all")
  const [selected, setSelected] = useState<Career | null>(null)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [groupsInitialised, setGroupsInitialised] = useState(false)

  // Custom career path explorer
  const [customOpen, setCustomOpen] = useState(false)
  const [customGoal, setCustomGoal] = useState("")
  const [predicting, setPredicting] = useState(false)
  const [predictions, setPredictions] = useState<Prediction[] | null>(null)

  // Motivation picker (detail dialog)
  const [motivations, setMotivations] = useState<string[]>([])

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300)
    return () => clearTimeout(t)
  }, [q])

  // Full published library — category/search filtering happens client-side
  // so every career can be grouped by its RESOLVED canonical category.
  const {
    data: careers = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<Career[]>({
    queryKey: ["careers"],
    queryFn: async () => {
      const r = await fetch("/api/careers")
      if (!r.ok) throw new Error("Failed to load careers")
      return r.json()
    },
  })

  const hasFilters = debouncedQ.trim() !== "" || categoryId !== "all"

  const clearFilters = () => {
    setQ("")
    setCategoryId("all")
  }

  // Client-side filtering: search across name/summary/category and match
  // each career's resolved canonical category id.
  const filtered = useMemo(() => {
    const term = debouncedQ.trim().toLowerCase()
    return careers.filter((c) => {
      if (
        categoryId !== "all" &&
        resolveCareerCategory(c.category, c.name) !== categoryId
      ) {
        return false
      }
      if (!term) return true
      return (
        c.name.toLowerCase().includes(term) ||
        c.summary.toLowerCase().includes(term) ||
        c.category.toLowerCase().includes(term)
      )
    })
  }, [careers, debouncedQ, categoryId])

  // Group careers by RESOLVED canonical category (18 fixed ids, in order,
  // empty groups omitted; unmappable careers fall into an "Other" bucket).
  const groups = useMemo<CareerGroup[] | null>(() => {
    if (hasFilters) return null
    const buckets = new Map<string, Career[]>()
    const other: Career[] = []
    for (const c of careers) {
      const id = resolveCareerCategory(c.category, c.name)
      if (!id) {
        other.push(c)
        continue
      }
      const arr = buckets.get(id)
      if (arr) arr.push(c)
      else buckets.set(id, [c])
    }
    const result: CareerGroup[] = CAREER_CATEGORIES.filter(
      (cat) => buckets.has(cat.id),
    ).map((cat) => ({
      id: cat.id,
      label: cat.label,
      blurb: cat.blurb,
      icon: cat.icon,
      items: buckets.get(cat.id) as Career[],
    }))
    if (other.length > 0) {
      result.push({
        id: "other",
        label: "Other",
        blurb: "Careers that do not fit a standard category.",
        icon: "Briefcase",
        items: other,
      })
    }
    return result
  }, [careers, hasFilters])

  // Default: expand the first 4 non-empty category groups.
  useEffect(() => {
    if (isLoading || groupsInitialised || !groups) return
    const first4 = new Set(groups.slice(0, 4).map((g) => g.id))
    setExpandedGroups(first4)
    setGroupsInitialised(true)
  }, [isLoading, groupsInitialised, groups])

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const nonEmptyCount = groups?.length ?? 0
  const allExpanded =
    groups !== null &&
    nonEmptyCount > 0 &&
    groups.every((g) => expandedGroups.has(g.id))

  const showAllGroups = () => {
    if (!groups) return
    setExpandedGroups(new Set(groups.map((g) => g.id)))
  }

  const showTopGroupsOnly = () => {
    if (!groups) return
    setExpandedGroups(new Set(groups.slice(0, 4).map((g) => g.id)))
  }

  // Custom path exploration — free-text goal → predictor API
  const exploreCustomPath = async () => {
    const goal = customGoal.trim()
    if (!goal) {
      toast.error("Describe your dream career first (e.g. robotics engineer)")
      return
    }
    setPredicting(true)
    try {
      const r = await fetch("/api/careers/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentEducation: "12th",
          stream: "Science",
          subjects: [],
          skills: [],
          interests: [],
          careerGoals: [goal],
          limit: 3,
        }),
      })
      if (!r.ok) throw new Error("Failed to predict careers")
      const data = (await r.json()) as { predictions?: Prediction[] }
      const preds = Array.isArray(data.predictions) ? data.predictions : []
      setPredictions(preds)
      if (preds.length === 0) {
        toast.error("No matching careers found — try describing it differently")
      }
    } catch {
      toast.error("Could not explore this path right now. Please try again.")
    } finally {
      setPredicting(false)
    }
  }

  const openPredictionDetails = (slug: string) => {
    const libCareer = careers.find((c) => c.slug === slug)
    if (libCareer) setSelected(libCareer)
  }

  // Prefill saved motivations when the detail dialog opens (logged-in users)
  useEffect(() => {
    if (!selected) return
    setMotivations([])
    if (!session) return
    let cancelled = false
    ;(async () => {
      try {
        const r = await fetch("/api/profile")
        if (!r.ok || cancelled) return
        const data = await r.json()
        if (cancelled) return
        const saved: unknown = data?.profile?.careerMotivations
        const valid = Array.isArray(saved)
          ? saved.filter(
              (m): m is string => typeof m === "string" && CAREER_MOTIVATIONS.includes(m),
            )
          : []
        setMotivations(valid)
      } catch {
        // prefill failure → leave empty; saving still works
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selected, session])

  // Toggle a motivation chip and persist to the profile (session required)
  const toggleMotivation = async (motivation: string) => {
    if (!session) {
      toast.error("Log in to save your motivations")
      return
    }
    const next = motivations.includes(motivation)
      ? motivations.filter((m) => m !== motivation)
      : [...motivations, motivation]
    setMotivations(next)
    try {
      const r = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerMotivations: next }),
      })
      if (r.status === 401) {
        toast.error("Log in to save your motivations")
        return
      }
      if (!r.ok) throw new Error("Failed to save motivations")
      toast.success("Motivations saved")
    } catch {
      toast.error("Could not save motivations. Please try again.")
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Briefcase className="h-3.5 w-3.5" />
          Global Career Library
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="gradient-text">
            {careers.length > 0 ? `Explore ${careers.length} Careers` : "Explore Careers"}
          </span>
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Browse a comprehensive library of careers across 18 categories. Each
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

              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger
                  className="w-full lg:w-[260px]"
                  aria-label="Filter by category"
                >
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent className="max-h-80 scroll-thin">
                  <SelectItem value="all">All categories</SelectItem>
                  {CAREER_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.label}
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

            {/* Career not listed? — custom path explorer */}
            <div className="border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setCustomOpen((o) => !o)}
                aria-expanded={customOpen}
                aria-controls="custom-career-panel"
                className="flex min-h-[44px] w-full items-center gap-2 rounded-lg px-1 text-sm font-medium text-primary hover:bg-accent/50"
              >
                <Wand2 className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left">
                  Career not listed? Explore a custom path
                </span>
                {customOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                )}
              </button>

              {customOpen && (
                <div id="custom-career-panel" className="mt-2 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      value={customGoal}
                      onChange={(e) => setCustomGoal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") exploreCustomPath()
                      }}
                      placeholder="Describe your dream career (e.g. robotics engineer, space scientist)..."
                      aria-label="Describe your dream career"
                      className="flex-1"
                    />
                    <Button
                      onClick={exploreCustomPath}
                      disabled={predicting}
                      className="shrink-0"
                      aria-label="Explore custom career path"
                    >
                      {predicting ? (
                        <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                      ) : (
                        <Route className="mr-1 h-4 w-4" />
                      )}
                      {predicting ? "Exploring..." : "Explore path"}
                    </Button>
                  </div>

                  {predictions && predictions.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {predictions.map((p) => {
                        const inLibrary = careers.some(
                          (c) => c.slug === p.career.slug,
                        )
                        return (
                          <Card
                            key={p.career.slug}
                            className="rounded-xl border-border/80 p-0"
                          >
                            <CardContent className="space-y-2 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold leading-snug">
                                  {p.career.name}
                                </p>
                                <Badge className="shrink-0 bg-primary/10 text-primary">
                                  <Target className="mr-1 h-3 w-3" />
                                  {p.score}% match
                                </Badge>
                              </div>
                              <p className="line-clamp-2 text-xs text-muted-foreground">
                                {p.career.summary}
                              </p>
                              {p.career.keySkills && p.career.keySkills.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {p.career.keySkills.slice(0, 3).map((s, i) => (
                                    <Badge
                                      key={i}
                                      variant="outline"
                                      className="text-[11px]"
                                    >
                                      {s}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                              {inLibrary && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full"
                                  onClick={() => openPredictionDetails(p.career.slug)}
                                  aria-label={`View details for ${p.career.name}`}
                                >
                                  View details
                                  <ArrowRight className="ml-1 h-3.5 w-3.5" />
                                </Button>
                              )}
                            </CardContent>
                          </Card>
                        )
                      })}
                    </div>
                  )}
                </div>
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
              <span className="font-semibold text-foreground">
                {hasFilters ? filtered.length : careers.length}
              </span>{" "}
              career{(hasFilters ? filtered.length : careers.length) === 1 ? "" : "s"} found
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
      ) : hasFilters && filtered.length === 0 ? (
        <EmptyState onReset={clearFilters} />
      ) : groups ? (
        // Grouped by resolved canonical category (no filters)
        <div className="space-y-6">
          {groups.map((group, gi) => {
            const isOpen = expandedGroups.has(group.id)
            return (
              <section key={group.id} aria-label={`${group.label} careers`}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isOpen}
                  aria-controls={`career-group-${group.id}`}
                  className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-4 py-2 text-left transition-colors hover:bg-accent/60"
                >
                  <CategoryIcon
                    iconName={group.icon}
                    className="h-5 w-5 shrink-0 text-primary"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-base font-bold tracking-tight text-primary">
                      {group.label}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {group.blurb}
                    </span>
                  </span>
                  <Badge variant="secondary" className="ml-1 shrink-0">
                    {group.items.length}
                  </Badge>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                </button>

                {isOpen && (
                  <div
                    id={`career-group-${group.id}`}
                    className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
                  >
                    {group.items.map((c, idx) => (
                      <CareerCard
                        key={c.id}
                        career={c}
                        onClick={() => setSelected(c)}
                        delay={Math.min(idx * 0.02, 0.2)}
                      />
                    ))}
                  </div>
                )}
                {/* Screen-reader heading for collapsed state */}
                <h2 className="sr-only">
                  {group.label} — {group.items.length} careers
                  {isOpen ? "" : " (collapsed)"}
                </h2>
                {gi === 3 && groups && groups.length > 4 && !allExpanded && (
                  <div className="mt-4 flex justify-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={showAllGroups}
                      aria-label="Show all career categories"
                    >
                      <ChevronDown className="mr-1 h-4 w-4" />
                      Show all {groups.length} categories
                    </Button>
                  </div>
                )}
              </section>
            )
          })}

          {groups.length > 4 && allExpanded && (
            <div className="flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={showTopGroupsOnly}
                aria-label="Collapse to first four categories"
              >
                <ChevronUp className="mr-1 h-4 w-4" />
                Show top categories only
              </Button>
            </div>
          )}
        </div>
      ) : (
        // Filtered flat grid
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c, idx) => (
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
                      {categoryLabel(
                        resolveCareerCategory(selected.category, selected.name) ?? "",
                      )}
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

                {/* Path & Prep — courses, universities for THIS career */}
                <PathPrepSection career={selected} />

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
                              {stage.role || stage.stage}
                            </p>
                            <Badge variant="outline">{stage.stage}</Badge>
                          </div>
                          {stage.description && (
                            <p className="mt-1 text-sm leading-relaxed text-foreground/80">
                              {stage.description}
                            </p>
                          )}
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

                {/* My motivations — persisted on the student profile */}
                <section>
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5" /> My Motivations
                  </h3>
                  <p className="mb-2 text-xs text-muted-foreground">
                    {session
                      ? "Select what drives you — saved to your profile."
                      : "Tap to explore — log in to save your motivations to your profile."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {CAREER_MOTIVATIONS.map((m) => {
                      const active = motivations.includes(m)
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => toggleMotivation(m)}
                          aria-pressed={active}
                          aria-label={
                            active
                              ? `Remove motivation: ${m}`
                              : `Add motivation: ${m}`
                          }
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                            active
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                          {m}
                        </button>
                      )
                    })}
                  </div>
                </section>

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

/**
 * Path & Prep — aggregates everything needed to pursue THIS career:
 * real matched courses (from the Course↔Career mapping API, grouped by
 * level), plus navigation to the full courses and universities views.
 * No course, university or country names are hardcoded — all data
 * arrives from APIs and the career record itself.
 */
function PathPrepSection({ career }: { career: Career }) {
  const setView = useAppStore((s) => s.setView)

  const { data, isLoading, isError } = useQuery<CourseMapResponse>({
    queryKey: ["career-course-map", career.slug],
    queryFn: async () => {
      const r = await fetch(
        `/api/mapping/courses?careerSlug=${encodeURIComponent(career.slug)}&limit=8`,
      )
      if (!r.ok) throw new Error("Failed to map courses for career")
      return r.json()
    },
  })

  // Group matched courses by level (UG/PG/Diploma/Doctoral/Professional)
  const levelGroups = useMemo(() => {
    const byLevel = new Map<string, CourseLink[]>()
    for (const link of data?.courses ?? []) {
      const key = (link.course.level || "").toUpperCase() || "OTHER"
      const arr = byLevel.get(key)
      if (arr) arr.push(link)
      else byLevel.set(key, [link])
    }
    const keys = [...byLevel.keys()].sort(
      (a, b) =>
        (LEVEL_ORDER.indexOf(a) === -1 ? 99 : LEVEL_ORDER.indexOf(a)) -
        (LEVEL_ORDER.indexOf(b) === -1 ? 99 : LEVEL_ORDER.indexOf(b)),
    )
    return keys.map((k) => ({ level: k, links: byLevel.get(k) as CourseLink[] }))
  }, [data])

  return (
    <section>
      <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        <Route className="h-3.5 w-3.5" /> Path &amp; Prep
      </h3>

      <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
        {/* Degrees & courses */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Degrees &amp; courses for this career
          </p>
          {isLoading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : isError ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Course matching is unavailable right now.
            </p>
          ) : levelGroups.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              No mapped courses yet — explore the course library below.
            </p>
          ) : (
            <div className="mt-2 space-y-3 max-h-96 overflow-y-auto scroll-thin pr-1">
              {levelGroups.map((group) => (
                <div key={group.level}>
                  <p className="text-xs font-semibold text-primary">
                    {levelLabel(group.level)}
                  </p>
                  <ul className="mt-1 space-y-1.5">
                    {group.links.map((link) => (
                      <li
                        key={link.course.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-border/70 bg-background px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {link.course.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {[
                              link.course.field,
                              link.course.duration,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <Badge
                          variant="secondary"
                          className="shrink-0 bg-primary/10 text-primary"
                        >
                          {link.relevance}%
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Navigation CTAs — reuse the view navigation pattern */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              setView("courses")
            }}
            aria-label="View all courses"
          >
            <GraduationCap className="mr-1 h-4 w-4" /> View all courses
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              setView("universities", { field: career.relatedFields[0] })
            }}
            aria-label="Find matching universities"
          >
            <Building2 className="mr-1 h-4 w-4" /> Matching universities
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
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
  const resolvedLabel = categoryLabel(
    resolveCareerCategory(career.category, career.name) ?? "",
  )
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
                {resolvedLabel || career.category}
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
