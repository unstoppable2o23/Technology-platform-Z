"use client"

/**
 * Interview Preparation — Complete Practice Module
 * ==================================================
 * 12 categories × 15 curated questions (180 total, served from the
 * InterviewQuestion table). Students browse / search / filter questions,
 * write and save answers, compare against professionally written sample
 * answers, self-evaluate on a 25-point rubric, bookmark questions and
 * track preparation progress. No AI or paid API required.
 *
 * Persistence:
 *   - Logged-in students → InterviewPractice rows (per user, per question)
 *     via /api/interview-practice.
 *   - Guests → the same record shape in localStorage; the signup prompt
 *     offers the full bank + saved progress.
 */

import { useEffect, useMemo, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  Sparkles, MessageSquare, Search, Shuffle, Eye, PenLine, Bookmark, CheckCircle2,
  ChevronLeft, ChevronRight, Save, Trash2, RotateCcw, Lightbulb, Award, Loader2,
  CheckCircle, X,
} from "lucide-react"
import { useStudentProfile } from "@/hooks/use-student-profile"
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { useIsGuest, useSignupPrompt, GUEST_PREVIEW_LIMIT } from "@/lib/guest-access"
import { SignupPromptModal } from "@/components/signup-prompt-modal"
import {
  INTERVIEW_CATEGORIES,
  RUBRIC_CRITERIA,
  rubricFeedback,
  type RubricScores,
} from "@/data/interview-questions/types"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Question = {
  id: string
  code: string
  category: string
  questionType: string
  question: string
  description: string | null
  sampleAnswer: string | null
  keyPoints: string[]
  tips: string | null
  difficulty: string
}

type PracticeRecord = {
  answer: string
  scores: RubricScores | null
  bookmarked: boolean
  completed: boolean
}

type PracticeRecords = Record<string, PracticeRecord>

const GUEST_STORAGE_KEY = "educompass-interview-practice-v1"

const DIFFICULTY_OPTIONS = [
  { value: "all", label: "All levels" },
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
] as const

const DIFFICULTY_BADGE: Record<string, string> = {
  beginner: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  intermediate: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  advanced: "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400",
}

/** Improvement suggestions shown when a criterion is rated 3 or lower. */
const CRITERION_SUGGESTIONS: Record<string, string> = {
  relevance:
    "Re-read the question and cut anything that doesn't directly answer it — lead with your direct answer, then support it.",
  clarity:
    "Use shorter sentences with one idea each; read your answer aloud to catch where a listener would get lost.",
  structure:
    "Use a simple frame: direct answer → two or three supporting points → brief close. STAR works well for behavioural questions.",
  examples:
    "Anchor each claim in something you actually did — a project, internship or club role — with a number where possible.",
  completeness:
    "Compare your answer against the key points list and cover the ones you missed.",
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function InterviewPrepView() {
  const qc = useQueryClient()

  // Filters & navigation
  const [category, setCategory] = useState("General HR")
  const [categoryTouched, setCategoryTouched] = useState(false)
  const [difficulty, setDifficulty] = useState("all")
  const [search, setSearch] = useState("")
  const [activeId, setActiveId] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  // Practice editor state
  const [draftAnswer, setDraftAnswer] = useState("")
  const [draftScores, setDraftScores] = useState<Partial<RubricScores>>({})
  const [showSample, setShowSample] = useState(false)
  const [showEval, setShowEval] = useState(false)

  const practiceTopRef = useRef<HTMLDivElement>(null)
  const answerRef = useRef<HTMLTextAreaElement>(null)

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ----------
  // The saved student profile suggests the most relevant interview category
  // (e.g. a B.Tech CSE student lands on Engineering questions). Derived at
  // render time — manual selection always wins (touched flag), and guests /
  // profile-less users see General HR exactly as before.
  const { profile, signals } = useStudentProfile()
  const profileCategory =
    signals.interviewCategory && (INTERVIEW_CATEGORIES as readonly string[]).includes(signals.interviewCategory)
      ? signals.interviewCategory
      : null
  const activeCategory = !categoryTouched && profileCategory ? profileCategory : category

  // --- Guest access ---------------------------------------------------------
  const isGuest = useIsGuest()
  const { isOpen: signupOpen, showPrompt, closePrompt, createAccount, login } = useSignupPrompt()

  // --- Question bank (one fetch, filtered locally) --------------------------
  const { data, isLoading: questionsLoading } = useQuery<{ questions: Question[] }>({
    queryKey: ["interview-questions"],
    queryFn: async () => {
      const r = await fetch("/api/interview-questions")
      if (!r.ok) throw new Error("Failed to load questions")
      return r.json()
    },
    staleTime: 5 * 60_000,
  })

  const allQuestions = useMemo(() => data?.questions || [], [data])
  const bankTotal = allQuestions.length

  // --- Practice records: server for logged-in, localStorage for guests ------
  const practiceQuery = useQuery<{ records: PracticeRecords }>({
    queryKey: ["interview-practice"],
    queryFn: async () => {
      const r = await fetch("/api/interview-practice")
      if (r.status === 401) return { records: {} }
      if (!r.ok) throw new Error("Failed to load practice progress")
      return r.json()
    },
    enabled: !isGuest,
    staleTime: 60_000,
  })

  const [guestRecords, setGuestRecords] = useState<PracticeRecords>({})

  useEffect(() => {
    if (!isGuest) return
    try {
      const raw = window.localStorage.getItem(GUEST_STORAGE_KEY)
      if (raw) setGuestRecords(JSON.parse(raw) as PracticeRecords)
    } catch {
      // corrupted storage — start fresh
    }
  }, [isGuest])

  const serverRecords = practiceQuery.data?.records || {}
  const records: PracticeRecords = isGuest ? guestRecords : serverRecords

  // --- Derived: filtered list, counts, progress ------------------------------
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allQuestions.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) return false
      if (difficulty !== "all" && item.difficulty !== difficulty) return false
      if (q) {
        const haystack = `${item.question} ${item.description || ""} ${item.category}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [allQuestions, activeCategory, difficulty, search])

  // Guests preview a limited slice of the filtered list.
  const visible = isGuest ? filtered.slice(0, GUEST_PREVIEW_LIMIT) : filtered

  const stats = useMemo(() => {
    const values = Object.values(records)
    const completed = values.filter((r) => r.completed).length
    const bookmarked = values.filter((r) => r.bookmarked).length
    const answered = values.filter((r) => r.answer.trim().length > 0).length
    const progressPct = bankTotal > 0 ? (completed / bankTotal) * 100 : 0
    return { completed, bookmarked, answered, progressPct }
  }, [records, bankTotal])

  const activeIndex = activeId ? filtered.findIndex((q) => q.id === activeId) : -1
  const current = activeId ? allQuestions.find((q) => q.id === activeId) : undefined
  const currentRecord = activeId ? records[activeId] : undefined

  // Load the active question's saved state into the editor when it changes.
  useEffect(() => {
    if (!current) return
    setDraftAnswer(currentRecord?.answer || "")
    setDraftScores(currentRecord?.scores || {})
  }, [activeId])

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------

  const persist = (questionId: string, patch: Partial<PracticeRecord>) => {
    if (isGuest) {
      setGuestRecords((prev) => {
        const existing = prev[questionId] || { answer: "", scores: null, bookmarked: false, completed: false }
        const next = { ...existing, ...patch }
        const nextRecords = { ...prev, [questionId]: next }
        try {
          window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(nextRecords))
        } catch {
          // storage full / unavailable — keep state, skip persistence
        }
        return nextRecords
      })
      return
    }
    // Logged-in: optimistic cache update, then write through to the server.
    qc.setQueryData<{ records: PracticeRecords }>(["interview-practice"], (old) => {
      const base = old?.records || {}
      const existing = base[questionId] || { answer: "", scores: null, bookmarked: false, completed: false }
      return { records: { ...base, [questionId]: { ...existing, ...patch } } }
    })
    void fetch("/api/interview-practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, ...patch }),
    }).then((r) => {
      if (!r.ok && r.status !== 401) throw new Error("save failed")
      return r
    }).catch(() => {
      toast.error("Could not save progress. Will retry when you save again.")
      void qc.invalidateQueries({ queryKey: ["interview-practice"] })
    })
  }

  const resetProgress = async () => {
    if (isGuest) {
      setGuestRecords({})
      window.localStorage.removeItem(GUEST_STORAGE_KEY)
      setConfirmReset(false)
      toast.success("Practice progress reset.")
      return
    }
    try {
      const r = await fetch("/api/interview-practice", { method: "DELETE" })
      if (!r.ok) throw new Error("reset failed")
      qc.setQueryData(["interview-practice"], { records: {} })
      setConfirmReset(false)
      toast.success("Practice progress reset.")
    } catch {
      toast.error("Could not reset progress. Please try again.")
    }
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const openQuestion = (q: Question, mode: "view" | "practice") => {
    setActiveId(q.id)
    setShowSample(mode === "view")
    setShowEval(false)
    // scroll to the practice card after it renders
    setTimeout(() => practiceTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
    if (mode === "practice") {
      setTimeout(() => answerRef.current?.focus(), 80)
    }
  }

  const backToList = () => {
    setActiveId(null)
    setShowSample(false)
    setShowEval(false)
  }

  const gotoIndex = (idx: number) => {
    const q = filtered[idx]
    if (!q) return
    setActiveId(q.id)
    setShowSample(false)
    setShowEval(false)
    practiceTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const randomQuestion = () => {
    if (filtered.length === 0) return
    let idx = Math.floor(Math.random() * filtered.length)
    if (filtered.length > 1 && filtered[idx].id === activeId) {
      idx = (idx + 1) % filtered.length
    }
    gotoIndex(idx)
  }

  const saveAnswer = () => {
    if (!activeId) return
    persist(activeId, { answer: draftAnswer })
    toast.success("Answer saved.")
  }

  const clearAnswer = () => {
    setDraftAnswer("")
    if (activeId) persist(activeId, { answer: "" })
  }

  const rateCriterion = (key: string, value: number) => {
    if (!activeId) return
    const next = { ...draftScores, [key]: value }
    setDraftScores(next)
    // Persist only complete rubrics — the API stores all five criteria.
    const allRated = RUBRIC_CRITERIA.every((c) => typeof next[c.key] === "number")
    if (allRated) {
      persist(activeId, { scores: next as RubricScores })
    }
  }

  const toggleBookmark = (q: Question) => {
    const rec = records[q.id]
    persist(q.id, { bookmarked: !rec?.bookmarked })
  }

  const toggleCompleted = () => {
    if (!activeId) return
    persist(activeId, { completed: !currentRecord?.completed })
  }

  const totalScore = useMemo(() => {
    return RUBRIC_CRITERIA.reduce((sum, c) => sum + (draftScores[c.key] || 0), 0)
  }, [draftScores])

  const ratedCount = RUBRIC_CRITERIA.filter((c) => typeof draftScores[c.key] === "number").length
  const feedback = rubricFeedback(totalScore)

  const changeFilter = () => {
    setActiveId(null)
    setShowSample(false)
    setShowEval(false)
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (questionsLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <MessageSquare className="h-3.5 w-3.5" />
          Interview Preparation
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Practice Interview Questions</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Curated questions across 12 categories with sample answers, key points and a structured
          self-evaluation rubric. Write your answer, compare it with the sample, and track your
          preparation progress.
        </p>
      </header>

      {/* Profile-driven category suggestion */}
      {!categoryTouched && profileCategory && profile && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <span className="font-medium">Personalised from your profile:</span>{" "}
            {signals.summary ? `${signals.summary} — ` : ""}
            we started you on{" "}
            <span className="font-medium">{profileCategory}</span> questions.
            {profile?.dreamRole ? ` Best suited for your goal: ${profile.dreamRole}.` : ""}
          </div>
        </div>
      )}

      {/* ----------------------------- Progress dashboard ----------------------------- */}
      <Card className="mb-6">
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border bg-muted/40 p-3 text-center">
              <div className="text-2xl font-bold text-primary">{bankTotal}</div>
              <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Total questions
              </div>
            </div>
            <div className="rounded-xl border bg-muted/40 p-3 text-center">
              <div className="text-2xl font-bold text-primary">{stats.completed}</div>
              <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Completed
              </div>
            </div>
            <div className="rounded-xl border bg-muted/40 p-3 text-center">
              <div className="text-2xl font-bold text-primary">{stats.bookmarked}</div>
              <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Bookmarked
              </div>
            </div>
            <div className="rounded-xl border bg-muted/40 p-3 text-center">
              <div className="text-2xl font-bold text-primary">{stats.progressPct.toFixed(1)}%</div>
              <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Progress
              </div>
            </div>
          </div>
          <Progress value={stats.progressPct} className="mt-4 h-2" />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {stats.completed} of {bankTotal} questions completed
            {stats.answered > 0 ? ` · ${stats.answered} answered` : ""}
          </p>
        </CardContent>
      </Card>

      {/* ----------------------------- Filters ----------------------------- */}
      <Card className="mb-6">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Search
              </label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); changeFilter() }}
                  placeholder="Search questions by keyword…"
                  className="pl-8"
                />
              </div>
            </div>
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Category
              </label>
              <Select
                value={activeCategory}
                onValueChange={(v) => { setCategory(v); setCategoryTouched(true); changeFilter() }}
              >
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {INTERVIEW_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Difficulty
              </label>
              <Select value={difficulty} onValueChange={(v) => { setDifficulty(v); changeFilter() }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="text-xs text-muted-foreground">
              {filtered.length} of {bankTotal} questions
              {isGuest && filtered.length > GUEST_PREVIEW_LIMIT && (
                <span className="ml-1 font-medium text-primary">
                  (guests preview {GUEST_PREVIEW_LIMIT} — sign up for all)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={randomQuestion} disabled={filtered.length === 0}>
                <Shuffle className="mr-1 h-3.5 w-3.5" /> Random
              </Button>
              {confirmReset ? (
                <>
                  <Button variant="destructive" size="sm" onClick={resetProgress}>
                    <Trash2 className="mr-1 h-3.5 w-3.5" /> Confirm reset
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmReset(true)}
                  disabled={stats.completed === 0 && stats.bookmarked === 0 && stats.answered === 0}
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset progress
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div ref={practiceTopRef} className="scroll-mt-20" />

      {/* ----------------------------- Practice mode ----------------------------- */}
      {current ? (
        <div className="space-y-4">
          {/* Practice card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{current.category}</Badge>
                <Badge variant="outline" className={cn("capitalize", DIFFICULTY_BADGE[current.difficulty])}>
                  {current.difficulty}
                </Badge>
                <Badge variant="outline" className="capitalize">{current.questionType}</Badge>
                {currentRecord?.completed && (
                  <Badge className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle className="mr-1 h-3 w-3" /> Completed
                  </Badge>
                )}
              </div>
              <CardTitle className="mt-2 text-lg leading-relaxed">{current.question}</CardTitle>
              {current.description && (
                <p className="mt-1.5 text-sm text-muted-foreground">{current.description}</p>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Your answer */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Your Answer
                </label>
                <Textarea
                  ref={answerRef}
                  value={draftAnswer}
                  onChange={(e) => setDraftAnswer(e.target.value)}
                  placeholder="Write your interview answer here… Take your time to think it through, then say it out loud before writing."
                  className="min-h-[150px]"
                />
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[10px] text-muted-foreground">
                    {draftAnswer.trim() ? `${draftAnswer.trim().split(/\s+/).length} words · ${draftAnswer.length} characters` : "0 characters"}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={clearAnswer}>
                      <X className="mr-1 h-3.5 w-3.5" /> Clear
                    </Button>
                    <Button size="sm" onClick={saveAnswer}>
                      <Save className="mr-1 h-3.5 w-3.5" /> Save Answer
                    </Button>
                  </div>
                </div>
              </div>

              {/* Tabs: Sample Answer / Self Evaluation */}
              <div className="flex gap-2 border-t pt-3">
                <Button
                  variant={showSample ? "default" : "outline"}
                  size="sm"
                  onClick={() => { setShowSample(!showSample); setShowEval(false) }}
                >
                  <Lightbulb className="mr-1 h-3.5 w-3.5" /> Sample Answer
                </Button>
                <Button
                  variant={showEval ? "default" : "outline"}
                  size="sm"
                  onClick={() => { setShowEval(!showEval); setShowSample(false) }}
                >
                  <Award className="mr-1 h-3.5 w-3.5" /> Self Evaluation
                </Button>
              </div>

              {/* Sample answer section */}
              {showSample && (
                <div className="space-y-3">
                  <div className="rounded-lg bg-primary/5 p-4">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                      <CheckCircle className="h-3.5 w-3.5" /> Sample Answer
                    </div>
                    <p className="text-sm leading-relaxed text-foreground/80">{current.sampleAnswer}</p>
                  </div>

                  {current.keyPoints.length > 0 && (
                    <div className="rounded-lg border p-4">
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Important points to include
                      </div>
                      <ul className="space-y-1.5">
                        {current.keyPoints.map((kp, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <CheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="text-foreground/80">{kp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {current.tips && (
                    <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        <Lightbulb className="h-3.5 w-3.5" /> Interviewer tip
                      </div>
                      <p className="text-xs text-foreground/70">{current.tips}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Self-evaluation section */}
              {showEval && (
                <div className="space-y-3 rounded-lg border p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Self-Evaluation — rate your own answer (1–5 each)
                  </div>
                  {RUBRIC_CRITERIA.map((c) => (
                    <div key={c.key} className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <div className="text-sm font-medium">{c.label}</div>
                        <div className="text-[10px] text-muted-foreground">{c.desc}</div>
                      </div>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-label={`${c.label} ${n} of 5`}
                            onClick={() => rateCriterion(c.key, n)}
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded text-xs font-bold transition-all",
                              draftScores[c.key] === n
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground hover:bg-primary/20",
                            )}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  {ratedCount > 0 && (
                    <div className="space-y-2 border-t pt-3">
                      <div className="flex items-center gap-3">
                        <div className="text-2xl font-bold text-primary">{totalScore}/25</div>
                        <div className="text-sm font-medium">{feedback.label}</div>
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        21–25 excellent · 16–20 good · 11–15 needs improvement · 5–10 requires more practice.
                        This is your own self-assessment for practice — not an objective or expert evaluation.
                      </p>
                      {RUBRIC_CRITERIA.map((c) => {
                        const rating = draftScores[c.key]
                        return typeof rating === "number" && rating <= 3 ? (
                          <div key={c.key} className="rounded-md bg-muted/60 p-2.5 text-xs">
                            <span className="font-semibold">{c.label}: </span>
                            <span className="text-muted-foreground">{CRITERION_SUGGESTIONS[c.key]}</span>
                          </div>
                        ) : null
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Footer: completion + navigation */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleBookmark(current)}
                  >
                    <Bookmark className={cn("mr-1 h-3.5 w-3.5", currentRecord?.bookmarked && "fill-primary text-primary")} />
                    {currentRecord?.bookmarked ? "Bookmarked" : "Bookmark"}
                  </Button>
                  <Button
                    variant={currentRecord?.completed ? "default" : "outline"}
                    size="sm"
                    onClick={toggleCompleted}
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    {currentRecord?.completed ? "Completed" : "Mark completed"}
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={activeIndex <= 0}
                    onClick={() => gotoIndex(activeIndex - 1)}
                  >
                    <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Previous
                  </Button>
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    {activeIndex + 1} of {filtered.length}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={activeIndex < 0 || activeIndex >= filtered.length - 1}
                    onClick={() => gotoIndex(activeIndex + 1)}
                  >
                    Next <ChevronRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Button variant="ghost" size="sm" onClick={backToList}>
            <ChevronLeft className="mr-1 h-4 w-4" /> Back to all questions
          </Button>
        </div>
      ) : (
        /* ----------------------------- List mode ----------------------------- */
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <Lightbulb className="h-10 w-10 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">No questions match your filters</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a different keyword, category or difficulty level.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => { setSearch(""); setCategory("General HR"); setCategoryTouched(true); setDifficulty("all") }}
                >
                  Clear filters
                </Button>
              </CardContent>
            </Card>
          ) : (
            visible.map((q, i) => {
              const rec = records[q.id]
              return (
                <Card key={q.id} className="transition-shadow hover:shadow-md">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          <span>Question {i + 1} of {filtered.length}</span>
                          <span>·</span>
                          <span>{q.code}</span>
                        </div>
                        <h3 className="mt-1 font-semibold leading-snug">{q.question}</h3>
                        {q.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{q.description}</p>
                        )}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className={cn("capitalize", DIFFICULTY_BADGE[q.difficulty])}>
                            {q.difficulty}
                          </Badge>
                          <Badge variant="outline" className="capitalize">{q.questionType}</Badge>
                          {rec?.completed && (
                            <Badge className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle className="mr-1 h-3 w-3" /> Completed
                            </Badge>
                          )}
                          {rec?.answer && !rec.completed && (
                            <Badge variant="secondary">Answer saved</Badge>
                          )}
                          {rec?.scores && (
                            <Badge variant="secondary">Evaluated</Badge>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={rec?.bookmarked ? "Remove bookmark" : "Bookmark question"}
                        onClick={() => toggleBookmark(q)}
                        className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                      >
                        <Bookmark className={cn("h-4 w-4", rec?.bookmarked && "fill-primary text-primary")} />
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => openQuestion(q, "view")}>
                        <Eye className="mr-1 h-3.5 w-3.5" /> View Question
                      </Button>
                      <Button size="sm" onClick={() => openQuestion(q, "practice")}>
                        <PenLine className="mr-1 h-3.5 w-3.5" /> Practice Answer
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* Guest signup prompt */}
      {isGuest && filtered.length > GUEST_PREVIEW_LIMIT && (
        <Card className="mt-6 border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
              <MessageSquare className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Unlock the Complete Question Bank</h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                You&apos;re previewing {GUEST_PREVIEW_LIMIT} of {filtered.length} questions. Create a
                free account to access all {bankTotal} questions, track your preparation progress,
                and save your practice history.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={showPrompt}>Create Free Account</Button>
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
  )
}
