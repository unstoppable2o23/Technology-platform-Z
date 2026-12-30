-- ============================================================================
-- PHASE 4 — WHITE-LABEL ENGINE: PostgreSQL REVERSAL of phase4-postgres-up.sql
-- ============================================================================
-- Reverts every change made by the Phase 4 up script:
--   1. Drops the institution_domains table (and its indexes — implicit).
--   2. Optionally prunes the Phase 4 white-label keys from
--      institution_settings (data-only rollback; the table itself stays).
--
-- The Phase 2/3 tables are untouched.
-- ============================================================================

DROP TABLE IF EXISTS "institution_domains";

-- Data-only rollback of Phase 4 settings blobs (branding / email templates /
-- public site). Safe to run when institutions should fall back to default
-- EduCompass branding.
DELETE FROM "institution_settings"
WHERE "key" IN (
    'branding.theme',
    'branding.text',
    'branding.logo.main',
    'branding.logo.dark',
    'branding.logo.login',
    'branding.favicon',
    'emailTemplates',
    'publicSite'
);
