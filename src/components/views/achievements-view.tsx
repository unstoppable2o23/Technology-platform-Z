"use client"

/**
 * Achievements View — Student-submitted achievements CRUD
 * ========================================================
 * Students log their own academic, competition, hackathon, research,
 * sports, leadership, volunteer, project, extracurricular, and
 * scholarship achievements. EduCompass never auto-verifies these;
 * unverified entries are clearly labelled "Student-submitted".
 */

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Award,
  Plus,
  Trash2,
  Loader2,
  Calendar,
  Building2,
  Link2,
  CheckCircle2,
  ShieldAlert,
  Trophy,
} from "lucide-react"
import { cn } from "@/lib/utils"

type Achievement = {
  id: string
  title: string
  description: string | null
  category: string
  issuingOrganization: string | null
  achievementDate: string | null
  verificationUrl: string | null
  isVerified: boolean
  createdAt: string
  updatedAt: string
}

const CATEGORIES = [
  "academic",
  "competition",
  "hackathon",
  "research",
  "sports",
  "leadership",
  "volunteer",
  "project",
  "extracurricular",
  "scholarship",
] as const

const CATEGORY_LABELS: Record<string, string> = {
  academic: "Academic",
  competition: "Competition",
  hackathon: "Hackathon",
  research: "Research",
  sports: "Sports",
  leadership: "Leadership",
  volunteer: "Volunteer",
  project: "Project",
  extracurricular: "Extracurricular",
  scholarship: "Scholarship",
  general: "General",
}

type VerificationState = "verified" | "link-provided" | "student-submitted"

function getVerificationState(a: Achievement): VerificationState {
  if (a.isVerified) return "verified"
  if (a.verificationUrl && a.verificationUrl.trim()) return "link-provided"
  return "student-submitted"
}

function VerificationBadge({ state }: { state: VerificationState }) {
  if (state === "verified") {
    return (
      <Badge className="gap-1 bg-emerald-600 text-emerald-50 hover:bg-emerald-600">
        <CheckCircle2 className="h-3 w-3" /> Verified
      </Badge>
    )
  }
  if (state === "link-provided") {
    return (
      <Badge variant="secondary" className="gap-1 border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
        <Link2 className="h-3 w-3" /> Link provided
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="gap-1 border-dashed text-muted-foreground">
      <ShieldAlert className="h-3 w-3" /> Student-submitted
    </Badge>
  )
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i} className="rounded-2xl">
          <CardHeader>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="mt-2 h-5 w-3/4" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-6 w-24" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function AchievementsView() {
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
    issuingOrganization: "",
    achievementDate: "",
    verificationUrl: "",
  })

  const { data, isLoading, isError } = useQuery<{ achievements: Achievement[] }>({
    queryKey: ["achievements"],
    queryFn: async () => {
      const r = await fetch("/api/achievements")
      if (r.status === 401) return { achievements: [] }
      if (!r.ok) throw new Error("Failed to load achievements")
      return r.json()
    },
    retry: 1,
  })

  const achievements = data?.achievements ?? []

  const createMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const r = await fetch("/api/achievements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!r.ok) {
        const e = await r.json().catch(() => ({}))
        throw new Error(e?.error || "Failed to add achievement")
      }
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("Achievement added")
      setDialogOpen(false)
      setForm({
        title: "",
        description: "",
        category: "",
        issuingOrganization: "",
        achievementDate: "",
        verificationUrl: "",
      })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/achievements/${id}`, { method: "DELETE" })
      if (!r.ok) throw new Error("Failed to delete achievement")
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achievements"] })
      toast.success("Achievement removed")
    },
    onError: () => toast.error("Failed to delete achievement"),
  })

  const handleAdd = () => {
    if (!form.title.trim()) {
      toast.error("Title is required")
      return
    }
    createMutation.mutate({
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      category: form.category || undefined,
      issuingOrganization: form.issuingOrganization.trim() || undefined,
      achievementDate: form.achievementDate.trim() || undefined,
      verificationUrl: form.verificationUrl.trim() || undefined,
    })
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600">
            <Award className="h-3.5 w-3.5" />
            My Achievements
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            <span className="gradient-text">My Achievements</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Track your academic, competition, and extracurricular wins. Student-submitted entries are clearly labelled until verified.
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2 bg-emerald-600 hover:bg-emerald-700">
              <Plus className="h-4 w-4" /> Add Achievement
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-emerald-600" /> Add Achievement
              </DialogTitle>
              <DialogDescription>
                Log one of your achievements. Fields marked with * are required.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Title <span className="text-destructive">*</span>
                </label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. 1st Place — National Hackathon 2024"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Description
                </label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Briefly describe what you did and what you achieved."
                  rows={3}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Category
                  </label>
                  <Select
                    value={form.category}
                    onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {CATEGORY_LABELS[c]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Date
                  </label>
                  <Input
                    value={form.achievementDate}
                    onChange={(e) => setForm((f) => ({ ...f, achievementDate: e.target.value }))}
                    placeholder="e.g. 2024-05 or May 2024"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Issuing Organization
                </label>
                <Input
                  value={form.issuingOrganization}
                  onChange={(e) => setForm((f) => ({ ...f, issuingOrganization: e.target.value }))}
                  placeholder="e.g. IEEE, NPTEL, your college"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Verification URL
                </label>
                <Input
                  value={form.verificationUrl}
                  onChange={(e) => setForm((f) => ({ ...f, verificationUrl: e.target.value }))}
                  placeholder="https://..."
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Providing a link lets others verify your achievement.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleAdd}
                disabled={createMutation.isPending}
                className="gap-2 bg-emerald-600 hover:bg-emerald-700"
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add Achievement
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      {/* Loading */}
      {isLoading && <SkeletonGrid />}

      {/* Error */}
      {isError && !isLoading && (
        <Card className="rounded-2xl border-destructive/40">
          <CardContent className="flex items-center gap-3 p-6 text-sm text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Something went wrong while loading your achievements. Please try again.
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {!isLoading && !isError && achievements.length === 0 && (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950">
              <Award className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">No achievements yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Showcase your wins — competitions, hackathons, research, leadership and more.
              </p>
            </div>
            <Button
              className="gap-2 bg-emerald-600 hover:bg-emerald-700"
              onClick={() => setDialogOpen(true)}
            >
              <Plus className="h-4 w-4" /> Add your first achievement
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Grid */}
      {!isLoading && !isError && achievements.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((a) => {
            const vState = getVerificationState(a)
            return (
              <Card key={a.id} className="flex flex-col rounded-2xl transition-shadow hover:shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                      {CATEGORY_LABELS[a.category] || a.category}
                    </Badge>
                    <VerificationBadge state={vState} />
                  </div>
                  <CardTitle className="mt-2 line-clamp-2 text-base leading-snug">
                    {a.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3">
                  {a.description && (
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {a.description}
                    </p>
                  )}

                  <div className="mt-auto space-y-1.5 text-xs text-muted-foreground">
                    {a.issuingOrganization && (
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{a.issuingOrganization}</span>
                      </div>
                    )}
                    {a.achievementDate && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span>{a.achievementDate}</span>
                      </div>
                    )}
                    {a.verificationUrl && (
                      <a
                        href={a.verificationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        <Link2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">Verification link</span>
                      </a>
                    )}
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    {vState === "student-submitted" && (
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Student-submitted
                      </span>
                    )}
                    {vState !== "student-submitted" && <span />}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 px-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(a.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
