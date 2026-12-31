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
  // ---- Phase 5: commercialisation ----
  "manage_institution_billing", // billing dashboard, invoices, billing profile (institution admins)
  // ---- Phase 6: Education CRM & institutional operations ----
  "crm_manage_all", // full lead pipeline control: create/edit/delete/bulk/import/export/assign
  "crm_manage_assigned", // work only the leads explicitly assigned to the caller (counsellors)
  "admissions_manage_all", // full admissions control INCLUDING approve/reject/offer decisions
  "admissions_view_assigned", // counsellor: view + progress only their assigned applications
  "documents_verify", // verify/reject student & admission documents
  "communications_send", // prepare/schedule/cancel institution communications
  "tasks_manage", // create/assign tasks to anyone + team workload view
  "appointments_manage_any", // manage any appointment in the institution (counsellors always manage their own)
  "parent_links_manage", // manage parent-student links, invitations and verification
  "workflow_manage", // enable/disable/configure institution workflow automations
] as const
export type TenantPermissionKey = (typeof TENANT_PERMISSION_KEYS)[number]

/** Default permission map per role — the seed for InstitutionRole.defaultPermissions. */
export const TENANT_ROLE_DEFAULT_PERMISSIONS: Record<TenantRole, TenantPermissionKey[]> = {
  INSTITUTION_ADMIN: ["manage_institution_users",
    "manage_institution_settings",
    "manage_institution_billing",
    "view_institution_analytics",
    "view_all_students",
    "view_student_profiles",
    "view_student_academic_records",
    "view_student_assessments", "crm_manage_all", "admissions_manage_all", "admissions_view_assigned", "documents_verify", "communications_send", "tasks_manage", "appointments_manage_any", "parent_links_manage", "workflow_manage"],
  PRINCIPAL_DIRECTOR: ["view_institution_analytics",
    "view_all_students",
    "view_student_profiles",
    "view_student_academic_records",
    "view_student_assessments", "crm_manage_all", "admissions_manage_all", "admissions_view_assigned", "documents_verify", "communications_send", "tasks_manage", "appointments_manage_any"],
  ACADEMIC_COORDINATOR: ["view_all_students",
    "view_student_profiles",
    "view_student_academic_records", "crm_manage_all", "admissions_manage_all", "admissions_view_assigned", "documents_verify", "communications_send", "tasks_manage", "appointments_manage_any"],
  COUNSELLOR: ["view_assigned_students",
    "view_student_profiles",
    "view_student_academic_records",
    "view_student_assessments",
    "counsellor_tools", "crm_manage_assigned", "admissions_view_assigned"],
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
  // ---- Phase 6: institutional operations modules ----
  // Entitled per subscription plan via the SAME plan.enabledModules JSON as
  // the student modules above (Phase 5 engine — no duplicate logic). The
  // three seeded example plans do NOT include these keys, so Super Admins
  // must explicitly add them to a plan before subscribed institutions see
  // the CRM surfaces (deny-by-default for paid plans is intentional).
  { key: "education_crm", label: "Education CRM", defaultEnabled: true },
  { key: "admission_management", label: "Admission Management", defaultEnabled: true },
  { key: "advanced_analytics", label: "Advanced Analytics", defaultEnabled: true },
  { key: "communication_centre", label: "Communication Centre", defaultEnabled: true },
  { key: "workflow_automation", label: "Workflow Automation", defaultEnabled: true },
  { key: "parent_engagement", label: "Parent Engagement", defaultEnabled: true },
  { key: "advanced_documents", label: "Advanced Document Management", defaultEnabled: true },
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

// ---- Phase 4: white-label domains -------------------------------------------
//
// Domain types. SUBDOMAIN rows are platform-managed (hostnames under
// TENANT_ROOT_DOMAIN, e.g. schoolA.educompass.com) and are auto-verified once
// the reserved-word screen passes. CUSTOM rows are institution-owned hostnames
// (www.schoolA.com) that must prove control through a DNS TXT record before
// they can be activated.

export const TENANT_DOMAIN_TYPES = ["SUBDOMAIN", "CUSTOM"] as const
export type TenantDomainType = (typeof TENANT_DOMAIN_TYPES)[number]

export function isTenantDomainType(value: unknown): value is TenantDomainType {
  return typeof value === "string" && (TENANT_DOMAIN_TYPES as readonly string[]).includes(value)
}

/**
 * Hostnames that can never be allocated as institution subdomains under the
 * platform root domain (system / protocol / common service names). Screening
 * happens at INSTITUTION_DOMAIN creation time.
 */
export const RESERVED_SUBDOMAINS: readonly string[] = [
  "www", "app", "api", "admin", "administrator", "mail", "smtp", "pop", "imap", "ftp",
  "sftp", "ns1", "ns2", "mx", "cdn", "assets", "static", "media", "upload", "uploads",
  "portal", "support", "help", "blog", "news", "docs", "status", "dev", "development",
  "staging", "stage", "test", "testing", "qa", "demo", "sandbox", "beta", "alpha",
  "auth", "sso", "oauth", "login", "signin", "signup", "register", "account",
  "accounts", "dashboard", "console", "manage", "root", "sys", "system", "backup",
  "db", "database", "internal", "private", "secure", "vpn", "proxy", "gateway",
  "edutest", "educompass", "platform", "platform-z", "technology-platform-z",
  "vercel", "vercel-app", "localhost", "example", "test-domain", "edge", "insights",
  "analytics", "metrics", "logs", "logging", "monitor", "monitoring", "health",
  "educompass-test", "career", "careers", "student", "students", "counsellor",
]

/** Maximum hostnames an institution may register (abuse guard). */
export const MAX_DOMAINS_PER_INSTITUTION = 10

/** Validate a candidate subdomain label under the platform root domain. */
export function isValidSubdomainLabel(label: string): boolean {
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) return false
  if (label.length < 3 || label.length > 40) return false
  if (RESERVED_SUBDOMAINS.includes(label)) return false
  return true
}

/** Validate a full custom hostname (RFC-1123, no scheme, no port, no path). */
export function isValidCustomHostname(hostname: string): boolean {
  if (hostname.length < 4 || hostname.length > 253) return false
  if (!/^[a-z0-9.-]+$/.test(hostname)) return false
  const labels = hostname.split(".")
  if (labels.length < 2) return false
  for (const label of labels) {
    if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) return false
  }
  if (RESERVED_SUBDOMAINS.includes(labels[0]) && labels.length === 2) return false
  return true
}

/** DNS TXT record name an institution publishes for ownership proof. */
export const DOMAIN_VERIFICATION_DNS_HOST = "_educompass-verify"

// ---- Phase 4: branding storage keys (InstitutionSetting) ----------------------
//
// Branding, email templates and the public-site configuration are structured,
// validated JSON blobs stored in the EXISTING InstitutionSetting KV model
// (single source per institution via @@unique([institutionId, key])). Logos
// are stored as validated data URLs in their own keys so the small theme blob
// can be resolved cheaply on every request.

export const INSTITUTION_SETTING_KEYS = {
  BRANDING_THEME: "branding.theme",
  BRANDING_TEXT: "branding.text",
  BRANDING_LOGO_MAIN: "branding.logo.main",
  BRANDING_LOGO_DARK: "branding.logo.dark",
  BRANDING_LOGO_LOGIN: "branding.logo.login",
  BRANDING_FAVICON: "branding.favicon",
  EMAIL_TEMPLATES: "emailTemplates",
  PUBLIC_SITE: "publicSite",
  // Phase 8 — privacy operations. Integer number of days after which
  // TenantAuditLog rows for this institution are pruned by the
  // audit_retention_prune job. Unset = keep forever (default, honest).
  PRIVACY_AUDIT_RETENTION_DAYS: "privacy.audit_retention_days",
  // ---- Phase 9 — communication provider configuration -------------------------
  // Per-institution switches over the platform-level adapters in
  // src/lib/crm/communications.ts. String values, same InstitutionSetting KV
  // pattern as branding/privacy. SEMANTICS (matching InstitutionModule):
  //   • Absence of the row = channel ENABLED (platform defaults win).
  //   • Value "false"/"0" (case-insensitive) = channel DISABLED for this
  //     institution — sends then FAIL terminally with the documented reason
  //     "<CHANNEL> channel disabled in institution communication settings".
  //   • comm_reminder_hours_ahead: integer hours (1–168) for the appointment
  //     reminder window; unset = 24.
  //   • comm_email_provider: "SMTP" | "RESEND" — explicit per-institution
  //     preference; when absent the env-based precedence (SMTP first) applies.
  COMM_EMAIL_ENABLED: "comm.email_enabled",
  COMM_SMS_ENABLED: "comm.sms_enabled",
  COMM_WHATSAPP_ENABLED: "comm.whatsapp_enabled",
  COMM_REMINDER_HOURS_AHEAD: "comm.reminder_hours_ahead",
  COMM_EMAIL_PROVIDER: "comm.email_provider",
} as const
export type InstitutionSettingKey = (typeof INSTITUTION_SETTING_KEYS)[keyof typeof INSTITUTION_SETTING_KEYS]

// ---- Audit action vocabulary ------------------------------------------------

export const TENANT_AUDIT_ACTIONS = {
  // Phase 8 — privacy operations
  PRIVACY_RETENTION_UPDATED: "PRIVACY_RETENTION_UPDATED",
  PRIVACY_DATA_EXPORTED: "PRIVACY_DATA_EXPORTED",
  PASSWORD_RESET_BY_ADMIN: "PASSWORD_RESET_BY_ADMIN",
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
  // Phase 4 — white-label engine
  BRANDING_UPDATED: "BRANDING_UPDATED",
  BRANDING_RESET: "BRANDING_RESET",
  BRANDING_LOGO_SET: "BRANDING_LOGO_SET",
  BRANDING_LOGO_REMOVED: "BRANDING_LOGO_REMOVED",
  DOMAIN_ADDED: "DOMAIN_ADDED",
  DOMAIN_REMOVED: "DOMAIN_REMOVED",
  DOMAIN_VERIFIED: "DOMAIN_VERIFIED",
  DOMAIN_STATUS_CHANGED: "DOMAIN_STATUS_CHANGED",
  DOMAIN_PRIMARY_CHANGED: "DOMAIN_PRIMARY_CHANGED",
  EMAIL_TEMPLATES_UPDATED: "EMAIL_TEMPLATES_UPDATED",
  PUBLIC_SITE_UPDATED: "PUBLIC_SITE_UPDATED",
  MODULE_PLATFORM_POLICY_CHANGED: "MODULE_PLATFORM_POLICY_CHANGED",
  MODULE_ACCESS_DENIED: "MODULE_ACCESS_DENIED",
  TENANT_CONTEXT_AUTO_SWITCHED: "TENANT_CONTEXT_AUTO_SWITCHED",
  // ---- Phase 5 — commercialisation ----
  SUBSCRIPTION_PLAN_CREATED: "SUBSCRIPTION_PLAN_CREATED",
  SUBSCRIPTION_PLAN_UPDATED: "SUBSCRIPTION_PLAN_UPDATED",
  SUBSCRIPTION_ASSIGNED: "SUBSCRIPTION_ASSIGNED",
  SUBSCRIPTION_TRIAL_STARTED: "SUBSCRIPTION_TRIAL_STARTED",
  SUBSCRIPTION_PLAN_CHANGED: "SUBSCRIPTION_PLAN_CHANGED",
  SUBSCRIPTION_EXTENDED: "SUBSCRIPTION_EXTENDED",
  SUBSCRIPTION_RENEWAL_DATE_CHANGED: "SUBSCRIPTION_RENEWAL_DATE_CHANGED",
  SUBSCRIPTION_CANCELLED: "SUBSCRIPTION_CANCELLED",
  SUBSCRIPTION_SUSPENDED: "SUBSCRIPTION_SUSPENDED",
  SUBSCRIPTION_REACTIVATED: "SUBSCRIPTION_REACTIVATED",
  SUBSCRIPTION_RENEWED: "SUBSCRIPTION_RENEWED",
  SUBSCRIPTION_STATUS_CHANGED: "SUBSCRIPTION_STATUS_CHANGED",
  SUBSCRIPTION_DISCOUNT_APPLIED: "SUBSCRIPTION_DISCOUNT_APPLIED",
  PAYMENT_RECORDED: "PAYMENT_RECORDED",
  PAYMENT_REFUND_RECORDED: "PAYMENT_REFUND_RECORDED",
  PAYMENT_WEBHOOK_PROCESSED: "PAYMENT_WEBHOOK_PROCESSED",
  PAYMENT_SIGNATURE_REJECTED: "PAYMENT_SIGNATURE_REJECTED",
  INVOICE_ISSUED: "INVOICE_ISSUED",
  BILLING_SETTINGS_UPDATED: "BILLING_SETTINGS_UPDATED",
  BILLING_PROFILE_UPDATED: "BILLING_PROFILE_UPDATED",
  USAGE_LIMIT_ENFORCED: "USAGE_LIMIT_ENFORCED",
  MODULE_PLAN_ENTITLEMENT_DENIED: "MODULE_PLAN_ENTITLEMENT_DENIED",
  // ---- Phase 9 — automated institution onboarding (WP-6) ----
  ONBOARDING_LAUNCHED: "ONBOARDING_LAUNCHED",
} as const
export type TenantAuditAction = (typeof TENANT_AUDIT_ACTIONS)[keyof typeof TENANT_AUDIT_ACTIONS]
