"use client"

/**
 * My Profile View — Unified Student Profile Management
 * ====================================================
 * The single place where students manage their information.
 * All three features (Course Finder, Career Predictor, Career Match)
 * read from this same profile — ENTER ONCE, USE EVERYWHERE.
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
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  GraduationCap,
  Wrench,
  Target,
  Check,
  X,
  Search,
  Plus,
  Loader2,
  Compass,
  Briefcase,
  TrendingUp,
  Star,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { ACADEMIC_BACKGROUNDS } from "@/lib/academic-backgrounds"
import { CAREER_FIELDS } from "@/lib/career-fields"
import { SKILL_TAXONOMY, ALL_SKILLS, searchSkills, suggestDesiredSkills } from "@/lib/skill-taxonomy"

type UnifiedProfile = {
  id: string
  userId: string
  academicBackground: string | null
  degree: string | null
  specialization: string | null
  streamSubcategory: string | null
  institution: string | null
  currentYear: string | null
  graduationYear: string | null
  careerStatus: string | null
  currentEducation: string
  stream: string
  favoriteSubjects: string[]
  strongestSubjects: string[]
  avoidSubjects: string[]
  skills: string[]
  skillLevels: Record<string, string>
  desiredSkills: string[]
  interests: string[]
  topInterests: string[]
  careerFields: string[]
  careerMotivations: string[]
  careerGoals: string[]
  preferredMode: string
  preferredDuration: string
  budgetPreference: string
  profileCompletion: number
  preferredLanguage: string | null
  city: string | null
  state: string | null
  phone: string | null
  onboardingComplete: boolean
  createdAt: string
  updatedAt: string
}

function toggleInArray(arr: string[], item: string): string[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]
}

export function MyProfileView() {
  const qc = useQueryClient()
  const [skillSearch, setSkillSearch] = useState("")
  const [desiredSkillSearch, setDesiredSkillSearch] = useState("")

  // Load unified profile
  const { data, isLoading } = useQuery<{ profile: UnifiedProfile | null }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const r = await fetch("/api/profile")
      if (r.status === 401) return { profile: null }
      if (!r.ok) throw new Error("Failed to load profile")
      return r.json()
    },
    retry: 1,
  })

  const profile = data?.profile

  // Save mutation — updates the profile via PUT /api/profile
  const saveMutation = useMutation({
    mutationFn: async (updates: Record<string, unknown>) => {
      const r = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      })
      if (!r.ok) throw new Error("Failed to save profile")
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] })
      toast.success("Profile saved — all features updated")
    },
    onError: () => toast.error("Failed to save profile"),
  })

  // Add skill mutation
  const addSkillMutation = useMutation({
    mutationFn: async (params: { skillName: string; skillStatus: string; proficiencyLevel?: string }) => {
      const r = await fetch("/api/profile/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      })
      if (!r.ok) throw new Error("Failed to add skill")
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] })
    },
  })

  // Remove skill mutation
  const removeSkillMutation = useMutation({
    mutationFn: async ({ skillName, skillStatus }: { skillName: string; skillStatus: string }) => {
      const r = await fetch(`/api/profile/skills/${encodeURIComponent(skillName)}?skillStatus=${skillStatus}`, {
        method: "DELETE",
      })
      if (!r.ok) throw new Error("Failed to remove skill")
      return r.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] })
    },
  })

  // Local state for the profile — synced from server data
  const [local, setLocal] = useState<Partial<UnifiedProfile>>({})
  const merged = useMemo(() => {
    return { ...profile, ...local } as UnifiedProfile
  }, [profile, local])

  const update = (field: string, value: unknown) => {
    setLocal((prev) => ({ ...prev, [field]: value }))
  }

  const saveAll = () => {
    saveMutation.mutate(local)
    setLocal({})
  }

  const hasChanges = Object.keys(local).length > 0

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Sign in to view your profile</CardTitle>
            <CardDescription>
              Your unified student profile powers all EduCompass features.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const selectedBg = ACADEMIC_BACKGROUNDS.find((b) => b.id === merged.academicBackground)
  const skillSuggestions = suggestDesiredSkills(
    merged.academicBackground || "12th-science",
    merged.careerFields || [],
    merged.skills || [],
    8,
  )

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Compass className="h-3.5 w-3.5" />
          My Profile
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Unified Student Profile</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Enter your information once — it powers AI Course Finder, Career Predictor, and Career Match.
        </p>
      </header>

      {/* Profile completion */}
      <Card className="mb-6 border-primary/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <TrendingUp className="h-4 w-4 text-primary" />
                Profile Completion: {merged.profileCompletion}%
              </div>
              <Progress value={merged.profileCompletion} className="mt-2 h-2" />
              <p className="mt-1.5 text-xs text-muted-foreground">
                {merged.profileCompletion < 50
                  ? "Complete more fields to get better recommendations across all features."
                  : merged.profileCompletion < 80
                    ? "Good progress! A few more fields will improve accuracy."
                    : "Excellent! Your profile is well-configured for personalized recommendations."}
              </p>
            </div>
            {hasChanges && (
              <Button onClick={saveAll} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}
                Save Changes
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Academic Background */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <GraduationCap className="h-5 w-5 text-primary" /> Academic Background
          </CardTitle>
          <CardDescription>Your education details — shared across all features</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Academic Background
            </label>
            <Select
              value={merged.academicBackground || ""}
              onValueChange={(v) => update("academicBackground", v)}
            >
              <SelectTrigger className="w-full"><SelectValue placeholder="Select your background" /></SelectTrigger>
              <SelectContent>
                {ACADEMIC_BACKGROUNDS.map((bg) => (
                  <SelectItem key={bg.id} value={bg.id}>{bg.label} — {bg.description}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedBg && selectedBg.degrees.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Degree</label>
                <Select value={merged.degree || ""} onValueChange={(v) => update("degree", v)}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Select degree" /></SelectTrigger>
                  <SelectContent>
                    {selectedBg.degrees.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Specialization</label>
                <Select value={merged.specialization || ""} onValueChange={(v) => update("specialization", v)}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Select specialization" /></SelectTrigger>
                  <SelectContent className="max-h-60">
                    {selectedBg.specializations.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Institution (optional)</label>
              <Input
                value={merged.institution || ""}
                onChange={(e) => update("institution", e.target.value)}
                placeholder="College / University name"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Current Year</label>
              <Select value={merged.currentYear || ""} onValueChange={(v) => update("currentYear", v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Select year" /></SelectTrigger>
                <SelectContent>
                  {["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year", "Completed"].map((y) => (
                    <SelectItem key={y} value={y}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Skills */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Wrench className="h-5 w-5 text-primary" /> Skills
          </CardTitle>
          <CardDescription>
            Your current skills and skills you want to develop — used by all features
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Current Skills */}
          <div>
            <div className="mb-2 text-sm font-semibold">Current Skills ({merged.skills?.length || 0})</div>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={skillSearch}
                onChange={(e) => setSkillSearch(e.target.value)}
                placeholder="Search skills to add..."
                className="pl-9"
              />
            </div>
            {skillSearch.trim() && (
              <div className="mb-2 flex flex-wrap gap-1.5 rounded-lg border p-2">
                {searchSkills(skillSearch).slice(0, 15).map(({ skill }) => {
                  const has = merged.skills?.includes(skill)
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => {
                        if (has) {
                          removeSkillMutation.mutate({ skillName: skill, skillStatus: "have" })
                        } else {
                          addSkillMutation.mutate({ skillName: skill, skillStatus: "have", proficiencyLevel: "intermediate" })
                        }
                      }}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                        has ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/40",
                      )}
                    >
                      {has ? <Check className="mr-1 inline h-3 w-3" /> : <Plus className="mr-1 inline h-3 w-3" />}
                      {skill}
                    </button>
                  )
                })}
              </div>
            )}
            {merged.skills && merged.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {merged.skills.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => removeSkillMutation.mutate({ skillName: s, skillStatus: "have" })}
                    className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                  >
                    {s} <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <Separator />

          {/* Desired Skills */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <Target className="h-4 w-4 text-primary" /> Skills to Develop ({merged.desiredSkills?.length || 0})
            </div>
            {skillSuggestions.length > 0 && (
              <div className="mb-2 rounded-lg bg-primary/5 p-2">
                <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Suggested for you:</div>
                <div className="flex flex-wrap gap-1.5">
                  {skillSuggestions.map((s) => {
                    const has = merged.desiredSkills?.includes(s)
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          if (has) {
                            removeSkillMutation.mutate({ skillName: s, skillStatus: "want" })
                          } else {
                            addSkillMutation.mutate({ skillName: s, skillStatus: "want" })
                          }
                        }}
                        className={cn(
                          "rounded-full border border-dashed px-2.5 py-1 text-xs font-medium transition-all",
                          has ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/40",
                        )}
                      >
                        {has ? <Check className="mr-1 inline h-3 w-3" /> : <Plus className="mr-1 inline h-3 w-3" />}
                        {s}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={desiredSkillSearch}
                onChange={(e) => setDesiredSkillSearch(e.target.value)}
                placeholder="Search skills to develop..."
                className="pl-9"
              />
            </div>
            {desiredSkillSearch.trim() && (
              <div className="mb-2 flex flex-wrap gap-1.5 rounded-lg border p-2">
                {searchSkills(desiredSkillSearch).filter(({ skill }) => !merged.skills?.includes(skill)).slice(0, 15).map(({ skill }) => {
                  const has = merged.desiredSkills?.includes(skill)
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => {
                        if (has) {
                          removeSkillMutation.mutate({ skillName: skill, skillStatus: "want" })
                        } else {
                          addSkillMutation.mutate({ skillName: skill, skillStatus: "want" })
                        }
                      }}
                      className={cn(
                        "rounded-full border border-dashed px-2.5 py-1 text-xs font-medium transition-all",
                        has ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/40",
                      )}
                    >
                      {has ? <Check className="mr-1 inline h-3 w-3" /> : <Plus className="mr-1 inline h-3 w-3" />}
                      {skill}
                    </button>
                  )
                })}
              </div>
            )}
            {merged.desiredSkills && merged.desiredSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {merged.desiredSkills.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => removeSkillMutation.mutate({ skillName: s, skillStatus: "want" })}
                    className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                  >
                    {s} <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Career Fields & Interests */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Briefcase className="h-5 w-5 text-primary" /> Career Fields & Interests
          </CardTitle>
          <CardDescription>What fields interest you — drives multidisciplinary recommendations</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="mb-2 text-sm font-semibold">Career Fields</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CAREER_FIELDS.map((cf) => {
                const active = merged.careerFields?.includes(cf.label)
                return (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() => update("careerFields", toggleInArray(merged.careerFields || [], cf.label))}
                    className={cn(
                      "flex flex-col items-start gap-0.5 rounded-lg border p-2.5 text-left transition-all",
                      active ? "border-primary bg-primary/5 shadow-sm" : "border-border hover:border-primary/40",
                    )}
                  >
                    <span className="text-xs font-semibold">{cf.label}</span>
                    <span className="text-[10px] text-muted-foreground line-clamp-1">{cf.description}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Career Goals */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Target className="h-5 w-5 text-primary" /> Career Goals
          </CardTitle>
          <CardDescription>What do you want to become?</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {merged.careerGoals?.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => update("careerGoals", merged.careerGoals!.filter((x) => x !== g))}
                className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
              >
                {g} <X className="h-3 w-3" />
              </button>
            ))}
            {(!merged.careerGoals || merged.careerGoals.length === 0) && (
              <span className="text-xs text-muted-foreground">No career goals set yet — add some from the Career Predictor or Course Finder.</span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Star className="h-5 w-5 text-primary" /> Preferences
          </CardTitle>
          <CardDescription>Learning preferences used across all features</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Preferred Mode</label>
            <Select value={merged.preferredMode || "any"} onValueChange={(v) => update("preferredMode", v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Full-time">Full-time</SelectItem>
                <SelectItem value="Online">Online</SelectItem>
                <SelectItem value="Part-time">Part-time</SelectItem>
                <SelectItem value="any">No preference</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Budget</label>
            <Select value={merged.budgetPreference || "any"} onValueChange={(v) => update("budgetPreference", v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="under-5L">Under ₹5 Lakhs</SelectItem>
                <SelectItem value="5-10L">₹5 - 10 Lakhs</SelectItem>
                <SelectItem value="10-20L">₹10 - 20 Lakhs</SelectItem>
                <SelectItem value="20L+">Above ₹20 Lakhs</SelectItem>
                <SelectItem value="any">No preference</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Duration</label>
            <Select value={merged.preferredDuration || "any"} onValueChange={(v) => update("preferredDuration", v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1-2">1 - 2 Years</SelectItem>
                <SelectItem value="3-4">3 - 4 Years</SelectItem>
                <SelectItem value="2">Up to 2 Years</SelectItem>
                <SelectItem value="any">No preference</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Sticky save bar */}
      {hasChanges && (
        <div className="sticky bottom-4 z-10 mx-auto max-w-md">
          <Card className="border-primary shadow-lg">
            <CardContent className="flex items-center justify-between gap-3 p-3">
              <span className="text-xs text-muted-foreground">
                {Object.keys(local).length} unsaved {Object.keys(local).length === 1 ? "change" : "changes"}
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setLocal({})}>Discard</Button>
                <Button size="sm" onClick={saveAll} disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1 h-3.5 w-3.5" />}
                  Save
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
