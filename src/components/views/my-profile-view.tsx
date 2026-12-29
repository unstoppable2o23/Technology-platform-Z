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
import { Switch } from "@/components/ui/switch"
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
  ShieldCheck,
  UserCheck,
  Settings2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { ACADEMIC_BACKGROUNDS } from "@/lib/academic-backgrounds"
import { CAREER_FIELDS } from "@/lib/career-fields"
import { SKILL_TAXONOMY, ALL_SKILLS, searchSkills, suggestDesiredSkills } from "@/lib/skill-taxonomy"
import {
  SUBJECT_CATEGORIES,
  WORK_ORIENTATION_OPTIONS,
  WORK_STYLE_OPTIONS,
} from "@/lib/unified-profile-config"
import {
  COUNTRY_PICKER_OPTIONS,
  GRADING_SYSTEMS,
  GRADING_LABEL,
  VERIFICATION_LABEL,
  DOC_TYPES,
  flagFromCode,
} from "@/lib/education-systems"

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
  educationCountry?: string | null
  previousEducationCountry?: string | null
  educationSystem?: string | null
  academicRecords?: {
    id?: string
    level: string
    qualification?: string | null
    institution?: string | null
    board?: string | null
    stream?: string | null
    subjects?: string[]
    overallResult?: string | null
    subjectMarks?: Record<string, string>
    status?: string
    currentYear?: string | null
    yearOfCompletion?: string | null
    backlogs?: number | null
    highlights?: string[]
    sortOrder?: number
    // International fields
    country?: string | null
    city?: string | null
    stateProvince?: string | null
    gradingScale?: string | null
    maxScore?: string | null
    minPassScore?: string | null
    equivalentScore?: string | null
    equivalentMethod?: string | null
    standardizedStage?: string | null
    classificationNote?: string | null
    verificationStatus?: string | null
  }[]
  currentEducation: string
  stream: string
  favoriteSubjects: string[]
  strongestSubjects: string[]
  avoidSubjects: string[]
  weakSubjects?: string[]
  academicAchievements?: string[]
  learningStylePreference?: string | null
  skills: string[]
  skillLevels: Record<string, string>
  desiredSkills: string[]
  interests: string[]
  topInterests: string[]
  careerFields: string[]
  careerMotivations: string[]
  careerGoals: string[]
  activitiesEnjoyed?: string[]
  fieldsToExplore?: string[]
  preferredIndustries?: string[]
  coursesConsidering?: string[]
  workOrientation?: string | null
  workStyle?: string | null
  preferredMode: string
  preferredDuration: string
  budgetPreference: string
  subjectProficiency?: Record<string, string>
  // Stage 7 — Career aspirations
  dreamRole?: string | null
  preferredQualification?: string | null
  shortTermGoals?: string | null
  longTermGoals?: string | null
  higherEdPlans?: string | null
  careerUndecided?: boolean
  // Stage 8 — Constraints
  scholarshipNeeded?: boolean
  admissionTimeline?: string | null
  employmentStatus?: string | null
  workExperience?: string | null
  industryRole?: string | null
  // Stage 1 — Personal
  dateOfBirth?: string | null
  gender?: string | null
  country?: string | null
  // Preferred Mode selections (onboarding step 8) — optional: present only when
  // the GET /api/profile response includes them
  preferredEmploymentTypes?: string[]
  preferredWorkArrangements?: string[]
  preferredLearningModes?: string[]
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

      {/* Counsellor sharing & privacy */}
      <CounsellorSharingCard />

      {/* Personal Information */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-primary" /> Personal Information
          </CardTitle>
          <CardDescription>Basic details from your unified profile</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date of Birth / Age</label>
            <Input value={merged.dateOfBirth || ""} onChange={(e) => update("dateOfBirth", e.target.value)} placeholder="DD/MM/YYYY or 16 years" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gender</label>
            <Select value={merged.gender || ""} onValueChange={(v) => update("gender", v)}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Female">Female</SelectItem>
                <SelectItem value="Male">Male</SelectItem>
                <SelectItem value="Non-binary">Non-binary</SelectItem>
                <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Country</label>
            <Input value={merged.country || ""} onChange={(e) => update("country", e.target.value)} placeholder="e.g., India" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">State / Province</label>
            <Input value={merged.state || ""} onChange={(e) => update("state", e.target.value)} placeholder="e.g., Maharashtra" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">City</label>
            <Input value={merged.city || ""} onChange={(e) => update("city", e.target.value)} placeholder="e.g., Pune" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phone</label>
            <Input value={merged.phone || ""} onChange={(e) => update("phone", e.target.value)} placeholder="+91 98765 43210" />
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

      {/* Academic History (multi-record international journey) */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <GraduationCap className="h-5 w-5 text-primary" /> Academic History
          </CardTitle>
          <CardDescription>
            Your education journey — every qualification keeps its own country, board and original grading system. Add a record when you move to the next stage.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {(merged.academicRecords || []).map((rec, i) => (
            <div key={rec.id || i} className="rounded-lg border p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {levelLabel(rec.level)} · {rec.status || "completed"}
                </span>
                <div className="flex items-center gap-2">
                  {rec.verificationStatus && rec.verificationStatus !== "self-reported" && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px]",
                        rec.verificationStatus === "verified" && "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                        rec.verificationStatus === "verification-failed" && "border-red-500/40 bg-red-500/10 text-red-600",
                        rec.verificationStatus === "under-review" && "border-violet-500/40 bg-violet-500/10 text-violet-600"
                      )}
                    >
                      {VERIFICATION_LABEL[rec.verificationStatus] || rec.verificationStatus}
                    </Badge>
                  )}
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      update("academicRecords", (merged.academicRecords || []).filter((_, idx) => idx !== i))
                    }
                    aria-label="Remove record"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  value={rec.qualification || ""}
                  onChange={(e) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, qualification: e.target.value } : r
                    ))
                  }
                  placeholder="Qualification (e.g., Class 10, A-levels, B.Tech)"
                />
                <Input
                  value={rec.institution || ""}
                  onChange={(e) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, institution: e.target.value } : r
                    ))
                  }
                  placeholder="Institution"
                />
                <Input
                  value={rec.board || ""}
                  onChange={(e) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, board: e.target.value } : r
                    ))
                  }
                  placeholder="Board / awarding body (e.g., CBSE, AQA, Edexcel)"
                />
                <Select
                  value={rec.country || ""}
                  onValueChange={(v) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, country: v } : r
                    ))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Country of this qualification" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56 scroll-thin">
                    {COUNTRY_PICKER_OPTIONS.map((c) => (
                      <SelectItem key={`rec-${i}-${c.code}`} value={c.code}>
                        {c.flagEmoji} {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={rec.overallResult || ""}
                  onChange={(e) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, overallResult: e.target.value } : r
                    ))
                  }
                  placeholder="Original result (e.g., 92%, 8.4 CGPA, A*A*B)"
                />
                <Select
                  value={rec.gradingScale || ""}
                  onValueChange={(v) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, gradingScale: v } : r
                    ))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Grading system (original)" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56 scroll-thin">
                    {GRADING_SYSTEMS.map((g) => (
                      <SelectItem key={`rec-${i}-${g.id}`} value={g.id}>{g.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={rec.yearOfCompletion || ""}
                  onChange={(e) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, yearOfCompletion: e.target.value } : r
                    ))
                  }
                  placeholder="Year (e.g., 2024 / Expected 2027)"
                />
                <Input
                  value={rec.city || ""}
                  onChange={(e) =>
                    update("academicRecords", (merged.academicRecords || []).map((r, idx) =>
                      idx === i ? { ...r, city: e.target.value } : r
                    ))
                  }
                  placeholder="City (optional)"
                />
              </div>
              {rec.gradingScale && GRADING_LABEL[rec.gradingScale] && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Grading system: {GRADING_LABEL[rec.gradingScale]} — original grades are preserved and never converted.
                </p>
              )}
              {rec.equivalentScore && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Equivalent (recorded separately): {rec.equivalentScore}
                  {rec.equivalentMethod ? ` — ${rec.equivalentMethod}` : ""}
                </p>
              )}
              {rec.subjects && rec.subjects.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">Subjects: {rec.subjects.join(", ")}</p>
              )}
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              update("academicRecords", [
                ...(merged.academicRecords || []),
                {
                  level: "undergraduate",
                  qualification: "",
                  institution: "",
                  overallResult: "",
                  yearOfCompletion: "",
                  status: "pursuing",
                  subjects: [],
                  country: merged.educationCountry || "",
                },
              ])
            }
          >
            <Plus className="mr-1 h-3.5 w-3.5" /> Add education stage
          </Button>
          {(!merged.academicRecords || merged.academicRecords.length === 0) && (
            <p className="text-xs text-muted-foreground">
              No history saved yet — records created here power smarter recommendations.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Academic Documents (optional verification) */}
      <AcademicDocumentsCard profileId={merged.id} />

      {/* Academic Strengths */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Star className="h-5 w-5 text-primary" /> Academic Strengths
          </CardTitle>
          <CardDescription>Strong and weak subjects shape which courses suit you best</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <SubjectChipsRow
            label={`Favourite Subjects (${merged.favoriteSubjects?.length || 0})`}
            selected={merged.favoriteSubjects || []}
            onToggle={(s) => update("favoriteSubjects", toggleInArray(merged.favoriteSubjects || [], s))}
          />
          <SubjectChipsRow
            label={`Strongest Subjects (${merged.strongestSubjects?.length || 0})`}
            selected={merged.strongestSubjects || []}
            onToggle={(s) => update("strongestSubjects", toggleInArray(merged.strongestSubjects || [], s))}
          />
          <SubjectChipsRow
            label={`Subjects Needing Improvement (${merged.weakSubjects?.length || 0})`}
            selected={merged.weakSubjects || []}
            onToggle={(s) => update("weakSubjects", toggleInArray(merged.weakSubjects || [], s))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Learning Style Preference</label>
              <Select value={merged.learningStylePreference || ""} onValueChange={(v) => update("learningStylePreference", v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Select preference" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="practical">Practical — labs, projects, hands-on</SelectItem>
                  <SelectItem value="theoretical">Theoretical — concepts, analysis</SelectItem>
                  <SelectItem value="balanced">Balanced mix</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Academic Achievements</label>
              <Input
                value={(merged.academicAchievements || []).join(", ")}
                onChange={(e) =>
                  update("academicAchievements", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))
                }
                placeholder="Olympiads, competitions — separate with commas"
              />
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

      {/* Career Goals & Aspirations */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Target className="h-5 w-5 text-primary" /> Career Goals & Aspirations
          </CardTitle>
          <CardDescription>What do you want to become? Not sure yet? That's fine too.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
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
            {(!merged.careerGoals || merged.careerGoals.length === 0) && !merged.careerUndecided && (
              <span className="text-xs text-muted-foreground">No career goals set yet — add some from the Career Predictor or Course Finder.</span>
            )}
            {merged.careerUndecided && (
              <Badge variant="outline" className="border-primary/40 text-primary">
                Still exploring — discovering suitable options
              </Badge>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Dream Role</label>
              <Input value={merged.dreamRole || ""} onChange={(e) => update("dreamRole", e.target.value)} placeholder="e.g., AI Researcher" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Preferred Qualification</label>
              <Select value={merged.preferredQualification || ""} onValueChange={(v) => update("preferredQualification", v)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Select level" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="UG">Undergraduate / Bachelor&apos;s</SelectItem>
                  <SelectItem value="PG">Postgraduate / Master&apos;s</SelectItem>
                  <SelectItem value="Diploma">Diploma / Certificate</SelectItem>
                  <SelectItem value="Doctoral">PhD / Doctoral</SelectItem>
                  <SelectItem value="Foundation">Foundation / Pathway</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Short-term Goals</label>
              <Input value={merged.shortTermGoals || ""} onChange={(e) => update("shortTermGoals", e.target.value)} placeholder="e.g., Crack JEE Mains, score 90%+" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Long-term Ambitions</label>
              <Input value={merged.longTermGoals || ""} onChange={(e) => update("longTermGoals", e.target.value)} placeholder="e.g., Lead an AI team, start my own company" />
            </div>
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

      {/* Preferred Mode selections (read-only, from onboarding step 8) */}
      {profile && typeof profile.preferredEmploymentTypes !== "undefined" && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Settings2 className="h-5 w-5 text-primary" /> Preferred Mode
            </CardTitle>
            <CardDescription>Your preferred work and learning modes from onboarding</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <PreferredModeGroup label="Employment Type" values={merged.preferredEmploymentTypes} />
            <PreferredModeGroup label="Work Arrangement" values={merged.preferredWorkArrangements} />
            <PreferredModeGroup label="Learning Mode" values={merged.preferredLearningModes} />
          </CardContent>
        </Card>
      )}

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

// ---- Helpers ----------------------------------------------------------------

function levelLabel(level: string): string {
  switch (level) {
    case "school-10": return "Class 10"
    case "school-12": return "Class 12"
    case "diploma": return "Diploma"
    case "undergraduate": return "Undergraduate"
    case "postgraduate": return "Postgraduate"
    case "working": return "Graduate / Working"
    default: return level
  }
}

function SubjectChipsRow({
  label,
  selected,
  onToggle,
}: {
  label: string
  selected: string[]
  onToggle: (subject: string) => void
}) {
  const allSubjects = SUBJECT_CATEGORIES.flatMap((c) => c.items)
  return (
    <div>
      <div className="mb-1.5 text-sm font-semibold">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {allSubjects.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onToggle(s)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
              selected.includes(s)
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-primary/40",
            )}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

// ---- Preferred Mode display (read-only) -----------------------------------

function PreferredModeGroup({ label, values }: { label: string; values?: string[] }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </label>
      <div className="flex flex-wrap gap-1.5">
        {values && values.length > 0 ? (
          values.map((v) => (
            <span
              key={v}
              className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground"
            >
              {v}
            </span>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">No preference set</span>
        )}
      </div>
    </div>
  )
}

// ---- Counsellor sharing & privacy ---------------------------------------

type ConsentData = {
  counsellor: {
    name: string
    email: string
    organisation: string | null
    specialisation: string | null
  } | null
  consent: {
    shareProfile: boolean
    shareAssessments: boolean
    shareRecommendations: boolean
    shareProgress: boolean
    updatedAt: string | null
  } | null
}

const CONSENT_AREA_INFO: {
  key: "shareProfile" | "shareAssessments" | "shareRecommendations" | "shareProgress"
  label: string
  desc: string
}[] = [
  {
    key: "shareProfile",
    label: "Profile & academic background",
    desc: "Your education, subjects, interests and goals",
  },
  {
    key: "shareAssessments",
    label: "Assessment submissions",
    desc: "The answers you gave in Course Finder, Career Predictor and Career Match",
  },
  {
    key: "shareRecommendations",
    label: "Recommendations",
    desc: "The courses and careers the tools matched for you",
  },
  {
    key: "shareProgress",
    label: "Progress & activity",
    desc: "Your saved items and platform activity timeline",
  },
]

function CounsellorSharingCard() {
  const qc = useQueryClient()

  const q = useQuery<ConsentData>({
    queryKey: ["share-consent"],
    queryFn: async () => {
      const r = await fetch("/api/profile/share-consent")
      if (!r.ok) throw new Error("Failed to load sharing settings")
      return r.json()
    },
  })

  const save = useMutation({
    mutationFn: async (next: Partial<Record<"shareProfile" | "shareAssessments" | "shareRecommendations" | "shareProgress", boolean>>) => {
      const r = await fetch("/api/profile/share-consent", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      })
      if (!r.ok) throw new Error("Failed to save")
      return r.json()
    },
    onSuccess: () => {
      toast.success("Sharing preferences updated")
      qc.invalidateQueries({ queryKey: ["share-consent"] })
    },
    onError: () => toast.error("Could not save sharing preferences"),
  })

  if (q.isLoading) return null

  // No linked counsellor — nothing to share, show a calm explanation
  if (!q.data?.counsellor) {
    return (
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-primary" /> Counsellor Sharing
          </CardTitle>
          <CardDescription>
            You are not linked to a counsellor yet. When you join via a counsellor&apos;s
            referral link, you control exactly what they can see.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const consent = q.data.consent!
  const c = q.data.counsellor
  const toggle = (key: "shareProfile" | "shareAssessments" | "shareRecommendations" | "shareProgress") => {
    save.mutate({ [key]: !consent[key] })
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck className="h-5 w-5 text-primary" /> Counsellor Sharing
        </CardTitle>
        <CardDescription>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5" />
            Your counsellor: <span className="font-medium text-foreground">{c.name}</span>
            {c.organisation ? ` · ${c.organisation}` : ""}
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="mb-3 text-sm text-muted-foreground">
          Choose what {c.name} can see. Turning an area off hides it from your counsellor — it
          never affects your own tools.
        </p>
        <div className="space-y-3">
          {CONSENT_AREA_INFO.map((area) => (
            <div
              key={area.key}
              className="flex items-center justify-between gap-4 rounded-lg border p-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">{area.label}</p>
                <p className="text-xs text-muted-foreground">{area.desc}</p>
              </div>
              <Switch
                checked={consent[area.key]}
                onCheckedChange={() => toggle(area.key)}
                disabled={save.isPending}
                aria-label={`Toggle sharing of ${area.label}`}
              />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

/**
 * Academic Documents card — OPTIONAL document submission & verification.
 * Students upload certificates / transcripts; counsellors review them.
 * Self-reported profile data is never automatically verified.
 */
type AcademicDoc = {
  id: string
  docType: string
  fileName: string
  mimeType: string
  sizeKb: number
  verificationStatus: string
  uploadNote: string | null
  reviewNote: string | null
  academicRecordId: string | null
  reviewedAt: string | null
  createdAt: string
}

function AcademicDocumentsCard({ profileId }: { profileId: string }) {
  const qc = useQueryClient()
  const [docType, setDocType] = useState<string>("Mark sheet")
  const [uploadNote, setUploadNote] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  const q = useQuery<{ documents: AcademicDoc[] }>({
    queryKey: ["academic-documents", profileId],
    queryFn: async () => {
      const r = await fetch("/api/profile/documents")
      if (!r.ok) throw new Error("Failed to load documents")
      return r.json()
    },
  })

  const upload = async () => {
    if (!file) {
      toast.error("Choose a document first (PDF, PNG, JPG or WEBP — max 3 MB)")
      return
    }
    setUploading(true)
    try {
      const form = new FormData()
      form.append("file", file)
      form.append("docType", docType)
      if (uploadNote.trim()) form.append("uploadNote", uploadNote.trim())
      const r = await fetch("/api/profile/documents", { method: "POST", body: form })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || "Upload failed")
      toast.success("Document submitted for verification")
      setFile(null)
      setUploadNote("")
      qc.invalidateQueries({ queryKey: ["academic-documents", profileId] })
    } catch (e: any) {
      toast.error(e?.message || "Upload failed")
    }
    setUploading(false)
  }

  const remove = async (id: string) => {
    try {
      const r = await fetch(`/api/profile/documents?id=${id}`, { method: "DELETE" })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || "Could not remove")
      toast.success("Document removed")
      qc.invalidateQueries({ queryKey: ["academic-documents", profileId] })
    } catch (e: any) {
      toast.error(e?.message || "Could not remove")
    }
  }

  const docs = q.data?.documents || []

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck className="h-5 w-5 text-primary" /> Academic Documents
          <Badge variant="outline" className="ml-1 text-[10px] font-normal">Optional</Badge>
        </CardTitle>
        <CardDescription>
          Upload certificates, mark sheets or transcripts so your counsellor can verify your
          qualifications. Your self-reported profile works without them.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Document type</label>
            <Select value={docType} onValueChange={setDocType}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {DOC_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Document file (max 3 MB)</label>
            <Input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Input
              placeholder="Optional note — e.g., Class 12 CBSE marksheet 2024"
              value={uploadNote}
              onChange={(e) => setUploadNote(e.target.value)}
            />
          </div>
        </div>
        <Button size="sm" onClick={upload} disabled={uploading || !file}>
          {uploading ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1 h-3.5 w-3.5" />}
          {uploading ? "Uploading..." : "Submit document"}
        </Button>

        {docs.length > 0 && (
          <div className="space-y-2">
            {docs.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{d.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.docType} · {d.sizeKb} KB · {new Date(d.createdAt).toLocaleDateString()}
                    {d.uploadNote ? ` · ${d.uploadNote}` : ""}
                  </p>
                  {d.reviewNote && (
                    <p className="mt-1 text-xs text-muted-foreground">Reviewer note: {d.reviewNote}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px]",
                      d.verificationStatus === "verified" && "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                      d.verificationStatus === "verification-failed" && "border-red-500/40 bg-red-500/10 text-red-600",
                      d.verificationStatus === "under-review" && "border-violet-500/40 bg-violet-500/10 text-violet-600",
                      d.verificationStatus === "documents-submitted" && "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
                      d.verificationStatus === "additional-info-required" && "border-orange-500/40 bg-orange-500/10 text-orange-600"
                    )}
                  >
                    {VERIFICATION_LABEL[d.verificationStatus] || d.verificationStatus}
                  </Badge>
                  {d.verificationStatus !== "under-review" && d.verificationStatus !== "verified" && (
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => remove(d.id)}
                      aria-label="Remove document"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {docs.length === 0 && !q.isLoading && (
          <p className="text-xs text-muted-foreground">
            No documents submitted yet — verification is entirely optional.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
