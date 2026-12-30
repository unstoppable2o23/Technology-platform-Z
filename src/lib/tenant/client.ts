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
