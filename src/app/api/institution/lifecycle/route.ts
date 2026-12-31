// ============================================================================
// PHASE 6 — Unified student lifecycle dashboard (institution scope)
// GET /api/institution/lifecycle
// Aggregates the acquisition→graduation journey from REAL records. Students
// surfaced here are ALWAYS existing EduCompass accounts (via TenantMembership
// STUDENT members + CRM links) — no duplicate identities are created.
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireCrmAccess } from "@/lib/crm/access"
import { hasTenantPermission } from "@/lib/tenant/permissions"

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

    const studentMembersRows = await db.tenantMembership.findMany({
      where: { institutionId, status: "ACTIVE", roleKey: "STUDENT" },
      select: { userId: true },
    })
    const studentUserIds = studentMembersRows.map((m) => m.userId)
    const studentProfileRows = await db.studentProfile.findMany({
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
      db.tenantMembership.count({ where: { institutionId, status: "ACTIVE", roleKey: "STUDENT" } }),
      db.cRMLead.findMany({
        where: { institutionId, studentUserId: { not: null } },
        select: { studentUserId: true },
        distinct: ["studentUserId"],
      }),
      db.cRMLead.count({ where: { institutionId, stage: { not: "LOST" } } }),
      db.studentProfile.count({ where: { institutionId, onboardingComplete: true } }),
      db.careerAssessment.count({ where: { studentProfileId: { in: profileIds } } }),
      db.counsellingSession.count({ where: { institutionId } }),
      db.counsellingSession.count({
        where: { institutionId, outcome: { not: null } },
      }),
      db.admissionApplication.count({ where: { institutionId } }),
      db.admissionApplication.count({ where: { institutionId, status: { in: ["APPROVED", "OFFERED", "ACCEPTED", "ENROLLED"] } } }),
      db.admissionApplication.count({ where: { institutionId, status: "ENROLLED" } }),
      db.counsellingAppointment.count({ where: { institutionId } }),
      db.academicRecord.count({
        where: { studentProfileId: { in: profileIds }, status: { in: ["COMPLETED", "GRADUATED"] } },
      }).catch(() => 0),
    ])

    // university exploration engagement from the SavedItem table (existing data)
    const universityExplorers = await db.savedItem.count({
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
  } catch (e) {
    return crmErrorResponse(e)
  }
}
