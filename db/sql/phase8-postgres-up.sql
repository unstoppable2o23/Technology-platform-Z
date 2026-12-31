-- ============================================================================
-- Phase 8 — Enterprise production readiness: persistent background job queue
-- Reversible migration (production PostgreSQL). Companion to the Prisma model
-- PlatformJob (@@map("platform_jobs")). Apply with psql or the Supabase SQL
-- editor ONLY as part of the approved Phase 8 deployment procedure.
-- Idempotent: safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS "platform_jobs" (
    "id"             TEXT        NOT NULL,
    "name"           TEXT        NOT NULL,
    "institutionId"  TEXT,
    "status"         TEXT        NOT NULL DEFAULT 'PENDING',
    "payload"        TEXT        NOT NULL DEFAULT '{}',
    "idempotencyKey" TEXT,
    "attempts"       INTEGER     NOT NULL DEFAULT 0,
    "maxAttempts"    INTEGER     NOT NULL DEFAULT 3,
    "runAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt"      TIMESTAMP(3),
    "finishedAt"     TIMESTAMP(3),
    "lastError"      TEXT,
    "result"         TEXT,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3) NOT NULL,
    CONSTRAINT "platform_jobs_pkey" PRIMARY KEY ("id")
);

-- Dedup: a repeated enqueue with the same (name, idempotencyKey) is rejected.
CREATE UNIQUE INDEX IF NOT EXISTS "platform_jobs_name_idempotencyKey_key"
    ON "platform_jobs"("name", "idempotencyKey");
-- Runner claim query: due jobs, oldest first.
CREATE INDEX IF NOT EXISTS "platform_jobs_status_runAt_idx"
    ON "platform_jobs"("status", "runAt");
-- Tenant health / per-institution job inspection.
CREATE INDEX IF NOT EXISTS "platform_jobs_institutionId_name_status_idx"
    ON "platform_jobs"("institutionId", "name", "status");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'platform_jobs_institutionId_fkey'
    ) THEN
        ALTER TABLE "platform_jobs"
            ADD CONSTRAINT "platform_jobs_institutionId_fkey"
            FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- NOTE: RLS remains DISABLED in this phase (unchanged Phase 3/4/5 posture).
-- platform_jobs is a platform-level table; when the RLS rollout is approved,
-- tenant-scoped job inspection should be covered by the same policy family.
