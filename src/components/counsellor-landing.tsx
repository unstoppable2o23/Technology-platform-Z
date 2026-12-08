"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { signIn } from "next-auth/react"
import { toast } from "sonner"
import {
  GraduationCap,
  Users,
  Building2,
  Sparkles,
  Check,
  Copy,
  Link2,
  Loader2,
  AlertCircle,
  ArrowRight,
  UserCircle2,
  ShieldCheck,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"

type CounsellorInfo = {
  urlId: string
  name: string
  organisation: string | null
  specialisation: string | null
  bio: string | null
  studentCount: number
} | null

export function CounsellorLanding({
  counsellor,
  counsellorId,
  shareUrl,
}: {
  counsellor: CounsellorInfo
  counsellorId: string
  shareUrl: string
}) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [session, setSession] = useState<{ user?: { name?: string; email?: string; role?: string } } | null>(null)

  // signup form state
  const [suName, setSuName] = useState("")
  const [suEmail, setSuEmail] = useState("")
  const [suPassword, setSuPassword] = useState("")

  // login form state
  const [liEmail, setLiEmail] = useState("")
  const [liPassword, setLiPassword] = useState("")

  // Check if the visitor is already logged in (so we can offer self-linking
  // instead of forcing a re-registration).
  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((s) => setSession(s))
      .catch(() => {})
  }, [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast.success("Referral URL copied")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Could not copy")
    }
  }

  // ---- Signup with auto-link to counsellor -------------------------------
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: suName,
          email: suEmail,
          password: suPassword,
          counsellorReferralId: counsellorId, // auto-links student -> this counsellor
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Signup failed")
        setLoading(false)
        return
      }
      if (data.linkedCounsellor) {
        toast.success(`You are now linked to ${data.linkedCounsellor}`)
      }
      // Auto-login
      const res2 = await signIn("credentials", {
        email: suEmail,
        password: suPassword,
        redirect: false,
      })
      if (res2?.error) {
        toast.error("Account created. Please log in.")
        setLoading(false)
        return
      }
      toast.success("Welcome to EduCompass! Your onboarding will begin shortly.")
      router.push("/")
    } catch {
      toast.error("Something went wrong")
    }
    setLoading(false)
  }

  // ---- Login (then self-link if not already linked) ----------------------
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await signIn("credentials", {
        email: liEmail,
        password: liPassword,
        redirect: false,
      })
      if (res?.error) {
        toast.error("Invalid email or password")
        setLoading(false)
        return
      }
      // Try to self-link the existing student to this counsellor. If already
      // linked to a different counsellor, the API will return 409 and we
      // simply proceed (the student keeps their existing counsellor).
      const linkRes = await fetch("/api/profile/link-counsellor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlId: counsellorId }),
      })
      const linkData = await linkRes.json().catch(() => ({}))
      if (linkRes.ok && linkData.counsellorName) {
        toast.success(`Linked to ${linkData.counsellorName}`)
      } else if (linkData.alreadyLinked) {
        toast("You are already linked to another counsellor")
      }
      router.push("/")
    } catch {
      toast.error("Login failed")
    }
    setLoading(false)
  }

  // ---- Already-logged-in visitor: offer one-click self-link --------------
  const handleSelfLink = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/profile/link-counsellor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlId: counsellorId }),
      })
      const data = await res.json()
      if (res.ok && data.counsellorName) {
        toast.success(`You are now linked to ${data.counsellorName}`)
        router.push("/")
      } else if (data.alreadyLinked) {
        toast("You are already linked to another counsellor")
        router.push("/")
      } else {
        toast.error(data.error || "Could not link to counsellor")
      }
    } catch {
      toast.error("Something went wrong")
    }
    setLoading(false)
  }

  // ---- Not-found state ---------------------------------------------------
  if (!counsellor) {
    return (
      <Shell>
        <Card className="mx-auto max-w-lg">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <AlertCircle className="h-10 w-10 text-muted-foreground" />
            <h1 className="mt-4 text-xl font-bold">Counsellor not found</h1>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              The referral link <span className="font-mono text-xs">{shareUrl}</span> does not
              match an active counsellor. Please check the link or contact the counsellor who
              shared it with you.
            </p>
            <Button asChild className="mt-6">
              <Link href="/">Go to EduCompass home</Link>
            </Button>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mx-auto max-w-5xl"
      >
        {/* Counsellor hero */}
        <Card className="overflow-hidden border-primary/30">
          <CardContent className="p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground text-xl font-bold">
                {counsellor.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold sm:text-3xl">{counsellor.name}</h1>
                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="mr-1 h-3 w-3" />
                    Verified Counsellor
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {counsellor.organisation && (
                    <span className="flex items-center gap-1.5">
                      <Building2 className="h-4 w-4" />
                      {counsellor.organisation}
                    </span>
                  )}
                  {counsellor.specialisation && (
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4" />
                      {counsellor.specialisation}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <Users className="h-4 w-4" />
                    {counsellor.studentCount} student{counsellor.studentCount === 1 ? "" : "s"} guided
                  </span>
                </div>
                {counsellor.bio && (
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    {counsellor.bio}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]">
          {/* Left: value proposition */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <GraduationCap className="h-5 w-5 text-primary" />
                  Your guided path to studying abroad
                </CardTitle>
                <CardDescription>
                  By registering through {counsellor.name}&apos;s referral link, you get a dedicated
                  counsellor who will guide you through every step — automatically linked to your
                  account, no manual setup needed.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {[
                    "Personalised course & university recommendations",
                    "Psychometric assessments with expert interpretation",
                    "Application tracking and progress monitoring",
                    "Direct access to your counsellor's guidance tools",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Referral URL card */}
            <Card className="border-primary/20">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Link2 className="h-4 w-4 text-primary" />
                  This is your counsellor&apos;s unique referral URL
                </CardTitle>
                <CardDescription className="text-xs">
                  Every counsellor gets a permanent, unique link. Share it with students so they
                  register under your guidance.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input readOnly value={shareUrl} className="flex-1 bg-muted font-mono text-xs" />
                  <Button onClick={handleCopy} variant="outline" className="shrink-0">
                    {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                    {copied ? "Copied" : "Copy URL"}
                  </Button>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  COUNSELLOR-ID: <span className="font-mono">{counsellor.urlId}</span>
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Right: auth card */}
          <div className="lg:col-span-1">
            <Card className="lg:sticky lg:top-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <UserCircle2 className="h-5 w-5 text-primary" />
                  Get started
                </CardTitle>
                <CardDescription>
                  Register or log in to link with {counsellor.name}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {session?.user ? (
                  // Already logged in — offer one-click self-link
                  <div className="space-y-4">
                    <div className="rounded-lg bg-muted p-3 text-sm">
                      <p className="font-medium">Signed in as {session.user.name}</p>
                      <p className="text-xs text-muted-foreground">{session.user.email}</p>
                    </div>
                    <Button onClick={handleSelfLink} disabled={loading} className="w-full">
                      {loading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="mr-2 h-4 w-4" />
                      )}
                      Link me to {counsellor.name}
                    </Button>
                    <Button asChild variant="outline" className="w-full">
                      <Link href="/">Go to dashboard</Link>
                    </Button>
                  </div>
                ) : (
                  <Tabs defaultValue="signup">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="signup">Sign up</TabsTrigger>
                      <TabsTrigger value="login">Log in</TabsTrigger>
                    </TabsList>

                    <TabsContent value="signup" className="mt-4">
                      <form onSubmit={handleSignup} className="space-y-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="su-name">Full name</Label>
                          <Input
                            id="su-name"
                            required
                            value={suName}
                            onChange={(e) => setSuName(e.target.value)}
                            placeholder="Your name"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="su-email">Email</Label>
                          <Input
                            id="su-email"
                            type="email"
                            required
                            value={suEmail}
                            onChange={(e) => setSuEmail(e.target.value)}
                            placeholder="you@example.com"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="su-pass">Password</Label>
                          <Input
                            id="su-pass"
                            type="password"
                            required
                            minLength={6}
                            value={suPassword}
                            onChange={(e) => setSuPassword(e.target.value)}
                            placeholder="At least 6 characters"
                          />
                        </div>
                        <Button type="submit" className="w-full" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Register & link to counsellor
                        </Button>
                        <p className="text-center text-xs text-muted-foreground">
                          You&apos;ll be automatically linked to {counsellor.name}.
                        </p>
                      </form>
                    </TabsContent>

                    <TabsContent value="login" className="mt-4">
                      <form onSubmit={handleLogin} className="space-y-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="li-email">Email</Label>
                          <Input
                            id="li-email"
                            type="email"
                            required
                            value={liEmail}
                            onChange={(e) => setLiEmail(e.target.value)}
                            placeholder="you@example.com"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="li-pass">Password</Label>
                          <Input
                            id="li-pass"
                            type="password"
                            required
                            value={liPassword}
                            onChange={(e) => setLiPassword(e.target.value)}
                            placeholder="••••••••"
                          />
                        </div>
                        <Button type="submit" className="w-full" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Log in & link
                        </Button>
                        <p className="text-center text-xs text-muted-foreground">
                          Existing students will be linked to {counsellor.name}.
                        </p>
                      </form>
                    </TabsContent>
                  </Tabs>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Footer link home */}
        <div className="mt-8 text-center">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground hover:underline"
          >
            Explore EduCompass without a counsellor →
          </Link>
        </div>
      </motion.div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-primary/5 via-background to-background">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-lg font-bold tracking-tight">EduCompass</span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Study & Career Guidance
              </span>
            </div>
          </Link>
        </div>
      </header>
      <main className="flex-1 px-4 py-8 sm:px-6 lg:py-12">{children}</main>
      <footer className="border-t bg-background/60 px-4 py-6 text-center text-xs text-muted-foreground sm:px-6">
        EduCompass — Your complete education & career companion
      </footer>
    </div>
  )
}
