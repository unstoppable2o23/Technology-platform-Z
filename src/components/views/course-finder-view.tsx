"use client"

/**
 * AI Course Finder — full view component
 * ---------------------------------------
 * 4 tabs:
 *   1. Assessment — 7-step wizard that POSTs answers to /api/courses/finder
 *      and renders the Top 10 recommended courses with compatibility scores
 *      and the careers available after each course (linkedCareers).
 *   2. Conversational Search — keyword-based natural language query against
 *      /api/courses/search.
 *   3. Compare Courses — side-by-side comparison of 2-3 selected courses,
 *      backed by /api/courses/compare.
 *   4. Career Pathways — searchable explorer over the career library
 *      (/api/careers); pick a career and see the courses that lead to it
 *      via the two-way course↔career mapping (/api/mapping/courses).
 *
 * No external AI APIs are used — the recommendation engine is a pure
 * rule-based scoring system living in `@/lib/course-finder`.
 *
 * Design notes:
 *   - Primary colour is emerald green (via `bg-primary` / `text-primary`).
 *   - Result cards have an emerald accent border whose intensity reflects
 *     the compatibility score.
 *   - "Download Report" uses `window.print()` with a hidden print-only
 *     `<div className="print:block hidden">` plus a print stylesheet that
 *     hides every other element on the page during printing.
 *   - All hooks are called unconditionally at the top level. No `useEffect`
 *     calls `setState` directly — derived state, lazy initialisers, and
 *     refs are used instead.
 */

import { useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Progress } from "@/components/ui/progress"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Download,
  FileText,
  Gauge,
  GitCompare,
  GraduationCap,
  Info,
  Layers,
  Lightbulb,
  ListChecks,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Wallet,
  Wrench,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { AssessmentAnswers, ScoredCourse } from "@/lib/course-finder"
import { SKILL_TAXONOMY, ALL_SKILLS, searchSkills, suggestDesiredSkills } from "@/lib/skill-taxonomy"
import { ACADEMIC_BACKGROUNDS, BACKGROUND_TO_EDUCATION_LEVEL, BACKGROUND_TO_STREAM, inferStreamFromDegree } from "@/lib/academic-backgrounds"
import { profilePowersFinder } from "@/lib/student-profile-service"
import { CAREER_FIELDS, ALL_CAREER_FIELDS, getCareerGoalsForFields } from "@/lib/career-fields"
import type { CareerPathRecommendation } from "@/lib/career-path-engine"
import { useAutoAdvance } from "@/lib/use-auto-scroll"
import { useIsGuest, useSignupPrompt, GUEST_PREVIEW_LIMIT } from "@/lib/guest-access"
import { SignupPromptModal } from "@/components/signup-prompt-modal"

// ---- Types ----------------------------------------------------------------

type Course = Omit<ScoredCourse, "score" | "reasons" | "scoreBreakdown">

/** A career linked to a recommended course (COURSE → CAREERS mapping). */
type LinkedCareer = {
  career: {
    id: string
    name: string
    slug: string
    category: string
    avgSalary: string | null
    outlook: string | null
    keySkills: string[]
    isEmerging: boolean
  }
  relevance: number // 0-100
  reason: string
  pathwayNote?: string
}

/** Recommended course as returned by /api/courses/finder (with linked careers). */
type FinderCourse = ScoredCourse & { linkedCareers: LinkedCareer[] }

type FinderResponse = {
  recommendations: FinderCourse[]
  careerPaths: CareerPathRecommendation[]
  totalCoursesScanned: number
  totalCareersConsidered: number
  totalEmergingCareers: number
  totalCareerPaths: number
  answers: AssessmentAnswers
}

/** Career library item from GET /api/careers (arrays pre-parsed by the API). */
type PathwayCareer = {
  id: string
  name: string
  slug: string
  category: string
  summary: string
  avgSalary: string | null
  outlook: string | null
  keySkills: string[]
  careerPath: {
    stage: string
    role?: string
    description?: string
    salaryRange?: string
  }[]
}

/** A course linked to a career (CAREER → COURSES mapping). */
type PathwayCourseLink = {
  course: {
    id: string
    title: string
    level: string
    field: string | null
    duration: string | null
    avgFees: string | null
    country: { name: string; code: string } | null
  }
  relevance: number // 0-100
  reason: string
  pathwayNote?: string
}

type PathwayCoursesResponse = {
  career: { id: string; name: string; slug: string; category: string }
  courses: PathwayCourseLink[]
  totalCoursesConsidered: number
}

type SearchResponse = {
  results: SearchCourseResult[]
  intent: string
  intents: string[]
  matchedFields: string[]
  detected: {
    qualification: string | null
    stream: string | null
    topics: string[]
    careers: string[]
    exclusions: string[]
    constraints: Record<string, unknown>
  } | null
  totalResults: number
  totalScanned?: number
  totalCareersConsidered?: number
  fallbackUsed: boolean
  fallbackNote: string | null
  suggestions: string[]
  excludedCount?: number
  error?: string
}

/** A course returned by the conversational search — scored, explained and
 *  linked to careers from the Career Library. */
type SearchCourseResult = Course & {
  score: number
  reasons: string[]
  scoreBreakdown: { dimension: string; score: number; max: number }[]
  eligibilityStatus: "eligible" | "needs-qualification"
  eligibilityNote: string | null
  linkedCareers: LinkedCareer[]
}

type CompareResponse = {
  courses: Course[]
}

// ---- Static configuration -------------------------------------------------

const TOTAL_STEPS = 7

const STEPS = [
  { label: "Background", title: "What's your academic background?" },
  { label: "Stream", title: "Which stream are you from?" },
  { label: "Subjects", title: "Which subjects do you enjoy the most?" },
  { label: "Skills", title: "Which skills do you currently have?" },
  { label: "Interests", title: "Which career fields interest you?" },
  { label: "Budget", title: "What's your budget & preferred duration?" },
  { label: "Goals", title: "What are your career goals & preferred mode?" },
] as const

const EDUCATION_LEVELS = [
  { value: "10th", label: "10th Grade", desc: "Completed Class 10" },
  { value: "12th", label: "12th Grade", desc: "Completed / appearing Class 12" },
  { value: "UG", label: "UG Graduate", desc: "Completed undergraduate degree" },
  { value: "PG", label: "PG Postgraduate", desc: "Completed postgraduate degree" },
  { value: "Working", label: "Working Professional", desc: "Currently employed" },
]

const STREAMS = [
  "Science",
  "Commerce",
  "Arts/Humanities",
  "Engineering",
  "Medicine",
  "Computer Science and IT",
  "Management",
  "Law",
  "Design",
  "Agriculture",
  "Vocational and Polytechnic",
  "Other / Not sure",
]

/** Conditional subcategories shown after a stream is selected (Part 2). */
const STREAM_SUBCATEGORIES: Record<string, string[]> = {
  "Science": ["PCM", "PCB", "PCMB", "General Science"],
  "Commerce": ["With Mathematics", "Without Mathematics"],
  "Arts/Humanities": ["Liberal Arts", "Humanities"],
  "Engineering": ["Computer Science", "Mechanical", "Civil", "Electrical", "Electronics"],
  "Medicine": ["Medical", "Dental", "Nursing", "Pharmacy", "Allied Health"],
}

/** Categorized subjects (Part 3). */
const SUBJECT_CATEGORIES: { label: string; items: string[] }[] = [
  {
    label: "Mathematics & Science",
    items: ["Mathematics", "Physics", "Chemistry", "Biology", "Statistics", "Applied Mathematics", "Environmental Science", "Astronomy"],
  },
  {
    label: "Technology",
    items: ["Computer Science", "Information Technology", "Artificial Intelligence", "Data Science", "Electronics"],
  },
  {
    label: "Commerce",
    items: ["Economics", "Accountancy", "Business Studies", "Finance", "Marketing", "Entrepreneurship", "Taxation"],
  },
  {
    label: "Humanities",
    items: ["History", "Geography", "Political Science", "Psychology", "Sociology", "Philosophy", "Public Administration", "Anthropology"],
  },
  {
    label: "Languages",
    items: ["English", "Hindi", "Sanskrit", "Foreign Languages", "Linguistics"],
  },
  {
    label: "Creative",
    items: ["Art", "Music", "Photography", "Film Studies", "Media Studies", "Performing Arts"],
  },
]

/** Flat list of all subjects (derived from categories). */
const SUBJECTS = SUBJECT_CATEGORIES.flatMap((c) => c.items)

/** Categorized skills (Part 4). */
const SKILL_CATEGORIES: { label: string; items: string[] }[] = [
  {
    label: "Programming",
    items: ["Python", "Java", "C", "C++", "JavaScript", "SQL", "HTML", "CSS"],
  },
  {
    label: "AI & Technology",
    items: ["Machine Learning", "Deep Learning", "Generative AI", "Prompt Engineering", "Cloud Computing", "Cybersecurity"],
  },
  {
    label: "Data",
    items: ["Data Visualization", "Statistical Analysis", "Excel", "Power BI", "Data Analysis"],
  },
  {
    label: "Business",
    items: ["Project Management", "Financial Analysis", "Business Strategy", "Negotiation"],
  },
  {
    label: "Creative",
    items: ["UI/UX Design", "Video Editing", "Animation", "Content Creation", "Design"],
  },
  {
    label: "Professional",
    items: ["Public Speaking", "Critical Thinking", "Time Management", "Adaptability", "Decision Making", "Conflict Resolution", "Communication", "Leadership", "Problem Solving", "Analytical Thinking", "Research", "Writing", "Creativity", "Teamwork", "Attention to Detail", "Mathematics", "Logic", "Programming"],
  },
]

/** Flat list of all skills (derived from categories). */
const SKILLS = SKILL_CATEGORIES.flatMap((c) => c.items)

const PROFICIENCY_LEVELS = ["Beginner", "Intermediate", "Advanced"] as const

const EMERGING_INTERESTS = [
  "AI and Advanced Computing",
  "Generative AI",
  "Machine Learning",
  "Natural Language Processing",
  "Computer Vision",
  "Ethical AI",
  "Cybersecurity and Cloud Technology",
  "DevSecOps",
  "Cloud Architecture",
  "Robotics and Engineering",
  "Autonomous Systems",
  "Embedded Systems",
  "Internet of Things",
  "Bioinformatics",
  "Medical Technology",
  "Genomics",
  "Green Energy and Sustainability",
  "Climate Technology",
  "Electric Vehicle Technology",
  "Blockchain",
  "AR/VR",
  "Game Development",
]

const CLASSIC_INTERESTS = [
  "Engineering",
  "Computer Science",
  "Architecture and Urban Planning",
  "Psychology",
  "Public Policy",
  "Journalism",
  "International Relations",
  "Hospitality and Tourism",
  "Agriculture and Food Sciences",
  "Aviation and Aerospace",
  "Sports Science",
  "Social Work",
  "Education",
  "Fashion",
  "Supply Chain and Logistics",
  "Legal and Corporate Studies",
  "Business",
  "Medicine",
  "Law",
  "Sciences",
  "Arts & Humanities",
]

const INTERDISCIPLINARY_INTERESTS = [
  "Computational Biology",
  "Financial Engineering",
  "Human-Computer Interaction",
  "Cognitive Science",
  "Digital Forensics",
  "Health Informatics",
  "Environmental Economics",
  "Computational Finance",
]

const BUDGETS = [
  { value: "under-5L", label: "Under ₹5 Lakhs" },
  { value: "5-10L", label: "₹5 - 10 Lakhs" },
  { value: "10-20L", label: "₹10 - 20 Lakhs" },
  { value: "20L+", label: "Above ₹20 Lakhs" },
  { value: "any", label: "No preference" },
]

const DURATIONS = [
  { value: "1-2", label: "1 - 2 Years" },
  { value: "3-4", label: "3 - 4 Years" },
  { value: "2", label: "Up to 2 Years" },
  { value: "any", label: "No preference" },
]

/** Categorized career goals (Part 7). */
const CAREER_CATEGORIES: { label: string; items: string[] }[] = [
  {
    label: "Technology",
    items: ["Software Engineer", "Web Developer", "App Developer", "Cloud Engineer", "Cybersecurity Analyst", "DevOps Engineer", "Software Architect"],
  },
  {
    label: "AI & Data",
    items: ["Data Scientist", "AI Engineer", "Machine Learning Engineer", "AI Researcher", "Data Analyst", "Data Engineer", "AI Product Manager"],
  },
  {
    label: "Engineering",
    items: ["Mechanical Engineer", "Civil Engineer", "Electrical Engineer", "Aerospace Engineer"],
  },
  {
    label: "Healthcare",
    items: ["Doctor", "Dentist", "Pharmacist", "Physiotherapist", "Nurse", "Biotechnologist"],
  },
  {
    label: "Business & Finance",
    items: ["Entrepreneur", "Business Analyst", "Product Manager", "Marketing Manager", "HR Manager", "Investment Banker", "Chartered Accountant", "Financial Analyst", "Banker", "Consultant", "Analyst"],
  },
  {
    label: "Creative",
    items: ["Designer", "UX Designer", "UI Designer", "Animator", "Game Developer", "Film Director"],
  },
  {
    label: "Other",
    items: ["Lawyer", "Civil Services Officer", "Diplomat", "Professor", "Research Scientist", "Environmental Scientist", "Startup Founder", "Freelancer", "Researcher", "Teacher"],
  },
]

/** Flat list of all career goal suggestions (derived from categories). */
const CAREER_SUGGESTIONS = CAREER_CATEGORIES.flatMap((c) => c.items)

const CAREER_MOTIVATIONS = [
  "High earning potential",
  "Job stability",
  "International opportunities",
  "Entrepreneurship",
  "Research",
  "Remote work",
  "Social impact",
  "Professional growth",
  "Career change",
  "Still exploring",
]

const MODES = ["Full-time", "Online", "Part-time", "any"]

const SUGGESTED_QUERIES = [
  "Courses after 12th science",
  "I like computers and mathematics",
  "How can I become a data scientist?",
  "Affordable online computer courses",
  "Healthcare courses without becoming a doctor",
]

const LEVEL_LABELS: Record<string, string> = {
  UG: "Undergraduate",
  PG: "Postgraduate",
  DIPLOMA: "Diploma",
  DOCTORAL: "Doctoral",
  PROFESSIONAL: "Professional",
}

const INTENT_LABELS: Record<string, string> = {
  search: "Search",
  recommend: "Recommend",
  compare: "Compare",
  qualification: "Qualification",
  interest: "Interests",
  career: "Career goal",
  constraint: "Constraints",
  stream: "Academic stream",
  exclusion: "Exclusions",
  combined: "Combined query",
  budget: "Budget-friendly",
  online: "Online programs",
  short: "Short duration",
}

const COMPARE_STORAGE_KEY = "educompass-course-finder-compare"

// ---- Helpers --------------------------------------------------------------

/** Toggle a string in/out of an array (immutable). */
function toggleInArray(arr: string[], item: string): string[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item]
}

/** Map a 0-100 compatibility score to an emerald border colour. */
function scoreBorderClass(score: number): string {
  if (score >= 80) return "border-emerald-500/70"
  if (score >= 65) return "border-emerald-400/60"
  if (score >= 50) return "border-emerald-400/40"
  if (score >= 35) return "border-emerald-300/50"
  return "border-border"
}

function scoreTextClass(score: number): string {
  if (score >= 65) return "text-primary"
  if (score >= 50) return "text-primary/80"
  return "text-muted-foreground"
}

/** Read the saved compare list from sessionStorage (client only). */
function readCompareFromStorage(): Course[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.sessionStorage.getItem(COMPARE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((c): c is Course =>
        !!c &&
        typeof c === "object" &&
        typeof (c as Course).id === "string" &&
        typeof (c as Course).title === "string"
      )
      .map((c) => ({
        id: c.id,
        title: c.title,
        level: c.level,
        field: c.field ?? null,
        description: c.description ?? "",
        duration: c.duration ?? null,
        mode: c.mode ?? null,
        eligibility: c.eligibility ?? null,
        avgFees: c.avgFees ?? null,
        careerProspects: Array.isArray(c.careerProspects) ? c.careerProspects : [],
        skills: Array.isArray(c.skills) ? c.skills : [],
        syllabus: Array.isArray(c.syllabus) ? c.syllabus : [],
        certifications: Array.isArray(c.certifications) ? c.certifications : [],
        country: c.country ?? null,
        // Stage-2 scoring fields: carry real stored values when present,
        // neutral defaults for legacy entries saved before scoring existed.
        eligibilityStatus: c.eligibilityStatus === "needs-prerequisite" || c.eligibilityStatus === "ineligible" ? c.eligibilityStatus : "eligible",
        eligibilityNote: c.eligibilityNote ?? null,
        matchedSubjects: Array.isArray(c.matchedSubjects) ? c.matchedSubjects : [],
        matchedInterests: Array.isArray(c.matchedInterests) ? c.matchedInterests : [],
        matchedSkills: Array.isArray(c.matchedSkills) ? c.matchedSkills : [],
        skillsGap: Array.isArray(c.skillsGap) ? c.skillsGap : [],
        alternatives: Array.isArray(c.alternatives) ? c.alternatives : [],
      }))
  } catch {
    return []
  }
}

/** Convert a pathway mapping course link into a Course for the compare list. */
function pathwayCourseToCourse(p: PathwayCourseLink): Course {
  return {
    id: p.course.id,
    title: p.course.title,
    level: p.course.level,
    field: p.course.field ?? null,
    description: "",
    duration: p.course.duration ?? null,
    mode: null,
    eligibility: null,
    avgFees: p.course.avgFees ?? null,
    careerProspects: [],
    skills: [],
    syllabus: [],
    certifications: [],
    country: p.course.country ?? null,
    // Pathway links carry no eligibility/scoring data — neutral defaults.
    eligibilityStatus: "eligible",
    eligibilityNote: null,
    matchedSubjects: [],
    matchedInterests: [],
    matchedSkills: [],
    skillsGap: [],
    alternatives: [],
  }
}

// ---- Sub-components -------------------------------------------------------

function ScoreCircle({ score, size = 72 }: { score: number; size?: number }) {
  // Compact circles (per-career / pathway relevance) hide the label.
  const compact = size < 56
  const stroke = compact ? 4 : 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))
  const offset = circumference - (clamped / 100) * circumference
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`Compatibility score ${score} out of 100`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted/40"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="stroke-primary transition-all duration-700 ease-out"
        />
      </svg>
      <div
        className={cn(
          "absolute inset-0 flex flex-col items-center justify-center text-center",
          scoreTextClass(score)
        )}
      >
        <span
          className={cn(
            "font-bold leading-none tabular-nums",
            compact ? "text-xs" : "text-lg"
          )}
        >
          {score}
        </span>
        {!compact && (
          <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider opacity-70">
            match
          </span>
        )}
      </div>
    </div>
  )
}

function ScoreBreakdownBars({
  breakdown,
}: {
  breakdown: ScoredCourse["scoreBreakdown"]
}) {
  return (
    <div className="space-y-2">
      {breakdown.map((b) => {
        const pct = b.max > 0 ? Math.round((b.score / b.max) * 100) : 0
        return (
          <div key={b.dimension}>
            <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="truncate pr-2">{b.dimension}</span>
              <span className="shrink-0 tabular-nums">
                {b.score}/{b.max}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700 ease-out",
                  pct >= 70 ? "bg-primary" : pct >= 40 ? "bg-primary/70" : "bg-muted-foreground/40"
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean
  onClick?: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
        active
          ? "border-primary bg-primary text-primary-foreground shadow-sm"
          : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent",
        className
      )}
    >
      {children}
    </button>
  )
}

function OptionCard({
  active,
  onClick,
  label,
  description,
}: {
  active: boolean
  onClick: () => void
  label: string
  description?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "group relative flex w-full flex-col items-start gap-1 rounded-xl border p-4 text-left transition-all",
        active
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border bg-card hover:border-primary/40 hover:bg-accent/50"
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-sm font-semibold">{label}</span>
        <span
          className={cn(
            "flex h-4 w-4 items-center justify-center rounded-full border transition-colors",
            active ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30"
          )}
        >
          {active && <Check className="h-3 w-3" />}
        </span>
      </div>
      {description && (
        <span className="text-xs text-muted-foreground">{description}</span>
      )}
    </button>
  )
}

function CourseResultCard({
  course,
  saved,
  onToggleSave,
  inCompare,
  onToggleCompare,
  onView,
}: {
  course: FinderCourse
  saved: boolean
  onToggleSave: () => void
  inCompare: boolean
  onToggleCompare: () => void
  onView: () => void
}) {
  return (
    <Card
      className={cn(
        "relative flex h-full flex-col rounded-2xl transition-all",
        scoreBorderClass(course.score)
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary">
                {LEVEL_LABELS[course.level] || course.level}
              </Badge>
              {course.field && <Badge variant="outline">{course.field}</Badge>}
              {course.country && (
                <Badge variant="outline" className="gap-1">
                  <MapPin className="h-3 w-3" />
                  {course.country.name}
                </Badge>
              )}
              {course.eligibilityStatus === "needs-prerequisite" && (
                <Badge variant="outline" className="gap-1 border-amber-500/40 text-amber-600 dark:text-amber-400">
                  <Info className="h-3 w-3" />
                  Needs prerequisite
                </Badge>
              )}
              {course.eligibilityStatus === "eligible" && (
                <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3 w-3" />
                  Eligible
                </Badge>
              )}
            </div>
            <CardTitle className="line-clamp-2 text-base leading-snug">
              {course.title}
            </CardTitle>
          </div>
          <ScoreCircle score={course.score} size={70} />
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3.5">
        {/* Why this matches */}
        {course.reasons.length > 0 && (
          <div className="space-y-1.5 rounded-lg bg-primary/5 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
              <Sparkles className="h-3 w-3" /> Why this matches
            </div>
            <ul className="space-y-1">
              {course.reasons.slice(0, 4).map((r, i) => (
                <li
                  key={i}
                  className="flex items-start gap-1.5 text-xs text-foreground/80"
                >
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Quick facts */}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {course.duration && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {course.duration}
            </span>
          )}
          {course.mode && (
            <span className="inline-flex items-center gap-1">
              <GraduationCap className="h-3.5 w-3.5" />
              {course.mode}
            </span>
          )}
          {course.avgFees && (
            <span className="inline-flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5" />
              {course.avgFees}
            </span>
          )}
        </div>

        {/* Skills */}
        {course.skills.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Wrench className="h-3 w-3" /> Skills you&apos;ll gain
            </div>
            <div className="flex flex-wrap gap-1.5">
              {course.skills.slice(0, 5).map((s, i) => (
                <span
                  key={i}
                  className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                >
                  {s}
                </span>
              ))}
              {course.skills.length > 5 && (
                <span className="text-[10px] text-muted-foreground">
                  +{course.skills.length - 5} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* Skills gap — skills the student needs to develop */}
        {course.skillsGap && course.skillsGap.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Target className="h-3 w-3" /> Skills you&apos;ll develop
            </div>
            <div className="flex flex-wrap gap-1.5">
              {course.skillsGap.slice(0, 4).map((s, i) => (
                <span
                  key={i}
                  className="rounded-md border border-amber-500/20 bg-amber-500/5 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Alternatives — same course at other institutions */}
        {course.alternatives && course.alternatives.length > 0 && (
          <div className="text-[10px] text-muted-foreground">
            <Info className="mr-1 inline h-3 w-3" />
            Also offered at {course.alternatives.length} other{" "}
            {course.alternatives.length === 1 ? "institution" : "institutions"}
          </div>
        )}

        {/* Career prospects */}
        {course.careerProspects.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Briefcase className="h-3 w-3" /> Career prospects
            </div>
            <div className="flex flex-wrap gap-1.5">
              {course.careerProspects.slice(0, 4).map((p, i) => (
                <span
                  key={i}
                  className="rounded-md border border-primary/20 bg-primary/5 px-1.5 py-0.5 text-[10px] font-medium text-foreground/80"
                >
                  {p}
                </span>
              ))}
              {course.careerProspects.length > 4 && (
                <span className="text-[10px] text-muted-foreground">
                  +{course.careerProspects.length - 4} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* Careers after this course (preview — full list in the dialog) */}
        {course.linkedCareers.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Route className="h-3 w-3" /> Careers after this course
            </div>
            <div className="flex flex-wrap gap-1.5">
              {course.linkedCareers.slice(0, 3).map((lc) => (
                <span
                  key={lc.career.id}
                  className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-2 py-0.5 text-[10px] font-medium text-foreground/80"
                >
                  {lc.career.name}
                  <span className="rounded-full bg-primary/10 px-1 text-[9px] font-bold tabular-nums text-primary">
                    {lc.relevance}
                  </span>
                </span>
              ))}
              {course.linkedCareers.length > 3 && (
                <span className="text-[10px] text-muted-foreground">
                  +{course.linkedCareers.length - 3} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* Score breakdown (collapsible) */}
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-primary hover:underline">
            <Gauge className="h-3.5 w-3.5" />
            Score breakdown
            <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
          </summary>
          <div className="mt-2.5">
            <ScoreBreakdownBars breakdown={course.scoreBreakdown} />
          </div>
        </details>

        {/* Actions */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-muted-foreground">
            <Checkbox checked={inCompare} onCheckedChange={onToggleCompare} />
            Add to Compare
          </label>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              onClick={onToggleSave}
              aria-label={saved ? "Unsave course" : "Save course"}
              aria-pressed={saved}
            >
              {saved ? (
                <BookmarkCheck className="h-4 w-4 text-primary" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
            </Button>
            <Button size="sm" variant="outline" onClick={onView}>
              <FileText className="mr-1 h-3.5 w-3.5" /> View Details
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function CourseDetailDialog({
  course,
  open,
  onOpenChange,
  saved,
  onToggleSave,
  inCompare,
  onToggleCompare,
  savedCareerIds,
  onToggleSaveCareer,
}: {
  course: FinderCourse | null
  open: boolean
  onOpenChange: (o: boolean) => void
  saved: boolean
  onToggleSave: () => void
  inCompare: boolean
  onToggleCompare: () => void
  savedCareerIds: Set<string>
  onToggleSaveCareer: (link: LinkedCareer) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {course && (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  {LEVEL_LABELS[course.level] || course.level}
                </Badge>
                {course.field && <Badge variant="outline">{course.field}</Badge>}
                {course.country && (
                  <Badge variant="outline" className="gap-1">
                    <MapPin className="h-3 w-3" />
                    {course.country.name}
                  </Badge>
                )}
                <Badge variant="outline" className="ml-auto gap-1 text-primary">
                  <Gauge className="h-3 w-3" />
                  {course.score} / 100
                </Badge>
              </div>
              <DialogTitle className="pr-8 text-2xl">{course.title}</DialogTitle>
              <DialogDescription className="sr-only">
                Course details
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5">
              {/* Quick facts */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {course.duration && (
                  <div className="rounded-xl border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" /> Duration
                    </div>
                    <p className="mt-1 text-sm font-semibold">{course.duration}</p>
                  </div>
                )}
                {course.mode && (
                  <div className="rounded-xl border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <GraduationCap className="h-3.5 w-3.5" /> Mode
                    </div>
                    <p className="mt-1 text-sm font-semibold">{course.mode}</p>
                  </div>
                )}
                {course.avgFees && (
                  <div className="rounded-xl border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <Wallet className="h-3.5 w-3.5" /> Avg Fees
                    </div>
                    <p className="mt-1 text-sm font-semibold">{course.avgFees}</p>
                  </div>
                )}
                {course.country && (
                  <div className="rounded-xl border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" /> Country
                    </div>
                    <p className="mt-1 text-sm font-semibold">{course.country.name}</p>
                  </div>
                )}
              </div>

              {/* Overview */}
              <section>
                <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Overview
                </h3>
                <p className="text-sm leading-relaxed text-foreground/90">
                  {course.description}
                </p>
              </section>

              {/* Eligibility */}
              {course.eligibility && (
                <section>
                  <h3 className="mb-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Eligibility
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {course.eligibility}
                  </p>
                </section>
              )}

              {/* Why this matches */}
              {course.reasons.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-primary">
                    <Sparkles className="h-3.5 w-3.5" /> Why this matches
                  </h3>
                  <ul className="space-y-1.5">
                    {course.reasons.map((r, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-sm text-foreground/90"
                      >
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Score breakdown */}
              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  <Gauge className="h-3.5 w-3.5" /> Score Breakdown
                </h3>
                <ScoreBreakdownBars breakdown={course.scoreBreakdown} />
              </section>

              {/* Career prospects */}
              {course.careerProspects.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <Briefcase className="h-3.5 w-3.5" /> Career Prospects
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {course.careerProspects.map((p, i) => (
                      <Badge
                        key={i}
                        variant="secondary"
                        className="bg-primary/10 text-primary"
                      >
                        {p}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}

              {/* Careers after this course (two-way mapping engine) */}
              {course.linkedCareers.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-primary">
                    <Route className="h-3.5 w-3.5" /> Careers After This
                    Course
                  </h3>
                  <div className="space-y-2.5">
                    {course.linkedCareers.slice(0, 8).map((lc) => (
                      <div
                        key={lc.career.id}
                        className="rounded-xl border bg-muted/20 p-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold leading-snug">
                                {lc.career.name}
                              </span>
                              <Badge variant="outline" className="text-[10px]">
                                {lc.career.category}
                              </Badge>
                              {lc.career.isEmerging ? (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                                >
                                  <Sparkles className="h-3 w-3" /> Emerging
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                >
                                  Established
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {lc.reason}
                            </p>
                            {lc.career.keySkills.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {lc.career.keySkills
                                  .slice(0, 4)
                                  .map((s, i) => (
                                    <span
                                      key={i}
                                      className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                                    >
                                      {s}
                                    </span>
                                  ))}
                              </div>
                            )}
                            {lc.pathwayNote && (
                              <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2 text-[11px] text-amber-700 dark:text-amber-300">
                                <Info className="mt-0.5 h-3 w-3 shrink-0" />
                                <span>{lc.pathwayNote}</span>
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 flex-col items-center gap-1.5">
                            <ScoreCircle score={lc.relevance} size={44} />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0"
                              onClick={() => onToggleSaveCareer(lc)}
                              aria-label={
                                savedCareerIds.has(lc.career.id)
                                  ? `Unsave ${lc.career.name} career`
                                  : `Save ${lc.career.name} career`
                              }
                              aria-pressed={savedCareerIds.has(lc.career.id)}
                            >
                              {savedCareerIds.has(lc.career.id) ? (
                                <BookmarkCheck className="h-4 w-4 text-primary" />
                              ) : (
                                <Bookmark className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Skills */}
              {course.skills.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <Wrench className="h-3.5 w-3.5" /> Skills You&apos;ll Gain
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {course.skills.map((s, i) => (
                      <Badge
                        key={i}
                        variant="outline"
                        className="bg-primary/5 text-primary"
                      >
                        {s}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}

              {/* Syllabus */}
              {course.syllabus.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <ListChecks className="h-3.5 w-3.5" /> Syllabus &amp; Curriculum
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {course.syllabus.map((s, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 rounded-lg border bg-muted/30 p-2.5"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          {i + 1}
                        </span>
                        <span className="text-sm text-foreground/90">{s}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Certifications */}
              {course.certifications.length > 0 && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    <Award className="h-3.5 w-3.5" /> Certifications
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {course.certifications.map((c, i) => (
                      <Badge
                        key={i}
                        variant="outline"
                        className="bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      >
                        <Award className="mr-1 h-3 w-3" />
                        {c}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
              <Button variant="outline" onClick={onToggleCompare}>
                <GitCompare className="mr-1 h-4 w-4" />
                {inCompare ? "Remove from Compare" : "Add to Compare"}
              </Button>
              <Button
                variant={saved ? "secondary" : "default"}
                onClick={onToggleSave}
              >
                {saved ? (
                  <BookmarkCheck className="mr-1 h-4 w-4" />
                ) : (
                  <Bookmark className="mr-1 h-4 w-4" />
                )}
                {saved ? "Saved" : "Save course"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function RecommendationSkeleton() {
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-16 w-16 rounded-full" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </CardContent>
    </Card>
  )
}

function PrintReport({
  data,
  generatedAt,
}: {
  data: FinderResponse
  generatedAt: string
}) {
  const a = data.answers
  return (
    <div className="print-report hidden bg-white p-8 text-black print:block">
      <header className="mb-6 border-b border-black/20 pb-4">
        <h1 className="text-2xl font-bold">EduCompass — AI Course Finder Report</h1>
        <p className="mt-1 text-sm">
          Generated: <strong>{generatedAt}</strong>
        </p>
        <p className="mt-1 text-sm">
          Total courses scanned: <strong>{data.totalCoursesScanned}</strong>
        </p>
      </header>

      <section className="mb-6">
        <h2 className="mb-2 text-lg font-semibold">Assessment Summary</h2>
        <table className="w-full text-sm">
          <tbody>
            <tr>
              <td className="w-1/3 py-1 font-semibold">Current Education</td>
              <td className="py-1">{a.currentEducation || "—"}</td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Stream</td>
              <td className="py-1">{a.stream || "—"}</td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Favorite Subjects</td>
              <td className="py-1">{a.favoriteSubjects.join(", ") || "—"}</td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Skills</td>
              <td className="py-1">{a.skills.join(", ") || "—"}</td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Interests</td>
              <td className="py-1">{a.interests.join(", ") || "—"}</td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Budget</td>
              <td className="py-1">
                {BUDGETS.find((b) => b.value === a.budget)?.label || a.budget || "—"}
              </td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Preferred Duration</td>
              <td className="py-1">
                {DURATIONS.find((d) => d.value === a.preferredDuration)?.label ||
                  a.preferredDuration ||
                  "—"}
              </td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Career Goals</td>
              <td className="py-1">{a.careerGoals.join(", ") || "—"}</td>
            </tr>
            <tr>
              <td className="py-1 font-semibold">Preferred Mode</td>
              <td className="py-1">{a.mode === "any" ? "No preference" : a.mode || "—"}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">
          Top {data.recommendations.length} Recommendations
        </h2>
        <ol className="list-decimal space-y-4 pl-5">
          {data.recommendations.map((c) => (
            <li key={c.id} className="text-sm">
              <p className="font-semibold">
                {c.title}{" "}
                <span className="font-normal text-gray-700">
                  — Compatibility Score: {c.score}/100
                </span>
              </p>
              <p className="mt-0.5 text-xs text-gray-700">
                Level: {LEVEL_LABELS[c.level] || c.level} | Field: {c.field || "—"} |
                Duration: {c.duration || "—"} | Fees: {c.avgFees || "—"} | Mode:{" "}
                {c.mode || "—"}
                {c.country ? ` | Country: ${c.country.name}` : ""}
              </p>
              {c.reasons.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-xs text-gray-700">
                  {c.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
              {c.skills.length > 0 && (
                <p className="mt-1 text-xs text-gray-700">
                  <strong>Skills:</strong> {c.skills.join(", ")}
                </p>
              )}
              {c.careerProspects.length > 0 && (
                <p className="mt-0.5 text-xs text-gray-700">
                  <strong>Career prospects:</strong> {c.careerProspects.join(", ")}
                </p>
              )}
              {c.linkedCareers.length > 0 && (
                <p className="mt-0.5 text-xs text-gray-700">
                  <strong>Careers after this course:</strong>{" "}
                  {c.linkedCareers
                    .slice(0, 3)
                    .map((lc) => `${lc.career.name} (${lc.relevance})`)
                    .join(", ")}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-8 border-t border-black/20 pt-3 text-[10px] text-gray-600">
        This report was generated by EduCompass&apos;s rule-based recommendation
        engine. Compatibility scores are computed across 7 weighted dimensions
        and do not constitute a guarantee of admission or career outcomes.
      </footer>
    </div>
  )
}

// ---- Main component -------------------------------------------------------

export function CourseFinderView() {
  // --- Wizard state ---
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [answers, setAnswers] = useState<AssessmentAnswers>({
    currentEducation: "",
    stream: "",
    streamSubcategory: "",
    academicBackground: "",
    degree: "",
    specialization: "",
    yearOfStudy: "",
    favoriteSubjects: [],
    strongestSubjects: [],
    avoidSubjects: [],
    subjectProficiency: {},
    skills: [],
    skillLevels: {},
    skillsToDevelop: [],
    desiredSkills: [],
    interests: [],
    topInterests: [],
    careerFields: [],
    careerMotivations: [],
    budget: "",
    preferredDuration: "",
    careerGoals: [],
    mode: "",
  })
  const [customGoalInput, setCustomGoalInput] = useState("")
  const [skillSearch, setSkillSearch] = useState("")
  const [desiredSkillSearch, setDesiredSkillSearch] = useState("")

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ---
  // Load the student's shared profile. When it already carries enough
  // information, recommendations are generated directly from it — the student
  // never answers the same questions again. Partial profiles prefill the
  // assessment so only missing bits are asked.
  const { data: profileData } = useQuery<{ profile: Record<string, unknown> | null }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const r = await fetch("/api/profile")
      if (r.status === 401) return { profile: null }
      if (!r.ok) throw new Error("Failed to load profile")
      return r.json()
    },
    retry: 1,
  })
  const profileLoaded = !!(profileData?.profile && (profileData.profile as any).academicBackground)

  const loadFromProfile = (silent = false) => {
    const p = profileData?.profile as any
    if (!p) return
    setAnswers((a) => ({
      ...a,
      academicBackground: p.academicBackground || "",
      degree: p.degree || "",
      specialization: p.specialization || "",
      streamSubcategory: p.streamSubcategory || "",
      yearOfStudy: p.currentYear || "",
      currentEducation: p.currentEducation || a.currentEducation,
      stream: p.stream || a.stream,
      favoriteSubjects: p.favoriteSubjects || [],
      strongestSubjects: p.strongestSubjects || [],
      skills: p.skills || [],
      skillLevels: p.skillLevels || {},
      desiredSkills: p.desiredSkills || [],
      interests: p.interests || [],
      topInterests: p.topInterests || [],
      careerFields: p.careerFields || [],
      careerGoals: p.careerGoals || [],
      careerMotivations: p.careerMotivations || [],
      budget: p.budgetPreference || "any",
      preferredDuration: p.preferredDuration || "any",
      mode: p.preferredMode || "any",
    }))
    if (!silent) {
      toast.success("Loaded from your profile — update anything and continue")
    }
  }

  // --- Auto profile mode ---------------------------------------------------
  // Runs once when the profile query resolves:
  //   rich profile  -> generate recommendations immediately (skip assessment)
  //   partial profile -> silently prefill the assessment (ask only what's missing)
  const profileAutoRanRef = useRef(false)
  const [profileAutoMode, setProfileAutoMode] = useState(false)
  const [profilePrefilled, setProfilePrefilled] = useState(false)
  useEffect(() => {
    const p = profileData?.profile as any
    if (!p || profileAutoRanRef.current) return
    profileAutoRanRef.current = true
    if (profilePowersFinder(p)) {
      const mapped: AssessmentAnswers = {
        currentEducation: p.currentEducation || BACKGROUND_TO_EDUCATION_LEVEL[p.academicBackground] || "12th",
        stream: (p.degree && inferStreamFromDegree(p.degree)) || p.stream || BACKGROUND_TO_STREAM[p.academicBackground] || "Science",
        streamSubcategory: p.streamSubcategory || undefined,
        academicBackground: p.academicBackground,
        degree: p.degree || undefined,
        specialization: p.specialization || undefined,
        yearOfStudy: p.currentYear || undefined,
        favoriteSubjects: p.favoriteSubjects || [],
        strongestSubjects: p.strongestSubjects || [],
        avoidSubjects: p.avoidSubjects || [],
        subjectProficiency: p.subjectProficiency || undefined,
        skills: p.skills || [],
        skillLevels: p.skillLevels || undefined,
        desiredSkills: p.desiredSkills || [],
        interests: p.interests || [],
        topInterests: p.topInterests || [],
        careerFields: p.careerFields || [],
        careerGoals: p.careerGoals || [],
        careerMotivations: p.careerMotivations || [],
        budget: p.budgetPreference || "any",
        preferredDuration: p.preferredDuration || "any",
        mode: p.preferredMode || "any",
      }
      setAnswers(mapped)
      setProfileAutoMode(true)
      finderMutation.mutate(mapped)
    } else if (p.academicBackground || (p.favoriteSubjects && p.favoriteSubjects.length > 0)) {
      loadFromProfile(true)
      setProfilePrefilled(true)
    }
  }, [profileData])

  // --- Results / dialog / saved state ---
  const [viewingCourse, setViewingCourse] = useState<FinderCourse | null>(null)
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set())
  const [savedCareerIds, setSavedCareerIds] = useState<Set<string>>(
    () => new Set()
  )

  // --- Conversational search state ---
  const [searchInput, setSearchInput] = useState("")
  const [activeQuery, setActiveQuery] = useState("")
  // Reuse the 7-step assessment answers as search context when available.
  const [useAssessmentCtx, setUseAssessmentCtx] = useState(true)
  const assessmentReady =
    !!answers.currentEducation || answers.interests.length > 0 || answers.skills.length > 0

  // --- Compare list (persisted to sessionStorage) ---
  const [compareCourses, setCompareCourses] = useState<Course[]>(() =>
    readCompareFromStorage()
  )

  // Persist the compare list to sessionStorage (write-only — never calls setState).
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      window.sessionStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(compareCourses)
      )
    } catch {
      // Ignore quota / serialization errors silently.
    }
  }, [compareCourses])

  // --- Finder mutation ---
  const finderMutation = useMutation({
    mutationFn: async (a: AssessmentAnswers) => {
      const r = await fetch("/api/courses/finder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a),
      })
      if (!r.ok) {
        const err = await r.json().catch(() => null)
        throw new Error(err?.error || "Failed to generate recommendations")
      }
      return r.json() as Promise<FinderResponse>
    },
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : "Failed to generate recommendations"
      )
    },
  })

  // --- Conversational search query (fires only when the user submits) ---
  // POST carries the student's assessment answers as optional relevance
  // context (Part 9 integration) — the query signal always wins.
  const searchCtx = useMemo(
    () =>
      useAssessmentCtx && assessmentReady
        ? {
            currentEducation: answers.currentEducation,
            stream: answers.stream,
            favoriteSubjects: answers.favoriteSubjects,
            strongestSubjects: answers.strongestSubjects,
            skills: answers.skills,
            interests: answers.interests,
            topInterests: answers.topInterests,
            budget: answers.budget,
            careerGoals: answers.careerGoals,
          }
        : undefined,
    [useAssessmentCtx, assessmentReady, answers]
  )

  const {
    data: searchData,
    isLoading: searchLoading,
    isError: searchError,
    error: searchErrorObj,
    refetch: refetchSearch,
  } = useQuery<SearchResponse, Error>({
    queryKey: ["course-search", activeQuery, searchCtx],
    queryFn: async () => {
      const r = await fetch("/api/courses/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: activeQuery, assessment: searchCtx }),
      })
      const d = await r.json().catch(() => null)
      if (!r.ok) {
        throw new Error(
          d?.error || "Search failed — please try again."
        )
      }
      return d as SearchResponse
    },
    enabled: activeQuery.trim().length > 0,
    retry: 1,
  })

  // --- Compare query (fires when 2+ courses are selected) ---
  const compareIds = useMemo(() => compareCourses.map((c) => c.id), [compareCourses])
  const { data: compareData, isLoading: compareLoading } = useQuery<CompareResponse>({
    queryKey: ["course-compare", compareIds],
    queryFn: async () => {
      const r = await fetch(
        `/api/courses/compare?ids=${compareIds.join(",")}`
      )
      if (!r.ok) throw new Error("Failed to load comparison")
      return r.json()
    },
    enabled: compareIds.length >= 2,
  })

  // Prefer freshly fetched compare data; fall back to the local cache.
  const compareDisplayCourses: Course[] = compareData?.courses ?? compareCourses

  // --- Step validation (derived state, no useEffect) ---
  const stepValid = useMemo(() => {
    switch (step) {
      case 0:
        return !!answers.academicBackground
      case 1:
        return !!answers.stream
      case 2:
        return answers.favoriteSubjects.length > 0
      case 3:
        return answers.skills.length > 0
      case 4:
        return answers.interests.length > 0 || (answers.careerFields || []).length > 0
      case 5:
        return !!answers.budget && !!answers.preferredDuration
      case 6:
        return answers.careerGoals.length > 0 && !!answers.mode
      default:
        return false
    }
  }, [step, answers])

  // --- Navigation ---
  const goToStep = (next: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, next))
    setDirection(clamped > step ? 1 : -1)
    setStep(clamped)
  }

  // --- Auto-advance for single-choice steps ---
  // Steps 0 (Background), 1 (Stream) are single-choice: auto-advance after
  // the user selects an option. Steps 2, 3, 4 (Subjects, Skills, Interests)
  // are multi-choice: NO auto-advance (user must click Next manually).
  // Step 5 (Budget/Duration) auto-advances when both are selected.
  // Step 6 has career goals (multi) + mode (single) — no auto-advance.
  const SINGLE_CHOICE_STEPS = [0, 1, 5]
  const stepRef = useRef(step)
  stepRef.current = step
  const stepValidRef = useRef(stepValid)
  stepValidRef.current = stepValid
  const { schedule: scheduleAutoAdvance, cancel: cancelAutoAdvance } = useAutoAdvance(() => {
    // Use refs to get current values at fire time (not stale closure values)
    if (stepValidRef.current && stepRef.current < TOTAL_STEPS - 1) {
      goToStep(stepRef.current + 1)
    }
  }, SINGLE_CHOICE_STEPS.includes(step))

  const handleNext = () => {
    if (!stepValid) {
      toast.error("Please complete this step before continuing")
      return
    }
    if (step < TOTAL_STEPS - 1) {
      goToStep(step + 1)
      return
    }
    // Last step — submit assessment. Derive currentEducation and stream from
    // the academic background (and degree if present) so the engine gets the
    // right eligibility signals without the user picking them separately.
    const bg = answers.academicBackground || ""
    const derivedEducation = BACKGROUND_TO_EDUCATION_LEVEL[bg] || answers.currentEducation || "12th"
    const derivedStream =
      (answers.degree && inferStreamFromDegree(answers.degree)) ||
      BACKGROUND_TO_STREAM[bg] ||
      answers.stream ||
      "Science"
    finderMutation.mutate({
      ...answers,
      currentEducation: derivedEducation,
      stream: derivedStream,
    })

    // Save the assessment answers back to the unified profile (ENTER ONCE,
    // USE EVERYWHERE) — so Career Predictor and Career Match can use them.
    // This is a fire-and-forget save; errors don't block the recommendation.
    fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        academicBackground: answers.academicBackground,
        degree: answers.degree,
        specialization: answers.specialization,
        streamSubcategory: answers.streamSubcategory,
        currentYear: answers.yearOfStudy,
        favoriteSubjects: answers.favoriteSubjects,
        strongestSubjects: answers.strongestSubjects,
        avoidSubjects: answers.avoidSubjects,
        skills: answers.skills,
        skillLevels: answers.skillLevels,
        desiredSkills: answers.desiredSkills || answers.skillsToDevelop,
        interests: answers.interests,
        topInterests: answers.topInterests,
        careerFields: answers.careerFields,
        careerGoals: answers.careerGoals,
        careerMotivations: answers.careerMotivations,
        budgetPreference: answers.budget,
        preferredDuration: answers.preferredDuration,
        preferredMode: answers.mode,
      }),
    }).catch(() => {})
  }

  const handleBack = () => goToStep(step - 1)

  const handleEditAnswers = () => {
    finderMutation.reset()
    setProfileAutoMode(false)
    setDirection(-1)
    setStep(0)
  }

  const handleStartOver = () => {
    finderMutation.reset()
    setProfileAutoMode(false)
    setProfilePrefilled(false)
    setAnswers({
      currentEducation: "",
      stream: "",
      streamSubcategory: "",
      academicBackground: "",
      degree: "",
      specialization: "",
      yearOfStudy: "",
      favoriteSubjects: [],
      strongestSubjects: [],
      avoidSubjects: [],
      subjectProficiency: {},
      skills: [],
      skillLevels: {},
      skillsToDevelop: [],
      desiredSkills: [],
      interests: [],
      topInterests: [],
      careerFields: [],
      careerMotivations: [],
      budget: "",
      preferredDuration: "",
      careerGoals: [],
      mode: "",
    })
    setCustomGoalInput("")
    setSkillSearch("")
    setDesiredSkillSearch("")
    setDirection(-1)
    setStep(0)
  }

  // --- Save / compare handlers (no setState inside updaters) ---
  const toggleSave = (course: ScoredCourse) => {
    const willSave = !savedIds.has(course.id)
    setSavedIds((prev) => {
      const next = new Set(prev)
      if (willSave) next.add(course.id)
      else next.delete(course.id)
      return next
    })
    toast.success(willSave ? "Course saved" : "Removed from saved")
  }

  const toggleCompare = (course: ScoredCourse | Course) => {
    const exists = compareCourses.some((c) => c.id === course.id)
    if (exists) {
      setCompareCourses((prev) => prev.filter((c) => c.id !== course.id))
      toast.success("Removed from comparison")
      return
    }
    if (compareCourses.length >= 3) {
      toast.error("You can compare up to 3 courses at a time")
      return
    }
    const normalized: Course = {
      id: course.id,
      title: course.title,
      level: course.level,
      field: course.field,
      description: course.description,
      duration: course.duration,
      mode: course.mode,
      eligibility: course.eligibility,
      avgFees: course.avgFees,
      careerProspects: Array.isArray(course.careerProspects) ? course.careerProspects : [],
      skills: Array.isArray(course.skills) ? course.skills : [],
      syllabus: Array.isArray(course.syllabus) ? course.syllabus : [],
      certifications: Array.isArray(course.certifications) ? course.certifications : [],
      country: course.country ?? null,
      // Carry real scored values when present; neutral defaults for legacy entries.
      eligibilityStatus: course.eligibilityStatus ?? "eligible",
      eligibilityNote: course.eligibilityNote ?? null,
      matchedSubjects: Array.isArray(course.matchedSubjects) ? course.matchedSubjects : [],
      matchedInterests: Array.isArray(course.matchedInterests) ? course.matchedInterests : [],
      matchedSkills: Array.isArray(course.matchedSkills) ? course.matchedSkills : [],
      skillsGap: Array.isArray(course.skillsGap) ? course.skillsGap : [],
      alternatives: Array.isArray(course.alternatives) ? course.alternatives : [],
    }
    setCompareCourses((prev) => [...prev, normalized])
    toast.success("Added to comparison")
  }

  // --- Save career to the platform SavedItem API (itemType: CAREER) ---
  const toggleSaveCareer = async (link: LinkedCareer) => {
    const willSave = !savedCareerIds.has(link.career.id)
    if (!willSave) {
      setSavedCareerIds((prev) => {
        const next = new Set(prev)
        next.delete(link.career.id)
        return next
      })
      toast.success("Removed from saved careers")
      return
    }
    try {
      const r = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "CAREER",
          itemId: link.career.id,
          title: link.career.name,
          subtitle: link.career.category,
          meta: JSON.stringify({
            relevance: link.relevance,
            reason: link.reason,
          }),
        }),
      })
      if (r.status === 401) {
        toast.info("Sign in to save")
        return
      }
      if (!r.ok) throw new Error("Failed to save career")
      setSavedCareerIds((prev) => new Set(prev).add(link.career.id))
      toast.success("Career saved to your dashboard")
    } catch {
      toast.error("Failed to save career")
    }
  }

  // --- Career goal input handlers ---
  const addCustomGoal = () => {
    const g = customGoalInput.trim()
    if (!g) return
    if (answers.careerGoals.includes(g)) {
      setCustomGoalInput("")
      return
    }
    setAnswers((a) => ({ ...a, careerGoals: [...a.careerGoals, g] }))
    setCustomGoalInput("")
  }

  // --- Search handlers ---
  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchInput.trim()
    if (!q) return
    setActiveQuery(q)
  }

  const handleSuggestedQuery = (q: string) => {
    setSearchInput(q)
    setActiveQuery(q)
  }

  const handleNewSearch = () => {
    setSearchInput("")
    setActiveQuery("")
  }

  // --- Print handler ---
  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print()
    }
  }

  // --- Render step content ---
  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {ACADEMIC_BACKGROUNDS.map((bg) => (
                <OptionCard
                  key={bg.id}
                  active={answers.academicBackground === bg.id}
                  onClick={() => {
                    setAnswers((a) => ({
                      ...a,
                      academicBackground: bg.id,
                      degree: "",
                      specialization: "",
                      yearOfStudy: "",
                    }))
                    // Auto-advance for single-choice (only if no degree fields to fill)
                    if (bg.degrees.length === 0) {
                      scheduleAutoAdvance()
                    }
                  }}
                  label={bg.label}
                  description={bg.description}
                />
              ))}
            </div>
            {/* Dynamic degree/specialization/year selectors */}
            {answers.academicBackground && (() => {
              const bg = ACADEMIC_BACKGROUNDS.find((b) => b.id === answers.academicBackground)
              if (!bg) return null
              return (
                <div className="space-y-3 rounded-lg bg-primary/5 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-primary">
                    Tell us more about your background
                  </div>
                  {bg.degrees.length > 0 && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                        Degree
                      </label>
                      <Select
                        value={answers.degree}
                        onValueChange={(v) => setAnswers((a) => ({ ...a, degree: v }))}
                      >
                        <SelectTrigger className="w-full" aria-label="Degree">
                          <SelectValue placeholder="Select your degree" />
                        </SelectTrigger>
                        <SelectContent>
                          {bg.degrees.map((d) => (
                            <SelectItem key={d} value={d}>{d}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {bg.specializations.length > 0 && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                        Specialization <span className="text-muted-foreground/60">(optional)</span>
                      </label>
                      <Select
                        value={answers.specialization}
                        onValueChange={(v) => setAnswers((a) => ({ ...a, specialization: v }))}
                      >
                        <SelectTrigger className="w-full" aria-label="Specialization">
                          <SelectValue placeholder="Select specialization" />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {bg.specializations.map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {(answers.academicBackground === "undergraduate" || answers.academicBackground === "postgraduate") && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                        Current year <span className="text-muted-foreground/60">(optional)</span>
                      </label>
                      <Select
                        value={answers.yearOfStudy}
                        onValueChange={(v) => setAnswers((a) => ({ ...a, yearOfStudy: v }))}
                      >
                        <SelectTrigger className="w-full" aria-label="Year of study">
                          <SelectValue placeholder="Select year" />
                        </SelectTrigger>
                        <SelectContent>
                          {["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year", "Completed"].map((y) => (
                            <SelectItem key={y} value={y}>{y}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        )

      case 1:
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {STREAMS.map((s) => (
                <Chip
                  key={s}
                  active={answers.stream === s}
                  onClick={() => {
                    setAnswers((a) => ({
                      ...a,
                      stream: s,
                      streamSubcategory: "",
                    }))
                    // Auto-advance for single-choice (only if no subcategory)
                    const streamData = STREAM_SUBCATEGORIES[s]
                    if (!streamData || streamData.length === 0) {
                      scheduleAutoAdvance()
                    }
                  }}
                >
                  {s}
                </Chip>
              ))}
            </div>
            {answers.stream && STREAM_SUBCATEGORIES[answers.stream] && (
              <div className="rounded-lg bg-primary/5 p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                  <Layers className="h-3.5 w-3.5" /> {answers.stream} subcategory
                </div>
                <div className="flex flex-wrap gap-2">
                  {STREAM_SUBCATEGORIES[answers.stream].map((sub) => (
                    <Chip
                      key={sub}
                      active={answers.streamSubcategory === sub}
                      onClick={() =>
                        setAnswers((a) => ({ ...a, streamSubcategory: sub }))
                      }
                    >
                      {sub}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
          </div>
        )

      case 2:
        return (
          <div className="space-y-4">
            {SUBJECT_CATEGORIES.map((cat) => (
              <div key={cat.label}>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {cat.label}
                </div>
                <div className="flex flex-wrap gap-2">
                  {cat.items.map((s) => (
                    <Chip
                      key={s}
                      active={answers.favoriteSubjects.includes(s)}
                      onClick={() =>
                        setAnswers((a) => {
                          const favs = toggleInArray(a.favoriteSubjects, s)
                          const prof = { ...a.subjectProficiency }
                          if (!favs.includes(s)) delete prof[s]
                          return {
                            ...a,
                            favoriteSubjects: favs,
                            subjectProficiency: prof,
                            strongestSubjects: (a.strongestSubjects || []).filter(
                              (x) => x !== s
                            ),
                            avoidSubjects: (a.avoidSubjects || []).filter(
                              (x) => x !== s
                            ),
                          }
                        })
                      }
                    >
                      {s}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
            {answers.favoriteSubjects.length > 0 && (
              <details className="group rounded-lg border p-3">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-primary">
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
                  Refine your subject profile (optional)
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                      Strongest subjects
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {answers.favoriteSubjects.map((s) => (
                        <Chip
                          key={s}
                          active={(answers.strongestSubjects || []).includes(s)}
                          onClick={() =>
                            setAnswers((a) => ({
                              ...a,
                              strongestSubjects: toggleInArray(
                                a.strongestSubjects || [],
                                s
                              ),
                            }))
                          }
                        >
                          {s}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                      Subjects to avoid
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SUBJECTS.filter(
                        (s) => !answers.favoriteSubjects.includes(s)
                      ).map((s) => (
                        <Chip
                          key={s}
                          active={(answers.avoidSubjects || []).includes(s)}
                          onClick={() =>
                            setAnswers((a) => ({
                              ...a,
                              avoidSubjects: toggleInArray(
                                a.avoidSubjects || [],
                                s
                              ),
                            }))
                          }
                        >
                          {s}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </div>
              </details>
            )}
          </div>
        )

      case 3:
        return (
          <div className="space-y-5">
            {/* Section 1: Current Skills */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <Wrench className="h-4 w-4 text-primary" /> Which skills do you currently have?
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={skillSearch}
                  onChange={(e) => setSkillSearch(e.target.value)}
                  placeholder="Search skills across all categories..."
                  className="pl-9"
                  aria-label="Search current skills"
                />
              </div>
              {skillSearch.trim() ? (
                <div className="flex flex-wrap gap-2 rounded-lg border p-3">
                  {searchSkills(skillSearch).map(({ skill, category }) => (
                    <Chip
                      key={skill}
                      active={answers.skills.includes(skill)}
                      onClick={() =>
                        setAnswers((a) => {
                          const skills = toggleInArray(a.skills, skill)
                          const levels = { ...a.skillLevels }
                          if (!skills.includes(skill)) delete levels[skill]
                          else if (!levels[skill]) levels[skill] = "intermediate"
                          return {
                            ...a,
                            skills,
                            skillLevels: levels,
                            desiredSkills: (a.desiredSkills || []).filter((x) => x !== skill),
                          }
                        })
                      }
                      className={answers.skills.includes(skill) ? "" : "border-dashed"}
                    >
                      {skill}
                      <span className="ml-1 text-[9px] text-muted-foreground">{category.split(" ")[0]}</span>
                    </Chip>
                  ))}
                  {searchSkills(skillSearch).length === 0 && (
                    <span className="text-xs text-muted-foreground">No skills found. Try a different search.</span>
                  )}
                </div>
              ) : (
                SKILL_TAXONOMY.map((cat) => (
                  <details key={cat.id} className="group rounded-lg border" open={cat.id === "professional" || cat.id === "engineering"}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3">
                      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
                        {cat.label}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {cat.skills.filter((s) => answers.skills.includes(s)).length}/{cat.skills.length}
                      </span>
                    </summary>
                    <div className="flex flex-wrap gap-2 p-3 pt-0">
                      {cat.skills.map((s) => (
                        <Chip
                          key={s}
                          active={answers.skills.includes(s)}
                          onClick={() =>
                            setAnswers((a) => {
                              const skills = toggleInArray(a.skills, s)
                              const levels = { ...a.skillLevels }
                              if (!skills.includes(s)) delete levels[s]
                              else if (!levels[s]) levels[s] = "intermediate"
                              return {
                                ...a,
                                skills,
                                skillLevels: levels,
                                desiredSkills: (a.desiredSkills || []).filter((x) => x !== s),
                              }
                            })
                          }
                        >
                          {s}
                        </Chip>
                      ))}
                    </div>
                  </details>
                ))
              )}
              {answers.skills.length > 0 && (
                <div className="rounded-lg bg-primary/5 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                      <Check className="h-3.5 w-3.5" /> Your skills ({answers.skills.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setAnswers((a) => ({ ...a, skills: [], skillLevels: {} }))}
                      className="text-[10px] text-muted-foreground hover:text-foreground"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {answers.skills.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() =>
                          setAnswers((a) => {
                            const skills = a.skills.filter((x) => x !== s)
                            const levels = { ...a.skillLevels }
                            delete levels[s]
                            return { ...a, skills, skillLevels: levels }
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                      >
                        {s}
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Section 2: Desired Skills */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <Target className="h-4 w-4 text-primary" /> Which skills do you want to develop?
                <span className="text-xs font-normal text-muted-foreground">(optional)</span>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={desiredSkillSearch}
                  onChange={(e) => setDesiredSkillSearch(e.target.value)}
                  placeholder="Search skills to develop..."
                  className="pl-9"
                  aria-label="Search desired skills"
                />
              </div>
              {/* Suggestions based on background + career fields */}
              {(() => {
                const suggestions = suggestDesiredSkills(
                  answers.academicBackground || "12th-science",
                  answers.careerFields || [],
                  answers.skills,
                  8,
                )
                if (suggestions.length === 0) return null
                return (
                  <div className="rounded-lg bg-primary/5 p-3">
                    <div className="mb-2 text-[11px] font-medium text-muted-foreground">
                      Suggested based on your background & career fields:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestions.map((s) => (
                        <Chip
                          key={s}
                          active={(answers.desiredSkills || []).includes(s)}
                          onClick={() =>
                            setAnswers((a) => ({
                              ...a,
                              desiredSkills: toggleInArray(a.desiredSkills || [], s),
                            }))
                          }
                          className="border-dashed"
                        >
                          {s}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )
              })()}
              {desiredSkillSearch.trim() ? (
                <div className="flex flex-wrap gap-2 rounded-lg border p-3">
                  {searchSkills(desiredSkillSearch).filter(({ skill }) => !answers.skills.includes(skill)).map(({ skill, category }) => (
                    <Chip
                      key={skill}
                      active={(answers.desiredSkills || []).includes(skill)}
                      onClick={() =>
                        setAnswers((a) => ({
                          ...a,
                          desiredSkills: toggleInArray(a.desiredSkills || [], skill),
                        }))
                      }
                      className="border-dashed"
                    >
                      {skill}
                      <span className="ml-1 text-[9px] text-muted-foreground">{category.split(" ")[0]}</span>
                    </Chip>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 rounded-lg border p-3">
                  {ALL_SKILLS.filter((s) => !answers.skills.includes(s)).slice(0, 40).map((s) => (
                    <Chip
                      key={s}
                      active={(answers.desiredSkills || []).includes(s)}
                      onClick={() =>
                        setAnswers((a) => ({
                          ...a,
                          desiredSkills: toggleInArray(a.desiredSkills || [], s),
                        }))
                      }
                      className="border-dashed"
                    >
                      {s}
                    </Chip>
                  ))}
                </div>
              )}
              {answers.desiredSkills && answers.desiredSkills.length > 0 && (
                <div className="rounded-lg bg-primary/5 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                      <Target className="h-3.5 w-3.5" /> Skills to develop ({answers.desiredSkills.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setAnswers((a) => ({ ...a, desiredSkills: [] }))}
                      className="text-[10px] text-muted-foreground hover:text-foreground"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {answers.desiredSkills.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() =>
                          setAnswers((a) => ({
                            ...a,
                            desiredSkills: a.desiredSkills!.filter((x) => x !== s),
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                      >
                        {s}
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )

      case 4:
        return (
          <div className="space-y-5">
            {/* Career Fields — multidisciplinary (NEW) */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                <Briefcase className="h-3.5 w-3.5" /> Career Fields
              </div>
              <p className="mb-2 text-[11px] text-muted-foreground">
                Select the career fields that interest you — this drives multidisciplinary recommendations.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CAREER_FIELDS.map((cf) => (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() =>
                      setAnswers((a) => ({
                        ...a,
                        careerFields: toggleInArray(a.careerFields || [], cf.label),
                      }))
                    }
                    aria-pressed={(answers.careerFields || []).includes(cf.label)}
                    className={cn(
                      "flex flex-col items-start gap-0.5 rounded-lg border p-2.5 text-left transition-all",
                      (answers.careerFields || []).includes(cf.label)
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border bg-card hover:border-primary/40 hover:bg-accent/50"
                    )}
                  >
                    <span className="text-xs font-semibold">{cf.label}</span>
                    <span className="text-[10px] text-muted-foreground line-clamp-1">{cf.description}</span>
                  </button>
                ))}
              </div>
            </div>
            <Separator />
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                <Layers className="h-3.5 w-3.5" /> Emerging Technology Fields
              </div>
              <div className="flex flex-wrap gap-2">
                {EMERGING_INTERESTS.map((i) => (
                  <Chip
                    key={i}
                    active={answers.interests.includes(i)}
                    onClick={() =>
                      setAnswers((a) => ({
                        ...a,
                        interests: toggleInArray(a.interests, i),
                        topInterests: (a.topInterests || []).filter((x) => x !== i),
                      }))
                    }
                  >
                    {i}
                  </Chip>
                ))}
              </div>
            </div>
            <Separator />
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <GraduationCap className="h-3.5 w-3.5" /> Classic Fields
              </div>
              <div className="flex flex-wrap gap-2">
                {CLASSIC_INTERESTS.map((i) => (
                  <Chip
                    key={i}
                    active={answers.interests.includes(i)}
                    onClick={() =>
                      setAnswers((a) => ({
                        ...a,
                        interests: toggleInArray(a.interests, i),
                        topInterests: (a.topInterests || []).filter((x) => x !== i),
                      }))
                    }
                  >
                    {i}
                  </Chip>
                ))}
              </div>
            </div>
            <Separator />
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" /> Interdisciplinary Fields
              </div>
              <div className="flex flex-wrap gap-2">
                {INTERDISCIPLINARY_INTERESTS.map((i) => (
                  <Chip
                    key={i}
                    active={answers.interests.includes(i)}
                    onClick={() =>
                      setAnswers((a) => ({
                        ...a,
                        interests: toggleInArray(a.interests, i),
                        topInterests: (a.topInterests || []).filter((x) => x !== i),
                      }))
                    }
                  >
                    {i}
                  </Chip>
                ))}
              </div>
            </div>
            {answers.interests.length > 0 && (
              <div className="rounded-lg bg-primary/5 p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                  <Star className="h-3.5 w-3.5" /> Your top 5 interests
                  <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                    (click the star to rank)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {answers.interests.map((i) => {
                    const isTop = (answers.topInterests || []).includes(i)
                    const rank = (answers.topInterests || []).indexOf(i) + 1
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          setAnswers((a) => {
                            const top = a.topInterests || []
                            if (top.includes(i)) {
                              return { ...a, topInterests: top.filter((x) => x !== i) }
                            }
                            if (top.length >= 5) {
                              toast.error("You can select up to 5 top interests")
                              return a
                            }
                            return { ...a, topInterests: [...top, i] }
                          })
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                          isTop
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/40"
                        )}
                      >
                        {isTop && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-foreground/20 text-[9px] font-bold">
                            {rank}
                          </span>
                        )}
                        <Star
                          className={cn(
                            "h-3 w-3",
                            isTop ? "fill-current" : ""
                          )}
                        />
                        {i}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )

      case 5:
        return (
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Wallet className="h-4 w-4 text-primary" /> Budget
              </label>
              <Select
                value={answers.budget}
                onValueChange={(v) => {
                  setAnswers((a) => ({ ...a, budget: v }))
                  // Auto-advance if duration is already selected
                  if (answers.preferredDuration) scheduleAutoAdvance()
                }}
              >
                <SelectTrigger className="w-full" aria-label="Budget">
                  <SelectValue placeholder="Select budget range" />
                </SelectTrigger>
                <SelectContent>
                  {BUDGETS.map((b) => (
                    <SelectItem key={b.value} value={b.value}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Clock className="h-4 w-4 text-primary" /> Duration
              </label>
              <Select
                value={answers.preferredDuration}
                onValueChange={(v) => {
                  setAnswers((a) => ({ ...a, preferredDuration: v }))
                  // Auto-advance if budget is already selected
                  if (answers.budget) scheduleAutoAdvance()
                }}
              >
                <SelectTrigger className="w-full" aria-label="Duration">
                  <SelectValue placeholder="Select preferred duration" />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d.value} value={d.value}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )

      case 6:
        return (
          <div className="space-y-6">
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Target className="h-4 w-4 text-primary" /> Career Goals
              </label>
              <div className="space-y-3">
                {CAREER_CATEGORIES.map((cat) => (
                  <div key={cat.label}>
                    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {cat.label}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {cat.items.map((g) => (
                        <Chip
                          key={g}
                          active={answers.careerGoals.includes(g)}
                          onClick={() =>
                            setAnswers((a) => ({
                              ...a,
                              careerGoals: toggleInArray(a.careerGoals, g),
                            }))
                          }
                        >
                          {g}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {/* Custom goals the user added (that aren't in the suggestion list) */}
              {answers.careerGoals.filter(
                (g) => !CAREER_SUGGESTIONS.includes(g)
              ).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {answers.careerGoals
                    .filter((g) => !CAREER_SUGGESTIONS.includes(g))
                    .map((g) => (
                      <Badge key={g} variant="secondary" className="gap-1">
                        {g}
                        <button
                          type="button"
                          onClick={() =>
                            setAnswers((a) => ({
                              ...a,
                              careerGoals: a.careerGoals.filter((x) => x !== g),
                            }))
                          }
                          className="text-muted-foreground hover:text-foreground"
                          aria-label={`Remove ${g}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                </div>
              )}
              <div className="mt-3 flex gap-2">
                <Input
                  value={customGoalInput}
                  onChange={(e) => setCustomGoalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      addCustomGoal()
                    }
                  }}
                  placeholder="Add your own career goal..."
                  aria-label="Add custom career goal"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={addCustomGoal}
                  disabled={!customGoalInput.trim()}
                >
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </div>
            </div>

            <Separator />

            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <Lightbulb className="h-4 w-4 text-primary" /> Career Motivations
                <span className="text-xs font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <div className="flex flex-wrap gap-2">
                {CAREER_MOTIVATIONS.map((m) => (
                  <Chip
                    key={m}
                    active={(answers.careerMotivations || []).includes(m)}
                    onClick={() =>
                      setAnswers((a) => ({
                        ...a,
                        careerMotivations: toggleInArray(
                          a.careerMotivations || [],
                          m
                        ),
                      }))
                    }
                  >
                    {m}
                  </Chip>
                ))}
              </div>
            </div>

            <Separator />

            <div>
              <label className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <GraduationCap className="h-4 w-4 text-primary" /> Preferred Mode
              </label>
              <div className="flex flex-wrap gap-2">
                {MODES.map((m) => (
                  <Chip
                    key={m}
                    active={answers.mode === m}
                    onClick={() => setAnswers((a) => ({ ...a, mode: m }))}
                  >
                    {m === "any" ? "No preference" : m}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        )

      default:
        return null
    }
  }

  // --- Render ---
  const isLastStep = step === TOTAL_STEPS - 1
  const showResults = finderMutation.isSuccess && finderMutation.data
  const generatedAt =
    typeof window !== "undefined"
      ? new Date().toLocaleString()
      : new Date().toUTCString()

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Print stylesheet — hides everything except the .print-report div */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .print-report,
          .print-report * { visibility: visible !important; }
          .print-report {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 0 !important;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Header */}
      <header className="mb-8 no-print">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Compass className="h-3.5 w-3.5" />
          AI Course Finder
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="gradient-text">Find Your Perfect Course</span>
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Take a quick 7-step assessment, search courses conversationally,
          compare shortlisted programs side-by-side, or explore the career
          pathways any course can unlock. Our rule-based engine scores every
          course across 7 dimensions to surface the best matches for your
          profile.
        </p>
      </header>

      <Tabs defaultValue="assessment" className="no-print">
        <TabsList className="grid w-full grid-cols-4 sm:w-auto sm:inline-flex">
          <TabsTrigger value="assessment" className="gap-1.5">
            <Compass className="h-4 w-4" />
            <span className="hidden sm:inline">Assessment</span>
            <span className="sm:hidden">Assess</span>
          </TabsTrigger>
          <TabsTrigger value="search" className="gap-1.5">
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">Conversational</span>
            <span className="sm:hidden">Search</span>
          </TabsTrigger>
          <TabsTrigger value="compare" className="gap-1.5">
            <GitCompare className="h-4 w-4" />
            <span className="hidden sm:inline">Compare</span>
            <span className="sm:hidden">Compare</span>
          </TabsTrigger>
          <TabsTrigger value="pathways" className="gap-1.5">
            <Route className="h-4 w-4" />
            <span className="hidden sm:inline">Career Pathways</span>
            <span className="sm:hidden">Pathways</span>
          </TabsTrigger>
        </TabsList>

        {/* --- Tab 1: Assessment ---------------------------------------- */}
        <TabsContent value="assessment" className="mt-6">
          {showResults ? (
            <div className="space-y-4">
              {profileAutoMode && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Compass className="h-4 w-4 text-primary" />
                    <span>
                      These recommendations were generated directly from your saved Student Profile — no
                      repeated questions. Update your profile anytime from
                      <button
                        type="button"
                        className="mx-1 font-medium text-primary underline-offset-2 hover:underline"
                        onClick={() => (window.location.href = "/my-profile")}
                      >
                        My Profile
                      </button>
                      to refresh them.
                    </span>
                  </div>
                  <Button size="sm" variant="outline" onClick={handleEditAnswers}>
                    Refine Answers
                  </Button>
                </div>
              )}
              <AssessmentResults
              data={finderMutation.data!}
              savedIds={savedIds}
              compareIds={compareIds}
              viewingCourse={viewingCourse}
              onSetViewingCourse={setViewingCourse}
              onToggleSave={toggleSave}
              onToggleCompare={toggleCompare}
              onEditAnswers={handleEditAnswers}
              onStartOver={handleStartOver}
              onPrint={handlePrint}
              generatedAt={generatedAt}
            />
            </div>
          ) : finderMutation.isPending ? (
            <AssessmentLoading />
          ) : (
            <Card className="rounded-2xl">
              <CardHeader>
                {/* Load from profile banner — only when the profile wasn't
                    already auto-applied above */}
                {profileLoaded && step === 0 && !profileAutoMode && !profilePrefilled && (
                  <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Compass className="h-4 w-4 text-primary" />
                      <span>You have a saved profile. Load it to skip re-entering your information.</span>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => loadFromProfile(false)}>
                      Load from Profile
                    </Button>
                  </div>
                )}
                {profilePrefilled && step === 0 && !profileAutoMode && (
                  <div className="mb-3 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
                    <Compass className="h-4 w-4 text-primary" />
                    <span>Pre-filled from your Student Profile — just complete what’s missing.</span>
                  </div>
                )}
                {/* Progress bar + step indicators */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">
                      Step {step + 1} of {TOTAL_STEPS}
                    </CardTitle>
                    <span className="text-xs font-medium text-muted-foreground">
                      {STEPS[step].label}
                    </span>
                  </div>
                  <Progress
                    value={((step + 1) / TOTAL_STEPS) * 100}
                    className="h-2"
                  />
                  <div className="hidden flex-wrap gap-1 sm:flex">
                    {STEPS.map((s, i) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => i < step && goToStep(i)}
                        disabled={i >= step}
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors",
                          i === step
                            ? "bg-primary text-primary-foreground"
                            : i < step
                              ? "bg-primary/10 text-primary hover:bg-primary/20"
                              : "bg-muted text-muted-foreground"
                        )}
                      >
                        {i + 1}. {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <CardDescription className="mt-3 text-base font-medium text-foreground">
                  {STEPS[step].title}
                </CardDescription>
              </CardHeader>

              <CardContent>
                <AnimatePresence mode="wait" initial={false} custom={direction}>
                  <motion.div
                    key={step}
                    custom={direction}
                    initial={{
                      opacity: 0,
                      x: direction > 0 ? 40 : -40,
                    }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{
                      opacity: 0,
                      x: direction > 0 ? -40 : 40,
                    }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="min-h-[180px]"
                  >
                    {renderStep()}
                  </motion.div>
                </AnimatePresence>
              </CardContent>

              <CardFooter className="justify-between border-t pt-6">
                <Button
                  variant="ghost"
                  onClick={handleBack}
                  disabled={step === 0}
                >
                  <ArrowLeft className="mr-1 h-4 w-4" /> Back
                </Button>
                <div className="flex items-center gap-2">
                  {step > 0 && !isLastStep && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleStartOver}
                    >
                      <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
                    </Button>
                  )}
                  <Button onClick={handleNext} disabled={!stepValid}>
                    {isLastStep ? (
                      <>
                        <Sparkles className="mr-1 h-4 w-4" />
                        Get Recommendations
                      </>
                    ) : (
                      <>
                        Next
                        <ArrowRight className="ml-1 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          )}
        </TabsContent>

        {/* --- Tab 2: Conversational Search ----------------------------- */}
        <TabsContent value="search" className="mt-6">
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MessageSquare className="h-5 w-5 text-primary" />
                Conversational Course Search
              </CardTitle>
              <CardDescription>
                Describe what you&apos;re looking for in plain English — the
                engine detects your qualification, interests, career goals and
                constraints, then ranks matching courses from the complete
                database.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSubmitSearch} className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Ask anything... e.g. 'I completed 12th commerce, like computers and want an affordable career in technology'"
                    className="pl-9"
                    aria-label="Search query"
                    maxLength={500}
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => setSearchInput("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={!searchInput.trim()} className="flex-1 sm:flex-none">
                    <Search className="mr-1 h-4 w-4" /> Search
                  </Button>
                  {activeQuery && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleNewSearch}
                      className="flex-1 sm:flex-none"
                    >
                      <RotateCcw className="mr-1 h-3.5 w-3.5" /> New search
                    </Button>
                  )}
                </div>
              </form>

              {/* Assessment context toggle (Part 9) */}
              {assessmentReady && (
                <label className="inline-flex cursor-pointer select-none items-center gap-2 text-sm text-muted-foreground">
                  <Checkbox
                    checked={useAssessmentCtx}
                    onCheckedChange={(v) => setUseAssessmentCtx(!!v)}
                    aria-label="Use assessment answers to improve search relevance"
                  />
                  Use my assessment answers to improve relevance
                </label>
              )}

              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Try one of these:
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_QUERIES.map((q) => (
                    <Chip
                      key={q}
                      active={activeQuery === q}
                      onClick={() => handleSuggestedQuery(q)}
                    >
                      {q}
                    </Chip>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Detected intent + matched topics badges */}
          {activeQuery && searchData && (
            <div className="mt-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Understood as:
                </span>
                <Badge variant="secondary" className="bg-primary/10 text-primary">
                  <Sparkles className="mr-1 h-3 w-3" />
                  {INTENT_LABELS[searchData.intent] || searchData.intent}
                </Badge>
                {searchData.detected?.qualification && (
                  <Badge variant="outline" className="gap-1">
                    <GraduationCap className="h-3 w-3" />
                    After {searchData.detected.qualification}
                  </Badge>
                )}
                {searchData.detected?.stream && (
                  <Badge variant="outline" className="gap-1">
                    <Layers className="h-3 w-3" />
                    {searchData.detected.stream} stream
                  </Badge>
                )}
                {searchData.detected?.topics.map((t) => (
                  <Badge key={t} variant="outline" className="gap-1">
                    <Sparkles className="h-3 w-3" />
                    {t}
                  </Badge>
                ))}
                {searchData.detected?.careers.map((c) => (
                  <Badge
                    key={c}
                    variant="outline"
                    className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  >
                    <Briefcase className="h-3 w-3" />
                    {c}
                  </Badge>
                ))}
                {searchData.detected?.exclusions.slice(0, 3).map((x) => (
                  <Badge
                    key={x}
                    variant="outline"
                    className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  >
                    <X className="h-3 w-3" />
                    without {x}
                  </Badge>
                ))}
                <span className="ml-auto text-xs text-muted-foreground">
                  {searchData.totalResults} course
                  {searchData.totalResults === 1 ? "" : "s"} matched
                  {searchData.totalScanned
                    ? ` · ${searchData.totalScanned} scanned`
                    : ""}
                </span>
              </div>
              {searchData.fallbackUsed && searchData.fallbackNote && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{searchData.fallbackNote}</span>
                </div>
              )}
            </div>
          )}

          {/* Search results */}
          {searchLoading ? (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <RecommendationSkeleton key={i} />
              ))}
            </div>
          ) : searchError ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/5 px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
                <Search className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                Something went wrong
              </h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {searchErrorObj?.message ||
                  "We could not complete your search. This is a technical issue — not an empty result."}
              </p>
              <div className="mt-4 flex gap-2">
                <Button size="sm" onClick={() => refetchSearch()}>
                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> Retry
                </Button>
                <Button size="sm" variant="outline" onClick={handleNewSearch}>
                  Start a new search
                </Button>
              </div>
            </div>
          ) : searchData ? (
            searchData.results.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/30 px-6 py-16 text-center">
                <Search className="h-10 w-10 text-muted-foreground" />
                <h3 className="mt-3 text-lg font-semibold">
                  No courses matched your search
                </h3>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  We could not find courses matching that description in the
                  database. Try one of these related searches:
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {(searchData.suggestions?.length
                    ? searchData.suggestions
                    : SUGGESTED_QUERIES
                  )
                    .slice(0, 5)
                    .map((q) => (
                      <Chip key={q} active={false} onClick={() => handleSuggestedQuery(q)}>
                        {q}
                      </Chip>
                    ))}
                </div>
                <p className="mt-4 max-w-md text-xs text-muted-foreground">
                  Looking for a guided experience? Use the Assessment tab for a
                  personalised recommendation.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {searchData.results.map((course, idx) => (
                  <motion.div
                    key={course.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.25,
                      delay: Math.min(idx * 0.03, 0.3),
                    }}
                  >
                    <SearchCourseCard
                      course={course}
                      saved={savedIds.has(course.id)}
                      inCompare={compareIds.includes(course.id)}
                      onToggleSave={() => toggleSave(course)}
                      onToggleCompare={() => toggleCompare(course)}
                      onView={() => setViewingCourse(course)}
                    />
                  </motion.div>
                ))}
              </div>
            )
          ) : null}
        </TabsContent>

        {/* --- Tab 3: Compare ------------------------------------------- */}
        <TabsContent value="compare" className="mt-6">
          {compareIds.length < 2 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/30 px-6 py-20 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <GitCompare className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                Select at least 2 courses to compare
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Use the &quot;Add to Compare&quot; checkbox on any course card
                in the Assessment or Search tabs to build your comparison list
                (up to 3 courses).
              </p>
              {compareIds.length === 1 && (
                <Badge variant="outline" className="mt-4 gap-1">
                  <Check className="h-3 w-3" />
                  {compareIds.length} course selected — add {2 - compareIds.length} more
                </Badge>
              )}
            </div>
          ) : (
            <CompareTable
              courses={compareDisplayCourses}
              loading={compareLoading}
              onRemove={(id) =>
                setCompareCourses((prev) => prev.filter((c) => c.id !== id))
              }
            />
          )}
        </TabsContent>

        {/* --- Tab 4: Career Pathways ----------------------------------- */}
        <TabsContent value="pathways" className="mt-6">
          <CareerPathwaysPanel
            compareIds={compareIds}
            onToggleCompare={toggleCompare}
          />
        </TabsContent>
      </Tabs>

      {/* Hidden printable report — visible only when printing */}
      {showResults && (
        <PrintReport data={finderMutation.data!} generatedAt={generatedAt} />
      )}

      {/* Course detail dialog (rendered once at the parent level) */}
      <CourseDetailDialog
        course={viewingCourse}
        open={!!viewingCourse}
        onOpenChange={(o) => !o && setViewingCourse(null)}
        saved={!!viewingCourse && savedIds.has(viewingCourse.id)}
        onToggleSave={() => viewingCourse && toggleSave(viewingCourse)}
        inCompare={!!viewingCourse && compareIds.includes(viewingCourse.id)}
        onToggleCompare={() => viewingCourse && toggleCompare(viewingCourse)}
        savedCareerIds={savedCareerIds}
        onToggleSaveCareer={toggleSaveCareer}
      />
    </div>
  )
}

// ---- Tab 1: Assessment results sub-view -----------------------------------

function AssessmentLoading() {
  return (
    <Card className="rounded-2xl">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-20">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm font-medium">Analyzing your profile…</p>
        <p className="max-w-sm text-center text-xs text-muted-foreground">
          Scanning the full course database across 7 weighted dimensions to
          surface your top 10 matches.
        </p>
      </CardContent>
    </Card>
  )
}

function AssessmentResults({
  data,
  savedIds,
  compareIds,
  viewingCourse,
  onSetViewingCourse,
  onToggleSave,
  onToggleCompare,
  onEditAnswers,
  onStartOver,
  onPrint,
  generatedAt,
}: {
  data: FinderResponse
  savedIds: Set<string>
  compareIds: string[]
  viewingCourse: FinderCourse | null
  onSetViewingCourse: (c: FinderCourse) => void
  onToggleSave: (c: ScoredCourse) => void
  onToggleCompare: (c: ScoredCourse) => void
  onEditAnswers: () => void
  onStartOver: () => void
  onPrint: () => void
  generatedAt: string
}) {
  // --- Client-side filters (Part 12) ---
  const [filterLevel, setFilterLevel] = useState("all")
  const [filterField, setFilterField] = useState("all")
  const [filterCountry, setFilterCountry] = useState("all")
  const [filterEligibility, setFilterEligibility] = useState("all")
  const [showProfile, setShowProfile] = useState(false)

  // --- Guest access: limit preview results ---
  const isGuest = useIsGuest()
  const { isOpen: signupOpen, showPrompt, closePrompt, createAccount, login } = useSignupPrompt()

  const uniqueFields = useMemo(
    () =>
      [...new Set(data.recommendations.map((r) => r.field).filter(Boolean))] as string[],
    [data.recommendations]
  )
  const uniqueCountries = useMemo(
    () =>
      [...new Set(data.recommendations.map((r) => r.country?.name).filter(Boolean))] as string[],
    [data.recommendations]
  )

  const filtered = useMemo(() => {
    const all = data.recommendations.filter((c) => {
      if (filterLevel !== "all" && c.level !== filterLevel) return false
      if (filterField !== "all" && c.field !== filterField) return false
      if (filterCountry !== "all" && c.country?.name !== filterCountry) return false
      if (filterEligibility !== "all" && c.eligibilityStatus !== filterEligibility) return false
      return true
    })
    // Guests see only the first GUEST_PREVIEW_LIMIT results
    return isGuest ? all.slice(0, GUEST_PREVIEW_LIMIT) : all
  }, [data.recommendations, filterLevel, filterField, filterCountry, filterEligibility, isGuest])

  const a = data.answers
  const profileRows: { label: string; value: string }[] = [
    { label: "Background", value: a.academicBackground ? (ACADEMIC_BACKGROUNDS.find((b) => b.id === a.academicBackground)?.label || a.academicBackground) : "—" },
    { label: "Degree", value: a.degree || "—" },
    { label: "Specialization", value: a.specialization || "—" },
    { label: "Stream", value: a.stream + (a.streamSubcategory ? ` (${a.streamSubcategory})` : "") || "—" },
    { label: "Subjects", value: a.favoriteSubjects.join(", ") || "—" },
    { label: "Current Skills", value: a.skills.join(", ") || "—" },
    { label: "Desired Skills", value: (a.desiredSkills || []).join(", ") || "—" },
    { label: "Career Fields", value: (a.careerFields || []).join(", ") || "—" },
    { label: "Interests", value: a.interests.join(", ") || "—" },
    { label: "Budget", value: BUDGETS.find((b) => b.value === a.budget)?.label || "No preference" },
    { label: "Duration", value: DURATIONS.find((d) => d.value === a.preferredDuration)?.label || "No preference" },
    { label: "Career Goals", value: a.careerGoals.join(", ") || "—" },
    { label: "Mode", value: a.mode === "any" ? "No preference" : a.mode || "—" },
  ]

  return (
    <div className="space-y-6">
      {/* Summary header */}
      <Card className="rounded-2xl border-primary/30 bg-primary/5">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
              <TrendingUp className="h-3.5 w-3.5" />
              Top matches
            </div>
            <h2 className="mt-1 text-xl font-bold">
              Your Top {data.recommendations.length} Recommendations
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.totalCoursesScanned} courses scanned ·{" "}
              {data.totalCareersConsidered} careers linked ·{" "}
              {data.totalCareerPaths || 0} career paths ·{" "}
              {data.totalEmergingCareers} emerging careers
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Generated {generatedAt}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowProfile((s) => !s)}>
              <Info className="mr-1 h-3.5 w-3.5" /> {showProfile ? "Hide" : "Show"} Profile
            </Button>
            <Button variant="outline" size="sm" onClick={onEditAnswers}>
              <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Edit Answers
            </Button>
            <Button variant="outline" size="sm" onClick={onStartOver}>
              <RotateCcw className="mr-1 h-3.5 w-3.5" /> Start Over
            </Button>
            <Button size="sm" onClick={onPrint} disabled={data.recommendations.length === 0}>
              <Download className="mr-1 h-3.5 w-3.5" /> Download Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Student profile summary (collapsible) */}
      {showProfile && (
        <Card className="rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Compass className="h-4 w-4 text-primary" /> Your Assessment Profile
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {profileRows.map((r) => (
                <div key={r.label} className="border-b border-dashed py-1.5 text-sm">
                  <span className="font-medium text-muted-foreground">{r.label}: </span>
                  <span className="text-foreground">{r.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Career Path Recommendations (multidisciplinary engine) — guests don't see this */}
      {!isGuest && data.careerPaths && data.careerPaths.length > 0 && (
        <Card className="rounded-2xl border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Route className="h-4 w-4 text-primary" /> Your Career Path Recommendations
            </CardTitle>
            <CardDescription className="text-xs">
              {data.careerPaths.length} personalized career paths based on your academic background, skills, and career fields — with roadmaps, skill gaps, and emerging opportunities.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.careerPaths.slice(0, 4).map((path, idx) => (
              <details key={path.career.id} className="group rounded-lg border" open={idx === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      path.career.isEmerging ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                    )}>
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold truncate">{path.career.name}</span>
                        {path.career.isEmerging && (
                          <Badge variant="outline" className="shrink-0 border-primary/30 text-[9px] text-primary">Emerging</Badge>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground">{path.career.category}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-primary">{path.relevance}%</span>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-90" />
                  </div>
                </summary>
                <div className="space-y-3 p-3 pt-0">
                  {/* Reasons */}
                  {path.reasons.length > 0 && (
                    <div className="space-y-1">
                      {path.reasons.map((r, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-xs text-foreground/80">
                          <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                          <span>{r}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Skills matched + gap */}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Skills you have</div>
                      <div className="flex flex-wrap gap-1">
                        {path.matchedSkills.length > 0 ? path.matchedSkills.map((s) => (
                          <span key={s} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">{s}</span>
                        )) : <span className="text-[10px] text-muted-foreground">—</span>}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Skills to develop</div>
                      <div className="flex flex-wrap gap-1">
                        {path.skillsGap.length > 0 ? path.skillsGap.map((s) => (
                          <span key={s} className="rounded border border-amber-500/20 bg-amber-500/5 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">{s}</span>
                        )) : <span className="text-[10px] text-muted-foreground">—</span>}
                      </div>
                    </div>
                  </div>
                  {/* Roadmap */}
                  <div>
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Learning Roadmap</div>
                    <div className="flex flex-wrap items-center gap-1">
                      {path.roadmap.map((stage, i) => (
                        <div key={i} className="flex items-center gap-1">
                          <span className="rounded-lg border bg-card px-2 py-1 text-[10px]">
                            <span className="font-semibold text-primary">{stage.stage}</span>
                            <span className="ml-1 text-muted-foreground">{stage.skills.slice(2, 5).join(", ")}</span>
                          </span>
                          {i < path.roadmap.length - 1 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
                        </div>
                      ))}
                    </div>
                  </div>
                  {/* Specializations + emerging */}
                  {(path.specializations.length > 0 || path.emergingOpportunities.length > 0) && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {path.specializations.length > 0 && (
                        <div>
                          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Specializations</div>
                          <div className="flex flex-wrap gap-1">
                            {path.specializations.map((s) => (
                              <span key={s} className="rounded-md border px-1.5 py-0.5 text-[10px]">{s}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {path.emergingOpportunities.length > 0 && (
                        <div>
                          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-primary">Emerging Opportunities</div>
                          <div className="flex flex-wrap gap-1">
                            {path.emergingOpportunities.map((s) => (
                              <span key={s} className="rounded-md bg-primary/5 px-1.5 py-0.5 text-[10px] font-medium text-primary">{s}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </details>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Filter bar (Part 12) — hidden for guests */}
      {!isGuest && data.recommendations.length > 0 && (
        <Card className="rounded-xl">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <ListChecks className="h-3.5 w-3.5" /> Filters
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Select value={filterLevel} onValueChange={setFilterLevel}>
                <SelectTrigger className="h-8 w-[130px] text-xs" aria-label="Course type">
                  <SelectValue placeholder="Course type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All levels</SelectItem>
                  <SelectItem value="UG">Undergraduate</SelectItem>
                  <SelectItem value="PG">Postgraduate</SelectItem>
                  <SelectItem value="DIPLOMA">Diploma</SelectItem>
                  <SelectItem value="DOCTORAL">Doctoral</SelectItem>
                  <SelectItem value="PROFESSIONAL">Professional</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterField} onValueChange={setFilterField}>
                <SelectTrigger className="h-8 w-[140px] text-xs" aria-label="Career category">
                  <SelectValue placeholder="Field" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All fields</SelectItem>
                  {uniqueFields.map((f) => (
                    <SelectItem key={f} value={f}>{f}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterCountry} onValueChange={setFilterCountry}>
                <SelectTrigger className="h-8 w-[130px] text-xs" aria-label="Institution country">
                  <SelectValue placeholder="Country" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All countries</SelectItem>
                  {uniqueCountries.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterEligibility} onValueChange={setFilterEligibility}>
                <SelectTrigger className="h-8 w-[130px] text-xs" aria-label="Eligibility">
                  <SelectValue placeholder="Eligibility" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="eligible">Eligible</SelectItem>
                  <SelectItem value="needs-prerequisite">Needs prerequisite</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(filterLevel !== "all" || filterField !== "all" || filterCountry !== "all" || filterEligibility !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  setFilterLevel("all")
                  setFilterField("all")
                  setFilterCountry("all")
                  setFilterEligibility("all")
                }}
              >
                <X className="mr-1 h-3 w-3" /> Clear
              </Button>
            )}
            <span className="ml-auto text-xs text-muted-foreground">
              Showing {filtered.length} of {data.recommendations.length}
            </span>
          </CardContent>
        </Card>
      )}

      {/* Empty results fallback */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/30 px-6 py-20 text-center">
          <Lightbulb className="h-10 w-10 text-muted-foreground" />
          <h3 className="mt-3 text-lg font-semibold">
            {data.recommendations.length === 0
              ? "No strong matches found"
              : "No courses match your filters"}
          </h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {data.recommendations.length === 0
              ? "Try broadening your interests, adjusting your budget, or selecting \"No preference\" for duration/mode."
              : "Try adjusting or clearing the filters above."}
          </p>
          <Button className="mt-4" variant="outline" onClick={onEditAnswers}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Edit Answers
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course, idx) => (
            <motion.div
              key={course.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.4) }}
            >
              <CourseResultCard
                course={course}
                saved={savedIds.has(course.id)}
                inCompare={compareIds.includes(course.id)}
                onToggleSave={() => onToggleSave(course)}
                onToggleCompare={() => onToggleCompare(course)}
                onView={() => onSetViewingCourse(course)}
              />
            </motion.div>
          ))}
        </div>
      )}

      {/* Guest signup prompt — shown after limited preview results */}
      {isGuest && filtered.length > 0 && (
        <Card className="mt-6 border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-base">
                Discover More Courses with EduCompass
              </h3>
              <p className="mt-1 text-sm text-muted-foreground max-w-md">
                You&apos;re seeing {filtered.length} of {data.recommendations.length} recommendations.
                Create your free account to unlock detailed course recommendations tailored to your
                academic background, skills, and career goals.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={showPrompt}>
                <Sparkles className="mr-1 h-4 w-4" /> Create Free Account
              </Button>
              <Button variant="outline" onClick={showPrompt}>
                Log In
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      <SignupPromptModal
        open={signupOpen}
        onClose={closePrompt}
        onCreateAccount={createAccount}
        onLogin={login}
      />
    </div>
  )
}

// ---- Tab 2: Simple search result card -------------------------------------

/**
 * Conversational search result card — shows the compatibility score,
 * eligibility status, why-it-matches explanations, linked careers and
 * actions (view details, save, compare).
 */
function SearchCourseCard({
  course,
  saved,
  inCompare,
  onToggleSave,
  onToggleCompare,
  onView,
}: {
  course: SearchCourseResult
  saved: boolean
  inCompare: boolean
  onToggleSave: () => void
  onToggleCompare: () => void
  onView: () => void
}) {
  return (
    <Card
      className={cn(
        "flex h-full flex-col rounded-2xl border-2 transition-shadow hover:shadow-md",
        scoreBorderClass(course.score)
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">
              {LEVEL_LABELS[course.level] || course.level}
            </Badge>
            {course.field && <Badge variant="outline">{course.field}</Badge>}
            {course.country && (
              <Badge variant="outline" className="gap-1">
                <MapPin className="h-3 w-3" />
                {course.country.name}
              </Badge>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-center">
            <span className="text-lg font-bold leading-none text-primary">
              {course.score}%
            </span>
            <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
              match
            </span>
          </div>
        </div>
        <CardTitle className="mt-2 line-clamp-2 text-base leading-snug">
          {course.title}
        </CardTitle>
        <div className="mt-1">
          {course.eligibilityStatus === "eligible" ? (
            <Badge
              variant="outline"
              className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            >
              <Check className="h-3 w-3" /> Eligible for you
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            >
              <Info className="h-3 w-3" /> Additional qualification needed
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        {/* Why this course matches */}
        {course.reasons.length > 0 && (
          <ul className="space-y-1">
            {course.reasons.slice(0, 2).map((r, i) => (
              <li
                key={i}
                className="flex items-start gap-1.5 text-xs text-foreground/80"
              >
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        )}
        {course.eligibilityNote && (
          <p className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-2 text-[11px] leading-snug text-amber-700 dark:text-amber-300">
            {course.eligibilityNote}
          </p>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {course.duration && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {course.duration}
            </span>
          )}
          {course.mode && (
            <span className="inline-flex items-center gap-1">
              <GraduationCap className="h-3.5 w-3.5" />
              {course.mode}
            </span>
          )}
          {course.avgFees && (
            <span className="inline-flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5" />
              {course.avgFees}
            </span>
          )}
        </div>
        {course.eligibility && (
          <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
            <span className="font-medium">Eligibility:</span> {course.eligibility}
          </p>
        )}
        {/* Careers after this course (two-way mapping) */}
        {course.linkedCareers.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t pt-2.5">
            {course.linkedCareers.slice(0, 3).map((lc) => (
              <Badge
                key={lc.career.id}
                variant="outline"
                className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-300"
              >
                <Briefcase className="h-3 w-3" />
                {lc.career.name}
              </Badge>
            ))}
          </div>
        )}
        {course.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {course.skills.slice(0, 3).map((s, i) => (
              <span
                key={i}
                className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
              >
                {s}
              </span>
            ))}
            {course.skills.length > 3 && (
              <span className="text-[10px] text-muted-foreground">
                +{course.skills.length - 3} more
              </span>
            )}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between border-t pt-3">
          <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs text-muted-foreground">
            <Checkbox checked={inCompare} onCheckedChange={onToggleCompare} />
            Compare
          </label>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={onToggleSave}
              aria-label={saved ? "Unsave course" : "Save course"}
              aria-pressed={saved}
            >
              {saved ? (
                <BookmarkCheck className="h-4 w-4 text-primary" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
            </Button>
            <Button size="sm" variant="outline" onClick={onView}>
              View details
              <ChevronRight className="ml-0.5 h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ---- Tab 3: Compare table -------------------------------------------------

function CompareTable({
  courses,
  loading,
  onRemove,
}: {
  courses: Course[]
  loading: boolean
  onRemove: (id: string) => void
}) {
  const rows: {
    label: string
    icon: React.ReactNode
    render: (c: Course) => React.ReactNode
  }[] = [
    {
      label: "Level",
      icon: <GraduationCap className="h-3.5 w-3.5" />,
      render: (c) => LEVEL_LABELS[c.level] || c.level,
    },
    {
      label: "Field",
      icon: <Layers className="h-3.5 w-3.5" />,
      render: (c) => c.field || "—",
    },
    {
      label: "Duration",
      icon: <Clock className="h-3.5 w-3.5" />,
      render: (c) => c.duration || "—",
    },
    {
      label: "Mode",
      icon: <GraduationCap className="h-3.5 w-3.5" />,
      render: (c) => c.mode || "—",
    },
    {
      label: "Avg Fees",
      icon: <Wallet className="h-3.5 w-3.5" />,
      render: (c) => c.avgFees || "—",
    },
    {
      label: "Eligibility",
      icon: <FileText className="h-3.5 w-3.5" />,
      render: (c) => (
        <span className="text-xs leading-relaxed">{c.eligibility || "—"}</span>
      ),
    },
    {
      label: "Skills",
      icon: <Wrench className="h-3.5 w-3.5" />,
      render: (c) =>
        c.skills.length === 0 ? (
          "—"
        ) : (
          <div className="flex flex-wrap gap-1">
            {c.skills.map((s, i) => (
              <span
                key={i}
                className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
              >
                {s}
              </span>
            ))}
          </div>
        ),
    },
    {
      label: "Career Prospects",
      icon: <Briefcase className="h-3.5 w-3.5" />,
      render: (c) =>
        c.careerProspects.length === 0 ? (
          "—"
        ) : (
          <div className="flex flex-wrap gap-1">
            {c.careerProspects.map((p, i) => (
              <span
                key={i}
                className="rounded-md border border-primary/20 bg-primary/5 px-1.5 py-0.5 text-[10px] font-medium text-foreground/80"
              >
                {p}
              </span>
            ))}
          </div>
        ),
    },
    {
      label: "Certifications",
      icon: <Award className="h-3.5 w-3.5" />,
      render: (c) =>
        c.certifications.length === 0 ? (
          "—"
        ) : (
          <div className="flex flex-wrap gap-1">
            {c.certifications.map((c2, i) => (
              <span
                key={i}
                className="rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300"
              >
                {c2}
              </span>
            ))}
          </div>
        ),
    },
    {
      label: "Syllabus count",
      icon: <ListChecks className="h-3.5 w-3.5" />,
      render: (c) => `${c.syllabus.length} topic${c.syllabus.length === 1 ? "" : "s"}`,
    },
    {
      label: "Country",
      icon: <MapPin className="h-3.5 w-3.5" />,
      render: (c) => c.country?.name || "—",
    },
  ]

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <GitCompare className="h-5 w-5 text-primary" />
          Comparing {courses.length} course{courses.length === 1 ? "" : "s"}
        </CardTitle>
        <CardDescription>
          Side-by-side comparison of {courses.length === 2 ? "both" : "all"}{" "}
          selected programs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <ScrollArea className="w-full overflow-x-auto pb-4">
            <div className="min-w-[720px]">
              <table className="w-full table-fixed border-collapse">
                <thead>
                  <tr>
                    <th className="w-40 border-b border-border p-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Attribute
                    </th>
                    {courses.map((c) => (
                      <th
                        key={c.id}
                        className="border-b border-l border-border p-3 text-left align-top"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="mb-1 flex flex-wrap items-center gap-1">
                              <Badge variant="secondary">
                                {LEVEL_LABELS[c.level] || c.level}
                              </Badge>
                            </div>
                            <p className="line-clamp-2 text-sm font-semibold leading-snug">
                              {c.title}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="shrink-0 px-1.5"
                            onClick={() => onRemove(c.id)}
                            aria-label={`Remove ${c.title} from comparison`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <td className="border-b border-border p-3 align-top text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          {row.icon}
                          {row.label}
                        </span>
                      </td>
                      {courses.map((c) => (
                        <td
                          key={c.id}
                          className="border-b border-l border-border p-3 align-top text-sm"
                        >
                          {row.render(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}

// ---- Tab 4: Career Pathways explorer --------------------------------------

function PathwayCourseSkeleton() {
  return (
    <Card className="rounded-2xl">
      <CardContent className="space-y-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-12 w-12 rounded-full" />
        </div>
        <Skeleton className="h-3 w-2/3" />
      </CardContent>
    </Card>
  )
}

function PathwayCourseCard({
  link,
  inCompare,
  onToggleCompare,
}: {
  link: PathwayCourseLink
  inCompare: boolean
  onToggleCompare: () => void
}) {
  return (
    <Card className="flex h-full flex-col rounded-2xl transition-all hover:shadow-sm">
      <CardContent className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary">
                {LEVEL_LABELS[link.course.level] || link.course.level}
              </Badge>
              {link.course.field && (
                <Badge variant="outline">{link.course.field}</Badge>
              )}
            </div>
            <h4 className="text-sm font-semibold leading-snug">
              {link.course.title}
            </h4>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {link.course.duration && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {link.course.duration}
                </span>
              )}
              {link.course.avgFees && (
                <span className="inline-flex items-center gap-1">
                  <Wallet className="h-3.5 w-3.5" />
                  {link.course.avgFees}
                </span>
              )}
            </div>
          </div>
          <ScoreCircle score={link.relevance} size={48} />
        </div>

        <p className="text-xs text-muted-foreground">{link.reason}</p>

        {link.pathwayNote && (
          <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{link.pathwayNote}</span>
          </div>
        )}

        <div className="mt-auto flex justify-end border-t pt-3">
          <Button
            size="sm"
            variant={inCompare ? "secondary" : "outline"}
            onClick={onToggleCompare}
          >
            <GitCompare className="mr-1 h-3.5 w-3.5" />
            {inCompare ? "Added to Compare" : "Compare"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function CareerPathwaysPanel({
  compareIds,
  onToggleCompare,
}: {
  compareIds: string[]
  onToggleCompare: (course: ScoredCourse | Course) => void
}) {
  const [searchText, setSearchText] = useState("")
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)

  // Career library (149 records — arrays are pre-parsed by the API).
  const { data: careers = [], isLoading: careersLoading } =
    useQuery<PathwayCareer[]>({
      queryKey: ["pathways-careers"],
      queryFn: async () => {
        const r = await fetch("/api/careers?limit=300")
        if (!r.ok) throw new Error("Failed to load careers")
        return r.json()
      },
    })

  // Courses that lead to the selected career (fires once a career is picked).
  const { data: mapping, isLoading: mappingLoading } =
    useQuery<PathwayCoursesResponse>({
      queryKey: ["pathway-courses", selectedSlug],
      queryFn: async () => {
        const r = await fetch(
          `/api/mapping/courses?careerSlug=${encodeURIComponent(
            selectedSlug ?? ""
          )}&limit=10`
        )
        if (!r.ok) throw new Error("Failed to load courses for this career")
        return r.json()
      },
      enabled: !!selectedSlug,
    })

  // Filter-as-you-type on career name and category.
  const filteredCareers = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    if (!q) return careers
    return careers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    )
  }, [careers, searchText])

  const selectedCareer = useMemo(
    () => careers.find((c) => c.slug === selectedSlug) ?? null,
    [careers, selectedSlug]
  )

  const handleSelectCareer = (career: PathwayCareer) => {
    setSelectedSlug(career.slug)
    setSearchText(career.name)
    setDropdownOpen(false)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Left — career selector + selected career card */}
      <div className="space-y-4 lg:col-span-2">
        <Card className="rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Route className="h-5 w-5 text-primary" />
              Explore a Career
            </CardTitle>
            <CardDescription>
              {careersLoading
                ? "Loading the career library…"
                : `Search ${careers.length} careers and see the courses that lead there.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value)
                  setDropdownOpen(true)
                }}
                onFocus={() => setDropdownOpen(true)}
                onBlur={() => setDropdownOpen(false)}
                placeholder="Type to search careers… e.g. Data Scientist"
                className="pl-9"
                aria-label="Search careers"
              />
              {searchText && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setSearchText("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label="Clear career search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {dropdownOpen && (
                <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border bg-popover p-1 shadow-lg">
                  {careersLoading ? (
                    <div className="space-y-2 p-2">
                      <Skeleton className="h-9 w-full" />
                      <Skeleton className="h-9 w-full" />
                      <Skeleton className="h-9 w-full" />
                    </div>
                  ) : filteredCareers.length === 0 ? (
                    <p className="p-3 text-center text-xs text-muted-foreground">
                      No careers match &quot;{searchText}&quot;
                    </p>
                  ) : (
                    filteredCareers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelectCareer(c)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
                          c.slug === selectedSlug &&
                            "bg-primary/10 text-primary"
                        )}
                      >
                        <span className="truncate font-medium">{c.name}</span>
                        <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          {c.category}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {selectedCareer ? (
          <Card className="rounded-2xl border-primary/40 bg-primary/5">
            <CardHeader className="pb-2">
              <Badge
                variant="secondary"
                className="w-fit bg-primary/10 text-primary"
              >
                {selectedCareer.category}
              </Badge>
              <CardTitle className="text-lg leading-snug">
                {selectedCareer.name}
              </CardTitle>
              {selectedCareer.summary && (
                <CardDescription className="line-clamp-3">
                  {selectedCareer.summary}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedCareer.avgSalary && (
                <div className="flex items-start gap-1.5 rounded-lg border bg-card p-2.5 text-xs text-foreground/90">
                  <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{selectedCareer.avgSalary}</span>
                </div>
              )}
              {selectedCareer.outlook && (
                <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="line-clamp-3">
                    {selectedCareer.outlook}
                  </span>
                </div>
              )}
              {selectedCareer.careerPath.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Route className="h-3 w-3" /> Career path
                  </div>
                  <div className="space-y-1.5">
                    {selectedCareer.careerPath.map((s, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 rounded-lg border bg-card p-2"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold leading-snug">
                            {s.role || s.stage}
                          </p>
                          <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                            {s.stage}
                            {s.salaryRange ? ` · ${s.salaryRange}` : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {selectedCareer.keySkills.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Wrench className="h-3 w-3" /> Key skills
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCareer.keySkills.slice(0, 8).map((s, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/30 px-6 py-12 text-center">
            <Route className="h-8 w-8 text-muted-foreground" />
            <h3 className="mt-3 text-sm font-semibold">No career selected</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Search above and pick a career to see its pathway.
            </p>
          </div>
        )}
      </div>

      {/* Right — courses that lead to the selected career */}
      <div className="lg:col-span-3">
        {selectedCareer ? (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <GraduationCap className="h-4 w-4 text-primary" />
                Courses that lead to {selectedCareer.name}
              </h3>
              {mapping && (
                <Badge variant="outline" className="shrink-0">
                  Top {mapping.courses.length} of{" "}
                  {mapping.totalCoursesConsidered} courses
                </Badge>
              )}
            </div>
            {mappingLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <PathwayCourseSkeleton key={i} />
                ))}
              </div>
            ) : !mapping || mapping.courses.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/30 px-6 py-16 text-center">
                <Lightbulb className="h-10 w-10 text-muted-foreground" />
                <h3 className="mt-3 text-lg font-semibold">
                  No courses mapped yet
                </h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  We couldn&apos;t find courses that lead to{" "}
                  {selectedCareer.name}. Try a closely related career.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {mapping.courses.map((p, idx) => (
                  <motion.div
                    key={p.course.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.25,
                      delay: Math.min(idx * 0.04, 0.3),
                    }}
                  >
                    <PathwayCourseCard
                      link={p}
                      inCompare={compareIds.includes(p.course.id)}
                      onToggleCompare={() =>
                        onToggleCompare(pathwayCourseToCourse(p))
                      }
                    />
                  </motion.div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/30 px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Route className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">
              Pick a career to explore pathways
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Choose any career from the library to see the courses that can
              get you there — with relevance scores and pathway notes.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
