"use client"

import { useState, useEffect, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { CountryFlag } from "@/components/country-flag"
import { motion } from "framer-motion"
import {
  Award,
  Building2,
  Calendar,
  Globe2,
  GraduationCap,
  Search,
  RotateCcw,
  ExternalLink,
  Wallet,
  Clock,
  AlarmClock,
  Landmark,
  Sparkles,
  CheckCircle2,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { useStudentProfile } from "@/hooks/use-student-profile"
import { scholarshipMatch } from "@/lib/profile-signals"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type CountryOption = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
}

type ScholarshipCountry = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
} | null

type Scholarship = {
  id: string
  name: string
  provider: string | null
  countryId: string | null
  amount: string | null
  eligibility: string
  deadline: string | null
  description: string
  type: string | null
  level: string | null
  officialLink: string | null
  country: ScholarshipCountry
}

const LEVELS = ["All", "UG", "PG", "DOCTORAL"] as const
const TYPES = ["All", "Government", "University", "Private"] as const

const MONTHS: Record<string, number> = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
}

// Parse a deadline string like "May (annual)", "November (annual)",
// "Varies by program (Oct-Jan)", "October (annual)".
// Returns the next upcoming date for the matched month, or null if no month found.
function parseDeadlineDate(deadline: string | null | undefined): Date | null {
  if (!deadline) return null
  const lower = deadline.toLowerCase()
  // Match full month names first, then 3-letter abbreviations.
  let monthIdx = -1
  for (const [name, idx] of Object.entries(MONTHS)) {
    if (lower.includes(name)) {
      monthIdx = idx
      break
    }
  }
  if (monthIdx === -1) {
    const abbrMap: Record<string, number> = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    }
    for (const [abbr, idx] of Object.entries(abbrMap)) {
      // word boundary-ish match for 3-letter abbr (avoid matching "mar" inside "smart")
      const re = new RegExp(`\\b${abbr}\\b`)
      if (re.test(lower)) {
        monthIdx = idx
        break
      }
    }
  }
  if (monthIdx === -1) return null

  const now = new Date()
  let candidate = new Date(now.getFullYear(), monthIdx, 15, 23, 59, 59)
  if (candidate.getTime() < now.getTime()) {
    candidate = new Date(now.getFullYear() + 1, monthIdx, 15, 23, 59, 59)
  }
  return candidate
}

function isDeadlineSoon(deadline: string | null | undefined): boolean {
  const d = parseDeadlineDate(deadline)
  if (!d) return false
  const now = Date.now()
  const diffDays = (d.getTime() - now) / (1000 * 60 * 60 * 24)
  return diffDays >= 0 && diffDays <= 60
}

function typeVariant(t: string | null | undefined) {
  if (t === "Government") return "default" as const
  if (t === "University") return "secondary" as const
  return "outline" as const
}

function TypeIcon({
  type,
  className,
}: {
  type: string | null | undefined
  className?: string
}) {
  const Icon =
    type === "Government"
      ? Landmark
      : type === "University"
        ? GraduationCap
        : type === "Private"
          ? Building2
          : Award
  return <Icon className={className} />
}

function ScholarshipSkeletonCard() {
  return (
    <Card className="rounded-2xl">
      <CardContent className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-10 w-full" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-24" />
        </div>
      </CardContent>
    </Card>
  )
}

function MetaItem({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-primary/80" />
      <span className="leading-relaxed">{children}</span>
    </div>
  )
}

export function ScholarshipsView() {
  const [qInput, setQInput] = useState("")
  const [q, setQ] = useState("")
  const [countryId, setCountryId] = useState<string>("All")
  const [level, setLevel] = useState<string>("All")
  const [type, setType] = useState<string>("All")
  const [selected, setSelected] = useState<Scholarship | null>(null)

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ---
  // Scholarships matching the student's level (UG/PG/DOCTORAL) and target
  // countries float to the top with a badge, while no filters are active.
  const { profile, signals } = useStudentProfile()
  const personalizing =
    !!profile && countryId === "All" && level === "All" && type === "All" && !q

  useEffect(() => {
    const t = setTimeout(() => setQ(qInput.trim()), 300)
    return () => clearTimeout(t)
  }, [qInput])

  // Load countries for filter dropdown (lightweight endpoint).
  const { data: countries } = useQuery<CountryOption[]>({
    queryKey: ["countries-list"],
    queryFn: async () => {
      const res = await fetch("/api/countries/list")
      if (!res.ok) throw new Error("Failed to load countries")
      return res.json()
    },
    staleTime: 5 * 60_000,
  })

  const { data, isLoading, isError, refetch, isFetching } = useQuery<Scholarship[]>({
    queryKey: ["scholarships", { q, countryId, level, type }],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (q) params.set("q", q)
      if (countryId && countryId !== "All") params.set("countryId", countryId)
      if (level && level !== "All") params.set("level", level)
      if (type && type !== "All") params.set("type", type)
      const res = await fetch(`/api/scholarships?${params.toString()}`)
      if (!res.ok) throw new Error("Failed to load scholarships")
      return res.json()
    },
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  })

  useEffect(() => {
    if (isError) toast.error("Failed to load scholarships. Please retry.")
  }, [isError])

  const scholarships = data ?? []
  const resetFilters = () => {
    setQInput("")
    setCountryId("All")
    setLevel("All")
    setType("All")
  }

  const sorted = useMemo(() => {
    // Sort: profile matches first ("match" > "level"), then soon deadlines,
    // then alphabetical.
    return [...scholarships].sort((a, b) => {
      const sigRank = (x: "match" | "level" | null) =>
        x === "match" ? 0 : x === "level" ? 1 : 2
      const aSig = personalizing
        ? scholarshipMatch({ level: a.level, countryName: a.country?.name || null }, signals)
        : null
      const bSig = personalizing
        ? scholarshipMatch({ level: b.level, countryName: b.country?.name || null }, signals)
        : null
      if (sigRank(aSig) !== sigRank(bSig)) return sigRank(aSig) - sigRank(bSig)
      const aSoon = isDeadlineSoon(a.deadline) ? 0 : 1
      const bSoon = isDeadlineSoon(b.deadline) ? 0 : 1
      if (aSoon !== bSoon) return aSoon - bSoon
      return a.name.localeCompare(b.name)
    })
  }, [scholarships, personalizing, signals])

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      {/* Header */}
      <header className="mb-8 space-y-3">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
          <Award className="size-3.5" />
          SCHOLARSHIPS
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Scholarships &amp; <span className="gradient-text">Financial Assistance</span>
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          Discover government, university, and private funding opportunities for
          studying in India and abroad. Filter by country, study level, or
          provider type, and apply before the deadline.
        </p>
      </header>

      {/* Personalised banner */}
      {personalizing && (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <span className="font-medium">Personalised from your profile:</span>{" "}
            scholarships for your level
            {signals.educationLevelLabel ? ` (${signals.educationLevelLabel})` : ""}
            {signals.studyCountryNames.length > 0
              ? ` and target countries (${signals.studyCountryNames.join(", ")})`
              : ""}
            {profile?.scholarshipNeeded ? " — including scholarship-dependent options." : " are shown first."}
          </div>
        </div>
      )}

      {/* Filter bar */}
      <Card className="mb-8 rounded-2xl">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto] lg:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Search scholarships, providers..."
                className="pl-9"
                aria-label="Search scholarships"
              />
            </div>
            <Select value={countryId} onValueChange={setCountryId}>
              <SelectTrigger className="w-full lg:w-[180px]" aria-label="Filter by country">
                <SelectValue placeholder="Country" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Countries</SelectItem>
                {countries?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="mr-1 inline-flex"><CountryFlag code={c.code} name={c.name} size="xs" /></span>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="w-full lg:w-[140px]" aria-label="Filter by level">
                <SelectValue placeholder="Level" />
              </SelectTrigger>
              <SelectContent>
                {LEVELS.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l === "All" ? "All Levels" : l === "DOCTORAL" ? "Doctoral" : l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="w-full lg:w-[160px]" aria-label="Filter by type">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t === "All" ? "All Types" : t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={resetFilters}
                className="shrink-0"
                aria-label="Reset filters"
              >
                <RotateCcw className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results meta */}
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {isLoading ? (
            "Loading scholarships..."
          ) : (
            <>
              Showing{" "}
              <span className="font-semibold text-foreground">{scholarships.length}</span>{" "}
              {scholarships.length === 1 ? "scholarship" : "scholarships"}
              {type !== "All" && (
                <>
                  {" · "}
                  <span className="font-semibold text-foreground">{type}</span>
                </>
              )}
              {level !== "All" && (
                <>
                  {" · "}
                  <span className="font-semibold text-foreground">{level === "DOCTORAL" ? "Doctoral" : level}</span>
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
            <ScholarshipSkeletonCard key={i} />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="rounded-full bg-muted p-4">
              <Search className="size-6 text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-base font-semibold">No scholarships found</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Try widening your filters or search terms.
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
          {sorted.map((s, idx) => {
            const soon = isDeadlineSoon(s.deadline)
            const sig = personalizing
              ? scholarshipMatch({ level: s.level, countryName: s.country?.name || null }, signals)
              : null
            return (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.3) }}
              >
                <Card
                  className="card-hover h-full cursor-pointer rounded-2xl"
                  onClick={() => setSelected(s)}
                  tabIndex={0}
                  role="button"
                  aria-label={`View details for ${s.name}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      setSelected(s)
                    }
                  }}
                >
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={typeVariant(s.type)} className="rounded-full">
                        <TypeIcon type={s.type} className="size-3" />
                        {s.type ?? "Other"}
                      </Badge>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {sig && (
                          <Badge className="rounded-full font-medium">
                            <Sparkles className="size-3" />
                            {sig === "match" ? "Matches your profile" : "Your level"}
                          </Badge>
                        )}
                        {s.level && (
                          <Badge variant="outline" className="rounded-full">
                            {s.level === "DOCTORAL" ? "Doctoral" : s.level}
                          </Badge>
                        )}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold leading-snug text-foreground">
                        {s.name}
                      </h3>
                      {s.provider && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Building2 className="size-3.5" />
                          {s.provider}
                        </p>
                      )}
                    </div>

                    {s.amount && (
                      <div className="rounded-lg bg-primary/5 px-3 py-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-primary">
                          <Wallet className="size-3" />
                          Award
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-foreground">
                          {s.amount}
                        </p>
                      </div>
                    )}

                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {s.description}
                    </p>

                    <div className="mt-auto flex flex-col gap-1.5 border-t pt-3">
                      <MetaItem icon={Globe2}>
                        {s.country ? (
                          <>
                            <span className="mr-1 inline-flex"><CountryFlag code={s.country.code} name={s.country.name} size="xs" /></span>
                            {s.country.name}
                          </>
                        ) : (
                          "Global / Multiple countries"
                        )}
                      </MetaItem>
                      {s.deadline && (
                        <div className="flex items-center justify-between gap-2">
                          <MetaItem icon={Calendar}>{s.deadline}</MetaItem>
                          {soon && (
                            <Badge className="shrink-0 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
                              <AlarmClock className="size-3" />
                              Apply soon
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Detail dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto scroll-thin p-0 sm:max-w-2xl">
          {selected && <ScholarshipDetail scholarship={selected} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ScholarshipDetail({ scholarship: s }: { scholarship: Scholarship }) {
  const soon = isDeadlineSoon(s.deadline)

  return (
    <div>
      {/* Hero header */}
      <div className="border-b bg-gradient-to-br from-primary/5 via-transparent to-chart-2/5 p-6">
        <DialogHeader className="gap-3 p-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={typeVariant(s.type)} className="rounded-full">
              <TypeIcon type={s.type} className="size-3" />
              {s.type ?? "Other"}
            </Badge>
            {s.level && (
              <Badge variant="outline" className="rounded-full">
                <GraduationCap className="size-3" />
                {s.level === "DOCTORAL" ? "Doctoral" : s.level}
              </Badge>
            )}
            {soon && (
              <Badge className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
                <AlarmClock className="size-3" />
                Apply soon
              </Badge>
            )}
          </div>
          <DialogTitle className="text-2xl font-bold tracking-tight">
            {s.name}
          </DialogTitle>
          {s.provider && (
            <DialogDescription className="flex items-center gap-1.5 text-sm">
              <Building2 className="size-4" />
              Provided by {s.provider}
            </DialogDescription>
          )}
        </DialogHeader>

        {s.amount && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl border bg-background/60 px-4 py-2">
            <Wallet className="size-5 text-primary" />
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Award Amount
              </div>
              <div className="text-base font-semibold text-foreground">
                {s.amount}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="space-y-5 p-6 pt-5">
        {/* Quick facts grid */}
        <div className="grid gap-3 sm:grid-cols-2">
          {s.country && (
            <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3">
              <Globe2 className="mt-0.5 size-4 text-primary" />
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Country
                </div>
                <div className="text-sm font-medium text-foreground">
                  <span className="mr-1 inline-flex"><CountryFlag code={s.country.code} name={s.country.name} size="xs" /></span>
                  {s.country.name}
                  {s.country.region && (
                    <span className="text-muted-foreground"> · {s.country.region}</span>
                  )}
                </div>
              </div>
            </div>
          )}
          {s.deadline && (
            <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3">
              <Calendar className="mt-0.5 size-4 text-primary" />
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Deadline
                </div>
                <div className="text-sm font-medium text-foreground">
                  {s.deadline}
                </div>
              </div>
            </div>
          )}
          {s.type && (
            <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3">
              <Award className="mt-0.5 size-4 text-primary" />
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Type
                </div>
                <div className="text-sm font-medium text-foreground">{s.type}</div>
              </div>
            </div>
          )}
          {s.level && (
            <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3">
              <GraduationCap className="mt-0.5 size-4 text-primary" />
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Study Level
                </div>
                <div className="text-sm font-medium text-foreground">
                  {s.level === "DOCTORAL" ? "Doctoral" : s.level === "All" ? "All Levels" : s.level}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* About */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" />
            About this scholarship
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {s.description}
          </p>
        </div>

        {/* Eligibility */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <CheckCircle2 className="size-4 text-primary" />
            Eligibility
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {s.eligibility}
          </p>
        </div>

        {/* CTA */}
        {s.officialLink && (
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <a
                href={s.officialLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="size-4" />
                Apply / Learn More
              </a>
            </Button>
            {s.deadline && (
              <div className="flex items-center gap-1.5 rounded-md border bg-muted/40 px-3 text-xs text-muted-foreground">
                <Clock className="size-3.5" />
                Deadline: <span className="font-medium text-foreground">{s.deadline}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
