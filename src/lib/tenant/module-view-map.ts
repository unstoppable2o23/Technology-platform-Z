// ============================================================================
// Phase 4 — SPA view ↔ module mapping (client-safe)
// ============================================================================
// Pure data — importable from client components AND from the server-side
// module guard (which re-exports it). Keeps one source of truth for both the
// navigation filtering and the unavailable-module page.
// ============================================================================

import type { InstitutionModuleKey } from "@/lib/tenant/constants"

/** SPA view name → module key (navigation, dashboard cards, unavailable page). */
export const VIEW_MODULE_MAP: Record<string, InstitutionModuleKey> = {
  dashboard: "student_dashboard",
  counsellor: "counsellor_dashboard",
  abroad: "study_abroad",
  courses: "course_explorer",
  universities: "university_explorer",
  exams: "mock_tests",
  scholarships: "scholarships",
  tests: "psychometric_assessments",
  careers: "career_library",
  recommendations: "career_match",
  finder: "ai_course_finder",
  predictor: "career_predictor",
  mocktests: "mock_tests",
  "my-profile": "unified_profile",
  "interview-prep": "interview_preparation",
  achievements: "achievements",
  opportunities: "opportunities",
  roadmap: "learning_roadmap",
  portfolio: "student_portfolio",
}

/** Module key → default navigation label (for the unavailable page). */
export const MODULE_LABELS: Record<string, string> = {
  student_dashboard: "Student Dashboard",
  counsellor_dashboard: "Counsellor Dashboard",
  study_abroad: "Study Abroad",
  country_explorer: "Country Explorer",
  university_explorer: "University Explorer",
  course_explorer: "Course Explorer",
  career_match: "Career Match",
  career_predictor: "Future Career Predictor",
  ai_course_finder: "AI Course Finder",
  psychometric_assessments: "Psychometric Assessments",
  scholarships: "Scholarships",
  career_library: "Career Library",
  mock_tests: "Mock Tests",
  learning_roadmap: "Learning Roadmap",
  interview_preparation: "Interview Preparation",
  student_portfolio: "Student Portfolio",
  achievements: "Achievements & Certifications",
  opportunities: "Opportunities",
  unified_profile: "Unified Student Profile",
}

/**
 * Is the given SPA view allowed for this module state?
 * (state shape matches the /api/modules/me payload and the app store.)
 */
export function isViewAllowedForState(
  state: { enforced: boolean; modules: Record<string, boolean> } | null | undefined,
  view: string,
): boolean {
  const key = VIEW_MODULE_MAP[view]
  if (!key) return true // platform views (home, join, admin…) are never gated
  if (!state || !state.enforced) return true
  return state.modules[key] !== false
}
