"use client"

/**
 * Opportunities View — curated external portal directory
 * =======================================================
 * Lists verified external internship, job, skill, and career-resource
 * portals. EduCompass does not own or control these listings — students
 * must always verify opportunities on the official portal.
 */

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Briefcase,
  ExternalLink,
  Building2,
  Tag,
  ShieldCheck,
  CalendarCheck,
  Info,
  SearchX,
  Globe,
} from "lucide-react"
import { cn } from "@/lib/utils"

type ExternalResource = {
  id: string
  resourceType: string
  name: string
  description: string | null
  url: string
  category: string | null
  provider: string | null
  isVerified: boolean
  lastVerifiedDate: string | null
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

type FilterType = "all" | "internship-portal" | "job-portal" | "skill-platform" | "career-resource"

const FILTERS: { id: FilterType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "internship-portal", label: "Internship Portals" },
  { id: "job-portal", label: "Job Portals" },
  { id: "skill-platform", label: "Skill Platforms" },
  { id: "career-resource", label: "Career Resources" },
]

const RESOURCE_TYPE_LABELS: Record<string, string> = {
  "internship-portal": "Internship Portal",
  "job-portal": "Job Portal",
  "skill-platform": "Skill Platform",
  "career-resource": "Career Resource",
}

function resourceTypeLabel(t: string): string {
  return RESOURCE_TYPE_LABELS[t] || t
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i} className="rounded-2xl">
          <CardHeader>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-2 h-5 w-3/4" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="mt-2 h-9 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function OpportunitiesView() {
  const [filter, setFilter] = useState<FilterType>("all")

  const { data, isLoading, isError } = useQuery<{ resources: ExternalResource[] }>({
    queryKey: ["external-resources", filter],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (filter !== "all") params.set("resourceType", filter)
      const url = `/api/external-resources${params.toString() ? `?${params.toString()}` : ""}`
      const r = await fetch(url)
      if (!r.ok) throw new Error("Failed to load opportunities")
      return r.json()
    },
    retry: 1,
  })

  const resources = data?.resources ?? []

  if (isError) {
    toast.error("Failed to load opportunities. Please try again.")
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600">
          <Briefcase className="h-3.5 w-3.5" />
          Internship & Job Opportunities
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Internship & Job Opportunities</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A curated directory of verified external portals for internships, jobs, skill-building, and career growth.
        </p>
      </header>

      {/* Notice */}
      <Card className="mb-6 rounded-2xl border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/40">
        <CardContent className="flex items-start gap-2 p-4 text-xs text-amber-800 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            These are external official portals. EduCompass does not own or control these listings.
            Always verify opportunities on the official portal.
          </span>
        </CardContent>
      </Card>

      {/* Filter tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = filter === f.id
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                active
                  ? "border-emerald-600 bg-emerald-600 text-emerald-50"
                  : "border-border bg-background text-muted-foreground hover:border-emerald-400 hover:text-emerald-700",
              )}
            >
              {f.label}
            </button>
          )
        })}
      </div>

      {/* Loading */}
      {isLoading && <SkeletonGrid />}

      {/* Error */}
      {isError && !isLoading && (
        <Card className="rounded-2xl border-destructive/40">
          <CardContent className="flex items-center gap-3 p-6 text-sm text-destructive">
            <SearchX className="h-5 w-5" />
            Something went wrong while loading opportunities. Please try again.
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {!isLoading && !isError && resources.length === 0 && (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950">
              <Briefcase className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">No opportunities here yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {filter === "all"
                  ? "Check back soon — we are curating verified portals for you."
                  : `No ${FILTERS.find((f) => f.id === filter)?.label.toLowerCase()} listed yet. Try another category.`}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Grid */}
      {!isLoading && !isError && resources.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((r) => (
            <Card key={r.id} className="flex flex-col rounded-2xl transition-shadow hover:shadow-md">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
                  >
                    {resourceTypeLabel(r.resourceType)}
                  </Badge>
                  {r.isVerified && (
                    <Badge className="gap-1 bg-emerald-600 text-emerald-50 hover:bg-emerald-600">
                      <ShieldCheck className="h-3 w-3" /> Verified
                    </Badge>
                  )}
                </div>
                <CardTitle className="mt-2 line-clamp-2 text-base leading-snug">
                  {r.name}
                </CardTitle>
                {r.description && (
                  <CardDescription className="line-clamp-3">
                    {r.description}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3">
                <div className="mt-auto space-y-1.5 text-xs text-muted-foreground">
                  {r.provider && (
                    <div className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{r.provider}</span>
                    </div>
                  )}
                  {r.category && (
                    <div className="flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{r.category}</span>
                    </div>
                  )}
                  {r.lastVerifiedDate && (
                    <div className="flex items-center gap-1.5">
                      <CalendarCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>Last verified: {r.lastVerifiedDate}</span>
                    </div>
                  )}
                </div>

                <Button
                  asChild
                  className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700"
                >
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" /> Visit Portal
                  </a>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Footer hint */}
      {!isLoading && !isError && resources.length > 0 && (
        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Globe className="h-3.5 w-3.5" />
          Listings link to external portals — EduCompass does not control their content.
        </p>
      )}
    </div>
  )
}
