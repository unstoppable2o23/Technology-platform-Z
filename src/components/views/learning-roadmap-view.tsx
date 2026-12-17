"use client"

/**
 * Learning Roadmap — Structured learning paths generated from the student's
 * profile, career goals, and existing course/skill data.
 * Uses the career path engine's roadmap templates — no AI required.
 */

import { useState, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Route, Loader2, Check, Target, Star, TrendingUp, GraduationCap } from "lucide-react"
import { cn } from "@/lib/utils"
import { ROADMAP_TEMPLATES, SPECIALIZATION_SUGGESTIONS, CAREER_FIELD_LABELS } from "@/lib/roadmap-data"

type Profile = {
  academicBackground: string | null
  degree: string | null
  specialization: string | null
  skills: string[]
  desiredSkills: string[]
  careerFields: string[]
  careerGoals: string[]
}

export function LearningRoadmapView() {
  const { data: profileData, isLoading } = useQuery<{ profile: Profile | null }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const r = await fetch("/api/profile")
      if (r.status === 401) return { profile: null }
      if (!r.ok) throw new Error("Failed")
      return r.json()
    },
  })

  const profile = profileData?.profile
  const [selectedField, setSelectedField] = useState<string | null>(null)

  // Determine the best career field for the student
  const relevantFields = useMemo(() => {
    if (!profile) return []
    const fields = new Set<string>()
    // From explicit career field selection
    for (const cf of profile.careerFields || []) fields.add(cf)
    // From career goals — map goal to field
    for (const goal of profile.careerGoals || []) {
      for (const [fieldId, labels] of Object.entries(CAREER_FIELD_LABELS)) {
        if (labels.some((l) => goal.toLowerCase().includes(l.toLowerCase()))) {
          fields.add(fieldId)
        }
      }
    }
    return [...fields]
  }, [profile])

  const activeField = selectedField || relevantFields[0] || "healthcare"
  const roadmap = ROADMAP_TEMPLATES[activeField] || ROADMAP_TEMPLATES.healthcare
  const specializations = SPECIALIZATION_SUGGESTIONS[activeField] || []

  // Calculate progress per stage based on skills
  const stageProgress = useMemo(() => {
    const allSkills = [...(profile?.skills || []), ...(profile?.desiredSkills || [])]
    return roadmap.map((stage) => {
      const haveCount = stage.skills.filter((s) =>
        allSkills.some((ms) => ms.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(ms.toLowerCase())),
      ).length
      return Math.round((haveCount / stage.skills.length) * 100)
    })
  }, [roadmap, profile])

  if (isLoading) {
    return <div className="flex min-h-[400px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card><CardHeader><CardTitle>Sign in to view your roadmap</CardTitle></CardHeader></Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Route className="h-3.5 w-3.5" /> Learning Roadmap
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Your Personalized Learning Path</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Structured learning paths based on your academic background, skills, and career goals.
          Generated from existing course and skill data — no AI required.
        </p>
      </header>

      {/* Field selector */}
      {relevantFields.length > 0 && (
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Career Field</div>
            <div className="flex flex-wrap gap-2">
              {relevantFields.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSelectedField(f)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
                    activeField === f ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/40",
                  )}
                >
                  {CAREER_FIELD_LABELS[f]?.[0] || f}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Profile context */}
      <Card className="mb-6 border-primary/20">
        <CardContent className="p-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Background</div>
              <div className="text-sm font-medium">{profile.academicBackground || "Not set"}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Degree</div>
              <div className="text-sm font-medium">{profile.degree || "—"}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Current Skills</div>
              <div className="text-sm font-medium">{profile.skills?.length || 0} skills</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Roadmap stages */}
      <div className="space-y-4">
        {roadmap.map((stage, idx) => (
          <Card key={idx} className={cn(stageProgress[idx] === 100 && "border-emerald-500/30")}>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold",
                    stageProgress[idx] === 100 ? "bg-emerald-500 text-white" : stageProgress[idx] > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                  )}>
                    {stageProgress[idx] === 100 ? <Check className="h-4 w-4" /> : idx + 1}
                  </div>
                  <div>
                    <CardTitle className="text-base">{stage.stage}</CardTitle>
                    <CardDescription className="text-xs">{stage.description}</CardDescription>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-primary">{stageProgress[idx]}%</div>
                  <div className="text-[10px] text-muted-foreground">complete</div>
                </div>
              </div>
              <Progress value={stageProgress[idx]} className="mt-2 h-1.5" />
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {stage.skills.map((s) => {
                  const have = (profile.skills || []).some((ms) => ms.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(ms.toLowerCase()))
                  const want = (profile.desiredSkills || []).some((ms) => ms.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(ms.toLowerCase()))
                  return (
                    <Badge
                      key={s}
                      variant={have ? "default" : want ? "secondary" : "outline"}
                      className={cn(have && "bg-emerald-500/10 text-emerald-600 border-emerald-500/30")}
                    >
                      {have && <Check className="mr-1 h-3 w-3" />}
                      {s}
                    </Badge>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Specializations */}
      {specializations.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Star className="h-4 w-4 text-primary" /> Potential Specializations
            </CardTitle>
            <CardDescription>Areas you can specialize in within this field</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {specializations.map((s) => (
                <Badge key={s} variant="outline" className="text-sm">{s}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Disclaimer */}
      <p className="mt-6 text-center text-xs text-muted-foreground">
        <Target className="mr-1 inline h-3 w-3" />
        Roadmaps are generated from existing course and career data. They are guidance, not a guarantee of employment.
      </p>
    </div>
  )
}
