"use client"

import * as React from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { toast } from "sonner"
import { CountryFlag } from "@/components/country-flag"
import {
  ArrowRight,
  BookOpen,
  Building2,
  ChevronDown,
  Compass,
  Gauge,
  Globe2,
  GraduationCap,
  HelpCircle,
  Info,
  Lightbulb,
  Loader2,
  MapPin,
  PiggyBank,
  Save,
  School,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

// ---------------- Types ----------------

type Profile = {
  id?: string
  userId?: string
  educationLevel: string | null
  currentQualification: string | null
  fieldOfInterest: string | null
  preferredCountries: string | null
  budgetRange: string | null
  careerGoals: string | null
}

type MyData = {
  purchases: any[]
  attempts: Array<{
    id: string
    testId: string
    score: number | null
    status: string
    completedAt: string | null
    test: { id: string; name: string; category: string }
    results: any
  }>
}

type Breakdown = {
  career: number
  reputation: number
  admission: number
  affordability: number
  safety: number
  prospects: number
}

type RecommendedCourse = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  avgFees: string | null
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
  careerProspects: string[]
}

type RecommendedUni = {
  id: string
  name: string
  city: string | null
  qsRanking: number | null
  ranking: string | null
  type: string | null
  tuitionFeeRange: string | null
  popularCourses: string[]
  acceptanceRate: string | null
  establishedYear: number | null
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
  fitScore: number
  breakdown: Breakdown
  reasons: string[]
}

type RecommendationResult = {
  courses: RecommendedCourse[]
  universities: RecommendedUni[]
  careers: string[]
  rationale: string
  sources?: string
  personalized: boolean
  weights?: Record<string, number>
}

// ---------------- Constants ----------------

const LEVELS = [
  { value: "10th", label: "Class 10th / O-Level" },
  { value: "12th", label: "Class 12th / A-Level" },
  { value: "UG", label: "Undergraduate" },
  { value: "PG", label: "Postgraduate" },
  { value: "Other", label: "Other" },
]

const FIELDS = [
  "Engineering",
  "Computer Science / IT",
  "Medicine & Health",
  "Business & Management",
  "Law",
  "Design & Arts",
  "Sciences",
  "Humanities & Social Sciences",
  "Hospitality & Tourism",
  "Architecture",
]

const BUDGET_OPTIONS = [
  { value: "Under ₹5L", label: "Under ₹5 Lakhs / year" },
  { value: "₹5-15L", label: "₹5–15 Lakhs / year" },
  { value: "₹15-30L", label: "₹15–30 Lakhs / year" },
  { value: "₹30L+", label: "₹30 Lakhs+ / year" },
]

const PRIORITIES = [
  { key: "Career alignment", label: "Career alignment", icon: Target },
  { key: "Reputation", label: "Reputation", icon: Trophy },
  { key: "Affordability", label: "Affordability", icon: PiggyBank },
  { key: "Post-study work", label: "Post-study work", icon: TrendingUp },
  { key: "Safety", label: "Safety", icon: ShieldCheck },
] as const

function emptyProfile(): Profile {
  return {
    educationLevel: null,
    currentQualification: null,
    fieldOfInterest: null,
    preferredCountries: null,
    budgetRange: null,
    careerGoals: null,
  }
}

// ---------------- Main ----------------

export function RecommendationsView() {
  const params = useAppStore((s) => s.params)
  const session = useAppStore((s) => s.session)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)

  const [profile, setProfile] = React.useState<Profile>(emptyProfile())
  const [priorities, setPriorities] = React.useState<string[]>([])
  const [selectedAttemptId, setSelectedAttemptId] = React.useState<string>("")
  const [useTestResults, setUseTestResults] = React.useState(true)
  const [result, setResult] = React.useState<RecommendationResult | null>(null)

  // Load profile (auth only)
  const { data: profileData, isLoading: profileLoading } = useQuery<{ profile: Profile | null }>({
    queryKey: ["profile", session?.id],
    queryFn: async () => {
      const r = await fetch("/api/profile")
      if (r.status === 401) return { profile: null }
      if (!r.ok) throw new Error("Failed to load profile")
      return r.json()
    },
    enabled: !!session,
  })

  // Sync profile from server → local state (key-based remount not feasible here
  // since the form lives inline; do it during render to satisfy lint rule).
  if (profileData?.profile && profileData.profile.id && profileData.profile.id !== profile.id) {
    const p = profileData.profile
    setProfile({
      id: p.id,
      userId: p.userId,
      educationLevel: p.educationLevel || null,
      currentQualification: p.currentQualification || null,
      fieldOfInterest: p.fieldOfInterest || null,
      preferredCountries: p.preferredCountries || null,
      budgetRange: p.budgetRange || null,
      careerGoals: p.careerGoals || null,
    })
  }

  // Load test attempts (auth only)
  const { data: myData } = useQuery<MyData>({
    queryKey: ["tests-my", session?.id],
    queryFn: async () => {
      const r = await fetch("/api/tests/my")
      if (!r.ok) throw new Error("Failed to load tests")
      return r.json()
    },
    enabled: !!session,
  })

  const completedAttempts = React.useMemo(
    () => (myData?.attempts || []).filter((a) => a.status === "COMPLETED"),
    [myData?.attempts]
  )

  const selectedAttempt = React.useMemo(
    () => completedAttempts.find((a) => a.id === selectedAttemptId) || completedAttempts[0],
    [completedAttempts, selectedAttemptId]
  )

  // Auto-select latest attempt if available
  if (completedAttempts.length > 0 && !selectedAttemptId) {
    setSelectedAttemptId(completedAttempts[0].id)
  }

  // Auto-run recommendations if arrived with `dims` param (from test report)
  const autoRanRef = React.useRef(false)
  React.useEffect(() => {
    if (autoRanRef.current) return
    if (params?.dims && Array.isArray(params.dims) && params.dims.length > 0) {
      autoRanRef.current = true
      // Fire a public GET with interest dims
      void runPublic(params.dims)
    }
  }, [params?.dims])

  // Mutations
  const saveProfileMutation = useMutation({
    mutationFn: async (p: Profile) => {
      const r = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(p),
      })
      if (!r.ok) throw new Error("Failed to save profile")
      return r.json()
    },
    onSuccess: () => toast.success("Profile saved"),
    onError: () => toast.error("Failed to save profile"),
  })

  const recommendMutation = useMutation({
    mutationFn: async () => {
      if (session) {
        // Save profile first so future visits are personalized
        await fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(profile),
        })
        const topDims =
          useTestResults && selectedAttempt?.results?.topDimensions
            ? selectedAttempt.results.topDimensions
            : []
        const topCareers =
          useTestResults && selectedAttempt?.results?.topCareers
            ? selectedAttempt.results.topCareers
            : []
        const r = await fetch("/api/recommendations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profile,
            topDimensions: topDims,
            topCareers,
            priorities,
          }),
        })
        if (!r.ok) throw new Error("Failed to fetch recommendations")
        return r.json() as Promise<RecommendationResult>
      } else {
        // Public path — GET with query params (priorities are ignored here)
        const search = new URLSearchParams()
        if (profile.fieldOfInterest) search.set("field", profile.fieldOfInterest)
        if (profile.educationLevel) {
          const lvl =
            profile.educationLevel === "10th" || profile.educationLevel === "12th"
              ? "UG"
              : profile.educationLevel === "UG"
                ? "PG"
                : profile.educationLevel === "PG"
                  ? "DOCTORAL"
                  : ""
          if (lvl) search.set("level", lvl)
        }
        const r = await fetch(`/api/recommendations?${search.toString()}`)
        if (!r.ok) throw new Error("Failed to fetch recommendations")
        return r.json() as Promise<RecommendationResult>
      }
    },
    onSuccess: (data) => {
      setResult(data)
      toast.success("Recommendations ready")
    },
    onError: (e: any) => toast.error(e.message || "Failed to get recommendations"),
  })

  async function runPublic(dims: string[]) {
    const search = new URLSearchParams()
    if (profile.fieldOfInterest) search.set("field", profile.fieldOfInterest)
    search.set("interests", dims.join(","))
    try {
      const r = await fetch(`/api/recommendations?${search.toString()}`)
      if (!r.ok) throw new Error("Failed")
      const data = await r.json()
      setResult(data)
    } catch {
      // ignore — user can retry
    }
  }

  function handleGetRecommendations() {
    if (!session) {
      // Allow guest browsing, but if no field specified, prompt login
      if (!profile.fieldOfInterest) {
        toast.info("Sign up for personalized recommendations, or enter a field of interest")
        setAuthOpen(true, "signup")
        return
      }
    }
    recommendMutation.mutate()
  }

  function togglePriority(key: string) {
    setPriorities((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    )
  }

  const loading = profileLoading && !!session
  const running = recommendMutation.isPending

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <Compass className="size-3.5" />
          Best-fit matching engine
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Career & Course <span className="gradient-text">Recommendations</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Tell us about yourself and we&apos;ll match you to courses, universities, and careers
          tailored to your profile, budget, and psychometric results — with transparent reasons for
          every recommendation.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        {/* Profile form */}
        <div className="space-y-4">
          {loading ? (
            <Card className="p-6">
              <Skeleton className="h-6 w-40" />
              <div className="mt-4 space-y-3">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="size-5 text-emerald-600 dark:text-emerald-400" />
                  Your Profile
                </CardTitle>
                <CardDescription>
                  {session
                    ? "We'll save this to your account and refine recommendations over time."
                    : "Sign in to save your profile and get personalized results."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="edu-level">Education level</Label>
                  <Select
                    value={profile.educationLevel || ""}
                    onValueChange={(v) => setProfile((p) => ({ ...p, educationLevel: v }))}
                  >
                    <SelectTrigger id="edu-level" className="w-full">
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      {LEVELS.map((l) => (
                        <SelectItem key={l.value} value={l.value}>
                          {l.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qual">Current qualification</Label>
                  <Input
                    id="qual"
                    placeholder="e.g. Science (PCM), B.Tech CSE"
                    value={profile.currentQualification || ""}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, currentQualification: e.target.value }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="field">Field of interest</Label>
                  <Select
                    value={profile.fieldOfInterest || ""}
                    onValueChange={(v) => setProfile((p) => ({ ...p, fieldOfInterest: v }))}
                  >
                    <SelectTrigger id="field" className="w-full">
                      <SelectValue placeholder="Select a field" />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELDS.map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="countries">Preferred countries (comma-separated)</Label>
                  <Input
                    id="countries"
                    placeholder="e.g. USA, Germany, Canada"
                    value={profile.preferredCountries || ""}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, preferredCountries: e.target.value }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="budget">Budget range (per year)</Label>
                  <Select
                    value={profile.budgetRange || ""}
                    onValueChange={(v) => setProfile((p) => ({ ...p, budgetRange: v }))}
                  >
                    <SelectTrigger id="budget" className="w-full">
                      <SelectValue placeholder="Select budget range" />
                    </SelectTrigger>
                    <SelectContent>
                      {BUDGET_OPTIONS.map((b) => (
                        <SelectItem key={b.value} value={b.value}>
                          {b.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="goals">Career goals</Label>
                  <Textarea
                    id="goals"
                    rows={3}
                    placeholder="e.g. Software Engineer / Data Scientist"
                    value={profile.careerGoals || ""}
                    onChange={(e) => setProfile((p) => ({ ...p, careerGoals: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>What matters most to you?</Label>
                    <span className="text-xs text-muted-foreground">Optional</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Pick 1–3 priorities. We&apos;ll boost those factors when scoring.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRIORITIES.map((p) => {
                      const active = priorities.includes(p.key)
                      const Icon = p.icon
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onClick={() => togglePriority(p.key)}
                          aria-pressed={active}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                            active
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
                              : "border-border bg-background text-muted-foreground hover:border-emerald-500/30 hover:text-foreground"
                          )}
                        >
                          <Icon className="size-3.5" />
                          {p.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </CardContent>
              <CardFooter className="flex flex-col gap-2.5 sm:flex-row">
                <Button
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                  onClick={handleGetRecommendations}
                  disabled={running}
                >
                  {running ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Matching...
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-4" /> Get Recommendations
                    </>
                  )}
                </Button>
                {session && (
                  <Button
                    variant="outline"
                    onClick={() => saveProfileMutation.mutate(profile)}
                    disabled={saveProfileMutation.isPending}
                  >
                    <Save className="size-4" /> Save
                  </Button>
                )}
              </CardFooter>
            </Card>
          )}

          {/* Test results integration */}
          {session && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="size-4 text-amber-500" />
                  Use my test results
                </CardTitle>
                <CardDescription>
                  Incorporate your psychometric assessment dimensions & careers.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {completedAttempts.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-4 text-sm">
                    <p className="text-muted-foreground">
                      You haven&apos;t taken any assessments yet.
                    </p>
                    <Button
                      variant="link"
                      className="mt-1 h-auto p-0 text-emerald-600 dark:text-emerald-400"
                      onClick={() => useAppStore.getState().setView("tests")}
                    >
                      Take a psychometric test for personalized results →
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <RadioGroup
                      value={useTestResults ? "yes" : "no"}
                      onValueChange={(v) => setUseTestResults(v === "yes")}
                      className="flex flex-row gap-4"
                    >
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <RadioGroupItem value="yes" /> Use my latest results
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <RadioGroupItem value="no" /> Skip
                      </label>
                    </RadioGroup>

                    {useTestResults && (
                      <div className="space-y-1.5">
                        <Label htmlFor="attempt">Select assessment</Label>
                        <Select
                          value={selectedAttemptId}
                          onValueChange={setSelectedAttemptId}
                        >
                          <SelectTrigger id="attempt" className="w-full">
                            <SelectValue placeholder="Choose an assessment" />
                          </SelectTrigger>
                          <SelectContent>
                            {completedAttempts.map((a) => (
                              <SelectItem key={a.id} value={a.id}>
                                {a.test.name} ·{" "}
                                {a.completedAt
                                  ? new Date(a.completedAt).toLocaleDateString()
                                  : "—"}{" "}
                                · {a.score ?? 0}%
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {selectedAttempt?.results?.topDimensions && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {selectedAttempt.results.topDimensions.map((d: string) => (
                              <Badge
                                key={d}
                                variant="outline"
                                className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              >
                                {d}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {!session && (
            <Card className="border-emerald-500/30 bg-emerald-500/5">
              <CardContent className="flex items-start gap-3 p-4">
                <Info className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="text-sm">
                  <p className="font-medium">Get personalized recommendations</p>
                  <p className="mt-0.5 text-muted-foreground">
                    Create an account to save your profile, take assessments, and unlock tailored
                    course and university matches.
                  </p>
                  <Button
                    variant="link"
                    className="mt-1 h-auto p-0 text-emerald-600 dark:text-emerald-400"
                    onClick={() => setAuthOpen(true, "signup")}
                  >
                    Sign up free →
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Results */}
        <div>
          {running ? (
            <ResultsSkeleton />
          ) : !result ? (
            <EmptyResults />
          ) : (
            <Results result={result} />
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------- Results ----------------

function Results({ result }: { result: RecommendationResult }) {
  const setView = useAppStore((s) => s.setView)
  const [rationaleOpen, setRationaleOpen] = React.useState(false)

  return (
    <div className="space-y-5">
      {/* Why these recommendations? expandable */}
      <Collapsible open={rationaleOpen} onOpenChange={setRationaleOpen}>
        <Card className="card-hover">
          <CollapsibleTrigger asChild>
            <button className="flex w-full items-center justify-between gap-3 p-5 text-left">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Lightbulb className="size-5" />
                </div>
                <div>
                  <CardTitle className="text-base">Why these recommendations?</CardTitle>
                  <CardDescription className="mt-0.5">
                    How the engine scored {result.universities.length} universities across 6 factors.
                  </CardDescription>
                </div>
              </div>
              <ChevronDown
                className={cn(
                  "size-5 shrink-0 text-muted-foreground transition-transform",
                  rationaleOpen && "rotate-180"
                )}
              />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="border-t pt-4">
              <p className="text-sm leading-relaxed text-foreground/80">{result.rationale}</p>
              {result.sources && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-800 dark:text-amber-200">
                  <HelpCircle className="mt-0.5 size-4 shrink-0" />
                  <p>
                    <span className="font-medium">Disclaimer:</span> {result.sources}
                  </p>
                </div>
              )}
              {result.weights && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Weights applied
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(result.weights).map(([k, v]) => (
                      <Badge key={k} variant="outline" className="text-[11px] capitalize">
                        {k}: {Math.round((v as number) * 100)}%
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Careers */}
      {result.careers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="size-5 text-emerald-600 dark:text-emerald-400" />
              Recommended careers
            </CardTitle>
            <CardDescription>Career paths that align with your inputs.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {result.careers.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-200"
                >
                  <Sparkles className="size-3.5" />
                  {c}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Courses */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="size-5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-lg font-semibold">Recommended courses</h3>
          <Badge variant="secondary" className="ml-1">
            {result.courses.length}
          </Badge>
        </div>
        {result.courses.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            No courses matched your filters. Try widening your preferences.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {result.courses.map((c, i) => (
              <motion.button
                key={c.id}
                type="button"
                onClick={() => setView("courses", { courseId: c.id })}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.04 }}
                className="text-left"
              >
                <Card className="card-hover h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant="outline"
                        className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      >
                        {c.level}
                      </Badge>
                      {c.country && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <CountryFlag code={c.country.code} name={c.country.name} size="xs" />
                          {c.country.name}
                        </span>
                      )}
                    </div>
                    <CardTitle className="mt-2 text-base leading-snug">{c.title}</CardTitle>
                    {c.field && <CardDescription>{c.field}</CardDescription>}
                  </CardHeader>
                  <CardContent>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
                    {c.careerProspects.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {c.careerProspects.slice(0, 3).map((cp) => (
                          <span
                            key={cp}
                            className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                          >
                            {cp}
                          </span>
                        ))}
                      </div>
                    )}
                  </CardContent>
                  <CardFooter>
                    <span className="inline-flex w-full items-center justify-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                      Explore course <ArrowRight className="size-4" />
                    </span>
                  </CardFooter>
                </Card>
              </motion.button>
            ))}
          </div>
        )}
      </div>

      {/* Universities */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Building2 className="size-5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-lg font-semibold">Best-fit universities</h3>
          <Badge variant="secondary" className="ml-1">
            {result.universities.length}
          </Badge>
        </div>
        {result.universities.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            No universities matched your filters.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {result.universities.map((u, i) => (
              <UniversityCard key={u.id} uni={u} index={i} />
            ))}
          </div>
        )}
      </div>

      {/* Next steps */}
      <Card className="bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent">
        <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
          <div>
            <h4 className="flex items-center gap-2 font-semibold">
              <TrendingUp className="size-4 text-emerald-600 dark:text-emerald-400" />
              Next steps
            </h4>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Browse the full catalog of courses &amp; universities, or explore scholarships.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => useAppStore.getState().setView("courses")}
            >
              <BookOpen className="size-4" /> Courses
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => useAppStore.getState().setView("universities")}
            >
              <Building2 className="size-4" /> Universities
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => useAppStore.getState().setView("scholarships")}
            >
              <Globe2 className="size-4" /> Scholarships
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------- University Card ----------------

function UniversityCard({ uni, index }: { uni: RecommendedUni; index: number }) {
  const setView = useAppStore((s) => s.setView)
  const score = uni.fitScore
  const scoreColor =
    score >= 80
      ? "text-emerald-700 dark:text-emerald-300"
      : score >= 60
        ? "text-teal-700 dark:text-teal-300"
        : "text-muted-foreground"
  const ringColor =
    score >= 80
      ? "ring-emerald-500/40 bg-emerald-500/10"
      : score >= 60
        ? "ring-teal-500/40 bg-teal-500/10"
        : "ring-border bg-muted"
  const barColor =
    score >= 80
      ? "bg-emerald-500"
      : score >= 60
        ? "bg-teal-500"
        : "bg-muted-foreground/40"

  const breakdownBars: Array<{ key: string; label: string; value: number; icon: any }> = [
    { key: "career", label: "Career", value: uni.breakdown.career, icon: Target },
    { key: "reputation", label: "Reputation", value: uni.breakdown.reputation, icon: Trophy },
    { key: "admission", label: "Admission", value: uni.breakdown.admission, icon: Gauge },
    { key: "affordability", label: "Cost", value: uni.breakdown.affordability, icon: PiggyBank },
    { key: "safety", label: "Safety", value: uni.breakdown.safety, icon: ShieldCheck },
    { key: "prospects", label: "Prospects", value: uni.breakdown.prospects, icon: TrendingUp },
  ]

  return (
    <motion.button
      type="button"
      onClick={() => setView("universities", { universityId: uni.id })}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.04 }}
      className="text-left"
    >
      <Card className="card-hover h-full">
        <CardContent className="grid grid-cols-1 gap-4 p-5 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.1fr)]">
          {/* Fit score badge */}
          <div className="flex items-center gap-3 md:flex-col md:items-center md:justify-center md:gap-2">
            <div
              className={cn(
                "flex size-20 flex-col items-center justify-center rounded-full ring-2",
                ringColor
              )}
            >
              <span className={cn("text-2xl font-bold leading-none", scoreColor)}>{score}</span>
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                fit
              </span>
            </div>
            {uni.qsRanking && (
              <Badge className="bg-emerald-600 text-white">QS #{uni.qsRanking}</Badge>
            )}
          </div>

          {/* Identity */}
          <div className="min-w-0">
            <div className="flex items-start gap-2">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <School className="size-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-semibold leading-snug">{uni.name}</h4>
                {uni.country && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="size-3" />
                    {uni.country && <CountryFlag code={uni.country.code} name={uni.country.name} size="xs" />}
                    {uni.city ? `${uni.city}, ` : ""}
                    {uni.country.name}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {uni.type && (
                <span className="flex items-center gap-1">
                  <Building2 className="size-3" /> {uni.type}
                </span>
              )}
              {uni.establishedYear && (
                <span className="flex items-center gap-1">
                  <GraduationCap className="size-3" /> Est. {uni.establishedYear}
                </span>
              )}
              {uni.tuitionFeeRange && (
                <span className="flex items-center gap-1">
                  <PiggyBank className="size-3" /> {uni.tuitionFeeRange}
                </span>
              )}
            </div>

            {/* Reasons as chips */}
            {uni.reasons.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {uni.reasons.map((r, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-200"
                  >
                    <Sparkles className="size-3" />
                    {r}
                  </span>
                ))}
              </div>
            )}

            <p className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-emerald-700 dark:text-emerald-300">
              View university <ArrowRight className="size-4" />
            </p>
          </div>

          {/* Breakdown bars */}
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Factor breakdown
            </p>
            <div className="space-y-1.5">
              {breakdownBars.map((b) => (
                <div key={b.key} className="grid grid-cols-[64px_1fr_24px] items-center gap-2">
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <b.icon className="size-3" />
                    {b.label}
                  </span>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full", barColor)}
                      style={{ width: `${Math.max(2, Math.min(100, b.value))}%` }}
                    />
                  </div>
                  <span className="text-right text-[11px] tabular-nums text-muted-foreground">
                    {b.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.button>
  )
}

// ---------------- Skeletons / Empty ----------------

function ResultsSkeleton() {
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-1.5 h-4 w-5/6" />
      </Card>
      <Skeleton className="h-24 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="mt-3 h-5 w-3/4" />
            <Skeleton className="mt-2 h-4 w-full" />
            <Skeleton className="mt-1 h-4 w-2/3" />
          </Card>
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="p-5">
            <div className="flex gap-4">
              <Skeleton className="size-20 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

function EmptyResults() {
  const setView = useAppStore((s) => s.setView)
  return (
    <Card className="card-hover flex h-full min-h-[400px] flex-col items-center justify-center p-8 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
        <Compass className="size-7" />
      </div>
      <h3 className="text-lg font-semibold">Your recommendations will appear here</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Fill in your profile on the left and click <span className="font-medium text-foreground">Get Recommendations</span> to see matched courses, universities, and careers — each with a transparent fit score and reasons.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setView("tests")}>
          <Trophy className="size-4" /> Take an assessment
        </Button>
        <Button variant="outline" size="sm" onClick={() => setView("courses")}>
          <BookOpen className="size-4" /> Browse courses
        </Button>
      </div>
    </Card>
  )
}
