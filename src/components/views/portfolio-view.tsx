"use client"

/**
 * Portfolio View — auto-generated professional portfolio
 * =======================================================
 * Pulls together the student's unified profile, projects, achievements,
 * and certifications into a single printable portfolio. The portfolio is
 * private to the student unless they choose to share it. A "Download as
 * PDF" button triggers the browser print dialog with print-only styling
 * that strips out interactive controls.
 */

import { useState, useMemo } from "react"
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
  FileText,
  Plus,
  Trash2,
  Loader2,
  Printer,
  Lock,
  GraduationCap,
  Wrench,
  Target,
  Briefcase,
  Award,
  ShieldCheck,
  ExternalLink,
  FolderGit2,
  Sparkles,
} from "lucide-react"
import { cn } from "@/lib/utils"

type UnifiedProfile = {
  id: string
  academicBackground: string | null
  degree: string | null
  specialization: string | null
  institution: string | null
  currentYear: string | null
  careerStatus: string | null
  skills: string[]
  desiredSkills: string[]
  careerFields: string[]
  careerGoals: string[]
  profileCompletion: number
}

type Project = {
  id: string
  title: string
  description: string | null
  category: string | null
  technologies: string | null
  projectUrl: string | null
  completionDate: string | null
  createdAt: string
}

type Achievement = {
  id: string
  title: string
  category: string
  issuingOrganization: string | null
  achievementDate: string | null
  isVerified: boolean
  verificationUrl: string | null
}

type Certification = {
  id: string
  name: string
  issuingOrganization: string | null
  subject: string | null
  issueDate: string | null
  verificationStatus: string
}

function parseStringList(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String)
  } catch {
    // fall through to comma split
  }
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function SectionCard({
  icon: Icon,
  title,
  action,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Icon className="h-5 w-5 text-emerald-600" />
            {title}
          </CardTitle>
          {action}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function LoadingState() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="mb-6 h-10 w-72" />
      <div className="grid gap-4">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  )
}

const EMPTY_PROJECT_FORM = {
  title: "",
  description: "",
  category: "",
  technologies: "",
  projectUrl: "",
  completionDate: "",
}

export function PortfolioView() {
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [projectForm, setProjectForm] = useState({ ...EMPTY_PROJECT_FORM })

  const profileQuery = useQuery<{ profile: UnifiedProfile | null }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const r = await fetch("/api/profile")
      if (r.status === 401) return { profile: null }
      if (!r.ok) throw new Error("Failed to load profile")
      return r.json()
    },
    retry: 1,
  })

  const projectsQuery = useQuery<{ projects: Project[] }>({
    queryKey: ["projects"],
    queryFn: async () => {
      const r = await fetch("/api/projects")
      if (r.status === 401) return { projects: [] }
      if (!r.ok) throw new Error("Failed to load projects")
      return r.json()
    },
    retry: 1,
  })

  const achievementsQuery = useQuery<{ achievements: Achievement[] }>({
    queryKey: ["achievements"],
    queryFn: async () => {
      const r = await fetch("/api/achievements")
      if (r.status === 401) return { achievements: [] }
      if (!r.ok) throw new Error("Failed to load achievements")
      return r.json()
    },
    retry: 1,
  })

  const certificationsQuery = useQuery<{ certifications: Certification[] }>({
    queryKey: ["certifications"],
    queryFn: async () => {
      const r = await fetch("/api/certifications")
      if (r.status === 401) return { certifications: [] }
      if (!r.ok) throw new Error("Failed to load certifications")
      return r.json()
    },
    retry: 1,
  })

  const profile = profileQuery.data?.profile ?? null
  const projects = projectsQuery.data?.projects ?? []
  const achievements = achievementsQuery.data?.achievements ?? []
  const certifications = certificationsQuery.data?.certifications ?? []

  const isLoading =
    profileQuery.isLoading ||
    projectsQuery.isLoading ||
    achievementsQuery.isLoading ||
    certificationsQuery.isLoading

  const createProjectMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const r = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!r.ok) {
        const e = await r.json().catch(() => ({}))
        throw new Error(e?.error || "Failed to add project")
      }
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] })
      toast.success("Project added to portfolio")
      setDialogOpen(false)
      setProjectForm({ ...EMPTY_PROJECT_FORM })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/projects/${id}`, { method: "DELETE" })
      if (!r.ok) throw new Error("Failed to delete project")
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] })
      toast.success("Project removed")
    },
    onError: () => toast.error("Failed to delete project"),
  })

  const handleAddProject = () => {
    if (!projectForm.title.trim()) {
      toast.error("Project title is required")
      return
    }
    const techList = projectForm.technologies
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
    createProjectMutation.mutate({
      title: projectForm.title.trim(),
      description: projectForm.description.trim() || undefined,
      category: projectForm.category.trim() || undefined,
      technologies: techList.length > 0 ? techList : undefined,
      projectUrl: projectForm.projectUrl.trim() || undefined,
      completionDate: projectForm.completionDate.trim() || undefined,
    })
  }

  const introductionLine = useMemo(() => {
    if (!profile) return ""
    const parts: string[] = []
    if (profile.degree) parts.push(profile.degree)
    if (profile.specialization) parts.push(`in ${profile.specialization}`)
    if (profile.institution) parts.push(`at ${profile.institution}`)
    return parts.join(" ")
  }, [profile])

  if (isLoading) return <LoadingState />

  // Not logged in
  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-emerald-600" /> Sign in to view your portfolio
            </CardTitle>
            <CardDescription>
              Your portfolio auto-generates from your unified profile, projects, achievements,
              and certifications. Sign in to build and view it.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="print:block">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 print:hidden">
            <FileText className="h-3.5 w-3.5" />
            My Portfolio
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            <span className="gradient-text">My Portfolio</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Auto-generated from your profile, projects, achievements, and certifications.
          </p>
        </div>

        <Button
          variant="outline"
          className="gap-2 print:hidden"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" /> Download as PDF
        </Button>
      </header>

      {/* Privacy note */}
      <Card className="mb-6 rounded-2xl border-emerald-200 bg-emerald-50/60 print:hidden dark:border-emerald-900 dark:bg-emerald-950/40">
        <CardContent className="flex items-center gap-2 p-4 text-xs text-emerald-800 dark:text-emerald-200">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Your portfolio is private. Only you can see it unless you share the link.
          </span>
        </CardContent>
      </Card>

      {/* Portfolio printable body */}
      <div className="space-y-6">
        {/* Introduction */}
        <SectionCard icon={Sparkles} title="Introduction">
          <div className="space-y-1.5">
            <p className="text-base font-semibold text-foreground">
              {introductionLine || "Student portfolio"}
            </p>
            <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
              {profile.careerStatus && (
                <Badge variant="secondary">{profile.careerStatus}</Badge>
              )}
              {profile.institution && (
                <Badge variant="outline">{profile.institution}</Badge>
              )}
            </div>
            {profile.careerFields && profile.careerFields.length > 0 && (
              <div className="mt-3">
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Career Fields
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.careerFields.map((cf) => (
                    <Badge key={cf} variant="outline" className="border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-300">
                      {cf}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </SectionCard>

        {/* Academic Background */}
        <SectionCard icon={GraduationCap} title="Academic Background">
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoRow label="Academic Background" value={profile.academicBackground} />
            <InfoRow label="Degree" value={profile.degree} />
            <InfoRow label="Specialization" value={profile.specialization} />
            <InfoRow label="Current Year" value={profile.currentYear} />
          </div>
        </SectionCard>

        {/* Skills + Skills to Develop */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard icon={Wrench} title="Skills">
            {profile.skills && profile.skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {profile.skills.map((s) => (
                  <Badge key={s} className="bg-emerald-600 text-emerald-50 hover:bg-emerald-600">
                    {s}
                  </Badge>
                ))}
              </div>
            ) : (
              <EmptyHint text="No skills added yet." />
            )}
          </SectionCard>

          <SectionCard icon={Target} title="Skills to Develop">
            {profile.desiredSkills && profile.desiredSkills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {profile.desiredSkills.map((s) => (
                  <Badge
                    key={s}
                    variant="outline"
                    className="border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  >
                    {s}
                  </Badge>
                ))}
              </div>
            ) : (
              <EmptyHint text="No target skills set yet." />
            )}
          </SectionCard>
        </div>

        {/* Projects */}
        <SectionCard
          icon={FolderGit2}
          title="Projects"
          action={
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 print:hidden">
                  <Plus className="h-4 w-4" /> Add Project
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <FolderGit2 className="h-5 w-5 text-emerald-600" /> Add Project
                  </DialogTitle>
                  <DialogDescription>
                    Add a project to your portfolio. Title is required.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Title <span className="text-destructive">*</span>
                    </label>
                    <Input
                      value={projectForm.title}
                      onChange={(e) => setProjectForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="e.g. Campus Event Ticketing System"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Description
                    </label>
                    <Textarea
                      value={projectForm.description}
                      onChange={(e) => setProjectForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="What did you build and what problem does it solve?"
                      rows={3}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Category
                      </label>
                      <Input
                        value={projectForm.category}
                        onChange={(e) => setProjectForm((f) => ({ ...f, category: e.target.value }))}
                        placeholder="e.g. Web App"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Completion Date
                      </label>
                      <Input
                        value={projectForm.completionDate}
                        onChange={(e) => setProjectForm((f) => ({ ...f, completionDate: e.target.value }))}
                        placeholder="e.g. 2024-06"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Technologies (comma separated)
                    </label>
                    <Input
                      value={projectForm.technologies}
                      onChange={(e) => setProjectForm((f) => ({ ...f, technologies: e.target.value }))}
                      placeholder="e.g. React, Node.js, PostgreSQL"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Project URL
                    </label>
                    <Input
                      value={projectForm.projectUrl}
                      onChange={(e) => setProjectForm((f) => ({ ...f, projectUrl: e.target.value }))}
                      placeholder="https://..."
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleAddProject}
                    disabled={createProjectMutation.isPending}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                  >
                    {createProjectMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Add Project
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          }
        >
          {projects.length === 0 ? (
            <EmptyHint text="No projects added yet. Click 'Add Project' to showcase your work." />
          ) : (
            <div className="grid gap-3">
              {projects.map((p) => {
                const techs = parseStringList(p.technologies)
                return (
                  <Card key={p.id} className="rounded-xl border-border/60">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold leading-tight">{p.title}</h4>
                            {p.category && (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                {p.category}
                              </Badge>
                            )}
                            {p.completionDate && (
                              <span className="text-[11px] text-muted-foreground">{p.completionDate}</span>
                            )}
                          </div>
                          {p.description && (
                            <p className="mt-1.5 line-clamp-3 text-sm text-muted-foreground">
                              {p.description}
                            </p>
                          )}
                          {techs.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {techs.map((t) => (
                                <Badge key={t} variant="secondary" className="text-[10px]">
                                  {t}
                                </Badge>
                              ))}
                            </div>
                          )}
                          {p.projectUrl && (
                            <a
                              href={p.projectUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline dark:text-emerald-400"
                            >
                              <ExternalLink className="h-3 w-3" /> View project
                            </a>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 shrink-0 gap-1 px-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive print:hidden"
                          disabled={deleteProjectMutation.isPending}
                          onClick={() => deleteProjectMutation.mutate(p.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </SectionCard>

        {/* Certifications */}
        <SectionCard icon={ShieldCheck} title="Certifications">
          {certifications.length === 0 ? (
            <EmptyHint text="No certifications added yet." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {certifications.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-border/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold leading-tight">{c.name}</h4>
                    {c.verificationStatus === "verified" && (
                      <Badge className="shrink-0 bg-emerald-600 text-emerald-50 hover:bg-emerald-600">
                        Verified
                      </Badge>
                    )}
                  </div>
                  {c.issuingOrganization && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{c.issuingOrganization}</p>
                  )}
                  <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                    {c.subject && <span>{c.subject}</span>}
                    {c.issueDate && <span>· Issued {c.issueDate}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Achievements */}
        <SectionCard icon={Award} title="Achievements">
          {achievements.length === 0 ? (
            <EmptyHint text="No achievements added yet." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {achievements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-border/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold leading-tight">{a.title}</h4>
                    {a.isVerified ? (
                      <Badge className="shrink-0 bg-emerald-600 text-emerald-50 hover:bg-emerald-600">
                        Verified
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="shrink-0 text-muted-foreground">
                        Student-submitted
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                    {a.category && <span>{a.category}</span>}
                    {a.issuingOrganization && <span>· {a.issuingOrganization}</span>}
                    {a.achievementDate && <span>· {a.achievementDate}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Career Interests */}
        <SectionCard icon={Briefcase} title="Career Interests">
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Career Fields
              </div>
              {profile.careerFields && profile.careerFields.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {profile.careerFields.map((cf) => (
                    <Badge key={cf} variant="outline" className="border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-300">
                      {cf}
                    </Badge>
                  ))}
                </div>
              ) : (
                <EmptyHint text="No career fields selected." />
              )}
            </div>
            <Separator />
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Career Goals
              </div>
              {profile.careerGoals && profile.careerGoals.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {profile.careerGoals.map((g) => (
                    <Badge key={g} className="bg-emerald-600 text-emerald-50 hover:bg-emerald-600">
                      {g}
                    </Badge>
                  ))}
                </div>
              ) : (
                <EmptyHint text="No career goals set." />
              )}
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-sm text-foreground">
        {value && value.trim() ? value : <span className="text-muted-foreground/60">—</span>}
      </div>
    </div>
  )
}

function EmptyHint({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground">{text}</p>
}
