-- ============================================================================
-- PHASE 2 — MULTI-TENANT FOUNDATION: PostgreSQL schema changes (FORWARD)
-- ============================================================================
-- Target: production Supabase PostgreSQL (SQLite development uses
-- `prisma db push`, which produces the same structure).
--
-- This script is ADDITIVE ONLY:
--   * 6 new tables (Institution, InstitutionRole, TenantMembership,
--     InstitutionSetting, InstitutionModule, TenantAuditLog)
--   * 3 new nullable columns (User.isSuperAdmin, User.activeInstitutionId,
--     StudentProfile.institutionId, CounsellorProfile.institutionId)
--   * new indexes + FKs
--
-- No column, table or data is dropped or modified. Existing records are
-- untouched (institution columns remain NULL until the operator runs the
-- backfill: scripts/phase2-backfill-tenants.ts).
--
-- Applying on Supabase:
--   1. Take a backup FIRST (see docs/PHASE2_IMPLEMENTATION.md §7).
--   2. Review, then run this file in the Supabase SQL editor (or
--      `psql "$DATABASE_URL" -f db/sql/phase2-postgres-up.sql`).
--   3. `prisma db push` on the Vercel build would apply the same schema, so
--      running this script manually is OPTIONAL — it exists for operators who
--      want explicit, reviewable SQL instead of push automation.
-- ============================================================================

BEGIN;

-- ---- New columns (all nullable — zero impact on existing rows) -----------

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "activeInstitutionId" TEXT;

COMMENT ON COLUMN "User"."isSuperAdmin" IS
  'Platform Super Admin flag — NEVER set automatically; explicit promotion only (scripts/promote-super-admin.ts).';
COMMENT ON COLUMN "User"."activeInstitutionId" IS
  'Active tenant context pointer; validated fresh against TenantMembership on every request.';

ALTER TABLE "StudentProfile" ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
ALTER TABLE "CounsellorProfile" ADD COLUMN IF NOT EXISTS "institutionId" TEXT;

-- ---- Tenant tables --------------------------------------------------------

CREATE TABLE IF NOT EXISTS "Institution" (
  "id"            TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "code"          TEXT NOT NULL,
  "name"          TEXT NOT NULL,
  "type"          TEXT NOT NULL,
  "email"         TEXT,
  "contactPerson" TEXT,
  "phone"         TEXT,
  "address"       TEXT,
  "website"       TEXT,
  "logoUrl"       TEXT,
  "status"        TEXT NOT NULL DEFAULT 'PENDING',
  "statusNote"    TEXT,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Institution_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Institution_code_key" ON "Institution"("code");
CREATE INDEX IF NOT EXISTS "Institution_status_idx" ON "Institution"("status");

CREATE TABLE IF NOT EXISTS "InstitutionRole" (
  "id"                 TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "roleKey"            TEXT NOT NULL,
  "label"              TEXT NOT NULL,
  "description"        TEXT,
  "defaultPermissions" TEXT NOT NULL DEFAULT '[]',
  "isSystem"           BOOLEAN NOT NULL DEFAULT true,
  "sortOrder"          INTEGER NOT NULL DEFAULT 0,
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InstitutionRole_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "InstitutionRole_roleKey_key" ON "InstitutionRole"("roleKey");

CREATE TABLE IF NOT EXISTS "TenantMembership" (
  "id"            TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "userId"        TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "roleKey"       TEXT NOT NULL,
  "status"        TEXT NOT NULL DEFAULT 'PENDING',
  "permissions"   TEXT NOT NULL DEFAULT '{}',
  "isDefault"     BOOLEAN NOT NULL DEFAULT false,
  "invitedBy"     TEXT,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantMembership_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TenantMembership_userId_institutionId_key"
  ON "TenantMembership"("userId", "institutionId");
CREATE INDEX IF NOT EXISTS "TenantMembership_institutionId_roleKey_idx"
  ON "TenantMembership"("institutionId", "roleKey");
CREATE INDEX IF NOT EXISTS "TenantMembership_userId_status_idx"
  ON "TenantMembership"("userId", "status");

ALTER TABLE "TenantMembership"
  ADD CONSTRAINT "TenantMembership_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantMembership"
  ADD CONSTRAINT "TenantMembership_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantMembership"
  ADD CONSTRAINT "TenantMembership_invitedBy_fkey"
    FOREIGN KEY ("invitedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "InstitutionSetting" (
  "id"            TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "institutionId" TEXT NOT NULL,
  "key"           TEXT NOT NULL,
  "value"         TEXT NOT NULL DEFAULT '',
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InstitutionSetting_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "InstitutionSetting_institutionId_key_key"
  ON "InstitutionSetting"("institutionId", "key");
ALTER TABLE "InstitutionSetting"
  ADD CONSTRAINT "InstitutionSetting_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "InstitutionModule" (
  "id"            TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "institutionId" TEXT NOT NULL,
  "moduleKey"     TEXT NOT NULL,
  "enabled"       BOOLEAN NOT NULL DEFAULT true,
  "config"        TEXT NOT NULL DEFAULT '{}',
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InstitutionModule_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "InstitutionModule_institutionId_moduleKey_key"
  ON "InstitutionModule"("institutionId", "moduleKey");
ALTER TABLE "InstitutionModule"
  ADD CONSTRAINT "InstitutionModule_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "TenantAuditLog" (
  "id"            TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "institutionId" TEXT NOT NULL,
  "actorUserId"   TEXT,
  "action"        TEXT NOT NULL,
  "entityType"    TEXT,
  "entityId"      TEXT,
  "oldValue"      TEXT,
  "newValue"      TEXT,
  "ip"            TEXT,
  "userAgent"     TEXT,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantAuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "TenantAuditLog_institutionId_createdAt_idx"
  ON "TenantAuditLog"("institutionId", "createdAt");
CREATE INDEX IF NOT EXISTS "TenantAuditLog_action_idx" ON "TenantAuditLog"("action");
ALTER TABLE "TenantAuditLog"
  ADD CONSTRAINT "TenantAuditLog_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantAuditLog"
  ADD CONSTRAINT "TenantAuditLog_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---- Tenant discriminators: FKs + indexes --------------------------------

ALTER TABLE "StudentProfile"
  ADD CONSTRAINT "StudentProfile_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "StudentProfile_institutionId_idx" ON "StudentProfile"("institutionId");

ALTER TABLE "CounsellorProfile"
  ADD CONSTRAINT "CounsellorProfile_institutionId_fkey"
    FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "CounsellorProfile_institutionId_idx" ON "CounsellorProfile"("institutionId");

ALTER TABLE "User"
  ADD CONSTRAINT "User_activeInstitutionId_fkey"
    FOREIGN KEY ("activeInstitutionId") REFERENCES "Institution"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "User_activeInstitutionId_idx" ON "User"("activeInstitutionId");

COMMIT;

-- NOTE on Prisma-side ids: `prisma db push` creates cuid() defaults in the
-- application layer; the DEFAULT gen_random_uuid() here only covers direct
-- SQL inserts so nothing can ever violate NOT NULL outside the app.
