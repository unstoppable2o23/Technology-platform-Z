// ============================================================================
// Phase 4 — Central module-access guard (frontend hiding is NOT security)
// ============================================================================
// Phase 3 stored per-institution module availability in InstitutionModule but
// did not enforce it. This module is THE single reusable enforcement point:
//
//   - getModuleStateForUser(userId): the caller's effective module map.
//       * no active institution (platform users, legacy accounts) →
//         { enforced: false } — the default EduCompass environment keeps
//         every module, exactly as before.
//       * active institution member → per-module availability from the
//         institution's InstitutionModule rows, intersected with the
//         platform-level policy (config.platformEnabled).
//   - guardModuleApi(moduleKey): drop-in guard for API route handlers.
//       * anonymous requests pass (public platform browsing is preserved);
//         protected routes keep their own auth checks.
//       * platform Super Admins pass (central platform management).
//       * an institution member requesting a DISABLED module gets
//         403 MODULE_DISABLED + a TenantAuditLog entry.
//
// Frontend hiding (navigation, cards) uses the same state via
// /api/modules/me — convenience only; this guard is the security boundary.
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getSessionUser } from "@/lib/session"
import { logTenantAudit } from "@/lib/tenant/audit"
import {
  INSTITUTION_MODULE_CATALOGUE,
  TENANT_AUDIT_ACTIONS,
  type InstitutionModuleKey,
} from "@/lib/tenant/constants"
import { isPlatformSuperAdmin } from "@/lib/tenant/guard"
import { resolveTenantContextFor } from "@/lib/tenant/context"

export type ModuleState = {
  /** false = platform default environment — every module available. */
  enforced: boolean
  /** Resolved availability per module key (meaningful when enforced=true). */
  modules: Record<string, boolean>
  /** Institution the enforcement follows (null when not enforced). */
  institutionId: string | null
}

/** Every module enabled — the platform default / guest state. */
export function allModulesEnabled(): ModuleState {
  return {
    enforced: false,
    institutionId: null,
    modules: Object.fromEntries(INSTITUTION_MODULE_CATALOGUE.map((m) => [m.key, true])),
  }
}

/**
 * Effective module state for a logged-in user. Resolves the user's ACTIVE
 * institution fresh from the DB (never from a token). Super Admins operate
 * the whole platform: enforced=false.
 */
export async function getModuleStateForUser(userId: string): Promise<ModuleState> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  })
  if (!user) return allModulesEnabled()
  if (await isPlatformSuperAdmin(user)) return allModulesEnabled()

  const ctx = await resolveTenantContextFor({
    id: user.id,
    email: user.email,
    name: "",
    role: "",
  })
  if (!ctx.activeInstitutionId) return allModulesEnabled()

  const rows = await db.institutionModule.findMany({
    where: { institutionId: ctx.activeInstitutionId },
  })
  const byKey = new Map(rows.map((r) => [r.moduleKey, r]))

  const modules: Record<string, boolean> = {}
  for (const m of INSTITUTION_MODULE_CATALOGUE) {
    const row = byKey.get(m.key)
    let config: { platformEnabled?: boolean } = {}
    try {
      config = row?.config ? JSON.parse(row.config) : {}
    } catch {
      config = {}
    }
    const institutionEnabled = row ? row.enabled : m.defaultEnabled
    const platformAllowed = config.platformEnabled !== false
    modules[m.key] = platformAllowed && institutionEnabled
  }

  return { enforced: true, institutionId: ctx.activeInstitutionId, modules }
}

/** Module state for the current session (guests → platform default). */
export async function getModuleStateForSession(): Promise<ModuleState> {
  const user = await getSessionUser()
  if (!user) return allModulesEnabled()
  return getModuleStateForUser(user.id)
}

/**
 * Guard an API route handler. Returns a 403 response when the caller is an
 * institution member whose institution has disabled the module; returns null
 * when the request may proceed (guests, platform users, enabled members —
 * per-route auth/role checks still apply unchanged).
 *
 * Usage (first line of the handler):
 *   const denied = await guardModuleApi("career_library")
 *   if (denied) return denied
 */
export async function guardModuleApi(
  moduleKey: InstitutionModuleKey,
  req?: Request,
): Promise<NextResponse | null> {
  const user = await getSessionUser()
  if (!user) return null // anonymous — public platform browsing preserved

  const state = await getModuleStateForUser(user.id)
  if (!state.enforced) return null
  if (state.modules[moduleKey] !== false) return null

  // Denial — audit it (non-blocking) and answer with a typed error.
  if (state.institutionId) {
    await logTenantAudit({
      institutionId: state.institutionId,
      actorUserId: user.id,
      action: TENANT_AUDIT_ACTIONS.MODULE_ACCESS_DENIED,
      entityType: "InstitutionModule",
      entityId: moduleKey,
      newValue: { moduleKey, path: req instanceof Request ? new URL(req.url).pathname : null },
    })
  }
  return NextResponse.json(
    {
      error: "MODULE_DISABLED",
      moduleKey,
      message: "This module is not enabled for your institution.",
    },
    { status: 403 },
  )
}

// ---- Frontend mapping ---------------------------------------------------------

/**
 * SPA view name → module key (used by the navigation, dashboard cards and
 * the unavailable-module page; mirrors the API guard mapping).
 */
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

/** Is the given SPA view allowed for this module state? */
export function isViewAllowed(state: ModuleState, view: string): boolean {
  const key = VIEW_MODULE_MAP[view]
  if (!key) return true // platform views (home, join, admin…) are never gated
  if (!state.enforced) return true
  return state.modules[key] !== false
}

/**
 * API path → module key (reference map — the actual enforcement is the
 * guardModuleApi call injected into each route handler; tests verify both
 * sides agree).
 */
export const MODULE_API_ROUTES: Record<string, InstitutionModuleKey> = {
  "/api/dashboard": "student_dashboard",
  "/api/counsellor/profile": "counsellor_dashboard",
  "/api/counsellor/students": "counsellor_dashboard",
  "/api/counsellor/followups": "counsellor_dashboard",
  "/api/counsellor/notes": "counsellor_dashboard",
  "/api/study-abroad/recommend": "study_abroad",
  "/api/countries": "country_explorer",
  "/api/countries/list": "country_explorer",
  "/api/universities": "university_explorer",
  "/api/courses": "course_explorer",
  "/api/courses/search": "course_explorer",
  "/api/courses/compare": "course_explorer",
  "/api/courses/finder": "ai_course_finder",
  "/api/mapping/courses": "course_explorer",
  "/api/mapping/careers": "career_match",
  "/api/recommendations": "career_match",
  "/api/smart-recommendations": "career_match",
  "/api/careers/predict": "career_predictor",
  "/api/tests": "psychometric_assessments",
  "/api/scholarships": "scholarships",
  "/api/careers": "career_library",
  "/api/exams": "mock_tests",
  "/api/interview-practice": "interview_preparation",
  "/api/interview-questions": "interview_preparation",
  "/api/projects": "student_portfolio",
  "/api/achievements": "achievements",
  "/api/certifications": "achievements",
  "/api/external-resources": "opportunities",
  "/api/profile": "unified_profile",
}
