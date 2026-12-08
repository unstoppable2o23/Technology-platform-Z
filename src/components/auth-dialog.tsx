"use client"

import { useAppStore } from "@/lib/store"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useState } from "react"
import { signIn } from "next-auth/react"
import { toast } from "sonner"
import { Loader2, GraduationCap } from "lucide-react"

export function AuthDialog() {
  const { authOpen, authMode, setAuthOpen, setSession, setView, setOnboardingOpen, counsellorRef, setCounsellorRef } = useAppStore()
  const [loading, setLoading] = useState(false)

  // login state
  const [loginEmail, setLoginEmail] = useState("")
  const [loginPassword, setLoginPassword] = useState("")

  // signup state
  const [suName, setSuName] = useState("")
  const [suEmail, setSuEmail] = useState("")
  const [suPassword, setSuPassword] = useState("")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const res = await signIn("credentials", {
      email: loginEmail,
      password: loginPassword,
      redirect: false,
    })
    setLoading(false)
    if (res?.error) {
      toast.error("Invalid email or password")
      return
    }
    // fetch session
    const s = await fetch("/api/auth/session").then((r) => r.json())
    if (s?.user) {
      setSession({
        id: s.user.id,
        email: s.user.email,
        name: s.user.name,
        role: s.user.role,
      })
      toast.success(`Welcome back, ${s.user.name}!`)
      setAuthOpen(false)
      setLoginEmail("")
      setLoginPassword("")
    }
  }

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
          counsellorReferralId: counsellorRef || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Signup failed")
        setLoading(false)
        return
      }
      if (data.linkedCounsellor) {
        toast.success(`Linked to counsellor ${data.linkedCounsellor}`)
      }
      // auto login
      const res2 = await signIn("credentials", {
        email: suEmail,
        password: suPassword,
        redirect: false,
      })
      if (res2?.error) {
        toast.error("Account created. Please log in.")
        setAuthOpen(false)
        setLoading(false)
        return
      }
      const s = await fetch("/api/auth/session").then((r) => r.json())
      if (s?.user) {
        setSession({
          id: s.user.id,
          email: s.user.email,
          name: s.user.name,
          role: s.user.role,
        })
        toast.success(`Welcome to EduCompass, ${s.user.name}!`)
        setAuthOpen(false)
        setSuName("")
        setSuEmail("")
        setSuPassword("")
        // Clear the referral once consumed.
        if (counsellorRef) setCounsellorRef(null)
        // Trigger onboarding for new students
        if (s.user.role === "STUDENT") {
          setOnboardingOpen(true)
        } else {
          setView("dashboard")
        }
      }
    } catch {
      toast.error("Something went wrong")
    }
    setLoading(false)
  }

  return (
    <Dialog open={authOpen} onOpenChange={(o) => setAuthOpen(o)}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <GraduationCap className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center text-xl">Welcome to EduCompass</DialogTitle>
          <DialogDescription className="text-center">
            Sign in to save courses, track applications, and access assessments.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue={authMode} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Log in</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form onSubmit={handleLogin} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="li-email">Email</Label>
                <Input
                  id="li-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="li-pass">Password</Label>
                <Input
                  id="li-pass"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Log in
              </Button>
              <p className="rounded-lg bg-muted p-2 text-center text-xs text-muted-foreground">
                Demo: <b>student@educompass.com</b> / student123
              </p>
            </form>
          </TabsContent>

          <TabsContent value="signup">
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
                Create account
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
