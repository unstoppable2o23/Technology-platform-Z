-- ============================================================================
-- Phase 9 rollback — remove onboarding pipeline, bulk import and password
-- recovery tables. Reverses db/sql/phase9-postgres-up.sql.
-- ============================================================================

DROP TABLE IF EXISTS "OnboardingProgress";
DROP TABLE IF EXISTS "ImportJob";
DROP TABLE IF EXISTS "password_reset_tokens";
