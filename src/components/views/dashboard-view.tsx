"use client"

import { useMemo, useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { toast } from "sonner"
import {
  BookMarked,
  Building2,
  ClipboardCheck,
  CreditCard,
  GraduationCap,
  Trash2,
  PlayCircle,
  FileBarChart,
  Save,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  Target,
  TrendingUp,
  Briefcase,
  Compass,
  Route,
  Wrench,
  UserCheck,
  History,
  ChevronRight,
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import { VIEW_MODULE_MAP } from "@/lib/tenant/module-view-map"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { StudentDashboardDemo } from "@/components/dashboard-demo"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

type Profile = {
  id: string
  userId: string
  // Legacy
  educationLevel: string | null
  currentQualification: string | null
  fieldOfInterest: string | null
  preferredCountries: string | null
  budgetRange: string | null
  careerGoals: string | null
  testScores: any
  // Onboarding fields
  phone: string | null
  preferredChannel: string | null
  currentGrade: string | null
  schoolName: string | null
  educationBoard: string | null
  gpaOrScores: string | null
  parentName: string | null
  parentRelationship: string | null
  parentPhone: string | null
  parentEmail: string | null
  parentInvolved: string | null
  targetLevel: string | null
  intendedField: string | null
  examsPlanned: string[] | null
  studyDestination: string | null
  targetCountries: string[] | null
  universityTier: string | null
  intakeTerm: string | null
  budgetTotal: string | null
  fundingMechanism: string | null
  extracurriculars: string | null
  careerObjective: string | null
  onboardingComplete: boolean
  profileCompletion?: number
  createdAt: string
  updatedAt: string
}

type SavedItemT = {
  id: string
  itemType: string
  itemId: string
  title: string
  subtitle: string | null
  meta: string | null
  createdAt: string
}

type PurchaseT = {
  id: string
  userId: string
  testId: string
  amount: number
  currency: string
  paymentStatus: string
  transactionId: string | null
  purchasedAt: string
  test: {
    id: string
    name: string
    category: string
    price: number
  }
  attempt: {
    id: string
    score: number | null
    status: string
    completedAt: string | null
  } | null
}

type ActivityT = {
  id: string
  activityType: string
  description: string | null
  createdAt: string
}

type DashboardData = {
  user: { id: string; name: string; email: string; role: string; phone: string | null }
  profile: Profile | null
  savedItems: SavedItemT[]
  purchases: PurchaseT[]
  attempts: any[]
  counsellor?: { name: string; organisation: string | null; specialisation: string | null } | null
  recentActivity?: ActivityT[]
  latestCourseRecs?: Array<{ id: string; courseTitle: string; matchScore: number; recommendationDate: string }>
  latestCareerRecs?: Array<{ id: string; careerName: string; matchScore: number; recommendationDate: string }>
}

async function fetchDashboard(): Promise<DashboardData> {
  const res = await fetch("/api/dashboard")
  if (!res.ok) throw new Error("Failed to load dashboard")
  return res.json()
}

function formatPrice(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${currency} ${amount}`
  }
}

function formatDate(iso?: string | null) {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  } catch {
    return "—"
  }
}

function activityLabel(type: string): string {
  const map: Record<string, string> = {
    "profile-update": "Updated profile",
    "skill-added": "Added a skill",
    "assessment-completed": "Completed an assessment",
    "course-saved": "Saved a course",
    "career-saved": "Saved a career",
    "roadmap-progress": "Made roadmap progress",
  }
  return map[type] || type.replace(/-/g, " ")
}

function CompletionRing({ value, size = 72 }: { value: number; size?: number }) {
  const stroke = 6
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.min(100, Math.max(0, value))
  const filled = (v / 100) * c
  const color = v >= 80 ? "text-emerald-500" : v >= 50 ? "text-amber-500" : "text-rose-500"
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="stroke-muted" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className={cn(color, "transition-all duration-700")}
          stroke="currentColor"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c - filled}`}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-sm font-bold leading-none">{Math.round(v)}%</span>
        <span className="text-[8px] uppercase tracking-wide text-muted-foreground">profile</span>
      </div>
    </div>
  )
}

export function DashboardView() {
  const setView = useAppStore((s) => s.setView)
  const session = useAppStore((s) => s.session)
  // Phase 4: institution module availability (null = platform default)
  const moduleState = useAppStore((s) => s.moduleState)
  const viewAllowed = (v: string) =>
    !moduleState?.enforced || moduleState.modules[VIEW_MODULE_MAP[v]] !== false
  const qc = useQueryClient()

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: fetchDashboard,
    enabled: !!session,
  })

  const unsaveMutation = useMutation({
    mutationFn: async (vars: { itemType: string; itemId: string }) => {
      const res = await fetch("/api/saved", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(vars),
      })
      if (!res.ok) throw new Error("Failed to remove")
      return res.json()
    },
    onSuccess: () => {
      toast.success("Removed from saved items")
      qc.invalidateQueries({ queryKey: ["dashboard"] })
      qc.invalidateQueries({ queryKey: ["saved-list"] })
    },
    onError: () => toast.error("Could not remove item"),
  })

  const firstName = data?.user?.name?.split(" ")[0] || session?.name?.split(" ")[0] || "there"

  if (isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h2 className="text-2xl font-bold">Couldn’t load your dashboard</h2>
        <p className="mt-2 text-muted-foreground">
          Something went wrong while fetching your data.
        </p>
        <Button className="mt-6" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    )
  }

  const savedCourses = data?.savedItems?.filter((s) => s.itemType === "COURSE") ?? []
  const savedUniversities =
    data?.savedItems?.filter((s) => s.itemType === "UNIVERSITY") ?? []
  const purchasedCount = data?.purchases?.length ?? 0
  const completedCount =
    data?.purchases?.filter((p) => p.attempt?.status === "COMPLETED").length ?? 0

  const completion = data?.profile?.profileCompletion ?? 0
  const hasCareerRecs = (data?.latestCareerRecs?.length ?? 0) > 0
  const hasCourseRecs = (data?.latestCourseRecs?.length ?? 0) > 0
  const activity = data?.recentActivity ?? []

  // ---- Next steps checklist (what to do next, computed from real data) ----
  const nextSteps = [
    {
      key: "profile",
      label: "Complete your profile",
      desc:
        completion >= 80
          ? "Your profile is in great shape"
          : "Add your academic background, skills and interests",
      done: completion >= 80,
      action: () => setView("my-profile"),
      icon: Wrench,
    },
    {
      key: "explore",
      label: "Explore courses",
      desc: hasCourseRecs
        ? "Review your latest course matches"
        : "Run the AI Course Finder to get matches",
      done: hasCourseRecs || savedCourses.length > 0,
      action: () => setView("finder"),
      icon: BookMarked,
    },
    {
      key: "careers",
      label: "Find suitable careers",
      desc: hasCareerRecs
        ? "Revisit your career matches and skill gaps"
        : "Take the Career Predictor to discover your fit",
      done: hasCareerRecs,
      action: () => setView("predictor"),
      icon: Target,
    },
    {
      key: "skills",
      label: "Improve your skills",
      desc: "Follow a learning roadmap for your career goal",
      done: false,
      action: () => setView("roadmap"),
      icon: Route,
    },
  ]
  // Phase 4: hide next-steps whose target module is disabled
  const visibleSteps = nextSteps.filter((s) => {
    const target =
      s.key === "profile" ? "my-profile" : s.key === "explore" ? "finder" : s.key === "careers" ? "predictor" : s.key === "skills" ? "roadmap" : null
    return !target || viewAllowed(target)
  })
  const completedSteps = visibleSteps.filter((s) => s.done).length

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Welcome header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-8"
      >
        <div className="hero-grid pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-medium text-primary">
              <Sparkles className="h-4 w-4" />
              Your personalized hub
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              Welcome back, <span className="gradient-text">{firstName}</span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {data?.user?.email || session?.email}
              {data?.user?.phone ? ` · ${data.user.phone}` : ""}
            </p>
            {data?.counsellor && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <UserCheck className="h-3.5 w-3.5" />
                Your counsellor: {data.counsellor.name}
                {data.counsellor.organisation ? ` · ${data.counsellor.organisation}` : ""}
              </p>
            )}
          </div>
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex flex-col items-center">
              <CompletionRing value={completion} size={76} />
              <button
                onClick={() => setView("my-profile")}
                className="mt-1 text-[11px] font-medium text-primary underline-offset-2 hover:underline"
              >
                {completion >= 80 ? "View profile" : "Complete profile"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {viewAllowed("tests") && (
                <Button onClick={() => setView("tests")}>
                  <ClipboardCheck className="h-4 w-4" />
                  Take an Assessment
                </Button>
              )}
              {viewAllowed("finder") && (
                <Button variant="outline" onClick={() => setView("finder")}>
                  <Sparkles className="h-4 w-4" />
                  AI Course Finder
                </Button>
              )}
              {viewAllowed("predictor") && (
                <Button variant="outline" onClick={() => setView("predictor")}>
                  <Target className="h-4 w-4" />
                  Career Predictor
                </Button>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Next steps — know exactly what to do next */}
      <Card className="mt-6">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Compass className="h-4 w-4 text-primary" />
            Your next steps
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleSteps.map((step) => {
              const Icon = step.icon
              return (
                <button
                  key={step.key}
                  onClick={step.action}
                  className={cn(
                    "group flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all hover:border-primary/40 hover:shadow-sm",
                    step.done && "bg-emerald-500/5 border-emerald-500/30",
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <div
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-lg",
                        step.done
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-primary/10 text-primary",
                      )}
                    >
                      {step.done ? <CheckCircle2 className="h-4.5 w-4.5" /> : <Icon className="h-4.5 w-4.5" />}
                    </div>
                    {step.done ? (
                      <Badge className="border-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        Done
                      </Badge>
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    )}
                  </div>
                  <p className="text-sm font-semibold leading-tight">{step.label}</p>
                  <p className="text-xs leading-snug text-muted-foreground">{step.desc}</p>
                </button>
              )
            })}
          </div>
          {completedSteps === nextSteps.length && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              All steps complete — keep exploring and growing!
            </p>
          )}
        </CardContent>
      </Card>

      {/* Continue where you left off */}
      {(activity.length > 0 || hasCourseRecs || hasCareerRecs) && (
        <Card className="mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-primary" />
              Continue where you left off
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Latest recommendations */}
              <div className="space-y-2">
                {hasCareerRecs &&
                  data!.latestCareerRecs!.slice(0, 2).map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setView("predictor")}
                      className="flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors hover:bg-accent"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{r.careerName}</p>
                        <p className="text-xs text-muted-foreground">Career match from your last assessment</p>
                      </div>
                      <Badge className="shrink-0 bg-primary/10 text-primary">{r.matchScore}%</Badge>
                    </button>
                  ))}
                {hasCourseRecs &&
                  data!.latestCourseRecs!.slice(0, 2).map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setView("finder")}
                      className="flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors hover:bg-accent"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{r.courseTitle}</p>
                        <p className="text-xs text-muted-foreground">Course match from AI Course Finder</p>
                      </div>
                      <Badge className="shrink-0 bg-primary/10 text-primary">{r.matchScore}%</Badge>
                    </button>
                  ))}
              </div>

              {/* Recent activity */}
              {activity.length > 0 && (
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {activity.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">{activityLabel(a.activityType)}</p>
                        {a.description && (
                          <p className="truncate text-[11px] text-muted-foreground">{a.description}</p>
                        )}
                      </div>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {formatDate(a.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats row */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Saved Courses"
          value={isLoading ? null : savedCourses.length}
          icon={<BookMarked className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Saved Universities"
          value={isLoading ? null : savedUniversities.length}
          icon={<Building2 className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Assessments Bought"
          value={isLoading ? null : purchasedCount}
          icon={<CreditCard className="h-5 w-5" />}
          tone="lime"
        />
        <StatCard
          label="Assessments Done"
          value={isLoading ? null : completedCount}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="cyan"
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="recommendations" className="mt-8">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="recommendations">Smart Matches</TabsTrigger>
          <TabsTrigger value="pathways">Career Pathways</TabsTrigger>
          <TabsTrigger value="saved">Saved Items</TabsTrigger>
          <TabsTrigger value="assessments">My Assessments</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="recommendations" className="mt-4">
          <SmartRecommendationsTab onExplore={() => setView("universities")} onExams={() => setView("exams")} />
        </TabsContent>

        <TabsContent value="pathways" className="mt-4">
          <CareerPathwaysTab
            profile={data?.profile ?? null}
            savedItems={data?.savedItems ?? []}
            isLoading={isLoading}
            onPredictor={() => setView("predictor")}
            onFinder={() => setView("finder")}
          />
        </TabsContent>

        <TabsContent value="saved" className="mt-4">
          <SavedItemsTab
            items={data?.savedItems ?? []}
            isLoading={isLoading}
            onUnsave={(itemType, itemId) =>
              unsaveMutation.mutate({ itemType, itemId })
            }
            onBrowse={(target) => setView(target)}
          />
        </TabsContent>

        <TabsContent value="assessments" className="mt-4">
          <AssessmentsTab
            purchases={data?.purchases ?? []}
            isLoading={isLoading}
            onBrowse={() => setView("tests")}
            onOpenTest={(testId, attemptId) =>
              setView("tests", { testId, attemptId })
            }
          />
        </TabsContent>

        <TabsContent value="profile" className="mt-4">
          <ProfileTab profile={data?.profile ?? null} isLoading={isLoading} />
        </TabsContent>
      </Tabs>

      {/* How to use this dashboard — step-by-step walkthrough (students only) */}
      {session?.role === "STUDENT" && <StudentDashboardDemo />}
    </div>
  )
}

const TONE_STYLES: Record<string, { bg: string; text: string }> = {
  emerald: { bg: "bg-emerald-500/12", text: "text-emerald-600 dark:text-emerald-400" },
  teal: { bg: "bg-teal-500/12", text: "text-teal-600 dark:text-teal-400" },
  lime: { bg: "bg-lime-500/12", text: "text-lime-600 dark:text-lime-400" },
  cyan: { bg: "bg-cyan-500/12", text: "text-cyan-600 dark:text-cyan-400" },
}

function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string
  value: number | null
  icon: React.ReactNode
  tone: keyof typeof TONE_STYLES
}) {
  const t = TONE_STYLES[tone]
  return (
    <Card className="card-hover overflow-hidden py-4">
      <CardContent className="flex items-center gap-3 px-4">
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            t.bg,
            t.text
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-2xl font-bold leading-tight">
            {value === null ? <Skeleton className="h-7 w-10" /> : value}
          </div>
          <div className="truncate text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function SavedItemsTab({
  items,
  isLoading,
  onUnsave,
  onBrowse,
}: {
  items: SavedItemT[]
  isLoading: boolean
  onUnsave: (itemType: string, itemId: string) => void
  onBrowse: (target: "courses" | "universities") => void
}) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    )
  }
  if (items.length === 0) {
    return (
      <Card className="py-12">
        <CardContent className="flex flex-col items-center justify-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <BookMarked className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="mt-4 text-base font-medium">No saved items yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse courses and universities and tap the bookmark to save them.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button onClick={() => onBrowse("courses")}>
              <GraduationCap className="h-4 w-4" /> Browse Courses
            </Button>
            <Button variant="outline" onClick={() => onBrowse("universities")}>
              <Building2 className="h-4 w-4" /> Browse Universities
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  const courses = items.filter((i) => i.itemType === "COURSE")
  const universities = items.filter((i) => i.itemType === "UNIVERSITY")
  const careers = items.filter((i) => i.itemType === "CAREER")

  return (
    <div className="space-y-6">
      <SavedGroup
        title="Saved Careers"
        icon={<Briefcase className="h-4 w-4" />}
        items={careers}
        onUnsave={onUnsave}
      />
      <SavedGroup
        title="Saved Courses"
        icon={<GraduationCap className="h-4 w-4" />}
        items={courses}
        onUnsave={onUnsave}
      />
      <SavedGroup
        title="Saved Universities"
        icon={<Building2 className="h-4 w-4" />}
        items={universities}
        onUnsave={onUnsave}
      />
    </div>
  )
}

function SavedGroup({
  title,
  icon,
  items,
  onUnsave,
}: {
  title: string
  icon: React.ReactNode
  items: SavedItemT[]
  onUnsave: (itemType: string, itemId: string) => void
}) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        {icon}
        {title}
        <Badge variant="secondary">{items.length}</Badge>
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item) => (
          <Card key={item.id} className="card-hover py-4">
            <CardContent className="flex items-start justify-between gap-3 px-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{item.title}</p>
                {item.subtitle && (
                  <p className="truncate text-sm text-muted-foreground">
                    {item.subtitle}
                  </p>
                )}
                {item.meta && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {item.meta}
                  </p>
                )}
                <p className="mt-2 text-[11px] uppercase tracking-wide text-muted-foreground">
                  Saved {formatDate(item.createdAt)}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => onUnsave(item.itemType, item.itemId)}
                aria-label="Unsave"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

function AssessmentsTab({
  purchases,
  isLoading,
  onBrowse,
  onOpenTest,
}: {
  purchases: PurchaseT[]
  isLoading: boolean
  onBrowse: () => void
  onOpenTest: (testId: string, attemptId?: string) => void
}) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-36 w-full rounded-xl" />
        ))}
      </div>
    )
  }
  if (purchases.length === 0) {
    return (
      <Card className="py-12">
        <CardContent className="flex flex-col items-center justify-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <ClipboardCheck className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="mt-4 text-base font-medium">No assessments yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Explore our psychometric tests to discover your best-fit career path.
          </p>
          <Button className="mt-5" onClick={onBrowse}>
            <ClipboardCheck className="h-4 w-4" /> Explore Tests
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {purchases.map((p) => {
        const completed = p.attempt?.status === "COMPLETED"
        const score = p.attempt?.score
        const percent =
          score != null ? Math.round((score / 100) * 100) : null
        return (
          <Card key={p.id} className="card-hover py-4">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle className="truncate text-base">
                    {p.test.name}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {p.test.category}
                  </p>
                </div>
                {completed ? (
                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> Completed
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    <Clock className="h-3 w-3" /> Pending
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <CreditCard className="h-3.5 w-3.5" />
                  {formatPrice(p.amount, p.currency)}
                </span>
                <span>·</span>
                <span>Bought {formatDate(p.purchasedAt)}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={cn(
                      "inline-block h-2 w-2 rounded-full",
                      p.paymentStatus === "PAID"
                        ? "bg-emerald-500"
                        : p.paymentStatus === "PENDING"
                        ? "bg-amber-500"
                        : "bg-destructive"
                    )}
                  />
                  {p.paymentStatus}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div>
                  {completed && percent != null ? (
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-primary">
                        {percent}%
                      </span>
                      <span className="text-xs text-muted-foreground">score</span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {completed
                        ? "Report ready to view"
                        : "Not started yet"}
                    </span>
                  )}
                </div>
                {completed ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenTest(p.test.id, p.attempt?.id)}
                  >
                    <FileBarChart className="h-4 w-4" />
                    View Report
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => onOpenTest(p.test.id)}>
                    <PlayCircle className="h-4 w-4" />
                    Start Test
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

function ProfileTab({
  profile,
  isLoading,
}: {
  profile: Profile | null
  isLoading: boolean
}) {
  // Remount the form whenever the profile identity changes (loads/updates),
  // so initial state is derived from props without an effect.
  return (
    <ProfileForm
      key={profile?.id ?? "empty"}
      profile={profile}
      isLoading={isLoading}
    />
  )
}

function ProfileForm({
  profile,
  isLoading,
}: {
  profile: Profile | null
  isLoading: boolean
}) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    // Personal & Contact
    phone: profile?.phone ?? "",
    preferredChannel: profile?.preferredChannel ?? "WhatsApp",
    // Academic
    currentGrade: profile?.currentGrade ?? profile?.educationLevel ?? "",
    schoolName: profile?.schoolName ?? "",
    educationBoard: profile?.educationBoard ?? "",
    gpaOrScores: profile?.gpaOrScores ?? profile?.currentQualification ?? "",
    // Parent
    parentName: profile?.parentName ?? "",
    parentRelationship: profile?.parentRelationship ?? "",
    parentPhone: profile?.parentPhone ?? "",
    parentEmail: profile?.parentEmail ?? "",
    parentInvolved: profile?.parentInvolved ?? "yes",
    // Goals
    targetLevel: profile?.targetLevel ?? profile?.educationLevel ?? "",
    intendedField: profile?.intendedField ?? profile?.fieldOfInterest ?? "",
    examsPlanned: (profile?.examsPlanned ?? []) as string[],
    // Destination
    studyDestination: profile?.studyDestination ?? "",
    targetCountries: (profile?.targetCountries ?? []) as string[],
    universityTier: profile?.universityTier ?? "",
    intakeTerm: profile?.intakeTerm ?? "",
    // Budget
    budgetTotal: profile?.budgetTotal ?? profile?.budgetRange ?? "",
    fundingMechanism: profile?.fundingMechanism ?? "",
    // Extra
    extracurriculars: profile?.extracurriculars ?? "",
    careerObjective: profile?.careerObjective ?? profile?.careerGoals ?? "",
    // Legacy (kept for compat)
    preferredCountries: profile?.preferredCountries ?? "",
  })
  const [dirty, setDirty] = useState(false)

  const saveMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          // Sync legacy fields with new ones
          educationLevel: data.currentGrade || data.targetLevel,
          currentQualification: data.gpaOrScores,
          fieldOfInterest: data.intendedField,
          preferredCountries: data.targetCountries.join(", "),
          budgetRange: data.budgetTotal,
          careerGoals: data.careerObjective,
          examsPlanned: JSON.stringify(data.examsPlanned),
          targetCountries: JSON.stringify(data.targetCountries),
        }),
      })
      if (!res.ok) throw new Error("Failed to save")
      return res.json()
    },
    onSuccess: () => {
      toast.success("Profile updated — recommendations refreshed!")
      qc.invalidateQueries({ queryKey: ["dashboard"] })
      qc.invalidateQueries({ queryKey: ["profile"] })
      qc.invalidateQueries({ queryKey: ["smart-recs"] })
      setDirty(false)
    },
    onError: () => toast.error("Could not save profile"),
  })

  const update = (key: keyof typeof form, value: any) => {
    setForm((f) => ({ ...f, [key]: value }))
    setDirty(true)
  }

  const toggleArrayItem = (key: "examsPlanned" | "targetCountries", item: string) => {
    setForm((f) => {
      const arr = f[key] as string[]
      const newArr = arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]
      return { ...f, [key]: newArr }
    })
    setDirty(true)
  }

  const EXAM_OPTIONS = ["SAT", "ACT", "JEE Main", "JEE Advanced", "NEET", "IELTS", "TOEFL", "PTE", "GRE", "GMAT", "CLAT", "UCAT", "MCAT", "GATE", "CAT"]
  const COUNTRY_OPTIONS = ["India", "United States", "United Kingdom", "Canada", "Australia", "Germany", "France", "Netherlands", "Ireland", "New Zealand", "Singapore", "UAE", "Japan", "South Korea", "Switzerland", "Italy", "Spain", "Sweden", "Malaysia", "Hong Kong"]

  return (
    <Card className="py-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <GraduationCap className="h-5 w-5 text-primary" />
          Complete Profile Editor
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Edit any field below — your university recommendations will recalculate
          automatically when you save. All fields are editable.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : (
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault()
              saveMutation.mutate(form)
            }}
          >
            {/* ===== Section: Personal & Contact ===== */}
            <ProfileSection title="Personal & Contact" icon={Sparkles}>
              <Field label="Phone Number">
                <Input value={form.phone} placeholder="+91 98765 43210" onChange={(e) => update("phone", e.target.value)} />
              </Field>
              <Field label="Preferred Communication Channel">
                <Select value={form.preferredChannel} onValueChange={(v) => update("preferredChannel", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WhatsApp">WhatsApp</SelectItem>
                    <SelectItem value="SMS">SMS</SelectItem>
                    <SelectItem value="Email">Email</SelectItem>
                    <SelectItem value="Call">Phone Call</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </ProfileSection>

            {/* ===== Section: Academic Profile ===== */}
            <ProfileSection title="Academic Profile" icon={GraduationCap}>
              <Field label="Current Grade / Class">
                <Select value={form.currentGrade} onValueChange={(v) => update("currentGrade", v)}>
                  <SelectTrigger><SelectValue placeholder="Select grade" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="8th">8th Standard</SelectItem>
                    <SelectItem value="9th">9th Standard</SelectItem>
                    <SelectItem value="10th">10th Standard</SelectItem>
                    <SelectItem value="11th">11th Standard</SelectItem>
                    <SelectItem value="12th">12th Standard</SelectItem>
                    <SelectItem value="UG-1">UG - 1st Year</SelectItem>
                    <SelectItem value="UG-2">UG - 2nd Year</SelectItem>
                    <SelectItem value="UG-3">UG - 3rd Year</SelectItem>
                    <SelectItem value="UG-4">UG - 4th Year</SelectItem>
                    <SelectItem value="PG">Postgraduate</SelectItem>
                    <SelectItem value="Gap Year">Gap Year</SelectItem>
                    <SelectItem value="Working">Working Professional</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="School / College Name">
                <Input value={form.schoolName} placeholder="e.g., Delhi Public School" onChange={(e) => update("schoolName", e.target.value)} />
              </Field>
              <Field label="Educational Board / Syllabus">
                <Select value={form.educationBoard} onValueChange={(v) => update("educationBoard", v)}>
                  <SelectTrigger><SelectValue placeholder="Select board" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CBSE">CBSE</SelectItem>
                    <SelectItem value="ICSE">ICSE / ISC</SelectItem>
                    <SelectItem value="IB">IB</SelectItem>
                    <SelectItem value="Cambridge IGCSE">Cambridge IGCSE / A-Levels</SelectItem>
                    <SelectItem value="State Board">State Board</SelectItem>
                    <SelectItem value="NIOS">NIOS</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="GPA / Marks / Recent Scores">
                <Input value={form.gpaOrScores} placeholder="e.g., 95% in 10th, 8.5 CGPA" onChange={(e) => update("gpaOrScores", e.target.value)} />
              </Field>
            </ProfileSection>

            {/* ===== Section: Parent / Guardian ===== */}
            <ProfileSection title="Parent / Guardian Details" icon={Building2}>
              <Field label="Parent / Guardian Name">
                <Input value={form.parentName} placeholder="e.g., Rajesh Kumar" onChange={(e) => update("parentName", e.target.value)} />
              </Field>
              <Field label="Relationship">
                <Select value={form.parentRelationship} onValueChange={(v) => update("parentRelationship", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Father">Father</SelectItem>
                    <SelectItem value="Mother">Mother</SelectItem>
                    <SelectItem value="Guardian">Guardian</SelectItem>
                    <SelectItem value="Sibling">Sibling</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Parent Phone">
                <Input value={form.parentPhone} placeholder="+91 98765 43210" onChange={(e) => update("parentPhone", e.target.value)} />
              </Field>
              <Field label="Parent Email">
                <Input type="email" value={form.parentEmail} placeholder="parent@example.com" onChange={(e) => update("parentEmail", e.target.value)} />
              </Field>
              <Field label="Parent Involvement in Planning">
                <Select value={form.parentInvolved} onValueChange={(v) => update("parentInvolved", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes — primary decision-makers</SelectItem>
                    <SelectItem value="somewhat">Somewhat — we decide together</SelectItem>
                    <SelectItem value="no">No — I decide independently</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </ProfileSection>

            {/* ===== Section: Academic & Career Goals ===== */}
            <ProfileSection title="Academic & Career Goals" icon={Target}>
              <Field label="Target Study Level">
                <Select value={form.targetLevel} onValueChange={(v) => update("targetLevel", v)}>
                  <SelectTrigger><SelectValue placeholder="Select level" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UG">Undergraduate / Bachelor's</SelectItem>
                    <SelectItem value="PG">Postgraduate / Master's</SelectItem>
                    <SelectItem value="Diploma">Diploma / Certificate</SelectItem>
                    <SelectItem value="Doctoral">PhD / Doctoral</SelectItem>
                    <SelectItem value="Foundation">Foundation / Pathway</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Intended Field of Study / Major">
                <Select value={form.intendedField} onValueChange={(v) => update("intendedField", v)}>
                  <SelectTrigger><SelectValue placeholder="Select field" /></SelectTrigger>
                  <SelectContent className="max-h-72 scroll-thin">
                    <SelectItem value="Computer Science">Computer Science / IT</SelectItem>
                    <SelectItem value="Engineering">Engineering</SelectItem>
                    <SelectItem value="Medicine">Medicine / Health Sciences</SelectItem>
                    <SelectItem value="Business">Business / Management</SelectItem>
                    <SelectItem value="Law">Law</SelectItem>
                    <SelectItem value="Sciences">Sciences</SelectItem>
                    <SelectItem value="Arts & Humanities">Arts & Humanities</SelectItem>
                    <SelectItem value="Design">Design / Architecture</SelectItem>
                    <SelectItem value="Data Science">Data Science / AI</SelectItem>
                    <SelectItem value="Education">Education</SelectItem>
                    <SelectItem value="Hospitality">Hospitality / Tourism</SelectItem>
                    <SelectItem value="Commerce">Commerce / Finance</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="md:col-span-2 space-y-2">
                <Label>Exams Planned or Taken</Label>
                <p className="text-xs text-muted-foreground">Click to toggle — currently selected: {form.examsPlanned.length}</p>
                <div className="flex flex-wrap gap-2">
                  {EXAM_OPTIONS.map((exam) => (
                    <button
                      key={exam}
                      type="button"
                      onClick={() => toggleArrayItem("examsPlanned", exam)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-all",
                        form.examsPlanned.includes(exam)
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:border-primary/40"
                      )}
                    >
                      {exam}
                    </button>
                  ))}
                </div>
              </div>
            </ProfileSection>

            {/* ===== Section: Destination Preferences ===== */}
            <ProfileSection title="Destination Preferences" icon={ArrowRight}>
              <Field label="Study Geography Preference">
                <Select value={form.studyDestination} onValueChange={(v) => update("studyDestination", v)}>
                  <SelectTrigger><SelectValue placeholder="Select preference" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Abroad">Study Abroad</SelectItem>
                    <SelectItem value="India">Study in India</SelectItem>
                    <SelectItem value="Both">Open to Both</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="University Tier Preference">
                <Select value={form.universityTier} onValueChange={(v) => update("universityTier", v)}>
                  <SelectTrigger><SelectValue placeholder="Select tier" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Ivy League">Ivy League (US)</SelectItem>
                    <SelectItem value="Russell Group">Russell Group (UK)</SelectItem>
                    <SelectItem value="Group of Eight">Group of Eight (Australia)</SelectItem>
                    <SelectItem value="TU9">TU9 (Germany)</SelectItem>
                    <SelectItem value="Top NIRF">Top NIRF (India)</SelectItem>
                    <SelectItem value="IITs/NITs">IITs / NITs (India)</SelectItem>
                    <SelectItem value="Top 100 QS">Top 100 QS</SelectItem>
                    <SelectItem value="Top 500 QS">Top 500 QS</SelectItem>
                    <SelectItem value="Any">Any accredited</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Intended Intake Term & Year">
                <Select value={form.intakeTerm} onValueChange={(v) => update("intakeTerm", v)}>
                  <SelectTrigger><SelectValue placeholder="e.g., Fall 2026" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Spring 2026">Spring 2026</SelectItem>
                    <SelectItem value="Fall 2026">Fall 2026</SelectItem>
                    <SelectItem value="Spring 2027">Spring 2027</SelectItem>
                    <SelectItem value="Fall 2027">Fall 2027</SelectItem>
                    <SelectItem value="Spring 2028">Spring 2028</SelectItem>
                    <SelectItem value="Fall 2028">Fall 2028</SelectItem>
                    <SelectItem value="2029+">2029 or later</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="md:col-span-2 space-y-2">
                <Label>Target Countries</Label>
                <p className="text-xs text-muted-foreground">Click to toggle — currently selected: {form.targetCountries.length}</p>
                <div className="flex flex-wrap gap-2">
                  {COUNTRY_OPTIONS.map((country) => (
                    <button
                      key={country}
                      type="button"
                      onClick={() => toggleArrayItem("targetCountries", country)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-all",
                        form.targetCountries.includes(country)
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:border-primary/40"
                      )}
                    >
                      {country}
                    </button>
                  ))}
                </div>
              </div>
            </ProfileSection>

            {/* ===== Section: Budget Planning ===== */}
            <ProfileSection title="Budget Planning" icon={Clock}>
              <Field label="Total Budget Per Year">
                <Select value={form.budgetTotal} onValueChange={(v) => update("budgetTotal", v)}>
                  <SelectTrigger><SelectValue placeholder="Select budget" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Under ₹5 Lakhs/year">Under ₹5 Lakhs/year</SelectItem>
                    <SelectItem value="₹5-15 Lakhs/year">₹5-15 Lakhs/year</SelectItem>
                    <SelectItem value="₹15-30 Lakhs/year">₹15-30 Lakhs/year</SelectItem>
                    <SelectItem value="₹30-50 Lakhs/year">₹30-50 Lakhs/year</SelectItem>
                    <SelectItem value="₹50+ Lakhs/year">₹50+ Lakhs/year</SelectItem>
                    <SelectItem value="Not sure">Not sure yet</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Funding Mechanism">
                <Select value={form.fundingMechanism} onValueChange={(v) => update("fundingMechanism", v)}>
                  <SelectTrigger><SelectValue placeholder="Select funding" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Self-funded">Self-funded / Family savings</SelectItem>
                    <SelectItem value="Loan">Education loan</SelectItem>
                    <SelectItem value="Scholarship">Scholarships / Financial aid</SelectItem>
                    <SelectItem value="Mixed">Mixed</SelectItem>
                    <SelectItem value="Not sure">Not sure</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </ProfileSection>

            {/* ===== Section: Additional Context ===== */}
            <ProfileSection title="Additional Context" icon={Sparkles}>
              <div className="md:col-span-2 space-y-2">
                <Label htmlFor="extracurriculars">Extracurricular Activities & Achievements</Label>
                <Textarea
                  id="extracurriculars"
                  value={form.extracurriculars}
                  rows={3}
                  placeholder="e.g., National Science Olympiad Rank 47, School Head Boy, State Basketball..."
                  onChange={(e) => update("extracurriculars", e.target.value)}
                />
              </div>
              <Field label="Career Objective After Graduation">
                <Select value={form.careerObjective} onValueChange={(v) => update("careerObjective", v)}>
                  <SelectTrigger><SelectValue placeholder="Select objective" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Work Abroad">Work abroad (post-study visa)</SelectItem>
                    <SelectItem value="Return India">Return to India</SelectItem>
                    <SelectItem value="Research">Research / Academia / PhD</SelectItem>
                    <SelectItem value="Entrepreneurship">Entrepreneurship</SelectItem>
                    <SelectItem value="Not sure">Not sure yet</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </ProfileSection>

            {/* ===== Save Bar ===== */}
            <div className="flex items-center justify-between gap-2 border-t pt-4">
              <div className="text-xs text-muted-foreground">
                {dirty ? (
                  <span className="font-medium text-amber-600">● Unsaved changes — recommendations will refresh on save</span>
                ) : (
                  <span>Last updated: {profile?.updatedAt ? new Date(profile.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}</span>
                )}
              </div>
              <Button type="submit" disabled={saveMutation.isPending || !dirty}>
                <Save className="h-4 w-4" />
                {saveMutation.isPending ? "Saving..." : "Save Profile & Refresh Matches"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

// Helper components for the profile form
function ProfileSection({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border bg-card/30 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 text-primary" />
        {title}
      </div>
      <div className="grid gap-3 md:grid-cols-2">{children}</div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  )
}

// ===== Smart Recommendations Tab =====
type SmartRec = {
  id: string
  name: string
  qsRanking: number | null
  city: string | null
  website: string | null
  tuitionFeeRange: string | null
  acceptanceRate: string | null
  popularCourses: string[]
  tier: "safety" | "target" | "reach"
  fitScore: number
  breakdown: { budget: number; academic: number; major: number; exam: number; location: number }
  reasons: string[]
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
}

// ============================================================
// Career Pathways tab — recommended careers from the COMPLETE Career
// Library (140+ careers) + course↔career pathways + saved careers.
// ============================================================

type PathwayCareer = {
  id: string
  name: string
  slug: string
  category: string
  summary: string
  avgSalary: string | null
  outlook: string | null
}

type PathwayPrediction = {
  career: PathwayCareer
  score: number
  reasons: string[]
  isEmerging: boolean
  recommendedCourses: { id: string; title: string; level: string; relevance: number; reason: string; pathwayNote?: string }[]
}

function derivePredictorInput(profile: Profile | null) {
  const p = profile as any
  const stream =
    /commerce/i.test(p?.currentQualification || "")
      ? "Commerce"
      : /arts|humanities/i.test(p?.currentQualification || "")
        ? "Arts"
        : /medicine|bio/i.test(p?.currentQualification || "")
          ? "Science"
          : "Science"
  const interests = String(p?.fieldOfInterest || p?.intendedField || "")
    .split(/,|\band\b|\/|\|/)
    .map((s: string) => s.trim())
    .filter(Boolean)
  const goals = String(p?.careerGoals || p?.careerObjective || "")
    .split(/,|\/|\||\band\b/)
    .map((s: string) => s.trim())
    .filter(Boolean)
  return {
    currentEducation: p?.educationLevel || p?.currentGrade || "12th",
    stream,
    subjects: [],
    skills: [],
    interests,
    careerGoals: goals,
    limit: 6,
  }
}

function CareerPathwaysTab({
  profile,
  savedItems,
  isLoading: dashboardLoading,
  onPredictor,
  onFinder,
}: {
  profile: Profile | null
  savedItems: SavedItemT[]
  isLoading: boolean
  onPredictor: () => void
  onFinder: () => void
}) {
  const payload = useMemo(() => derivePredictorInput(profile), [profile])

  const { data, isLoading } = useQuery<{ predictions: PathwayPrediction[] }>({
    queryKey: ["career-pathways", profile?.id, payload.currentEducation, payload.stream, payload.interests.join(","), payload.careerGoals.join(",")],
    queryFn: async () => {
      const res = await fetch("/api/careers/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error("Failed to predict careers")
      return res.json()
    },
    staleTime: 5 * 60_000,
  })

  const savedCareers = savedItems.filter((s) => s.itemType === "CAREER")

  return (
    <div className="space-y-6">
      {/* Intro banner */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-card/50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold">Career Pathways</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Recommended careers from the complete Career Library, each linked
              to real courses from the database — with compatibility scores and
              qualification pathways.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button size="sm" onClick={onPredictor}>
            <Sparkles className="h-4 w-4" /> Career Predictor
          </Button>
          <Button size="sm" variant="outline" onClick={onFinder}>
            <GraduationCap className="h-4 w-4" /> Course Finder
          </Button>
        </div>
      </div>

      {/* Saved careers */}
      {savedCareers.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Briefcase className="h-4 w-4" /> Saved Careers
            <Badge variant="secondary">{savedCareers.length}</Badge>
          </h3>
          <div className="flex flex-wrap gap-2">
            {savedCareers.map((c) => (
              <Badge key={c.id} variant="outline" className="gap-1.5 py-1.5 text-xs">
                <Briefcase className="h-3 w-3" />
                {c.title}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Recommended careers */}
      {isLoading || dashboardLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : (data?.predictions?.length ?? 0) === 0 ? (
        <Card className="py-10">
          <CardContent className="flex flex-col items-center text-center">
            <Compass className="h-10 w-10 text-muted-foreground" />
            <p className="mt-3 text-base font-medium">No career matches yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Complete your profile (field of interest and career goals) to see
              personalised career pathways.
            </p>
            <Button className="mt-4" size="sm" onClick={onPredictor}>
              Try the Career Predictor
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Target className="h-4 w-4" />
            Recommended careers for you
            <Badge variant="secondary">{data?.predictions?.length ?? 0}</Badge>
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {data!.predictions.map((p, idx) => (
              <motion.div
                key={p.career.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }}
              >
                <Card className="card-hover h-full py-4">
                  <CardContent className="space-y-3 px-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold">{p.career.name}</span>
                          {p.isEmerging ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              <Sparkles className="mr-1 h-3 w-3" /> Emerging
                            </Badge>
                          ) : (
                            <Badge variant="secondary">Established</Badge>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {p.career.summary}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-center">
                        <span
                          className={cn(
                            "text-lg font-bold tabular-nums",
                            p.score >= 70
                              ? "text-emerald-600 dark:text-emerald-400"
                              : p.score >= 40
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-muted-foreground"
                          )}
                        >
                          {p.score}
                        </span>
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          match
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3 w-3" /> {p.career.category}
                      </span>
                      {p.career.avgSalary && (
                        <span className="inline-flex items-center gap-1">
                          <TrendingUp className="h-3 w-3" /> {p.career.avgSalary.split(";")[0]}
                        </span>
                      )}
                    </div>
                    {p.reasons.length > 0 && (
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        <CheckCircle2 className="mr-1 inline h-3 w-3 text-emerald-500" />
                        {p.reasons[0]}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                      <span className="text-xs text-muted-foreground">
                        {p.recommendedCourses.length} linked course
                        {p.recommendedCourses.length === 1 ? "" : "s"}
                      </span>
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onPredictor}>
                        View pathway
                        <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function SmartRecommendationsTab({
  onExplore,
  onExams,
}: {
  onExplore: () => void
  onExams: () => void
}) {
  const { data, isLoading, isError } = useQuery<{
    safety: SmartRec[]
    target: SmartRec[]
    reach: SmartRec[]
    totalMatched: number
    profile: any
  }>({
    queryKey: ["smart-recs"],
    queryFn: async () => {
      const res = await fetch("/api/smart-recommendations")
      if (!res.ok) throw new Error("Failed to load recommendations")
      return res.json()
    },
    // Always refetch when the component mounts or data is invalidated —
    // ensures recommendations reflect the student's latest saved profile.
    staleTime: 0,
    refetchOnMount: true,
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    )
  }

  if (isError) {
    return (
      <Card className="rounded-2xl p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Couldn't load recommendations. Please complete your profile first.
        </p>
      </Card>
    )
  }

  if (!data || data.totalMatched === 0) {
    return (
      <Card className="rounded-2xl p-8 text-center">
        <GraduationCap className="mx-auto h-10 w-10 text-muted-foreground" />
        <h3 className="mt-3 text-lg font-semibold">No matches yet</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete your onboarding profile to get personalized university recommendations.
        </p>
      </Card>
    )
  }

  return (
    <div className="space-y-8">
      {/* Profile summary banner */}
      {data.profile && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card/50 p-4">
          <Sparkles className="h-5 w-5 text-primary" />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {data.profile.intendedField && (
              <span><b className="text-foreground">{data.profile.intendedField}</b> <span className="text-muted-foreground">· {data.profile.targetLevel}</span></span>
            )}
            {data.profile.studyDestination && (
              <span className="text-muted-foreground">→ {data.profile.studyDestination}</span>
            )}
            {data.profile.targetCountries?.length > 0 && (
              <span className="text-muted-foreground">{data.profile.targetCountries.join(", ")}</span>
            )}
            {data.profile.budgetTotal && (
              <span className="text-muted-foreground">· Budget: {data.profile.budgetTotal}</span>
            )}
          </div>
          <Badge variant="secondary" className="ml-auto">
            {data.totalMatched} universities matched
          </Badge>
        </div>
      )}

      {/* Safety tier */}
      {data.safety.length > 0 && (
        <RecTierSection
          title="Best Fit"
          subtitle="High probability of admission — your profile exceeds their benchmarks"
          icon={<CheckCircle2 className="h-5 w-5" />}
          color="emerald"
          recommendations={data.safety}
          onExplore={onExplore}
          onExams={onExams}
        />
      )}

      {/* Target tier */}
      {data.target.length > 0 && (
        <RecTierSection
          title="Expected Goal"
          subtitle="Good alignment — your profile matches their typical admits"
          icon={<Target className="h-5 w-5" />}
          color="amber"
          recommendations={data.target}
          onExplore={onExplore}
          onExams={onExams}
        />
      )}

      {/* Reach tier */}
      {data.reach.length > 0 && (
        <RecTierSection
          title="Aspirational"
          subtitle="Highly competitive — consider strengthening your profile or test scores"
          icon={<TrendingUp className="h-5 w-5" />}
          color="rose"
          recommendations={data.reach}
          onExplore={onExplore}
          onExams={onExams}
        />
      )}
    </div>
  )
}

const TIER_STYLES = {
  emerald: { badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300", ring: "ring-emerald-500/20", bar: "bg-emerald-500" },
  amber: { badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300", ring: "ring-amber-500/20", bar: "bg-amber-500" },
  rose: { badge: "bg-rose-500/15 text-rose-700 dark:text-rose-300", ring: "ring-rose-500/20", bar: "bg-rose-500" },
}

function RecTierSection({
  title,
  subtitle,
  icon,
  color,
  recommendations,
  onExplore,
  onExams,
}: {
  title: string
  subtitle: string
  icon: React.ReactNode
  color: "emerald" | "amber" | "rose"
  recommendations: SmartRec[]
  onExplore: () => void
  onExams: () => void
}) {
  const styles = TIER_STYLES[color]
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="mb-3 flex items-center gap-2">
        <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", styles.badge)}>
          {icon}
        </div>
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <Badge variant="outline" className="ml-auto">{recommendations.length}</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {recommendations.map((rec, i) => (
          <RecCard key={rec.id} rec={rec} color={color} delay={i * 0.04} onExplore={onExplore} onExams={onExams} />
        ))}
      </div>
    </motion.div>
  )
}

function RecCard({
  rec,
  color,
  delay,
  onExplore,
  onExams,
}: {
  rec: SmartRec
  color: "emerald" | "amber" | "rose"
  delay: number
  onExplore: () => void
  onExams: () => void
}) {
  const styles = TIER_STYLES[color]
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay }}
    >
      <Card className={cn("card-hover relative overflow-hidden rounded-xl ring-1", styles.ring)}>
        <div className={cn("absolute inset-x-0 top-0 h-1", styles.bar)} />
        <CardContent className="p-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{rec.name}</p>
              {rec.city && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {rec.city}{rec.country ? `, ${rec.country.name}` : ""}
                </p>
              )}
            </div>
            {/* Fit score circle */}
            <div className={cn("flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-full", styles.badge)}>
              <span className="text-lg font-black leading-none">{rec.fitScore}</span>
              <span className="text-[8px] font-medium uppercase">Fit</span>
            </div>
          </div>

          {/* QS ranking + acceptance */}
          <div className="mt-2 flex flex-wrap gap-2">
            {rec.qsRanking && (
              <Badge variant="outline" className="text-[10px]">QS #{rec.qsRanking}</Badge>
            )}
            {rec.acceptanceRate && (
              <Badge variant="outline" className="text-[10px]">Accept: {rec.acceptanceRate}</Badge>
            )}
            {rec.tuitionFeeRange && (
              <Badge variant="outline" className="max-w-[120px] truncate text-[10px]">{rec.tuitionFeeRange}</Badge>
            )}
          </div>

          {/* Breakdown bars */}
          <div className="mt-3 space-y-1.5">
            {[
              { label: "Budget", value: rec.breakdown.budget },
              { label: "Academic", value: rec.breakdown.academic },
              { label: "Major", value: rec.breakdown.major },
              { label: "Exams", value: rec.breakdown.exam },
              { label: "Location", value: rec.breakdown.location },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[10px] font-medium text-muted-foreground">{item.label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full transition-all", styles.bar)}
                    style={{ width: `${item.value}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 text-right text-[10px] font-semibold">{item.value}%</span>
              </div>
            ))}
          </div>

          {/* Reasons */}
          {rec.reasons.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {rec.reasons.map((reason, i) => (
                <Badge key={i} variant="secondary" className="bg-primary/5 text-[10px] font-normal text-muted-foreground">
                  {reason}
                </Badge>
              ))}
            </div>
          )}

          {/* Action buttons */}
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="ghost" className="h-7 flex-1 text-xs" onClick={onExplore}>
              <Building2 className="mr-1 h-3 w-3" /> Explore
            </Button>
            <Button size="sm" variant="ghost" className="h-7 flex-1 text-xs" onClick={onExams}>
              <FileBarChart className="mr-1 h-3 w-3" /> Exams
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
