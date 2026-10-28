"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  FileText,
  Flag,
  FlaskConical,
  GraduationCap,
  Languages,
  ListChecks,
  Lock,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  EXAMS,
  DIAGNOSTIC_EXAM,
  getExamById,
  getQuestionsForExam,
  filterByDifficulty,
  LENGTH_TIME_LIMITS_SECONDS,
  LENGTH_QUESTION_COUNTS,
  type ExamMeta,
  type MockQuestion,
  type QuestionDifficulty,
} from "@/lib/mock-tests-data"

// ---------------------------------------------------------------------------
// Icon resolver — map string icon name from the data file to a lucide component
// ---------------------------------------------------------------------------
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  FileText,
  BookOpen,
  Languages,
  GraduationCap,
  Calculator,
  ClipboardCheck,
  Brain,
  TrendingUp,
  Stethoscope,
  FlaskConical,
  Compass,
}

function ExamIcon({ name, className }: { name: string; className?: string }) {
  const Cmp = ICON_MAP[name] ?? FileText
  return <Cmp className={className} />
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type WizardStep = "select" | "configure" | "test" | "results"

type Level = QuestionDifficulty
type Length = "10" | "20" | "40" | "full"
type Mode = "practice" | "exam"

type TestConfig = {
  examId: string
  level: Level
  length: Length
  mode: Mode
}

type Answers = Record<number, number> // question index -> selected option index
type Flags = Record<number, boolean>

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatTime(seconds: number): string {
  if (seconds < 0) seconds = 0
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Build the actual test question list from the bank, based on exam/level/length.
function buildTestQuestions(examId: string, level: Level, length: Length): MockQuestion[] {
  const pool = getQuestionsForExam(examId)
  const filtered = filterByDifficulty(pool, level)
  const target = LENGTH_QUESTION_COUNTS[length]
  // If the pool is smaller than the target, repeat questions (in shuffled order) to fill.
  // Otherwise shuffle and slice to target length.
  if (filtered.length === 0) return []
  if (filtered.length >= target) {
    return shuffle(filtered).slice(0, target)
  }
  // Need to repeat. Cycle through shuffled copies.
  const result: MockQuestion[] = []
  let copy = shuffle(filtered)
  while (result.length < target) {
    for (const q of copy) {
      if (result.length >= target) break
      result.push(q)
    }
    copy = shuffle(filtered)
  }
  return result
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------
export function MockTestsView() {
  const setView = useAppStore((s) => s.setView)

  const [step, setStep] = React.useState<WizardStep>("select")
  const [selectedExamId, setSelectedExamId] = React.useState<string | null>(null)
  const [config, setConfig] = React.useState<TestConfig | null>(null)
  const [questions, setQuestions] = React.useState<MockQuestion[]>([])
  const [answers, setAnswers] = React.useState<Answers>({})
  const [flags, setFlags] = React.useState<Flags>({})
  const [current, setCurrent] = React.useState(0)
  const [timeLeft, setTimeLeft] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>(0)
  const [finishedAt, setFinishedAt] = React.useState<number | null>(null)

  // ----- Handlers -----
  function handleSelectExam(examId: string) {
    setSelectedExamId(examId)
    setStep("configure")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function handleStartTest(cfg: TestConfig) {
    const qs = buildTestQuestions(cfg.examId, cfg.level, cfg.length)
    if (qs.length === 0) {
      toast.error("No questions available for this exam yet. Please pick another exam.")
      return
    }
    setConfig(cfg)
    setQuestions(qs)
    setAnswers({})
    setFlags({})
    setCurrent(0)
    setStartedAt(Date.now())
    setFinishedAt(null)
    setTimeLeft(LENGTH_TIME_LIMITS_SECONDS[cfg.length])
    setStep("test")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function handleSubmitTest() {
    setFinishedAt(Date.now())
    setStep("results")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function handleRetake() {
    if (!config) return
    handleStartTest(config)
  }

  function handleAnotherExam() {
    setConfig(null)
    setQuestions([])
    setAnswers({})
    setFlags({})
    setCurrent(0)
    setSelectedExamId(null)
    setStep("select")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function handleBackToHome() {
    setView("home")
  }

  // ----- Render -----
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <Header step={step} />
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          {step === "select" && (
            <SelectExamStep
              onSelect={handleSelectExam}
              onDiagnostic={() => handleSelectExam("diagnostic")}
            />
          )}
          {step === "configure" && selectedExamId && (
            <ConfigureStep
              examId={selectedExamId}
              onBack={() => {
                setSelectedExamId(null)
                setStep("select")
              }}
              onStart={handleStartTest}
            />
          )}
          {step === "test" && config && (
            <TestStep
              questions={questions}
              answers={answers}
              setAnswers={setAnswers}
              flags={flags}
              setFlags={setFlags}
              current={current}
              setCurrent={setCurrent}
              timeLeft={timeLeft}
              setTimeLeft={setTimeLeft}
              mode={config.mode}
              onSubmit={handleSubmitTest}
            />
          )}
          {step === "results" && config && finishedAt && (
            <ResultsStep
              exam={getExamById(config.examId)}
              questions={questions}
              answers={answers}
              startedAt={startedAt}
              finishedAt={finishedAt}
              onRetake={handleRetake}
              onAnotherExam={handleAnotherExam}
              onBackHome={handleBackToHome}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------
function Header({ step }: { step: WizardStep }) {
  const steps: { id: WizardStep; label: string }[] = [
    { id: "select", label: "Choose Exam" },
    { id: "configure", label: "Configure" },
    { id: "test", label: "Take Test" },
    { id: "results", label: "Results" },
  ]
  const activeIdx = steps.findIndex((s) => s.id === step)

  return (
    <div className="mb-8 space-y-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <ClipboardCheck className="h-4 w-4 text-primary" />
        Free Practice Tests
      </div>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        <span className="gradient-text">Mock Tests</span> & Practice Exams
      </h1>
      <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
        Choose your exam, set your level and test length, then take a timed practice run with
        instant explanations or exam-simulation scoring. No payment required.
      </p>
      <div className="flex flex-wrap items-center gap-2 pt-2">
        {steps.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2">
            <div
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors",
                i < activeIdx && "bg-primary text-primary-foreground",
                i === activeIdx && "bg-primary text-primary-foreground ring-2 ring-primary/30",
                i > activeIdx && "bg-muted text-muted-foreground",
              )}
            >
              {i < activeIdx ? "✓" : i + 1}
            </div>
            <span
              className={cn(
                "hidden text-xs font-medium sm:inline",
                i === activeIdx ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {s.label}
            </span>
            {i < steps.length - 1 && (
              <div className="hidden h-px w-6 bg-border sm:block" />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Step 1 — Choose Exam
// ---------------------------------------------------------------------------
function SelectExamStep({
  onSelect,
  onDiagnostic,
}: {
  onSelect: (examId: string) => void
  onDiagnostic: () => void
}) {
  const categories: ExamMeta["category"][] = [
    "English Proficiency",
    "Undergraduate",
    "Graduate",
    "MBA",
    "Medicine",
    "Language",
  ]

  return (
    <div className="space-y-8">
      {/* Diagnostic CTA */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Compass className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold">Not sure which exam to take?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try the General Diagnostic — a short mixed-skill check across vocabulary, grammar and
              reading that helps you find your starting level.
            </p>
          </div>
          <Button onClick={onDiagnostic} className="shrink-0">
            <Sparkles className="mr-2 h-4 w-4" />
            Take Diagnostic
          </Button>
        </CardContent>
      </Card>

      {categories.map((cat) => {
        const exams = EXAMS.filter((e) => e.category === cat)
        if (exams.length === 0) return null
        return (
          <section key={cat} className="space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-semibold">{cat}</h2>
              <Badge variant="secondary">{exams.length}</Badge>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {exams.map((exam) => (
                <ExamCard key={exam.id} exam={exam} onSelect={() => onSelect(exam.id)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function ExamCard({ exam, onSelect }: { exam: ExamMeta; onSelect: () => void }) {
  return (
    <Card
      className="card-hover cursor-pointer border-border/60 transition-colors hover:border-primary/40"
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect()
        }
      }}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ExamIcon name={exam.icon} className="h-5 w-5" />
          </div>
          <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
            {exam.category}
          </Badge>
        </div>
        <CardTitle className="mt-2 text-base">{exam.name}</CardTitle>
        <CardDescription className="line-clamp-2 text-xs">
          {exam.description}
        </CardDescription>
      </CardHeader>
      <CardContent className="pb-3">
        <div className="flex flex-wrap gap-1">
          {exam.sections.slice(0, 4).map((s) => (
            <Badge key={s} variant="secondary" className="text-[10px] font-normal">
              {s}
            </Badge>
          ))}
          {exam.sections.length > 4 && (
            <Badge variant="secondary" className="text-[10px] font-normal">
              +{exam.sections.length - 4}
            </Badge>
          )}
        </div>
      </CardContent>
      <CardFooter className="pt-0">
        <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {exam.defaultDurationLabel}
          </span>
          <span className="font-medium text-primary">
            Start <ArrowRight className="ml-0.5 inline h-3 w-3" />
          </span>
        </div>
      </CardFooter>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Step 2 — Configure Test
// ---------------------------------------------------------------------------
function ConfigureStep({
  examId,
  onBack,
  onStart,
}: {
  examId: string
  onBack: () => void
  onStart: (cfg: TestConfig) => void
}) {
  const exam = examId === "diagnostic" ? DIAGNOSTIC_EXAM : getExamById(examId)
  const [level, setLevel] = React.useState<Level | null>(null)
  const [length, setLength] = React.useState<Length | null>(null)
  const [mode, setMode] = React.useState<Mode | null>(null)

  // Diagnostic auto-config: short practice test, 10 questions, beginner mix.
  React.useEffect(() => {
    if (examId === "diagnostic") {
      setLevel("beginner")
      setLength("10")
      setMode("practice")
    }
  }, [examId])

  if (!exam) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-sm text-muted-foreground">
          Exam not found.{" "}
          <Button variant="link" className="h-auto p-0" onClick={onBack}>
            Go back
          </Button>
        </CardContent>
      </Card>
    )
  }

  const ready = level && length && mode

  const levels: { id: Level; label: string; desc: string }[] = [
    { id: "beginner", label: "Beginner", desc: "Foundational questions to build confidence" },
    { id: "intermediate", label: "Intermediate", desc: "Mix of foundational & standard questions" },
    { id: "exam-level", label: "Exam-level", desc: "Full difficulty range, including hard items" },
  ]

  const lengths: { id: Length; label: string; desc: string }[] = [
    { id: "10", label: "10 questions", desc: "~10 min quick check" },
    { id: "20", label: "20 questions", desc: "~20 min focused practice" },
    { id: "40", label: "40 questions", desc: "~40 min deep practice" },
    { id: "full", label: "Full-length", desc: "60 min simulated exam" },
  ]

  const modes: { id: Mode; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
    {
      id: "practice",
      label: "Practice mode",
      desc: "See answers & explanations right after each question",
      icon: BookOpen,
    },
    {
      id: "exam",
      label: "Exam simulation",
      desc: "Answers revealed only at the end — timed, with flagging",
      icon: Lock,
    },
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to exam list
      </button>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ExamIcon name={exam.icon} className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-xl">{exam.name}</CardTitle>
              <CardDescription className="mt-1">
                {exam.description}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Level */}
      <ConfigSection title="1. Your current level" subtitle="We'll match question difficulty to your level.">
        <div className="grid gap-3 sm:grid-cols-3">
          {levels.map((l) => (
            <SelectableCard
              key={l.id}
              active={level === l.id}
              onClick={() => setLevel(l.id)}
              title={l.label}
              desc={l.desc}
            />
          ))}
        </div>
      </ConfigSection>

      {/* Length */}
      <ConfigSection title="2. Test length" subtitle="Pick how long you want the test to be.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {lengths.map((l) => (
            <SelectableCard
              key={l.id}
              active={length === l.id}
              onClick={() => setLength(l.id)}
              title={l.label}
              desc={l.desc}
              compact
            />
          ))}
        </div>
      </ConfigSection>

      {/* Mode */}
      <ConfigSection title="3. Mode" subtitle="Practice for learning, simulation for the real feel.">
        <div className="grid gap-3 sm:grid-cols-2">
          {modes.map((m) => (
            <SelectableCard
              key={m.id}
              active={mode === m.id}
              onClick={() => setMode(m.id)}
              title={m.label}
              desc={m.desc}
              icon={m.icon}
              accent={m.id === "practice" ? "emerald" : "amber"}
            />
          ))}
        </div>
      </ConfigSection>

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Choose another exam
        </Button>
        <Button
          size="lg"
          disabled={!ready}
          onClick={() => ready && onStart({ examId, level, length, mode })}
          className="sm:min-w-[180px]"
        >
          Start Test
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

function ConfigSection({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}

function SelectableCard({
  active,
  onClick,
  title,
  desc,
  icon: Icon,
  compact,
  accent,
}: {
  active: boolean
  onClick: () => void
  title: string
  desc: string
  icon?: React.ComponentType<{ className?: string }>
  compact?: boolean
  accent?: "emerald" | "amber"
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative w-full rounded-xl border p-4 text-left transition-all",
        active
          ? accent === "amber"
            ? "border-amber-500/60 bg-amber-500/5 ring-2 ring-amber-500/20"
            : "border-primary/60 bg-primary/5 ring-2 ring-primary/20"
          : "border-border bg-card hover:border-primary/40 hover:bg-accent/40",
      )}
    >
      <div className="flex items-start gap-3">
        {Icon && (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              active
                ? accent === "amber"
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  : "bg-primary/15 text-primary"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className={cn("font-medium", compact ? "text-sm" : "text-sm")}>{title}</span>
            {active && (
              <CheckCircle2
                className={cn(
                  "h-4 w-4",
                  accent === "amber" ? "text-amber-500" : "text-primary",
                )}
              />
            )}
          </div>
          <p className={cn("mt-0.5 text-muted-foreground", compact ? "text-[11px]" : "text-xs")}>
            {desc}
          </p>
        </div>
      </div>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Step 3 — Take the Test
// ---------------------------------------------------------------------------
function TestStep({
  questions,
  answers,
  setAnswers,
  flags,
  setFlags,
  current,
  setCurrent,
  timeLeft,
  setTimeLeft,
  mode,
  onSubmit,
}: {
  questions: MockQuestion[]
  answers: Answers
  setAnswers: React.Dispatch<React.SetStateAction<Answers>>
  flags: Flags
  setFlags: React.Dispatch<React.SetStateAction<Flags>>
  current: number
  setCurrent: React.Dispatch<React.SetStateAction<number>>
  timeLeft: number
  setTimeLeft: React.Dispatch<React.SetStateAction<number>>
  mode: Mode
  onSubmit: () => void
}) {
  const total = questions.length
  const q = questions[current]
  const answeredCount = Object.keys(answers).length
  const isPractice = mode === "practice"

  // ----- Timer -----
  React.useEffect(() => {
    if (timeLeft <= 0) {
      toast.info("Time's up — submitting your test.")
      onSubmit()
      return
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [timeLeft])

  // ----- Auto-submit when all answered -----
  React.useEffect(() => {
    if (answeredCount === total && !isPractice) {
      // small delay so the user sees the last selection register
      const t = setTimeout(() => {
        toast.success("All questions answered — submitting your test.")
        onSubmit()
      }, 600)
      return () => clearTimeout(t)
    }
  }, [answeredCount, total, isPractice])

  if (!q) return null

  const selected = answers[current]
  const hasAnswered = selected !== undefined
  const showFeedback = isPractice && hasAnswered
  const isCorrect = showFeedback && selected === q.correctIndex
  const isFlagged = !!flags[current]
  const progress = ((current + (hasAnswered ? 1 : 0)) / total) * 100

  function selectOption(optIdx: number) {
    if (isPractice && hasAnswered) return // lock answer in practice mode after selection
    setAnswers((a) => ({ ...a, [current]: optIdx }))
  }

  function goNext() {
    if (current < total - 1) {
      setCurrent((c) => c + 1)
      window.scrollTo({ top: 0, behavior: "smooth" })
    } else {
      onSubmit()
    }
  }

  function goPrev() {
    if (current > 0) {
      setCurrent((c) => c - 1)
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  function toggleFlag() {
    setFlags((f) => ({ ...f, [current]: !f[current] }))
  }

  const lowTime = timeLeft <= 60
  const accent = isPractice ? "emerald" : "amber"
  const timerColor = lowTime
    ? "text-destructive"
    : accent === "amber"
      ? "text-amber-600 dark:text-amber-400"
      : "text-primary"

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      {/* Main column */}
      <div className="space-y-4">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Badge
              variant="outline"
              className={cn(
                "uppercase tracking-wide",
                isPractice
                  ? "border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                  : "border-amber-500/30 text-amber-700 dark:text-amber-400",
              )}
            >
              {isPractice ? "Practice" : "Exam"}
            </Badge>
            <span className="text-muted-foreground">
              Question {current + 1} of {total}
            </span>
          </div>
          <div className={cn("flex items-center gap-1.5 font-mono text-sm font-semibold", timerColor)}>
            <Clock className="h-4 w-4" />
            {formatTime(timeLeft)}
          </div>
        </div>

        {/* Progress */}
        <div className="space-y-1.5">
          <Progress value={progress} className={isPractice ? "" : "[&>[data-slot=progress-indicator]]:bg-amber-500"} />
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>
              {answeredCount} / {total} answered
            </span>
            <span>{Math.round(progress)}%</span>
          </div>
        </div>

        {/* Question card */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="text-[10px] uppercase tracking-wide">
                {q.section}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                {q.topic}
              </Badge>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] capitalize",
                  q.difficulty === "exam-level" && "border-destructive/30 text-destructive",
                  q.difficulty === "intermediate" && "border-amber-500/30 text-amber-700 dark:text-amber-400",
                  q.difficulty === "beginner" && "border-emerald-500/30 text-emerald-700 dark:text-emerald-400",
                )}
              >
                {q.difficulty}
              </Badge>
              {!isPractice && (
                <Button
                  size="sm"
                  variant={isFlagged ? "default" : "outline"}
                  className="ml-auto h-7 text-xs"
                  onClick={toggleFlag}
                >
                  <Flag className={cn("mr-1 h-3 w-3", isFlagged && "fill-current")} />
                  {isFlagged ? "Flagged" : "Flag"}
                </Button>
              )}
            </div>
            <CardTitle className="mt-3 whitespace-pre-line text-base font-semibold leading-relaxed">
              {q.question}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {q.options.map((opt, idx) => {
              const isSelected = selected === idx
              const isCorrectOpt = idx === q.correctIndex
              const showCorrect = showFeedback && isCorrectOpt
              const showWrong = showFeedback && isSelected && !isCorrectOpt

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => selectOption(idx)}
                  disabled={isPractice && hasAnswered}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-all",
                    !showFeedback && isSelected && "border-primary bg-primary/5 ring-1 ring-primary/40",
                    !showFeedback && !isSelected && "border-border hover:border-primary/40 hover:bg-accent/40",
                    showCorrect && "border-emerald-500/60 bg-emerald-500/10",
                    showWrong && "border-destructive/60 bg-destructive/10",
                    !showCorrect && !showWrong && isSelected && showFeedback && "border-muted",
                    isPractice && hasAnswered && "cursor-default",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                      !showFeedback && isSelected && "border-primary bg-primary text-primary-foreground",
                      !showFeedback && !isSelected && "border-muted-foreground/40 text-muted-foreground",
                      showCorrect && "border-emerald-500 bg-emerald-500 text-white",
                      showWrong && "border-destructive bg-destructive text-destructive-foreground",
                      !showCorrect && !showWrong && isSelected && showFeedback && "border-muted-foreground/40 text-muted-foreground",
                    )}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="flex-1 pt-0.5 leading-relaxed">{opt}</span>
                  {showCorrect && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />}
                  {showWrong && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
                </button>
              )
            })}

            {/* Practice mode feedback */}
            {showFeedback && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "mt-3 rounded-lg border p-3 text-sm",
                  isCorrect
                    ? "border-emerald-500/40 bg-emerald-500/5"
                    : "border-destructive/40 bg-destructive/5",
                )}
              >
                <div className="mb-1 flex items-center gap-1.5 font-semibold">
                  {isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive" />
                  )}
                  {isCorrect ? "Correct!" : "Not quite."}
                </div>
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">Explanation: </span>
                  {q.explanation}
                </p>
              </motion.div>
            )}
          </CardContent>
        </Card>

        {/* Nav */}
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" onClick={goPrev} disabled={current === 0}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Previous
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onSubmit}>
              <Trophy className="mr-2 h-4 w-4" />
              Submit Test
            </Button>
            <Button onClick={goNext}>
              {current === total - 1 ? (
                <>
                  Finish
                  <Trophy className="ml-2 h-4 w-4" />
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Question palette (sidebar) */}
      <div className="lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <ListChecks className="h-4 w-4 text-primary" />
              Question Palette
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-5">
              {questions.map((qq, i) => {
                const ans = answers[i] !== undefined
                const isCurrent = i === current
                const flagged = flags[i]
                return (
                  <button
                    key={qq.id + i}
                    type="button"
                    onClick={() => {
                      setCurrent(i)
                      window.scrollTo({ top: 0, behavior: "smooth" })
                    }}
                    className={cn(
                      "relative flex h-8 w-full items-center justify-center rounded-md border text-xs font-semibold transition-all",
                      isCurrent && "ring-2 ring-primary/60 ring-offset-1 ring-offset-background",
                      ans
                        ? isPractice
                          ? answers[i] === qq.correctIndex
                            ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-destructive/50 bg-destructive/15 text-destructive"
                          : "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted/40 text-muted-foreground hover:bg-muted",
                    )}
                    title={`Question ${i + 1}${ans ? " (answered)" : ""}`}
                  >
                    {i + 1}
                    {flagged && (
                      <Flag className="absolute -right-1 -top-1 h-3 w-3 fill-amber-500 text-amber-500" />
                    )}
                  </button>
                )
              })}
            </div>
            <div className="space-y-1 border-t pt-3 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm bg-primary" />
                Answered
              </div>
              {!isPractice && (
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-muted" />
                  Unanswered
                </div>
              )}
              {isPractice && (
                <>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-emerald-500/30" />
                    Correct (practice)
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-destructive/30" />
                    Incorrect (practice)
                  </div>
                </>
              )}
              {!isPractice && (
                <div className="flex items-center gap-2">
                  <Flag className="h-3 w-3 fill-amber-500 text-amber-500" />
                  Flagged for review
                </div>
              )}
            </div>
            <Button variant="default" className="w-full" onClick={onSubmit}>
              <Trophy className="mr-2 h-4 w-4" />
              Submit Test
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Step 4 — Results
// ---------------------------------------------------------------------------
function ResultsStep({
  exam,
  questions,
  answers,
  startedAt,
  finishedAt,
  onRetake,
  onAnotherExam,
  onBackHome,
}: {
  exam: ExamMeta | undefined
  questions: MockQuestion[]
  answers: Answers
  startedAt: number
  finishedAt: number
  onRetake: () => void
  onAnotherExam: () => void
  onBackHome: () => void
}) {
  const total = questions.length
  const correct = questions.reduce((acc, q, i) => acc + (answers[i] === q.correctIndex ? 1 : 0), 0)
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0
  const timeTakenSec = Math.max(0, Math.round((finishedAt - startedAt) / 1000))

  // ----- Section accuracy -----
  const sectionStats = React.useMemo(() => {
    const map: Record<string, { correct: number; total: number }> = {}
    questions.forEach((q, i) => {
      if (!map[q.section]) map[q.section] = { correct: 0, total: 0 }
      map[q.section].total++
      if (answers[i] === q.correctIndex) map[q.section].correct++
    })
    return Object.entries(map).map(([section, s]) => ({
      section,
      correct: s.correct,
      total: s.total,
      pct: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    }))
  }, [questions, answers])

  // ----- Topic accuracy -----
  const topicStats = React.useMemo(() => {
    const map: Record<string, { correct: number; total: number }> = {}
    questions.forEach((q, i) => {
      if (!map[q.topic]) map[q.topic] = { correct: 0, total: 0 }
      map[q.topic].total++
      if (answers[i] === q.correctIndex) map[q.topic].correct++
    })
    return Object.entries(map)
      .map(([topic, s]) => ({
        topic,
        correct: s.correct,
        total: s.total,
        pct: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      }))
      .sort((a, b) => a.pct - b.pct)
  }, [questions, answers])

  const weakTopics = topicStats.filter((t) => t.pct < 60)
  const strongTopics = topicStats.filter((t) => t.pct >= 80)

  const scoreColor =
    pct >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : pct >= 60
        ? "text-amber-600 dark:text-amber-400"
        : "text-destructive"

  const scoreBadge =
    pct >= 80 ? "Excellent" : pct >= 60 ? "Good — keep going" : "Needs work"

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Score summary */}
      <Card className="overflow-hidden">
        <div
          className={cn(
            "h-2 w-full",
            pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-destructive",
          )}
        />
        <CardHeader>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Trophy className="h-4 w-4 text-amber-500" />
            Test Complete
          </div>
          <CardTitle className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-2xl">
            {exam?.name ?? "Mock Test"}
            <span className="text-sm font-normal text-muted-foreground">Results</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {/* Big score */}
            <div className="sm:col-span-1 flex flex-col items-center justify-center rounded-xl border bg-muted/30 p-6 text-center">
              <div className={cn("text-5xl font-bold tabular-nums", scoreColor)}>{pct}%</div>
              <div className="mt-1 text-sm text-muted-foreground">
                {correct} / {total} correct
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "mt-2",
                  pct >= 80
                    ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                    : pct >= 60
                      ? "border-amber-500/40 text-amber-700 dark:text-amber-400"
                      : "border-destructive/40 text-destructive",
                )}
              >
                {scoreBadge}
              </Badge>
            </div>
            {/* Quick stats */}
            <div className="sm:col-span-2 grid grid-cols-2 gap-3">
              <StatTile
                icon={Target}
                label="Accuracy"
                value={`${pct}%`}
                tone={pct >= 80 ? "emerald" : pct >= 60 ? "amber" : "destructive"}
              />
              <StatTile
                icon={CheckCircle2}
                label="Correct"
                value={`${correct}/${total}`}
                tone="emerald"
              />
              <StatTile
                icon={XCircle}
                label="Incorrect / Skipped"
                value={`${total - correct}`}
                tone="destructive"
              />
              <StatTile icon={Clock} label="Time taken" value={formatTime(timeTakenSec)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section accuracy */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ListChecks className="h-4 w-4 text-primary" />
            Accuracy by Section
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {sectionStats.map((s) => (
            <AccuracyBar
              key={s.section}
              label={s.section}
              correct={s.correct}
              total={s.total}
              pct={s.pct}
            />
          ))}
        </CardContent>
      </Card>

      {/* Topic accuracy */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Brain className="h-4 w-4 text-primary" />
            Accuracy by Topic
          </CardTitle>
          <CardDescription className="text-xs">
            Topics below 60% are highlighted — these are your focus areas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {topicStats.map((t) => (
            <AccuracyBar
              key={t.topic}
              label={t.topic}
              correct={t.correct}
              total={t.total}
              pct={t.pct}
              showWeakness
            />
          ))}
        </CardContent>
      </Card>

      {/* Strengths & weaknesses summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        {weakTopics.length > 0 && (
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Target className="h-4 w-4 text-amber-500" />
                Focus Areas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1 text-sm">
                {weakTopics.map((t) => (
                  <li key={t.topic} className="flex items-center justify-between">
                    <span>{t.topic}</span>
                    <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-400">
                      {t.pct}%
                    </Badge>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        {strongTopics.length > 0 && (
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Strengths
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1 text-sm">
                {strongTopics.map((t) => (
                  <li key={t.topic} className="flex items-center justify-between">
                    <span>{t.topic}</span>
                    <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400">
                      {t.pct}%
                    </Badge>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Question review */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" />
            Review All Questions
          </CardTitle>
          <CardDescription className="text-xs">
            Each question with your answer, the correct answer and an explanation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {questions.map((qq, i) => {
            const userAns = answers[i]
            const isCorrect = userAns === qq.correctIndex
            const skipped = userAns === undefined
            return (
              <div
                key={qq.id + i}
                className={cn(
                  "rounded-lg border p-4",
                  skipped
                    ? "border-border bg-muted/30"
                    : isCorrect
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-destructive/30 bg-destructive/5",
                )}
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px]">
                      Q{i + 1}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {qq.section}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">
                      {qq.topic}
                    </Badge>
                  </div>
                  {skipped ? (
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">
                      Skipped
                    </Badge>
                  ) : isCorrect ? (
                    <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400 text-[10px]">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Correct
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-destructive/40 text-destructive text-[10px]">
                      <XCircle className="mr-1 h-3 w-3" />
                      Incorrect
                    </Badge>
                  )}
                </div>
                <p className="mb-3 whitespace-pre-line text-sm font-medium leading-relaxed">
                  {qq.question}
                </p>
                <div className="space-y-1.5">
                  {qq.options.map((opt, idx) => {
                    const isUser = userAns === idx
                    const isRight = idx === qq.correctIndex
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
                          isRight && "border-emerald-500/60 bg-emerald-500/10",
                          isUser && !isRight && "border-destructive/60 bg-destructive/10",
                          !isRight && !isUser && "border-border",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold",
                            isRight && "border-emerald-500 bg-emerald-500 text-white",
                            isUser && !isRight && "border-destructive bg-destructive text-destructive-foreground",
                            !isRight && !isUser && "border-muted-foreground/40 text-muted-foreground",
                          )}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex-1 pt-0.5">{opt}</span>
                        {isRight && (
                          <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400 text-[9px]">
                            Correct
                          </Badge>
                        )}
                        {isUser && !isRight && (
                          <Badge variant="outline" className="border-destructive/40 text-destructive text-[9px]">
                            Your answer
                          </Badge>
                        )}
                        {isUser && isRight && (
                          <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400 text-[9px]">
                            Your answer
                          </Badge>
                        )}
                      </div>
                    )
                  })}
                </div>
                <div className="mt-3 rounded-md bg-muted/50 p-3 text-xs">
                  <span className="font-semibold text-foreground">Explanation: </span>
                  <span className="text-muted-foreground">{qq.explanation}</span>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <Button variant="outline" onClick={onBackHome}>
          Back to Home
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onAnotherExam}>
            <Compass className="mr-2 h-4 w-4" />
            Try Another Exam
          </Button>
          <Button onClick={onRetake}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Retake Test
          </Button>
        </div>
      </div>
    </div>
  )
}

function StatTile({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  tone?: "emerald" | "amber" | "destructive"
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          tone === "emerald" && "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          tone === "amber" && "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          tone === "destructive" && "bg-destructive/10 text-destructive",
          !tone && "bg-primary/10 text-primary",
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="text-base font-semibold tabular-nums">{value}</div>
      </div>
    </div>
  )
}

function AccuracyBar({
  label,
  correct,
  total,
  pct,
  showWeakness,
}: {
  label: string
  correct: number
  total: number
  pct: number
  showWeakness?: boolean
}) {
  const weak = showWeakness && pct < 60
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          {weak && <Target className="h-3.5 w-3.5 text-amber-500" />}
          {label}
        </span>
        <span
          className={cn(
            "text-xs tabular-nums",
            weak ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
          )}
        >
          {correct}/{total} · {pct}%
        </span>
      </div>
      <Progress
        value={pct}
        className={cn(
          weak
            ? "[&>[data-slot=progress-indicator]]:bg-amber-500"
            : pct >= 80
              ? "[&>[data-slot=progress-indicator]]:bg-emerald-500"
              : pct >= 60
                ? ""
                : "[&>[data-slot=progress-indicator]]:bg-amber-500",
        )}
      />
    </div>
  )
}
