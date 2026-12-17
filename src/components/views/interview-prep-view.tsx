"use client"

/**
 * Interview Preparation View — Predefined question bank + practice mode.
 * No AI required — uses curated questions with sample answers and self-evaluation.
 */

import { useState, useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  MessageSquare, ChevronRight, Check, Star, Lightbulb, RotateCcw, Loader2,
} from "lucide-react"
import { cn } from "@/lib/utils"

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
  { value: "medical", label: "Medical & Healthcare" },
  { value: "engineering", label: "Engineering" },
  { value: "commerce", label: "Commerce & Finance" },
  { value: "business", label: "Business & Management" },
  { value: "arts", label: "Arts & Humanities" },
  { value: "law", label: "Law" },
  { value: "hr", label: "General HR" },
  { value: "internship", label: "Internship" },
  { value: "fresher", label: "Freshers" },
]

const QUESTION_TYPES = [
  { value: "general", label: "General" },
  { value: "technical", label: "Technical" },
  { value: "hr", label: "HR" },
  { value: "subject-specific", label: "Subject-specific" },
]

const EVAL_CRITERIA = [
  { key: "relevance", label: "Relevance", desc: "Did your answer address the question?" },
  { key: "clarity", label: "Clarity", desc: "Was your answer clear and well-structured?" },
  { key: "completeness", label: "Completeness", desc: "Did you cover the key points?" },
  { key: "communication", label: "Communication", desc: "Was your language professional?" },
  { key: "knowledge", label: "Subject Knowledge", desc: "Did you demonstrate understanding?" },
]

export function InterviewPrepView() {
  const [category, setCategory] = useState("medical")
  const [questionType, setQuestionType] = useState("all")
  const [selectedQ, setSelectedQ] = useState<Question | null>(null)
  const [userAnswer, setUserAnswer] = useState("")
  const [showSample, setShowSample] = useState(false)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [submitted, setSubmitted] = useState(false)

  const { data, isLoading } = useQuery<{ questions: Question[] }>({
    queryKey: ["interview-questions", category, questionType],
    queryFn: async () => {
      const params = new URLSearchParams({ category })
      if (questionType !== "all") params.set("questionType", questionType)
      const r = await fetch(`/api/interview-questions?${params}`)
      if (!r.ok) throw new Error("Failed to load")
      return r.json()
    },
  })

  const questions = data?.questions || []

  const startPractice = (q: Question) => {
    setSelectedQ(q)
    setUserAnswer("")
    setShowSample(false)
    setScores({})
    setSubmitted(false)
  }

  const submitEvaluation = () => {
    setSubmitted(true)
  }

  const resetPractice = () => {
    setSelectedQ(null)
    setUserAnswer("")
    setShowSample(false)
    setScores({})
    setSubmitted(false)
  }

  const totalScore = useMemo(() => {
    const vals = Object.values(scores)
    if (vals.length === 0) return 0
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
  }, [scores])

  const tips: string[] = useMemo(() => {
    if (!selectedQ?.tips) return []
    try { return JSON.parse(selectedQ.tips) } catch { return [] }
  }, [selectedQ])

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <MessageSquare className="h-3.5 w-3.5" />
          Interview Preparation
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          <span className="gradient-text">Practice Interview Questions</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Curated interview questions by profession with sample answers and self-evaluation.
          No AI required — practice at your own pace.
        </p>
      </header>

      {!selectedQ ? (
        <>
          {/* Filters */}
          <Card className="mb-6">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Category</label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Question Type</label>
                <Select value={questionType} onValueChange={setQuestionType}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    {QUESTION_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Questions list */}
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
            </div>
          ) : questions.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <Lightbulb className="h-10 w-10 text-muted-foreground" />
                <p className="mt-3 text-sm text-muted-foreground">No questions found for this category.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {questions.map((q, idx) => (
                <Card key={q.id} className="cursor-pointer transition-all hover:border-primary/40 hover:shadow-sm" onClick={() => startPractice(q)}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary">{CATEGORIES.find((c) => c.value === q.category)?.label || q.category}</Badge>
                          <Badge variant="outline">{q.questionType}</Badge>
                          <Badge variant="outline" className={cn(
                            q.difficulty === "beginner" ? "text-emerald-600" : "",
                            q.difficulty === "advanced" ? "text-amber-600" : "",
                          )}>{q.difficulty}</Badge>
                        </div>
                        <p className="text-sm font-medium">{q.question}</p>
                      </div>
                      <Button size="sm" variant="ghost" className="shrink-0">
                        Practice <ChevronRight className="ml-1 h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Practice mode */
        <div className="space-y-5">
          <Card className="border-primary/20">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">{CATEGORIES.find((c) => c.value === selectedQ.category)?.label}</Badge>
                    <Badge variant="outline">{selectedQ.questionType}</Badge>
                    <Badge variant="outline">{selectedQ.difficulty}</Badge>
                  </div>
                  <CardTitle className="text-base leading-snug">{selectedQ.question}</CardTitle>
                </div>
                <Button size="sm" variant="ghost" onClick={resetPractice}>
                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> Back
                </Button>
              </div>
            </CardHeader>
          </Card>

          {/* Tips */}
          {tips.length > 0 && (
            <Card className="bg-primary/5">
              <CardContent className="p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
                  <Lightbulb className="h-3.5 w-3.5" /> Tips for this question
                </div>
                <ul className="space-y-1">
                  {tips.map((t, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-xs text-foreground/80">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" /> {t}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Your answer */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Your Answer</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Write your answer here... Take your time and be thorough."
                className="min-h-[150px]"
              />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{userAnswer.length} characters</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowSample((s) => !s)}
                  disabled={!selectedQ.sampleAnswer}
                >
                  {showSample ? "Hide" : "Show"} Sample Answer
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Sample answer */}
          {showSample && selectedQ.sampleAnswer && (
            <Card className="border-emerald-500/30 bg-emerald-500/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                  <Star className="h-4 w-4" /> Sample Answer
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground/80">{selectedQ.sampleAnswer}</p>
              </CardContent>
            </Card>
          )}

          {/* Self-evaluation */}
          {userAnswer.trim().length > 20 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Self-Evaluation</CardTitle>
                <CardDescription className="text-xs">
                  Rate yourself on each criterion (1 = poor, 5 = excellent). This is self-assessment, not AI evaluation.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {EVAL_CRITERIA.map((c) => (
                  <div key={c.key} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{c.label}</div>
                      <div className="text-xs text-muted-foreground">{c.desc}</div>
                    </div>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setScores((s) => ({ ...s, [c.key]: n }))}
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition-all",
                            scores[c.key] === n
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border hover:border-primary/40",
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <Button
                  className="mt-2 w-full"
                  onClick={submitEvaluation}
                  disabled={Object.keys(scores).length < EVAL_CRITERIA.length}
                >
                  <Check className="mr-1 h-4 w-4" /> Submit Self-Evaluation
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Result */}
          {submitted && (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="p-6 text-center">
                <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <span className="text-2xl font-bold text-primary">{totalScore}/5</span>
                </div>
                <p className="text-sm font-semibold">
                  {totalScore >= 4 ? "Excellent! You're well-prepared." : totalScore >= 3 ? "Good effort — keep practicing." : "Needs improvement — review the sample answer."}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Self-evaluation score based on your own assessment. Practice regularly to improve.
                </p>
                <Button className="mt-4" variant="outline" onClick={resetPractice}>
                  Try Another Question
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
