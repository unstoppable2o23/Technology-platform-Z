"use client"

/**
 * Interview Preparation — Predefined Question Bank + Practice Mode
 * No AI required. Students practice with curated questions, compare answers
 * with sample answers, and self-evaluate using a rubric.
 */

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Sparkles } from "lucide-react"
import { useStudentProfile } from "@/hooks/use-student-profile"
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  MessageSquare, ChevronRight, Check, Lightbulb, Award, RefreshCw, Loader2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useIsGuest, useSignupPrompt, GUEST_PREVIEW_LIMIT } from "@/lib/guest-access"
import { SignupPromptModal } from "@/components/signup-prompt-modal"

type Question = {
  id: string
  category: string
  questionType: string
  question: string
  sampleAnswer: string | null
  tips: string | null
  difficulty: string
}

const CATEGORIES = [
  "General HR", "Medical & Healthcare", "Engineering", "Commerce & Finance",
  "Business & Management", "Arts & Humanities", "Law", "Agriculture",
  "Education", "Design", "Internship", "Freshers",
]

const RUBRIC_CRITERIA = [
  { key: "relevance", label: "Relevance", desc: "Does your answer address the question directly?" },
  { key: "clarity", label: "Clarity", desc: "Is your answer clear and well-structured?" },
  { key: "completeness", label: "Completeness", desc: "Does it cover the key points?" },
  { key: "communication", label: "Communication", desc: "Is the language professional and articulate?" },
  { key: "subject", label: "Subject Knowledge", desc: "Does it demonstrate relevant knowledge?" },
]

export function InterviewPrepView() {
  const qc = useQueryClient()
  const [category, setCategory] = useState("General HR")
  const [difficulty, setDifficulty] = useState("all")
  const [currentIdx, setCurrentIdx] = useState(0)
  const [userAnswer, setUserAnswer] = useState("")
  const [showSample, setShowSample] = useState(false)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [completed, setCompleted] = useState(false)

  // --- Unified profile integration (ENTER ONCE, USE EVERYWHERE) ---
  // The saved student profile suggests the most relevant interview category
  // (e.g. a B.Tech CSE student lands on Engineering questions). Derived at
  // render time — manual selection always wins (touched flag), and guests /
  // profile-less users see General HR exactly as before.
  const { profile, signals } = useStudentProfile()
  const [categoryTouched, setCategoryTouched] = useState(false)
  const profileCategory =
    signals.interviewCategory && CATEGORIES.includes(signals.interviewCategory)
      ? signals.interviewCategory
      : null
  const activeCategory = !categoryTouched && profileCategory ? profileCategory : category

  // --- Guest access ---
  const isGuest = useIsGuest()
  const { isOpen: signupOpen, showPrompt, closePrompt, createAccount, login } = useSignupPrompt()

  const { data, isLoading } = useQuery<{ questions: Question[] }>({
    queryKey: ["interview-questions", activeCategory, difficulty],
    queryFn: async () => {
      const params = new URLSearchParams({ category: activeCategory })
      if (difficulty !== "all") params.set("difficulty", difficulty)
      const r = await fetch(`/api/interview-questions?${params}`)
      if (!r.ok) throw new Error("Failed to load questions")
      return r.json()
    },
  })

  // Guests see only GUEST_PREVIEW_LIMIT questions; logged-in users see all
  const allQuestions = data?.questions || []
  const questions = isGuest ? allQuestions.slice(0, GUEST_PREVIEW_LIMIT) : allQuestions
  const current = questions[currentIdx]

  const startNew = () => {
    setCurrentIdx(0)
    setUserAnswer("")
    setShowSample(false)
    setScores({})
    setCompleted(false)
  }

  const next = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(currentIdx + 1)
      setUserAnswer("")
      setShowSample(false)
      setScores({})
    } else {
      setCompleted(true)
    }
  }

  const totalScore = useMemo(() => {
    const vals = Object.values(scores)
    if (vals.length === 0) return 0
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
  }, [scores])

  if (isLoading) {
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
          Predefined questions across 12 categories. Practice writing answers, compare with samples,
          and self-evaluate using a structured rubric. No AI required.
        </p>
      </header>

      {/* Category selector */}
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
      <Card className="mb-6">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Category</label>
            <Select value={activeCategory} onValueChange={(v) => { setCategory(v); setCategoryTouched(true); startNew() }}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Difficulty</label>
            <Select value={difficulty} onValueChange={(v) => { setDifficulty(v); startNew() }}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All levels</SelectItem>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="text-xs text-muted-foreground">
            {questions.length} questions available
          </div>
        </CardContent>
      </Card>

      {/* Practice area */}
      {questions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Lightbulb className="h-10 w-10 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">No questions found for this category. Try a different filter.</p>
          </CardContent>
        </Card>
      ) : completed ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-primary" /> Practice Session Complete!
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-2 text-sm text-muted-foreground">Average self-evaluation score:</div>
              <div className="flex items-center gap-3">
                <div className="text-3xl font-bold text-primary">{totalScore}/100</div>
                <Progress value={totalScore} className="flex-1 h-3" />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Great job practicing! Review the questions you found difficult and try again.
              Consistent practice is the key to interview success.
            </p>
            <Button onClick={startNew}>
              <RefreshCw className="mr-1 h-4 w-4" /> Practice Again
            </Button>
          </CardContent>
        </Card>
      ) : current ? (
        <div className="space-y-4">
          {/* Progress */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Question {currentIdx + 1} of {questions.length}</span>
            <Badge variant="outline" className="capitalize">{current.difficulty}</Badge>
          </div>
          <Progress value={((currentIdx + 1) / questions.length) * 100} className="h-1.5" />

          {/* Question */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{current.category}</Badge>
                <Badge variant="outline" className="capitalize">{current.questionType}</Badge>
              </div>
              <CardTitle className="mt-2 text-lg leading-relaxed">{current.question}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* User answer */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Your Answer
                </label>
                <Textarea
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder="Write your answer here... Take your time to think it through."
                  className="min-h-[150px]"
                />
                <div className="mt-1 text-[10px] text-muted-foreground">{userAnswer.length} characters</div>
              </div>

              {/* Sample answer */}
              {showSample && current.sampleAnswer && (
                <div className="rounded-lg bg-primary/5 p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                    <Check className="h-3.5 w-3.5" /> Sample Answer
                  </div>
                  <p className="text-sm text-foreground/80 leading-relaxed">{current.sampleAnswer}</p>
                </div>
              )}

              {/* Tips */}
              {showSample && current.tips && (
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    <Lightbulb className="h-3.5 w-3.5" /> Tips
                  </div>
                  <p className="text-xs text-foreground/70">{current.tips}</p>
                </div>
              )}

              {/* Self-evaluation rubric */}
              {showSample && (
                <div className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Self-Evaluation — Rate your answer (1-5)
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
                            onClick={() => setScores((s) => ({ ...s, [c.key]: n * 20 }))}
                            className={cn(
                              "flex h-7 w-7 items-center justify-center rounded text-xs font-bold transition-all",
                              scores[c.key] === n * 20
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
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                <Button
                  variant="outline"
                  onClick={() => setShowSample(true)}
                  disabled={!userAnswer.trim() || showSample}
                >
                  <Check className="mr-1 h-4 w-4" /> Reveal Sample Answer
                </Button>
                <Button onClick={next} disabled={!showSample}>
                  {currentIdx < questions.length - 1 ? (
                    <>Next Question <ChevronRight className="ml-1 h-4 w-4" /></>
                  ) : (
                    <>Finish <Award className="ml-1 h-4 w-4" /></>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Guest signup prompt */}
      {isGuest && questions.length > 0 && (
        <Card className="mt-6 border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
              <MessageSquare className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-base">Unlock the Complete Question Bank</h3>
              <p className="mt-1 text-sm text-muted-foreground max-w-md">
                You&apos;re practicing with a sample of {GUEST_PREVIEW_LIMIT} questions. Create a free
                account to access the full question bank, track your preparation progress, and save
                your practice history.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={showPrompt}>
                Create Free Account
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
  )
}
