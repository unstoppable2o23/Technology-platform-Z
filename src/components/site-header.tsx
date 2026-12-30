"use client"

/**
 * SiteHeader — Professional EdTech Navigation
 * ===========================================
 * Redesigned with organized dropdown groups:
 *   Discover  → Courses, Universities, Countries, Exams, Scholarships
 *   AI Tools  → AI Course Finder, Career Predictor, Career Match
 *   Resources → Mock Tests, Interview Prep, Learning Roadmap, Achievements
 *   Career    → Career Exploration, Opportunities
 *
 * Design: compact height, subtle active states, clean dropdowns with icons,
 * smooth hover transitions. Dark-mode preserved. Mobile uses a Sheet with
 * expandable sections.
 */

import { useAppStore, type ViewName } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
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
  Menu,
  LogOut,
  Users,
  UserCog,
  UserCircle,
  ChevronDown,
  Sparkles,
  Target,
  MessageSquare,
  Route,
  FolderKanban,
  FileDown,
  ChevronRight,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { signOut } from "next-auth/react"
import { toast } from "sonner"
import { BrandMark, useTenantBrand } from "@/components/tenant-brand"
import { isViewAllowedForState } from "@/lib/tenant/module-view-map"

// ---- Navigation group config ----------------------------------------------

type NavChild = {
  view: ViewName
  label: string
  icon: React.ElementType
  desc?: string
}

type NavGroup = {
  id: string
  label: string
  children: NavChild[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "discover",
    label: "Discover",
    children: [
      { view: "courses", label: "Courses", icon: BookOpen, desc: "Browse 1,400+ courses across fields" },
      { view: "universities", label: "Universities", icon: Building2, desc: "Explore top-ranked universities" },
      { view: "abroad", label: "Countries", icon: Globe2, desc: "Study in India & abroad guidance" },
      { view: "exams", label: "Exams", icon: FileText, desc: "Entrance exam patterns & dates" },
      { view: "scholarships", label: "Scholarships", icon: Award, desc: "Funding opportunities" },
    ],
  },
  {
    id: "ai-tools",
    label: "AI Tools",
    children: [
      { view: "finder", label: "AI Course Finder", icon: Sparkles, desc: "Personalized course recommendations" },
      { view: "predictor", label: "Career Predictor", icon: Target, desc: "Discover careers that match you" },
      { view: "recommendations", label: "Career Match", icon: Compass, desc: "Find opportunities for your profile" },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    children: [
      { view: "mocktests", label: "Mock Tests", icon: ClipboardCheck, desc: "Free practice tests with scoring" },
      { view: "interview-prep", label: "Interview Preparation", icon: MessageSquare, desc: "Practice questions & self-evaluation" },
      { view: "roadmap", label: "Learning Roadmap", icon: Route, desc: "Structured learning paths" },
      { view: "achievements", label: "Achievements", icon: FolderKanban, desc: "Showcase your accomplishments" },
      { view: "portfolio", label: "My Portfolio", icon: FileDown, desc: "Auto-built printable portfolio" },
    ],
  },
  {
    id: "career",
    label: "Career",
    children: [
      { view: "careers", label: "Career Exploration", icon: Briefcase, desc: "Browse 140+ career paths" },
      { view: "opportunities", label: "Opportunities", icon: Globe2, desc: "Internship & job portal directory" },
      { view: "tests", label: "Psychometric Assessments", icon: Brain, desc: "Career, personality & aptitude tests" },
    ],
  },
]

// Flat set of all child views for active-state lookup
const ALL_CHILD_VIEWS = new Set<string>(NAV_GROUPS.flatMap((g) => g.children.map((c) => c.view)))

/** Which group contains a given view? */
function groupForView(view: string): string | null {
  for (const g of NAV_GROUPS) {
    if (g.children.some((c) => c.view === view)) return g.id
  }
  return null
}

export function SiteHeader() {
  const { view, setView, setAuthOpen, session, setSession } = useAppStore()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [expandedGroup, setExpandedGroup] = useState<string | null>("ai-tools")
  // Phase 4: white-label brand + module-aware navigation
  const tenantBrand = useTenantBrand()
  const moduleState = useAppStore((s) => s.moduleState)
  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    children: g.children.filter((c) => isViewAllowedForState(moduleState, c.view)),
  })).filter((g) => g.children.length > 0)
  const viewAllowed = (v: ViewName) => isViewAllowedForState(moduleState, v)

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

  const activeGroup = groupForView(view)

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <button
          onClick={() => setView("home")}
          className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-80"
        >
          <BrandMark size={32} />
          <div className="hidden flex-col leading-none sm:flex">
            <span className="text-base font-bold tracking-tight">
              {tenantBrand?.displayName ?? "EduCompass"}
            </span>
            <span className="text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
              {tenantBrand?.tagline ?? "Study & Career Guidance"}
            </span>
          </div>
        </button>

        {/* Desktop nav — grouped dropdowns */}
        <nav className="hidden flex-1 items-center justify-center gap-0.5 lg:flex">
          {visibleGroups.map((group) => {
            const isActive = activeGroup === group.id
            return (
              <DropdownMenu key={group.id}>
                <DropdownMenuTrigger asChild>
                  <button
                    className={cn(
                      "flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    {group.label}
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-64">
                  <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {group.children.map((child) => {
                    const Icon = child.icon
                    return (
                      <DropdownMenuItem
                        key={child.view}
                        onClick={() => handleNav(child.view)}
                        className={cn(
                          "flex items-start gap-2.5 py-2",
                          view === child.view && "bg-primary/5",
                        )}
                      >
                        <div className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                          view === child.view
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground",
                        )}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium leading-tight">{child.label}</div>
                          {child.desc && (
                            <div className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                              {child.desc}
                            </div>
                          )}
                        </div>
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )
          })}
        </nav>

        {/* Right actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle />

          {session ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="flex items-center gap-2 px-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {session.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden max-w-[80px] truncate text-sm font-medium md:inline">
                    {session.name.split(" ")[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-semibold">{session.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{session.email}</p>
                </div>
                <DropdownMenuSeparator />
                {viewAllowed("dashboard") && (
                  <DropdownMenuItem onClick={() => handleNav("dashboard")}>
                    <LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard
                  </DropdownMenuItem>
                )}
                {viewAllowed("my-profile") && (
                  <DropdownMenuItem onClick={() => handleNav("my-profile")}>
                    <UserCircle className="mr-2 h-4 w-4" /> My Profile
                  </DropdownMenuItem>
                )}
                {viewAllowed("achievements") && (
                  <DropdownMenuItem onClick={() => handleNav("achievements")}>
                    <FolderKanban className="mr-2 h-4 w-4" /> Achievements & Certifications
                  </DropdownMenuItem>
                )}
                {viewAllowed("interview-prep") && (
                  <DropdownMenuItem onClick={() => handleNav("interview-prep")}>
                    <MessageSquare className="mr-2 h-4 w-4" /> Interview Preparation
                  </DropdownMenuItem>
                )}
                {viewAllowed("roadmap") && (
                  <DropdownMenuItem onClick={() => handleNav("roadmap")}>
                    <Route className="mr-2 h-4 w-4" /> Learning Roadmap
                  </DropdownMenuItem>
                )}
                {viewAllowed("opportunities") && (
                  <DropdownMenuItem onClick={() => handleNav("opportunities")}>
                    <Briefcase className="mr-2 h-4 w-4" /> Opportunities
                  </DropdownMenuItem>
                )}
                {session.role === "COUNSELLOR" && viewAllowed("counsellor") && (
                  <DropdownMenuItem onClick={() => handleNav("counsellor")}>
                    <Users className="mr-2 h-4 w-4" /> Counsellor Dashboard
                  </DropdownMenuItem>
                )}
                {session.role === "ADMIN" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => handleNav("admin")}>
                      <Shield className="mr-2 h-4 w-4" /> Admin Panel
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleNav("usermgmt")}>
                      <UserCog className="mr-2 h-4 w-4" /> User Management
                    </DropdownMenuItem>
                  </>
                )}
                {session.isSuperAdmin && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <a href="/super-admin">
                        <Compass className="mr-2 h-4 w-4" /> Platform Admin
                      </a>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                  <LogOut className="mr-2 h-4 w-4" /> Log out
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
                  <BrandMark size={32} />
                  {tenantBrand?.displayName ?? "EduCompass"}
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-4 flex flex-col gap-1">
                {/* Expandable groups */}
                {visibleGroups.map((group) => {
                  const isExpanded = expandedGroup === group.id
                  const hasActive = group.children.some((c) => c.view === view)
                  return (
                    <div key={group.id}>
                      <button
                        onClick={() => setExpandedGroup(isExpanded ? null : group.id)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                          hasActive
                            ? "bg-primary/10 text-primary"
                            : "text-foreground hover:bg-accent",
                        )}
                      >
                        <span className="flex items-center gap-2">
                          {group.label}
                          {hasActive && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                        </span>
                        <ChevronRight className={cn("h-4 w-4 transition-transform", isExpanded && "rotate-90")} />
                      </button>
                      {isExpanded && (
                        <div className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l border-border/60 pl-3">
                          {group.children.map((child) => {
                            const Icon = child.icon
                            return (
                              <button
                                key={child.view}
                                onClick={() => handleNav(child.view)}
                                className={cn(
                                  "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                                  view === child.view
                                    ? "bg-primary/10 text-primary font-medium"
                                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                                )}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                {child.label}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}

                {/* Auth section */}
                <div className="my-2 h-px bg-border" />
                {session ? (
                  <>
                    {viewAllowed("dashboard") && (
                      <button
                        onClick={() => handleNav("dashboard")}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                      >
                        <LayoutDashboard className="h-4 w-4" /> Dashboard
                      </button>
                    )}
                    {session.role === "COUNSELLOR" && viewAllowed("counsellor") && (
                      <button
                        onClick={() => handleNav("counsellor")}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                      >
                        <Users className="h-4 w-4" /> Counsellor Dashboard
                      </button>
                    )}
                    {session.role === "ADMIN" && (
                      <>
                        <button
                          onClick={() => handleNav("admin")}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                        >
                          <Shield className="h-4 w-4" /> Admin Panel
                        </button>
                        <button
                          onClick={() => handleNav("usermgmt")}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                        >
                          <UserCog className="h-4 w-4" /> User Management
                        </button>
                      </>
                    )}
                    {session.isSuperAdmin && (
                      <a
                        href="/super-admin"
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                      >
                        <Compass className="h-4 w-4" /> Platform Admin
                      </a>
                    )}
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
                    >
                      <LogOut className="h-4 w-4" /> Log out
                    </button>
                  </>
                ) : (
                  <div className="mt-2 flex flex-col gap-2">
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
