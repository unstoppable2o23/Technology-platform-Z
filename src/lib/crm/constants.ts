// ============================================================================
// PHASE 6 — Education CRM constants (single source of truth)
// ============================================================================
// SQLite has no enums (same constraint as Phase 2/5), so every status /
// stage vocabulary lives here as string unions. Server APIs validate against
// these sets; the lifecycle machines below are enforced server-side.
// ============================================================================

// ---- CRM lead pipeline ------------------------------------------------------

export const CRM_LEAD_STAGES = [
  "NEW_ENQUIRY",
  "CONTACTED",
  "QUALIFIED",
  "COUNSELLING_SCHEDULED",
  "COUNSELLING_COMPLETED",
  "APPLICATION_INITIATED",
  "APPLICATION_SUBMITTED",
  "ADMISSION_OFFERED",
  "ENROLLED",
  "LOST",
  "FOLLOW_UP_REQUIRED",
] as const
export type CrmLeadStage = (typeof CRM_LEAD_STAGES)[number]

export const CRM_LEAD_STAGE_LABELS: Record<CrmLeadStage, string> = {
  NEW_ENQUIRY: "New Enquiry",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  COUNSELLING_SCHEDULED: "Counselling Scheduled",
  COUNSELLING_COMPLETED: "Counselling Completed",
  APPLICATION_INITIATED: "Application Initiated",
  APPLICATION_SUBMITTED: "Application Submitted",
  ADMISSION_OFFERED: "Admission Offered",
  ENROLLED: "Enrolled",
  LOST: "Lost",
  FOLLOW_UP_REQUIRED: "Follow-up Required",
}

/**
 * Allowed lead stage transitions. LOST can only be re-opened into
 * FOLLOW_UP_REQUIRED; ENROLLED is terminal.
 */
export const CRM_LEAD_STAGE_TRANSITIONS: Record<CrmLeadStage, CrmLeadStage[]> = {
  NEW_ENQUIRY: ["CONTACTED", "QUALIFIED", "LOST", "FOLLOW_UP_REQUIRED"],
  CONTACTED: ["QUALIFIED", "COUNSELLING_SCHEDULED", "LOST", "FOLLOW_UP_REQUIRED"],
  QUALIFIED: ["COUNSELLING_SCHEDULED", "APPLICATION_INITIATED", "LOST", "FOLLOW_UP_REQUIRED"],
  COUNSELLING_SCHEDULED: ["COUNSELLING_COMPLETED", "LOST", "FOLLOW_UP_REQUIRED"],
  COUNSELLING_COMPLETED: ["APPLICATION_INITIATED", "QUALIFIED", "LOST", "FOLLOW_UP_REQUIRED"],
  APPLICATION_INITIATED: ["APPLICATION_SUBMITTED", "LOST", "FOLLOW_UP_REQUIRED"],
  APPLICATION_SUBMITTED: ["ADMISSION_OFFERED", "LOST", "FOLLOW_UP_REQUIRED"],
  ADMISSION_OFFERED: ["ENROLLED", "LOST", "FOLLOW_UP_REQUIRED"],
  ENROLLED: [],
  LOST: ["FOLLOW_UP_REQUIRED"], // re-open path only
  FOLLOW_UP_REQUIRED: ["CONTACTED", "QUALIFIED", "COUNSELLING_SCHEDULED", "APPLICATION_INITIATED", "LOST"],
}

export const CRM_LEAD_SOURCES = [
  "WEBSITE",
  "SOCIAL_MEDIA",
  "EDUCATION_FAIRS",
  "REFERRALS",
  "WALK_INS",
  "CAMPAIGNS",
  "EXTERNAL_PARTNERS",
  "MANUAL_ENTRY",
] as const
export type CrmLeadSource = (typeof CRM_LEAD_SOURCES)[number]

export const CRM_LEAD_SOURCE_LABELS: Record<CrmLeadSource, string> = {
  WEBSITE: "Website",
  SOCIAL_MEDIA: "Social Media",
  EDUCATION_FAIRS: "Education Fairs",
  REFERRALS: "Referrals",
  WALK_INS: "Walk-ins",
  CAMPAIGNS: "Campaigns",
  EXTERNAL_PARTNERS: "External Partners",
  MANUAL_ENTRY: "Manual Entry",
}

/** Stages counted as "won" for conversion-rate purposes. */
export const CRM_CONVERSION_STAGES: readonly CrmLeadStage[] = [
  "ADMISSION_OFFERED",
  "ENROLLED",
]

export const CRM_LEAD_ACTIVITY_TYPES = [
  "NOTE",
  "CALL",
  "EMAIL",
  "SMS",
  "MEETING",
  "WHATSAPP",
  "STATUS_CHANGE",
  "ASSIGNMENT",
  "FOLLOW_UP_SCHEDULED",
  "FOLLOW_UP_DONE",
  "SOURCE_CHANGE",
  "OTHER",
] as const
export type CrmLeadActivityType = (typeof CRM_LEAD_ACTIVITY_TYPES)[number]

// ---- Admissions -------------------------------------------------------------

export const ADMISSION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "DOCUMENTS_REQUIRED",
  "APPROVED",
  "REJECTED",
  "OFFERED",
  "ACCEPTED",
  "ENROLLED",
  "WITHDRAWN",
] as const
export type AdmissionStatus = (typeof ADMISSION_STATUSES)[number]

export const ADMISSION_STATUS_LABELS: Record<AdmissionStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  DOCUMENTS_REQUIRED: "Documents Required",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  OFFERED: "Offered",
  ACCEPTED: "Accepted",
  ENROLLED: "Enrolled",
  WITHDRAWN: "Withdrawn",
}

/**
 * Application status machine. Decisions (APPROVED / REJECTED / OFFERED) are
 * gated server-side by the `admissions_manage_all` permission — counsellors
 * advance pre-decision stages only. REJECTED / ENROLLED / WITHDRAWN terminal.
 */
export const ADMISSION_STATUS_TRANSITIONS: Record<AdmissionStatus, AdmissionStatus[]> = {
  DRAFT: ["SUBMITTED", "WITHDRAWN"],
  SUBMITTED: ["UNDER_REVIEW", "DOCUMENTS_REQUIRED", "REJECTED", "WITHDRAWN"],
  UNDER_REVIEW: ["DOCUMENTS_REQUIRED", "APPROVED", "REJECTED", "OFFERED", "WITHDRAWN"],
  DOCUMENTS_REQUIRED: ["UNDER_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN"],
  APPROVED: ["OFFERED", "WITHDRAWN"],
  REJECTED: [],
  OFFERED: ["ACCEPTED", "WITHDRAWN"],
  ACCEPTED: ["ENROLLED", "WITHDRAWN"],
  ENROLLED: [],
  WITHDRAWN: [],
}

/** Statuses that require the admissions_manage_all permission to enter. */
export const ADMISSION_DECISION_STATUSES: readonly AdmissionStatus[] = [
  "APPROVED",
  "REJECTED",
  "OFFERED",
]

// ---- Documents --------------------------------------------------------------

export const DOCUMENT_CATEGORIES = [
  "IDENTITY",
  "ACADEMIC_CERTIFICATE",
  "TRANSCRIPT",
  "ASSESSMENT_REPORT",
  "APPLICATION",
  "ADMISSION_LETTER",
  "OTHER",
] as const
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number]

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  IDENTITY: "Identity Documents",
  ACADEMIC_CERTIFICATE: "Academic Certificates",
  TRANSCRIPT: "Transcripts",
  ASSESSMENT_REPORT: "Assessment Reports",
  APPLICATION: "Application Documents",
  ADMISSION_LETTER: "Admission Letters",
  OTHER: "Other Supporting Documents",
}

export const DOCUMENT_VERIFICATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const
export type DocumentVerificationStatus = (typeof DOCUMENT_VERIFICATION_STATUSES)[number]

// ---- Appointments -----------------------------------------------------------

export const APPOINTMENT_STATUSES = [
  "REQUESTED",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "RESCHEDULED",
] as const
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number]

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  REQUESTED: "Requested",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No Show",
  RESCHEDULED: "Rescheduled",
}

/** RESCHEDULED / COMPLETED / CANCELLED / NO_SHOW are terminal states. */
export const APPOINTMENT_STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  REQUESTED: ["CONFIRMED", "CANCELLED", "RESCHEDULED"],
  CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW", "RESCHEDULED"],
  RESCHEDULED: [],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
}

export const APPOINTMENT_MEETING_MODES = ["IN_PERSON", "ONLINE", "PHONE"] as const
export type AppointmentMeetingMode = (typeof APPOINTMENT_MEETING_MODES)[number]

// ---- Tasks ------------------------------------------------------------------

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const TASK_STATUSES = ["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_STATUS_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  OPEN: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["OPEN", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
}

export const TASK_RECURRENCES = ["NONE", "DAILY", "WEEKLY", "MONTHLY"] as const
export type TaskRecurrence = (typeof TASK_RECURRENCES)[number]

// ---- Communications ---------------------------------------------------------

export const COMMUNICATION_CHANNELS = [
  "EMAIL",
  "SMS",
  "IN_PLATFORM",
  "ANNOUNCEMENT_STUDENT",
  "ANNOUNCEMENT_PARENT",
] as const
export type CommunicationChannel = (typeof COMMUNICATION_CHANNELS)[number]

export const COMMUNICATION_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "QUEUED",
  "NO_PROVIDER_CONFIGURED",
  "SENT",
  "PARTIALLY_SENT",
  "FAILED",
  "CANCELLED",
] as const
export type CommunicationStatus = (typeof COMMUNICATION_STATUSES)[number]

export const COMMUNICATION_AUDIENCES = [
  "STUDENT",
  "PARENT",
  "LEAD",
  "STAFF",
  "APPLICATION",
  "APPOINTMENT",
] as const
export type CommunicationAudience = (typeof COMMUNICATION_AUDIENCES)[number]

// ---- Parent & guardian engagement --------------------------------------------

export const PARENT_LINK_STATUSES = [
  "PENDING_INVITE",
  "PENDING_CONSENT",
  "ACTIVE",
  "REVOKED",
] as const
export type ParentLinkStatus = (typeof PARENT_LINK_STATUSES)[number]

export const PARENT_RELATIONSHIPS = ["FATHER", "MOTHER", "GUARDIAN", "OTHER"] as const
export type ParentRelationship = (typeof PARENT_RELATIONSHIPS)[number]

export const PARENT_CONSENT_STATUSES = ["PENDING", "GRANTED", "DECLINED"] as const

/** Readable scopes a parent link can carry (institution-configurable). */
export const PARENT_ACCESS_SCOPES = [
  "progress",
  "appointments",
  "announcements",
  "attendance",
] as const
export type ParentAccessScope = (typeof PARENT_ACCESS_SCOPES)[number]

// ---- Workflow automation -----------------------------------------------------

export type WorkflowTriggerKey =
  | "LEAD_CREATED"
  | "APPLICATION_SUBMITTED"
  | "DOCUMENT_MISSING"
  | "APPOINTMENT_APPROACHING"
  | "ADMISSION_OFFERED"

export type WorkflowActionSpec = {
  /** assign_lead_round_robin — distribute new leads across active counsellors */
  action:
    | "assign_lead_round_robin"
    | "create_follow_up_task"
    | "create_reminder_task"
    | "notify_counsellor"
    | "sync_lead_stage"
  /** human label shown in the workflow UI */
  label: string
}

export type WorkflowTriggerSpec = {
  key: WorkflowTriggerKey
  label: string
  description: string
  /** Config schema — keys, types and defaults validated server-side. */
  configSchema: Record<string, "boolean" | "string" | "number">
  configDefaults: Record<string, unknown>
  availableActions: WorkflowActionSpec[]
  /**
   * Safety classification shown in the UI and enforced in the executor:
   * every action here is NON-DECISIONAL (no admissions approval, no edits
   * to sensitive student records).
   */
  safeOnly: true
}

/**
 * FIXED automation catalogue. Institutions enable/disable and configure —
 * they cannot invent triggers or actions, and no action can approve an
 * admission or modify sensitive student records.
 */
export const WORKFLOW_TRIGGERS: WorkflowTriggerSpec[] = [
  {
    key: "LEAD_CREATED",
    label: "New enquiry received",
    description: "When a lead/enquiry is created (form, import or manual entry).",
    configSchema: {
      assignRoundRobin: "boolean",
      createFollowUpTask: "boolean",
      followUpDueInDays: "number",
    },
    configDefaults: { assignRoundRobin: true, createFollowUpTask: false, followUpDueInDays: 2 },
    availableActions: [
      { action: "assign_lead_round_robin", label: "Assign to the counsellor with the fewest open leads" },
      { action: "create_follow_up_task", label: "Create a follow-up task for the assigned counsellor" },
    ],
    safeOnly: true,
  },
  {
    key: "APPLICATION_SUBMITTED",
    label: "Application submitted",
    description: "When an admission application reaches SUBMITTED.",
    configSchema: { notifyCounsellor: "boolean", createReviewTask: "boolean", reviewDueInDays: "number" },
    configDefaults: { notifyCounsellor: true, createReviewTask: true, reviewDueInDays: 3 },
    availableActions: [
      { action: "notify_counsellor", label: "Notify the assigned counsellor (in-platform record)" },
      { action: "create_reminder_task", label: "Create an application review task" },
    ],
    safeOnly: true,
  },
  {
    key: "DOCUMENT_MISSING",
    label: "Missing documents reminder",
    description: "Creates a reminder when an application is flagged DOCUMENTS_REQUIRED.",
    configSchema: { createReminderTask: "boolean", reminderDueInDays: "number" },
    configDefaults: { createReminderTask: true, reminderDueInDays: 2 },
    availableActions: [
      { action: "create_reminder_task", label: "Create a document reminder task for the counsellor" },
    ],
    safeOnly: true,
  },
  {
    key: "APPOINTMENT_APPROACHING",
    label: "Appointment approaching",
    description: "Generates a reminder notification for confirmed appointments within the configured window.",
    configSchema: { reminderHoursBefore: "number", notifyStudent: "boolean" },
    configDefaults: { reminderHoursBefore: 24, notifyStudent: true },
    availableActions: [
      { action: "notify_counsellor", label: "Record an in-platform reminder for the counsellor" },
    ],
    safeOnly: true,
  },
  {
    key: "ADMISSION_OFFERED",
    label: "Admission offered",
    description: "When a decision of OFFERED is recorded — keeps the originating lead in sync.",
    configSchema: { syncLeadStage: "boolean", createEnrolmentTask: "boolean", enrolmentDueInDays: "number" },
    configDefaults: { syncLeadStage: true, createEnrolmentTask: true, enrolmentDueInDays: 5 },
    availableActions: [
      { action: "sync_lead_stage", label: "Move the originating lead to ADMISSION_OFFERED" },
      { action: "create_reminder_task", label: "Create an enrolment follow-up task" },
    ],
    safeOnly: true,
  },
]

export function isWorkflowTrigger(value: unknown): value is WorkflowTriggerKey {
  return typeof value === "string" && WORKFLOW_TRIGGERS.some((t) => t.key === value)
}

export function workflowTriggerSpec(key: string): WorkflowTriggerSpec | null {
  return WORKFLOW_TRIGGERS.find((t) => t.key === key) ?? null
}

// ---- Limits ------------------------------------------------------------------

/** Max rows accepted per CSV import (guards runaway imports). */
export const CRM_IMPORT_MAX_ROWS = 500
/** Default document upload cap. */
export const DOCUMENT_MAX_SIZE_MB = 10

/** Institution timezone — overridable via InstitutionSetting("timezone"). */
export const DEFAULT_INSTITUTION_TIMEZONE = "Asia/Kolkata"
