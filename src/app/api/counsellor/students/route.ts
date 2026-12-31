import { NextResponse } from "next/server"
import { requireCounsellor } from "@/lib/session"
import { withUserTransaction } from "@/lib/tenant/client"
import { getUserPermissions } from "@/lib/permissions"
import { computeProfileCompletion, missingProfileSections } from "@/lib/counsellor"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Returns the list of students assigned to the authenticated counsellor.
 * Counsellors can ONLY see students whose `counsellorId` matches their own
 * CounsellorProfile — enforced server-side. This is not filterable by the
 * client.
 *
 * Each row returns a summary (no sensitive parent contact details) plus
 * completion %, notes count and pending follow-ups so the dashboard can
 * render progress at a glance.
 *
 * PHASE 9 (WP-3c): CounsellorProfile + StudentProfile are RLS-protected —
 * the own counsellor profile is read under user scope, then the assigned
 * student list under the counsellor's institution scope (platform-level
 * counsellors keep the NULL-tenant legacy parity). On SQLite these are
 * plain transactions — behaviour identical.
 */
export async function GET() {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
  try {
    const user = await requireCounsellor()
    const cp = await withUserTransaction(user.id, null, (tx) =>
      tx.counsellorProfile.findUnique({
        where: { userId: user.id },
        select: { id: true, isActive: true, institutionId: true },
      }),
    )
    if (!cp || !cp.isActive) {
      return NextResponse.json({ error: "Counsellor not active" }, { status: 403 })
    }

    // ---- Phase 2: tenant-scoped student list ---------------------------
    // Defense in depth on top of the assignment link: when the counsellor is
    // attached to an institution, ONLY students of that institution are
    // returned, even if a legacy assignment pointed at an outside student.
    const students = await withUserTransaction(user.id, cp.institutionId, (tx) =>
      tx.studentProfile.findMany({
        where: {
          counsellorId: cp.id,
          ...(cp.institutionId ? { institutionId: cp.institutionId } : {}),
        },
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              createdAt: true,
              _count: { select: { testPurchases: true, testAttempts: true } },
            },
          },
          counsellingNotes: { select: { followUpStatus: true } },
          academicRecords: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              level: true,
              qualification: true,
              institution: true,
              country: true,
              standardizedStage: true,
              verificationStatus: true,
              status: true,
            },
          },
        },
      }),
    )

    const permissions = await getUserPermissions(user.id, user.role as "COUNSELLOR")

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const rows = students.map((s) => {
      const completion = computeProfileCompletion(s as unknown as Record<string, unknown>)
      const pendingFollowUps = s.counsellingNotes.filter((n) => n.followUpStatus === "pending").length
      return {
        id: s.id,
        userId: s.user.id,
        name: s.user.name,
        email: s.user.email,
        phone: s.user.phone,
        joinedAt: s.user.createdAt,
        onboardingComplete: s.onboardingComplete,
        educationLevel: s.educationLevel,
        currentQualification: s.currentQualification,
        fieldOfInterest: s.fieldOfInterest,
        preferredCountries: s.preferredCountries,
        targetLevel: s.targetLevel,
        intendedField: s.intendedField,
        studyDestination: s.studyDestination,
        budgetTotal: s.budgetTotal,
        careerObjective: s.careerObjective,
        // International academic summary (searchable / filterable)
        educationCountry: s.educationCountry,
        previousEducationCountry: s.previousEducationCountry,
        countryOfResidence: s.country,
        educationSystem: s.educationSystem,
        academicRecords: s.academicRecords,
        verificationCounts: s.academicRecords.reduce<Record<string, number>>((acc, r) => {
          acc[r.verificationStatus] = (acc[r.verificationStatus] || 0) + 1
          return acc
        }, {}),
        profileCompletion: completion,
        missingSections: missingProfileSections(s as unknown as Record<string, unknown>).length,
        notesCount: s.counsellingNotes.length,
        pendingFollowUps,
        purchases: s.user._count.testPurchases,
        attempts: s.user._count.testAttempts,
      }
    })

    return NextResponse.json({
      permissions,
      students: rows,
      stats: {
        total: rows.length,
        onboardingComplete: rows.filter((r) => r.onboardingComplete).length,
        avgCompletion: rows.length
          ? Math.round(rows.reduce((a, r) => a + r.profileCompletion, 0) / rows.length)
          : 0,
        pendingFollowUps: rows.reduce((a, r) => a + r.pendingFollowUps, 0),
      },
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
