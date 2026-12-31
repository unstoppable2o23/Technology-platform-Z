-- ============================================================================
-- Phase 9 — Commercial launch: onboarding pipeline, bulk import, password
-- recovery. Reversible migration (production PostgreSQL). Companions to the
-- Prisma models OnboardingProgress / ImportJob / PasswordResetToken.
-- Apply with psql or the Supabase SQL editor ONLY as part of the approved
-- Phase 9 deployment procedure. Idempotent: safe to re-run.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- password_reset_tokens — self-service password recovery
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
    "id"         TEXT        NOT NULL,
    "userId"     TEXT        NOT NULL,
    "tokenHash"  TEXT        NOT NULL,
    "expiresAt"  TIMESTAMP(3) NOT NULL,
    "usedAt"     TIMESTAMP(3),
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestIp"  TEXT,
    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_tokens_tokenHash_key"
    ON "password_reset_tokens"("tokenHash");
CREATE INDEX IF NOT EXISTS "password_reset_tokens_userId_idx"
    ON "password_reset_tokens"("userId");
CREATE INDEX IF NOT EXISTS "password_reset_tokens_expiresAt_idx"
    ON "password_reset_tokens"("expiresAt");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_tokens_userId_fkey'
    ) THEN
        ALTER TABLE "password_reset_tokens"
            ADD CONSTRAINT "password_reset_tokens_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- ImportJob — institution-scoped bulk import (students/counsellors/teachers/parents)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "ImportJob" (
    "id"             TEXT        NOT NULL,
    "institutionId"  TEXT        NOT NULL,
    "entityType"     TEXT        NOT NULL,
    "fileName"       TEXT        NOT NULL,
    "fileSize"       INTEGER,
    "format"         TEXT        NOT NULL,
    "columnMapping"  TEXT        NOT NULL DEFAULT '{}',
    "status"         TEXT        NOT NULL DEFAULT 'DRAFT',
    "totalRows"      INTEGER     NOT NULL DEFAULT 0,
    "validRows"      INTEGER     NOT NULL DEFAULT 0,
    "errorRows"      INTEGER     NOT NULL DEFAULT 0,
    "createdCount"   INTEGER     NOT NULL DEFAULT 0,
    "skippedCount"   INTEGER     NOT NULL DEFAULT 0,
    "errorReport"    TEXT,
    "dryRun"         BOOLEAN     NOT NULL DEFAULT false,
    "createdById"    TEXT,
    "startedAt"      TIMESTAMP(3),
    "finishedAt"     TIMESTAMP(3),
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ImportJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ImportJob_institutionId_createdAt_idx"
    ON "ImportJob"("institutionId", "createdAt");
CREATE INDEX IF NOT EXISTS "ImportJob_institutionId_entityType_status_idx"
    ON "ImportJob"("institutionId", "entityType", "status");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ImportJob_institutionId_fkey'
    ) THEN
        ALTER TABLE "ImportJob"
            ADD CONSTRAINT "ImportJob_institutionId_fkey"
            FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ImportJob_createdById_fkey'
    ) THEN
        ALTER TABLE "ImportJob"
            ADD CONSTRAINT "ImportJob_createdById_fkey"
            FOREIGN KEY ("createdById") REFERENCES "User"("id")
            ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- OnboardingProgress — automated institution onboarding pipeline
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "OnboardingProgress" (
    "id"             TEXT        NOT NULL,
    "institutionId"  TEXT        NOT NULL,
    "steps"          TEXT        NOT NULL DEFAULT '[]',
    "completedCount" INTEGER     NOT NULL DEFAULT 0,
    "isComplete"     BOOLEAN     NOT NULL DEFAULT false,
    "launchedAt"     TIMESTAMP(3),
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OnboardingProgress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OnboardingProgress_institutionId_key"
    ON "OnboardingProgress"("institutionId");
CREATE INDEX IF NOT EXISTS "OnboardingProgress_isComplete_idx"
    ON "OnboardingProgress"("isComplete");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'OnboardingProgress_institutionId_fkey'
    ) THEN
        ALTER TABLE "OnboardingProgress"
            ADD CONSTRAINT "OnboardingProgress_institutionId_fkey"
            FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- NOTE: RLS remains DISABLED (Phase 3/4/5/8 posture). Phase 9 extends the
-- policy family and rewires queries — see docs/phase9-rls-status.md.
-- FORCE ROW LEVEL SECURITY is applied only after every documented
-- prerequisite has been verified, with explicit owner approval.
