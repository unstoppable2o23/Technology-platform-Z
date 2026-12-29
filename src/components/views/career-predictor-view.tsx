"use client"

/**
 * Future Career Predictor — CareerPredictorView
 * ---------------------------------------------
 * Four-tab experience for the EduCompass "Future Career Predictor":
 *   1. Predict Your Career — input form + top-6 prediction cards
 *      (scored across the FULL Career Library — 149 careers)
 *   2. Career Roadmaps    — roadmaps for your predicted careers + a browsable
 *                           accordion of every career in the library
 *   3. Compare Careers    — searchable picker over all careers (max 4,
 *                           sessionStorage persisted)
 *   4. Explore            — Career Explorer: search/filter the full library,
 *                           detail dialog with linked courses
 *
 * Plus a print-friendly PDF report via window.print().
 *
 * The matching engine lives in POST /api/careers/predict (rule-based scoring
 * against every career in the Career Library, joined to the course catalog).
 */

import * as React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import { useStudentProfile } from "@/hooks/use-student-profile"
import {
  Activity,
  Apple,
  ArrowRight,
  ArrowUpRight,
  Atom,
  Award,
  BarChart3,
  BookOpen,
  BedDouble,
  Bird,
  Bot,
  Boxes,
  Brain,
  BrainCog,
  Briefcase,
  Bug,
  Building,
  Building2,
  Calculator,
  Camera,
  ChefHat,
  CheckCircle,
  CheckCircle2,
  ClipboardList,
  Cloud,
  CloudRain,
  Cog,
  Code2,
  Coffee,
  Compass,
  Cpu,
  Database,
  Dna,
  Drama,
  Dumbbell,
  Ear,
  Eye,
  FileBadge,
  FileHeart,
  FileText,
  Film,
  FlaskConical,
  Gamepad2,
  Glasses,
  GitBranch,
  GitMerge,
  GraduationCap,
  Hand,
  Handshake,
  HardHat,
  HeartPulse,
  Info,
  KanbanSquare,
  Landmark,
  Languages,
  Layers,
  Leaf,
  Library,
  Lightbulb,
  LineChart,
  Loader2,
  Map as MapIcon,
  Megaphone,
  Medal,
  MessageSquareCode,
  Microscope,
  Milk,
  MonitorSmartphone,
  Network,
  Newspaper,
  Package,
  Package2,
  Palette,
  PartyPopper,
  PawPrint,
  PenLine,
  PenTool,
  Pill,
  Plane,
  Plus,
  RadioTower,
  Rocket,
  ScanLine,
  School,
  Search,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Ship,
  ShoppingBag,
  Smile,
  Smartphone,
  Sparkles,
  Sprout,
  Sun,
  Tag,
  Target,
  TestTube,
  Trees,
  TrendingUp,
  Trophy,
  Truck,
  Video,
  Volume2,
  Wallet,
  Wheat,
  Wind,
  Wifi,
  Workflow,
  X,
  XCircle,
  Zap,
  type LucideIcon,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  CircleDot,
  Download,
  Stethoscope,
  Scale,
  Users,
  Sofa,
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import { cn } from "@/lib/utils"
import { useIsGuest, useSignupPrompt, GUEST_PREVIEW_LIMIT } from "@/lib/guest-access"
import { SignupPromptModal } from "@/components/signup-prompt-modal"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// ---------------------------------------------------------------------------
// Static option data
// ---------------------------------------------------------------------------

const EDUCATION_OPTIONS = ["10th", "12th", "UG", "PG", "Working"] as const
const STREAM_OPTIONS = [
  "Science",
  "Commerce",
  "Arts/Humanities",
  "Engineering",
  "Medicine",
  "Other",
] as const
const SUBJECT_OPTIONS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
  "Economics",
  "English",
] as const
const SKILL_OPTIONS = [
  "Python",
  "Programming",
  "Problem Solving",
  "Analytical Thinking",
  "Data Analysis",
  "Design",
  "Research",
  "Mathematics",
  "Logic",
  "Attention to Detail",
  "Creativity",
] as const
const INTEREST_OPTIONS = [
  "AI and Advanced Computing",
  "Cybersecurity and Cloud Technology",
  "Robotics and Engineering",
  "Healthcare and Biotechnology",
  "Green Energy and Sustainability",
  "Finance and Business Technology",
  "Creative Technology and Digital Media",
  "Engineering",
  "Computer Science",
  "Sciences",
] as const
const GOAL_SUGGESTIONS = [
  "Software Engineer",
  "Data Scientist",
  "AI Engineer",
  "Doctor",
  "Researcher",
  "Entrepreneur",
  "Designer",
  "Analyst",
  "Engineer",
  "Scientist",
] as const

// How many predictions to request + max careers in the compare set
const PREDICT_LIMIT = 6
const MAX_COMPARE = 4

// Lucide icon name → component mapping (career records ship string keys)
const CAREER_ICONS: Record<string, LucideIcon> = {
  Activity,
  Apple,
  Atom,
  BarChart3,
  BedDouble,
  Bird,
  Bot,
  Boxes,
  Brain,
  BrainCog,
  Briefcase,
  Bug,
  Building,
  Calculator,
  Camera,
  CheckCircle,
  ChefHat,
  ClipboardList,
  Cloud,
  CloudRain,
  Cog,
  Code2,
  Coffee,
  Compass,
  Cpu,
  Database,
  Dna,
  Drama,
  Dumbbell,
  Ear,
  Eye,
  FileBadge,
  FileHeart,
  FileText,
  Film,
  FlaskConical,
  Gamepad2,
  Glasses,
  GitBranch,
  GitMerge,
  GraduationCap,
  Hand,
  Handshake,
  HardHat,
  HeartPulse,
  Landmark,
  Languages,
  Layers,
  Leaf,
  Library,
  Lightbulb,
  LineChart,
  MapIcon,
  Megaphone,
  Medal,
  MessageSquareCode,
  Microscope,
  Milk,
  MonitorSmartphone,
  Network,
  Newspaper,
  Package,
  Package2,
  Palette,
  PartyPopper,
  PawPrint,
  PenLine,
  PenTool,
  Pill,
  Plane,
  RadioTower,
  Rocket,
  ScanLine,
  School,
  Search,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Ship,
  ShoppingBag,
  Smile,
  Smartphone,
  Sparkles,
  Sprout,
  Sun,
  Scale,
  Stethoscope,
  Tag,
  Target,
  TestTube,
  Trees,
  TrendingUp,
  Trophy,
  Truck,
  Video,
  Volume2,
  Wallet,
  Wheat,
  Wind,
  Wifi,
  Workflow,
  Zap,
  Users,
  Sofa,
}

function getCareerIcon(name: string | null | undefined): LucideIcon {
  return (name && CAREER_ICONS[name]) || Briefcase
}

/**
 * Render a career's Lucide icon by name. We use React.createElement instead
 * of JSX so that no component reference is created and assigned to a
 * capitalized local variable during render — this keeps the
 * `react-hooks/static-components` lint rule happy.
 */
function CareerIcon({
  name,
  className,
}: {
  name: string | null | undefined
  className?: string
}) {
  return React.createElement(getCareerIcon(name), { className })
}

// sessionStorage keys
const COMPARE_KEY = "educompass:career-predictor:compare"
const SAVED_KEY = "educompass:career-predictor:saved"

// ---------------------------------------------------------------------------
// Types — matching the /api/careers/predict + /api/careers contracts
// ---------------------------------------------------------------------------

type PredictionInput = {
  currentEducation: string
  stream: string
  subjects: string[]
  skills: string[]
  interests: string[]
  careerGoals: string[]
  limit?: number
}

type DbCareerPathStage = {
  stage: string
  role?: string
  title?: string
  description?: string
  salaryRange?: string
  salary?: string
}

type DbCareer = {
  id: string
  name: string
  slug: string
  category: string
  icon: string | null
  summary: string
  description: string
  workNature: string
  keySkills: string[]
  educationPath: string[]
  careerPath: DbCareerPathStage[]
  avgSalary: string | null
  outlook: string | null
  relatedFields: string[]
  relatedExams: string[]
  pros: string[]
  cons: string[]
  isPublished: boolean
}

type JobOpportunity = {
  role: string
  sector: string
  demand: "High" | "Very High" | "Growing"
}

type ProfileProgressionStage = {
  stage: string
  title: string
  salaryRange: string
  description: string
}

type EmergingProfile = {
  slug: string
  title: string
  icon: string
  overview: string
  requiredQualifications: string[]
  skills: string[]
  certifications: string[]
  jobOpportunities: JobOpportunity[]
  careerProgression: ProfileProgressionStage[]
  salaryRange: { entry: string; mid: string; senior: string; source: string }
  industryTrends: string[]
}

type RecommendedCourse = {
  id: string
  title: string
  level: string
  field: string | null
  duration: string | null
  avgFees: string | null
  skills: string[]
  relevance: number
  reason: string
  pathwayNote?: string
}

type ScoreBreakdown = { dimension: string; score: number; max: number }

type Prediction = {
  career: DbCareer
  score: number
  reasons: string[]
  breakdown: ScoreBreakdown[]
  isEmerging: boolean
  profile?: EmergingProfile
  recommendedCourses: RecommendedCourse[]
}

type PredictResponse = {
  predictions: Prediction[]
  input: PredictionInput
  meta: { careersConsidered: number; coursesConsidered: number; emergingConsidered: number }
}

type MappedCourse = {
  course: {
    id: string
    title: string
    level: string
    field: string | null
    duration: string | null
    avgFees: string | null
  }
  relevance: number
  reason: string
  pathwayNote?: string
}

type CareerCoursesResponse = {
  career: { id: string; name: string; slug: string; category: string }
  courses: MappedCourse[]
  totalCoursesConsidered: number
}

// ---------------------------------------------------------------------------
// Emerging-career detection (client-side heuristic for library records)
// ---------------------------------------------------------------------------

const EMERGING_KEYWORDS: RegExp[] = [
  /\bai\b/i,
  /artificial intelligence/i,
  /machine learning/i,
  /data scien/i,
  /data engin/i,
  /cyber/i,
  /cloud/i,
  /blockchain/i,
  /robot/i,
  /automation/i,
  /drone/i,
  /iot|internet of things/i,
  /quantum/i,
  /nanotech/i,
  /semiconductor|vlsi/i,
  /electric vehicle|\bev\b/i,
  /battery|hydrogen/i,
  /renewable|sustainab|esg|climate|circular/i,
  /space tech|satellite/i,
  /genom|bioinformat|biotech/i,
  /health informatics|telemedicine|digital therapeutics/i,
  /\bxr\b|\bvr\b|metaverse/i,
  /agri-tech|agritech/i,
  /fintech|insurtech/i,
  /prompt|generative|llm/i,
  /creator economy|digital marketing|performance marketing|growth marketing|social media/i,
  /devops/i,
]

function isEmergingCareer(career: DbCareer): boolean {
  const haystack = `${career.name} ${career.category} ${career.summary}`
  return EMERGING_KEYWORDS.some((re) => re.test(haystack))
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function scoreColor(score: number): { stroke: string; text: string; bg: string } {
  if (score >= 70) {
    return {
      stroke: "var(--chart-1)", // emerald
      text: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    }
  }
  if (score >= 40) {
    return {
      stroke: "var(--chart-3)", // amber
      text: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    }
  }
  return {
    stroke: "var(--chart-4)", // coral rose
    text: "text-rose-600 dark:text-rose-400",
    bg: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  }
}

function relevanceColor(relevance: number): string {
  if (relevance >= 75) return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
  if (relevance >= 50) return "bg-amber-500/15 text-amber-700 dark:text-amber-300"
  return "bg-rose-500/10 text-rose-700 dark:text-rose-300"
}

function demandBadge(demand: JobOpportunity["demand"]) {
  if (demand === "Very High") {
    return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Very High</Badge>
  }
  if (demand === "High") {
    return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300">High</Badge>
  }
  return <Badge variant="outline">Growing</Badge>
}

function readSessionSet(key: string): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

function writeSessionSet(key: string, ids: string[]) {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(key, JSON.stringify(ids))
  } catch {
    /* ignore quota errors */
  }
}

// ---------------------------------------------------------------------------
// Circular compatibility score (SVG)
// ---------------------------------------------------------------------------

function CircleScore({ score, size = 92 }: { score: number; size?: number }) {
  const stroke = 8
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const pct = Math.max(0, Math.min(100, score))
  const offset = circumference - (pct / 100) * circumference
  const colors = scoreColor(score)

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`Compatibility score ${score} out of 100`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={stroke}
          opacity={0.4}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      </svg>
      <div className={cn("absolute inset-0 flex flex-col items-center justify-center")}>
        <span className={cn("text-xl font-bold tabular-nums", colors.text)}>{score}</span>
        <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          match
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Chip selectors
// ---------------------------------------------------------------------------

function SingleChipGroup({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly string[]
  value: string
  onChange: (v: string) => void
  ariaLabel: string
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = value === opt
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground",
            )}
          >
            {opt}
          </button>
        )
      })}
    </div>
  )
}

function MultiChipGroup({
  options,
  values,
  onToggle,
  ariaLabel,
}: {
  options: readonly string[]
  values: string[]
  onToggle: (v: string) => void
  ariaLabel: string
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = values.includes(opt)
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(opt)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-all",
              active
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground",
            )}
          >
            {opt}
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Career Goals — multi-select with input + suggestion chips
// ---------------------------------------------------------------------------

function GoalInput({
  goals,
  onAdd,
  onRemove,
}: {
  goals: string[]
  onAdd: (g: string) => void
  onRemove: (g: string) => void
}) {
  const [draft, setDraft] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)

  const submit = () => {
    const v = draft.trim()
    if (!v) return
    if (goals.some((g) => g.toLowerCase() === v.toLowerCase())) {
      setDraft("")
      return
    }
    onAdd(v)
    setDraft("")
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Type a career goal and press Enter"
          aria-label="Add a career goal"
        />
        <Button type="button" variant="outline" onClick={submit} disabled={!draft.trim()}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      {goals.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {goals.map((g) => (
            <Badge
              key={g}
              className="gap-1 bg-primary/10 pl-3 pr-1.5 text-primary"
            >
              {g}
              <button
                type="button"
                onClick={() => onRemove(g)}
                className="rounded-full p-0.5 hover:bg-primary/20"
                aria-label={`Remove ${g}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      <div>
        <p className="mb-2 text-xs text-muted-foreground">Suggestions:</p>
        <div className="flex flex-wrap gap-2">
          {GOAL_SUGGESTIONS.filter(
            (s) => !goals.some((g) => g.toLowerCase() === s.toLowerCase()),
          ).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onAdd(s)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition-all hover:border-primary/50 hover:bg-accent hover:text-foreground"
            >
              <Plus className="h-3 w-3" /> {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Career progression visual roadmap (vertical, gradient, shared stage colors)
// ---------------------------------------------------------------------------

const STAGE_COLORS = [
  { text: "text-emerald-600 dark:text-emerald-400", ring: "ring-emerald-500/40", dot: "bg-emerald-500", bar: "bg-emerald-500/60" },
  { text: "text-amber-600 dark:text-amber-400", ring: "ring-amber-500/40", dot: "bg-amber-500", bar: "bg-amber-500/60" },
  { text: "text-violet-600 dark:text-violet-400", ring: "ring-violet-500/40", dot: "bg-violet-500", bar: "bg-violet-500/60" },
  { text: "text-rose-600 dark:text-rose-400", ring: "ring-rose-500/40", dot: "bg-rose-500", bar: "bg-rose-500/60" },
]

function CareerProgression({
  stages,
}: {
  stages: ProfileProgressionStage[]
}) {
  if (!stages || stages.length === 0) return null
  return (
    <ol className="relative space-y-4 pl-7">
      {/* Vertical connector line — emerald → amber → violet gradient */}
      <span
        aria-hidden
        className="absolute left-[11px] top-2 bottom-2 w-px bg-gradient-to-b from-emerald-500/70 via-amber-500/70 to-violet-500/70"
      />
      {stages.map((stage, i) => {
        const color = STAGE_COLORS[i % STAGE_COLORS.length]
        return (
          <li key={i} className="relative">
            <span
              className={cn(
                "absolute -left-[27px] top-1.5 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-background",
                color.ring,
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", color.dot)} />
            </span>
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className={cn("text-xs font-semibold uppercase tracking-wide", color.text)}>
                    {stage.stage}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold leading-tight">{stage.title}</p>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                  <Wallet className="mr-1 h-3 w-3" /> {stage.salaryRange}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {stage.description}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Timeline for Career Library `careerPath` records. These entries are looser
 * than the curated emerging profiles: role/title and salary fields are optional.
 */
function CareerPathTimeline({ stages }: { stages: DbCareerPathStage[] }) {
  if (!stages || stages.length === 0) return null
  return (
    <ol className="relative space-y-4 pl-7">
      <span
        aria-hidden
        className="absolute left-[11px] top-2 bottom-2 w-px bg-gradient-to-b from-emerald-500/70 via-amber-500/70 to-violet-500/70"
      />
      {stages.map((stage, i) => {
        const color = STAGE_COLORS[i % STAGE_COLORS.length]
        const role = stage.role || stage.title
        const salary = stage.salaryRange || stage.salary
        return (
          <li key={i} className="relative">
            <span
              className={cn(
                "absolute -left-[27px] top-1.5 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-background",
                color.ring,
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", color.dot)} />
            </span>
            <div className="rounded-xl border border-border bg-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className={cn("text-xs font-semibold uppercase tracking-wide", color.text)}>
                    {stage.stage}
                  </p>
                  {role && (
                    <p className="mt-0.5 text-sm font-semibold leading-tight">{role}</p>
                  )}
                </div>
                {salary && (
                  <Badge variant="outline" className="font-mono text-xs">
                    <Wallet className="mr-1 h-3 w-3" /> {salary}
                  </Badge>
                )}
              </div>
              {stage.description && (
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {stage.description}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// ---------------------------------------------------------------------------
// Badges + score breakdown bars
// ---------------------------------------------------------------------------

function EmergingBadge({ isEmerging }: { isEmerging: boolean }) {
  if (isEmerging) {
    return (
      <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
        <Sparkles className="h-3 w-3" /> Emerging
      </Badge>
    )
  }
  return (
    <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300">
      <Building2 className="h-3 w-3" /> Established
    </Badge>
  )
}

function ScoreBreakdownBars({ breakdown }: { breakdown: ScoreBreakdown[] }) {
  if (!breakdown || breakdown.length === 0) return null
  return (
    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {breakdown.map((d, i) => {
        const color = STAGE_COLORS[i % STAGE_COLORS.length]
        const pct = d.max > 0 ? Math.round((d.score / d.max) * 100) : 0
        return (
          <div key={`${d.dimension}-${i}`}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-foreground/90">{d.dimension}</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {d.score}/{d.max}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={`${d.dimension} score`}
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className={cn("h-full rounded-full", color.bar)}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Rich sections for careers with an emerging deep-dive profile
// ---------------------------------------------------------------------------

function ProfileDetails({ profile }: { profile: EmergingProfile }) {
  return (
    <>
      {/* Overview */}
      <section>
        <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Overview
        </h4>
        <p className="text-sm leading-relaxed text-foreground/90">{profile.overview}</p>
      </section>

      {/* Required qualifications */}
      <section>
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <GraduationCap className="h-3.5 w-3.5 text-primary" /> Required Qualifications
        </h4>
        <ul className="space-y-1.5">
          {profile.requiredQualifications.map((q, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-sm text-foreground/90"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>{q}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Skills + certifications */}
      <div className="grid gap-5 sm:grid-cols-2">
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
            <Layers className="h-3.5 w-3.5" /> Skills
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {profile.skills.map((s, i) => (
              <Badge
                key={i}
                className="bg-violet-500/10 text-violet-700 dark:text-violet-300"
              >
                {s}
              </Badge>
            ))}
          </div>
        </section>
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            <Award className="h-3.5 w-3.5" /> Certifications
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {profile.certifications.map((c, i) => (
              <Badge
                key={i}
                className="bg-amber-500/10 text-amber-700 dark:text-amber-300"
              >
                {c}
              </Badge>
            ))}
          </div>
        </section>
      </div>

      {/* Job opportunities */}
      {profile.jobOpportunities.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Briefcase className="h-3.5 w-3.5 text-primary" /> Job Opportunities
          </h4>
          <div className="overflow-hidden rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Sector</TableHead>
                  <TableHead className="text-right">Demand</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profile.jobOpportunities.map((j, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{j.role}</TableCell>
                    <TableCell className="text-muted-foreground">{j.sector}</TableCell>
                    <TableCell className="text-right">{demandBadge(j.demand)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {/* Career progression visual roadmap */}
      {profile.careerProgression.length > 0 && (
        <section>
          <h4 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <GitBranch className="h-3.5 w-3.5 text-primary" /> Career Progression Roadmap
          </h4>
          <CareerProgression stages={profile.careerProgression} />
        </section>
      )}

      {/* Salary ranges */}
      <section>
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <Wallet className="h-3.5 w-3.5 text-primary" /> Salary Ranges
        </h4>
        <div className="grid gap-3 sm:grid-cols-3">
          <SalaryStat label="Entry" value={profile.salaryRange.entry} />
          <SalaryStat label="Mid" value={profile.salaryRange.mid} highlight />
          <SalaryStat label="Senior" value={profile.salaryRange.senior} />
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Source: {profile.salaryRange.source}
        </p>
      </section>

      {/* Industry trends */}
      {profile.industryTrends.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <LineChart className="h-3.5 w-3.5 text-primary" /> Industry Trends
          </h4>
          <ul className="space-y-2">
            {profile.industryTrends.map((t, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-foreground/90"
              >
                <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Rich sections for Career Library (DB) career records
// ---------------------------------------------------------------------------

function DbCareerDetails({ career }: { career: DbCareer }) {
  return (
    <>
      {/* About */}
      <section>
        <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          About this career
        </h4>
        <p className="text-sm leading-relaxed text-foreground/90">
          {career.description || career.summary}
        </p>
        {career.workNature && (
          <p className="mt-2 rounded-xl border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">Nature of work: </span>
            {career.workNature}
          </p>
        )}
      </section>

      {/* Key skills */}
      {career.keySkills.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
            <Layers className="h-3.5 w-3.5" /> Key Skills
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {career.keySkills.map((s, i) => (
              <Badge
                key={i}
                className="bg-violet-500/10 text-violet-700 dark:text-violet-300"
              >
                {s}
              </Badge>
            ))}
          </div>
        </section>
      )}

      {/* Education path */}
      {career.educationPath.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <GraduationCap className="h-3.5 w-3.5 text-primary" /> Education Path
          </h4>
          <ol className="space-y-1.5">
            {career.educationPath.map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 text-sm text-foreground/90"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Career progression roadmap */}
      {career.careerPath.length > 0 && (
        <section>
          <h4 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <GitBranch className="h-3.5 w-3.5 text-primary" /> Career Progression Roadmap
          </h4>
          <CareerPathTimeline stages={career.careerPath} />
        </section>
      )}

      {/* Salary + outlook */}
      {(career.avgSalary || career.outlook) && (
        <section className="grid gap-3 sm:grid-cols-2">
          {career.avgSalary && (
            <SalaryStat label="Typical Salary Range" value={career.avgSalary} highlight />
          )}
          {career.outlook && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                Outlook
              </p>
              <p className="mt-1 text-sm leading-relaxed text-foreground/90">
                {career.outlook}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Related exams */}
      {career.relatedExams.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <FileText className="h-3.5 w-3.5 text-primary" /> Related Entrance Exams
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {career.relatedExams.map((e, i) => (
              <Badge key={i} variant="outline" className="text-[11px]">
                {e}
              </Badge>
            ))}
          </div>
        </section>
      )}

      {/* Pros / cons */}
      {(career.pros.length > 0 || career.cons.length > 0) && (
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
              Pros
            </h4>
            <ul className="space-y-1.5">
              {career.pros.map((p, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-sm text-foreground/90"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400">
              Cons
            </h4>
            <ul className="space-y-1.5">
              {career.cons.map((c, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-sm text-foreground/90"
                >
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Recommended course card (shared by predictions + explorer dialog)
// ---------------------------------------------------------------------------

function CourseCard({
  course,
  onClick,
}: {
  course: RecommendedCourse
  onClick?: () => void
}) {
  return (
    <button type="button" onClick={onClick} className="group text-left disabled:cursor-default">
      <div className="card-hover h-full rounded-xl border border-border bg-muted/30 p-3 transition-all">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold leading-tight text-foreground">
            {course.title}
          </p>
          {onClick && (
            <ArrowUpRight className="h-4 w-4 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100" />
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {course.level && (
            <Badge variant="outline" className="text-[10px]">{course.level}</Badge>
          )}
          {course.duration && (
            <Badge variant="outline" className="text-[10px]">{course.duration}</Badge>
          )}
          <Badge className={cn("text-[10px]", relevanceColor(course.relevance))}>
            {course.relevance}% match
          </Badge>
        </div>
        {course.reason && (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {course.reason}
          </p>
        )}
        {course.pathwayNote && (
          <p className="mt-1.5 flex items-start gap-1 text-[11px] leading-relaxed text-amber-600 dark:text-amber-400">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            <span>{course.pathwayNote}</span>
          </p>
        )}
        {course.avgFees && (
          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <Wallet className="h-3 w-3" /> {course.avgFees}
          </p>
        )}
      </div>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Prediction card (Tab 1 result)
// ---------------------------------------------------------------------------

function PredictionCard({
  prediction,
  index,
  saved,
  onToggleSave,
  compareIds,
  onToggleCompare,
}: {
  prediction: Prediction
  index: number
  saved: boolean
  onToggleSave: () => void
  compareIds: string[]
  onToggleCompare: () => void
}) {
  const { career, score, reasons, breakdown, isEmerging, profile, recommendedCourses } =
    prediction
  const inCompare = compareIds.includes(career.id)
  const setView = useAppStore((s) => s.setView)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.06, 0.3) }}
    >
      <Card className="overflow-hidden rounded-2xl">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CareerIcon name={career.icon} className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary" className="bg-primary/10 text-primary">
                    {career.category}
                  </Badge>
                  <EmergingBadge isEmerging={isEmerging} />
                </div>
                <CardTitle className="mt-1.5 text-2xl font-bold leading-tight">
                  {career.name}
                </CardTitle>
                <CardDescription className="mt-1 text-sm">
                  Predicted fit for your profile
                </CardDescription>
              </div>
            </div>
            <CircleScore score={score} />
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Reasons */}
          {reasons.length > 0 && (
            <section>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" /> Why this fits you
              </h4>
              <ul className="space-y-1.5">
                {reasons.map((r, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-foreground/90"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Score breakdown — 6 dimensions */}
          {breakdown && breakdown.length > 0 && (
            <section>
              <h4 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <BarChart3 className="h-3.5 w-3.5 text-primary" /> Score Breakdown
              </h4>
              <ScoreBreakdownBars breakdown={breakdown} />
            </section>
          )}

          {/* Career detail — rich emerging profile or Career Library record */}
          {profile ? (
            <ProfileDetails profile={profile} />
          ) : (
            <DbCareerDetails career={career} />
          )}

          {/* Recommended courses */}
          {recommendedCourses.length > 0 && (
            <section>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" /> Recommended Courses
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {recommendedCourses.map((c) => (
                  <CourseCard
                    key={c.id}
                    course={c}
                    onClick={() =>
                      setView("courses", {
                        field: c.field ?? undefined,
                        courseId: c.id,
                      })
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={inCompare} onCheckedChange={onToggleCompare} />
            <span className="text-muted-foreground">Add to Compare</span>
          </label>
          <Button
            variant={saved ? "default" : "outline"}
            size="sm"
            onClick={onToggleSave}
          >
            {saved ? (
              <>
                <BookmarkCheck className="h-4 w-4" /> Saved
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" /> Save Career
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </motion.div>
  )
}

function SalaryStat({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div
      className={cn(
        "rounded-xl border p-3",
        highlight ? "border-primary/30 bg-primary/5" : "border-border bg-muted/30",
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={cn("mt-1 text-sm font-bold", highlight && "text-primary")}>{value}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 2 — Career Roadmaps (expandable, full Career Library)
// ---------------------------------------------------------------------------

function RoadmapCard({
  career,
  expanded,
  onToggle,
  score,
  isEmerging,
}: {
  career: DbCareer
  expanded: boolean
  onToggle: () => void
  score?: number
  isEmerging?: boolean
}) {
  return (
    <Card className="overflow-hidden rounded-2xl">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-6 py-4 text-left transition-colors hover:bg-accent/40"
        aria-expanded={expanded}
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <CareerIcon name={career.icon} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold leading-tight">{career.name}</h3>
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              {career.category}
            </Badge>
            <EmergingBadge
              isEmerging={typeof isEmerging === "boolean" ? isEmerging : isEmergingCareer(career)}
            />
            {typeof score === "number" && (
              <Badge className="bg-primary text-primary-foreground">
                {score}% match
              </Badge>
            )}
          </div>
          {career.avgSalary && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Wallet className="h-3 w-3" />
              {career.avgSalary}
            </p>
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-5 w-5 shrink-0 text-muted-foreground transition-transform",
            expanded && "rotate-180",
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <CardContent className="space-y-5 border-t pt-5">
              <p className="text-sm leading-relaxed text-foreground/90">
                {career.summary || career.description}
              </p>

              {career.educationPath.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <GraduationCap className="h-3.5 w-3.5 text-primary" /> Education Path
                  </h4>
                  <ol className="space-y-1.5">
                    {career.educationPath.map((step, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-sm text-foreground/90"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {career.careerPath.length > 0 && (
                <div>
                  <h4 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <GitBranch className="h-3.5 w-3.5 text-primary" /> Career Progression
                  </h4>
                  <CareerPathTimeline stages={career.careerPath} />
                </div>
              )}

              {career.keySkills.length > 0 && (
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
                    <Layers className="h-3.5 w-3.5" /> Skills
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {career.keySkills.map((s, i) => (
                      <Badge
                        key={i}
                        className="bg-violet-500/10 text-violet-700 dark:text-violet-300"
                      >
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Tab 3 — Compare Careers
// ---------------------------------------------------------------------------

function CompareTable({ careers }: { careers: DbCareer[] }) {
  if (careers.length < 2) return null

  const rows: {
    label: string
    render: (c: DbCareer) => React.ReactNode
  }[] = [
    {
      label: "Type",
      render: (c) => <EmergingBadge isEmerging={isEmergingCareer(c)} />,
    },
    {
      label: "Summary",
      render: (c) => (
        <p className="max-w-xs text-xs leading-relaxed">{c.summary}</p>
      ),
    },
    {
      label: "Avg Salary",
      render: (c) => (
        <span className="font-mono text-xs font-medium text-primary">
          {c.avgSalary || "—"}
        </span>
      ),
    },
    {
      label: "Key Skills",
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {c.keySkills.slice(0, 6).map((s, i) => (
            <Badge key={i} className="bg-violet-500/10 text-violet-700 dark:text-violet-300">
              {s}
            </Badge>
          ))}
          {c.keySkills.length > 6 && (
            <Badge variant="outline">+{c.keySkills.length - 6}</Badge>
          )}
        </div>
      ),
    },
    {
      label: "Education Path",
      render: (c) => (
        <ul className="space-y-1 text-xs">
          {c.educationPath.slice(0, 3).map((s, i) => (
            <li key={i} className="flex items-start gap-1">
              <CircleDot className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
              <span>{s}</span>
            </li>
          ))}
          {c.educationPath.length > 3 && (
            <li className="pl-4 text-muted-foreground">
              +{c.educationPath.length - 3} more steps
            </li>
          )}
        </ul>
      ),
    },
    {
      label: "Outlook",
      render: (c) => (
        <p className="max-w-xs text-xs leading-relaxed">{c.outlook || "—"}</p>
      ),
    },
  ]

  return (
    <div className="overflow-hidden rounded-2xl border border-border">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-10 bg-card">Attribute</TableHead>
              {careers.map((c) => {
                return (
                  <TableHead key={c.id} className="min-w-[220px]">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <CareerIcon name={c.icon} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-tight">{c.name}</p>
                        <p className="text-[10px] text-muted-foreground">{c.category}</p>
                      </div>
                    </div>
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.label}>
                <TableCell className="sticky left-0 z-10 bg-card font-semibold">
                  {row.label}
                </TableCell>
                {careers.map((c) => (
                  <TableCell key={c.id} className="align-top">
                    {row.render(c)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function ComparePicker({
  careers,
  compareIds,
  onToggleCompare,
  onClearAll,
  selectedCareers,
}: {
  careers: DbCareer[]
  compareIds: string[]
  onToggleCompare: (id: string) => void
  onClearAll: () => void
  selectedCareers: DbCareer[]
}) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("all")

  const categories = useMemo(
    () => Array.from(new Set(careers.map((c) => c.category))).sort(),
    [careers],
  )

  const addable = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return careers
      .filter((c) => !compareIds.includes(c.id))
      .filter((c) => category === "all" || c.category === category)
      .filter(
        (c) =>
          !needle ||
          c.name.toLowerCase().includes(needle) ||
          c.summary.toLowerCase().includes(needle),
      )
  }, [careers, compareIds, category, query])

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle className="text-base">
          Select careers to compare ({compareIds.length}/{MAX_COMPARE})
        </CardTitle>
        <CardDescription>
          Search the full Career Library by name or summary — pick up to {MAX_COMPARE}{" "}
          careers for a side-by-side comparison.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Currently selected */}
        {selectedCareers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedCareers.map((c) => (
              <Badge
                key={c.id}
                className="gap-1 bg-primary/10 pl-3 pr-1.5 text-primary"
              >
                <CareerIcon name={c.icon} className="h-3 w-3" />
                {c.name}
                <button
                  type="button"
                  onClick={() => onToggleCompare(c.id)}
                  className="rounded-full p-0.5 hover:bg-primary/20"
                  aria-label={`Remove ${c.name} from compare`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
            <Button variant="ghost" size="sm" onClick={onClearAll}>
              <X className="h-3.5 w-3.5" /> Clear
            </Button>
          </div>
        )}

        {/* Search + category filter */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${careers.length || "all"} careers...`}
              className="pl-9"
              aria-label="Search careers to compare"
            />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-full sm:w-[230px]" aria-label="Filter by category">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Addable careers */}
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {addable.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No careers match your search.
            </p>
          ) : (
            addable.slice(0, 30).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onToggleCompare(c.id)}
                className="flex w-full items-center gap-3 rounded-xl border border-border bg-background p-2.5 text-left transition-all hover:border-primary/40 hover:bg-accent/40"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <CareerIcon name={c.icon} className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold leading-tight">{c.name}</p>
                  <p className="text-[11px] text-muted-foreground">{c.category}</p>
                </div>
                <Plus className="h-4 w-4 shrink-0 text-primary" />
              </button>
            ))
          )}
          {addable.length > 30 && (
            <p className="pt-1 text-center text-[11px] text-muted-foreground">
              Showing 30 of {addable.length} — refine your search to narrow down.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Tab 1 — Prediction form
// ---------------------------------------------------------------------------

function PredictionForm({
  onPredicted,
  initialInput,
  profileBanner,
}: {
  onPredicted: (res: PredictResponse) => void
  initialInput?: PredictionInput
  profileBanner?: string | null
}) {
  const [education, setEducation] = useState<string>(initialInput?.currentEducation || "12th")
  const [stream, setStream] = useState<string>(initialInput?.stream || "Science")
  const [subjects, setSubjects] = useState<string[]>(initialInput?.subjects || [])
  const [skills, setSkills] = useState<string[]>(initialInput?.skills || [])
  const [interests, setInterests] = useState<string[]>(initialInput?.interests || [])
  const [goals, setGoals] = useState<string[]>(initialInput?.careerGoals || [])

  const mutation = useMutation({
    mutationFn: async (input: PredictionInput) => {
      const res = await fetch("/api/careers/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.error || "Failed to predict careers")
      }
      return res.json() as Promise<PredictResponse>
    },
    onSuccess: (data) => {
      if (data.predictions.length === 0) {
        toast.error("No career matches — try broadening your selections.")
        return
      }
      toast.success(`Found ${data.predictions.length} career matches for you!`)
      onPredicted(data)
    },
    onError: (err: Error) => {
      toast.error(err.message || "Something went wrong. Please try again.")
    },
  })

  const toggleMulti = (arr: string[], value: string): string[] =>
    arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value]

  const handleSubmit = () => {
    const input: PredictionInput = {
      currentEducation: education,
      stream,
      subjects,
      skills,
      interests,
      careerGoals: goals,
      limit: PREDICT_LIMIT,
    }
    mutation.mutate(input)
  }

  const handleReset = () => {
    setEducation("12th")
    setStream("Science")
    setSubjects([])
    setSkills([])
    setInterests([])
    setGoals([])
  }

  // Auto-predict once when the unified profile supplied enough information
  // (the student never re-answers what they already told us). Purely additive:
  // only fires for logged-in students with a rich saved profile.
  const autoRanRef = useRef(false)
  useEffect(() => {
    if (autoRanRef.current || !initialInput) return
    autoRanRef.current = true
    const richEnough =
      initialInput.subjects.length > 0 || initialInput.interests.length > 0
    if (richEnough && !mutation.isPending) {
      mutation.mutate({ ...initialInput, limit: PREDICT_LIMIT })
    }
  }, [initialInput])

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" /> Tell us about yourself
        </div>
        <CardTitle className="text-2xl">Predict Your Future Career</CardTitle>
        {profileBanner ? (
          <CardDescription>
            <span className="font-medium text-primary">Prefilled from your profile</span>
            {profileBanner ? ` — ${profileBanner}. ` : ""}
            Everything below is loaded from your saved profile; adjust anything
            and predict again.
          </CardDescription>
        ) : (
          <CardDescription>
            Fill in your profile below and our rule-based engine will match you
            against the complete Career Library — 140+ established and emerging
            paths, each linked to relevant courses.
          </CardDescription>
        )}
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Education + Stream */}
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Current Education
            </Label>
            <SingleChipGroup
              options={EDUCATION_OPTIONS}
              value={education}
              onChange={setEducation}
              ariaLabel="Current education"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Stream
            </Label>
            <SingleChipGroup
              options={STREAM_OPTIONS}
              value={stream}
              onChange={setStream}
              ariaLabel="Stream"
            />
          </div>
        </div>

        <Separator />

        {/* Subjects */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Favorite Subjects
          </Label>
          <MultiChipGroup
            options={SUBJECT_OPTIONS}
            values={subjects}
            onToggle={(v) => setSubjects((prev) => toggleMulti(prev, v))}
            ariaLabel="Favorite subjects"
          />
        </div>

        {/* Skills */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Skills
          </Label>
          <MultiChipGroup
            options={SKILL_OPTIONS}
            values={skills}
            onToggle={(v) => setSkills((prev) => toggleMulti(prev, v))}
            ariaLabel="Skills"
          />
        </div>

        {/* Interests */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Interest Areas
          </Label>
          <MultiChipGroup
            options={INTEREST_OPTIONS}
            values={interests}
            onToggle={(v) => setInterests((prev) => toggleMulti(prev, v))}
            ariaLabel="Interest areas"
          />
        </div>

        <Separator />

        {/* Career goals */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Career Goals
          </Label>
          <GoalInput
            goals={goals}
            onAdd={(g) => setGoals((prev) => (prev.includes(g) ? prev : [...prev, g]))}
            onRemove={(g) => setGoals((prev) => prev.filter((x) => x !== g))}
          />
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Button variant="ghost" size="sm" onClick={handleReset} disabled={mutation.isPending}>
          <X className="h-4 w-4" /> Reset
        </Button>
        <Button onClick={handleSubmit} disabled={mutation.isPending} size="lg">
          {mutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Predicting...
            </>
          ) : (
            <>
              <Target className="h-4 w-4" /> Predict My Career
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Print report (hidden until print)
// ---------------------------------------------------------------------------

function PrintReport({
  input,
  predictions,
  meta,
  dateGenerated,
}: {
  input: PredictionInput
  predictions: Prediction[]
  meta?: PredictResponse["meta"]
  dateGenerated: string
}) {
  return (
    <div className="hidden print:block" aria-hidden>
      <style>{`
        @media print {
          body { background: #fff !important; }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          @page { margin: 18mm; }
        }
      `}</style>
      <div className="mx-auto max-w-3xl space-y-6 p-6 font-sans text-black">
        <header className="border-b pb-4">
          <h1 className="text-2xl font-bold">EduCompass — Future Career Predictor Report</h1>
          <p className="mt-1 text-sm text-gray-700">
            Generated on {dateGenerated}
            {meta
              ? ` · scored across ${meta.careersConsidered} careers, linked to ${meta.coursesConsidered} courses`
              : ""}
          </p>
        </header>

        <section>
          <h2 className="mb-2 text-lg font-semibold">Student Profile</h2>
          <table className="w-full text-sm">
            <tbody>
              <tr><td className="py-1 pr-4 font-semibold align-top w-44">Current Education</td><td>{input.currentEducation}</td></tr>
              <tr><td className="py-1 pr-4 font-semibold align-top">Stream</td><td>{input.stream}</td></tr>
              <tr><td className="py-1 pr-4 font-semibold align-top">Favorite Subjects</td><td>{input.subjects.join(", ") || "—"}</td></tr>
              <tr><td className="py-1 pr-4 font-semibold align-top">Skills</td><td>{input.skills.join(", ") || "—"}</td></tr>
              <tr><td className="py-1 pr-4 font-semibold align-top">Interest Areas</td><td>{input.interests.join(", ") || "—"}</td></tr>
              <tr><td className="py-1 pr-4 font-semibold align-top">Career Goals</td><td>{input.careerGoals.join(", ") || "—"}</td></tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold">Top {predictions.length} Career Predictions</h2>
          <ol className="space-y-4">
            {predictions.map((p, i) => (
              <li key={p.career.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">
                    {i + 1}. {p.career.name}
                  </h3>
                  <span className="text-sm font-bold">{p.score}/100</span>
                </div>
                <p className="mt-1 text-xs text-gray-700">
                  {p.career.category} ·{" "}
                  {p.isEmerging ? "Emerging career" : "Established career"}
                </p>
                {p.reasons.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-sm">
                    {p.reasons.map((r, ri) => (
                      <li key={ri}>{r}</li>
                    ))}
                  </ul>
                )}
                {p.breakdown && p.breakdown.length > 0 && (
                  <p className="mt-2 text-xs text-gray-700">
                    <strong>Scores:</strong>{" "}
                    {p.breakdown.map((d) => `${d.dimension} ${d.score}/${d.max}`).join(" · ")}
                  </p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-gray-800">
                  {p.profile ? p.profile.overview : p.career.description || p.career.summary}
                </p>
                <p className="mt-2 text-xs text-gray-700">
                  <strong>Salary:</strong>{" "}
                  {p.profile
                    ? `Entry ${p.profile.salaryRange.entry} · Mid ${p.profile.salaryRange.mid} · Senior ${p.profile.salaryRange.senior}`
                    : p.career.avgSalary || "—"}
                </p>
                {p.profile && p.profile.requiredQualifications.length > 0 && (
                  <p className="mt-1 text-xs text-gray-700">
                    <strong>Qualifications:</strong>{" "}
                    {p.profile.requiredQualifications.slice(0, 3).join("; ")}
                  </p>
                )}
                {!p.profile && p.career.educationPath.length > 0 && (
                  <p className="mt-1 text-xs text-gray-700">
                    <strong>Education path:</strong>{" "}
                    {p.career.educationPath.slice(0, 4).join(" → ")}
                  </p>
                )}
                {p.recommendedCourses.length > 0 && (
                  <p className="mt-1 text-xs text-gray-700">
                    <strong>Recommended courses:</strong>{" "}
                    {p.recommendedCourses
                      .slice(0, 4)
                      .map((c) => `${c.title} (${c.relevance}% match)`)
                      .join("; ")}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>

        <footer className="border-t pt-3 text-[10px] text-gray-600">
          This report was generated by EduCompass using a rule-based career-matching
          engine across the complete Career Library. Salaries and trends are indicative
          and sourced from public market reports. Always consult a career counsellor for
          personalised guidance.
        </footer>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Skeletons
// ---------------------------------------------------------------------------

function PredictionCardSkeleton() {
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="h-20 w-20 rounded-full" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-4/6" />
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      </CardContent>
    </Card>
  )
}

function ExplorerCardSkeleton() {
  return (
    <Card className="rounded-2xl">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <Skeleton className="mt-2 h-5 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </CardHeader>
      <CardContent className="space-y-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-2/3" />
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Tab 4 — Career Explorer
// ---------------------------------------------------------------------------

function CareerDetailDialog({
  career,
  open,
  onOpenChange,
  compareIds,
  onToggleCompare,
}: {
  career: DbCareer | null
  open: boolean
  onOpenChange: (open: boolean) => void
  compareIds: string[]
  onToggleCompare: (id: string) => void
}) {
  const setView = useAppStore((s) => s.setView)
  const slug = career?.slug

  const { data: courseData, isLoading: coursesLoading } = useQuery<CareerCoursesResponse>({
    queryKey: ["predictor", "career-courses", slug],
    queryFn: async () => {
      const r = await fetch(`/api/mapping/courses?careerSlug=${slug}&limit=8`)
      if (!r.ok) throw new Error("Failed to load courses")
      return r.json()
    },
    enabled: open && !!slug,
  })

  if (!career) return null

  const inCompare = compareIds.includes(career.id)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CareerIcon name={career.icon} className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 pr-6">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary" className="bg-primary/10 text-primary">
                  {career.category}
                </Badge>
                <EmergingBadge isEmerging={isEmergingCareer(career)} />
              </div>
              <DialogTitle className="mt-1.5 text-xl font-bold leading-tight">
                {career.name}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm leading-relaxed">
                {career.summary}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          <DbCareerDetails career={career} />

          {/* Courses that lead here */}
          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <BookOpen className="h-3.5 w-3.5 text-primary" /> Courses that lead here
            </h4>
            {coursesLoading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-28 rounded-xl" />
                <Skeleton className="h-28 rounded-xl" />
              </div>
            ) : courseData && courseData.courses.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {courseData.courses.map((mc) => (
                  <CourseCard
                    key={mc.course.id}
                    course={{
                      id: mc.course.id,
                      title: mc.course.title,
                      level: mc.course.level,
                      field: mc.course.field,
                      duration: mc.course.duration,
                      avgFees: mc.course.avgFees,
                      skills: [],
                      relevance: mc.relevance,
                      reason: mc.reason,
                      pathwayNote: mc.pathwayNote,
                    }}
                    onClick={() => {
                      onOpenChange(false)
                      setView("courses", {
                        field: mc.course.field ?? undefined,
                        courseId: mc.course.id,
                      })
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                No linked courses found for this career yet.
              </p>
            )}
          </section>
        </div>

        <DialogFooter>
          <Button
            variant={inCompare ? "default" : "outline"}
            onClick={() => onToggleCompare(career.id)}
          >
            {inCompare ? (
              <>
                <BookmarkCheck className="h-4 w-4" /> In Compare Set
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" /> Add to Compare
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ExplorerCard({
  career,
  inCompare,
  onToggleCompare,
  onOpen,
  index,
}: {
  career: DbCareer
  inCompare: boolean
  onToggleCompare: (id: string) => void
  onOpen: (c: DbCareer) => void
  index: number
}) {
  const emerging = isEmergingCareer(career)
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.4) }}
      className="h-full"
    >
      <Card
        role="button"
        tabIndex={0}
        aria-label={`View details for ${career.name}`}
        onClick={() => onOpen(career)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onOpen(career)
          }
        }}
        className="flex h-full cursor-pointer flex-col rounded-2xl transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <CardHeader className="gap-0 pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CareerIcon name={career.icon} className="h-5 w-5" />
            </div>
            {emerging && (
              <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" /> Emerging
              </Badge>
            )}
          </div>
          <CardTitle className="mt-2.5 text-base font-semibold leading-tight">
            {career.name}
          </CardTitle>
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {career.category}
          </p>
        </CardHeader>
        <CardContent className="flex-1 space-y-3 pb-3">
          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {career.summary}
          </p>
          {career.avgSalary && (
            <p className="flex items-start gap-1.5 text-xs font-medium text-foreground/80">
              <Wallet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{career.avgSalary}</span>
            </p>
          )}
        </CardContent>
        <CardFooter className="border-t p-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={(e) => {
              e.stopPropagation()
              onToggleCompare(career.id)
            }}
          >
            {inCompare ? (
              <>
                <BookmarkCheck className="h-4 w-4" /> In Compare
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" /> Add to Compare
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </motion.div>
  )
}

function CareerExplorer({
  careers,
  isLoading,
  isError,
  compareIds,
  onToggleCompare,
}: {
  careers: DbCareer[]
  isLoading: boolean
  isError: boolean
  compareIds: string[]
  onToggleCompare: (id: string) => void
}) {
  const [query, setQuery] = useState("")
  const [debouncedQ, setDebouncedQ] = useState("")
  const [category, setCategory] = useState("all")
  const [emergingFilter, setEmergingFilter] = useState<"all" | "emerging" | "established">("all")
  const [selected, setSelected] = useState<DbCareer | null>(null)

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(query), 300)
    return () => clearTimeout(t)
  }, [query])

  const categories = useMemo(
    () => Array.from(new Set(careers.map((c) => c.category))).sort(),
    [careers],
  )

  const filtered = useMemo(() => {
    const needle = debouncedQ.trim().toLowerCase()
    return careers.filter((c) => {
      if (category !== "all" && c.category !== category) return false
      const emerging = isEmergingCareer(c)
      if (emergingFilter === "emerging" && !emerging) return false
      if (emergingFilter === "established" && emerging) return false
      if (needle && !`${c.name} ${c.summary}`.toLowerCase().includes(needle)) return false
      return true
    })
  }, [careers, debouncedQ, category, emergingFilter])

  const hasFilters =
    debouncedQ.trim() !== "" || category !== "all" || emergingFilter !== "all"

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Explore the Career Library</h2>
        <p className="text-sm text-muted-foreground">
          Browse all {careers.length > 0 ? careers.length : "149"} careers — search,
          filter by category, and open any career for its full roadmap and linked
          courses.
        </p>
      </div>

      {/* Filter bar */}
      <Card className="rounded-2xl">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search careers by name or summary..."
                className="pl-9"
                aria-label="Search careers"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full lg:w-[230px]" aria-label="Filter by category">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div
              role="radiogroup"
              aria-label="Filter by career type"
              className="flex shrink-0 gap-2"
            >
              {(["all", "emerging", "established"] as const).map((opt) => {
                const active = emergingFilter === opt
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setEmergingFilter(opt)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-all",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground",
                    )}
                  >
                    {opt}
                  </button>
                )
              })}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Showing {filtered.length} of {careers.length} careers
          </p>
        </CardContent>
      </Card>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ExplorerCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Search className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">Couldn&apos;t load careers</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Something went wrong while loading the Career Library. Please try again.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Search className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-lg font-semibold">No careers found</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {hasFilters
              ? "Try a different search term or clear the filters."
              : "The Career Library is empty."}
          </p>
          {hasFilters && (
            <Button
              variant="outline"
              className="mt-5"
              onClick={() => {
                setQuery("")
                setCategory("all")
                setEmergingFilter("all")
              }}
            >
              <X className="h-4 w-4" /> Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c, i) => (
            <ExplorerCard
              key={c.id}
              career={c}
              index={i}
              inCompare={compareIds.includes(c.id)}
              onToggleCompare={onToggleCompare}
              onOpen={setSelected}
            />
          ))}
        </div>
      )}

      {/* Detail dialog */}
      <CareerDetailDialog
        career={selected}
        open={!!selected}
        onOpenChange={(o) => {
          if (!o) setSelected(null)
        }}
        compareIds={compareIds}
        onToggleCompare={onToggleCompare}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function CareerPredictorView() {
  const [activeTab, setActiveTab] = useState<"predict" | "roadmaps" | "compare" | "explore">(
    "predict",
  )
  const [result, setResult] = useState<PredictResponse | null>(null)
  const [savedIds, setSavedIds] = useState<string[]>(() => readSessionSet(SAVED_KEY))
  const [compareIds, setCompareIds] = useState<string[]>(() => readSessionSet(COMPARE_KEY))
  const [expandedRoadmapId, setExpandedRoadmapId] = useState<string | null>(null)

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ---
  // The saved student profile prefills the prediction form (education,
  // stream, subjects, skills, interests, goals) and auto-runs the prediction
  // when the profile carries enough information. Guests and profile-less
  // users get the classic empty form — nothing is asked twice.
  const { profile, signals } = useStudentProfile()
  const profilePrefill = profile ? signals.predictorInput : null

  // --- Guest access ---
  const isGuest = useIsGuest()
  const { isOpen: signupOpen, showPrompt, closePrompt, createAccount, login } = useSignupPrompt()

  // Full Career Library — shared by Roadmaps, Compare, and Explore tabs
  const {
    data: allCareers = [],
    isLoading: careersLoading,
    isError: careersError,
  } = useQuery<DbCareer[]>({
    queryKey: ["predictor", "careers", "all"],
    queryFn: async () => {
      const r = await fetch("/api/careers?limit=300")
      if (!r.ok) throw new Error("Failed to load careers")
      return r.json()
    },
  })

  // Persist saved + compare sets to sessionStorage. These effects only write
  // to external storage — they never directly call setState.
  React.useEffect(() => {
    writeSessionSet(SAVED_KEY, savedIds)
  }, [savedIds])

  React.useEffect(() => {
    writeSessionSet(COMPARE_KEY, compareIds)
  }, [compareIds])

  const toggleSave = (id: string) =>
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= MAX_COMPARE) {
        toast.message("Compare limit reached", {
          description: `You can compare up to ${MAX_COMPARE} careers at a time.`,
        })
        return prev
      }
      return [...prev, id]
    })
  }

  const compareCareers = allCareers
    .filter((c) => compareIds.includes(c.id))
    .sort((a, b) => compareIds.indexOf(a.id) - compareIds.indexOf(b.id))

  // Roadmaps — grouped by category for the library accordion
  const careersByCategory = useMemo(() => {
    const map = new Map<string, DbCareer[]>()
    for (const c of allCareers) {
      const list = map.get(c.category) ?? []
      list.push(c)
      map.set(c.category, list)
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [allCareers])

  const handlePredicted = (res: PredictResponse) => {
    setResult(res)
    // Scroll to results after a tick
    setTimeout(() => {
      document.getElementById("predict-results")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    }, 100)
  }

  const handleDownloadReport = () => {
    if (!result) {
      toast.error("Run a prediction first to download the report.")
      return
    }
    // Browsers will print the hidden print-only block thanks to print:block
    window.print()
  }

  const dateGenerated = new Date().toLocaleString(undefined, {
    dateStyle: "long",
    timeStyle: "short",
  })

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8 no-print">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Compass className="h-3.5 w-3.5" /> Future Career Predictor
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="gradient-text">Discover Your Future Career</span>
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Powered by the complete Career Library
          {allCareers.length > 0 ? ` (${allCareers.length} careers)` : " (140+ careers)"} —
          match your education, skills, and interests against every established and
          emerging path. Each prediction includes a compatibility score, progression
          roadmap, salary ranges, and curated course recommendations.
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 no-print">
          <TabsList>
            <TabsTrigger value="predict">
              <Target className="h-4 w-4" /> Predict
            </TabsTrigger>
            <TabsTrigger value="roadmaps">
              <GitBranch className="h-4 w-4" /> Roadmaps
            </TabsTrigger>
            <TabsTrigger value="compare">
              <Layers className="h-4 w-4" /> Compare
              {compareIds.length > 0 && (
                <Badge className="ml-1 bg-primary text-primary-foreground" variant="default">
                  {compareIds.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="explore">
              <Compass className="h-4 w-4" /> Explore
            </TabsTrigger>
          </TabsList>

          <Button variant="outline" size="sm" onClick={handleDownloadReport} disabled={!result}>
            <Download className="h-4 w-4" /> Download Report
          </Button>
        </div>

        {/* Tab 1 — Predict */}
        <TabsContent value="predict" className="space-y-8">
          <div className="no-print">
            <PredictionForm
              onPredicted={handlePredicted}
              initialInput={profilePrefill ?? undefined}
              profileBanner={profile ? signals.summary : null}
            />
          </div>

          <div id="predict-results" className="no-print">
            {!result && (
              <EmptyPredictState
                totalCareers={allCareers.length}
                categories={Array.from(new Set(allCareers.map((c) => c.category))).slice(0, 5)}
              />
            )}

            {/* Loading skeletons are driven by mutation state inside PredictionForm,
                so we only show them if a result is expected but missing.
                The mutation handles its own pending UI in the submit button. */}

            {result && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold">
                        Your Top {isGuest ? Math.min(GUEST_PREVIEW_LIMIT, result.predictions.length) : result.predictions.length} Career Matches
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Ranked by compatibility score · {dateGenerated}
                        {isGuest && <span className="ml-1 text-primary">· Preview</span>}
                      </p>
                    </div>
                  </div>
                  {result.meta && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="gap-1 text-[11px]">
                        <Briefcase className="h-3 w-3 text-primary" />
                        Scored across {result.meta.careersConsidered} careers
                      </Badge>
                      <Badge variant="outline" className="gap-1 text-[11px]">
                        <BookOpen className="h-3 w-3 text-primary" />
                        Linked to {result.meta.coursesConsidered} courses
                      </Badge>
                      <Badge variant="outline" className="gap-1 text-[11px]">
                        <Sparkles className="h-3 w-3 text-primary" />
                        {result.meta.emergingConsidered} emerging profiles
                      </Badge>
                    </div>
                  )}
                </div>

                {(isGuest ? result.predictions.slice(0, GUEST_PREVIEW_LIMIT) : result.predictions).map((p, i) => (
                  <PredictionCard
                    key={p.career.id}
                    prediction={p}
                    index={i}
                    saved={savedIds.includes(p.career.id)}
                    onToggleSave={() => toggleSave(p.career.id)}
                    compareIds={compareIds}
                    onToggleCompare={() => toggleCompare(p.career.id)}
                  />
                ))}

                {/* Guest signup prompt */}
                {isGuest && (
                  <Card className="border-primary/30 bg-primary/5">
                    <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                        <Sparkles className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-base">Your Career Journey Starts Here</h3>
                        <p className="mt-1 text-sm text-muted-foreground max-w-md">
                          You&apos;re seeing a preview of your career matches. Create a free EduCompass
                          account to unlock your complete career assessment, detailed career matches,
                          and personalized guidance.
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button onClick={showPrompt}>
                          <Sparkles className="mr-1 h-4 w-4" /> Unlock Full Career Report
                        </Button>
                        <Button variant="outline" onClick={showPrompt}>Log In</Button>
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
            )}
          </div>
        </TabsContent>

        {/* Tab 2 — Roadmaps */}
        <TabsContent value="roadmaps" className="space-y-6 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Career Roadmaps</h2>
              <p className="text-sm text-muted-foreground">
                Step-by-step progression roadmaps — your predicted careers first,
                then the full library grouped by category.
              </p>
            </div>
            <Badge variant="secondary">{allCareers.length || "149"} careers</Badge>
          </div>

          {/* Predicted careers */}
          {result && result.predictions.length > 0 && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                <Sparkles className="h-3.5 w-3.5" /> From your predictions
              </h3>
              {result.predictions.map((p) => (
                <RoadmapCard
                  key={p.career.id}
                  career={p.career}
                  score={p.score}
                  isEmerging={p.isEmerging}
                  expanded={expandedRoadmapId === p.career.id}
                  onToggle={() =>
                    setExpandedRoadmapId((prev) =>
                      prev === p.career.id ? null : p.career.id,
                    )
                  }
                />
              ))}
            </section>
          )}

          {/* Prompt to run the predictor first */}
          {!result && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Target className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-base font-semibold">
                Run the predictor to see your personal roadmaps
              </h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Your top matches will appear here with full progression timelines.
                Meanwhile, browse every career roadmap from the library below.
              </p>
              <Button className="mt-4" onClick={() => setActiveTab("predict")}>
                <Target className="h-4 w-4" /> Predict My Career
              </Button>
            </div>
          )}

          {/* Full library accordion by category */}
          <section className="space-y-6">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Layers className="h-3.5 w-3.5" /> All career roadmaps by category
            </h3>
            {careersLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 rounded-2xl" />
                <Skeleton className="h-16 rounded-2xl" />
                <Skeleton className="h-16 rounded-2xl" />
              </div>
            ) : careersError ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                Couldn&apos;t load the Career Library. Please try again in a moment.
              </p>
            ) : (
              careersByCategory.map(([category, careers]) => (
                <div key={category} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold">{category}</h4>
                    <Badge variant="outline" className="text-[10px]">
                      {careers.length}
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    {careers.map((c) => (
                      <RoadmapCard
                        key={c.id}
                        career={c}
                        expanded={expandedRoadmapId === c.id}
                        onToggle={() =>
                          setExpandedRoadmapId((prev) => (prev === c.id ? null : c.id))
                        }
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </section>
        </TabsContent>

        {/* Tab 3 — Compare */}
        <TabsContent value="compare" className="space-y-5 no-print">
          <div>
            <h2 className="text-xl font-bold">Compare Careers</h2>
            <p className="text-sm text-muted-foreground">
              Pick 2-{MAX_COMPARE} careers from the full library to see them
              side-by-side. Your selection is saved on this device.
            </p>
          </div>

          {/* Career picker */}
          {careersLoading ? (
            <Card className="rounded-2xl">
              <CardContent className="space-y-3 p-6">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ) : (
            <ComparePicker
              careers={allCareers}
              compareIds={compareIds}
              onToggleCompare={toggleCompare}
              onClearAll={() => setCompareIds([])}
              selectedCareers={compareCareers}
            />
          )}

          {compareCareers.length >= 2 ? (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Showing side-by-side comparison of {compareCareers.length} careers.
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCompareIds([])}
                >
                  <X className="h-4 w-4" /> Clear all
                </Button>
              </div>
              <CompareTable careers={compareCareers} />
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Layers className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                {compareCareers.length === 0
                  ? "No careers selected yet"
                  : "Select at least 2 careers"}
              </h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Pick two or more careers from the search above to see them compared
                side-by-side across salary, skills, education path, and outlook.
              </p>
            </div>
          )}
        </TabsContent>

        {/* Tab 4 — Explore */}
        <TabsContent value="explore" className="no-print">
          <CareerExplorer
            careers={allCareers}
            isLoading={careersLoading}
            isError={careersError}
            compareIds={compareIds}
            onToggleCompare={toggleCompare}
          />
        </TabsContent>
      </Tabs>

      {/* Helper note */}
      <div className="mt-12 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 no-print">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <p className="text-sm text-muted-foreground">
          Want a deeper assessment? Take a{" "}
          <button
            onClick={() => useAppStore.getState().setView("tests")}
            className="font-medium text-primary underline hover:no-underline"
          >
            psychometric test
          </button>{" "}
          or browse our{" "}
          <button
            onClick={() => useAppStore.getState().setView("careers")}
            className="font-medium text-primary underline hover:no-underline"
          >
            full career library
          </button>
          .
        </p>
      </div>

      {/* Print-only report */}
      {result && (
        <PrintReport
          input={result.input}
          predictions={result.predictions}
          meta={result.meta}
          dateGenerated={dateGenerated}
        />
      )}
    </div>
  )
}

function EmptyPredictState({
  totalCareers,
  categories,
}: {
  totalCareers: number
  categories: string[]
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Sparkles className="h-7 w-7" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">Your predictions will appear here</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Fill in the form above with your education, skills, interests, and goals.
        We&apos;ll match you against all{" "}
        {totalCareers > 0 ? totalCareers : "149"} careers in the library in seconds.
      </p>
      {categories.length > 0 && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {categories.map((cat) => (
            <Badge key={cat} variant="outline">
              {cat}
            </Badge>
          ))}
          <Badge variant="outline">+more categories</Badge>
        </div>
      )}
    </div>
  )
}

export default CareerPredictorView
