"use client"

/**
 * Future Career Predictor — CareerPredictorView
 * ---------------------------------------------
 * Three-tab experience for the EduCompass "Future Career Predictor":
 *   1. Predict Your Career — input form + top-5 prediction cards
 *   2. Career Roadmaps    — expandable visual timelines for all 7 careers
 *   3. Compare Careers     — side-by-side comparison (sessionStorage persisted)
 *
 * Plus a print-friendly PDF report via window.print().
 *
 * No external AI APIs — the matching engine lives in /api/careers/predict
 * (pure rule-based scoring against a curated set of 7 emerging careers).
 */

import * as React from "react"
import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import {
  Brain,
  BarChart3,
  ShieldCheck,
  Bot,
  Cpu,
  Zap,
  Microscope,
  type LucideIcon,
  Sparkles,
  Compass,
  Target,
  Briefcase,
  GraduationCap,
  Award,
  BookOpen,
  TrendingUp,
  Wallet,
  Bookmark,
  BookmarkCheck,
  Plus,
  X,
  ChevronDown,
  Loader2,
  ArrowRight,
  ArrowUpRight,
  GitBranch,
  Layers,
  Download,
  CheckCircle2,
  CircleDot,
  LineChart,
  Lightbulb,
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import {
  EMERGING_CAREERS,
  type EmergingCareer,
  type CareerPredictionInput,
} from "@/lib/career-predictor"
import { cn } from "@/lib/utils"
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

// Lucide icon name → component mapping (career data ships with string keys)
const CAREER_ICONS: Record<string, LucideIcon> = {
  Brain,
  BarChart3,
  ShieldCheck,
  Bot,
  Cpu,
  Zap,
  Microscope,
}

function getCareerIcon(name: string): LucideIcon {
  return CAREER_ICONS[name] ?? Briefcase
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
  name: string
  className?: string
}) {
  return React.createElement(getCareerIcon(name), { className })
}

// sessionStorage keys
const COMPARE_KEY = "educompass:career-predictor:compare"
const SAVED_KEY = "educompass:career-predictor:saved"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type JobOpportunity = {
  role: string
  sector: string
  demand: "High" | "Very High" | "Growing"
}

type CareerProgressionStage = {
  stage: string
  title: string
  salaryRange: string
  description: string
}

type SalaryRange = {
  entry: string
  mid: string
  senior: string
  source: string
}

type RecommendedCourse = {
  id: string
  title: string
  level: string
  field: string | null
  duration: string | null
  avgFees: string | null
  skills: string[]
}

type CareerApiObject = EmergingCareer

type Prediction = {
  career: CareerApiObject
  score: number
  reasons: string[]
  recommendedCourses: RecommendedCourse[]
}

type PredictResponse = {
  predictions: Prediction[]
  input: CareerPredictionInput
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
// Career progression visual roadmap (vertical, 4 stages, gradient)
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
  stages: CareerProgressionStage[]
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
  const { career, score, reasons, recommendedCourses } = prediction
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
                <Badge variant="secondary" className="bg-primary/10 text-primary">
                  {career.category}
                </Badge>
                <CardTitle className="mt-1.5 text-2xl font-bold leading-tight">
                  {career.title}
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

          {/* Overview */}
          <section>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Overview
            </h4>
            <p className="text-sm leading-relaxed text-foreground/90">{career.overview}</p>
          </section>

          {/* Required qualifications */}
          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <GraduationCap className="h-3.5 w-3.5 text-primary" /> Required Qualifications
            </h4>
            <ul className="space-y-1.5">
              {career.requiredQualifications.map((q, i) => (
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
                {career.skills.map((s, i) => (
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
                {career.certifications.map((c, i) => (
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

          {/* Recommended courses */}
          {recommendedCourses.length > 0 && (
            <section>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" /> Recommended Courses
              </h4>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {recommendedCourses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setView("courses", { field: c.field ?? undefined, courseId: c.id })}
                    className="group text-left"
                  >
                    <div className="card-hover h-full rounded-xl border border-border bg-muted/30 p-3 transition-all">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold leading-tight text-foreground">
                          {c.title}
                        </p>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-primary opacity-0 transition-opacity group-hover:opacity-100" />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {c.level && (
                          <Badge variant="outline" className="text-[10px]">{c.level}</Badge>
                        )}
                        {c.duration && (
                          <Badge variant="outline" className="text-[10px]">{c.duration}</Badge>
                        )}
                      </div>
                      {c.avgFees && (
                        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                          <Wallet className="h-3 w-3" /> {c.avgFees}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Job opportunities */}
          {career.jobOpportunities.length > 0 && (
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
                    {career.jobOpportunities.map((j, i) => (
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
          {career.careerProgression.length > 0 && (
            <section>
              <h4 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <GitBranch className="h-3.5 w-3.5 text-primary" /> Career Progression Roadmap
              </h4>
              <CareerProgression stages={career.careerProgression} />
            </section>
          )}

          {/* Salary ranges */}
          <section>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Wallet className="h-3.5 w-3.5 text-primary" /> Salary Ranges
            </h4>
            <div className="grid gap-3 sm:grid-cols-3">
              <SalaryStat label="Entry" value={career.salaryRange.entry} />
              <SalaryStat label="Mid" value={career.salaryRange.mid} highlight />
              <SalaryStat label="Senior" value={career.salaryRange.senior} />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Source: {career.salaryRange.source}
            </p>
          </section>

          {/* Industry trends */}
          {career.industryTrends.length > 0 && (
            <section>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <LineChart className="h-3.5 w-3.5 text-primary" /> Industry Trends
              </h4>
              <ul className="space-y-2">
                {career.industryTrends.map((t, i) => (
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
// Tab 2 — Career Roadmaps (expandable)
// ---------------------------------------------------------------------------

function RoadmapCard({
  career,
  expanded,
  onToggle,
}: {
  career: EmergingCareer
  expanded: boolean
  onToggle: () => void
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
            <h3 className="text-base font-semibold leading-tight">{career.title}</h3>
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              {career.category}
            </Badge>
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Wallet className="h-3 w-3" />
            Entry {career.salaryRange.entry} · Mid {career.salaryRange.mid} · Senior {career.salaryRange.senior}
          </p>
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
              <p className="text-sm leading-relaxed text-foreground/90">{career.overview}</p>

              <div>
                <h4 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <GitBranch className="h-3.5 w-3.5 text-primary" /> Career Progression
                </h4>
                <CareerProgression stages={career.careerProgression} />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <section>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
                    <Layers className="h-3.5 w-3.5" /> Skills
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {career.skills.map((s, i) => (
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
                    {career.certifications.map((c, i) => (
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

function CompareTable({ careers }: { careers: EmergingCareer[] }) {
  if (careers.length < 2) return null

  const rows: {
    label: string
    render: (c: EmergingCareer) => React.ReactNode
  }[] = [
    {
      label: "Overview",
      render: (c) => <p className="max-w-xs text-xs leading-relaxed">{c.overview}</p>,
    },
    {
      label: "Required Qualifications",
      render: (c) => (
        <ul className="space-y-1 text-xs">
          {c.requiredQualifications.slice(0, 4).map((q, i) => (
            <li key={i} className="flex items-start gap-1">
              <CircleDot className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
              <span>{q}</span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      label: "Skills",
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {c.skills.slice(0, 6).map((s, i) => (
            <Badge key={i} className="bg-violet-500/10 text-violet-700 dark:text-violet-300">
              {s}
            </Badge>
          ))}
          {c.skills.length > 6 && (
            <Badge variant="outline">+{c.skills.length - 6}</Badge>
          )}
        </div>
      ),
    },
    {
      label: "Certifications",
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {c.certifications.slice(0, 4).map((s, i) => (
            <Badge key={i} className="bg-amber-500/10 text-amber-700 dark:text-amber-300">
              {s}
            </Badge>
          ))}
          {c.certifications.length > 4 && (
            <Badge variant="outline">+{c.certifications.length - 4}</Badge>
          )}
        </div>
      ),
    },
    {
      label: "Entry Salary",
      render: (c) => <span className="font-mono text-xs font-medium">{c.salaryRange.entry}</span>,
    },
    {
      label: "Mid Salary",
      render: (c) => <span className="font-mono text-xs font-medium text-primary">{c.salaryRange.mid}</span>,
    },
    {
      label: "Senior Salary",
      render: (c) => <span className="font-mono text-xs font-medium">{c.salaryRange.senior}</span>,
    },
    {
      label: "Job Demand",
      render: (c) => {
        const counts = c.jobOpportunities.reduce(
          (acc, j) => {
            acc[j.demand] = (acc[j.demand] || 0) + 1
            return acc
          },
          {} as Record<string, number>,
        )
        return (
          <div className="flex flex-wrap gap-1">
            {Object.entries(counts).map(([k, v]) => (
              <Badge key={k} variant="outline" className="text-[10px]">
                {v} {k}
              </Badge>
            ))}
          </div>
        )
      },
    },
    {
      label: "Top Sectors",
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {[...new Set(c.jobOpportunities.map((j) => j.sector))].slice(0, 4).map((s, i) => (
            <Badge key={i} variant="secondary" className="text-[10px]">
              {s}
            </Badge>
          ))}
        </div>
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
                        <p className="text-sm font-semibold leading-tight">{c.title}</p>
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

// ---------------------------------------------------------------------------
// Tab 1 — Prediction form
// ---------------------------------------------------------------------------

function PredictionForm({
  onPredicted,
  initialInput,
}: {
  onPredicted: (res: PredictResponse) => void
  initialInput?: CareerPredictionInput
}) {
  const [education, setEducation] = useState<string>(initialInput?.currentEducation || "12th")
  const [stream, setStream] = useState<string>(initialInput?.stream || "Science")
  const [subjects, setSubjects] = useState<string[]>(initialInput?.subjects || [])
  const [skills, setSkills] = useState<string[]>(initialInput?.skills || [])
  const [interests, setInterests] = useState<string[]>(initialInput?.interests || [])
  const [goals, setGoals] = useState<string[]>(initialInput?.careerGoals || [])

  const mutation = useMutation({
    mutationFn: async (input: CareerPredictionInput) => {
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
    const input: CareerPredictionInput = {
      currentEducation: education,
      stream,
      subjects,
      skills,
      interests,
      careerGoals: goals,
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

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" /> Tell us about yourself
        </div>
        <CardTitle className="text-2xl">Predict Your Future Career</CardTitle>
        <CardDescription>
          Fill in your profile below and our rule-based engine will match you with
          emerging careers — no AI APIs, just smart scoring against 7 in-demand
          paths.
        </CardDescription>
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
  dateGenerated,
}: {
  input: CareerPredictionInput
  predictions: Prediction[]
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
                    {i + 1}. {p.career.title}
                  </h3>
                  <span className="text-sm font-bold">{p.score}/100</span>
                </div>
                <p className="mt-1 text-xs text-gray-700">{p.career.category}</p>
                {p.reasons.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-sm">
                    {p.reasons.map((r, ri) => (
                      <li key={ri}>{r}</li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-xs leading-relaxed text-gray-800">
                  {p.career.overview}
                </p>
                <p className="mt-2 text-xs text-gray-700">
                  <strong>Salary:</strong> Entry {p.career.salaryRange.entry} · Mid{" "}
                  {p.career.salaryRange.mid} · Senior {p.career.salaryRange.senior}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <footer className="border-t pt-3 text-[10px] text-gray-600">
          This report was generated by EduCompass using a rule-based career-matching
          engine. Salaries and trends are indicative and sourced from public market
          reports. Always consult a career counsellor for personalised guidance.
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

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function CareerPredictorView() {
  const [activeTab, setActiveTab] = useState<"predict" | "roadmaps" | "compare">("predict")
  const [result, setResult] = useState<PredictResponse | null>(null)
  const [savedIds, setSavedIds] = useState<string[]>(() => readSessionSet(SAVED_KEY))
  const [compareIds, setCompareIds] = useState<string[]>(() => readSessionSet(COMPARE_KEY))
  const [expandedRoadmapId, setExpandedRoadmapId] = useState<string | null>(
    EMERGING_CAREERS[0]?.id ?? null,
  )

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
      if (prev.length >= 3) {
        toast.message("Compare limit reached", {
          description: "You can compare up to 3 careers at a time.",
        })
        return prev
      }
      return [...prev, id]
    })
  }

  const compareCareers = EMERGING_CAREERS.filter((c) => compareIds.includes(c.id)).sort(
    (a, b) => compareIds.indexOf(a.id) - compareIds.indexOf(b.id),
  )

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
          Match your education, skills, and interests against 7 emerging high-growth
          careers. Each prediction includes a compatibility score, progression roadmap,
          salary ranges, and curated course recommendations.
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
          </TabsList>

          <Button variant="outline" size="sm" onClick={handleDownloadReport} disabled={!result}>
            <Download className="h-4 w-4" /> Download Report
          </Button>
        </div>

        {/* Tab 1 — Predict */}
        <TabsContent value="predict" className="space-y-8">
          <div className="no-print">
            <PredictionForm onPredicted={handlePredicted} />
          </div>

          <div id="predict-results" className="no-print">
            {!result && (
              <EmptyPredictState />
            )}

            {/* Loading skeletons are driven by mutation state inside PredictionForm,
                so we only show them if a result is expected but missing.
                The mutation handles its own pending UI in the submit button. */}

            {result && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">Your Top {result.predictions.length} Career Matches</h2>
                    <p className="text-sm text-muted-foreground">
                      Ranked by compatibility score · {dateGenerated}
                    </p>
                  </div>
                </div>

                {result.predictions.map((p, i) => (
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
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 2 — Roadmaps */}
        <TabsContent value="roadmaps" className="space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Career Roadmaps</h2>
              <p className="text-sm text-muted-foreground">
                Explore the full progression timeline for each emerging career.
              </p>
            </div>
            <Badge variant="secondary">{EMERGING_CAREERS.length} careers</Badge>
          </div>

          <div className="space-y-3">
            {EMERGING_CAREERS.map((c) => (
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
        </TabsContent>

        {/* Tab 3 — Compare */}
        <TabsContent value="compare" className="space-y-5 no-print">
          <div>
            <h2 className="text-xl font-bold">Compare Careers</h2>
            <p className="text-sm text-muted-foreground">
              Pick 2-3 careers below to see them side-by-side. Your selection is
              saved on this device.
            </p>
          </div>

          {/* Career picker */}
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">Select careers to compare ({compareIds.length}/3)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {EMERGING_CAREERS.map((c) => {
                  const checked = compareIds.includes(c.id)
                  return (
                    <label
                      key={c.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all",
                        checked
                          ? "border-primary bg-primary/5"
                          : "border-border bg-background hover:border-primary/40 hover:bg-accent/40",
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleCompare(c.id)}
                      />
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <CareerIcon name={c.icon} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-tight">{c.title}</p>
                        <p className="text-[11px] text-muted-foreground">{c.category}</p>
                      </div>
                    </label>
                  )
                })}
              </div>
            </CardContent>
          </Card>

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
                Pick two or more careers from the list above to see them compared
                side-by-side across salaries, skills, demand, and more.
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Helper note */}
      <div className="mt-12 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 no-print">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">How it works:</span> Our
          rule-based engine scores each career on 5 dimensions — career goals (30%),
          interests (25%), skills (20%), subjects (15%), and stream (10%). No
          external AI APIs. Want a deeper assessment? Take a{" "}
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
          dateGenerated={dateGenerated}
        />
      )}
    </div>
  )
}

function EmptyPredictState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Sparkles className="h-7 w-7" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">Your predictions will appear here</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Fill in the form above with your education, skills, interests, and goals.
        We&apos;ll match you against 7 emerging high-growth careers in seconds.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {EMERGING_CAREERS.slice(0, 5).map((c) => {
          return (
            <Badge key={c.id} variant="outline" className="gap-1">
              <CareerIcon name={c.icon} className="h-3 w-3 text-primary" /> {c.title}
            </Badge>
          )
        })}
        <Badge variant="outline">+{EMERGING_CAREERS.length - 5} more</Badge>
      </div>
    </div>
  )
}

export default CareerPredictorView
