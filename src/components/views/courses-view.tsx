"use client"

import { useEffect, useMemo, useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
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
import { CountryCombobox } from "@/components/country-combobox"
import { CountryFlag } from "@/components/country-flag"
import { toast } from "sonner"
import { motion } from "framer-motion"
import {
  Search,
  Bookmark,
  BookmarkCheck,
  X,
  Clock,
  Wallet,
  MapPin,
  Briefcase,
  GraduationCap,
  ArrowRight,
  Building2,
  FileText,
  Sparkles,
  BookOpen,
} from "lucide-react"

type Country = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region?: string | null
}

type Course = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  countryId: string | null
  eligibility: string | null
  avgFees: string | null
  careerProspects: string[]
  country: Country | null
}

type SavedItem = {
  id: string
  userId: string
  itemType: string
  itemId: string
  title: string
  subtitle: string | null
  meta: string | null
  createdAt: string
}

const LEVELS = ["All", "UG", "PG", "DIPLOMA", "DOCTORAL", "PROFESSIONAL"]
const FIELDS = [
  "All",
  "Engineering",
  "Computer Science",
  "Business",
  "Medicine",
  "Law",
  "Sciences",
  "Arts & Humanities",
  "Education",
]

const LEVEL_LABELS: Record<string, string> = {
  UG: "Undergraduate",
  PG: "Postgraduate",
  DIPLOMA: "Diploma",
  DOCTORAL: "Doctoral",
  PROFESSIONAL: "Professional",
}

function CourseCardSkeleton() {
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-24" />
        </div>
        <Skeleton className="mt-1 h-5 w-3/4" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-28" />
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Search className="h-8 w-8" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">No courses found</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Try adjusting your filters or search terms to explore more courses
        across India and abroad.
      </p>
      <Button variant="outline" className="mt-5" onClick={onReset}>
        <X className="mr-1 h-4 w-4" /> Clear filters
      </Button>
    </div>
  )
}

export function CoursesView() {
  const params = useAppStore((s) => s.params)
  const setView = useAppStore((s) => s.setView)
  const session = useAppStore((s) => s.session)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)
  const qc = useQueryClient()

  const [q, setQ] = useState("")
  const [debouncedQ, setDebouncedQ] = useState("")
  const [level, setLevel] = useState("All")
  const [field, setField] = useState("All")
  // Pre-filter from store params (e.g. when navigating from abroad view)
  const [countryId, setCountryId] = useState(
    params?.countryId ? String(params.countryId) : "all"
  )
  const [selected, setSelected] = useState<Course | null>(null)

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 350)
    return () => clearTimeout(t)
  }, [q])

  // Fetch countries for filter dropdown
  const { data: countries = [] } = useQuery<Country[]>({
    queryKey: ["countries"],
    queryFn: async () => {
      const r = await fetch("/api/countries")
      if (!r.ok) throw new Error("Failed to load countries")
      return r.json()
    },
  })

  // Fetch saved items (only if logged in)
  const { data: savedItems = [] } = useQuery<SavedItem[]>({
    queryKey: ["saved"],
    queryFn: async () => {
      const r = await fetch("/api/saved/list")
      if (r.status === 401) return []
      if (!r.ok) throw new Error("Failed to load saved items")
      return r.json()
    },
    enabled: !!session,
  })

  // Build query string
  const queryString = useMemo(() => {
    const p = new URLSearchParams()
    if (debouncedQ) p.set("q", debouncedQ)
    if (level && level !== "All") p.set("level", level)
    if (field && field !== "All") p.set("field", field)
    if (countryId && countryId !== "all") p.set("countryId", countryId)
    return p.toString()
  }, [debouncedQ, level, field, countryId])

  // Fetch courses with filters
  const { data: courses = [], isLoading } = useQuery<Course[]>({
    queryKey: ["courses", queryString],
    queryFn: async () => {
      const r = await fetch(`/api/courses?${queryString}`)
      if (!r.ok) throw new Error("Failed to load courses")
      return r.json()
    },
  })

  // Save / unsave mutation with optimistic UI
  const saveMutation = useMutation({
    mutationFn: async ({
      action,
      course,
    }: {
      action: "save" | "unsave"
      course: Course
    }) => {
      if (action === "save") {
        const r = await fetch("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemType: "COURSE",
            itemId: course.id,
            title: course.title,
            subtitle: [LEVEL_LABELS[course.level] || course.level, course.field]
              .filter(Boolean)
              .join(" · "),
            meta: course.country?.name || "",
          }),
        })
        if (r.status === 401) throw new Error("UNAUTHORIZED")
        if (!r.ok) throw new Error("Failed to save")
        return r.json()
      } else {
        const r = await fetch("/api/saved", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemType: "COURSE", itemId: course.id }),
        })
        if (r.status === 401) throw new Error("UNAUTHORIZED")
        if (!r.ok) throw new Error("Failed to remove")
        return r.json()
      }
    },
    onMutate: async ({ action, course }) => {
      await qc.cancelQueries({ queryKey: ["saved"] })
      const prev =
        qc.getQueryData<SavedItem[]>(["saved"]) || []
      if (action === "save") {
        qc.setQueryData<SavedItem[]>(["saved"], [
          ...prev,
          {
            id: "temp-" + course.id,
            userId: session?.id || "",
            itemType: "COURSE",
            itemId: course.id,
            title: course.title,
            subtitle: course.field || null,
            meta: course.country?.name || null,
            createdAt: new Date().toISOString(),
          },
        ])
      } else {
        qc.setQueryData<SavedItem[]>(
          ["saved"],
          prev.filter(
            (s) => !(s.itemType === "COURSE" && s.itemId === course.id)
          )
        )
      }
      return { prev }
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["saved"], ctx.prev)
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        setAuthOpen(true, "login")
        toast.error("Please log in to save items")
      } else {
        toast.error("Failed to update saved items")
      }
    },
    onSuccess: (_d, { action }) => {
      toast.success(
        action === "save" ? "Course saved to your list" : "Course removed"
      )
    },
  })

  const isSaved = (id: string) =>
    savedItems.some((s) => s.itemType === "COURSE" && s.itemId === id)

  const handleSaveToggle = (course: Course) => {
    if (!session) {
      setAuthOpen(true, "login")
      toast.error("Please log in to save items")
      return
    }
    saveMutation.mutate({
      action: isSaved(course.id) ? "unsave" : "save",
      course,
    })
  }

  const clearFilters = () => {
    setQ("")
    setLevel("All")
    setField("All")
    setCountryId("all")
  }

  const hasFilters =
    q.trim() !== "" ||
    level !== "All" ||
    field !== "All" ||
    countryId !== "all"

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <BookOpen className="h-3.5 w-3.5" />
          Explore Programs
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="gradient-text">Courses in India & Abroad</span>
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Browse undergraduate, postgraduate, diploma and professional programs
          across top study destinations. Filter by level, field and country to
          find the right fit for your career.
        </p>
      </header>

      {/* Filter bar (sticky below header) */}
      <div className="sticky top-16 z-30 -mx-4 mb-8 px-4 sm:mx-0 sm:px-0">
        <Card className="rounded-2xl bg-card/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <CardContent className="gap-3 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search courses by title or keyword..."
                  className="pl-9"
                  aria-label="Search courses"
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

              {/* Level */}
              <Select value={level} onValueChange={setLevel}>
                <SelectTrigger className="w-full lg:w-[170px]" aria-label="Level">
                  <SelectValue placeholder="Level" />
                </SelectTrigger>
                <SelectContent>
                  {LEVELS.map((l) => (
                    <SelectItem key={l} value={l}>
                      {l === "All" ? "All levels" : LEVEL_LABELS[l] || l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Field */}
              <Select value={field} onValueChange={setField}>
                <SelectTrigger className="w-full lg:w-[190px]" aria-label="Field">
                  <SelectValue placeholder="Field" />
                </SelectTrigger>
                <SelectContent>
                  {FIELDS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f === "All" ? "All fields" : f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Country (searchable combobox — closes on selection) */}
              <CountryCombobox
                value={countryId}
                onChange={setCountryId}
                countries={countries.map((c) => ({
                  id: c.id,
                  name: c.name,
                  code: c.code,
                  flagEmoji: c.flagEmoji,
                  region: c.region,
                }))}
                ariaLabel="Filter by country"
              />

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
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
              Loading courses...
            </span>
          ) : (
            <>
              <span className="font-semibold text-foreground">
                {courses.length}
              </span>{" "}
              course{courses.length === 1 ? "" : "s"} found
            </>
          )}
        </p>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <CourseCardSkeleton key={i} />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState onReset={clearFilters} />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course, idx) => {
            const saved = isSaved(course.id)
            return (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.3) }}
              >
                <Card
                  className="card-hover group relative h-full cursor-pointer rounded-2xl"
                  onClick={() => setSelected(course)}
                >
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">
                        {LEVEL_LABELS[course.level] || course.level}
                      </Badge>
                      {course.field && (
                        <Badge variant="outline">{course.field}</Badge>
                      )}
                    </div>
                    <CardTitle className="mt-2 line-clamp-2 text-base leading-snug">
                      {course.title}
                    </CardTitle>
                    {course.country && (
                      <CardDescription className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        <CountryFlag code={course.country.code} name={course.country.name} size="xs" className="mr-1" />
                        {course.country.name}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {course.description}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                      {course.duration && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {course.duration}
                        </span>
                      )}
                      {course.mode && (
                        <span className="inline-flex items-center gap-1">
                          <GraduationCap className="h-3.5 w-3.5" />
                          {course.mode}
                        </span>
                      )}
                      {course.avgFees && (
                        <span className="inline-flex items-center gap-1">
                          <Wallet className="h-3.5 w-3.5" />
                          {course.avgFees}
                        </span>
                      )}
                    </div>
                  </CardContent>

                  {/* Save button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleSaveToggle(course)
                    }}
                    className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
                    aria-label={saved ? "Unsave course" : "Save course"}
                    aria-pressed={saved}
                  >
                    {saved ? (
                      <BookmarkCheck className="h-5 w-5 text-primary" />
                    ) : (
                      <Bookmark className="h-5 w-5" />
                    )}
                  </button>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Course detail dialog */}
      <Dialog
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto scroll-thin sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {LEVEL_LABELS[selected.level] || selected.level}
                  </Badge>
                  {selected.field && (
                    <Badge variant="outline">{selected.field}</Badge>
                  )}
                  {selected.country && (
                    <Badge variant="outline">
                      <CountryFlag code={selected.country.code} name={selected.country.name} size="xs" className="mr-1" />
                      {selected.country.name}
                    </Badge>
                  )}
                </div>
                <DialogTitle className="pr-8 text-2xl">
                  {selected.title}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Course details
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5">
                {/* Quick facts */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {selected.duration && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" /> Duration
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.duration}
                      </p>
                    </div>
                  )}
                  {selected.mode && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <GraduationCap className="h-3.5 w-3.5" /> Mode
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.mode}
                      </p>
                    </div>
                  )}
                  {selected.avgFees && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Wallet className="h-3.5 w-3.5" /> Avg Fees
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.avgFees}
                      </p>
                    </div>
                  )}
                  {selected.country && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" /> Country
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold">
                        <CountryFlag code={selected.country.code} name={selected.country.name} size="sm" />
                        {selected.country.name}
                      </p>
                    </div>
                  )}
                </div>

                {/* Description */}
                <section>
                  <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Overview
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {selected.description}
                  </p>
                </section>

                {/* Eligibility */}
                {selected.eligibility && (
                  <section>
                    <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Eligibility
                    </h3>
                    <p className="text-sm leading-relaxed text-foreground/90">
                      {selected.eligibility}
                    </p>
                  </section>
                )}

                {/* Career prospects */}
                {selected.careerProspects.length > 0 && (
                  <section>
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      <Briefcase className="h-3.5 w-3.5" /> Career Prospects
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {selected.careerProspects.map((p, i) => (
                        <Badge
                          key={i}
                          variant="secondary"
                          className="bg-primary/10 text-primary"
                        >
                          {p}
                        </Badge>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
                <Button
                  variant={isSaved(selected.id) ? "secondary" : "outline"}
                  onClick={() => handleSaveToggle(selected)}
                  disabled={saveMutation.isPending}
                >
                  {isSaved(selected.id) ? (
                    <>
                      <BookmarkCheck className="mr-1 h-4 w-4" /> Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="mr-1 h-4 w-4" /> Save course
                    </>
                  )}
                </Button>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="ghost"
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
                      setSelected(null)
                      setView("universities", {
                        countryId: selected.countryId || undefined,
                        field: selected.field || undefined,
                      })
                    }}
                  >
                    <Building2 className="mr-1 h-4 w-4" /> View Universities
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Helper note for first-time visitors */}
      {!session && (
        <div className="mt-12 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Tip:</span> Log in to
            save courses to your personal list and track them from your
            dashboard.
          </p>
        </div>
      )}
    </div>
  )
}
