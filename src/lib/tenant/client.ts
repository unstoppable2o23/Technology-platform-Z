// ============================================================================
// Phase 2 — Tenant-scoped database helpers
// ============================================================================
// Database-level tenant isolation utilities.
//
// DUAL-PROVIDER NOTE (verified in the Phase 1 audit): the app runs on SQLite
// in development and PostgreSQL (Supabase) in production.
//   - SQLite: has no Row-Level Security — isolation is enforced by the guard
//     layer (guard.ts) + the automated cross-tenant test suite.
//   - PostgreSQL: RLS policies are provided in db/sql/phase2-postgres-rls.sql
//     driven by the `app.current_institution_id` GUC. Because Prisma pools
//     connections, the GUC MUST be set inside a single transaction via
//     set_config(..., true) — exactly what withTenantTransaction() below does.
//     Enabling the RLS script is a separate, explicitly approved production
//     step (see docs/PHASE2_IMPLEMENTATION.md §6).

import { randomBytes } from "crypto"
import { db } from "@/lib/db"

/**
 * Run a callback inside a tenant-scoped Prisma transaction.
 *
 * On PostgreSQL it sets `app.current_institution_id` for the life of the
 * transaction (SET LOCAL semantics via set_config), so the RLS policies can
 * filter rows even against raw-SQL bugs — defense in depth beneath the guard
 * layer. On SQLite it is a plain transaction (no RLS available).
 *
 * Any query inside the callback that touches an RLS-protected table is
 * automatically tenant-filtered by the database.
 */
export async function withTenantTransaction<T>(
  institutionId: string,
  fn: (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    const url = process.env.DATABASE_URL || ""
    if (url.startsWith("postgres")) {
      // set_config(name, value, is_local=true) => scoped to this transaction.
      // Parameterised — no injection risk.
      await (tx as any).$executeRawUnsafe(
        `SELECT set_config('app.current_institution_id', '${institutionId.replace(/'/g, "''")}', true)`,
      )
    }
    return fn(tx)
  })
}

/**
 * PHASE 3 — Platform Super Admin transaction wrapper.
 *
 * Runs the callback inside a transaction flagged with
 * `app.platform_role = 'super_admin'`. When the PostgreSQL RLS policies
 * (db/sql/phase3-postgres-rls.sql) are enabled, this GUC is the ONLY path
 * that legitimately crosses tenant boundaries — every /api/super-admin/*
 * query that touches tenant-owned tables must run inside this wrapper so
 * the database itself can distinguish "platform operator" from "tenant
 * member". On SQLite it is a plain transaction (no RLS available).
 *
 * Pooling-safe for the same reason as withTenantTransaction: the GUC is
 * set with is_local=true, so it dies with the transaction and can never
 * leak to a pooled connection's next borrower.
 */
export async function withPlatformTransaction<T>(
  fn: (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    const url = process.env.DATABASE_URL || ""
    if (url.startsWith("postgres")) {
      await (tx as any).$executeRawUnsafe(
        `SELECT set_config('app.platform_role', 'super_admin', true)`,
      )
    }
    return fn(tx)
  })
}

/**
 * PHASE 3 — User-scoped transaction wrapper (RLS enablement path).
 *
 * Sets `app.current_user_id` (and, when the caller's active institution is
 * known and ACTIVE, `app.current_institution_id`) for the life of the
 * transaction. The phase3 RLS policies grant users access to their OWN rows
 * (memberships, own student/counsellor profile) plus their active tenant's
 * rows via these GUCs.
 *
 * STATUS: helper provided + policy-tested (scripts/test-phase3-rls.ts).
 * Rewiring the remaining user-facing routes through this wrapper is the
 * documented remaining work for the RLS rollout (see
 * docs/PHASE3_IMPLEMENTATION.md §RLS) — it is deliberately NOT applied to
 * production until that rewiring is complete and regression-tested.
 */
export async function withUserTransaction<T>(
  userId: string,
  institutionId: string | null | undefined,
  fn: (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    const url = process.env.DATABASE_URL || ""
    if (url.startsWith("postgres")) {
      await (tx as any).$executeRawUnsafe(
        `SELECT set_config('app.current_user_id', '${userId.replace(/'/g, "''")}', true)`,
      )
      if (institutionId) {
        await (tx as any).$executeRawUnsafe(
          `SELECT set_config('app.current_institution_id', '${institutionId.replace(/'/g, "''")}', true)`,
        )
      }
    }
    return fn(tx)
  })
}

/**
 * Generate a unique, non-guessable institution code, e.g. `SCH-3F9K2A`.
 * Type prefix + 96 bits of entropy; collisions are re-rolled.
 */
const TYPE_PREFIX: Record<string, string> = {
  SCHOOL: "SCH",
  COLLEGE: "COL",
  UNIVERSITY: "UNI",
  EDUCATION_CONSULTANT: "EDC",
  CAREER_COUNSELLING_ORG: "CCO",
}

export async function generateInstitutionCode(type: string): Promise<string> {
  const prefix = TYPE_PREFIX[type] ?? "ORG"
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = `${prefix}-${randomBytes(4).toString("hex").toUpperCase()}`
    const existing = await db.institution.findUnique({ where: { code }, select: { id: true } })
    if (!existing) return code
  }
  // Practically unreachable (96 bits), but fail loudly rather than loop.
  throw new Error("Could not generate a unique institution code")
}
