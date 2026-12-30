-- ============================================================================
-- PHASE 2 — PostgreSQL ROW-LEVEL SECURITY: tenant isolation policies
-- ============================================================================
-- STATUS: PROVIDED, NOT AUTO-APPLIED. Read the "When to apply" section below
-- before running anything. This file is the Phase 2 deliverable for the
-- "evaluate Row Level Security" requirement of STEP 3.
--
-- DESIGN
--   Two GUCs drive the policies:
--     app.current_institution_id  — set per transaction by the application
--                                   (src/lib/tenant/client.ts ->
--                                   withTenantTransaction()) via
--                                   set_config('app.current_institution_id',
--                                   $institutionId, true)  (local=true =>
--                                   transaction-scoped, pooling-safe).
--     app.platform_role           — set to 'super_admin' by the platform
--                                   operations wrapper so Super Admin APIs
--                                   can cross tenants legitimately.
--
--   Every tenant-owned table gets ONE policy:
--     institution_id = app.current_institution_id  OR  platform super admin.
--
--   FORCE ROW LEVEL SECURITY makes the policies apply even to the table owner
--   (required on Supabase, where Prisma connects as the owning `postgres`
--   role that would otherwise bypass RLS).
--
-- WHY IT IS NOT APPLIED IN PHASE 2
--   RLS only pays off when every tenant-scoped query runs inside
--   withTenantTransaction(). Phase 2 enforces isolation at the guard layer
--   (src/lib/tenant/guard.ts) at every choke point and ships the transaction
--   helper; rewiring the remaining existing queries into the wrapper is the
--   Phase 3 hardening task. Enabling FORCE RLS before that rewiring would
--   return zero rows for queries that do not set the GUC — i.e. it would
--   break the existing app. The guard layer + automated cross-tenant test
--   suite (scripts/test-phase2-tenancy.ts) are the enforced Phase 2
--   isolation; this script upgrades isolation to the database layer.
--
-- WHEN TO APPLY (Phase 3 hardening, with explicit approval)
--   1. All tenant-scoped queries route through withTenantTransaction().
--   2. Cross-tenant test suite passes.
--   3. Backup taken. Then run this file once on Supabase.
-- ============================================================================

-- ---- Enable + force RLS on tenant-owned tables ----------------------------

ALTER TABLE "StudentProfile"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudentProfile"      FORCE ROW LEVEL SECURITY;
ALTER TABLE "CounsellorProfile"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellorProfile"   FORCE ROW LEVEL SECURITY;
ALTER TABLE "TenantMembership"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantMembership"    FORCE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionSetting"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionSetting"  FORCE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionModule"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionModule"  FORCE ROW LEVEL SECURITY;
ALTER TABLE "TenantAuditLog"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantAuditLog"     FORCE ROW LEVEL SECURITY;

-- ---- Policies: same-institution OR platform super admin -------------------

CREATE OR REPLACE FUNCTION app_tenant_or_superadmin(p_institution_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    current_setting('app.platform_role', true) = 'super_admin',
    false
  ) OR (
    current_setting('app.current_institution_id', true) = p_institution_id
  );
$$;

DROP POLICY IF EXISTS "tenant_isolation" ON "StudentProfile";
CREATE POLICY "tenant_isolation" ON "StudentProfile"
  FOR ALL
  USING (app_tenant_or_superadmin("institutionId"))
  WITH CHECK (app_tenant_or_superadmin("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellorProfile";
CREATE POLICY "tenant_isolation" ON "CounsellorProfile"
  FOR ALL
  USING (app_tenant_or_superadmin("institutionId"))
  WITH CHECK (app_tenant_or_superadmin("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "TenantMembership";
CREATE POLICY "tenant_isolation" ON "TenantMembership"
  FOR ALL
  USING (app_tenant_or_superadmin("institutionId"))
  WITH CHECK (app_tenant_or_superadmin("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSetting";
CREATE POLICY "tenant_isolation" ON "InstitutionSetting"
  FOR ALL
  USING (app_tenant_or_superadmin("institutionId"))
  WITH CHECK (app_tenant_or_superadmin("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionModule";
CREATE POLICY "tenant_isolation" ON "InstitutionModule"
  FOR ALL
  USING (app_tenant_or_superadmin("institutionId"))
  WITH CHECK (app_tenant_or_superadmin("institutionId"));

DROP POLICY IF EXISTS "tenant_isolation" ON "TenantAuditLog";
CREATE POLICY "tenant_isolation" ON "TenantAuditLog"
  FOR ALL
  USING (app_tenant_or_superadmin("institutionId"))
  WITH CHECK (app_tenant_or_superadmin("institutionId"));

-- ---- Rollback (also contained in phase2-postgres-down.sql) ----------------
--
--   DROP POLICY IF EXISTS "tenant_isolation" ON "TenantMembership";
--   DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSetting";
--   DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionModule";
--   DROP POLICY IF EXISTS "tenant_isolation" ON "TenantAuditLog";
--   DROP POLICY IF EXISTS "tenant_isolation" ON "StudentProfile";
--   DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellorProfile";
--   ALTER TABLE "StudentProfile"      DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE "CounsellorProfile"   DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE "TenantMembership"    DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE "InstitutionSetting"  DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE "InstitutionModule"   DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE "TenantAuditLog"     DISABLE ROW LEVEL SECURITY;
