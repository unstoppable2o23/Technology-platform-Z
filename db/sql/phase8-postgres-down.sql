-- ============================================================================
-- Phase 8 rollback — remove the background job queue table.
-- Reverses db/sql/phase8-postgres-up.sql. Job history is intentionally lost
-- (the queue is operational state, not financial records of authority).
-- ============================================================================

DROP TABLE IF EXISTS "platform_jobs";
