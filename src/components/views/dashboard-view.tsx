"use client"

import { useState } from "react"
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
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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
  educationLevel: string | null
  currentQualification: string | null
  fieldOfInterest: string | null
  preferredCountries: string | null
  budgetRange: string | null
  careerGoals: string | null
  testScores: any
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

type DashboardData = {
  user: { id: string; name: string; email: string; role: string; phone: string | null }
  profile: Profile | null
  savedItems: SavedItemT[]
  purchases: PurchaseT[]
  attempts: any[]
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

export function DashboardView() {
  const setView = useAppStore((s) => s.setView)
  const session = useAppStore((s) => s.session)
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
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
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
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setView("tests")}>
              <ClipboardCheck className="h-4 w-4" />
              Take an Assessment
            </Button>
            <Button variant="outline" onClick={() => setView("courses")}>
              <GraduationCap className="h-4 w-4" />
              Find Courses
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Stats row */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
      <Tabs defaultValue="saved" className="mt-8">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="saved">Saved Items</TabsTrigger>
          <TabsTrigger value="assessments">My Assessments</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>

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

  return (
    <div className="space-y-6">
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
    educationLevel: profile?.educationLevel ?? "",
    currentQualification: profile?.currentQualification ?? "",
    fieldOfInterest: profile?.fieldOfInterest ?? "",
    preferredCountries: profile?.preferredCountries ?? "",
    budgetRange: profile?.budgetRange ?? "",
    careerGoals: profile?.careerGoals ?? "",
  })
  const [dirty, setDirty] = useState(false)

  const saveMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error("Failed to save")
      return res.json()
    },
    onSuccess: () => {
      toast.success("Profile updated successfully")
      qc.invalidateQueries({ queryKey: ["dashboard"] })
      qc.invalidateQueries({ queryKey: ["profile"] })
      setDirty(false)
    },
    onError: () => toast.error("Could not save profile"),
  })

  const update = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setDirty(true)
  }

  return (
    <Card className="py-6">
      <CardHeader>
        <CardTitle className="text-lg">Student Profile</CardTitle>
        <p className="text-sm text-muted-foreground">
          Keeping your profile up to date helps us recommend the right courses,
          universities and careers.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : (
          <form
            className="grid gap-4 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              saveMutation.mutate(form)
            }}
          >
            <div className="space-y-2 md:col-span-1">
              <Label htmlFor="educationLevel">Education Level</Label>
              <Select
                value={form.educationLevel}
                onValueChange={(v) => update("educationLevel", v)}
              >
                <SelectTrigger id="educationLevel" className="w-full">
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10th">10th</SelectItem>
                  <SelectItem value="12th">12th</SelectItem>
                  <SelectItem value="UG">Undergraduate</SelectItem>
                  <SelectItem value="PG">Postgraduate</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-1">
              <Label htmlFor="currentQualification">Current Qualification</Label>
              <Input
                id="currentQualification"
                value={form.currentQualification}
                placeholder="e.g. Science (PCM), B.Tech CSE"
                onChange={(e) => update("currentQualification", e.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-1">
              <Label htmlFor="fieldOfInterest">Field of Interest</Label>
              <Input
                id="fieldOfInterest"
                value={form.fieldOfInterest}
                placeholder="e.g. Engineering, Data Science"
                onChange={(e) => update("fieldOfInterest", e.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-1">
              <Label htmlFor="preferredCountries">Preferred Countries</Label>
              <Input
                id="preferredCountries"
                value={form.preferredCountries}
                placeholder="e.g. USA, Germany, Canada"
                onChange={(e) => update("preferredCountries", e.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-1">
              <Label htmlFor="budgetRange">Budget Range</Label>
              <Input
                id="budgetRange"
                value={form.budgetRange}
                placeholder="e.g. 20-40 Lakhs INR/year"
                onChange={(e) => update("budgetRange", e.target.value)}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="careerGoals">Career Goals</Label>
              <Textarea
                id="careerGoals"
                value={form.careerGoals}
                rows={4}
                placeholder="Describe your short and long-term career goals..."
                onChange={(e) => update("careerGoals", e.target.value)}
              />
            </div>
            <div className="md:col-span-2 flex items-center justify-end gap-2">
              {dirty && (
                <span className="text-xs text-muted-foreground">
                  Unsaved changes
                </span>
              )}
              <Button
                type="submit"
                disabled={saveMutation.isPending || !dirty}
              >
                <Save className="h-4 w-4" />
                {saveMutation.isPending ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
