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
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
} from "lucide-react"

type Country = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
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
  acceptanceRate: string | null
  popularCourses: string[]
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
  // Pre-filter from store params (e.g. when navigating from abroad view)
  const [countryId, setCountryId] = useState(
    params?.countryId ? String(params.countryId) : "all"
  )
  const [sort, setSort] = useState("ranking")
  const [selected, setSelected] = useState<University | null>(null)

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
    if (countryId && countryId !== "all") p.set("countryId", countryId)
    if (sort) p.set("sort", sort)
    return p.toString()
  }, [debouncedQ, countryId, sort])

  // Fetch universities with filters
  const { data: universities = [], isLoading } = useQuery<University[]>({
    queryKey: ["universities", queryString],
    queryFn: async () => {
      const r = await fetch(`/api/universities?${queryString}`)
      if (!r.ok) throw new Error("Failed to load universities")
      return r.json()
    },
  })

  // Save / unsave mutation with optimistic UI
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
    setSort("ranking")
  }

  const hasFilters =
    q.trim() !== "" || countryId !== "all" || sort !== "ranking"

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
          Discover leading universities across the world. Compare rankings,
          tuition, acceptance rates and popular programs to shortlist the right
          campuses for your application.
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

              {/* Country */}
              <Select value={countryId} onValueChange={setCountryId}>
                <SelectTrigger
                  className="w-full lg:w-[210px]"
                  aria-label="Country"
                >
                  <SelectValue placeholder="Country" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All countries</SelectItem>
                  {countries.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="mr-1">{c.flagEmoji || "🌍"}</span>
                      {c.name}
                    </SelectItem>
                  ))}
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
          </CardContent>
        </Card>
      </div>

      {/* Result count */}
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
              Loading universities...
            </span>
          ) : (
            <>
              <span className="font-semibold text-foreground">
                {universities.length}
              </span>{" "}
              universit{universities.length === 1 ? "y" : "ies"} found
            </>
          )}
        </p>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <UniversityCardSkeleton key={i} />
          ))}
        </div>
      ) : universities.length === 0 ? (
        <EmptyState onReset={clearFilters} />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {universities.map((uni, idx) => {
            const saved = isSaved(uni.id)
            return (
              <motion.div
                key={uni.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.3) }}
              >
                <Card
                  className="card-hover group relative h-full cursor-pointer rounded-2xl"
                  onClick={() => setSelected(uni)}
                >
                  <CardHeader>
                    {/* QS ranking badge */}
                    {uni.qsRanking && (
                      <div className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                        <Trophy className="h-3.5 w-3.5" />
                        QS #{uni.qsRanking}
                      </div>
                    )}
                    <div className="flex items-start gap-3">
                      <Avatar className="h-12 w-12 shrink-0 border border-border bg-primary/10">
                        <AvatarFallback className="bg-transparent text-sm font-bold text-primary">
                          {initialsOf(uni.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <CardTitle className="line-clamp-2 text-base leading-snug">
                          {uni.name}
                        </CardTitle>
                        <CardDescription className="mt-1 flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {uni.country?.flagEmoji
                              ? `${uni.country.flagEmoji} `
                              : ""}
                            {[uni.city, uni.country?.name]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {uni.type && (
                        <Badge
                          variant="outline"
                          className="bg-accent/40"
                        >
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
                    className="absolute right-3 top-3 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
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
                  <Avatar className="h-14 w-14 shrink-0 border border-border bg-primary/10">
                    <AvatarFallback className="bg-transparent text-base font-bold text-primary">
                      {initialsOf(selected.name)}
                    </AvatarFallback>
                  </Avatar>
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
                          {selected.country.flagEmoji}{" "}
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

      {/* Helper note for first-time visitors */}
      {!session && (
        <div className="mt-12 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <Compass className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Tip:</span> Log in to
            save universities to your shortlist and review them anytime from
            your dashboard.
          </p>
        </div>
      )}
    </div>
  )
}
