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
  NotebookPen,
  Plus,
  BellRing,
  CircleCheck,
  CircleAlert,
  CircleX,
  RefreshCw,
  Trash2,
  Compass,
  Sparkles,
  Clock3,
  ShieldCheck,
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import {
  STAGE_LABELS,
  GRADING_LABEL,
  VERIFICATION_LABEL,
  type StandardizedStage,
} from "@/lib/education-systems"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { CounsellorDashboardDemo } from "@/components/dashboard-demo"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  // International academic summary (filterable / searchable)
  educationCountry?: string | null
  previousEducationCountry?: string | null
  countryOfResidence?: string | null
  educationSystem?: string | null
  academicRecords?: {
    id: string
    level: string
    qualification: string | null
    institution: string | null
    country: string | null
    standardizedStage: string | null
    verificationStatus: string
    status: string
  }[]
  verificationCounts?: Record<string, number>
  profileCompletion: number
  missingSections: number
  notesCount: number
  pendingFollowUps: number
  purchases: number
  attempts: number
}

type StudentsListResponse = {
  permissions: Record<string, boolean>
  students: StudentSummary[]
  stats: {
    total: number
    onboardingComplete: number
    avgCompletion: number
    pendingFollowUps: number
  }
}

type FollowUp = {
  id: string
  studentProfileId: string
  studentName: string
  studentEmail: string
  noteTitle: string
  followUpDate: string
  followUpNote: string | null
  overdue: boolean
}

/** One academic-qualification record in the student's international history. */
type AcademicRecordRow = {
  id: string
  level: string
  qualification: string | null
  institution: string | null
  board: string | null
  stream: string | null
  subjects: string | null
  overallResult: string | null
  subjectMarks: string | null
  status: string
  currentYear: string | null
  yearOfCompletion: string | null
  country: string | null
  city: string | null
  stateProvince: string | null
  gradingScale: string | null
  maxScore: string | null
  minPassScore: string | null
  equivalentScore: string | null
  equivalentMethod: string | null
  equivalentConfidence: string | null
  standardizedStage: string | null
  classificationNote: string | null
  isCustomQualification: boolean | null
  verificationStatus: string
}

type AcademicInfo = {
  gpaOrScores: string | null
  testScores: string | null
  educationBoard: string | null
  currentQualification: string | null
  educationCountry?: string | null
  previousEducationCountry?: string | null
  countryOfResidence?: string | null
  educationSystem?: string | null
  records?: AcademicRecordRow[]
  documentsSummary?: { verificationStatus: string; count: number }[]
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
  consent: Record<string, boolean> | null
  onboardingComplete: boolean
  profileCompletion: number
  missingSections: string[]
  profile?: Record<string, string | null>
  academic?: AcademicInfo
  career?: {
    assessments: Array<{
      id: string
      feature: string
      assessmentVersion: string
      completionStatus: string
      createdAt: string
    }>
    courseRecs: Array<{
      id: string
      courseTitle: string
      matchScore: number
      recommendationReason: string | null
      feature: string
      recommendationDate: string
    }>
    careerRecs: Array<{
      id: string
      careerName: string
      matchScore: number
      matchExplanation: string | null
      feature: string
      recommendationDate: string
    }>
  }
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
    recentActivity?: Array<{
      id: string
      activityType: string
      description: string | null
      createdAt: string
    }>
  }
  notes?: CounsellingNoteT[]
}

type CounsellingNoteT = {
  id: string
  title: string
  meetingDate: string
  discussion: string | null
  outcome: string | null
  studentStatus: string | null
  followUpDate: string | null
  followUpNote: string | null
  followUpStatus: string
  createdAt: string
}

// ---- Small shared pieces -------------------------------------------------

function CompletionRing({ value, size = 44 }: { value: number; size?: number }) {
  const stroke = size >= 40 ? 4 : 3
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const filled = (Math.min(100, Math.max(0, value)) / 100) * c
  const color = value >= 80 ? "text-emerald-500" : value >= 50 ? "text-amber-500" : "text-rose-500"
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="stroke-muted" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className={cn(color, "transition-all duration-500")}
          stroke="currentColor"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c - filled}`}
        />
      </svg>
      <span className="absolute text-[10px] font-bold">{Math.round(value)}%</span>
    </div>
  )
}

const STATUS_STYLES: Record<string, string> = {
  "on-track": "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  "needs-attention": "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "at-risk": "bg-rose-500/15 text-rose-700 dark:text-rose-300",
}

const STATUS_LABELS: Record<string, string> = {
  "on-track": "On track",
  "needs-attention": "Needs attention",
  "at-risk": "At risk",
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
  } catch {
    return "—"
  }
}

// ---- Main component -----------------------------------------------------

export function CounsellorDashboardView() {
  const session = useAppStore((s) => s.session)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [studentSearch, setStudentSearch] = useState("")
  const [countryFilter, setCountryFilter] = useState("all")
  const [verificationFilter, setVerificationFilter] = useState("all")
  // Tab requested from the in-dashboard tutorial ("How to use your Counsellor Dashboard")
  const [tutorialTab, setTutorialTab] = useState<
    "profile" | "academic" | "career" | "tests" | "progress" | "notes" | null
  >(null)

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

  const followupsQ = useQuery<{ followups: FollowUp[]; pendingCount: number; overdueCount: number }>({
    queryKey: ["counsellor", "followups"],
    queryFn: async () => {
      const r = await fetch("/api/counsellor/followups")
      if (!r.ok) throw new Error("Failed to load follow-ups")
      return r.json()
    },
    enabled: !!session && (session.role === "COUNSELLOR" || session.role === "ADMIN"),
  })

  const resolveFollowUp = useMutation({
    mutationFn: async (vars: { noteId: string; action: "done" | "cancel" }) => {
      const r = await fetch(`/api/counsellor/notes/${vars.noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followUpAction: vars.action }),
      })
      if (!r.ok) throw new Error("Failed to update follow-up")
      return r.json()
    },
    onSuccess: (_d, vars) => {
      toast.success(vars.action === "done" ? "Follow-up marked as done" : "Follow-up cancelled")
      qc.invalidateQueries({ queryKey: ["counsellor", "followups"] })
      qc.invalidateQueries({ queryKey: ["counsellor", "students"] })
      qc.invalidateQueries({ queryKey: ["counsellor", "student"] })
    },
    onError: () => toast.error("Could not update follow-up"),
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
  const stats = studentsQ.data?.stats
  const followups = followupsQ.data?.followups ?? []

  // ---- Student list filters (country / search / verification) ------------
  // Plain computations (no hooks) so the early returns above stay safe.
  const studentCountries = Array.from(
    new Set(
      students.flatMap((s) => [
        ...(s.educationCountry ? [s.educationCountry] : []),
        ...((s.academicRecords || []).map((r) => r.country).filter(Boolean) as string[]),
      ])
    )
  ).sort()

  const filteredStudents = (() => {
    const q = studentSearch.trim().toLowerCase()
    return students.filter((s) => {
      if (countryFilter !== "all") {
        const inEducation = s.educationCountry === countryFilter
        const inRecords = (s.academicRecords || []).some((r) => r.country === countryFilter)
        if (!inEducation && !inRecords) return false
      }
      if (q) {
        const haystack = [
          s.name,
          s.email,
          s.currentQualification,
          ...(s.academicRecords || []).flatMap((r) => [r.qualification || "", r.institution || ""]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      if (verificationFilter !== "all") {
        const counts = s.verificationCounts || {}
        const records = s.academicRecords || []
        if (verificationFilter === "verified" && !counts.verified) return false
        if (verificationFilter === "self-reported" && records.some((r) => r.verificationStatus !== "self-reported")) return false
        if (verificationFilter === "pending" && !(counts["documents-submitted"] || counts["under-review"] || counts["additional-info-required"])) return false
        if (verificationFilter === "documents" && Object.keys(counts).length === 0) return false
      }
      return true
    })
  })()

  // Tutorial deep-link: open the real screen a walkthrough step refers to
  const handleTutorialOpen = (
    tab: "home" | "profile" | "academic" | "career" | "tests" | "progress" | "notes",
  ) => {
    if (tab === "home") {
      setSelectedStudentId(null)
      setTutorialTab(null)
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    const first = students[0]
    if (!first) {
      toast.info(
        "No assigned students yet — students who sign up with your referral link will appear here.",
      )
      return
    }
    setTutorialTab(tab)
    setSelectedStudentId(first.id)
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" })
  }

  // ---- Student detail view ----------------------------------------------
  if (selectedStudentId) {
    return (
      <StudentDetail
        key={`${selectedStudentId}:${tutorialTab ?? "default"}`}
        studentId={selectedStudentId}
        initialTab={tutorialTab ?? undefined}
        onBack={() => {
          setSelectedStudentId(null)
          setTutorialTab(null)
        }}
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

        {/* Overview stats */}
        {stats && perms.student_management && (
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MiniStat label="Assigned students" value={stats.total} icon={<Users className="h-4 w-4" />} />
            <MiniStat
              label="Onboarding complete"
              value={`${stats.onboardingComplete}/${stats.total}`}
              icon={<BadgeCheck className="h-4 w-4" />}
            />
            <MiniStat
              label="Avg profile completion"
              value={`${stats.avgCompletion}%`}
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <MiniStat
              label="Pending follow-ups"
              value={stats.pendingFollowUps}
              icon={<BellRing className="h-4 w-4" />}
              tone={stats.pendingFollowUps > 0 ? "warning" : "default"}
            />
          </div>
        )}

        {/* Follow-up agenda */}
        {perms.student_management && followups.length > 0 && (
          <Card className="mt-4 border-amber-500/30">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <BellRing className="h-4 w-4 text-amber-500" />
                Follow-up agenda
              </CardTitle>
              <CardDescription className="text-xs">
                Scheduled follow-ups across your students, overdue first.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {followups.map((f) => (
                <div
                  key={f.id}
                  className={cn(
                    "flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between",
                    f.overdue ? "border-rose-500/40 bg-rose-500/5" : "bg-muted/30",
                  )}
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      {f.studentName}
                      {f.overdue && (
                        <Badge className="border-0 bg-rose-500/15 text-rose-700 dark:text-rose-300">
                          Overdue
                        </Badge>
                      )}
                      <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                        <Clock3 className="h-3 w-3" />
                        {formatDate(f.followUpDate)}
                      </span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {f.noteTitle}
                      {f.followUpNote ? ` — ${f.followUpNote}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => {
                        setSelectedStudentId(f.studentProfileId)
                        setTutorialTab(null)
                      }}
                    >
                      Open student
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs"
                      disabled={resolveFollowUp.isPending}
                      onClick={() => resolveFollowUp.mutate({ noteId: f.id, action: "done" })}
                    >
                      <CircleCheck className="mr-1 h-3.5 w-3.5" />
                      Done
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* My Referral URL card */}
        <Card className="mt-4 overflow-hidden border-primary/30">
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
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Assigned students</h2>
            <span className="text-xs text-muted-foreground">
              {filteredStudents.length} of {students.length}
            </span>
          </div>

          {students.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Input
                className="max-w-xs"
                placeholder="Search name, qualification, institution…"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
              <Select value={countryFilter} onValueChange={setCountryFilter}>
                <SelectTrigger className="w-[170px]"><SelectValue placeholder="All countries" /></SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="all">All countries</SelectItem>
                  {studentCountries.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={verificationFilter} onValueChange={setVerificationFilter}>
                <SelectTrigger className="w-[180px]"><SelectValue placeholder="All verification" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any verification status</SelectItem>
                  <SelectItem value="verified">Has verified records</SelectItem>
                  <SelectItem value="pending">Submitted / under review</SelectItem>
                  <SelectItem value="self-reported">Self-reported only</SelectItem>
                  <SelectItem value="documents">Documents uploaded</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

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
          ) : filteredStudents.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                <p className="text-sm font-medium">No students match these filters</p>
                <p className="mt-1 text-xs text-muted-foreground">Try clearing the search or filters.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredStudents.map((s) => (
                <StudentCard
                  key={s.id}
                  student={s}
                  onClick={() => {
                    setSelectedStudentId(s.id)
                    setTutorialTab(null)
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* How to use this dashboard — step-by-step walkthrough (counsellors only) */}
        {session?.role === "COUNSELLOR" && (
          <CounsellorDashboardDemo onOpenTab={handleTutorialOpen} />
        )}
      </motion.div>
    </div>
  )
}

function MiniStat({
  label,
  value,
  icon,
  tone = "default",
}: {
  label: string
  value: string | number
  icon: React.ReactNode
  tone?: "default" | "warning"
}) {
  return (
    <Card className={cn("card-hover overflow-hidden py-4", tone === "warning" && "border-amber-500/40")}>
      <CardContent className="flex items-center gap-3 px-4">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            tone === "warning" ? "bg-amber-500/15 text-amber-600" : "bg-primary/10 text-primary",
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xl font-bold leading-tight">{value}</div>
          <div className="truncate text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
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
          <CompletionRing value={student.profileCompletion} size={40} />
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
          {student.careerObjective && (
            <p className="flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{student.careerObjective}</span>
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center gap-3 border-t pt-3 text-xs">
          <span className="flex items-center gap-1 text-muted-foreground">
            <FileText className="h-3.5 w-3.5" />
            {student.attempts} report{student.attempts === 1 ? "" : "s"}
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <NotebookPen className="h-3.5 w-3.5" />
            {student.notesCount} note{student.notesCount === 1 ? "" : "s"}
          </span>
          {student.pendingFollowUps > 0 && (
            <Badge className="border-0 bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <BellRing className="mr-1 h-3 w-3" />
              {student.pendingFollowUps}
            </Badge>
          )}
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

function StudentDetail({
  studentId,
  onBack,
  initialTab,
}: {
  studentId: string
  onBack: () => void
  initialTab?: "profile" | "academic" | "career" | "tests" | "progress" | "notes"
}) {
  const [activeTab, setActiveTab] = useState<
    "profile" | "academic" | "career" | "tests" | "progress" | "notes"
  >(initialTab ?? "profile")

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
  const consent = s.consent || {}

  // Determine which tabs are visible (counsellor feature AND student feature AND consent)
  const showProfile = cPerms.student_profile_access && sPerms.student_profile && consent.shareProfile !== false
  const showAcademic = cPerms.student_profile_access && sPerms.academic_information && consent.shareProfile !== false
  const showTests =
    (cPerms.assessment_reports || cPerms.test_interpreter) &&
    sPerms.assessment_reports &&
    consent.shareAssessments !== false
  const showCareer = !!s.career
  const showProgress = cPerms.student_progress_tracking && sPerms.progress_tracking && consent.shareProgress !== false
  const showNotes = !!s.notes

  const tabs: { key: typeof activeTab; label: string; icon: React.ElementType; visible: boolean; badge?: number }[] = [
    { key: "profile", label: "Profile", icon: UserCircle2, visible: !!showProfile },
    { key: "academic", label: "Academic", icon: GraduationCap, visible: !!showAcademic },
    { key: "career", label: "Career Journey", icon: Compass, visible: showCareer },
    { key: "tests", label: "Tests & Reports", icon: Brain, visible: !!showTests },
    { key: "progress", label: "Progress", icon: TrendingUp, visible: !!showProgress },
    {
      key: "notes",
      label: "Notes",
      icon: NotebookPen,
      visible: showNotes,
      badge: s.notes?.filter((n) => n.followUpStatus === "pending").length,
    },
  ]
  const visibleTabs = tabs.filter((t) => t.visible)
  const effectiveTab = visibleTabs.some((t) => t.key === activeTab)
    ? activeTab
    : (visibleTabs[0]?.key ?? "profile")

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
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center">
                  <CompletionRing value={s.profileCompletion} size={56} />
                  <span className="mt-1 text-[10px] text-muted-foreground">Profile</span>
                </div>
                <Badge
                  variant={s.onboardingComplete ? "default" : "secondary"}
                  className={s.onboardingComplete ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : ""}
                >
                  {s.onboardingComplete ? "Onboarding complete" : "Onboarding pending"}
                </Badge>
              </div>
            </div>
            {s.missingSections.length > 0 && (
              <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <CircleAlert className="h-3.5 w-3.5" />
                  Missing information ({s.missingSections.length})
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {s.missingSections.join(" · ")}
                </p>
              </div>
            )}
            {consent.shareProfile === false || consent.shareAssessments === false || consent.shareProgress === false ? (
              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3" />
                This student has restricted some sharing areas — limited data is shown.
              </p>
            ) : null}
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
                    {!!t.badge && (
                      <span
                        className={cn(
                          "flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold",
                          active ? "bg-primary-foreground/25" : "bg-amber-500/20 text-amber-700 dark:text-amber-300",
                        )}
                      >
                        {t.badge}
                      </span>
                    )}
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
                <AcademicTab academic={s.academic} studentId={s.id} />
              )}
              {effectiveTab === "career" && showCareer && s.career && (
                <CareerJourneyTab career={s.career} />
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
              {effectiveTab === "notes" && showNotes && s.notes && (
                <NotesTab studentId={s.id} notes={s.notes} />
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

function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

function ChipList({ items }: { items: string[] }) {
  if (items.length === 0) return <span className="text-sm text-muted-foreground">—</span>
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {items.map((i) => (
        <Badge key={i} variant="secondary" className="text-xs font-normal">
          {i}
        </Badge>
      ))}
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
        <FieldRow icon={GraduationCap} label="Academic background" value={profile.academicBackground} />
        <FieldRow icon={GraduationCap} label="Degree" value={profile.degree} />
        <FieldRow icon={BookOpen} label="Specialization" value={profile.specialization} />
        <div className="flex items-start gap-3 py-2">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Favourite subjects
            </p>
            <ChipList items={parseJsonArray(profile.favoriteSubjects)} />
          </div>
        </div>
        <div className="flex items-start gap-3 py-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Skills</p>
            <ChipList items={parseJsonArray(profile.skills)} />
          </div>
        </div>
        <div className="flex items-start gap-3 py-2">
          <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Skills to develop
            </p>
            <ChipList items={parseJsonArray(profile.desiredSkills)} />
          </div>
        </div>
        <div className="flex items-start gap-3 py-2">
          <Compass className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Interests</p>
            <ChipList items={parseJsonArray(profile.interests)} />
          </div>
        </div>
        <div className="flex items-start gap-3 py-2">
          <Target className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Career fields
            </p>
            <ChipList items={parseJsonArray(profile.careerFields)} />
          </div>
        </div>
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

type ReviewableDoc = {
  id: string
  academicRecordId: string | null
  docType: string
  fileName: string
  mimeType: string
  sizeKb: number
  data: string
  verificationStatus: string
  uploadNote: string | null
  reviewNote: string | null
  reviewedAt: string | null
  createdAt: string
}

function AcademicTab({ academic, studentId }: { academic: AcademicInfo; studentId: string }) {
  const records = academic.records || []
  const parseSubjects = (s: string | null): string[] => {
    if (!s) return []
    try {
      const v = JSON.parse(s)
      return Array.isArray(v) ? v.map(String) : []
    } catch {
      return []
    }
  }

  return (
    <div className="space-y-4">
      {/* Standardized academic profile summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GraduationCap className="h-4 w-4 text-primary" />
            Standardized Academic Profile
          </CardTitle>
          <CardDescription>
            Original country-specific qualifications are preserved and shown alongside a
            standardized education stage (UNESCO ISCED-informed reading aid — not an official
            equivalency statement).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Personal information snapshot */}
          <div className="grid gap-3 sm:grid-cols-2">
            <FieldRow icon={BookOpen} label="Country of current education" value={academic.educationCountry || null} />
            <FieldRow icon={BookOpen} label="Previous education country" value={academic.previousEducationCountry || null} />
            <FieldRow icon={BookOpen} label="Country of residence" value={academic.countryOfResidence || null} />
            <FieldRow icon={GraduationCap} label="Education system / board" value={academic.educationSystem || academic.educationBoard || null} />
          </div>

          {/* Academic history timeline */}
          {records.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm font-semibold">Complete Academic History ({records.length})</p>
              <div className="space-y-2">
                {records.map((r) => {
                  const subjects = parseSubjects(r.subjects)
                  return (
                    <details key={r.id} className="group rounded-lg border">
                      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-3">
                        <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          <span>{r.qualification || "Qualification"}</span>
                          {r.country && (
                            <Badge variant="secondary" className="text-[10px]">{r.country}</Badge>
                          )}
                          <Badge variant="outline" className="text-[10px]">
                            {STAGE_LABELS[(r.standardizedStage || "other") as StandardizedStage] || r.standardizedStage || "Stage"}
                          </Badge>
                          {r.verificationStatus === "verified" ? (
                            <Badge className="bg-emerald-500/15 text-[10px] text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400">
                              Verified
                            </Badge>
                          ) : r.verificationStatus !== "self-reported" ? (
                            <Badge variant="outline" className="text-[10px]">
                              {VERIFICATION_LABEL[r.verificationStatus] || r.verificationStatus}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground">
                              Self-reported
                            </Badge>
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {r.overallResult || "—"} {r.yearOfCompletion ? `· ${r.yearOfCompletion}` : ""}
                        </span>
                      </summary>
                      <div className="space-y-2 border-t p-3 text-xs">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <p><span className="text-muted-foreground">Institution:</span> {r.institution || "—"}</p>
                          <p><span className="text-muted-foreground">Board / awarding body:</span> {r.board || "—"}</p>
                          <p><span className="text-muted-foreground">Status:</span> {r.status}{r.currentYear ? ` (${r.currentYear})` : ""}</p>
                          <p>
                            <span className="text-muted-foreground">Original result:</span>{" "}
                            {r.overallResult || "—"}
                            {r.gradingScale ? (
                              <span className="text-muted-foreground">
                                {" "}({GRADING_LABEL[r.gradingScale] || r.gradingScale})
                              </span>
                            ) : null}
                          </p>
                          <p><span className="text-muted-foreground">City / region:</span> {[r.city, r.stateProvince].filter(Boolean).join(", ") || "—"}</p>
                          <p>
                            <span className="text-muted-foreground">Standardized stage:</span>{" "}
                            {STAGE_LABELS[(r.standardizedStage || "other") as StandardizedStage] || "—"}
                          </p>
                        </div>
                        {r.equivalentScore && (
                          <p className="rounded bg-muted/50 p-2">
                            <span className="text-muted-foreground">Equivalent (recorded separately):</span>{" "}
                            {r.equivalentScore}
                            {r.equivalentMethod ? ` — ${r.equivalentMethod}` : ""}
                            <span className="text-muted-foreground">
                              {" "}· {r.equivalentConfidence === "verified" ? "verified" : "estimated — not an official equivalency"}
                            </span>
                          </p>
                        )}
                        {r.classificationNote && (
                          <p className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-amber-700 dark:text-amber-400">
                            {r.classificationNote}
                          </p>
                        )}
                        {subjects.length > 0 && (
                          <p><span className="text-muted-foreground">Subjects:</span> {subjects.join(", ")}</p>
                        )}
                      </div>
                    </details>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No academic history records yet — the student has not completed the academic
              history section of onboarding.
            </p>
          )}

          <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
            <FieldRow icon={Trophy} label="Latest GPA / scores" value={academic.gpaOrScores} />
            <FieldRow icon={FileText} label="Test scores" value={academic.testScores} />
          </div>
        </CardContent>
      </Card>

      {/* Document verification */}
      <DocumentsReviewCard studentId={studentId} summary={academic.documentsSummary || []} />
    </div>
  )
}

/** Counsellor / super-admin review of a student's uploaded academic documents. */
function DocumentsReviewCard({
  studentId,
  summary,
}: {
  studentId: string
  summary: { verificationStatus: string; count: number }[]
}) {
  const qc = useQueryClient()
  const [notes, setNotes] = useState<Record<string, string>>({})

  const q = useQuery<{ documents: ReviewableDoc[] }>({
    queryKey: ["counsellor-student-documents", studentId],
    queryFn: async () => {
      const r = await fetch(`/api/counsellor/students/${studentId}/documents`)
      if (!r.ok) throw new Error("Failed to load documents")
      return r.json()
    },
  })

  const review = useMutation({
    mutationFn: async (p: { documentId: string; verificationStatus: string; reviewNote?: string }) => {
      const r = await fetch(`/api/counsellor/students/${studentId}/documents`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(p),
      })
      if (!r.ok) {
        const d = await r.json().catch(() => ({}))
        throw new Error(d.error || "Review failed")
      }
      return r.json()
    },
    onSuccess: () => {
      toast.success("Verification decision saved")
      qc.invalidateQueries({ queryKey: ["counsellor-student-documents", studentId] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const docs = q.data?.documents || []
  const summaryText =
    summary.length > 0
      ? summary.map((s) => `${s.count} ${VERIFICATION_LABEL[s.verificationStatus] || s.verificationStatus}`).join(" · ")
      : "No documents submitted"

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Document Verification
        </CardTitle>
        <CardDescription>
          Review uploaded certificates, transcripts and mark sheets. Student-entered data is
          always kept separate from verified information — nothing is auto-verified.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">{summaryText}</p>
        {q.isLoading && <p className="text-xs text-muted-foreground">Loading documents…</p>}
        {q.isError && <p className="text-xs text-destructive">Could not load documents.</p>}
        {docs.length === 0 && !q.isLoading && (
          <p className="text-xs text-muted-foreground">
            No documents uploaded. The student&apos;s profile remains self-reported.
          </p>
        )}
        {docs.map((d) => (
          <div key={d.id} className="space-y-2 rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium">{d.fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {d.docType} · {d.sizeKb} KB · {new Date(d.createdAt).toLocaleDateString()}
                  {d.uploadNote ? ` · ${d.uploadNote}` : ""}
                </p>
              </div>
              <Badge
                variant="outline"
                className={
                  d.verificationStatus === "verified"
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : d.verificationStatus === "verification-failed"
                      ? "border-red-500/40 bg-red-500/10 text-red-600"
                      : d.verificationStatus === "under-review"
                        ? "border-violet-500/40 bg-violet-500/10 text-violet-600"
                        : ""
                }
              >
                {VERIFICATION_LABEL[d.verificationStatus] || d.verificationStatus}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={d.data}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-primary hover:underline"
              >
                View document
              </a>
              <Input
                className="h-8 max-w-xs text-xs"
                placeholder="Reviewer note (optional)"
                value={notes[d.id] || ""}
                onChange={(e) => setNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
              />
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ documentId: d.id, verificationStatus: "under-review", reviewNote: notes[d.id] })}
                >
                  Under review
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 bg-emerald-600 text-xs hover:bg-emerald-700"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ documentId: d.id, verificationStatus: "verified", reviewNote: notes[d.id] })}
                >
                  Verify
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 border-orange-500/40 text-xs text-orange-600"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ documentId: d.id, verificationStatus: "additional-info-required", reviewNote: notes[d.id] })}
                >
                  Need more info
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 border-red-500/40 text-xs text-red-600"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ documentId: d.id, verificationStatus: "verification-failed", reviewNote: notes[d.id] })}
                >
                  Fail
                </Button>
              </div>
              {d.reviewNote && <p className="w-full text-xs text-muted-foreground">Last note: {d.reviewNote}</p>}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ---- Career Journey tab ---------------------------------------------------

function CareerJourneyTab({ career }: { career: NonNullable<StudentDetail["career"]> }) {
  return (
    <div className="space-y-4">
      {/* Tool submissions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Tool submissions
          </CardTitle>
          <CardDescription className="text-xs">
            Assessments the student has completed with AI Course Finder, Career Predictor and
            Career Match.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {career.assessments.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No tool submissions yet — encourage the student to try the AI Course Finder or
              Career Predictor.
            </p>
          ) : (
            <div className="space-y-2">
              {career.assessments.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{featureLabel(a.feature)}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(a.createdAt).toLocaleString()} · v{a.assessmentVersion}
                    </p>
                  </div>
                  <Badge
                    className={
                      a.completionStatus === "completed"
                        ? "border-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : ""
                    }
                    variant={a.completionStatus === "completed" ? "default" : "secondary"}
                  >
                    {a.completionStatus}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Course recommendations */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" />
            Recommended courses
          </CardTitle>
          <CardDescription className="text-xs">
            Top matches to discuss during your next session.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {career.courseRecs.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No course recommendations yet.</p>
          ) : (
            <div className="space-y-2">
              {career.courseRecs.map((c) => (
                <div key={c.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-medium">{c.courseTitle}</p>
                    <Badge className="shrink-0 bg-primary/10 text-primary">{c.matchScore}% match</Badge>
                  </div>
                  {c.recommendationReason && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{c.recommendationReason}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Career recommendations */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Compass className="h-4 w-4 text-primary" />
            Recommended careers
          </CardTitle>
          <CardDescription className="text-xs">
            Career directions the tools matched to this student&apos;s profile.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {career.careerRecs.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No career recommendations yet.</p>
          ) : (
            <div className="space-y-2">
              {career.careerRecs.map((c) => (
                <div key={c.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-medium">{c.careerName}</p>
                    <Badge className="shrink-0 bg-primary/10 text-primary">{c.matchScore}% match</Badge>
                  </div>
                  {c.matchExplanation && (
                    <MatchReasons raw={c.matchExplanation} />
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function featureLabel(feature: string): string {
  switch (feature) {
    case "course-finder":
      return "AI Course Finder"
    case "career-predictor":
      return "Career Predictor"
    case "career-match":
      return "Career Match"
    default:
      return feature
  }
}

function MatchReasons({ raw }: { raw: string | null }) {
  const reasons = parseJsonArray(raw)
  if (reasons.length === 0) return null
  return (
    <ul className="mt-1.5 space-y-0.5">
      {reasons.slice(0, 3).map((r, i) => (
        <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <CircleCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
          {r}
        </li>
      ))}
    </ul>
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

        {progress.recentActivity && progress.recentActivity.length > 0 && (
          <>
            <Separator className="my-4" />
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Recent activity
            </p>
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {progress.recentActivity.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2">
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
          </>
        )}
      </CardContent>
    </Card>
  )
}

function activityLabel(type: string): string {
  const map: Record<string, string> = {
    "profile-update": "Updated profile",
    "skill-added": "Added a skill",
    "assessment-completed": "Completed an assessment",
    "course-saved": "Saved a course",
    "career-saved": "Saved a career",
  }
  return map[type] || type.replace(/-/g, " ")
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3 text-center">
      <p className="text-2xl font-bold text-primary">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}

// ---- Counselling notes tab -----------------------------------------------

function NotesTab({ studentId, notes }: { studentId: string; notes: CounsellingNoteT[] }) {
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [discussion, setDiscussion] = useState("")
  const [outcome, setOutcome] = useState("")
  const [studentStatus, setStudentStatus] = useState<string>("none")
  const [followUpEnabled, setFollowUpEnabled] = useState(false)
  const [followUpDate, setFollowUpDate] = useState("")
  const [followUpNote, setFollowUpNote] = useState("")

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["counsellor", "student", studentId] })
    qc.invalidateQueries({ queryKey: ["counsellor", "students"] })
    qc.invalidateQueries({ queryKey: ["counsellor", "followups"] })
  }

  const createNote = useMutation({
    mutationFn: async () => {
      const r = await fetch(`/api/counsellor/students/${studentId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          meetingDate: meetingDate ? new Date(meetingDate).toISOString() : undefined,
          discussion: discussion || undefined,
          outcome: outcome || undefined,
          studentStatus: studentStatus === "none" ? undefined : studentStatus,
          followUpDate: followUpEnabled && followUpDate ? new Date(followUpDate).toISOString() : undefined,
          followUpNote: followUpEnabled && followUpNote ? followUpNote : undefined,
        }),
      })
      if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        throw new Error(err.error || "Failed to save note")
      }
      return r.json()
    },
    onSuccess: () => {
      toast.success("Counselling note saved")
      setDialogOpen(false)
      setTitle("")
      setDiscussion("")
      setOutcome("")
      setStudentStatus("none")
      setFollowUpEnabled(false)
      setFollowUpDate("")
      setFollowUpNote("")
      invalidate()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to save note"),
  })

  const updateNote = useMutation({
    mutationFn: async (vars: { noteId: string; action: "done" | "cancel" | "reopen" }) => {
      const r = await fetch(`/api/counsellor/notes/${vars.noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followUpAction: vars.action }),
      })
      if (!r.ok) throw new Error("Failed to update")
      return r.json()
    },
    onSuccess: (_d, vars) => {
      const msg =
        vars.action === "done"
          ? "Follow-up marked as done"
          : vars.action === "cancel"
            ? "Follow-up cancelled"
            : "Follow-up reopened"
      toast.success(msg)
      invalidate()
    },
    onError: () => toast.error("Could not update follow-up"),
  })

  const deleteNote = useMutation({
    mutationFn: async (noteId: string) => {
      const r = await fetch(`/api/counsellor/notes/${noteId}`, { method: "DELETE" })
      if (!r.ok) throw new Error("Failed to delete")
      return r.json()
    },
    onSuccess: () => {
      toast.success("Note deleted")
      invalidate()
    },
    onError: () => toast.error("Could not delete note"),
  })

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <NotebookPen className="h-4 w-4 text-primary" />
              Counselling notes
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              Record meeting outcomes and track follow-ups. Notes are private to you — students
              never see them.
            </CardDescription>
          </div>
          <Button onClick={() => setDialogOpen(true)} className="shrink-0">
            <Plus className="mr-1.5 h-4 w-4" />
            Add note
          </Button>
        </CardHeader>
        <CardContent>
          {notes.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <NotebookPen className="h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                No notes yet. Record your first counselling session to start tracking this
                student&apos;s journey.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => {
                const pending = n.followUpStatus === "pending"
                const overdue =
                  pending && n.followUpDate && new Date(n.followUpDate) < new Date(new Date().setHours(0, 0, 0, 0))
                return (
                  <div key={n.id} className="rounded-lg border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{n.title}</p>
                      <div className="flex items-center gap-1.5">
                        {n.studentStatus && (
                          <Badge className={cn("border-0", STATUS_STYLES[n.studentStatus])}>
                            {STATUS_LABELS[n.studentStatus]}
                          </Badge>
                        )}
                        <span className="text-[11px] text-muted-foreground">
                          {formatDate(n.meetingDate)}
                        </span>
                      </div>
                    </div>
                    {n.discussion && (
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                        {n.discussion}
                      </p>
                    )}
                    {n.outcome && (
                      <div className="mt-2 rounded-md bg-muted/50 p-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Outcome / agreed actions
                        </p>
                        <p className="mt-1 whitespace-pre-line text-sm">{n.outcome}</p>
                      </div>
                    )}

                    {/* Follow-up block */}
                    {n.followUpStatus !== "none" && (
                      <div
                        className={cn(
                          "mt-3 rounded-md border p-2.5",
                          overdue
                            ? "border-rose-500/40 bg-rose-500/5"
                            : pending
                              ? "border-amber-500/40 bg-amber-500/5"
                              : "bg-muted/40",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-medium">
                            {n.followUpStatus === "pending" ? (
                              <>
                                <BellRing className={cn("h-3.5 w-3.5", overdue ? "text-rose-500" : "text-amber-500")} />
                                Follow-up: {formatDate(n.followUpDate)}
                                {overdue && <span className="text-rose-600 dark:text-rose-300"> (overdue)</span>}
                              </>
                            ) : n.followUpStatus === "done" ? (
                              <>
                                <CircleCheck className="h-3.5 w-3.5 text-emerald-500" />
                                Follow-up completed
                              </>
                            ) : (
                              <>
                                <CircleX className="h-3.5 w-3.5 text-muted-foreground" />
                                Follow-up cancelled
                              </>
                            )}
                          </p>
                          <div className="flex gap-1.5">
                            {n.followUpStatus === "pending" && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-xs"
                                  disabled={updateNote.isPending}
                                  onClick={() => updateNote.mutate({ noteId: n.id, action: "done" })}
                                >
                                  <CircleCheck className="mr-1 h-3 w-3" />
                                  Done
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-xs"
                                  disabled={updateNote.isPending}
                                  onClick={() => updateNote.mutate({ noteId: n.id, action: "cancel" })}
                                >
                                  Cancel
                                </Button>
                              </>
                            )}
                            {n.followUpStatus !== "pending" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs"
                                disabled={updateNote.isPending}
                                onClick={() => updateNote.mutate({ noteId: n.id, action: "reopen" })}
                              >
                                <RefreshCw className="mr-1 h-3 w-3" />
                                Reopen
                              </Button>
                            )}
                          </div>
                        </div>
                        {n.followUpNote && n.followUpStatus === "pending" && (
                          <p className="mt-1 text-xs text-muted-foreground">{n.followUpNote}</p>
                        )}
                      </div>
                    )}

                    <div className="mt-3 flex justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                        disabled={deleteNote.isPending}
                        onClick={() => {
                          if (confirm("Delete this note permanently?")) {
                            deleteNote.mutate(n.id)
                          }
                        }}
                      >
                        <Trash2 className="mr-1 h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add note dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <NotebookPen className="h-4 w-4 text-primary" />
              New counselling note
            </DialogTitle>
            <DialogDescription>
              Record what was discussed and what was agreed. Optionally schedule a follow-up.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="note-title">Meeting subject *</Label>
              <Input
                id="note-title"
                placeholder='e.g. "Course shortlist review"'
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="note-date">Meeting date</Label>
                <Input
                  id="note-date"
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Student status</Label>
                <Select value={studentStatus} onValueChange={setStudentStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Set status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No status</SelectItem>
                    <SelectItem value="on-track">On track</SelectItem>
                    <SelectItem value="needs-attention">Needs attention</SelectItem>
                    <SelectItem value="at-risk">At risk</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="note-discussion">What was discussed</Label>
              <Textarea
                id="note-discussion"
                rows={3}
                placeholder="Key points from the conversation…"
                value={discussion}
                onChange={(e) => setDiscussion(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="note-outcome">Outcome / agreed actions</Label>
              <Textarea
                id="note-outcome"
                rows={2}
                placeholder="What the student agreed to do next…"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
              />
            </div>

            <Separator />

            <div className="rounded-lg border p-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={followUpEnabled}
                  onChange={(e) => setFollowUpEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[--primary]"
                />
                Schedule a follow-up
              </label>
              {followUpEnabled && (
                <div className="mt-3 space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="fu-date">Follow-up date</Label>
                    <Input
                      id="fu-date"
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fu-note">What to follow up on</Label>
                    <Input
                      id="fu-note"
                      placeholder="e.g. Check shortlist progress"
                      value={followUpNote}
                      onChange={(e) => setFollowUpNote(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => createNote.mutate()} disabled={!title.trim() || createNote.isPending}>
              {createNote.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
