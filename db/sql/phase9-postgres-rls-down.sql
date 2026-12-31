-- ============================================================================
-- PHASE 9 — RLS policy family rollback.
-- Reverses db/sql/phase9-postgres-rls.sql (drops the 24 tenant_isolation
-- policies and DISABLEs RLS on the extended tenant-owned family).
-- Follows the phase2-postgres-down.sql convention.
--
-- NOTE: the helper functions app_is_superadmin() / app_tenant_matches() are
-- deliberately NOT dropped here — they are shared with the phase3 policy
-- family (StudentProfile / CounsellorProfile / TenantMembership /
-- InstitutionSetting / InstitutionModule / TenantAuditLog) and only become
-- droppable together with db/sql/phase3-postgres-rls.sql's rollback.
-- ============================================================================

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSubscription";
DROP POLICY IF EXISTS "tenant_isolation" ON "SubscriptionHistory";
DROP POLICY IF EXISTS "tenant_isolation" ON "Payment";
DROP POLICY IF EXISTS "tenant_isolation" ON "Invoice";
DROP POLICY IF EXISTS "tenant_isolation" ON "BillingProfile";
DROP POLICY IF EXISTS "tenant_isolation" ON "SubscriptionNotification";

DROP POLICY IF EXISTS "tenant_isolation" ON "CRMLead";
DROP POLICY IF EXISTS "tenant_isolation" ON "LeadActivity";
DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionApplication";
DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionApplicationEvent";
DROP POLICY IF EXISTS "tenant_isolation" ON "AdmissionDocument";
DROP POLICY IF EXISTS "tenant_isolation" ON "DocumentAccessLog";
DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellingAppointment";
DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellingSession";
DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionTask";
DROP POLICY IF EXISTS "tenant_isolation" ON "TaskComment";
DROP POLICY IF EXISTS "tenant_isolation" ON "CommunicationRecord";
DROP POLICY IF EXISTS "tenant_isolation" ON "ParentStudentLink";
DROP POLICY IF EXISTS "tenant_isolation" ON "WorkflowDefinition";
DROP POLICY IF EXISTS "tenant_isolation" ON "WorkflowExecution";

DROP POLICY IF EXISTS "tenant_isolation" ON "ImportJob";
DROP POLICY IF EXISTS "tenant_isolation" ON "OnboardingProgress";

DROP POLICY IF EXISTS "tenant_isolation" ON "platform_jobs";

ALTER TABLE "InstitutionSubscription"    DISABLE ROW LEVEL SECURITY;
ALTER TABLE "SubscriptionHistory"        DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment"                    DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Invoice"                    DISABLE ROW LEVEL SECURITY;
ALTER TABLE "BillingProfile"             DISABLE ROW LEVEL SECURITY;
ALTER TABLE "SubscriptionNotification"   DISABLE ROW LEVEL SECURITY;

ALTER TABLE "CRMLead"                    DISABLE ROW LEVEL SECURITY;
ALTER TABLE "LeadActivity"               DISABLE ROW LEVEL SECURITY;
ALTER TABLE "AdmissionApplication"       DISABLE ROW LEVEL SECURITY;
ALTER TABLE "AdmissionApplicationEvent"  DISABLE ROW LEVEL SECURITY;
ALTER TABLE "AdmissionDocument"          DISABLE ROW LEVEL SECURITY;
ALTER TABLE "DocumentAccessLog"          DISABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellingAppointment"     DISABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellingSession"         DISABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionTask"            DISABLE ROW LEVEL SECURITY;
ALTER TABLE "TaskComment"                DISABLE ROW LEVEL SECURITY;
ALTER TABLE "CommunicationRecord"        DISABLE ROW LEVEL SECURITY;
ALTER TABLE "ParentStudentLink"          DISABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowDefinition"         DISABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowExecution"          DISABLE ROW LEVEL SECURITY;

ALTER TABLE "ImportJob"                  DISABLE ROW LEVEL SECURITY;
ALTER TABLE "OnboardingProgress"         DISABLE ROW LEVEL SECURITY;

ALTER TABLE "platform_jobs"              DISABLE ROW LEVEL SECURITY;
