-- ============================================================================
-- PHASE 4 — WHITE-LABEL ENGINE: PostgreSQL schema extension
-- ============================================================================
-- STATUS: PROVIDED, NOT AUTO-APPLIED to production. This is the reversible
-- companion of `prisma db push` used on the dev SQLite database.
--
-- WHAT IT DOES
--   Adds the ONLY new Phase 4 table: institution_domains (hostname →
--   institution routing + DNS ownership verification).
--
--   Branding, email templates and the public-site configuration deliberately
--   REUSE the existing institution_settings KV table (validated JSON blobs
--   under keys branding.theme / branding.text / branding.logo.* /
--   emailTemplates / publicSite) — no duplicate settings tables.
--
-- REVERSIBILITY
--   db/sql/phase4-postgres-down.sql reverses this file completely
--   (institution_settings keys are data rows — removed with the institution
--   by the existing cascade — and can also be pruned with the DELETE
--   statements at the bottom of the down file).
--
-- RLS NOTE
--   institution_domains is NOT a tenant-owned data table — it is platform
--   routing configuration that must be readable by the public resolver
--   (verified + active rows only). It is intentionally NOT covered by the
--   tenant RLS policies in phase2-postgres-rls.sql. RLS itself remains
--   DISABLED (unchanged Phase 3 posture; see the RLS section of the Phase 4
--   report).
-- ============================================================================

CREATE TABLE IF NOT EXISTS "institution_domains" (
    "id"                 TEXT NOT NULL PRIMARY KEY,
    "institutionId"      TEXT NOT NULL,
    "domain"             TEXT NOT NULL,
    "type"               TEXT NOT NULL DEFAULT 'CUSTOM',
    "isPrimary"          BOOLEAN NOT NULL DEFAULT false,
    "verificationToken"  TEXT NOT NULL,
    "verificationMethod" TEXT NOT NULL DEFAULT 'DNS_TXT',
    "verifiedAt"         DATETIME,
    "lastCheckedAt"      DATETIME,
    "lastError"          TEXT,
    "active"             BOOLEAN NOT NULL DEFAULT false,
    "createdAt"          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"          DATETIME NOT NULL,

    CONSTRAINT "institution_domains_institutionId_fkey"
        FOREIGN KEY ("institutionId") REFERENCES "institutions" ("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

-- Global hostname uniqueness = anti domain-takeover guarantee.
CREATE UNIQUE INDEX IF NOT EXISTS "institution_domains_domain_key"
    ON "institution_domains" ("domain");
CREATE UNIQUE INDEX IF NOT EXISTS "institution_domains_verificationToken_key"
    ON "institution_domains" ("verificationToken");

CREATE INDEX IF NOT EXISTS "institution_domains_institutionId_idx"
    ON "institution_domains" ("institutionId");
CREATE INDEX IF NOT EXISTS "institution_domains_active_idx"
    ON "institution_domains" ("active");
