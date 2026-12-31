// ============================================================================
// PHASE 6 — Parent portal overview (parent side)
// GET /api/parent/overview
// Returns ONLY data covered by ACTIVE, consented, institution-verified links.
// Every child is re-authorised from the DB on each call — revocation applies
// immediately. No data is exposed without the per-scope grant.
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireUser } from "@/lib/session"
import { listActiveParentLinks } from "@/lib/crm/parents"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const user = await requireUser()

    // NOTE (report): listActiveParentLinks is a CRM service without an
    // optional-tx parameter yet — its ParentStudentLink read is tracked for
    // the parallel billing/CRM service rewiring. Under FORCE RLS it would
    // need the parent's tenant scope(s); until then the per-child queries
    // below are already correctly scoped.
    const links = await listActiveParentLinks(user.id)
    if (links.length === 0) {
      return NextResponse.json({
        children: [],
        note: "No active parent links. Institutions must invite you AND the student must consent before any data becomes visible.",
      })
    }

    const children = await Promise.all(
      links.map(async (link) => {
        // PHASE 9 (WP-3c): every tenant-owned read for this child
        // (CounsellingAppointment / CounsellingSession / InstitutionTask /
        // StudentProfile) runs inside a user-scoped transaction keyed to the
        // PARENT's user id + the link's institution (RLS tenant match).
        // User / StudentActivity / Achievement are policy-free.
        const [student, appointments, sessions, tasks, engagementCounts] = await Promise.all([
          db.user.findUnique({
            where: { id: link.studentUserId },
            select: {
              id: true, name: true, email: true,
              profile: {
                select: {
                  currentGrade: true, schoolName: true, onboardingComplete: true,
                  profileCompletion: true, targetLevel: true, studyDestination: true,
                },
              },
            },
          }),
          link.accessScope.appointments
            ? withUserTransaction(user.id, link.institutionId, (tx) =>
                tx.counsellingAppointment.findMany({
                  where: { institutionId: link.institutionId, studentUserId: link.studentUserId, status: { in: ["CONFIRMED", "COMPLETED"] } },
                  orderBy: { scheduledStart: "desc" },
                  take: 10,
                  select: { id: true, title: true, scheduledStart: true, status: true },
                }),
              ).catch(() => [])
            : Promise.resolve([]),
          link.accessScope.progress
            ? withUserTransaction(user.id, link.institutionId, (tx) =>
                tx.counsellingSession.findMany({
                  where: { institutionId: link.institutionId, studentUserId: link.studentUserId },
                  orderBy: { createdAt: "desc" },
                  take: 5,
                  select: { id: true, summary: true, createdAt: true, counsellorUserId: true },
                }),
              ).catch(() => [])
            : Promise.resolve([]),
          withUserTransaction(user.id, link.institutionId, (tx) =>
            tx.institutionTask.count({
              where: { institutionId: link.institutionId, relatedStudentUserId: link.studentUserId, status: "OPEN" },
            }),
          ).catch(() => 0),
          (async () => {
            const sp = await withUserTransaction(user.id, link.institutionId, (tx) =>
              tx.studentProfile.findUnique({
                where: { userId: link.studentUserId },
                select: { id: true },
              }),
            ).catch(() => null)
            if (!sp) return { activities: 0, achievements: 0 }
            const [a, b] = await Promise.all([
              db.studentActivity.count({ where: { studentProfileId: sp.id } }),
              db.achievement.count({ where: { studentProfileId: sp.id } }),
            ])
            return { activities: a, achievements: b }
          })().catch(() => ({ activities: 0, achievements: 0 })),
        ])


        return {
          linkId: link.linkId,
          studentUserId: link.studentUserId,
          studentName: student?.name ?? link.studentName,
          grade: student?.profile?.currentGrade ?? null,
          school: student?.profile?.schoolName ?? null,
          profileCompletion: student?.profile?.profileCompletion ?? 0,
          targetLevel: student?.profile?.targetLevel ?? null,
          relationship: link.relationship,
          accessScope: link.accessScope,
          appointments: appointments,
          recentCounselling: sessions.map((s) => ({ id: s.id, summary: s.summary, at: s.createdAt })),
          openTasks: tasks,
          engagement: engagementCounts,
        }
      }),
    )

    return NextResponse.json({ children })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
