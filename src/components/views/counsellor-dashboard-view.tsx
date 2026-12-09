"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { toast } from "sonner"
import {
  Users,
  Link2,
  Copy,
  Check,
  UserCircle2,
  GraduationCap,
  Mail,
  Phone,
  MapPin,
  Target,
  BookOpen,
  Trophy,
  FileText,
  TrendingUp,
  Brain,
  Lock,
  AlertCircle,
  Loader2,
  ChevronLeft,
  Building2,
  Calendar,
  BadgeCheck,
  ExternalLink,
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

// ---- Types (mirror the API responses) -----------------------------------

type CounsellorProfileData = {
  id: string
  urlId: string
  shareUrl: string
  organisation: string | null
  specialisation: string | null
  bio: string | null
  isActive: boolean
  studentCount: number
  permissions: Record<string, boolean>
}

type StudentSummary = {
  id: string
  userId: string
  name: string
  email: string
  phone: string | null
  joinedAt: string
  onboardingComplete: boolean
  educationLevel: string | null
  currentQualification: string | null
  fieldOfInterest: string | null
  preferredCountries: string | null
  targetLevel: string | null
  intendedField: string | null
  studyDestination: string | null
  budgetTotal: string | null
  careerObjective: string | null
  purchases: number
  attempts: number
}

type StudentsListResponse = {
  permissions: Record<string, boolean>
  students: StudentSummary[]
}

type StudentDetail = {
  id: string
  userId: string
  name: string
  email: string
  phone: string | null
  joinedAt: string
  counsellorPerms: Record<string, boolean>
  studentPerms: Record<string, boolean>
  onboardingComplete: boolean
  profile?: Record<string, string | null>
  academic?: Record<string, string | null>
  tests?: {
    attempts: Array<{
      id: string
      testId: string
      testName: string
      category: string
      score: number | null
      status: string
      completedAt: string | null
      results: string | null
      answers: string | null
    }>
    purchases: Array<{
      id: string
      testId: string
      testName: string
      category: string
      paymentStatus: string
      purchasedAt: string
    }>
  }
  progress?: {
    onboardingComplete: boolean
    purchasesCount: number
    attemptsCount: number
    completedAssessments: number
  }
}

// ---- Main component -----------------------------------------------------

export function CounsellorDashboardView() {
  const session = useAppStore((s) => s.session)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const qc = useQueryClient()

  const profileQ = useQuery<CounsellorProfileData>({
    queryKey: ["counsellor", "profile"],
    queryFn: async () => {
      const r = await fetch("/api/counsellor/profile")
      if (!r.ok) throw new Error("Failed to load profile")
      return r.json()
    },
    enabled: !!session && (session.role === "COUNSELLOR" || session.role === "ADMIN"),
  })

  const studentsQ = useQuery<StudentsListResponse>({
    queryKey: ["counsellor", "students"],
    queryFn: async () => {
      const r = await fetch("/api/counsellor/students")
      if (!r.ok) throw new Error("Failed to load students")
      return r.json()
    },
    enabled: !!session && (session.role === "COUNSELLOR" || session.role === "ADMIN"),
  })

  const handleCopy = async () => {
    if (!profileQ.data) return
    try {
      await navigator.clipboard.writeText(profileQ.data.shareUrl)
      setCopied(true)
      toast.success("Referral URL copied — share it with your students")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Could not copy to clipboard")
    }
  }

  if (profileQ.isLoading || studentsQ.isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="mt-4 h-24 w-full" />
        <Skeleton className="mt-4 h-64 w-full" />
      </div>
    )
  }

  if (profileQ.isError || !profileQ.data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-muted-foreground" />
        <h2 className="mt-4 text-2xl font-bold">No counsellor profile</h2>
        <p className="mt-2 text-muted-foreground">
          This account does not have a counsellor profile attached. Please contact the administrator.
        </p>
      </div>
    )
  }

  const profile = profileQ.data
  const perms = profile.permissions || {}
  const students = studentsQ.data?.students ?? []

  // ---- Student detail view ----------------------------------------------
  if (selectedStudentId) {
    return (
      <StudentDetail
        studentId={selectedStudentId}
        onBack={() => setSelectedStudentId(null)}
      />
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Counsellor Dashboard</h1>
              <p className="text-sm text-muted-foreground">
                {profile.organisation ? `${profile.organisation} · ` : ""}
                {profile.specialisation || "Career & Study Abroad Guidance"}
              </p>
            </div>
          </div>
          <Badge variant={profile.isActive ? "default" : "secondary"} className="self-start">
            {profile.isActive ? "Active" : "Paused"}
          </Badge>
        </div>

        {/* My Referral URL card */}
        <Card className="mt-6 overflow-hidden border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="h-4 w-4 text-primary" />
              My Referral URL
            </CardTitle>
            <CardDescription className="text-xs">
              Share this link directly with students via WhatsApp or email. When they open it and
              register, they&apos;ll be automatically linked to your account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Complete referral URL + copy */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                readOnly
                value={profile.shareUrl}
                className="flex-1 bg-muted font-mono text-xs sm:text-sm"
                onFocus={(e) => e.currentTarget.select()}
              />
              <Button onClick={handleCopy} className="shrink-0">
                {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                {copied ? "Copied" : "Copy URL"}
              </Button>
            </div>

            {/* Unique Counsellor ID + registration count */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Unique Counsellor ID
                </p>
                <p className="mt-1 truncate font-mono text-sm font-semibold text-foreground">
                  {profile.urlId}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Students Registered
                </p>
                <p className="mt-1 text-2xl font-bold text-primary">
                  {profile.studentCount}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Status
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                  <BadgeCheck className="h-4 w-4 text-emerald-600" />
                  {profile.isActive ? "Active" : "Paused"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                Non-guessable unique ID (96-bit)
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-primary" />
                Auto-links students on registration
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Permission summary */}
        <Card className="mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Your enabled tools</CardTitle>
            <CardDescription className="text-xs">
              The Super Admin controls which modules you can access. Disabled tools will not
              appear below.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Object.entries(perms).map(([key, on]) => (
                <Badge
                  key={key}
                  variant={on ? "default" : "secondary"}
                  className={cn(
                    "capitalize",
                    on
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "opacity-50",
                  )}
                >
                  {on ? <BadgeCheck className="mr-1 h-3 w-3" /> : <Lock className="mr-1 h-3 w-3" />}
                  {key.replace(/_/g, " ")}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Students list */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Assigned students</h2>
            <span className="text-xs text-muted-foreground">
              {students.length} total
            </span>
          </div>

          {!perms.student_management ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Lock className="h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">Student management is disabled</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  The Super Admin has turned off student management for your account.
                </p>
              </CardContent>
            </Card>
          ) : students.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <UserCircle2 className="h-10 w-10 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">No students yet</p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  Share your unique referral URL above with students. As soon as they register,
                  they&apos;ll appear here automatically.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {students.map((s) => (
                <StudentCard
                  key={s.id}
                  student={s}
                  onClick={() => setSelectedStudentId(s.id)}
                />
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}

// ---- Student summary card -----------------------------------------------

function StudentCard({ student, onClick }: { student: StudentSummary; onClick: () => void }) {
  return (
    <Card
      className="group cursor-pointer transition-all hover:border-primary/40 hover:shadow-md"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <span className="text-sm font-bold">
                {student.name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold">{student.name}</p>
              <p className="truncate text-xs text-muted-foreground">{student.email}</p>
            </div>
          </div>
          {student.onboardingComplete ? (
            <Badge className="shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <BadgeCheck className="mr-1 h-3 w-3" />
              Complete
            </Badge>
          ) : (
            <Badge variant="secondary" className="shrink-0">
              Pending
            </Badge>
          )}
        </div>

        <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
          {student.currentQualification && (
            <p className="flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{student.currentQualification}</span>
            </p>
          )}
          {student.fieldOfInterest && (
            <p className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{student.fieldOfInterest}</span>
            </p>
          )}
          {student.preferredCountries && (
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{student.preferredCountries}</span>
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center gap-3 border-t pt-3 text-xs">
          <span className="flex items-center gap-1 text-muted-foreground">
            <FileText className="h-3.5 w-3.5" />
            {student.attempts} report{student.attempts === 1 ? "" : "s"}
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Trophy className="h-3.5 w-3.5" />
            {student.purchases} purchase{student.purchases === 1 ? "" : "s"}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto h-7 px-2 text-xs opacity-0 transition-opacity group-hover:opacity-100"
            onClick={(e) => {
              e.stopPropagation()
              onClick()
            }}
          >
            View
            <ExternalLink className="ml-1 h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ---- Student detail view ------------------------------------------------

function StudentDetail({ studentId, onBack }: { studentId: string; onBack: () => void }) {
  const [activeTab, setActiveTab] = useState<"profile" | "academic" | "tests" | "progress">("profile")

  const q = useQuery<StudentDetail>({
    queryKey: ["counsellor", "student", studentId],
    queryFn: async () => {
      const r = await fetch(`/api/counsellor/students/${studentId}`)
      if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        throw new Error(err.error || "Failed to load student")
      }
      return r.json()
    },
  })

  if (q.isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Button variant="ghost" size="sm" onClick={onBack} className="mb-4">
          <ChevronLeft className="mr-1 h-4 w-4" />
          Back to students
        </Button>
        <Skeleton className="h-32 w-full" />
        <Skeleton className="mt-4 h-64 w-full" />
      </div>
    )
  }

  if (q.isError || !q.data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-muted-foreground" />
        <h2 className="mt-4 text-xl font-bold">Could not load student</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {q.error instanceof Error ? q.error.message : "Unknown error"}
        </p>
        <Button variant="outline" onClick={onBack} className="mt-4">
          Back to students
        </Button>
      </div>
    )
  }

  const s = q.data
  const cPerms = s.counsellorPerms || {}
  const sPerms = s.studentPerms || {}

  // Determine which tabs are visible (counsellor feature AND student feature must both be on)
  const showProfile = cPerms.student_profile_access && sPerms.student_profile
  const showAcademic = cPerms.student_profile_access && sPerms.academic_information
  const showTests = (cPerms.assessment_reports || cPerms.test_interpreter) && sPerms.assessment_reports
  const showProgress = cPerms.student_progress_tracking && sPerms.progress_tracking

  const tabs: { key: typeof activeTab; label: string; icon: React.ElementType; visible: boolean }[] = [
    { key: "profile", label: "Profile", icon: UserCircle2, visible: !!showProfile },
    { key: "academic", label: "Academic", icon: GraduationCap, visible: !!showAcademic },
    { key: "tests", label: "Tests & Reports", icon: Brain, visible: !!showTests },
    { key: "progress", label: "Progress", icon: TrendingUp, visible: !!showProgress },
  ]
  const visibleTabs = tabs.filter((t) => t.visible)
  const effectiveTab = visibleTabs.some((t) => t.key === activeTab) ? activeTab : (visibleTabs[0]?.key ?? "profile")

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <Button variant="ghost" size="sm" onClick={onBack} className="mb-4">
        <ChevronLeft className="mr-1 h-4 w-4" />
        Back to students
      </Button>

      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        {/* Header */}
        <Card className="overflow-hidden">
          <CardContent className="p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <span className="text-lg font-bold">{s.name.charAt(0).toUpperCase()}</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold sm:text-2xl">{s.name}</h1>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" />
                      {s.email}
                    </span>
                    {s.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" />
                        {s.phone}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Joined {new Date(s.joinedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
              <Badge
                variant={s.onboardingComplete ? "default" : "secondary"}
                className={s.onboardingComplete ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : ""}
              >
                {s.onboardingComplete ? "Onboarding complete" : "Onboarding pending"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {visibleTabs.length === 0 ? (
          <Card className="mt-4">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Lock className="h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">No modules available</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                The Super Admin has not granted access to any of this student&apos;s modules for your
                account, or the student&apos;s own permissions are disabled.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Tab selector */}
            <div className="mt-4 flex flex-wrap gap-2">
              {visibleTabs.map((t) => {
                const Icon = t.icon
                const active = effectiveTab === t.key
                return (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-accent",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {t.label}
                  </button>
                )
              })}
            </div>

            {/* Tab content */}
            <div className="mt-4">
              {effectiveTab === "profile" && showProfile && s.profile && (
                <ProfileTab profile={s.profile} />
              )}
              {effectiveTab === "academic" && showAcademic && s.academic && (
                <AcademicTab academic={s.academic} />
              )}
              {effectiveTab === "tests" && showTests && s.tests && (
                <TestsTab
                  tests={s.tests}
                  canInterpreter={!!(cPerms.test_interpreter && sPerms.test_interpreter)}
                />
              )}
              {effectiveTab === "progress" && showProgress && s.progress && (
                <ProgressTab progress={s.progress} />
              )}
            </div>
          </>
        )}
      </motion.div>
    </div>
  )
}

// ---- Tab sub-views ------------------------------------------------------

function FieldRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-sm">{value || <span className="text-muted-foreground">—</span>}</p>
      </div>
    </div>
  )
}

function ProfileTab({ profile }: { profile: Record<string, string | null> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserCircle2 className="h-4 w-4 text-primary" />
          Student profile
        </CardTitle>
      </CardHeader>
      <CardContent className="divide-y">
        <FieldRow icon={GraduationCap} label="Education level" value={profile.educationLevel} />
        <FieldRow icon={BookOpen} label="Current qualification" value={profile.currentQualification} />
        <FieldRow icon={Target} label="Field of interest" value={profile.fieldOfInterest} />
        <FieldRow icon={MapPin} label="Preferred countries" value={profile.preferredCountries} />
        <FieldRow icon={Trophy} label="Target level" value={profile.targetLevel} />
        <FieldRow icon={BookOpen} label="Intended field" value={profile.intendedField} />
        <FieldRow icon={MapPin} label="Study destination" value={profile.studyDestination} />
        <FieldRow icon={Trophy} label="Budget total" value={profile.budgetTotal} />
        <FieldRow icon={Target} label="Career objective" value={profile.careerObjective} />
        <FieldRow icon={Phone} label="Student phone" value={profile.phone} />
        <FieldRow icon={Users} label="Parent name" value={profile.parentName} />
        <FieldRow icon={Phone} label="Parent phone" value={profile.parentPhone} />
        <FieldRow icon={Mail} label="Parent email" value={profile.parentEmail} />
        <FieldRow icon={Building2} label="School name" value={profile.schoolName} />
        <FieldRow icon={Calendar} label="Intake term" value={profile.intakeTerm} />
      </CardContent>
    </Card>
  )
}

function AcademicTab({ academic }: { academic: Record<string, string | null> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <GraduationCap className="h-4 w-4 text-primary" />
          Academic information
        </CardTitle>
      </CardHeader>
      <CardContent className="divide-y">
        <FieldRow icon={Trophy} label="GPA / Scores" value={academic.gpaOrScores} />
        <FieldRow icon={FileText} label="Test scores" value={academic.testScores} />
        <FieldRow icon={BookOpen} label="Education board" value={academic.educationBoard} />
        <FieldRow icon={GraduationCap} label="Current qualification" value={academic.currentQualification} />
      </CardContent>
    </Card>
  )
}

function TestsTab({ tests, canInterpreter }: { tests: NonNullable<StudentDetail["tests"]>; canInterpreter: boolean }) {
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(
    tests.attempts.find((a) => a.results)?.id ?? null,
  )
  const selected = tests.attempts.find((a) => a.id === selectedAttemptId)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Brain className="h-4 w-4 text-primary" />
            Assessment reports
            {canInterpreter && (
              <Badge className="bg-violet-500/15 text-violet-700 dark:text-violet-300">
                Test Interpreter
              </Badge>
            )}
          </CardTitle>
          <CardDescription className="text-xs">
            {canInterpreter
              ? "You have Test Interpreter access — full results and answer breakdowns are available."
              : "Test Interpreter access is disabled. Only summary scores are visible."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tests.attempts.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <FileText className="h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">No assessment attempts yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tests.attempts.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedAttemptId(a.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors",
                    selectedAttemptId === a.id
                      ? "border-primary bg-primary/5"
                      : "hover:bg-accent",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.testName}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.category} · {a.completedAt ? new Date(a.completedAt).toLocaleDateString() : "In progress"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.score != null && (
                      <Badge variant="secondary" className="font-mono">
                        {a.score}
                      </Badge>
                    )}
                    <Badge
                      className={a.status === "COMPLETED" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : ""}
                      variant={a.status === "COMPLETED" ? "default" : "secondary"}
                    >
                      {a.status === "COMPLETED" ? "Done" : "In progress"}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {selected && canInterpreter && selected.results && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" />
              Interpreted results — {selected.testName}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TestInterpreter results={selected.results} answers={selected.answers} />
          </CardContent>
        </Card>
      )}

      {tests.purchases.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-4 w-4 text-primary" />
              Purchased assessments
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {tests.purchases.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium">{p.testName}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.category} · {new Date(p.purchasedAt).toLocaleDateString()}
                  </p>
                </div>
                <Badge variant={p.paymentStatus === "PAID" ? "default" : "secondary"}>
                  {p.paymentStatus}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function ProgressTab({ progress }: { progress: NonNullable<StudentDetail["progress"]> }) {
  const steps = [
    { label: "Onboarding complete", done: progress.onboardingComplete },
    { label: "First assessment purchased", done: progress.purchasesCount > 0 },
    { label: "First assessment completed", done: progress.completedAssessments > 0 },
    { label: "Multiple assessments", done: progress.completedAssessments >= 2 },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <TrendingUp className="h-4 w-4 text-primary" />
          Progress tracking
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Purchases" value={progress.purchasesCount} />
          <Stat label="Attempts" value={progress.attemptsCount} />
          <Stat label="Completed" value={progress.completedAssessments} />
        </div>
        <Separator className="my-4" />
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                  s.done
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </div>
              <span className={cn("text-sm", s.done ? "font-medium" : "text-muted-foreground")}>
                {s.label}
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3 text-center">
      <p className="text-2xl font-bold text-primary">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

// ---- Test Interpreter ---------------------------------------------------

function TestInterpreter({ results, answers }: { results: string; answers: string | null }) {
  let parsed: Record<string, unknown> = {}
  try {
    parsed = JSON.parse(results)
  } catch {
    // leave empty
  }

  const dimensions = (parsed.dimensions ?? parsed.scores ?? {}) as Record<string, number | string>
  const topCareers = (parsed.topCareers ?? parsed.careers ?? []) as Array<{ name?: string; match?: number } | string>
  const summary = (parsed.summary ?? parsed.reportIntro ?? "") as string

  return (
    <div className="space-y-4">
      {Object.keys(dimensions).length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Dimension scores
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(dimensions).map(([k, v]) => (
              <div key={k} className="rounded-lg border bg-muted/30 p-2 text-center">
                <p className="text-xs text-muted-foreground">{k}</p>
                <p className="text-lg font-bold text-primary">{String(v)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(topCareers) && topCareers.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Top career matches
          </p>
          <div className="flex flex-wrap gap-2">
            {topCareers.slice(0, 6).map((c, i) => {
              const name = typeof c === "string" ? c : c.name ?? "Career"
              const match = typeof c === "object" && c !== null && typeof c.match === "number" ? c.match : null
              return (
                <Badge key={i} className="bg-primary/10 text-primary">
                  {name}
                  {match != null && <span className="ml-1 opacity-70">{match}%</span>}
                </Badge>
              )
            })}
          </div>
        </div>
      )}

      {typeof summary === "string" && summary && (
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Summary
          </p>
          <p className="text-sm leading-relaxed">{summary}</p>
        </div>
      )}

      {answers && (
        <details className="rounded-lg border">
          <summary className="cursor-pointer p-3 text-xs font-medium text-muted-foreground">
            View raw answer breakdown
          </summary>
          <pre className="max-h-64 overflow-auto bg-muted p-3 text-xs">
            {(() => {
              try {
                return JSON.stringify(JSON.parse(answers), null, 2)
              } catch {
                return answers
              }
            })()}
          </pre>
        </details>
      )}
    </div>
  )
}
