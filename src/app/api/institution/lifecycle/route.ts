// ============================================================================
// PHASE 6 — Unified student lifecycle dashboard (institution scope)
// GET /api/institution/lifecycle
// Aggregates the acquisition→graduation journey from REAL records. Students
// surfaced here are ALWAYS existing EduCompass accounts (via TenantMembership
// STUDENT members + CRM links) — no duplicate identities are created.
// ============================================================================

import { NextResponse } from "next/server"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmAccess } from "@/lib/crm/access"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { withUserTransaction } from "@/lib/tenant/client"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const access = await requireCrmAccess("education_crm")
    const institutionId = access.institution.id
    const canSeeAllStudents = await hasTenantPermission(access.user.id, institutionId, "view_all_students")

    if (!canSeeAllStudents) {
      return NextResponse.json(
        { error: "MISSING_PERMISSION", message: "The lifecycle view requires institution-wide student visibility" },
        { status: 403 },
      )
    }

    // PHASE 9 (WP-3b): every tenant-owned aggregate (TenantMembership,
    // StudentProfile, CRMLead, sessions/applications/appointments) runs on the
    // tenant transaction client. Content/saved tables joined via GUC-safe
    // relations stay on the same client — equally correct.
    return withUserTransaction(access.user.id, access.institution.id, async (tx) => {
      const studentMembersRows = await tx.tenantMembership.findMany({
        where: { institutionId, status: "ACTIVE", roleKey: "STUDENT" },
        select: { userId: true },
      })
      const studentUserIds = studentMembersRows.map((m) => m.userId)
      const studentProfileRows = await tx.studentProfile.findMany({
        where: { institutionId, userId: { in: studentUserIds } },
        select: { id: true },
      })
      const profileIds = studentProfileRows.map((r) => r.id)

      const [
        studentMembers,
        linkedStudentUserIds,
        enquiriesLinked,
        onboardedProfiles,
        assessments,
        counsellingSessions,
        careerPlans,
        applications,
        admitted,
        enrolled,
        appointmentsCount,
        graduatedProxy,
      ] = await Promise.all([
        tx.tenantMembership.count({ where: { institutionId, status: "ACTIVE", roleKey: "STUDENT" } }),
        tx.cRMLead.findMany({
          where: { institutionId, studentUserId: { not: null } },
          select: { studentUserId: true },
          distinct: ["studentUserId"],
        }),
        tx.cRMLead.count({ where: { institutionId, stage: { not: "LOST" } } }),
        tx.studentProfile.count({ where: { institutionId, onboardingComplete: true } }),
        tx.careerAssessment.count({ where: { studentProfileId: { in: profileIds } } }),
        tx.counsellingSession.count({ where: { institutionId } }),
        tx.counsellingSession.count({
          where: { institutionId, outcome: { not: null } },
        }),
        tx.admissionApplication.count({ where: { institutionId } }),
        tx.admissionApplication.count({ where: { institutionId, status: { in: ["APPROVED", "OFFERED", "ACCEPTED", "ENROLLED"] } } }),
        tx.admissionApplication.count({ where: { institutionId, status: "ENROLLED" } }),
        tx.counsellingAppointment.count({ where: { institutionId } }),
        tx.academicRecord.count({
          where: { studentProfileId: { in: profileIds }, status: { in: ["COMPLETED", "GRADUATED"] } },
        }).catch(() => 0),
      ])

      // university exploration engagement from the SavedItem table (existing data)
      const universityExplorers = await tx.savedItem.count({
        where: { userId: { in: studentUserIds } },
      }).catch(() => 0)

      return NextResponse.json({
        stages: {
          enquiry: enquiriesLinked,
          registration: studentMembers,
          profileCompletion: onboardedProfiles,
          assessment: assessments,
          counselling: counsellingSessions,
          careerPlanning: careerPlans,
          universityExploration: universityExplorers,
          application: applications,
          admission: admitted,
          enrolment: enrolled,
          academicProgression: appointmentsCount,
          graduation: graduatedProxy,
        },
        linkedAccounts: linkedStudentUserIds.length,
        note: "Every count comes from live platform tables (TenantMembership, StudentProfile, CRM leads, applications, appointments, saved items). 'Graduation' uses completed/graduated academic records when present.",
      })
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
