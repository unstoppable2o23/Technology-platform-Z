"use client"

/**
 * BrandedLogin — the institution-specific login form.
 *
 * - Renders the institution's public branding (resolved server-side from the
 *   hostname and passed down as props — the client cannot tamper with it).
 * - Signs in through the EXISTING NextAuth credentials provider.
 * - After a successful sign-in, POST /api/tenant/post-login performs the
 *   server-side membership check for the domain's institution:
 *     * member  → active institution is auto-switched; continue to the app.
 *     * not a member → a secure institution-selection flow is offered
 *       (the user's own institutions + the platform default + join-with-code
 *       hint). Tenant access is NEVER granted from the domain alone.
 * - Password recovery: EduCompass has no self-service reset flow yet, so the
 *   link goes to the institution's support contact (or the platform). No
 *   fake reset emails.
 */

import { useEffect, useState } from "react"
import { signIn } from "next-auth/react"
import { toast } from "sonner"
import { Loader2, LogIn, ShieldCheck, ArrowRight, GraduationCap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { BrandingTheme } from "@/lib/tenant/branding"
import { cn } from "@/lib/utils"

export type LoginBrand = {
  institutionId: string
  code: string
  displayName: string
  shortName: string
  tagline: string
  welcomeMessage: string
  contactEmail: string | null
  logos: { main: string | null; dark: string | null; login: string | null; favicon: string | null }
  theme: BrandingTheme
}

type MembershipOption = {
  institutionId: string
  institutionName: string
  roleLabel: string | null
}

export function BrandedLogin({ brand }: { brand: LoginBrand | null }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [notMember, setNotMember] = useState<{ institutionName: string } | null>(null)
  const [memberships, setMemberships] = useState<MembershipOption[] | null>(null)
  const [switchingTo, setSwitchingTo] = useState<string | null>(null)

  const name = brand?.displayName ?? "EduCompass"
  const tagline = brand?.tagline ?? "Study & Career Guidance"
  const welcome = brand?.welcomeMessage ?? "Your complete guide to studying in India and abroad."
  const logo = brand?.logos.login ?? brand?.logos.main ?? null
  const primary = brand?.theme.colors.primary ?? "#00754a"
  const background = brand?.theme.colors.background ?? "#fafdfb"
  const supportEmail = brand?.contactEmail ?? "support@educompass.com"

  // If the session already exists (user refreshes /login), the post-login
  // membership sync runs immediately so members land in the right tenant.
  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then(async (s) => {
        if (!s?.user) return
        await fetch("/api/tenant/post-login", { method: "POST" })
      })
      .catch(() => {})
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })
      if (res?.error) {
        toast.error("Invalid email or password")
        setLoading(false)
        return
      }
      // Server-side membership decision for THIS hostname's institution.
      const post = await fetch("/api/tenant/post-login", { method: "POST" })
      const data = await post.json().catch(() => ({}))
      if (post.ok && data.status === "member") {
        window.location.href = "/"
        return
      }
      if (post.status === 403 && data.status === "not_member") {
        setNotMember({ institutionName: data.institution?.name ?? name })
        // Load the user's own live memberships for the selection flow.
        const me = await fetch("/api/institutions/me").then((r) => r.json()).catch(() => null)
        if (me?.memberships) {
          setMemberships(
            me.memberships
              .filter((m: { live: boolean }) => m.live)
              .map((m: { institutionId: string; institutionName: string; roleLabel: string | null }) => ({
                institutionId: m.institutionId,
                institutionName: m.institutionName,
                roleLabel: m.roleLabel,
              })),
          )
        }
        setLoading(false)
        return
      }
      // Platform host or no tenant resolution — plain continuation.
      window.location.href = "/"
    } catch {
      toast.error("Something went wrong. Please try again.")
      setLoading(false)
    }
  }

  const switchTo = async (institutionId: string) => {
    setSwitchingTo(institutionId)
    await fetch("/api/institutions/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ institutionId }),
    }).catch(() => {})
    window.location.href = "/"
  }

  // ---- Secure institution-selection flow (non-members) ----------------------
  if (notMember) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4" style={{ background }}>
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm">
          <div className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={name} className="h-10 w-auto object-contain" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg text-white" style={{ background: primary }}>
                <GraduationCap className="h-5 w-5" />
              </div>
            )}
            <div>
              <h1 className="text-lg font-bold leading-tight">You are signed in</h1>
              <p className="text-sm text-muted-foreground">but not a member of {notMember.institutionName}.</p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <p className="text-sm text-muted-foreground">
              This portal belongs to <strong>{notMember.institutionName}</strong>. Choose how to
              continue:
            </p>
            {memberships && memberships.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Your institutions
                </p>
                {memberships.map((m) => (
                  <button
                    key={m.institutionId}
                    onClick={() => switchTo(m.institutionId)}
                    disabled={switchingTo !== null}
                    className="flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-sm transition-colors hover:bg-accent"
                  >
                    <span className="font-medium">
                      {m.institutionName}
                      {m.roleLabel ? <span className="ml-2 text-xs text-muted-foreground">{m.roleLabel}</span> : null}
                    </span>
                    {switchingTo === m.institutionId ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowRight className="h-4 w-4 opacity-60" />
                    )}
                  </button>
                ))}
              </div>
            ) : null}
            <a
              href="/"
              className="flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-sm transition-colors hover:bg-accent"
            >
              <span className="font-medium">Continue to EduCompass (main platform)</span>
              <ArrowRight className="h-4 w-4 opacity-60" />
            </a>
            <div className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
              Want to join {notMember.institutionName}? Ask your administrator for an invitation,
              or use the institution code from your invitation letter on the{" "}
              <a href="/join" className="font-medium underline" style={{ color: primary }}>
                join page
              </a>
              . You can also request access at{" "}
              <a href={`mailto:${supportEmail}`} className="font-medium underline" style={{ color: primary }}>
                {supportEmail}
              </a>
              .
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---- Branded sign-in ---------------------------------------------------------
  return (
    <div className="flex min-h-screen" style={{ background }}>
      <div className="flex w-full flex-col lg:flex-row">
        {/* Brand panel */}
        <div
          className="relative flex flex-col justify-between p-10 text-white lg:w-[46%]"
          style={{
            background: `linear-gradient(150deg, ${primary} 0%, ${shade(primary, -18)} 100%)`,
          }}
        >
          <div className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={name} className="h-11 w-auto object-contain" />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                <GraduationCap className="h-6 w-6" />
              </div>
            )}
            <div className="leading-tight">
              <div className="text-lg font-bold">{name}</div>
              <div className="text-xs uppercase tracking-wider opacity-80">{tagline}</div>
            </div>
          </div>
          <div className="py-10">
            <h1 className="max-w-md text-3xl font-bold leading-tight lg:text-4xl">{welcome}</h1>
            <p className="mt-4 max-w-md text-sm opacity-85">
              Assessments, career guidance, university exploration and learning roadmaps —
              brought to you by {name}.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs opacity-75">
            <ShieldCheck className="h-4 w-4" />
            Secured by EduCompass — one account, one platform.
          </div>
        </div>

        {/* Form panel */}
        <div className="flex flex-1 items-center justify-center p-8">
          <div className="w-full max-w-sm">
            <h2 className="text-2xl font-bold">Welcome back</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to your {name} account
            </p>

            <form onSubmit={handleLogin} className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className={cn("w-full font-semibold")}
                style={{ background: brand?.theme.colors.button ?? primary }}
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
                Sign in
              </Button>
            </form>

            <div className="mt-4 text-center">
              <a
                href={`mailto:${supportEmail}?subject=Password%20recovery%20-%20${encodeURIComponent(name)}`}
                className="text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                Forgot your password? Contact {brand ? "your institution support" : "support"} ({supportEmail})
              </a>
            </div>

            <div className="mt-6 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
              New here?{" "}
              <a href="/" className="font-medium underline" style={{ color: primary }}>
                Create a free account
              </a>
              {brand ? (
                <>
                  {" "}then join <strong>{name}</strong> with your institution code{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono">{brand.code}</code>.
                </>
              ) : (
                "."
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Darken/lighten a hex colour by a percentage (for the gradient panel). */
function shade(hex: string, percent: number): string {
  const num = parseInt(hex.replace("#", ""), 16)
  const amt = Math.round(2.55 * percent)
  const r = Math.min(255, Math.max(0, (num >> 16) + amt))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt))
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + amt))
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}
