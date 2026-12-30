-- ============================================================================
-- PHASE 2 — MULTI-TENANT FOUNDATION: PostgreSQL schema changes (REVERSE)
-- ============================================================================
-- Exact reversal of db/sql/phase2-postgres-up.sql.
--
-- SAFE TO RUN ONLY IF:
--   * the RLS script (phase2-postgres-rls.sql) was applied — run its DROP
--     section first (included below);
--   * no production data you want to keep lives in the tenant tables.
-- Institutions and memberships are DELETED here; StudentProfile /
-- CounsellorProfile / User tenant columns are dropped back to the Phase 1
-- shape. Run a backup first.
-- ============================================================================

BEGIN;

-- Drop RLS artifacts if they exist (idempotent)
DROP POLICY IF EXISTS "tenant_isolation" ON "TenantMembership";
DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionSetting";
DROP POLICY IF EXISTS "tenant_isolation" ON "InstitutionModule";
DROP POLICY IF EXISTS "tenant_isolation" ON "TenantAuditLog";
DROP POLICY IF EXISTS "tenant_isolation" ON "StudentProfile";
DROP POLICY IF EXISTS "tenant_isolation" ON "CounsellorProfile";
ALTER TABLE "TenantMembership"      DISABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionSetting"    DISABLE ROW LEVEL SECURITY;
ALTER TABLE "InstitutionModule"     DISABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantAuditLog"       DISABLE ROW LEVEL SECURITY;
ALTER TABLE "StudentProfile"       DISABLE ROW LEVEL SECURITY;
ALTER TABLE "CounsellorProfile"    DISABLE ROW LEVEL SECURITY;

-- Remove tenant tables (cascades their indexes and FKs)
DROP TABLE IF EXISTS "TenantAuditLog"     CASCADE;
DROP TABLE IF EXISTS "InstitutionModule"  CASCADE;
DROP TABLE IF EXISTS "InstitutionSetting" CASCADE;
DROP TABLE IF EXISTS "TenantMembership"   CASCADE;
DROP TABLE IF EXISTS "InstitutionRole"    CASCADE;
DROP TABLE IF EXISTS "Institution"        CASCADE;

-- Remove tenant discriminator columns + FKs
ALTER TABLE "StudentProfile"    DROP CONSTRAINT IF EXISTS "StudentProfile_institutionId_fkey";
DROP INDEX IF EXISTS "StudentProfile_institutionId_idx";
ALTER TABLE "StudentProfile"    DROP COLUMN IF EXISTS "institutionId";

ALTER TABLE "CounsellorProfile" DROP CONSTRAINT IF EXISTS "CounsellorProfile_institutionId_fkey";
DROP INDEX IF EXISTS "CounsellorProfile_institutionId_idx";
ALTER TABLE "CounsellorProfile" DROP COLUMN IF EXISTS "institutionId";

ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_activeInstitutionId_fkey";
DROP INDEX IF EXISTS "User_activeInstitutionId_idx";
ALTER TABLE "User" DROP COLUMN IF EXISTS "activeInstitutionId";
ALTER TABLE "User" DROP COLUMN IF EXISTS "isSuperAdmin";

COMMIT;
