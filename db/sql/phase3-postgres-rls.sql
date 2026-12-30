-- ============================================================================
-- PHASE 3 — PostgreSQL ROW-LEVEL SECURITY: corrected, complete policy set
-- ============================================================================
-- STATUS: PROVIDED + LOCALLY TESTED (scripts/test-phase3-rls.ts). NOT APPLIED
-- to production. Supersedes db/sql/phase2-postgres-rls.sql.
--
-- WHY A NEW SCRIPT (fixes over the Phase 2 draft)
--   1. PLATFORM-LEVEL ROWS: the Phase 2 policy compared
--      current_setting('app.current_institution_id') = "institutionId", which
--      evaluates to NULL (invisible) for legacy rows where "institutionId"
--      IS NULL. Every pre-tenant student / counsellor / membership row would
--      have vanished. This script treats NULL "institutionId" as
--      platform-level and keeps those rows readable/writable — matching the
--      guard-layer semantics of isSameTenant().
--   2. USER-OWNED ROWS: students must be able to read their own profile,
--      users must be able to list their own memberships, counsellors must
--      reach their own profile — regardless of tenant. The Phase 2 policy set
--      could not express this and would have broken student self-access.
--      This script adds the `app.current_user_id` GUC and user-scoped
--      policies (set via withUserTransaction()).
--   3. AUDIT WRITES: TenantAuditLog INSERTs now also succeed inside a
--      transaction scoped to the affected institution (institution
--      registration writes its own audit entry).
--
-- GUCs (all set with set_config(..., true) => transaction-scoped, pooling-safe)
--   app.platform_role          = 'super_admin'  (withPlatformTransaction)
--   app.current_institution_id = <institution>  (withTenantTransaction / withUserTransaction)
--   app.current_user_id        = <user id>      (withUserTransaction)
--
-- ENABLEMENT PRECONDITIONS (all must be true before running this on Supabase)
--   1. The /api/super-admin/* surface runs inside withPlatformTransaction()
--      — DONE in Phase 3 (every super-admin route + audit write).
--   2. /api/institutions/register runs its membership + audit writes inside
--      withTenantTransaction(newInstitutionId) — DONE in Phase 3.
--   3. Every user-facing route that reads/writes StudentProfile /
--      CounsellorProfile / TenantMembership runs inside withUserTransaction()
--      — REMAINING WORK, tracked in docs/PHASE3_IMPLEMENTATION.md §RLS.
--      Until this is complete, DO NOT apply this script: FORCE ROW LEVEL
--      SECURITY would break user-facing workflows (the guard layer remains
--      the enforced isolation meanwhile).
--   4. Full regression suites pass against a staging PostgreSQL with the
--      script applied (test:tenancy, test:tenancy:e2e, test:phase3,
--      test:profile, all-tools E2E).
--   5. A pg_dump backup has been taken.
--
-- ROLLBACK: the DROP/DISABLE block at the bottom of this file (and in
-- db/sql/phase2-postgres-down.sql).
-- ============================================================================

-- ---- Enable + FORCE RLS on tenant-owned tables ------------------------------
-- FORCE makes the policies apply to the table owner too (required on Supabase
-- where Prisma connects as the owning role that would otherwise bypass RLS).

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

-- A row's tenant matches the current transaction: platform-level rows
-- (NULL institution) are compatible with every connection (legacy parity).
CREATE OR REPLACE FUNCTION app_tenant_matches(p_institution_id TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT p_institution_id IS NULL
      OR COALESCE(current_setting('app.current_institution_id', true) = p_institution_id, false);
$$;

-- A user-owned row belongs to the current transaction's user.
CREATE OR REPLACE FUNCTION app_user_matches(p_user_id TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(current_setting('app.current_user_id', true) = p_user_id, false);
$$;

-- ---- StudentProfile -----------------------------------------------------------
-- Read/write: platform rows, own profile (user scope), or own tenant.

DROP POLICY IF EXISTS "tenant_isolation" ON "StudentProfile";
CREATE POLICY "tenant_isolation" ON "StudentProfile"
  FOR ALL
  USING (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"));

-- ---- CounsellorProfile ----------------------------------------------------------
-- Same shape as StudentProfile.

DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellorProfile";
CREATE POLICY "tenant_isolation" ON "CounsellorProfile"
  FOR ALL
  USING (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"));

-- ---- TenantMembership -----------------------------------------------------------
-- Read: platform rows, OWN memberships (user scope — /api/institutions/me,
-- switch, guards, permission resolution), or memberships of the active tenant.
-- Write: super admin, own memberships (user scope), or within the active
-- tenant. Institution registration writes inside
-- withTenantTransaction(newInstitutionId) and therefore passes WITH CHECK.

DROP POLICY IF EXISTS "tenant_isolation" ON "TenantMembership";
CREATE POLICY "tenant_isolation" ON "TenantMembership"
  FOR ALL
  USING (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_user_matches("userId") OR app_tenant_matches("institutionId"));

-- ---- InstitutionSetting ----------------------------------------------------------
-- Tenant-scoped configuration; no user-owned rows. Platform GUC for the
-- Super Admin settings API.

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSetting";
CREATE POLICY "tenant_isolation" ON "InstitutionSetting"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ---- InstitutionModule ------------------------------------------------------------
-- Tenant-scoped module toggles; no user-owned rows.

DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionModule";
CREATE POLICY "tenant_isolation" ON "InstitutionModule"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ---- TenantAuditLog ----------------------------------------------------------------
-- Read: super admin or the affected institution (institution detail Activity
-- tab). Write: super admin or a transaction scoped to the institution.

DROP POLICY IF EXISTS "tenant_isolation" ON "TenantAuditLog";
CREATE POLICY "tenant_isolation" ON "TenantAuditLog"
  FOR ALL
  USING (app_is_superadmin() OR app_tenant_matches("institutionId"))
  WITH CHECK (app_is_superadmin() OR app_tenant_matches("institutionId"));

-- ============================================================================
-- ROLLBACK (full)
-- ============================================================================
-- DROP POLICY IF EXISTS "tenant_isolation" ON "TenantAuditLog";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionModule";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSetting";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "TenantMembership";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellorProfile";
-- DROP POLICY IF EXISTS "tenant_isolation" ON "StudentProfile";
-- ALTER TABLE "TenantAuditLog"     DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "InstitutionModule"  DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "InstitutionSetting" DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "TenantMembership"   DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "CounsellorProfile"  DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE "StudentProfile"     DISABLE ROW LEVEL SECURITY;
-- DROP FUNCTION IF EXISTS app_is_superadmin();
-- DROP FUNCTION IF EXISTS app_tenant_matches(TEXT);
-- DROP FUNCTION IF EXISTS app_user_matches(TEXT);
