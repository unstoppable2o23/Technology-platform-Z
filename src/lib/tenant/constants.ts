// ============================================================================
// Phase 2 — Multi-tenant foundation constants
// ============================================================================
// Single source of truth for institution types, statuses, institution-scoped
// roles, tenant permission keys and the institution module catalogue.
//
// NOTE: the Prisma schema is provider-switched between SQLite (dev) and
// PostgreSQL (prod), and Prisma enums are not supported on SQLite — so all
// enums are string unions here (matching the existing User.role pattern).

// ---- Institution types -----------------------------------------------------

export const INSTITUTION_TYPES = [
  "SCHOOL",
  "COLLEGE",
  "UNIVERSITY",
  "EDUCATION_CONSULTANT",
  "CAREER_COUNSELLING_ORG",
] as const
export type InstitutionType = (typeof INSTITUTION_TYPES)[number]

export const INSTITUTION_TYPE_LABELS: Record<InstitutionType, string> = {
  SCHOOL: "School",
  COLLEGE: "College",
  UNIVERSITY: "University",
  EDUCATION_CONSULTANT: "Education Consultant",
  CAREER_COUNSELLING_ORG: "Career Counselling Organisation",
}

export function isInstitutionType(value: unknown): value is InstitutionType {
  return typeof value === "string" && (INSTITUTION_TYPES as readonly string[]).includes(value)
}

// ---- Institution statuses --------------------------------------------------

export const INSTITUTION_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "INACTIVE"] as const
export type InstitutionStatus = (typeof INSTITUTION_STATUSES)[number]

/**
 * Allowed lifecycle transitions. Any transition not listed here is rejected
 * by the guard layer. PENDING institutions hold no privileges until approved
 * (PENDING -> ACTIVE by the Super Admin only).
 */
export const INSTITUTION_STATUS_TRANSITIONS: Record<InstitutionStatus, InstitutionStatus[]> = {
  PENDING: ["ACTIVE", "INACTIVE"], // approve | reject
  ACTIVE: ["SUSPENDED", "INACTIVE"],
  SUSPENDED: ["ACTIVE", "INACTIVE"], // reactivate | deactivate
  INACTIVE: ["ACTIVE"], // re-activate
}

export function isInstitutionStatus(value: unknown): value is InstitutionStatus {
  return typeof value === "string" && (INSTITUTION_STATUSES as readonly string[]).includes(value)
}

export function canTransitionInstitutionStatus(
  from: InstitutionStatus,
  to: InstitutionStatus,
): boolean {
  return INSTITUTION_STATUS_TRANSITIONS[from]?.includes(to) ?? false
}

// ---- Institution-scoped roles ----------------------------------------------
//
// SUPER_ADMIN is a PLATFORM role, not an institution role: it lives on
// User.isSuperAdmin (+ the SUPER_ADMIN_EMAILS env allowlist) and is never
// granted through TenantMembership. The nine roles requested for Phase 2 are
// the platform Super Admin plus the eight institution roles below.

export const TENANT_ROLES = [
  "INSTITUTION_ADMIN",
  "PRINCIPAL_DIRECTOR",
  "ACADEMIC_COORDINATOR",
  "COUNSELLOR",
  "TEACHER",
  "STUDENT",
  "PARENT",
  "EXTERNAL_CONSULTANT",
] as const
export type TenantRole = (typeof TENANT_ROLES)[number]

export const TENANT_ROLE_LABELS: Record<TenantRole, string> = {
  INSTITUTION_ADMIN: "Institution Admin",
  PRINCIPAL_DIRECTOR: "Principal / Director",
  ACADEMIC_COORDINATOR: "Academic Coordinator",
  COUNSELLOR: "Counsellor",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Parent",
  EXTERNAL_CONSULTANT: "External Consultant",
}

/** Rank for "at least" comparisons — higher number = more institutional power. */
export const TENANT_ROLE_RANK: Record<TenantRole, number> = {
  INSTITUTION_ADMIN: 80,
  PRINCIPAL_DIRECTOR: 60,
  ACADEMIC_COORDINATOR: 50,
  COUNSELLOR: 40,
  TEACHER: 30,
  EXTERNAL_CONSULTANT: 25,
  STUDENT: 10,
  PARENT: 10,
}

export function isTenantRole(value: unknown): value is TenantRole {
  return typeof value === "string" && (TENANT_ROLES as readonly string[]).includes(value)
}

// ---- Tenant membership statuses --------------------------------------------

export const TENANT_MEMBERSHIP_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "REVOKED"] as const
export type TenantMembershipStatus = (typeof TENANT_MEMBERSHIP_STATUSES)[number]

export const TENANT_MEMBERSHIP_STATUS_TRANSITIONS: Record<
  TenantMembershipStatus,
  TenantMembershipStatus[]
> = {
  PENDING: ["ACTIVE", "REVOKED"],
  ACTIVE: ["SUSPENDED", "REVOKED"],
  SUSPENDED: ["ACTIVE", "REVOKED"],
  REVOKED: ["ACTIVE"], // re-grant
}

export function isTenantMembershipStatus(value: unknown): value is TenantMembershipStatus {
  return (
    typeof value === "string" &&
    (TENANT_MEMBERSHIP_STATUSES as readonly string[]).includes(value)
  )
}

// ---- Tenant permission keys ------------------------------------------------
//
// Institution-scoped capability keys. They are RESOLVED (never stored raw) from:
// role defaults <- membership override map (TenantMembership.permissions).
// The existing per-user feature Permission table (student/counsellor features)
// is untouched and keeps working exactly as before.

export const TENANT_PERMISSION_KEYS = [
  "manage_institution_users", // invite/remove members, change member roles
  "manage_institution_settings", // edit institution settings & module toggles
  "view_institution_analytics", // institution-level statistics
  "view_all_students", // see every student of the institution (admin roles)
  "view_assigned_students", // see only explicitly assigned students (counsellor/teacher)
  "view_student_profiles",
  "view_student_academic_records",
  "view_student_assessments",
  "counsellor_tools", // notes, follow-ups, recommendations
  "self_profile", // student: manage own profile
  "view_child_progress", // parent: read-only view of linked child (requires a link — Phase 4)
  "external_student_grants", // external consultant: access only explicitly granted students
] as const
export type TenantPermissionKey = (typeof TENANT_PERMISSION_KEYS)[number]

/** Default permission map per role — the seed for InstitutionRole.defaultPermissions. */
export const TENANT_ROLE_DEFAULT_PERMISSIONS: Record<TenantRole, TenantPermissionKey[]> = {
  INSTITUTION_ADMIN: [
    "manage_institution_users",
    "manage_institution_settings",
    "view_institution_analytics",
    "view_all_students",
    "view_student_profiles",
    "view_student_academic_records",
    "view_student_assessments",
  ],
  PRINCIPAL_DIRECTOR: [
    "view_institution_analytics",
    "view_all_students",
    "view_student_profiles",
    "view_student_academic_records",
    "view_student_assessments",
  ],
  ACADEMIC_COORDINATOR: [
    "view_all_students",
    "view_student_profiles",
    "view_student_academic_records",
  ],
  COUNSELLOR: [
    "view_assigned_students",
    "view_student_profiles",
    "view_student_academic_records",
    "view_student_assessments",
    "counsellor_tools",
  ],
  TEACHER: ["view_assigned_students", "view_student_profiles", "view_student_academic_records"],
  STUDENT: ["self_profile"],
  // Parents get NOTHING by default in Phase 2 — "view_child_progress" only
  // becomes effective once parent-child links exist (Phase 4+). Deny by
  // default is the safe posture.
  PARENT: [],
  EXTERNAL_CONSULTANT: ["external_student_grants"],
}

// ---- Institution module catalogue -------------------------------------------
//
// Keys for InstitutionModule rows. These map to the EXISTING EduCompass
// student-facing modules (nothing is rebuilt in Phase 2); absence of a row
// means "available with platform defaults" so existing behaviour is preserved.

export const INSTITUTION_MODULE_CATALOGUE = [
  { key: "student_dashboard", label: "Student Dashboard", defaultEnabled: true },
  { key: "counsellor_dashboard", label: "Counsellor Dashboard", defaultEnabled: true },
  { key: "study_abroad", label: "Study Abroad", defaultEnabled: true },
  { key: "country_explorer", label: "Country Explorer", defaultEnabled: true },
  { key: "university_explorer", label: "University Explorer", defaultEnabled: true },
  { key: "course_explorer", label: "Course Explorer", defaultEnabled: true },
  { key: "career_match", label: "Career Match", defaultEnabled: true },
  { key: "career_predictor", label: "Future Career Predictor", defaultEnabled: true },
  { key: "ai_course_finder", label: "AI Course Finder", defaultEnabled: true },
  { key: "psychometric_assessments", label: "Psychometric Assessments", defaultEnabled: true },
  { key: "scholarships", label: "Scholarships", defaultEnabled: true },
  { key: "career_library", label: "Career Library", defaultEnabled: true },
  { key: "mock_tests", label: "Mock Tests", defaultEnabled: true },
  { key: "learning_roadmap", label: "Learning Roadmap", defaultEnabled: true },
  { key: "interview_preparation", label: "Interview Preparation", defaultEnabled: true },
  { key: "student_portfolio", label: "Student Portfolio", defaultEnabled: true },
  { key: "achievements", label: "Achievements & Certifications", defaultEnabled: true },
  { key: "opportunities", label: "Opportunities", defaultEnabled: true },
  { key: "unified_profile", label: "Unified Student Profile", defaultEnabled: true },
] as const

export const INSTITUTION_MODULE_KEYS = INSTITUTION_MODULE_CATALOGUE.map((m) => m.key)
export type InstitutionModuleKey = (typeof INSTITUTION_MODULE_CATALOGUE)[number]["key"]

export function isInstitutionModuleKey(value: unknown): value is InstitutionModuleKey {
  return (
    typeof value === "string" &&
    (INSTITUTION_MODULE_KEYS as readonly string[]).includes(value)
  )
}

/** All module keys default-enabled (used to seed InstitutionModule rows). */
export function defaultModuleRows() {
  return INSTITUTION_MODULE_CATALOGUE.map((m) => ({ moduleKey: m.key, enabled: m.defaultEnabled }))
}

// ---- Audit action vocabulary ------------------------------------------------

export const TENANT_AUDIT_ACTIONS = {
  INSTITUTION_REGISTERED: "INSTITUTION_REGISTERED",
  INSTITUTION_CREATED: "INSTITUTION_CREATED",
  INSTITUTION_UPDATED: "INSTITUTION_UPDATED",
  INSTITUTION_STATUS_CHANGED: "INSTITUTION_STATUS_CHANGED",
  MEMBERSHIP_GRANTED: "MEMBERSHIP_GRANTED",
  MEMBERSHIP_STATUS_CHANGED: "MEMBERSHIP_STATUS_CHANGED",
  MEMBERSHIP_ROLE_CHANGED: "MEMBERSHIP_ROLE_CHANGED",
  INSTITUTION_SETTINGS_UPDATED: "INSTITUTION_SETTINGS_UPDATED",
  INSTITUTION_MODULE_TOGGLED: "INSTITUTION_MODULE_TOGGLED",
  TENANT_ACCESS_DENIED: "TENANT_ACCESS_DENIED",
} as const
export type TenantAuditAction = (typeof TENANT_AUDIT_ACTIONS)[keyof typeof TENANT_AUDIT_ACTIONS]
