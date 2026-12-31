/**
 * ============================================================================
 * PHASE 9 (WP-3a) — STANDALONE minimal-DDL verification of the extended RLS
 * policy SQL (db/sql/phase9-postgres-rls.sql). REAL database, no mocks.
 * ============================================================================
 * PROVENANCE / HONESTY NOTE (read before judging the results):
 *   This harness was produced because the original WP-3a sandbox lost the
 *   phase-9 worktree mid-session (see HANDOFF-WP3A.md at the worktree root).
 *   The canonical suite — scripts/p9/test-phase9-rls.ts — pushes the REAL
 *   Prisma schema and exercises the REAL runner; it must be run on the
 *   phase-9 branch. THIS harness is deliberately self-contained: it needs no
 *   Prisma schema, no generated client and no DATABASE_URL, so the POLICY SQL
 *   ITSELF could still be verified end-to-end against a real PostgreSQL:
 *
 *     - the 23 tenant-owned tables are created from FULL column lists
 *       transcribed verbatim from prisma/schema.prisma (phase-9 branch,
 *       models TenantMembership…OnboardingProgress — every column name,
 *       type and NOT-NULL constraint); FKs/unique indexes are omitted
 *       because RLS policies reference only "institutionId" and the seed
 *       data is hand-built (harness convenience: "updatedAt" gets a
 *       CURRENT_TIMESTAMP default that Prisma would supply in production);
 *     - the policy SQL is applied EXACTLY as shipped: db/sql/
 *       phase2-postgres-rls.sql (from the repo), db/sql/phase3-postgres-rls.sql
 *       (transcribed verbatim from the phase-9 branch — the file was read in
 *       full before the environment loss) and the NEW
 *       db/sql/phase9-postgres-rls.sql;
 *     - all queries run as a dedicated NON-superuser `app` role (mirroring
 *       the production connection pattern) plus a superuser client for
 *       seeding — so ENABLE ROW LEVEL SECURITY genuinely applies.
 *
 *   NOT covered here (requires the real branch): §E2 job-runner behaviour
 *   (real src/lib/jobs/runner.ts + handlers) and §E3 public tenant
 *   resolution (real src/lib/tenant/host.ts) — the canonical suite covers
 *   both.
 *
 *   Run (from anywhere; paths resolve relative to this file):
 *     npx tsx scripts/p9/verify-phase9-rls-minimal.ts
 * ============================================================================
 */
import EmbeddedPostgres from "embedded-postgres"
import { existsSync, mkdirSync, readFileSync, rmSync } from "fs"
import { join } from "path"

const WORK = "/tmp/phase9-rls-minimal"
const PORT = 5434
const DB = "rls_minimal"

// ---- paths -------------------------------------------------------------------

const HARNESS_DIR = typeof __dirname === "string" ? __dirname : process.cwd()
const SQL_PHASE9 = join(HARNESS_DIR, "..", "..", "db", "sql", "phase9-postgres-rls.sql")
const SQL_PHASE2_CANDIDATES = [
  join(HARNESS_DIR, "..", "..", "db", "sql", "phase2-postgres-rls.sql"),
  join(HARNESS_DIR, "..", "..", "..", "db", "sql", "phase2-postgres-rls.sql"),
]
function firstExisting(paths: string[]): string {
  for (const p of paths) if (existsSync(p)) return p
  throw new Error(`None of these files exist: ${paths.join(", ")}`)
}

// ---- transcribed verbatim: db/sql/phase3-postgres-rls.sql (phase-9 branch) ----

const SQL_PHASE3_VERBATIM = String.raw`-- ============================================================================
-- PHASE 3 — PostgreSQL ROW-LEVEL SECURITY: corrected, complete policy set
-- ============================================================================
-- STATUS: PROVIDED + LOCALLY TESTED (scripts/test-phase3-rls.ts). NOT APPLIED
-- to production. Supersedes db/sql/phase2-postgres-rls.sql.
-- [HEADER COMMENT ABRIDGED IN THIS TRANSCRIPTION — see the branch file. The
--  EXECUTABLE statements below are verbatim.]
-- ============================================================================

-- ---- Enable + FORCE RLS on tenant-owned tables ------------------------------

ALTER TABLE "StudentProfile"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudentProfile"     FORCE ROW LEVEL SECURITY;
ALTER TABLE "CounsellorProfile"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellorProfile"  FORCE ROW LEVEL SECURITY;
ALTER TABLE "TenantMembership"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantMembership"   FORCE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionSetting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionSetting" FORCE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionModule"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionModule"  FORCE ROW LEVEL SECURITY;
ALTER TABLE "TenantAuditLog"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantAuditLog"    FORCE ROW LEVEL SECURITY;

-- ---- Policy helper functions --------------------------------------------------

CREATE OR REPLACE FUNCTION app_is_superadmin() RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(current_setting('app.platform_role', true) = 'super_admin', false);
$$;

CREATE OR REPLACE FUNCTION app_tenant_matches(p_institution_id TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT p_institution_id IS NULL
      OR COALESCE(current_setting('app.current_institution_id', true) = p_institution_id, false);
$$;

CREATE OR REPLACE FUNCTION app_user_matches(p_user_id TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(current_setting('app.current_user_id', true) = p_user_id, false);
$$;

-- ---- StudentProfile -----------------------------------------------------------

DROP POLICY IF EXISTS "tenant_isolation" ON "StudentProfile";
CREATE POLICY "tenant_isolation" ON "StudentProfile"
  FOR ALL
  USING (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"));

-- ---- CounsellorProfile ----------------------------------------------------------

DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellorProfile";
CREATE POLICY "tenant_isolation" ON "CounsellorProfile"
  FOR ALL
  USING (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"));

-- ---- TenantMembership -----------------------------------------------------------

DROP POLICY IF EXISTS "tenant_isolation" ON "TenantMembership";
CREATE POLICY "tenant_isolation" ON "TenantMembership"
  FOR ALL
  USING (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"));

-- ---- InstitutionSetting ----------------------------------------------------------

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSetting";
CREATE POLICY "tenant_isolation" ON "InstitutionSetting"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ---- InstitutionModule ------------------------------------------------------------

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionModule";
CREATE POLICY "tenant_isolation" ON "InstitutionModule"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ---- TenantAuditLog ----------------------------------------------------------------

DROP POLICY IF EXISTS "tenant_isolation" ON "TenantAuditLog";
CREATE POLICY "tenant_isolation" ON "TenantAuditLog"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));
`

// ---- minimal-but-faithful DDL (columns transcribed from prisma/schema.prisma) --

const DDL = `
CREATE TABLE "Institution" (
  "id" TEXT PRIMARY KEY, "code" TEXT NOT NULL, "name" TEXT NOT NULL,
  "type" TEXT NOT NULL, "status" TEXT NOT NULL
);
CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY, "email" TEXT NOT NULL, "name" TEXT NOT NULL,
  "password" TEXT NOT NULL, "role" TEXT NOT NULL
);
CREATE TABLE "SubscriptionPlan" (
  "id" TEXT PRIMARY KEY, "code" TEXT NOT NULL, "name" TEXT NOT NULL,
  "monthlyPriceMinor" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Phase 2 family (phase2/3 policies; minimal columns suffice for those policies)
CREATE TABLE "StudentProfile" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "institutionId" TEXT
);
CREATE TABLE "CounsellorProfile" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "urlId" TEXT, "institutionId" TEXT
);
CREATE TABLE "TenantMembership" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "institutionId" TEXT NOT NULL,
  "roleKey" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING'
);
CREATE TABLE "InstitutionSetting" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "key" TEXT NOT NULL,
  "value" TEXT NOT NULL DEFAULT '', "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "InstitutionModule" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "moduleKey" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true, "config" TEXT NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "TenantAuditLog" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "actorUserId" TEXT,
  "action" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---- Phase 5 billing ----
CREATE TABLE "InstitutionSubscription" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "planId" TEXT NOT NULL,
  "planCode" TEXT NOT NULL, "planName" TEXT NOT NULL,
  "billingInterval" TEXT NOT NULL DEFAULT 'MONTHLY', "currency" TEXT NOT NULL DEFAULT 'INR',
  "baseAmountMinor" INTEGER NOT NULL DEFAULT 0, "discountPercent" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "currentPeriodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
  "trialEndsAt" TIMESTAMP(3), "cancelledAt" TIMESTAMP(3), "expiredAt" TIMESTAMP(3),
  "cancelReason" TEXT, "autoRenew" BOOLEAN NOT NULL DEFAULT true, "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "SubscriptionHistory" (
  "id" TEXT PRIMARY KEY, "subscriptionId" TEXT NOT NULL, "institutionId" TEXT NOT NULL,
  "actorUserId" TEXT, "changeType" TEXT NOT NULL, "previousStatus" TEXT, "newStatus" TEXT,
  "previousPlanCode" TEXT, "newPlanCode" TEXT, "details" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "Payment" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "subscriptionId" TEXT,
  "provider" TEXT NOT NULL, "providerOrderId" TEXT, "providerPaymentId" TEXT,
  "providerRefundId" TEXT, "amountMinor" INTEGER NOT NULL, "currency" TEXT NOT NULL DEFAULT 'INR',
  "status" TEXT NOT NULL DEFAULT 'CREATED', "failureReason" TEXT,
  "refundedMinor" INTEGER NOT NULL DEFAULT 0, "refundReason" TEXT, "invoiceId" TEXT,
  "idempotencyKey" TEXT, "verifiedAt" TIMESTAMP(3), "webhookProcessedAt" TIMESTAMP(3),
  "rawOrder" TEXT, "rawVerify" TEXT, "rawWebhook" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "Invoice" (
  "id" TEXT PRIMARY KEY, "number" TEXT NOT NULL, "institutionId" TEXT NOT NULL,
  "subscriptionId" TEXT, "paymentId" TEXT, "planCode" TEXT NOT NULL, "planName" TEXT NOT NULL,
  "billingInterval" TEXT NOT NULL, "periodStart" TIMESTAMP(3) NOT NULL, "periodEnd" TIMESTAMP(3) NOT NULL,
  "baseAmountMinor" INTEGER NOT NULL, "discountMinor" INTEGER NOT NULL DEFAULT 0,
  "taxRateBps" INTEGER NOT NULL DEFAULT 0, "taxAmountMinor" INTEGER NOT NULL DEFAULT 0,
  "totalMinor" INTEGER NOT NULL, "currency" TEXT NOT NULL DEFAULT 'INR',
  "status" TEXT NOT NULL DEFAULT 'UNPAID',
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "dueAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3), "institutionName" TEXT NOT NULL, "billingAddress" TEXT,
  "gstin" TEXT, "paymentRef" TEXT, "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "BillingProfile" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "billingName" TEXT,
  "billingEmail" TEXT, "phone" TEXT, "addressLine1" TEXT, "addressLine2" TEXT,
  "city" TEXT, "state" TEXT, "postalCode" TEXT, "country" TEXT NOT NULL DEFAULT 'IN',
  "gstin" TEXT, "pan" TEXT, "taxExempt" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "SubscriptionNotification" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "subscriptionId" TEXT,
  "type" TEXT NOT NULL, "subject" TEXT NOT NULL, "text" TEXT NOT NULL, "html" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING', "recipientEmail" TEXT, "provider" TEXT,
  "providerMessageId" TEXT, "failureReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMP(3)
);
CREATE TABLE "PaymentWebhookEvent" (
  "id" TEXT PRIMARY KEY, "provider" TEXT NOT NULL, "eventId" TEXT NOT NULL,
  "eventType" TEXT, "signatureValid" BOOLEAN NOT NULL DEFAULT false, "payload" TEXT NOT NULL,
  "paymentId" TEXT, "processedAt" TIMESTAMP(3), "processingError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---- Phase 6 CRM ----
CREATE TABLE "CRMLead" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "fullName" TEXT NOT NULL,
  "email" TEXT, "phone" TEXT, "source" TEXT NOT NULL DEFAULT 'MANUAL_ENTRY',
  "stage" TEXT NOT NULL DEFAULT 'NEW_ENQUIRY', "details" TEXT,
  "assignedToUserId" TEXT, "assignedAt" TIMESTAMP(3), "duplicateOfId" TEXT,
  "studentUserId" TEXT, "convertedStudentProfileId" TEXT, "convertedAt" TIMESTAMP(3),
  "lastContactedAt" TIMESTAMP(3), "followUpAt" TIMESTAMP(3), "followUpNote" TEXT,
  "lostReason" TEXT, "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "LeadActivity" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "leadId" TEXT NOT NULL,
  "type" TEXT NOT NULL, "content" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "actorUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "AdmissionApplication" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "applicationNumber" TEXT NOT NULL,
  "leadId" TEXT, "studentUserId" TEXT, "studentProfileId" TEXT, "applicantName" TEXT NOT NULL,
  "applicantEmail" TEXT, "applicantPhone" TEXT, "programmeInterest" TEXT, "intakeTerm" TEXT,
  "status" TEXT NOT NULL DEFAULT 'DRAFT', "counsellorUserId" TEXT, "decidedByUserId" TEXT,
  "decidedAt" TIMESTAMP(3), "decisionNote" TEXT, "offerLetterDocumentId" TEXT,
  "offeredAt" TIMESTAMP(3), "acceptedAt" TIMESTAMP(3), "enrolledAt" TIMESTAMP(3),
  "enrolledStudentProfileId" TEXT, "submittedAt" TIMESTAMP(3), "withdrawnReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "AdmissionApplicationEvent" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "applicationId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL, "fromStatus" TEXT, "toStatus" TEXT, "description" TEXT,
  "actorUserId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "AdmissionDocument" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "applicationId" TEXT,
  "studentProfileId" TEXT, "category" TEXT NOT NULL, "title" TEXT NOT NULL,
  "fileName" TEXT NOT NULL, "mimeType" TEXT NOT NULL, "sizeKb" INTEGER NOT NULL,
  "storageKey" TEXT NOT NULL, "checksumSha256" TEXT, "version" INTEGER NOT NULL DEFAULT 1,
  "previousVersionId" TEXT, "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "verifiedByUserId" TEXT, "verifiedAt" TIMESTAMP(3), "rejectionReason" TEXT,
  "expiresAt" TIMESTAMP(3), "uploadedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "DocumentAccessLog" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "documentId" TEXT NOT NULL,
  "accessedByUserId" TEXT NOT NULL, "action" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "CounsellingAppointment" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "counsellorUserId" TEXT NOT NULL,
  "studentUserId" TEXT, "requestedByUserId" TEXT NOT NULL, "title" TEXT NOT NULL,
  "purpose" TEXT, "scheduledStart" TIMESTAMP(3) NOT NULL, "scheduledEnd" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'REQUESTED', "meetingMode" TEXT NOT NULL DEFAULT 'IN_PERSON',
  "locationOrLink" TEXT, "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  "rescheduledFromId" TEXT, "cancelledReason" TEXT, "followUpAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "CounsellingSession" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "appointmentId" TEXT,
  "counsellorUserId" TEXT NOT NULL, "studentUserId" TEXT NOT NULL, "authorUserId" TEXT,
  "summary" TEXT NOT NULL, "notes" TEXT, "outcome" TEXT,
  "followUpRequired" BOOLEAN NOT NULL DEFAULT false, "followUpAt" TIMESTAMP(3),
  "durationMinutes" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "InstitutionTask" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "title" TEXT NOT NULL,
  "description" TEXT, "priority" TEXT NOT NULL DEFAULT 'MEDIUM', "status" TEXT NOT NULL DEFAULT 'OPEN',
  "assignedToUserId" TEXT, "createdByUserId" TEXT NOT NULL, "dueAt" TIMESTAMP(3),
  "relatedLeadId" TEXT, "relatedStudentUserId" TEXT, "relatedApplicationId" TEXT,
  "recurrence" TEXT NOT NULL DEFAULT 'NONE', "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "TaskComment" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "taskId" TEXT NOT NULL,
  "authorUserId" TEXT NOT NULL, "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "CommunicationRecord" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "channel" TEXT NOT NULL,
  "audienceType" TEXT NOT NULL, "subject" TEXT, "body" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT', "recipients" TEXT,
  "recipientCount" INTEGER NOT NULL DEFAULT 0, "deliveryLog" TEXT, "provider" TEXT,
  "providerMessageId" TEXT, "failureReason" TEXT, "scheduledFor" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3), "relatedStudentUserId" TEXT, "relatedLeadId" TEXT,
  "relatedApplicationId" TEXT, "brandSnapshot" TEXT, "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "ParentStudentLink" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "parentUserId" TEXT NOT NULL,
  "studentUserId" TEXT NOT NULL, "relationship" TEXT NOT NULL DEFAULT 'GUARDIAN',
  "status" TEXT NOT NULL DEFAULT 'PENDING_INVITE', "invitedByUserId" TEXT,
  "accessScope" TEXT NOT NULL DEFAULT '{}', "consentStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "consentAt" TIMESTAMP(3), "consentMethod" TEXT, "verifiedByUserId" TEXT,
  "verifiedAt" TIMESTAMP(3), "invitationTokenHash" TEXT, "tokenExpiresAt" TIMESTAMP(3),
  "communicationPreferences" TEXT NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "WorkflowDefinition" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "trigger" TEXT NOT NULL,
  "name" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT false,
  "config" TEXT NOT NULL DEFAULT '{}', "lastTriggeredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "WorkflowExecution" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "workflowId" TEXT NOT NULL,
  "trigger" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'EXECUTED', "entityType" TEXT,
  "entityId" TEXT, "inputSnapshot" TEXT, "outputActions" TEXT, "actorUserId" TEXT,
  "error" TEXT, "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---- Phase 9 ----
CREATE TABLE "ImportJob" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "entityType" TEXT NOT NULL,
  "fileName" TEXT NOT NULL, "fileSize" INTEGER, "format" TEXT NOT NULL,
  "columnMapping" TEXT NOT NULL DEFAULT '{}', "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "totalRows" INTEGER NOT NULL DEFAULT 0, "validRows" INTEGER NOT NULL DEFAULT 0,
  "errorRows" INTEGER NOT NULL DEFAULT 0, "createdCount" INTEGER NOT NULL DEFAULT 0,
  "skippedCount" INTEGER NOT NULL DEFAULT 0, "errorReport" TEXT,
  "dryRun" BOOLEAN NOT NULL DEFAULT false, "createdById" TEXT,
  "startedAt" TIMESTAMP(3), "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "OnboardingProgress" (
  "id" TEXT PRIMARY KEY, "institutionId" TEXT NOT NULL, "steps" TEXT NOT NULL DEFAULT '[]',
  "completedCount" INTEGER NOT NULL DEFAULT 0, "isComplete" BOOLEAN NOT NULL DEFAULT false,
  "launchedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---- Phase 8 (physical name via @@map) ----
CREATE TABLE "platform_jobs" (
  "id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "institutionId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING', "payload" TEXT NOT NULL DEFAULT '{}',
  "idempotencyKey" TEXT, "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3), "finishedAt" TIMESTAMP(3), "lastError" TEXT, "result" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`

// ---- table specs (same shape as the canonical suite) --------------------------

type TableSpec = {
  table: string
  insert: (instId: string, key: "A" | "B", dep: Record<string, string>, suffix: string) => { columns: string; values: unknown[] }
  updateField: string
  expectedOwn?: number
  expectedAll?: number
  /** Rows visible to a GUC-less connection — platform_jobs keeps its
   * legacy-parity NULL-institution row (phase3 parity rule). */
  expectedPlain?: number
  crossTarget?: "B" | "C"
}

const EXTENDED_TABLES: TableSpec[] = [
  { table: "InstitutionSubscription", updateField: "status", crossTarget: "C",
    insert: (inst, _k, dep) => ({ columns: `"id","institutionId","planId","planCode","planName","currentPeriodEnd"`, values: [uid("sub"), inst, dep.planId, "RLS-PRO", "RLS Pro Plan", new Date(Date.now() + 30 * 864e5)] }) },
  { table: "SubscriptionHistory", updateField: "changeType",
    insert: (inst, _k, dep) => ({ columns: `"id","subscriptionId","institutionId","changeType"`, values: [uid("hist"), dep.subscriptionId, inst, "ASSIGNED"] }) },
  { table: "Payment", updateField: "status",
    insert: (inst, k) => ({ columns: `"id","institutionId","provider","amountMinor","providerOrderId","providerPaymentId"`, values: [uid("pay"), inst, "RAZORPAY", 99900, `order_${k}`, `pay_${k}`] }) },
  { table: "Invoice", updateField: "notes",
    insert: (inst, k) => ({ columns: `"id","number","institutionId","planCode","planName","billingInterval","periodStart","periodEnd","baseAmountMinor","totalMinor","institutionName"`, values: [uid("inv"), `INV-RLS9-${k}-000001`, inst, "RLS-PRO", "RLS Pro Plan", "MONTHLY", new Date(), new Date(Date.now() + 30 * 864e5), 99900, 99900, k === "A" ? "RLS School A" : "RLS School B"] }) },
  { table: "BillingProfile", updateField: "billingName", crossTarget: "C",
    insert: (inst) => ({ columns: `"id","institutionId","billingName"`, values: [uid("bp"), inst, "Billing"] }) },
  { table: "SubscriptionNotification", updateField: "subject",
    insert: (inst) => ({ columns: `"id","institutionId","type","subject","text","html"`, values: [uid("notif"), inst, "SUBSCRIPTION_ACTIVATED", "activated", "t", "h"] }) },
  { table: "CRMLead", updateField: "stage",
    insert: (inst, k) => ({ columns: `"id","institutionId","fullName"`, values: [uid("lead"), inst, `Lead ${k}`] }) },
  { table: "LeadActivity", updateField: "type",
    insert: (inst, _k, dep) => ({ columns: `"id","institutionId","leadId","type"`, values: [uid("act"), inst, dep.leadId, "CALL"] }) },
  { table: "AdmissionApplication", updateField: "status",
    insert: (inst, k) => ({ columns: `"id","institutionId","applicationNumber","applicantName"`, values: [uid("app"), inst, `APP-RLS9-${k}-000001`, `Applicant ${k}`] }) },
  { table: "AdmissionApplicationEvent", updateField: "eventType",
    insert: (inst, _k, dep) => ({ columns: `"id","institutionId","applicationId","eventType"`, values: [uid("appevt"), inst, dep.applicationId, "CREATED"] }) },
  { table: "AdmissionDocument", updateField: "title",
    insert: (inst, k) => ({ columns: `"id","institutionId","category","title","fileName","mimeType","sizeKb","storageKey"`, values: [uid("doc"), inst, "IDENTITY", `Doc ${k}`, "doc.pdf", "application/pdf", 12, `private/rls9/${k}/doc.pdf`] }) },
  { table: "DocumentAccessLog", updateField: "action",
    insert: (inst, _k, dep) => ({ columns: `"id","institutionId","documentId","accessedByUserId","action"`, values: [uid("acc"), inst, dep.documentId, dep.adminId, "VIEW_METADATA"] }) },
  { table: "CounsellingAppointment", updateField: "title",
    insert: (inst, k, dep) => ({ columns: `"id","institutionId","counsellorUserId","requestedByUserId","studentUserId","title","scheduledStart","scheduledEnd"`, values: [uid("appt"), inst, dep.counsellorId, dep.adminId, dep.studentId, `Appt ${k}`, new Date(Date.now() + 36e5), new Date(Date.now() + 72e5)] }) },
  { table: "CounsellingSession", updateField: "summary",
    insert: (inst, k, dep) => ({ columns: `"id","institutionId","counsellorUserId","studentUserId","summary"`, values: [uid("sess"), inst, dep.counsellorId, dep.studentId, `Session ${k}`] }) },
  { table: "InstitutionTask", updateField: "title",
    insert: (inst, k, dep) => ({ columns: `"id","institutionId","title","createdByUserId"`, values: [uid("task"), inst, `Task ${k}`, dep.adminId] }) },
  { table: "TaskComment", updateField: "content",
    insert: (inst, _k, dep) => ({ columns: `"id","institutionId","taskId","authorUserId","content"`, values: [uid("tc"), inst, dep.taskId, dep.adminId, "Comment"] }) },
  { table: "CommunicationRecord", updateField: "subject",
    insert: (inst) => ({ columns: `"id","institutionId","channel","audienceType","subject","body"`, values: [uid("comms"), inst, "EMAIL", "STUDENT", "Comms", "b"] }) },
  { table: "ParentStudentLink", updateField: "status", crossTarget: "C",
    insert: (inst, _k, dep) => ({ columns: `"id","institutionId","parentUserId","studentUserId"`, values: [uid("psl"), inst, dep.parentId, dep.studentId] }) },
  { table: "WorkflowDefinition", updateField: "name", crossTarget: "C",
    insert: (inst, k) => ({ columns: `"id","institutionId","trigger","name"`, values: [uid("wf"), inst, "LEAD_CREATED", `Flow ${k}`] }) },
  { table: "WorkflowExecution", updateField: "status",
    insert: (inst, _k, dep) => ({ columns: `"id","institutionId","workflowId","trigger"`, values: [uid("exec"), inst, dep.workflowId, "LEAD_CREATED"] }) },
  { table: "ImportJob", updateField: "status",
    insert: (inst, k) => ({ columns: `"id","institutionId","entityType","fileName","format"`, values: [uid("imp"), inst, "STUDENT", `students-${k}.csv`, "CSV"] }) },
  { table: "OnboardingProgress", updateField: "steps", crossTarget: "C",
    // updateField must be a TEXT column: the matrix UPDATEs literal 'rls-probe'
    // / 'hacked' values, and completedCount is INTEGER — a text literal there
    // crashes the run with "invalid input syntax for type integer".
    insert: (inst) => ({ columns: `"id","institutionId","steps","completedCount"`, values: [uid("onb"), inst, "[]", 2] }) },
  { table: "platform_jobs", updateField: "lastError", expectedOwn: 2, expectedAll: 3, expectedPlain: 1,
    insert: (inst, k) => ({ columns: `"id","name","institutionId","payload"`, values: [uid("job"), `p9_rls_seed_${k}`, inst, "{}"] }) },
]

let uidCounter = 0
function uid(prefix: string): string {
  uidCounter += 1
  return `${prefix}_rls9_${uidCounter}_${Math.random().toString(36).slice(2, 8)}`
}

// ---- assertion helpers ----------------------------------------------------------

let passed = 0
let failed = 0
const failures: string[] = []
function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}
function section(t: string) {
  console.log(`\n━━ ${t} ━━`)
}

type PgClient = {
  connect: () => Promise<void>
  end: () => Promise<void>
  query: <R = any>(sql: string, values?: unknown[]) => Promise<{ rows: R[]; rowCount: number | null }>
}

async function main() {
  rmSync(WORK, { recursive: true, force: true })
  mkdirSync(WORK, { recursive: true })
  console.log("Booting embedded PostgreSQL…")
  const pg = new EmbeddedPostgres({
    databaseDir: join(WORK, "data"),
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: false,
  })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase(DB)
  const su = pg.getPgClient(DB) as PgClient
  await su.connect()

  try {
    // ---- 1. DDL --------------------------------------------------------------
    console.log("Creating minimal-faithful DDL (columns transcribed from the phase-9 schema)…")
    await su.query(DDL)

    // ---- 2. Seed (superuser) -------------------------------------------------
    console.log("Seeding…")
    const instA = uid("inst")
    const instB = uid("inst")
    const instC = uid("inst")
    await su.query(`INSERT INTO "Institution" ("id","code","name","type","status") VALUES ($1,'RLS9-A','RLS School A','SCHOOL','ACTIVE'), ($2,'RLS9-B','RLS School B','SCHOOL','ACTIVE'), ($3,'RLS9-C','RLS School C','SCHOOL','SUSPENDED')`, [instA, instB, instC])
    const planId = uid("plan")
    await su.query(`INSERT INTO "SubscriptionPlan" ("id","code","name","monthlyPriceMinor","status") VALUES ($1,'RLS-PRO','RLS Pro Plan',99900,'ACTIVE')`, [planId])

    const users: Record<string, string> = {}
    for (const [k, email] of [["adminA", "admin-a@rls9.local"], ["counsA", "couns-a@rls9.local"], ["studA", "stud-a@rls9.local"], ["parA", "par-a@rls9.local"], ["adminB", "admin-b@rls9.local"], ["counsB", "couns-b@rls9.local"], ["studB", "stud-b@rls9.local"], ["parB", "par-b@rls9.local"]] as Array<[string, string]>) {
      const id = uid("user")
      users[k] = id
      await su.query(`INSERT INTO "User" ("id","email","name","password","role") VALUES ($1,$2,$3,'x','STUDENT')`, [id, email, k])
    }

    const depA: Record<string, string> = { adminId: users.adminA, counsellorId: users.counsA, studentId: users.studA, parentId: users.parA, planId }
    const depB: Record<string, string> = { adminId: users.adminB, counsellorId: users.counsB, studentId: users.studB, parentId: users.parB, planId }
    const ids: Record<string, { A: string; B: string }> = {}

    for (const spec of EXTENDED_TABLES) {
      ids[spec.table] = { A: "", B: "" }
      for (const [key, inst, dep] of [["A", instA, depA], ["B", instB, depB]] as Array<["A" | "B", string, Record<string, string>]>) {
        const { columns, values } = spec.insert(inst, key, dep, key)
        // Remember generated ids so dependent tables can reference them.
        const res = await su.query(`INSERT INTO "${spec.table}" (${columns}) VALUES (${columns.split(",").map((_, i) => `$${i + 1}`).join(",")}) RETURNING "id"`, values)
        ids[spec.table][key] = res.rows[0].id
        if (spec.table === "InstitutionSubscription") dep.subscriptionId = res.rows[0].id
        if (spec.table === "CRMLead") dep.leadId = res.rows[0].id
        if (spec.table === "AdmissionApplication") dep.applicationId = res.rows[0].id
        if (spec.table === "AdmissionDocument") dep.documentId = res.rows[0].id
        if (spec.table === "InstitutionTask") dep.taskId = res.rows[0].id
        if (spec.table === "WorkflowDefinition") dep.workflowId = res.rows[0].id
      }
    }
    // platform_jobs extra: NULL-institution platform-level row (legacy parity).
    const jobNull = uid("job")
    await su.query(`INSERT INTO "platform_jobs" ("id","name","institutionId","payload") VALUES ($1,'p9_rls_seed_null',NULL,'{}')`, [jobNull])
    // PaymentWebhookEvent — platform-level by design (NO policy).
    await su.query(`INSERT INTO "PaymentWebhookEvent" ("id","provider","eventId","payload") VALUES ($1,'RAZORPAY','evt_rls9_1','{}'), ($2,'RAZORPAY','evt_rls9_2','{}')`, [uid("whe"), uid("whe")])

    // ---- 3. Apply the policy SQL family in order ------------------------------
    await su.query(`CREATE ROLE app LOGIN PASSWORD 'app'`)
    await su.query(`GRANT CONNECT ON DATABASE "${DB}" TO app`)
    await su.query(`GRANT USAGE ON SCHEMA public TO app`)
    await su.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app`)

    // App-role client. NOTE: mutating an existing pg Client's user/password
    // does NOT re-point the connection — the startup message is built from the
    // ConnectionParameters snapshot captured at construction time, so the old
    // "getPgClient + mutate fields" trick silently connected as user
    // "postgres" with the app password and failed authentication. Build a
    // dedicated Client with the app role instead.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Client } = require("pg") as typeof import("pg")
    const app = new Client({
      user: "app",
      password: "app",
      port: PORT,
      host: "localhost",
      database: DB,
    }) as unknown as PgClient
    await app.connect()

    const phase2Path = firstExisting(SQL_PHASE2_CANDIDATES)
    for (const [label, sql] of [
      ["phase2-postgres-rls.sql", readFileSync(phase2Path, "utf8")],
      ["phase3-postgres-rls.sql (verbatim transcription)", SQL_PHASE3_VERBATIM],
      ["phase9-postgres-rls.sql", readFileSync(SQL_PHASE9, "utf8")],
    ] as Array<[string, string]>) {
      console.log(`Applying ${label} …`)
      await su.query(sql)
    }

    // ---- 4. Scoped-transaction helpers (app role) -----------------------------
    async function beginWith(gucs: Array<[string, string]>): Promise<void> {
      await app.query("BEGIN")
      for (const [name, value] of gucs) await app.query(`SELECT set_config($1, $2, true)`, [name, value])
    }
    async function countIn(table: string): Promise<number> {
      const r = await app.query(`SELECT COUNT(*)::int AS c FROM "${table}"`)
      return r.rows[0].c as number
    }
    async function suCount(table: string): Promise<number> {
      const r = await su.query(`SELECT COUNT(*)::int AS c FROM "${table}"`)
      return r.rows[0].c as number
    }

    // ---- 5. Section A: flags ----------------------------------------------------
    const allTables = [...EXTENDED_TABLES.map((t) => t.table), "PaymentWebhookEvent"]
    const flags = await su.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = ANY($1)`,
      [allTables],
    )
    const flagByName = new Map(flags.rows.map((r) => [r.relname, r] as const))
    section("A. RLS flags: extended family ENABLE-only; webhook log policy-free")
    assert(
      EXTENDED_TABLES.every((t) => flagByName.get(t.table)?.relrowsecurity && !flagByName.get(t.table)?.relforcerowsecurity),
      "all 23 extended tables: ENABLE ROW LEVEL SECURITY + FORCE deliberately WITHHELD",
    )
    assert(!flagByName.get("PaymentWebhookEvent")?.relrowsecurity, "PaymentWebhookEvent stays policy-free (documented)")
    const phase2Flags = await su.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = ANY($1)`,
      [["StudentProfile", "CounsellorProfile", "TenantMembership", "InstitutionSetting", "InstitutionModule", "TenantAuditLog"]],
    )
    assert(
      phase2Flags.rows.length === 6 && phase2Flags.rows.every((r) => r.relrowsecurity && r.relforcerowsecurity),
      "phase2/3 family applied first: 6 tables ENABLE + FORCE (regression)",
    )
    const fns = await su.query(`SELECT proname FROM pg_proc WHERE proname IN ('app_is_superadmin','app_tenant_matches','app_user_matches','app_tenant_or_superadmin')`)
    assert(fns.rows.length === 4, "policy helper functions present (phase2 + phase3 definitions)")
    const policies = await su.query(
      `SELECT COUNT(*)::int AS c FROM pg_policies WHERE policyname = 'tenant_isolation' AND tablename = ANY($1)`,
      [EXTENDED_TABLES.map((t) => t.table)],
    )
    assert(policies.rows[0].c === 23, "23 tenant_isolation policies exist on the extended family", `saw ${policies.rows[0].c}`)

    // ---- 6. Per-table matrix ------------------------------------------------------
    section("B. Per-table policy matrix (23 tables, raw SQL semantics)")
    for (const spec of EXTENDED_TABLES) {
      const expectedOwn = spec.expectedOwn ?? 1
      const expectedAll = spec.expectedAll ?? 2
      const rowA = ids[spec.table].A
      const rowB = ids[spec.table].B
      const tag = spec.table

      await beginWith([])
      const plain = await countIn(spec.table)
      // platform_jobs keeps a legacy-parity NULL-institution row that is
      // VISIBLE without any GUC — every other family is fully hidden.
      const expectedPlain = spec.expectedPlain ?? 0
      assert(plain === expectedPlain, `${tag}: exactly ${expectedPlain} row(s) visible without any GUC`, `saw ${plain}`)
      await app.query("COMMIT")

      await beginWith([["app.current_institution_id", instA]])
      const own = await countIn(spec.table)
      assert(own === expectedOwn, `${tag}: tenant A sees exactly its own scope (=${expectedOwn})`, `saw ${own}`)
      const updOwn = await app.query(`UPDATE "${spec.table}" SET "${spec.updateField}" = 'rls-probe' WHERE "id" = $1`, [rowA])
      assert(updOwn.rowCount === 1, `${tag}: own-row UPDATE succeeds`)
      const crossUpd = await app.query(`UPDATE "${spec.table}" SET "${spec.updateField}" = 'hacked' WHERE "id" = $1`, [rowB])
      await app.query("COMMIT")
      assert(
        crossUpd.rowCount === 0,
        `${tag}: cross-tenant UPDATE rejected (row invisible => 0 rows affected)`,
        `affected ${crossUpd.rowCount}`,
      )
      const bUnchanged = await su.query(`SELECT "${spec.updateField}" FROM "${spec.table}" WHERE "id" = $1`, [rowB])
      const hacked = String(bUnchanged.rows[0]?.[spec.updateField]) === "hacked"
      assert(!hacked, `${tag}: cross-tenant UPDATE did NOT touch institution B's row (superuser read-back)`)

      await beginWith([["app.current_institution_id", instA]])
      let crossCreateBlocked = false
      const target = spec.crossTarget === "C" ? instC : instB
      const dep = spec.crossTarget === "C" ? { planId: depA.planId, parentId: users.parA, studentId: users.studA } : depB
      const { columns, values } = spec.insert(target, "B", dep, "xcreate")
      try {
        await app.query(`INSERT INTO "${spec.table}" (${columns}) VALUES (${columns.split(",").map((_, i) => `$${i + 1}`).join(",")})`, values)
      } catch {
        crossCreateBlocked = true
        await app.query("COMMIT") // policy violation aborts the transaction — close it
      }
      if (!crossCreateBlocked) await app.query("COMMIT")
      assert(crossCreateBlocked, `${tag}: cross-tenant CREATE rejected (WITH CHECK)`)

      await beginWith([["app.platform_role", "super_admin"]])
      const all = await countIn(spec.table)
      await app.query("COMMIT")
      assert(all === expectedAll, `${tag}: super admin sees ALL ${expectedAll} rows`, `saw ${all}`)
    }

    // Tenant-B symmetry spot-checks
    section("B2. Tenant-B symmetry spot-checks")
    for (const table of ["InstitutionSubscription", "CRMLead", "ImportJob", "platform_jobs"]) {
      await beginWith([["app.current_institution_id", instB]])
      const seen = await countIn(table)
      await app.query("COMMIT")
      const expected = table === "platform_jobs" ? 2 : 1
      assert(seen === expected, `${table}: tenant B sees exactly its own scope (=${expected})`, `saw ${seen}`)
    }

    // ---- 7. Legacy parity + policy-free tables -------------------------------------
    section("C. Legacy parity (platform_jobs NULL rows) + policy-free tables")
    {
      await beginWith([])
      const plainJobs = await countIn("platform_jobs")
      assert(plainJobs === 1, "platform-level (NULL institution) job visible without any GUC", `saw ${plainJobs}`)
      const legacyWrite = await app.query(`UPDATE "platform_jobs" SET "lastError" = 'legacy tooling write' WHERE "id" = $1`, [jobNull])
      assert(legacyWrite.rowCount === 1, "legacy GUC-less write to a NULL-institution job row still works (phase3 parity)")
      await app.query("COMMIT")
      const webhook = await su.query(`SELECT COUNT(*)::int AS c FROM "PaymentWebhookEvent"`)
      const webhookPlain = await beginWith([]).then(() => countIn("PaymentWebhookEvent")).then(async (c) => {
        await app.query("COMMIT")
        return c
      })
      assert(webhook.rows[0].c === 2, "2 PaymentWebhookEvent rows seeded")
      assert(webhookPlain === 2, "PaymentWebhookEvent rows readable without any GUC (no policy by design)")
    }

    // ---- 8. Super Admin bypass -------------------------------------------------------
    section("D. Platform Super Admin bypass (the ONLY legit cross-tenant path)")
    {
      await beginWith([["app.platform_role", "super_admin"]])
      const ins = await app.query(`INSERT INTO "Payment" ("id","institutionId","provider","amountMinor") VALUES ($1,$2,'MANUAL',12345) RETURNING "id"`, [uid("pay"), instB])
      assert(!!ins.rows[0]?.id, "super admin CAN write another institution's billing row (explicit audited path)")
      const all = await countIn("Payment")
      await app.query("COMMIT")
      assert(all === 3, "super admin sees all 3 payment rows across tenants", `saw ${all}`)

      await beginWith([])
      const plain = await countIn("Payment")
      await app.query("COMMIT")
      assert(plain === 0, "plain transactions still see ZERO payment rows (no bypass without the GUC)")

      await beginWith([["app.platform_role", "super_admin"]])
      const leads = await countIn("CRMLead")
      await app.query("COMMIT")
      assert(leads === 2, "super admin sees CRM rows of BOTH institutions", `saw ${leads}`)
    }

    // ---- 9. Pool isolation --------------------------------------------------------------
    section("E1. Pool isolation — transaction-scoped GUC never leaks (same connection)")
    {
      await beginWith([["app.current_institution_id", instA]])
      const inside = await app.query(`SELECT current_setting('app.current_institution_id', true) AS v`)
      assert(inside.rows[0]?.v === instA, "inside the tenant transaction the GUC is set")
      await app.query("COMMIT")
      await beginWith([])
      const after = await app.query(`SELECT current_setting('app.current_institution_id', true) AS v`)
      assert(!after.rows[0]?.v || after.rows[0].v === "", "transaction-scoped GUC does NOT leak to the next transaction on the SAME pooled connection", `GUC=${JSON.stringify(after.rows[0]?.v)}`)
      const leaked = await countIn("CRMLead")
      await app.query("COMMIT")
      assert(leaked === 0, "plain queries after a tenant transaction still see zero tenant rows")
    }

    // ---- 10. Post-ENABLE re-verification + FORCE withheld ------------------------------
    section("G. Post-ENABLE re-verification of critical flows (FORCE still withheld)")
    {
      for (const table of ["InstitutionSubscription", "CRMLead", "ImportJob", "platform_jobs"]) {
        await beginWith([["app.current_institution_id", instA]])
        const own = await countIn(table)
        const rowB = table === "platform_jobs" ? ids[table].B : ids[table].B
        const cross = await app.query(`UPDATE "${table}" SET "${EXTENDED_TABLES.find((t) => t.table === table)!.updateField}" = 'x' WHERE "id" = $1`, [rowB])
        await app.query("COMMIT")
        await beginWith([["app.platform_role", "super_admin"]])
        const all = await countIn(table)
        await app.query("COMMIT")
        assert(own >= 1 && cross.rowCount === 0 && all >= 2, `[re-run] ${table}: tenant read OK / cross write rejected / platform bypass OK`)
      }
      const flags2 = await su.query<{ relforcerowsecurity: boolean }>(`SELECT relforcerowsecurity FROM pg_class WHERE relname = ANY($1)`, [EXTENDED_TABLES.map((t) => t.table)])
      assert(
        flags2.rows.length === 23 && flags2.rows.every((r) => !r.relforcerowsecurity),
        "FORCE ROW LEVEL SECURITY remains WITHHELD on the extended family (operator action)",
      )
    }

    // Tear down the Prisma-style app client while still inside the try scope
    // (it is declared inside this block); the embedded cluster cleanup follows
    // in the finally below.
    try {
      await app.end()
    } catch {}

  } finally {
    // ---- Teardown ----------------------------------------------------------
    try {
      await su.end()
    } catch {}
    await pg.dropDatabase(DB).catch(() => {})
    await pg.stop().catch(() => {})
    rmSync(WORK, { recursive: true, force: true })
  }

  console.log("\n" + "=".repeat(60))
  console.log(`PHASE 9 MINIMAL RLS VERIFICATION RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length) {
    console.log("Failures:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

main().catch((e) => {
  console.error("Minimal RLS verification crashed:", e)
  process.exit(1)
})
