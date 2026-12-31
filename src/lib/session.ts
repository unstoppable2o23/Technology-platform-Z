import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import { getUserPermissions, hasFeature } from "@/lib/permissions"
import type { RoleKey } from "@/lib/permissions"

export type SessionUser = {
  id: string
  email: string
  name: string
  role: string
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  const u = session.user as any
  return { id: u.id, email: u.email, name: u.name, role: u.role }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser()
  if (!u) throw new Error("UNAUTHORIZED")
  return u
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser()
  if (u.role !== "ADMIN") throw new Error("FORBIDDEN")
  return u
}

export async function requireCounsellor(): Promise<SessionUser> {
  const u = await requireUser()
  if (u.role !== "COUNSELLOR" && u.role !== "ADMIN") throw new Error("FORBIDDEN")
  return u
}

export async function requireCounsellorOnly(): Promise<SessionUser> {
  const u = await requireUser()
  if (u.role !== "COUNSELLOR") throw new Error("FORBIDDEN")
  return u
}

export async function getDbUser(userId: string) {
  // PHASE 9 (WP-3c): the include resolves the user's OWN StudentProfile /
  // CounsellorProfile rows — both are RLS-protected and the phase3 policies
  // grant users their own rows via app.current_user_id — so the read runs
  // inside a user-scoped transaction (no institution known => null tenant).
  // On SQLite this is a plain transaction — behaviour identical.
  return withUserTransaction(userId, null, (tx) =>
    tx.user.findUnique({
      where: { id: userId },
      include: { profile: true, counsellorProfile: true, permissions: true },
    }),
  )
}

// ---- Counsellor assignment verification ---------------------------------

/**
 * Verify that the given studentId belongs to the counsellor identified by
 * counsellorUserId. Returns the student profile (with user) or null.
 *
 * This is the single server-side source of truth for counsellor->student
 * access. Every counsellor API route MUST call this before returning student
 * data.
 *
 * ---- Phase 2 tenant isolation ----
 * Additionally enforces that the counsellor and the student belong to the
 * SAME institution: a counsellor attached to School A can never read a
 * School B student's records, even if the client fabricates the student id.
 * Unmigrated (platform-level, institutionId = null) counsellors keep the
 * legacy behaviour; once records are backfilled to real institutions this
 * rule becomes absolute.
 */
export async function verifyCounsellorStudentAccess(counsellorUserId: string, studentProfileId: string) {
  // Step 1 — the caller's OWN CounsellorProfile (RLS phase3 grants the user
  // their own rows via app.current_user_id; no tenant scope needed).
  const counsellorProfile = await withUserTransaction(counsellorUserId, null, (tx) =>
    tx.counsellorProfile.findUnique({
      where: { userId: counsellorUserId },
      select: { id: true, isActive: true, institutionId: true },
    }),
  )
  if (!counsellorProfile || !counsellorProfile.isActive) return null
  // Step 2 — the student's profile. The counsellor's institution scope (when
  // attached to one) is what makes the student row visible under RLS; a
  // platform-level counsellor (institutionId = null) keeps the documented
  // NULL-tenant parity (app_tenant_matches passes NULL-institution rows).
  // The counsellorId + same-tenant checks below remain the app-layer guard.
  const student = await withUserTransaction(counsellorUserId, counsellorProfile.institutionId, (tx) =>
    tx.studentProfile.findUnique({
      where: { id: studentProfileId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            createdAt: true,
            testAttempts: {
              orderBy: { completedAt: "desc" },
              take: 50,
              include: { test: { select: { id: true, name: true, category: true } } },
            },
            testPurchases: {
              orderBy: { purchasedAt: "desc" },
              take: 50,
              include: { test: { select: { id: true, name: true, category: true } } },
            },
          },
        },
      },
    }),
  )
  if (!student) return null
  if (student.counsellorId !== counsellorProfile.id) return null
  // ---- Phase 2: cross-tenant guard -------------------------------------
  // A counsellor attached to an institution can ONLY access students of the
  // SAME institution. (institutionId === null = platform-level, legacy path.)
  if (
    counsellorProfile.institutionId &&
    student.institutionId !== counsellorProfile.institutionId
  ) {
    return null
  }
  // ----------------------------------------------------------------------
  // Flatten: move testAttempts/testPurchases from user to the top level so
  // the route handler can read them as `student.testAttempts`.
  const { testAttempts, testPurchases } = student.user
  return { ...student, testAttempts, testPurchases }
}

// ---- Feature-level permission helpers -----------------------------------

/** Require that the current user has a feature enabled. Throws FORBIDDEN otherwise. */
export async function requireFeature(userId: string, role: string, feature: string) {
  const ok = await hasFeature(userId, role as RoleKey, feature)
  if (!ok) throw new Error("FORBIDDEN")
  return ok
}

/** Return the full permission map for the current user (defaults merged). */
export async function currentUserPermissions(user: SessionUser) {
  return getUserPermissions(user.id, user.role as RoleKey)
}
