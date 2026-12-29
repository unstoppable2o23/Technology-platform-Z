"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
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
import { UniversityLogo } from "@/components/university-logo"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  CountryCombobox,
  type CountryOption,
} from "@/components/country-combobox"
import { CountryFlag } from "@/components/country-flag"
import { useStudentProfile } from "@/hooks/use-student-profile"
import { isPreferredCountryUniversity } from "@/lib/profile-signals"
import { toast } from "sonner"
import { motion } from "framer-motion"
import {
  Search,
  Bookmark,
  BookmarkCheck,
  X,
  MapPin,
  Calendar,
  Building2,
  Globe,
  Trophy,
  Percent,
  ArrowRight,
  GraduationCap,
  ExternalLink,
  Compass,
  BookOpen,
  GitCompare,
  Loader2,
  Trophy as TrophyIcon,
  Award,
  Download,
  Wallet,
  Sparkles,
} from "lucide-react"

type Country = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region?: string | null
}

type University = {
  id: string
  name: string
  countryId: string | null
  city: string | null
  website: string | null
  logoUrl: string | null
  imageUrl: string | null
  qsRanking: number | null
  ranking: string | null
  about: string
  establishedYear: number | null
  type: string | null
  tuitionFeeRange: string | null
  admissionRequirements: string | null
  popularCourses: string[]
  acceptanceRate: string | null
  country: {
    id: string
    name: string
    code: string
    flagEmoji: string | null
  } | null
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

const PAGE_SIZE = 24
const MAX_COMPARE = 4

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("")
}

function UniversityCardSkeleton() {
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex items-center gap-3">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-24" />
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Building2 className="h-8 w-8" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">No universities found</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Try adjusting your filters or search to explore more institutions
        worldwide.
      </p>
      <Button variant="outline" className="mt-5" onClick={onReset}>
        <X className="mr-1 h-4 w-4" /> Clear filters
      </Button>
    </div>
  )
}

export function UniversitiesView() {
  const params = useAppStore((s) => s.params)
  const setView = useAppStore((s) => s.setView)
  const session = useAppStore((s) => s.session)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)
  const qc = useQueryClient()

  const [q, setQ] = useState("")
  const [debouncedQ, setDebouncedQ] = useState("")
  const [countryId, setCountryId] = useState(
    params?.countryId ? String(params.countryId) : "all"
  )
  const [field, setField] = useState(
    params?.field ? String(params.field) : "all"
  )
  const [sort, setSort] = useState("ranking")
  const [selected, setSelected] = useState<University | null>(null)
  // Compare feature
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [compareOpen, setCompareOpen] = useState(false)
  // Course-to-University finder enhancements
  const [courseSearch, setCourseSearch] = useState("") // search by course name
  const [rawDegreeType, setRawDegreeType] = useState("all") // UG/PG/DIPLOMA/DOCTORAL/PROFESSIONAL
  const [rawBudget, setRawBudget] = useState("any") // under-10L/under-20L/under-40L/any
  const [institutionType, setInstitutionType] = useState("all") // Public/Private
  const [showPrintReport, setShowPrintReport] = useState(false)

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ---
  // The student's saved study plan pre-fills the degree-type and budget
  // filters (derived at render time; manual selection always wins via the
  // touched flags). Universities in the student's target countries get a
  // badge and float to the top while no country filter is active.
  const { profile, signals } = useStudentProfile()
  const [degreeTouched, setDegreeTouched] = useState(false)
  const [budgetTouched, setBudgetTouched] = useState(false)
  const degreeType =
    !degreeTouched && signals.universityDegreeType
      ? signals.universityDegreeType
      : rawDegreeType
  const budget = !budgetTouched && signals.universityBudget
    ? signals.universityBudget
    : rawBudget

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 350)
    return () => clearTimeout(t)
  }, [q])

  // Fetch countries for the combobox
  const { data: countries = [] } = useQuery<Country[]>({
    queryKey: ["countries"],
    queryFn: async () => {
      const r = await fetch("/api/countries")
      if (!r.ok) throw new Error("Failed to load countries")
      return r.json()
    },
  })

  const countryOptions: CountryOption[] = useMemo(
    () =>
      countries.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        flagEmoji: c.flagEmoji,
        region: c.region,
      })),
    [countries]
  )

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
    if (countryId && countryId !== "all") p.set("countryId", countryId)
    if (field && field !== "all") p.set("field", field)
    if (courseSearch) p.set("course", courseSearch)
    if (degreeType !== "all") p.set("degreeType", degreeType)
    if (budget !== "any") p.set("budget", budget)
    if (institutionType !== "all") p.set("type", institutionType)
    if (sort) p.set("sort", sort)
    p.set("limit", String(PAGE_SIZE))
    return p.toString()
  }, [debouncedQ, countryId, field, courseSearch, degreeType, budget, institutionType, sort])

  // Infinite query for pagination
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    refetch,
  } = useInfiniteQuery<{
    items: University[]
    total: number
    hasMore: boolean
  }>({
    queryKey: ["universities", queryString],
    queryFn: async ({ pageParam = 0 }) => {
      const r = await fetch(
        `/api/universities?${queryString}&offset=${pageParam}`
      )
      if (!r.ok) throw new Error("Failed to load universities")
      return r.json()
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.length * PAGE_SIZE : undefined,
  })

  // --- Universities in the student's preferred study countries float to
  // the top while no country filter is active (see profile integration above).
  const universities = useMemo(() => {
    const seen = new Set<string>()
    const out: University[] = []
    for (const page of data?.pages || []) {
      for (const u of page.items) {
        if (seen.has(u.id)) continue
        seen.add(u.id)
        out.push(u)
      }
    }
    // Preferred-destination universities come first while unfiltered.
    if (profile && countryId === "all" && signals.studyCountryNames.length > 0) {
      out.sort((a, b) => {
        const aPref = isPreferredCountryUniversity(a.country?.name, signals) ? 0 : 1
        const bPref = isPreferredCountryUniversity(b.country?.name, signals) ? 0 : 1
        return aPref - bPref
      })
    }
    return out
  }, [data, profile, signals, countryId])

  const totalCount = data?.pages[0]?.total ?? 0

  // Save / unsave mutation
  const saveMutation = useMutation({
    mutationFn: async ({
      action,
      university,
    }: {
      action: "save" | "unsave"
      university: University
    }) => {
      if (action === "save") {
        const r = await fetch("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemType: "UNIVERSITY",
            itemId: university.id,
            title: university.name,
            subtitle: [university.city, university.country?.name]
              .filter(Boolean)
              .join(", "),
            meta: university.qsRanking
              ? `QS #${university.qsRanking}`
              : university.ranking || "",
          }),
        })
        if (r.status === 401) throw new Error("UNAUTHORIZED")
        if (!r.ok) throw new Error("Failed to save")
        return r.json()
      } else {
        const r = await fetch("/api/saved", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemType: "UNIVERSITY",
            itemId: university.id,
          }),
        })
        if (r.status === 401) throw new Error("UNAUTHORIZED")
        if (!r.ok) throw new Error("Failed to remove")
        return r.json()
      }
    },
    onMutate: async ({ action, university }) => {
      await qc.cancelQueries({ queryKey: ["saved"] })
      const prev = qc.getQueryData<SavedItem[]>(["saved"]) || []
      if (action === "save") {
        qc.setQueryData<SavedItem[]>(["saved"], [
          ...prev,
          {
            id: "temp-" + university.id,
            userId: session?.id || "",
            itemType: "UNIVERSITY",
            itemId: university.id,
            title: university.name,
            subtitle:
              [university.city, university.country?.name]
                .filter(Boolean)
                .join(", ") || null,
            meta: university.qsRanking
              ? `QS #${university.qsRanking}`
              : university.ranking || null,
            createdAt: new Date().toISOString(),
          },
        ])
      } else {
        qc.setQueryData<SavedItem[]>(
          ["saved"],
          prev.filter(
            (s) =>
              !(s.itemType === "UNIVERSITY" && s.itemId === university.id)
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
        action === "save"
          ? "University saved to your list"
          : "University removed"
      )
    },
  })

  const isSaved = (id: string) =>
    savedItems.some((s) => s.itemType === "UNIVERSITY" && s.itemId === id)

  const handleSaveToggle = (university: University) => {
    if (!session) {
      setAuthOpen(true, "login")
      toast.error("Please log in to save items")
      return
    }
    saveMutation.mutate({
      action: isSaved(university.id) ? "unsave" : "save",
      university,
    })
  }

  const clearFilters = () => {
    setQ("")
    setCountryId("all")
    setField("all")
    setSort("ranking")
    setCourseSearch("")
    setRawDegreeType("all")
    setRawBudget("any")
    setDegreeTouched(true)
    setBudgetTouched(true)
    setInstitutionType("all")
  }

  const hasFilters =
    q.trim() !== "" ||
    countryId !== "all" ||
    field !== "all" ||
    courseSearch.trim() !== "" ||
    degreeType !== "all" ||
    budget !== "any" ||
    institutionType !== "all" ||
    sort !== "ranking"

  // Compare handlers
  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= MAX_COMPARE) {
        toast.message(`You can compare up to ${MAX_COMPARE} universities`, {
          description: "Remove one to add another.",
        })
        return prev
      }
      return [...prev, id]
    })
  }

  const compareUniversities = universities.filter((u) =>
    compareIds.includes(u.id)
  )

  const clearCompare = () => {
    setCompareIds([])
    setCompareOpen(false)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Building2 className="h-3.5 w-3.5" />
          Institutions
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="gradient-text">Top Universities & Colleges</span>
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Discover leading universities across India and the world. Search by course,
          country, degree type, budget and institution type. Compare up to 4 universities
          and download your shortlist as a PDF.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary">
            <BookOpen className="h-3.5 w-3.5" />
            Search by course name
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/5 px-3 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300">
            <GraduationCap className="h-3.5 w-3.5" />
            Filter by degree type
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/5 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
            <Wallet className="h-3.5 w-3.5" />
            Filter by budget
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/5 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <GitCompare className="h-3.5 w-3.5" />
            Compare up to 4
          </span>
        </div>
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
                  placeholder="Search by university name or city..."
                  className="pl-9"
                  aria-label="Search universities"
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

              {/* Country (searchable combobox — closes on selection) */}
              <CountryCombobox
                value={countryId}
                onChange={setCountryId}
                countries={countryOptions}
                ariaLabel="Filter by country"
              />

              {/* Field filter (matches universities to course fields) */}
              <Select value={field} onValueChange={setField}>
                <SelectTrigger
                  className="w-full lg:w-[190px]"
                  aria-label="Filter by field"
                >
                  <SelectValue placeholder="All fields" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All fields</SelectItem>
                  <SelectItem value="Engineering">Engineering</SelectItem>
                  <SelectItem value="Computer Science">Computer Science</SelectItem>
                  <SelectItem value="Data Science">Data Science</SelectItem>
                  <SelectItem value="Business">Business</SelectItem>
                  <SelectItem value="Medicine">Medicine</SelectItem>
                  <SelectItem value="Law">Law</SelectItem>
                  <SelectItem value="Sciences">Sciences</SelectItem>
                  <SelectItem value="Arts & Humanities">Arts &amp; Humanities</SelectItem>
                  <SelectItem value="Education">Education</SelectItem>
                  <SelectItem value="Health Sciences">Health Sciences</SelectItem>
                  <SelectItem value="Pharmacy">Pharmacy</SelectItem>
                  <SelectItem value="Dentistry">Dentistry</SelectItem>
                  <SelectItem value="Public Health">Public Health</SelectItem>
                  <SelectItem value="Hospitality">Hospitality</SelectItem>
                  <SelectItem value="Commerce">Commerce</SelectItem>
                </SelectContent>
              </Select>

              {/* Degree Type filter */}
              <Select value={degreeType} onValueChange={(v) => { setRawDegreeType(v); setDegreeTouched(true) }}>
                <SelectTrigger
                  className="w-full lg:w-[150px]"
                  aria-label="Degree type"
                >
                  <SelectValue placeholder="Degree" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Degrees</SelectItem>
                  <SelectItem value="UG">Undergraduate</SelectItem>
                  <SelectItem value="PG">Postgraduate</SelectItem>
                  <SelectItem value="DIPLOMA">Diploma</SelectItem>
                  <SelectItem value="DOCTORAL">Doctoral</SelectItem>
                  <SelectItem value="PROFESSIONAL">Professional</SelectItem>
                </SelectContent>
              </Select>

              {/* Budget filter */}
              <Select value={budget} onValueChange={(v) => { setRawBudget(v); setBudgetTouched(true) }}>
                <SelectTrigger
                  className="w-full lg:w-[150px]"
                  aria-label="Budget"
                >
                  <SelectValue placeholder="Budget" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any Budget</SelectItem>
                  <SelectItem value="under-10L">Under ₹10L</SelectItem>
                  <SelectItem value="under-20L">Under ₹20L</SelectItem>
                  <SelectItem value="under-40L">Under ₹40L</SelectItem>
                </SelectContent>
              </Select>

              {/* Institution Type filter */}
              <Select value={institutionType} onValueChange={setInstitutionType}>
                <SelectTrigger
                  className="w-full lg:w-[140px]"
                  aria-label="Institution type"
                >
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="Public">Public</SelectItem>
                  <SelectItem value="Private">Private</SelectItem>
                </SelectContent>
              </Select>

              {/* Sort */}
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger
                  className="w-full lg:w-[180px]"
                  aria-label="Sort by"
                >
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ranking">QS Ranking</SelectItem>
                  <SelectItem value="name">Name (A-Z)</SelectItem>
                  <SelectItem value="year">Established year</SelectItem>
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

            {/* Second row — search by course name */}
            <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <BookOpen className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Search by course name..."
                  className="pl-9"
                  aria-label="Search by course name"
                />
                {courseSearch && (
                  <button
                    onClick={() => setCourseSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label="Clear course search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Result count + compare bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
              Loading universities...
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
                {totalCount}
              </span>{" "}
              universit{totalCount === 1 ? "y" : "ies"} found
              {universities.length < totalCount && (
                <span className="ml-1 text-muted-foreground/70">
                  · showing {universities.length}
                </span>
              )}
            </>
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setShowPrintReport(true)
              // Allow React to flush render before invoking print
              setTimeout(() => {
                window.print()
                setShowPrintReport(false)
              }, 50)
            }}
            disabled={universities.length === 0}
            aria-label="Download PDF report"
          >
            <Download className="mr-1 h-4 w-4" /> Download PDF
          </Button>

          {compareIds.length > 0 && (
            <>
              <Badge variant="secondary" className="gap-1">
                <GitCompare className="h-3.5 w-3.5" />
                {compareIds.length}/{MAX_COMPARE} selected
              </Badge>
              <Button
                size="sm"
                onClick={() => setCompareOpen(true)}
                disabled={compareIds.length < 2}
              >
                <GitCompare className="mr-1 h-4 w-4" /> Compare
              </Button>
              <Button size="sm" variant="ghost" onClick={clearCompare}>
                Clear
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Print-only report (gated by showPrintReport, hidden on screen, visible when printing) */}
      {showPrintReport && (
        <div className="hidden print:block">
          <style>{`
            @media print {
              body * { visibility: hidden }
              .print-report, .print-report * { visibility: visible }
              .print-report { position: absolute; left: 0; top: 0; width: 100% }
            }
          `}</style>
          <div className="print-report">
          <h1 style={{ fontSize: "20px", fontWeight: "bold", marginBottom: "4px" }}>
            Universities Report
          </h1>
          <p style={{ fontSize: "12px", color: "#555", marginBottom: "12px" }}>
            Generated {new Date().toLocaleString()} · {universities.length} universit{universities.length === 1 ? "y" : "ies"}
          </p>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "11px",
            }}
          >
            <thead>
              <tr>
                <th style={{ border: "1px solid #ccc", padding: "4px", textAlign: "left" }}>University</th>
                <th style={{ border: "1px solid #ccc", padding: "4px", textAlign: "left" }}>Location</th>
                <th style={{ border: "1px solid #ccc", padding: "4px", textAlign: "left" }}>Ranking</th>
                <th style={{ border: "1px solid #ccc", padding: "4px", textAlign: "left" }}>Tuition</th>
                <th style={{ border: "1px solid #ccc", padding: "4px", textAlign: "left" }}>Courses</th>
                <th style={{ border: "1px solid #ccc", padding: "4px", textAlign: "left" }}>Type</th>
                <th style={{ border: "1px solid #ccc", padding: "4px", textAlign: "left" }}>Website</th>
              </tr>
            </thead>
            <tbody>
              {universities.map((u) => (
                <tr key={u.id}>
                  <td style={{ border: "1px solid #ccc", padding: "4px" }}>{u.name}</td>
                  <td style={{ border: "1px solid #ccc", padding: "4px" }}>
                    {[u.city, u.country?.name].filter(Boolean).join(", ")}
                  </td>
                  <td style={{ border: "1px solid #ccc", padding: "4px" }}>
                    {u.qsRanking ? `QS #${u.qsRanking}` : u.ranking || "—"}
                  </td>
                  <td style={{ border: "1px solid #ccc", padding: "4px" }}>
                    {u.tuitionFeeRange || "—"}
                  </td>
                  <td style={{ border: "1px solid #ccc", padding: "4px" }}>
                    {u.popularCourses.length > 0 ? u.popularCourses.join(", ") : "—"}
                  </td>
                  <td style={{ border: "1px solid #ccc", padding: "4px" }}>
                    {u.type || "—"}
                  </td>
                  <td style={{ border: "1px solid #ccc", padding: "4px" }}>
                    {u.website || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <UniversityCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <EmptyState onReset={clearFilters} />
      ) : universities.length === 0 ? (
        <EmptyState onReset={clearFilters} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {universities.map((uni, idx) => {
              const saved = isSaved(uni.id)
              const isChecked = compareIds.includes(uni.id)
              return (
                <motion.div
                  key={uni.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.02, 0.25) }}
                >
                  <Card
                    className={`card-hover group relative h-full cursor-pointer rounded-2xl ${
                      isChecked ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => setSelected(uni)}
                  >
                    <CardHeader>
                      {/* Top row: QS ranking badge (left) + compare checkbox (right) */}
                      <div className="flex items-center justify-between gap-2">
                        {uni.qsRanking ? (
                          <div className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                            <Trophy className="h-3.5 w-3.5" />
                            QS #{uni.qsRanking}
                          </div>
                        ) : (
                          <span />
                        )}
                        <div className="flex items-center gap-2">
                          {profile &&
                            isPreferredCountryUniversity(uni.country?.name, signals) && (
                              <Badge className="rounded-full bg-primary/15 font-medium text-primary">
                                <Sparkles className="h-3 w-3" />
                                Preferred destination
                              </Badge>
                            )}
                          <div onClick={(e) => e.stopPropagation()}>
                          <label className="flex cursor-pointer items-center gap-1 rounded-md bg-background/80 px-1.5 py-1 text-[10px] font-medium text-muted-foreground backdrop-blur hover:text-foreground">
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={() => toggleCompare(uni.id)}
                              aria-label={`Compare ${uni.name}`}
                            />
                            Compare
                          </label>
                          </div>
                        </div>
                      </div>
                      {/* Logo + name row */}
                      <div className="flex items-start gap-3">
                        <UniversityLogo name={uni.name} website={uni.website} size="md" />
                        <div className="min-w-0 flex-1">
                          <CardTitle className="line-clamp-2 text-base leading-snug">
                            {uni.name}
                          </CardTitle>
                          <CardDescription className="mt-1 flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="inline-flex items-center gap-1 truncate">
                              {uni.country && (
                                <CountryFlag code={uni.country.code} name={uni.country.name} size="xs" />
                              )}
                              <span className="truncate">
                                {[uni.city, uni.country?.name]
                                  .filter(Boolean)
                                  .join(", ")}
                              </span>
                            </span>
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {uni.type && (
                          <Badge variant="outline" className="bg-accent/40">
                            {uni.type}
                          </Badge>
                        )}
                        {uni.establishedYear && (
                          <Badge variant="outline">
                            <Calendar className="mr-1 h-3 w-3" /> Est.{" "}
                            {uni.establishedYear}
                          </Badge>
                        )}
                        {uni.acceptanceRate && (
                          <Badge variant="outline">
                            <Percent className="mr-1 h-3 w-3" />{" "}
                            {uni.acceptanceRate}
                          </Badge>
                        )}
                      </div>

                      {uni.popularCourses.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {uni.popularCourses.slice(0, 3).map((c, i) => (
                            <Badge
                              key={i}
                              variant="secondary"
                              className="bg-primary/10 text-primary"
                            >
                              {c}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {uni.tuitionFeeRange && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground/80">
                            Tuition:
                          </span>{" "}
                          {uni.tuitionFeeRange}
                        </p>
                      )}
                    </CardContent>

                    {/* Save button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSaveToggle(uni)
                      }}
                      className="absolute bottom-3 right-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
                      aria-label={saved ? "Unsave university" : "Save university"}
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

          {/* Load more */}
          {hasNextPage && (
            <div className="mt-8 flex justify-center">
              <Button
                variant="outline"
                size="lg"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading...
                  </>
                ) : (
                  <>Load more universities</>
                )}
              </Button>
            </div>
          )}
        </>
      )}

      {/* University detail dialog */}
      <Dialog
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto scroll-thin sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-start gap-4">
                  <UniversityLogo name={selected.name} website={selected.website} size="lg" />
                  <div className="min-w-0 flex-1 pr-8">
                    {selected.qsRanking && (
                      <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                        <Trophy className="h-3.5 w-3.5" />
                        QS World Ranking #{selected.qsRanking}
                      </div>
                    )}
                    <DialogTitle className="text-2xl leading-tight">
                      {selected.name}
                    </DialogTitle>
                    <DialogDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      {selected.country && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          <CountryFlag code={selected.country.code} name={selected.country.name} size="xs" />
                          {[selected.city, selected.country.name]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      )}
                      {selected.type && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5" />
                          {selected.type}
                        </span>
                      )}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5">
                {/* Quick facts */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {selected.establishedYear && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" /> Established
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.establishedYear}
                      </p>
                    </div>
                  )}
                  {selected.tuitionFeeRange && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <GraduationCap className="h-3.5 w-3.5" /> Tuition
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.tuitionFeeRange}
                      </p>
                    </div>
                  )}
                  {selected.acceptanceRate && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Percent className="h-3.5 w-3.5" /> Acceptance
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.acceptanceRate}
                      </p>
                    </div>
                  )}
                  {selected.ranking && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Trophy className="h-3.5 w-3.5" /> Ranking
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.ranking}
                      </p>
                    </div>
                  )}
                  {selected.type && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5" /> Type
                      </div>
                      <p className="mt-1 text-sm font-semibold">
                        {selected.type}
                      </p>
                    </div>
                  )}
                  {selected.website && (
                    <div className="rounded-xl border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <Globe className="h-3.5 w-3.5" /> Website
                      </div>
                      <a
                        href={selected.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Visit
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* About */}
                <section>
                  <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    About
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {selected.about}
                  </p>
                </section>

                {/* Admission requirements */}
                {selected.admissionRequirements && (
                  <section>
                    <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Admission Requirements
                    </h3>
                    <p className="text-sm leading-relaxed text-foreground/90">
                      {selected.admissionRequirements}
                    </p>
                  </section>
                )}

                {/* Popular courses */}
                {selected.popularCourses.length > 0 && (
                  <section>
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      <BookOpen className="h-3.5 w-3.5" /> Popular Courses
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {selected.popularCourses.map((c, i) => (
                        <Badge
                          key={i}
                          variant="secondary"
                          className="bg-primary/10 text-primary"
                        >
                          {c}
                        </Badge>
                      ))}
                    </div>
                  </section>
                )}

                {/* Scholarships & Financial Aid */}
                {selected.popularCourses.length > 0 && (
                  <section>
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      <Award className="h-3.5 w-3.5" /> Scholarships &amp; Financial Aid
                    </h3>
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">
                        Scholarships vary by program and eligibility. Visit the university website for the most up-to-date information on merit scholarships, need-based aid, and international student funding.
                      </p>
                      {selected.tuitionFeeRange && (
                        <div className="rounded-lg bg-muted/30 p-2 text-sm">
                          <span className="font-medium">Tuition Range:</span>{" "}
                          {selected.tuitionFeeRange}
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* Apply & Visit */}
                {selected.website && (
                  <section>
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      <ExternalLink className="h-3.5 w-3.5" /> Apply &amp; Visit
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={selected.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                      >
                        <Globe className="h-4 w-4" /> Official Website
                      </a>
                      <a
                        href={selected.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
                      >
                        <ExternalLink className="h-4 w-4" /> Admissions Page
                      </a>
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
                      <Bookmark className="mr-1 h-4 w-4" /> Save university
                    </>
                  )}
                </Button>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {selected.country?.code && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setSelected(null)
                        setView("abroad", { code: selected.country!.code })
                      }}
                    >
                      <Compass className="mr-1 h-4 w-4" /> Country Guide
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    onClick={() => {
                      setSelected(null)
                      setView("courses", {
                        countryId: selected.countryId || undefined,
                      })
                    }}
                  >
                    <BookOpen className="mr-1 h-4 w-4" /> View Courses
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Compare dialog */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto scroll-thin sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitCompare className="h-5 w-5 text-primary" />
              Compare Universities
            </DialogTitle>
            <DialogDescription>
              Side-by-side comparison of {compareUniversities.length}{" "}
              universit{compareUniversities.length === 1 ? "y" : "ies"}.
            </DialogDescription>
          </DialogHeader>

          {compareUniversities.length < 2 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              Select at least 2 universities to compare.
            </div>
          ) : (
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full border-collapse text-sm">
                <tbody>
                  <CompareRow
                    label="University"
                    icon={Building2}
                    render={(u) => (
                      <div className="flex items-center gap-2">
                        <UniversityLogo name={u.name} website={u.website} size="sm" />
                        <span className="font-semibold leading-tight">
                          {u.name}
                        </span>
                      </div>
                    )}
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="Location"
                    icon={MapPin}
                    render={(u) => (
                      <span className="inline-flex items-center gap-1">
                        {u.country && (
                          <CountryFlag code={u.country.code} name={u.country.name} size="xs" />
                        )}
                        <span>
                          {[u.city, u.country?.name]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </span>
                    )}
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="QS Ranking"
                    icon={TrophyIcon}
                    render={(u) =>
                      u.qsRanking ? `#${u.qsRanking}` : "—"
                    }
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="Type"
                    icon={Building2}
                    render={(u) => u.type || "—"}
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="Established"
                    icon={Calendar}
                    render={(u) => (u.establishedYear ? String(u.establishedYear) : "—")}
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="Acceptance"
                    icon={Percent}
                    render={(u) => u.acceptanceRate || "—"}
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="Tuition"
                    icon={GraduationCap}
                    render={(u) => u.tuitionFeeRange || "—"}
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="Popular Courses"
                    icon={BookOpen}
                    render={(u) =>
                      u.popularCourses.length > 0
                        ? u.popularCourses.join(", ")
                        : "—"
                    }
                    items={compareUniversities}
                  />
                  <CompareRow
                    label="Website"
                    icon={Globe}
                    render={(u) =>
                      u.website ? (
                        <a
                          href={u.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          Visit <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        "—"
                      )
                    }
                    items={compareUniversities}
                  />
                </tbody>
              </table>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={clearCompare}>
              Clear selection
            </Button>
            <Button onClick={() => setCompareOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Helper note for first-time visitors */}
      {!session && (
        <div className="mt-12 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <Compass className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Tip:</span> Log in to
            save universities to your shortlist and review them anytime from
            your dashboard. Use the compare checkbox to shortlist up to{" "}
            {MAX_COMPARE} institutions side by side.
          </p>
        </div>
      )}
    </div>
  )
}

function CompareRow({
  label,
  icon: Icon,
  render,
  items,
}: {
  label: string
  icon: React.ElementType
  render: (u: University) => React.ReactNode
  items: University[]
}) {
  return (
    <tr className="border-b border-border last:border-0">
      <td className="sticky left-0 z-10 bg-background p-3 align-top">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </div>
      </td>
      {items.map((u) => (
        <td key={u.id} className="min-w-[180px] p-3 align-top">
          {render(u)}
        </td>
      ))}
    </tr>
  )
}
