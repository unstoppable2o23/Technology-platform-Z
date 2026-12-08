import { db } from "@/lib/db"

/**
 * Permission system
 * ------------------
 * Counsellor and student permissions are stored INDEPENDENTLY per user in the
 * `Permission` table (a JSON map of featureKey -> boolean).
 *
 * Hierarchy:  Super Admin > Counsellor perms > Student perms
 *
 * A counsellor having a feature does NOT grant the student the same feature.
 * Counsellors can only see student data for students explicitly assigned to
 * their account AND only for features the student's own permission set allows.
 */

export type RoleKey = "STUDENT" | "COUNSELLOR" | "ADMIN"

// ---- Feature catalogue --------------------------------------------------

export const STUDENT_FEATURES = [
  { key: "test_interpreter", label: "Test Interpreter", description: "Interpret psychometric test results", default: true },
  { key: "student_profile", label: "Student Profile", description: "View & edit own profile / onboarding data", default: true },
  { key: "assessment_reports", label: "Assessment Reports", description: "View psychometric assessment reports", default: true },
  { key: "academic_information", label: "Academic Information", description: "View academic details & test scores", default: true },
  { key: "progress_tracking", label: "Progress Tracking", description: "Track application & onboarding progress", default: true },
  { key: "mock_tests", label: "Mock Tests", description: "Access free mock test practice", default: true },
  { key: "career_matching", label: "Career Match", description: "Use the career matching engine", default: true },
] as const

export const COUNSELLOR_FEATURES = [
  // Test Interpreter is ON by default for every new counsellor.
  { key: "test_interpreter", label: "Test Interpreter", description: "Interpret test results for assigned students", default: true },
  { key: "student_management", label: "Student Management", description: "View list of assigned students", default: true },
  { key: "student_profile_access", label: "Student Profile Access", description: "View assigned students' profiles", default: true },
  { key: "assessment_reports", label: "Assessment Reports", description: "View students' assessment reports", default: true },
  { key: "student_progress_tracking", label: "Student Progress Tracking", description: "View students' onboarding & application progress", default: true },
  { key: "counsellor_tools", label: "Counsellor Tools", description: "Notes, recommendations & guidance tools", default: true },
] as const

export type StudentFeatureKey = (typeof STUDENT_FEATURES)[number]["key"]
export type CounsellorFeatureKey = (typeof COUNSELLOR_FEATURES)[number]["key"]
export type FeatureKey = string

export function featureCatalogue(role: RoleKey) {
  return role === "COUNSELLOR" ? COUNSELLOR_FEATURES : role === "STUDENT" ? STUDENT_FEATURES : []
}

/** Default permission map for a freshly created user of the given role. */
export function defaultPermissionsFor(role: RoleKey): Record<string, boolean> {
  const cat = featureCatalogue(role)
  const out: Record<string, boolean> = {}
  for (const f of cat) out[f.key] = f.default
  return out
}

// ---- Reading / writing per-user permission maps -------------------------

/** Returns the effective permission map for a user (defaults merged). */
export async function getUserPermissions(userId: string, role: RoleKey): Promise<Record<string, boolean>> {
  const defaults = defaultPermissionsFor(role)
  const row = await db.permission.findUnique({ where: { userId } })
  if (!row) return defaults
  let stored: Record<string, boolean> = {}
  try {
    stored = JSON.parse(row.features) as Record<string, boolean>
  } catch {
    stored = {}
  }
  // Merge: stored values override defaults, but any new feature keys not yet
  // stored fall back to their catalogue default.
  return { ...defaults, ...stored }
}

/** Persist a full permission map for a user. */
export async function setUserPermissions(userId: string, map: Record<string, boolean>) {
  return db.permission.upsert({
    where: { userId },
    update: { features: JSON.stringify(map) },
    create: { userId, features: JSON.stringify(map) },
  })
}

/** Toggle / set a single feature for a user, returning the new map. */
export async function setFeature(
  userId: string,
  role: RoleKey,
  feature: string,
  enabled: boolean,
): Promise<Record<string, boolean>> {
  const current = await getUserPermissions(userId, role)
  const next = { ...current, [feature]: enabled }
  await setUserPermissions(userId, next)
  return next
}

/** Reset a user's permissions back to role defaults. */
export async function resetUserPermissions(userId: string, role: RoleKey) {
  const defaults = defaultPermissionsFor(role)
  await setUserPermissions(userId, defaults)
  return defaults
}

/** Bulk-set a single feature for every user of a role. */
export async function bulkSetFeature(role: RoleKey, feature: string, enabled: boolean) {
  const users = await db.user.findMany({ where: { role } })
  const results: { userId: string; map: Record<string, boolean> }[] = []
  for (const u of users) {
    const map = await setFeature(u.id, role as RoleKey, feature, enabled)
    results.push({ userId: u.id, map })
  }
  return results
}

// ---- Server-side permission checks --------------------------------------

/** True if the user has the given feature enabled (defaults applied). */
export async function hasFeature(userId: string, role: RoleKey, feature: string): Promise<boolean> {
  const map = await getUserPermissions(userId, role)
  return map[feature] === true
}

/**
 * Generate a non-guessable unique URL id for a counsellor.
 * Uses a 24-char hex token (96 bits of entropy) prefixed with "c-" so it is
 * clearly a counsellor slug and never collides with cuid user ids.
 */
export function generateCounsellorUrlId(): string {
  // crypto.randomBytes is available in Node 18+ server-side
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const crypto = require("crypto") as typeof import("crypto")
  return "c-" + crypto.randomBytes(12).toString("hex")
}
