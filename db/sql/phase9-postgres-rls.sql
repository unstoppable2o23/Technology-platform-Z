-- ============================================================================
-- PHASE 9 — PostgreSQL ROW-LEVEL SECURITY: extended policy family
-- ============================================================================
-- STATUS: PROVIDED + POLICY-SQL VERIFIED (scripts/p9/test-phase9-rls.ts on the
-- phase-9 branch; scripts/p9/verify-phase9-rls-minimal.ts runs standalone).
-- NOT APPLIED to production. Extends the phase2/phase3 policy family to every
-- tenant-owned table introduced by Phases 5 (billing), 6 (CRM), 8 (jobs) and
-- 9 (imports / onboarding). Supersedes NOTHING — phase2/phase3 files stay
-- authoritative for the six Phase 2 tables; apply this file AFTER them.
--
-- DESIGN (identical conventions to db/sql/phase3-postgres-rls.sql)
--   GUCs (all set with set_config(..., true) => transaction-scoped, pooling-safe)
--     app.platform_role          = 'super_admin'  (withPlatformTransaction)
--     app.current_institution_id = <institution>  (withTenantTransaction /
--                                                   withUserTransaction)
--     app.current_user_id        = <user id>      (withUserTransaction)
--
--   Every table below carries a NOT NULL "institutionId" EXCEPT
--   "platform_jobs" (nullable — see below). The single policy shape is
--     USING/WITH CHECK: app_is_superadmin() OR app_tenant_matches("institutionId")
--   where app_tenant_matches() (phase3) returns TRUE for NULL row tenants
--   (legacy parity — pre-tenancy rows stay readable/writable) and otherwise
--   compares the column to app.current_institution_id. For NOT NULL columns
--   that comparison IS the strict-equality policy required for billing/CRM/
--   Phase 9 rows; for platform_jobs the NULL branch expresses the documented
--   rule: institutionId NULL rows are platform-level and visible to every
--   connection (legacy parity), tenant rows only to their institution.
--
--   NO app.current_user_id OWN-ROW GRANTS on the tables in this file. Phase 3
--   adds user-scope grants exactly where the platform has user-owned rows
--   (StudentProfile, CounsellorProfile, TenantMembership). Everything here is
--   institution-owned business data (billing, CRM, jobs, imports, onboarding)
--   — access flows through tenant scope or the platform role only.
--
--   ENABLE (not FORCE): this file ENABLEs RLS on the new tables and
--   DELIBERATELY DOES NOT FORCE them. Under ENABLE, RLS applies to every
--   non-owner role (the verification harnesses connect as a dedicated
--   non-superuser `app` role, so the policies genuinely apply), while the
--   table owner — the role Prisma connects as on production Supabase — is
--   still exempt. Enabling FORCE would zero-row every query path that does
--   not yet run inside withTenantTransaction/withPlatformTransaction (the
--   WP-3b/3c rewiring is tracked, not done). FORCE ROW LEVEL SECURITY on
--   production is the FINAL operator action, gated on the prerequisite list
--   in docs/phase9-rls-status.md, using the commented block at the bottom of
--   this file.
--
-- PREREQUISITES CHECKLIST (all must be true before running this on Supabase)
--   1. db/sql/phase2-postgres-rls.sql and db/sql/phase3-postgres-rls.sql are
--      already applied (this file re-declares the shared helper functions
--      idempotently, but expects the Phase 2 tables to exist).
--   2. The phase9-postgres-up.sql / phase5 / phase6 / phase8 up-migrations
--      have created every table below.
--   3. Tenant-scoped job handlers receive the transaction-scoped GUC:
--      DONE (src/lib/jobs/runner.ts wraps institution-scoped jobs in a
--      tenant transaction — see the file header for the exact design and the
--      documented gaps).
--   4. WP-3b / WP-3c route rewiring (institution-scoped API routes through
--      the tenant/platform wrappers) is landed and regression-tested.
--   5. The extended suite passes against a staging PostgreSQL with this file
--      applied: npx tsx scripts/p9/test-phase9-rls.ts (embedded cluster)
--      plus the p8/p9 job and communications suites.
--   6. A pg_dump backup has been taken; db/sql/phase9-postgres-rls-down.sql
--      is the tested rollback.
--
-- TABLES COVERED (23 policies on 23 tables)
--   Phase 5 billing : InstitutionSubscription, SubscriptionHistory, Payment,
--                     Invoice, BillingProfile, SubscriptionNotification
--   Phase 6 CRM     : CRMLead, LeadActivity, AdmissionApplication,
--                     AdmissionApplicationEvent, AdmissionDocument,
--                     DocumentAccessLog, CounsellingAppointment,
--                     CounsellingSession, InstitutionTask, TaskComment,
--                     CommunicationRecord, ParentStudentLink,
--                     WorkflowDefinition, WorkflowExecution
--   Phase 8 jobs    : platform_jobs (@@map of PlatformJob)
--   Phase 9         : ImportJob, OnboardingProgress
--
-- TABLES DELIBERATELY NOT COVERED (and why)
--   PaymentWebhookEvent — has NO institutionId column: it is a platform-level
--     webhook replay/dedup log (unique (provider, eventId)). Rows are written
--     by the signature-verified webhook pipeline and read by Super Admin
--     reconciliation only; there is no tenant attribute to key a policy on.
--     Keeping it policy-free preserves webhook processing (which runs before
--     any tenant resolution). Access is governed at the API layer.
--   User, Institution, InstitutionDomain, InstitutionRole, SubscriptionPlan,
--     PasswordResetToken and the Phase 1 content tables — platform catalogue
--     and cross-tenant platform data: User emails are platform-unique
--     (login resolution must never be tenant-filtered), Institution is
--     resolved publicly by the white-label engine (src/lib/tenant/host.ts),
--     InstitutionDomain IS the public routing table, SubscriptionPlan is the
--     public commercial catalogue, PasswordResetToken is pre-authentication.
--     The verified Phase 2 family (StudentProfile, CounsellorProfile,
--     TenantMembership, InstitutionSetting, InstitutionModule,
--     TenantAuditLog) keeps its phase2/3 ENABLE+FORCE policies.
--
-- ROLLBACK: db/sql/phase9-postgres-rls-down.sql (and the commented block at
-- the bottom of this file).
-- ============================================================================

-- ---- Enable RLS on the extended tenant-owned family -------------------------
-- ENABLE only — see the FORCE operator block at the bottom of this file.

ALTER TABLE "InstitutionSubscription"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SubscriptionHistory"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment"                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invoice"                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BillingProfile"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SubscriptionNotification"    ENABLE ROW LEVEL SECURITY;

ALTER TABLE "CRMLead"                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeadActivity"                ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdmissionApplication"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdmissionApplicationEvent"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdmissionDocument"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentAccessLog"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellingAppointment"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellingSession"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionTask"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TaskComment"                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CommunicationRecord"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ParentStudentLink"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowDefinition"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowExecution"           ENABLE ROW LEVEL SECURITY;

ALTER TABLE "ImportJob"                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OnboardingProgress"          ENABLE ROW LEVEL SECURITY;

-- Phase 8 queue: physical table name is "platform_jobs" (Prisma @@map).
ALTER TABLE "platform_jobs"               ENABLE ROW LEVEL SECURITY;

-- ---- Policy helper functions ------------------------------------------------
-- Same definitions as db/sql/phase3-postgres-rls.sql (CREATE OR REPLACE =>
-- idempotent; this file is order-safe whether or not phase3 ran first).

CREATE OR REPLACE FUNCTION app_is_superadmin() RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(current_setting('app.platform_role', true) = 'super_admin', false);
$$;

-- A row's tenant matches the current transaction: platform-level rows
-- (NULL institution) are compatible with every connection (legacy parity).
-- For NOT NULL institution columns this is plain strict equality.
CREATE OR REPLACE FUNCTION app_tenant_matches(p_institution_id TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT p_institution_id IS NULL
      OR COALESCE(current_setting('app.current_institution_id', true) = p_institution_id, false);
$$;

-- ---- Policies: same-institution OR platform super admin ---------------------
-- All tables in this section have institutionId NOT NULL => strict equality.

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSubscription";
CREATE POLICY "tenant_isolation" ON "InstitutionSubscription"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "SubscriptionHistory";
CREATE POLICY "tenant_isolation" ON "SubscriptionHistory"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "Payment";
CREATE POLICY "tenant_isolation" ON "Payment"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "Invoice";
CREATE POLICY "tenant_isolation" ON "Invoice"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "BillingProfile";
CREATE POLICY "tenant_isolation" ON "BillingProfile"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "SubscriptionNotification";
CREATE POLICY "tenant_isolation" ON "SubscriptionNotification"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "CRMLead";
CREATE POLICY "tenant_isolation" ON "CRMLead"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "LeadActivity";
CREATE POLICY "tenant_isolation" ON "LeadActivity"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionApplication";
CREATE POLICY "tenant_isolation" ON "AdmissionApplication"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionApplicationEvent";
CREATE POLICY "tenant_isolation" ON "AdmissionApplicationEvent"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionDocument";
CREATE POLICY "tenant_isolation" ON "AdmissionDocument"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "DocumentAccessLog";
CREATE POLICY "tenant_isolation" ON "DocumentAccessLog"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellingAppointment";
CREATE POLICY "tenant_isolation" ON "CounsellingAppointment"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellingSession";
CREATE POLICY "tenant_isolation" ON "CounsellingSession"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionTask";
CREATE POLICY "tenant_isolation" ON "InstitutionTask"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "TaskComment";
CREATE POLICY "tenant_isolation" ON "TaskComment"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "CommunicationRecord";
CREATE POLICY "tenant_isolation" ON "CommunicationRecord"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "ParentStudentLink";
CREATE POLICY "tenant_isolation" ON "ParentStudentLink"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "WorkflowDefinition";
CREATE POLICY "tenant_isolation" ON "WorkflowDefinition"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "WorkflowExecution";
CREATE POLICY "tenant_isolation" ON "WorkflowExecution"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ---- Phase 9: imports + onboarding (strict equality) -------------------------

DROP POLICY IF EXISTS "tenant_isolation" ON "ImportJob";
CREATE POLICY "tenant_isolation" ON "ImportJob"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "OnboardingProgress";
CREATE POLICY "tenant_isolation" ON "OnboardingProgress"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ---- Phase 8: platform_jobs (nullable institutionId) -------------------------
-- institutionId NULL rows = platform-level jobs (billing sweep, maintenance):
-- visible to every connection (legacy parity rule from phase3) so GUC-less
-- platform tooling keeps working, and to the platform role explicitly.
-- institutionId set rows = tenant-scoped jobs: visible to their institution
-- (or the platform role). The job runner's queue bookkeeping runs inside
-- withPlatformJobTx (app.platform_role = 'super_admin') and the handler runs
-- inside a tenant transaction — see src/lib/jobs/runner.ts.

DROP POLICY IF EXISTS "tenant_isolation" ON "platform_jobs";
CREATE POLICY "tenant_isolation" ON "platform_jobs"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ============================================================================
-- OPERATOR ACTION (PRODUCTION ONLY, EXPLICITLY APPROVED — NOT part of apply):
-- FORCE ROW LEVEL SECURITY makes the policies bind the table owner as well
-- (required on Supabase where Prisma connects as the owning role). Run ONLY
-- after every prerequisite in docs/phase9-rls-status.md is verified:
--
--   ALTER TABLE "InstitutionSubscription"    FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "SubscriptionHistory"        FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "Payment"                    FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "Invoice"                    FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "BillingProfile"             FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "SubscriptionNotification"   FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "CRMLead"                    FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "LeadActivity"               FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "AdmissionApplication"       FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "AdmissionApplicationEvent"  FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "AdmissionDocument"          FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "DocumentAccessLog"          FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "CounsellingAppointment"     FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "CounsellingSession"         FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "InstitutionTask"            FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "TaskComment"                FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "CommunicationRecord"        FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "ParentStudentLink"          FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "WorkflowDefinition"         FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "WorkflowExecution"          FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "ImportJob"                  FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "OnboardingProgress"         FORCE ROW LEVEL SECURITY;
--   ALTER TABLE "platform_jobs"              FORCE ROW LEVEL SECURITY;
-- ============================================================================

-- ============================================================================
-- ROLLBACK (full) — also contained in db/sql/phase9-postgres-rls-down.sql
-- ============================================================================
-- DROP POLICY IF EXISTS "tenant_isolation" ON "platform_jobs";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "OnboardingProgress";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "ImportJob";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "WorkflowExecution";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "WorkflowDefinition";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "ParentStudentLink";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "CommunicationRecord";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "TaskComment";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionTask";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellingSession";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellingAppointment";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "DocumentAccessLog";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionDocument";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionApplicationEvent";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionApplication";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "LeadActivity";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "CRMLead";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "SubscriptionNotification";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "BillingProfile";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "Invoice";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "Payment";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "SubscriptionHistory";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSubscription";
-- ALTER TABLE "platform_jobs"              DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "OnboardingProgress"         DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "ImportJob"                  DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "WorkflowExecution"          DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "WorkflowDefinition"         DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "ParentStudentLink"          DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "CommunicationRecord"        DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "TaskComment"                DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "InstitutionTask"            DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "CounsellingSession"         DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "CounsellingAppointment"     DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "DocumentAccessLog"          DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "AdmissionDocument"          DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "AdmissionApplicationEvent"  DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "AdmissionApplication"       DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "LeadActivity"               DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "CRMLead"                    DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "SubscriptionNotification"   DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "BillingProfile"             DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "Invoice"                    DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "Payment"                    DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "SubscriptionHistory"        DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "InstitutionSubscription"    DISABLE ROW LEVEL SECURITY;
-- NOTE: app_is_superadmin() / app_tenant_matches() are SHARED with the phase3
-- policy family — the down file intentionally does NOT drop them (phase3's
-- six tables still use them). Dropping the functions is only safe together
-- with db/sql/phase3-postgres-rls.sql's rollback.
