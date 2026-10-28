"use client"

import * as React from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { motion } from "framer-motion"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  CreditCard,
  Gauge,
  LineChart,
  ListChecks,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react"

import { useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@/lib/utils"

// ---------------- Types ----------------

type TestSummary = {
  id: string
  name: string
  description: string
  category: string
  price: number
  currency: string
  duration: number
  totalQuestions: number
  reportIntro: string | null
}

type TestQuestion = {
  id: string
  dimension?: string
  text: string
  options: Array<{ text: string; scores?: Record<string, number>; correct?: boolean }>
}

type FullTest = {
  id: string
  name: string
  description: string
  category: string
  duration: number
  totalQuestions: number
  reportIntro: string | null
  questions: TestQuestion[]
  scoringLogic: any
  purchaseId: string
  attemptId: string | null
  attemptStatus: string | null
}

type AttemptResult = {
  id: string
  testId: string
  purchaseId: string | null
  score: number | null
  status: string
  startedAt: string
  completedAt: string | null
  answers: Record<string, number>
  results: any
  test: {
    id: string
    name: string
    description?: string
    category: string
    duration?: number
    totalQuestions?: number
    reportIntro: string | null
  }
}

type MyData = {
  purchases: Array<{
    id: string
    testId: string
    paymentStatus: string
    test: TestSummary
    attempt: { id: string; status: string } | null
  }>
  attempts: AttemptResult[]
}

// ---------------- Helpers ----------------

const CATEGORY_COLORS: Record<string, string> = {
  Interest: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  Personality: "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30",
  Aptitude: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
  Career: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
}

const CHART_COLORS = ["#10b981", "#14b8a6", "#06b6d4", "#84cc16", "#f59e0b", "#ec4899"]

function formatPrice(price: number, currency: string) {
  if (currency === "INR") return `₹${price.toLocaleString("en-IN")}`
  if (currency === "USD") return `$${price}`
  return `${currency} ${price}`
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

// ---------------- Main Component ----------------

export function TestsView() {
  const params = useAppStore((s) => s.params)

  // Deep-link: if params.attemptId is provided, open report directly
  const initialMode: "catalog" | "report" =
    params?.attemptId ? "report" : "catalog"

  const [mode, setMode] = React.useState<"catalog" | "report">(initialMode)
  const [activeTestId, setActiveTestId] = React.useState<string | null>(params?.testId || null)
  const [activeAttemptId, setActiveAttemptId] = React.useState<string | null>(
    params?.attemptId || null
  )

  // Reset when leaving the view via store param change
  React.useEffect(() => {
    if (params?.attemptId && params.attemptId !== activeAttemptId) {
      setActiveAttemptId(params.attemptId)
      setMode("report")
    }
  }, [params?.attemptId, activeAttemptId])

  if (mode === "report" && activeAttemptId) {
    return (
      <ReportView
        attemptId={activeAttemptId}
        onBack={() => {
          setMode("catalog")
          setActiveAttemptId(null)
        }}
      />
    )
  }

  return <CatalogView activeTestId={activeTestId} setActiveTestId={setActiveTestId} setMode={setMode} setActiveAttemptId={setActiveAttemptId} />
}

// ---------------- Catalog ----------------

function CatalogView({
  activeTestId,
  setActiveTestId,
  setMode,
  setActiveAttemptId,
}: {
  activeTestId: string | null
  setActiveTestId: (id: string | null) => void
  setMode: (m: "catalog" | "report") => void
  setActiveAttemptId: (id: string | null) => void
}) {
  const session = useAppStore((s) => s.session)
  const setAuthOpen = useAppStore((s) => s.setAuthOpen)
  const setView = useAppStore((s) => s.setView)

  const [paymentTest, setPaymentTest] = React.useState<TestSummary | null>(null)

  const { data: tests, isLoading: testsLoading } = useQuery<TestSummary[]>({
    queryKey: ["tests"],
    queryFn: async () => {
      const r = await fetch("/api/tests")
      if (!r.ok) throw new Error("Failed to load tests")
      return r.json()
    },
  })

  // Only fetch "my" data if logged in (for "Start Test" vs "Purchase" labels and resume)
  const { data: myData } = useQuery<MyData>({
    queryKey: ["tests-my", session?.id],
    queryFn: async () => {
      const r = await fetch("/api/tests/my")
      if (!r.ok) throw new Error("Failed to load purchases")
      return r.json()
    },
    enabled: !!session,
  })

  const purchaseMap = React.useMemo(() => {
    const m = new Map<string, { purchaseId: string; attemptId: string | null; attemptStatus: string | null }>()
    for (const p of myData?.purchases || []) {
      if (p.paymentStatus === "PAID") {
        m.set(p.testId, {
          purchaseId: p.id,
          attemptId: p.attempt?.id || null,
          attemptStatus: p.attempt?.status || null,
        })
      }
    }
    return m
  }, [myData])

  function handleCardAction(test: TestSummary) {
    if (!session) {
      toast.info("Please sign in to purchase or take a test")
      setAuthOpen(true, "login")
      return
    }
    const existing = purchaseMap.get(test.id)
    if (existing?.attemptId) {
      // Already completed → open report
      setActiveAttemptId(existing.attemptId)
      setMode("report")
      return
    }
    if (existing?.purchaseId) {
      // Paid but not completed → start test
      setActiveTestId(test.id)
      setMode("catalog") // Stay in catalog; TestTakingModal handles its own UI
      return
    }
    // Not purchased → open payment dialog
    setPaymentTest(test)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16">
      {/* Header */}
      <div className="mb-10 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <Sparkles className="size-3.5" />
          Scientifically designed assessments
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Psychometric <span className="gradient-text">Assessments</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Discover your strengths, interests, and ideal career path through our research-backed
          assessments. Get instant, personalized reports with actionable insights.
        </p>
      </div>

      {/* Trust badges */}
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { icon: ShieldCheck, title: "Secure payment", desc: "256-bit encrypted checkout" },
          { icon: Zap, title: "Instant report", desc: "Generated immediately on submit" },
          { icon: Brain, title: "Scientifically designed", desc: "Based on validated frameworks" },
        ].map((b) => (
          <div
            key={b.title}
            className="flex items-center gap-3 rounded-xl border bg-card p-3 text-sm"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <b.icon className="size-4.5" />
            </div>
            <div>
              <div className="font-medium">{b.title}</div>
              <div className="text-xs text-muted-foreground">{b.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Test grid */}
      {testsLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <CardHeader>
                <Skeleton className="h-5 w-24" />
                <Skeleton className="mt-2 h-6 w-3/4" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </CardContent>
              <CardFooter className="justify-between">
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-9 w-32" />
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : !tests || tests.length === 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center">
          <Brain className="mx-auto size-10 text-muted-foreground/60" />
          <p className="mt-3 text-muted-foreground">No assessments available yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {tests.map((t, idx) => {
            const owned = purchaseMap.get(t.id)
            const actionLabel = owned?.attemptId
              ? "View Report"
              : owned?.purchaseId
              ? "Start Test"
              : "Purchase & Start"
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
              >
                <Card className="card-hover h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className={cn("border", CATEGORY_COLORS[t.category] || "")}>
                        {t.category}
                      </Badge>
                      {owned?.attemptId && (
                        <Badge className="bg-emerald-600 text-white">
                          <CheckCircle2 className="size-3" /> Completed
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="mt-2 text-lg leading-tight">{t.name}</CardTitle>
                    <CardDescription className="line-clamp-3 min-h-[3.5rem]">
                      {t.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="size-4 text-emerald-600 dark:text-emerald-400" />
                        <span>{t.duration} min</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <ListChecks className="size-4 text-emerald-600 dark:text-emerald-400" />
                        <span>{t.totalQuestions} questions</span>
                      </div>
                    </div>
                    <div className="mt-4 flex items-end justify-between rounded-lg bg-emerald-500/5 px-3 py-2.5">
                      <div>
                        <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          Price
                        </div>
                        <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                          {formatPrice(t.price, t.currency)}
                        </div>
                      </div>
                      {owned?.purchaseId && (
                        <div className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <Lock className="size-3.5" /> Unlocked
                        </div>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button className="w-full" onClick={() => handleCardAction(t)}>
                      {actionLabel}
                      <ArrowRight className="size-4" />
                    </Button>
                  </CardFooter>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Bottom CTA */}
      <div className="mt-12 rounded-2xl border bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent p-6 sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-semibold">Not sure which test to take?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try the Career Direction Compass — it's our most popular starting point and works for any student.
            </p>
          </div>
          <Button variant="outline" onClick={() => setView("recommendations")}>
            <Target className="size-4" /> Get recommendations
          </Button>
        </div>
      </div>

      {/* Payment dialog */}
      <PaymentDialog
        test={paymentTest}
        onClose={() => setPaymentTest(null)}
        onPaid={(testId) => {
          setPaymentTest(null)
          setActiveTestId(testId)
        }}
      />

      {/* Test-taking modal — opened when activeTestId is set */}
      {activeTestId && !paymentTest && (
        <TestTakingModal
          testId={activeTestId}
          onClose={() => setActiveTestId(null)}
          onCompleted={(attemptId) => {
            setActiveTestId(null)
            setActiveAttemptId(attemptId)
            setMode("report")
          }}
        />
      )}
    </div>
  )
}

// ---------------- Payment Dialog ----------------

function PaymentDialog({
  test,
  onClose,
  onPaid,
}: {
  test: TestSummary | null
  onClose: () => void
  onPaid: (testId: string) => void
}) {
  const [cardNumber, setCardNumber] = React.useState("4242 4242 4242 4242")
  const [expiry, setExpiry] = React.useState("12/28")
  const [cvv, setCvv] = React.useState("123")
  const [name, setName] = React.useState("")
  const [hasAgreed, setHasAgreed] = React.useState(false)

  const purchaseMutation = useMutation({
    mutationFn: async (testId: string) => {
      const r = await fetch(`/api/tests/${testId}/purchase`, { method: "POST" })
      if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        throw new Error(err.error || "Payment failed")
      }
      return r.json()
    },
    onSuccess: (_data, testId) => {
      toast.success("Payment successful! Your test is now unlocked.")
      onPaid(testId)
    },
    onError: (e: any) => {
      toast.error(e.message || "Payment failed. Please try again.")
    },
  })

  function handlePay() {
    if (!test) return
    if (cardNumber.replace(/\s/g, "").length < 12) {
      toast.error("Please enter a valid card number")
      return
    }
    if (!expiry || !cvv) {
      toast.error("Please complete card details")
      return
    }
    if (!hasAgreed) {
      toast.error("Please accept the no-refund policy to continue")
      return
    }
    purchaseMutation.mutate(test.id)
  }

  return (
    <Dialog open={!!test} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="size-5 text-emerald-600 dark:text-emerald-400" />
            Secure Checkout
          </DialogTitle>
          <DialogDescription>
            Mock payment — no real charges. Complete the form to unlock your assessment.
          </DialogDescription>
        </DialogHeader>

        {test && (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{test.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {test.totalQuestions} questions · {test.duration} min
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                    {formatPrice(test.price, test.currency)}
                  </div>
                  <div className="text-xs text-muted-foreground">one-time</div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="card-name">Name on card</Label>
                <Input
                  id="card-name"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="card-number">Card number</Label>
                <Input
                  id="card-number"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="card-expiry">Expiry</Label>
                  <Input
                    id="card-expiry"
                    placeholder="MM/YY"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="card-cvv">CVV</Label>
                  <Input
                    id="card-cvv"
                    type="password"
                    inputMode="numeric"
                    placeholder="123"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* No-refund policy + agreement */}
            <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <AlertCircle className="size-3.5" />
                No Refund Policy
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                All payments made for digital products or items are final and
                non-refundable once the payment has been completed. No refunds
                will be issued for digital items, whether used or unused.
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                By completing the purchase, you acknowledge and agree to this
                no-refund policy, subject to applicable consumer protection laws.
              </p>
              <label className="flex cursor-pointer items-start gap-2 pt-1">
                <Checkbox
                  checked={hasAgreed}
                  onCheckedChange={(v) => setHasAgreed(v === true)}
                  className="mt-0.5"
                />
                <span className="text-xs font-medium text-foreground">
                  I have read and agree to the No Refund Policy
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2 rounded-md bg-emerald-500/5 px-3 py-2 text-xs text-muted-foreground">
              <Lock className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              This is a sandbox checkout — no real payment will be processed.
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={purchaseMutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handlePay} disabled={purchaseMutation.isPending || !test || !hasAgreed}>
            {purchaseMutation.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Processing...
              </>
            ) : (
              <>
                <Lock className="size-4" /> Pay {test ? formatPrice(test.price, test.currency) : ""}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------------- Test Taking Modal ----------------

function TestTakingModal({
  testId,
  onClose,
  onCompleted,
}: {
  testId: string
  onClose: () => void
  onCompleted: (attemptId: string) => void
}) {
  const setView = useAppStore((s) => s.setView)

  const { data: test, isLoading, error } = useQuery<FullTest>({
    queryKey: ["test", testId],
    queryFn: async () => {
      const r = await fetch(`/api/tests/${testId}`)
      if (r.status === 401) throw new Error("UNAUTHORIZED")
      if (r.status === 403) throw new Error("PURCHASE_REQUIRED")
      if (!r.ok) throw new Error("Failed to load test")
      return r.json()
    },
    retry: false,
  })

  // If user already completed this attempt, jump straight to report
  React.useEffect(() => {
    if (test?.attemptId) {
      onCompleted(test.attemptId)
    }
  }, [test?.attemptId, onCompleted])

  if (error) {
    return (
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Unable to start test</DialogTitle>
            <DialogDescription>
              {error.message === "UNAUTHORIZED"
                ? "Please sign in to take this assessment."
                : error.message === "PURCHASE_REQUIRED"
                ? "You need to purchase this test before taking it."
                : "Something went wrong. Please try again."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {error.message === "PURCHASE_REQUIRED" && (
              <Button onClick={() => setView("tests")}>Back to tests</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  if (isLoading || !test) {
    return (
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-2xl">
          <div className="space-y-3">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return <TestRunner test={test} onClose={onClose} onCompleted={onCompleted} />
}

// ---------------- Test Runner ----------------

function TestRunner({
  test,
  onClose,
  onCompleted,
}: {
  test: FullTest
  onClose: () => void
  onCompleted: (attemptId: string) => void
}) {
  const [current, setCurrent] = React.useState(0)
  const [answers, setAnswers] = React.useState<Record<string, number>>({})
  const [secondsLeft, setSecondsLeft] = React.useState(test.duration * 60)
  const [submitting, setSubmitting] = React.useState(false)

  const total = test.questions.length
  const answeredCount = Object.keys(answers).length

  // Countdown timer
  React.useEffect(() => {
    if (secondsLeft <= 0) return
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [secondsLeft])

  // Auto-submit when time runs out
  React.useEffect(() => {
    if (secondsLeft === 0 && !submitting) {
      handleSubmit(true)
    }
     
  }, [secondsLeft])

  function selectOption(qId: string, optIdx: number) {
    setAnswers((a) => ({ ...a, [qId]: optIdx }))
  }

  async function handleSubmit(auto = false) {
    if (submitting) return
    setSubmitting(true)
    try {
      const r = await fetch(`/api/tests/${test.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchaseId: test.purchaseId, answers }),
      })
      if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        throw new Error(err.error || "Submit failed")
      }
      const data = await r.json()
      if (!auto) toast.success("Assessment submitted!")
      onCompleted(data.id)
    } catch (e: any) {
      toast.error(e.message || "Failed to submit. Please try again.")
      setSubmitting(false)
    }
  }

  const q = test.questions[current]
  const lowTime = secondsLeft <= 60
  const progressPct = total > 0 ? ((current + 1) / total) * 100 : 0

  return (
    <Dialog open onOpenChange={(o) => !o && !submitting && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] overflow-hidden p-0 sm:max-w-3xl"
      >
        {/* Header bar */}
        <div className="border-b bg-card px-5 py-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{test.name}</div>
              <div className="text-xs text-muted-foreground">
                Question {current + 1} of {total} · {answeredCount} answered
              </div>
            </div>
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold tabular-nums",
                lowTime
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              )}
            >
              <Timer className={cn("size-4", lowTime && "animate-pulse")} />
              {formatTime(secondsLeft)}
            </div>
          </div>
          <Progress value={progressPct} className="h-1.5" />
        </div>

        {/* Body — two-column on large screens */}
        <div className="grid max-h-[calc(92vh-180px)] grid-cols-1 gap-0 overflow-hidden lg:grid-cols-[1fr_220px]">
          {/* Question */}
          <div className="scroll-thin overflow-y-auto px-5 py-5 sm:px-7">
            <div className="mb-2 text-xs font-medium uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
              {test.category} assessment
            </div>
            <h3 className="mb-5 text-lg font-semibold leading-snug">{q.text}</h3>

            <RadioGroup
              value={answers[q.id] !== undefined ? String(answers[q.id]) : ""}
              onValueChange={(v) => selectOption(q.id, Number(v))}
              className="gap-2.5"
            >
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx
                return (
                  <label
                    key={idx}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-all hover:border-emerald-500/40 hover:bg-emerald-500/5",
                      selected
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-border bg-background"
                    )}
                  >
                    <RadioGroupItem
                      value={String(idx)}
                      id={`opt-${q.id}-${idx}`}
                      className="mt-0.5"
                    />
                    <span
                      className={cn(
                        "text-sm leading-relaxed",
                        selected ? "font-medium text-foreground" : "text-foreground/90"
                      )}
                    >
                      {opt.text}
                    </span>
                  </label>
                )
              })}
            </RadioGroup>

            <div className="mt-6 flex items-center justify-between gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={current === 0}
                onClick={() => setCurrent((c) => Math.max(0, c - 1))}
              >
                <ArrowLeft className="size-4" /> Previous
              </Button>
              {current < total - 1 ? (
                <Button size="sm" onClick={() => setCurrent((c) => Math.min(total - 1, c + 1))}>
                  Next <ArrowRight className="size-4" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => handleSubmit(false)}
                  disabled={submitting}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Submitting...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="size-4" /> Submit
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Palette */}
          <div className="hidden scroll-thin overflow-y-auto border-t bg-muted/20 p-4 lg:block lg:border-l lg:border-t-0">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <ListChecks className="size-3.5" /> Question palette
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {test.questions.map((qq, idx) => {
                const isAnswered = answers[qq.id] !== undefined
                const isCurrent = idx === current
                return (
                  <button
                    key={qq.id}
                    onClick={() => setCurrent(idx)}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md border text-xs font-medium transition-all",
                      isCurrent
                        ? "border-primary bg-primary text-primary-foreground ring-2 ring-primary/30"
                        : isAnswered
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-background text-muted-foreground hover:border-emerald-500/40"
                    )}
                  >
                    {idx + 1}
                  </button>
                )
              })}
            </div>
            <div className="mt-4 space-y-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span className="size-3 rounded border border-emerald-500/40 bg-emerald-500/15" />
                Answered ({answeredCount})
              </div>
              <div className="flex items-center gap-2">
                <span className="size-3 rounded border border-border bg-background" />
                Not yet ({total - answeredCount})
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="mt-4 w-full"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Submit now
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------------- Report View ----------------

function ReportView({ attemptId, onBack }: { attemptId: string; onBack: () => void }) {
  const setView = useAppStore((s) => s.setView)

  const { data: attempt, isLoading, error } = useQuery<AttemptResult>({
    queryKey: ["attempt", attemptId],
    queryFn: async () => {
      const r = await fetch(`/api/tests/attempts/${attemptId}`)
      if (r.status === 401) throw new Error("UNAUTHORIZED")
      if (!r.ok) throw new Error("Failed to load report")
      return r.json()
    },
    retry: false,
  })

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="mt-6 h-32 w-full" />
        <Skeleton className="mt-4 h-64 w-full" />
        <Skeleton className="mt-4 h-40 w-full" />
      </div>
    )
  }

  if (error || !attempt) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertError
          title="Report unavailable"
          desc={
            error?.message === "UNAUTHORIZED"
              ? "Please sign in to view this report."
              : "We couldn't load your report. Please try again."
          }
          onBack={onBack}
        />
      </div>
    )
  }

  const results = attempt.results || {}
  const isCorrectness = results.totalCorrect !== undefined
  const dims: Record<string, any> = results.dimensions || {}
  const topDimensions: string[] = results.topDimensions || []
  const topCareers: string[] = results.topCareers || []
  const summary: string = results.summary || ""
  const labels: Record<string, string> =
    (attempt.test as any)?.scoringLogic?.labels || {}

  // Build chart data
  const chartData = Object.entries(dims).map(([dim, val]: [string, any], idx) => {
    const labelRaw = labels[dim] || dim
    const shortLabel = labelRaw.split("—")[0].trim().split(",")[0].trim()
    return {
      dim,
      label: shortLabel,
      fullLabel: labelRaw,
      percent: val.percent ?? 0,
      score: val.score ?? val.correct ?? 0,
      max: val.maxScore ?? val.total ?? 0,
      isTop: topDimensions.includes(dim),
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }
  })

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-12">
      {/* Back */}
      <Button variant="ghost" size="sm" onClick={onBack} className="mb-4 -ml-2">
        <ArrowLeft className="size-4" /> Back to Assessments
      </Button>

      {/* Report header */}
      <Card className="card-hover overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                {attempt.test.category}
              </Badge>
              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{attempt.test.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Completed on{" "}
                {attempt.completedAt
                  ? new Date(attempt.completedAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4 text-center">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Overall score
              </div>
              <div className="mt-1 text-4xl font-bold text-emerald-700 dark:text-emerald-300">
                {attempt.score ?? 0}%
              </div>
              <div className="mt-1 flex items-center justify-center gap-1 text-xs text-muted-foreground">
                <Trophy className="size-3 text-amber-500" />
                {isCorrectness
                  ? `${results.totalCorrect}/${results.totalAll} correct`
                  : "avg. dimension score"}
              </div>
            </div>
          </div>
        </div>

        <CardContent className="p-6 sm:p-8">
          {attempt.test.reportIntro && (
            <div className="mb-6 rounded-lg border-l-4 border-emerald-500/60 bg-emerald-500/5 p-4 text-sm leading-relaxed text-foreground/80">
              {attempt.test.reportIntro}
            </div>
          )}

          {/* Summary */}
          {summary && (
            <div className="mb-6 flex gap-3 rounded-xl border bg-card p-4">
              <TrendingUp className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm leading-relaxed">{summary}</p>
            </div>
          )}

          {/* Chart */}
          <div className="mb-6">
            <div className="mb-3 flex items-center gap-2">
              <LineChart className="size-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-semibold">
                {isCorrectness ? "Accuracy by aptitude area" : "Your dimension scores"}
              </h3>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.01 165)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "oklch(0.5 0.02 165)" }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={50}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "oklch(0.5 0.02 165)" }}
                    unit="%"
                  />
                  <Tooltip
                    cursor={{ fill: "oklch(0.55 0.13 168 / 0.06)" }}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid oklch(0.9 0.01 165)",
                      fontSize: 12,
                    }}
                    formatter={(value: any, _name: any, props: any) => {
                      const d = props?.payload
                      if (isCorrectness) {
                        return [`${value}% (${d.score}/${d.max} correct)`, "Accuracy"]
                      }
                      return [`${value}%`, "Score"]
                    }}
                  />
                  <Bar dataKey="percent" radius={[6, 6, 0, 0]} maxBarSize={64}>
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={entry.isTop ? "#10b981" : "#5eead4"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Dimension breakdown */}
          <div className="mb-6">
            <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
              <Gauge className="size-4 text-emerald-600 dark:text-emerald-400" />
              Detailed breakdown
            </h3>
            <div className="space-y-3">
              {chartData.map((d) => (
                <div key={d.dim} className="rounded-lg border p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm" title={d.fullLabel}>
                        {d.label}
                      </span>
                      {d.isTop && (
                        <Badge className="bg-emerald-600 text-white">
                          <Star className="size-3" /> Top
                        </Badge>
                      )}
                    </div>
                    <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                      {d.percent}%
                    </span>
                  </div>
                  {d.fullLabel && d.fullLabel !== d.label && (
                    <div className="mb-1.5 text-xs text-muted-foreground">{d.fullLabel}</div>
                  )}
                  <Progress value={d.percent} className="h-1.5" />
                  <div className="mt-1 text-xs text-muted-foreground">
                    {isCorrectness
                      ? `${d.score} of ${d.max} correct`
                      : `Score: ${d.score} / ${d.max}`}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Careers */}
          {topCareers.length > 0 && (
            <div className="mb-2">
              <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
                <Target className="size-4 text-emerald-600 dark:text-emerald-400" />
                Recommended careers
              </h3>
              <div className="flex flex-wrap gap-2">
                {topCareers.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-200"
                  >
                    <Sparkles className="size-3.5" />
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="size-4" /> Back to Assessments
        </Button>
        <Button
          variant="outline"
          onClick={() => setView("recommendations", { dims: topDimensions })}
        >
          <Target className="size-4" /> View Recommended Courses
        </Button>
        <Button onClick={() => setView("dashboard")} className="bg-emerald-600 hover:bg-emerald-700">
          <TrendingUp className="size-4" /> Go to Dashboard
        </Button>
      </div>
    </div>
  )
}

function AlertError({ title, desc, onBack }: { title: string; desc: string; onBack: () => void }) {
  return (
    <Card className="card-hover p-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
      <Button variant="outline" onClick={onBack} className="mt-4">
        <ArrowLeft className="size-4" /> Back
      </Button>
    </Card>
  )
}
