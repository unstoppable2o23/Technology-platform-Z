"use client"

import { useAppStore, type ViewName } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  GraduationCap,
  Globe2,
  BookOpen,
  Building2,
  FileText,
  Award,
  Brain,
  Briefcase,
  Compass,
  ClipboardCheck,
  LayoutDashboard,
  Shield,
  ShieldCheck,
  Menu,
  LogOut,
  User,
  Users,
  UserCog,
  UserCircle,
  ChevronDown,
  Sparkles,
  Target,
  MessageSquare,
  MapPin,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { signOut } from "next-auth/react"
import { toast } from "sonner"

const NAV_ITEMS: {
  view: ViewName
  label: string
  icon: React.ElementType
}[] = [
  { view: "abroad", label: "Study Abroad", icon: Globe2 },
  { view: "courses", label: "Courses", icon: BookOpen },
  { view: "universities", label: "Universities", icon: Building2 },
  { view: "exams", label: "Exams", icon: FileText },
  { view: "mocktests", label: "Mock Tests", icon: ClipboardCheck },
  { view: "scholarships", label: "Scholarships", icon: Award },
  { view: "careers", label: "Careers", icon: Briefcase },
  { view: "tests", label: "Assessments", icon: Brain },
  { view: "recommendations", label: "Career Match", icon: Compass },
]

export function SiteHeader() {
  const { view, setView, setAuthOpen, session, setSession, setMobileNavOpen } =
    useAppStore()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleNav = (v: ViewName) => {
    setView(v)
    setMobileOpen(false)
  }

  const handleLogout = async () => {
    await signOut({ redirect: false })
    setSession(null)
    setView("home")
    toast.success("Logged out successfully")
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <button
          onClick={() => setView("home")}
          className="flex items-center gap-2 transition-opacity hover:opacity-80"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="hidden flex-col leading-none sm:flex">
            <span className="text-lg font-bold tracking-tight">EduCompass</span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Study & Career Guidance
            </span>
          </div>
        </button>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-0.5 lg:flex">
          {/* AI Course Finder — highlighted */}
          <button
            onClick={() => handleNav("finder")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary transition-all hover:bg-primary/20",
              view === "finder" && "ring-2 ring-primary/30",
            )}
          >
            <Sparkles className="h-4 w-4" />
            AI Course Finder
          </button>
          <button
            onClick={() => handleNav("predictor")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg bg-violet-500/10 px-3 py-2 text-sm font-semibold text-violet-700 transition-all hover:bg-violet-500/20 dark:text-violet-300",
              view === "predictor" && "ring-2 ring-violet-500/30",
            )}
          >
            <Target className="h-4 w-4" />
            Career Predictor
          </button>
          {NAV_ITEMS.map((item) => (
            <button
              key={item.view}
              onClick={() => handleNav(item.view)}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                view === item.view
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          <ThemeToggle />

          {session ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {session.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden max-w-[100px] truncate text-sm font-medium sm:inline">
                    {session.name.split(" ")[0]}
                  </span>
                  <ChevronDown className="h-4 w-4 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-semibold">{session.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {session.email}
                  </p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleNav("dashboard")}>
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  Dashboard
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("my-profile")}>
                  <UserCircle className="mr-2 h-4 w-4" />
                  My Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("portfolio")}>
                  <FileText className="mr-2 h-4 w-4" />
                  My Portfolio
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("achievements")}>
                  <Award className="mr-2 h-4 w-4" />
                  My Achievements
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("certifications")}>
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  My Certifications
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleNav("interview-prep")}>
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Interview Prep
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("roadmap")}>
                  <MapPin className="mr-2 h-4 w-4" />
                  Learning Roadmap
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNav("opportunities")}>
                  <Briefcase className="mr-2 h-4 w-4" />
                  Opportunities
                </DropdownMenuItem>
                {session.role === "COUNSELLOR" && (
                  <DropdownMenuItem onClick={() => handleNav("counsellor")}>
                    <Users className="mr-2 h-4 w-4" />
                    Counsellor Dashboard
                  </DropdownMenuItem>
                )}
                {session.role === "ADMIN" && (
                  <>
                    <DropdownMenuItem onClick={() => handleNav("admin")}>
                      <Shield className="mr-2 h-4 w-4" />
                      Admin Panel
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleNav("usermgmt")}>
                      <UserCog className="mr-2 h-4 w-4" />
                      User & Permission Management
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => setAuthOpen(true, "login")}
              >
                Log in
              </Button>
              <Button
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => setAuthOpen(true, "signup")}
              >
                Sign up
              </Button>
            </>
          )}

          {/* Mobile menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] overflow-y-auto">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  EduCompass
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-1">
                {/* AI Course Finder — highlighted */}
                <button
                  onClick={() => handleNav("finder")}
                  className={cn(
                    "flex items-center gap-3 rounded-lg bg-primary/10 px-3 py-2.5 text-sm font-semibold text-primary transition-colors",
                    view === "finder" && "ring-2 ring-primary/30",
                  )}
                >
                  <Sparkles className="h-4 w-4" />
                  AI Course Finder
                </button>
                <button
                  onClick={() => handleNav("predictor")}
                  className={cn(
                    "flex items-center gap-3 rounded-lg bg-violet-500/10 px-3 py-2.5 text-sm font-semibold text-violet-700 transition-colors dark:text-violet-300",
                    view === "predictor" && "ring-2 ring-violet-500/30",
                  )}
                >
                  <Target className="h-4 w-4" />
                  Career Predictor
                </button>
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.view}
                      onClick={() => handleNav(item.view)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        view === item.view
                          ? "bg-primary/10 text-primary"
                          : "text-foreground hover:bg-accent"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  )
                })}
                {session && (
                  <>
                    <div className="my-2 h-px bg-border" />
                    <button
                      onClick={() => handleNav("dashboard")}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Dashboard
                    </button>
                    {session.role === "COUNSELLOR" && (
                      <button
                        onClick={() => handleNav("counsellor")}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                      >
                        <Users className="h-4 w-4" />
                        Counsellor Dashboard
                      </button>
                    )}
                    {session.role === "ADMIN" && (
                      <>
                        <button
                          onClick={() => handleNav("admin")}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                        >
                          <Shield className="h-4 w-4" />
                          Admin Panel
                        </button>
                        <button
                          onClick={() => handleNav("usermgmt")}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent"
                        >
                          <UserCog className="h-4 w-4" />
                          User & Permission Management
                        </button>
                      </>
                    )}
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10"
                    >
                      <LogOut className="h-4 w-4" />
                      Log out
                    </button>
                  </>
                )}
                {!session && (
                  <div className="mt-4 flex flex-col gap-2">
                    <Button onClick={() => { setAuthOpen(true, "login"); setMobileOpen(false) }}>
                      Log in
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => { setAuthOpen(true, "signup"); setMobileOpen(false) }}
                    >
                      Sign up
                    </Button>
                  </div>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
