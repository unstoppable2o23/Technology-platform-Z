#!/usr/bin/env python3
"""
PHASE 6 — Education CRM schema patcher.

Appends the Phase 6 models to prisma/schema.prisma and adds the required
back-relation fields to Institution, User and StudentProfile.

Idempotent: re-running on an already-patched schema is a no-op.
Run from the repo root with the phase-6-education-crm branch checked out:
    python scripts/p6/apply-schema.py
"""
import sys
from pathlib import Path

SCHEMA = Path("prisma/schema.prisma")

PHASE6_MODELS = '''
// ============================================================================
// PHASE 6 — EDUCATION CRM & INSTITUTIONAL OPERATIONS
// ============================================================================
// Extends the Phase 5 codebase WITHOUT duplicating any existing system:
//   - Identity / tenancy stays on User, Institution, TenantMembership,
//     InstitutionRole (Phase 2). No new identity model.
//   - Student records stay on StudentProfile / AcademicRecord (Phase 1/2);
//     CRM leads, applications and parents LINK to existing users/profiles —
//     they never create duplicate student identities.
//   - Commercial gating stays on SubscriptionPlan/InstitutionSubscription
//     (Phase 5): CRM modules ride the same entitlement engine via the
//     extended module catalogue (src/lib/tenant/constants.ts).
//   - Administrative audit continues into TenantAuditLog; operational
//     history lives in the models below (LeadActivity, events, sessions…).
//
// Conventions (unchanged from Phase 2/5):
//   - SQLite has no enums → statuses/stages are string fields whose value
//     sets live in src/lib/crm/constants.ts (single source of truth).
//   - Tenant scoping: every model carries institutionId + indexes.
//     Cross-institution reads are impossible for tenant-guarded APIs.

// ---------------------------------------------------------------------------
// Education CRM — lead pipeline
// ---------------------------------------------------------------------------

// A student-acquisition lead ("enquiry"). Sources, stages and the conversion
// funnel are defined in src/lib/crm/constants.ts (CRM_LEAD_STAGES,
// CRM_LEAD_SOURCES). A lead MAY link to an existing EduCompass account
// (studentUserId) and/or StudentProfile (convertedStudentProfileId) —
// linking never duplicates identities.
model CRMLead {
  id                String    @id @default(cuid())
  institutionId     String
  fullName          String
  email             String?   // normalized lowercase (enquiry channel may be phone-only)
  phone             String?   // normalized digits (E.164-ish, no spaces)
  source            String    @default("MANUAL_ENTRY") // CRM_LEAD_SOURCES
  stage             String    @default("NEW_ENQUIRY")  // CRM_LEAD_STAGES
  // Optional free metadata: city, grade of interest, programme interest…
  details           String?   // JSON
  // Assignment (counsellors work "their" leads; admins see all)
  assignedToUserId  String?
  assignedAt        DateTime?
  // Duplicate enquiry handling — dedup detection flags a match; the operator
  // decides whether to merge/ignore. Never auto-deleted.
  duplicateOfId     String?
  // Conversion linkage — set when the lead becomes an application/enrolment.
  studentUserId     String?
  convertedStudentProfileId String?
  convertedAt       DateTime?
  // Engagement
  lastContactedAt   DateTime?
  followUpAt        DateTime? // scheduled follow-up
  followUpNote      String?
  lostReason        String?
  createdById       String?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  assignedTo        User?     @relation("CrmLeadAssignee", fields: [assignedToUserId], references: [id], onDelete: SetNull)
  createdBy         User?     @relation("CrmLeadCreator", fields: [createdById], references: [id], onDelete: SetNull)
  duplicateOf       CRMLead?  @relation("CrmLeadDuplicate", fields: [duplicateOfId], references: [id], onDelete: SetNull)
  duplicates        CRMLead[] @relation("CrmLeadDuplicate")
  student           User?     @relation("CrmLeadStudent", fields: [studentUserId], references: [id], onDelete: SetNull)
  convertedProfile  StudentProfile? @relation("CrmLeadConvertedStudent", fields: [convertedStudentProfileId], references: [id], onDelete: SetNull)
  activities        LeadActivity[]
  admissionApplications AdmissionApplication[]
  tasks             InstitutionTask[]

  @@index([institutionId, stage])
  @@index([institutionId, assignedToUserId])
  @@index([institutionId, email])
  @@index([institutionId, phone])
  @@index([institutionId, createdAt])
  @@index([followUpAt])
}

// Immutable trail of every touchpoint on a lead (calls, notes, emails,
// status changes, assignments, follow-ups). History is append-only.
model LeadActivity {
  id            String   @id @default(cuid())
  institutionId String
  leadId        String
  // NOTE | CALL | EMAIL | SMS | MEETING | WHATSAPP | STATUS_CHANGE |
  // ASSIGNMENT | FOLLOW_UP_SCHEDULED | FOLLOW_UP_DONE | SOURCE_CHANGE | OTHER
  type          String
  content       String?
  occurredAt    DateTime @default(now())
  actorUserId   String?
  createdAt     DateTime @default(now())

  lead          CRMLead  @relation(fields: [leadId], references: [id], onDelete: Cascade)
  institution   Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  actor         User?    @relation(fields: [actorUserId], references: [id], onDelete: SetNull)

  @@index([leadId, occurredAt])
  @@index([institutionId, type])
}

// ---------------------------------------------------------------------------
// Admissions management
// ---------------------------------------------------------------------------

// One admission application per student per institution. Application numbers
// are globally unique (APP-YYYY-NNNNNN). Status machine in
// src/lib/crm/constants.ts (ADMISSION_STATUS_TRANSITIONS) — decisions
// (APPROVED / REJECTED / OFFERED) require the admissions_manage_all
// permission on the server; counsellors can advance pre-decision stages.
model AdmissionApplication {
  id                String   @id @default(cuid())
  institutionId     String
  applicationNumber String   @unique // APP-YYYY-NNNNNN
  // Origin — a lead (CRM pipeline) and/or an existing student account.
  leadId            String?
  studentUserId     String?
  studentProfileId  String?
  // Applicant snapshot (denormalised for display; account stays linked)
  applicantName     String
  applicantEmail    String?
  applicantPhone    String?
  // Academic interest snapshot
  programmeInterest String?
  intakeTerm        String?
  // DRAFT | SUBMITTED | UNDER_REVIEW | DOCUMENTS_REQUIRED | APPROVED |
  // REJECTED | OFFERED | ACCEPTED | ENROLLED | WITHDRAWN
  status            String   @default("DRAFT")
  counsellorUserId  String?
  // Decision record (who approved/rejected/offered, when, why)
  decidedByUserId   String?
  decidedAt         DateTime?
  decisionNote      String?
  // Offer / confirmation
  offerLetterDocumentId String?
  offeredAt         DateTime?
  acceptedAt        DateTime?
  enrolledAt        DateTime?
  enrolledStudentProfileId String?
  submittedAt       DateTime?
  withdrawnReason   String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  lead              CRMLead?    @relation(fields: [leadId], references: [id], onDelete: SetNull)
  student           User?       @relation("AdmissionAppStudent", fields: [studentUserId], references: [id], onDelete: SetNull)
  studentProfile    StudentProfile? @relation("AdmissionAppProfile", fields: [studentProfileId], references: [id], onDelete: SetNull)
  counsellor        User?       @relation("AdmissionAppCounsellor", fields: [counsellorUserId], references: [id], onDelete: SetNull)
  decidedBy         User?       @relation("AdmissionAppDecider", fields: [decidedByUserId], references: [id], onDelete: SetNull)
  enrolledProfile   StudentProfile? @relation("AdmissionAppEnrolledProfile", fields: [enrolledStudentProfileId], references: [id], onDelete: SetNull)
  offerLetterDocument AdmissionDocument? @relation("AdmissionOfferLetter", fields: [offerLetterDocumentId], references: [id], onDelete: SetNull)
  documents         AdmissionDocument[]
  events            AdmissionApplicationEvent[]

  @@index([institutionId, status])
  @@index([institutionId, counsellorUserId])
  @@index([studentUserId])
  @@index([createdAt])
}

// Timeline of significant application changes (append-only).
model AdmissionApplicationEvent {
  id            String   @id @default(cuid())
  institutionId String
  applicationId String
  // CREATED | SUBMITTED | STATUS_CHANGED | DOCUMENT_UPLOADED |
  // DOCUMENT_VERIFIED | DOCUMENT_REJECTED | COUNSELLOR_ASSIGNED |
  // DECISION_RECORDED | OFFER_UPLOADED | OFFER_ACCEPTED | ENROLLED |
  // WITHDRAWN | NOTE
  eventType     String
  fromStatus    String?
  toStatus      String?
  description   String?
  actorUserId   String?
  createdAt     DateTime @default(now())

  application   AdmissionApplication @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  institution   Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  actor         User?    @relation(fields: [actorUserId], references: [id], onDelete: SetNull)

  @@index([applicationId, createdAt])
}

// Student / application document (identity, certificates, transcripts…).
// Private storage only: bytes live in the PRIVATE object-storage root
// (never under public/), referenced by storageKey. Downloads go exclusively
// through the authorised streaming API which writes a DocumentAccessLog row.
// Categories, size limits and the allowed MIME list live in
// src/lib/crm/constants.ts + src/lib/crm/documents.ts.
model AdmissionDocument {
  id                String   @id @default(cuid())
  institutionId     String
  applicationId     String?
  studentProfileId  String?
  // IDENTITY | ACADEMIC_CERTIFICATE | TRANSCRIPT | ASSESSMENT_REPORT |
  // APPLICATION | ADMISSION_LETTER | OTHER
  category          String
  title             String
  fileName          String
  mimeType          String
  sizeKb            Int
  storageKey        String   // private object-storage key (NOT a public URL)
  checksumSha256    String?
  version           Int      @default(1)
  previousVersionId String?
  // PENDING | VERIFIED | REJECTED
  verificationStatus String  @default("PENDING")
  verifiedByUserId  String?
  verifiedAt        DateTime?
  rejectionReason   String?
  expiresAt         DateTime?
  uploadedByUserId  String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  application       AdmissionApplication? @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  studentProfile    StudentProfile? @relation("AdmissionDocProfile", fields: [studentProfileId], references: [id], onDelete: SetNull)
  uploadedBy        User?       @relation("AdmissionDocUploader", fields: [uploadedByUserId], references: [id], onDelete: SetNull)
  verifiedBy        User?       @relation("AdmissionDocVerifier", fields: [verifiedByUserId], references: [id], onDelete: SetNull)
  offerLetterFor    AdmissionApplication? @relation("AdmissionOfferLetter")
  accessLogs        DocumentAccessLog[]

  @@index([institutionId, category])
  @@index([applicationId])
  @@index([studentProfileId])
  @@index([verificationStatus])
}

// Who accessed a document and when (view/download) — access audit.
model DocumentAccessLog {
  id              String   @id @default(cuid())
  institutionId   String
  documentId      String
  accessedByUserId String
  // VIEW_METADATA | DOWNLOAD | VERIFY | REJECT | DOWNLOAD_DENIED
  action          String
  createdAt       DateTime @default(now())

  document        AdmissionDocument @relation(fields: [documentId], references: [id], onDelete: Cascade)
  institution     Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  accessedBy      User        @relation(fields: [accessedByUserId], references: [id], onDelete: Cascade)

  @@index([documentId, createdAt])
}

// ---------------------------------------------------------------------------
// Counselling appointments
// ---------------------------------------------------------------------------

// A counselling appointment between an institution counsellor and a student
// (or an external lead). Conflict prevention: the creation/reschedule API
// rejects overlapping REQUESTED/CONFIRMED bookings for the same counsellor
// inside a transaction (see src/lib/crm/appointments.ts).
model CounsellingAppointment {
  id                String   @id @default(cuid())
  institutionId     String
  counsellorUserId  String
  studentUserId     String?
  requestedByUserId String
  title             String
  purpose           String?
  scheduledStart    DateTime
  scheduledEnd      DateTime
  // REQUESTED | CONFIRMED | COMPLETED | CANCELLED | NO_SHOW | RESCHEDULED
  status            String   @default("REQUESTED")
  meetingMode       String   @default("IN_PERSON") // IN_PERSON | ONLINE | PHONE
  locationOrLink    String?
  timezone          String   @default("Asia/Kolkata") // institution timezone at booking time
  rescheduledFromId String?
  cancelledReason   String?
  followUpAt        DateTime?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  counsellor        User        @relation("AppointmentCounsellor", fields: [counsellorUserId], references: [id], onDelete: Cascade)
  student           User?       @relation("AppointmentStudent", fields: [studentUserId], references: [id], onDelete: SetNull)
  requestedBy       User        @relation("AppointmentRequester", fields: [requestedByUserId], references: [id], onDelete: Cascade)
  rescheduledFrom   CounsellingAppointment? @relation("AppointmentReschedule", fields: [rescheduledFromId], references: [id], onDelete: SetNull)
  reschedules       CounsellingAppointment[] @relation("AppointmentReschedule")
  sessions          CounsellingSession[]

  @@index([institutionId, counsellorUserId, scheduledStart])
  @@index([institutionId, studentUserId, scheduledStart])
  @@index([status, scheduledStart])
}

// Post-session record (counselling notes are CONFIDENTIAL — surfaced only to
// the counsellor who wrote it and institution admin roles; never included in
// platform-wide Super Admin analytics).
model CounsellingSession {
  id                String   @id @default(cuid())
  institutionId     String
  appointmentId     String?
  counsellorUserId  String
  studentUserId     String
  authorUserId      String?
  summary           String
  notes             String?
  outcome           String?  // e.g. plan agreed, follow-up needed, referred
  followUpRequired  Boolean  @default(false)
  followUpAt        DateTime?
  durationMinutes   Int?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  appointment       CounsellingAppointment? @relation(fields: [appointmentId], references: [id], onDelete: SetNull)
  counsellor        User        @relation("SessionCounsellor", fields: [counsellorUserId], references: [id], onDelete: Cascade)
  student           User        @relation("SessionStudent", fields: [studentUserId], references: [id], onDelete: Cascade)
  author            User?       @relation("SessionAuthor", fields: [authorUserId], references: [id], onDelete: SetNull)

  @@index([institutionId, counsellorUserId, createdAt])
  @@index([studentUserId])
  @@index([appointmentId])
}

// ---------------------------------------------------------------------------
// Tasks & follow-ups
// ---------------------------------------------------------------------------

model InstitutionTask {
  id                   String   @id @default(cuid())
  institutionId        String
  title                String
  description          String?
  // LOW | MEDIUM | HIGH | URGENT
  priority             String   @default("MEDIUM")
  // OPEN | IN_PROGRESS | COMPLETED | CANCELLED
  status               String   @default("OPEN")
  assignedToUserId     String?
  createdByUserId      String
  dueAt                DateTime?
  // Optional links into the CRM / admissions surfaces
  relatedLeadId        String?
  relatedStudentUserId String?
  relatedApplicationId String?
  // NONE | DAILY | WEEKLY | MONTHLY — completing a recurring task spawns the
  // next occurrence (server-side, audited).
  recurrence           String   @default("NONE")
  completedAt          DateTime?
  createdAt            DateTime @default(now())
  updatedAt            DateTime @updatedAt

  institution          Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  assignedTo           User?       @relation("TaskAssignee", fields: [assignedToUserId], references: [id], onDelete: SetNull)
  createdBy            User        @relation("TaskCreator", fields: [createdByUserId], references: [id], onDelete: Cascade)
  relatedStudent       User?       @relation("TaskStudent", fields: [relatedStudentUserId], references: [id], onDelete: SetNull)
  relatedLead          CRMLead?    @relation(fields: [relatedLeadId], references: [id], onDelete: SetNull)
  comments             TaskComment[]

  @@index([institutionId, status, dueAt])
  @@index([institutionId, assignedToUserId, status])
  @@index([relatedLeadId])
}

model TaskComment {
  id            String   @id @default(cuid())
  institutionId String
  taskId        String
  authorUserId  String
  content       String
  createdAt     DateTime @default(now())

  task          InstitutionTask @relation(fields: [taskId], references: [id], onDelete: Cascade)
  institution   Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  author        User        @relation(fields: [authorUserId], references: [id], onDelete: Cascade)

  @@index([taskId, createdAt])
}

// ---------------------------------------------------------------------------
// Communication centre
// ---------------------------------------------------------------------------

// One row per prepared/sent communication. The platform has NO email/SMS
// provider configured (Phase 5 posture carried over): status stays
// NO_PROVIDER_CONFIGURED / QUEUED unless a real provider confirms delivery —
// never faked as SENT. Per-recipient delivery detail is in deliveryLog JSON.
model CommunicationRecord {
  id                String   @id @default(cuid())
  institutionId     String
  // EMAIL | SMS | IN_PLATFORM | ANNOUNCEMENT_STUDENT | ANNOUNCEMENT_PARENT
  channel           String
  // STUDENT | PARENT | LEAD | STAFF | APPLICATION | APPOINTMENT
  audienceType      String
  subject           String?
  body              String
  // DRAFT | SCHEDULED | QUEUED | NO_PROVIDER_CONFIGURED | SENT |
  // PARTIALLY_SENT | FAILED | CANCELLED
  status            String   @default("DRAFT")
  recipients        String?  // JSON array snapshot [{userId?, email?, label}]
  recipientCount    Int      @default(0)
  deliveryLog       String?  // JSON per-recipient status (provider-backed only)
  provider          String?  // set only when a real provider delivered
  providerMessageId String?
  failureReason     String?
  scheduledFor      DateTime?
  sentAt            DateTime?
  relatedStudentUserId String?
  relatedLeadId     String?
  relatedApplicationId String?
  // Phase 4 branding snapshot used at compose time (white-label continuity)
  brandSnapshot     String?  // JSON {institutionName, primaryColor, logoUrl}
  createdById       String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  createdBy         User?       @relation(fields: [createdById], references: [id], onDelete: SetNull)
  relatedStudent    User?       @relation("CommunicationStudent", fields: [relatedStudentUserId], references: [id], onDelete: SetNull)

  @@index([institutionId, channel, createdAt])
  @@index([institutionId, status])
}

// ---------------------------------------------------------------------------
// Parent & guardian engagement
// ---------------------------------------------------------------------------

// Explicit parent↔student link. A parent sees ONLY students with an ACTIVE
// link in their institution — knowing an email/id grants nothing. Lifecycle:
// PENDING_INVITE → PENDING_CONSENT (student consent) → ACTIVE → REVOKED.
// Invitation tokens are single-use, hashed at rest, expiring.
model ParentStudentLink {
  id                String   @id @default(cuid())
  institutionId     String
  parentUserId      String
  studentUserId     String
  relationship      String   @default("GUARDIAN") // FATHER | MOTHER | GUARDIAN | OTHER
  // PENDING_INVITE | PENDING_CONSENT | ACTIVE | REVOKED
  status            String   @default("PENDING_INVITE")
  invitedByUserId   String?
  // Access grant scope (JSON map of allowed views) — configured by the
  // institution within platform limits; student consent recorded below.
  accessScope       String   @default("{}") // JSON {progress,appointments,announcements,attendance}
  // Student consent workflow
  consentStatus     String   @default("PENDING") // PENDING | GRANTED | DECLINED
  consentAt         DateTime?
  consentMethod     String?  // STUDENT_PORTAL | INSTITUTION_OFFLINE
  // Institution verification of the guardianship claim
  verifiedByUserId  String?
  verifiedAt        DateTime?
  // Invitation token (SHA-256 hash at rest; raw token only in the invite)
  invitationTokenHash String?
  tokenExpiresAt    DateTime?
  communicationPreferences String @default("{}") // JSON {emailUpdates,appointmentReminders,announcements}
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  institution       Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  parent            User        @relation("ParentLinkParent", fields: [parentUserId], references: [id], onDelete: Cascade)
  student           User        @relation("ParentLinkStudent", fields: [studentUserId], references: [id], onDelete: Cascade)
  invitedBy         User?       @relation("ParentLinkInviter", fields: [invitedByUserId], references: [id], onDelete: SetNull)
  verifiedBy        User?       @relation("ParentLinkVerifier", fields: [verifiedByUserId], references: [id], onDelete: SetNull)

  @@unique([institutionId, parentUserId, studentUserId])
  @@index([institutionId, status])
  @@index([parentUserId, status])
  @@index([studentUserId, status])
}

// ---------------------------------------------------------------------------
// Workflow automation (foundation)
// ---------------------------------------------------------------------------

// A configurable automation rule. Triggers/actions come from the FIXED
// catalogue in src/lib/crm/constants.ts (WORKFLOW_TRIGGERS) — institutions
// enable/disable and tune config, they cannot invent arbitrary behaviour.
// The executor NEVER performs high-impact decisions (approving admissions,
// editing sensitive student records) — actions are limited to task creation,
// lead assignment and notification records, all fully audited.
model WorkflowDefinition {
  id             String   @id @default(cuid())
  institutionId  String
  // Fixed trigger key, e.g. LEAD_CREATED | APPLICATION_SUBMITTED |
  // DOCUMENT_MISSING | APPOINTMENT_APPROACHING | ADMISSION_OFFERED
  trigger        String
  name           String
  enabled        Boolean  @default(false)
  // JSON config validated against the trigger's schema (assign to role,
  // task title template, due-in-days, notify counsellor…)
  config         String   @default("{}")
  lastTriggeredAt DateTime?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  institution    Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  executions     WorkflowExecution[]

  @@unique([institutionId, trigger])
  @@index([institutionId, enabled])
}

// One row per workflow run (audit of what the automation actually did).
model WorkflowExecution {
  id            String   @id @default(cuid())
  institutionId String
  workflowId    String
  trigger       String
  // EXECUTED | SKIPPED | FAILED | PENDING_APPROVAL
  status        String   @default("EXECUTED")
  entityType    String?  // e.g. CRMLead
  entityId      String?
  inputSnapshot String?  // JSON of the triggering event data
  outputActions String?  // JSON of performed actions
  error         String?
  executedAt    DateTime @default(now())

  institution   Institution @relation(fields: [institutionId], references: [id], onDelete: Cascade)
  workflow      WorkflowDefinition @relation(fields: [workflowId], references: [id], onDelete: Cascade)

  @@index([workflowId, executedAt])
  @@index([institutionId, trigger, executedAt])
}
'''

INSTITUTION_ANCHOR = '''  // Users whose active tenant context currently points here
  activeUsers     User[]       @relation("ActiveInstitution")

  @@index([status])
}'''

INSTITUTION_REPLACEMENT = '''  // Users whose active tenant context currently points here
  activeUsers     User[]       @relation("ActiveInstitution")

  // ---- Phase 6: Education CRM & institutional operations ----
  crmLeads                   CRMLead[]
  leadActivities             LeadActivity[]
  admissionApplications      AdmissionApplication[]
  admissionApplicationEvents AdmissionApplicationEvent[]
  admissionDocuments         AdmissionDocument[]
  documentAccessLogs         DocumentAccessLog[]
  counsellingAppointments    CounsellingAppointment[]
  counsellingSessions        CounsellingSession[]
  institutionTasks           InstitutionTask[]
  taskComments               TaskComment[]
  communicationRecords       CommunicationRecord[]
  parentStudentLinks         ParentStudentLink[]
  workflowDefinitions        WorkflowDefinition[]
  workflowExecutions         WorkflowExecution[]

  @@index([status])
}'''

USER_ANCHOR = '''  membershipsAsInstitutionAdmin TenantMembership[] @relation("InstitutionAdminCreatedBy")
}'''

USER_REPLACEMENT = '''  membershipsAsInstitutionAdmin TenantMembership[] @relation("InstitutionAdminCreatedBy")

  // ---- Phase 6: Education CRM & institutional operations ----
  crmLeadsAssigned           CRMLead[]                @relation("CrmLeadAssignee")
  crmLeadsCreated            CRMLead[]                @relation("CrmLeadCreator")
  crmLeadsAboutMe            CRMLead[]                @relation("CrmLeadStudent")
  leadActivities             LeadActivity[]
  admissionAppsAsStudent     AdmissionApplication[]   @relation("AdmissionAppStudent")
  admissionAppsAsCounsellor  AdmissionApplication[]   @relation("AdmissionAppCounsellor")
  admissionAppsDecidedBy     AdmissionApplication[]   @relation("AdmissionAppDecider")
  admissionAppEvents         AdmissionApplicationEvent[]
  admissionDocsUploaded      AdmissionDocument[]      @relation("AdmissionDocUploader")
  admissionDocsVerified      AdmissionDocument[]      @relation("AdmissionDocVerifier")
  documentAccessLogs         DocumentAccessLog[]
  appointmentsAsCounsellor   CounsellingAppointment[] @relation("AppointmentCounsellor")
  appointmentsAsStudent      CounsellingAppointment[] @relation("AppointmentStudent")
  appointmentsRequestedBy    CounsellingAppointment[] @relation("AppointmentRequester")
  sessionsAsCounsellor       CounsellingSession[]     @relation("SessionCounsellor")
  sessionsAsStudent          CounsellingSession[]     @relation("SessionStudent")
  sessionsAuthored           CounsellingSession[]     @relation("SessionAuthor")
  tasksAssignedToMe          InstitutionTask[]        @relation("TaskAssignee")
  tasksCreatedByMe           InstitutionTask[]        @relation("TaskCreator")
  tasksAboutMe               InstitutionTask[]        @relation("TaskStudent")
  taskComments               TaskComment[]
  communicationsCreated      CommunicationRecord[]
  communicationsAboutMe      CommunicationRecord[]    @relation("CommunicationStudent")
  parentLinksAsParent        ParentStudentLink[]      @relation("ParentLinkParent")
  parentLinksAsStudent       ParentStudentLink[]      @relation("ParentLinkStudent")
  parentLinksInvitedByMe     ParentStudentLink[]      @relation("ParentLinkInviter")
  parentLinksVerifiedByMe    ParentStudentLink[]      @relation("ParentLinkVerifier")
  workflowExecutions         WorkflowExecution[]
}'''

STUDENT_PROFILE_ANCHOR = '''  counsellor         CounsellorProfile? @relation(fields: [counsellorId], references: [id], onDelete: SetNull)'''

STUDENT_PROFILE_REPLACEMENT = '''  counsellor           CounsellorProfile? @relation(fields: [counsellorId], references: [id], onDelete: SetNull)

  // ---- Phase 6: Education CRM & institutional operations ----
  crmLeadsConverted    CRMLead[]               @relation("CrmLeadConvertedStudent")
  admissionApplications AdmissionApplication[] @relation("AdmissionAppProfile")
  admissionDocs        AdmissionDocument[]    @relation("AdmissionDocProfile")
  admissionAppsEnrolled AdmissionApplication[] @relation("AdmissionAppEnrolledProfile")'''


def main() -> None:
    if not SCHEMA.exists():
        sys.exit("schema.prisma not found — run from repo root")
    content = SCHEMA.read_text()

    if "model CRMLead {" in content:
        print("Phase 6 models already present — nothing to do")
        return

    for name, anchor in [
        ("Institution", INSTITUTION_ANCHOR),
        ("User", USER_ANCHOR),
        ("StudentProfile", STUDENT_PROFILE_ANCHOR),
    ]:
        if content.count(anchor) != 1:
            sys.exit(f"anchor for {name} not found or ambiguous — schema diverged")

    content = content.replace(INSTITUTION_ANCHOR, INSTITUTION_REPLACEMENT, 1)
    content = content.replace(USER_ANCHOR, USER_REPLACEMENT, 1)
    content = content.replace(STUDENT_PROFILE_ANCHOR, STUDENT_PROFILE_REPLACEMENT, 1)
    content = content.rstrip() + "\n" + PHASE6_MODELS

    SCHEMA.write_text(content)
    print("Phase 6 schema applied: 15 new models + back-relations")


if __name__ == "__main__":
    main()
