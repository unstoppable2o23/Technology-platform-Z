/**
 * URL ↔ View Mapping & Sync
 * =========================
 * Maps internal view names to clean, shareable URL paths and keeps the
 * browser URL in sync with the Zustand store.
 *
 * Every page has its own unique URL:
 *   home           → /
 *   abroad         → /study-abroad
 *   courses        → /courses
 *   universities   → /universities
 *   exams          → /exams
 *   scholarships   → /scholarships
 *   tests          → /assessments
 *   careers        → /careers
 *   recommendations → /career-match
 *   dashboard      → /dashboard
 *   admin          → /admin
 *   mocktests      → /mock-tests
 *   join1          → /join
 *   counsellor     → /counsellor
 *   usermgmt       → /user-management
 *   finder         → /ai-course-finder
 *   predictor      → /career-predictor
 *   my-profile     → /my-profile
 *   interview-prep → /interview-preparation
 *   achievements   → /achievements
 *   opportunities  → /opportunities
 *   roadmap        → /learning-roadmap
 *   portfolio      → /portfolio
 *   auth           → / (no separate URL — modal only)
 */

import type { ViewName } from "@/lib/store"

/** View → URL path mapping */
export const VIEW_TO_PATH: Record<string, string> = {
  home: "/",
  abroad: "/study-abroad",
  courses: "/courses",
  universities: "/universities",
  exams: "/exams",
  scholarships: "/scholarships",
  tests: "/assessments",
  careers: "/careers",
  recommendations: "/career-match",
  dashboard: "/dashboard",
  admin: "/admin",
  mocktests: "/mock-tests",
  join1: "/join",
  counsellor: "/counsellor",
  usermgmt: "/user-management",
  finder: "/ai-course-finder",
  predictor: "/career-predictor",
  "my-profile": "/my-profile",
  "interview-prep": "/interview-preparation",
  achievements: "/achievements",
  opportunities: "/opportunities",
  roadmap: "/learning-roadmap",
  portfolio: "/portfolio",
}

/** URL path → View mapping (reverse lookup) */
export const PATH_TO_VIEW: Record<string, ViewName> = Object.entries(VIEW_TO_PATH).reduce(
  (acc, [view, path]) => {
    acc[path] = view as ViewName
    return acc
  },
  {} as Record<string, ViewName>,
)

/** Convert a view name to its URL path */
export function viewToPath(view: string): string {
  return VIEW_TO_PATH[view] || "/"
}

/** Convert a URL path to a view name. Returns null for unknown paths. */
export function pathToView(path: string): ViewName | null {
  // Normalize: remove trailing slash (except root)
  const normalized = path === "/" ? "/" : path.replace(/\/$/, "")
  return PATH_TO_VIEW[normalized] || null
}

/**
 * Check if a path is a known app route (not an API route or static asset).
 * Used to determine if we should handle it client-side.
 */
export function isAppRoute(path: string): boolean {
  if (path.startsWith("/api/")) return false
  if (path.startsWith("/_next/")) return false
  if (path.startsWith("/counsellor/")) return false // handled by separate route
  return pathToView(path) !== null
}
