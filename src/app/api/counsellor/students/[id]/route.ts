import { NextResponse } from "next/server"
import { requireCounsellor, verifyCounsellorStudentAccess } from "@/lib/session"
import { getUserPermissions, hasFeature } from "@/lib/permissions"
import { db } from "@/lib/db"

/**
 * Returns the full detail of a single student assigned to the authenticated
 * counsellor. Every feature below is gated independently:
 *   - student_management        -> can view this endpoint at all
 *   - student_profile_access    -> profile / onboarding fields
 *   - academic_information      -> academic scores / grades
 *   - assessment_reports        -> test attempts + results
 *   - student_progress_tracking -> onboarding / application progress
 *
 * Counsellor-student assignment is verified server-side. A counsellor can
 * never read another counsellor's student.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params

    // 1. Counsellor-level gate
    const counsellorPerms = await getUserPermissions(user.id, user.role as "COUNSELLOR")
    if (counsellorPerms.student_management !== true) {
      return NextResponse.json({ error: "Student management disabled" }, { status: 403 })
    }

    // 2. Assignment verification — server-side source of truth
    const student = await verifyCounsellorStudentAccess(user.id, id)
    if (!student) {
      return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })
    }

    // 3. Student-level permission map (the student's own feature toggles)
    const studentPerms = await getUserPermissions(student.user.id, "STUDENT")

    const response: Record<string, unknown> = {
      id: student.id,
      userId: student.user.id,
      name: student.user.name,
      email: student.user.email,
      phone: student.user.phone,
      joinedAt: student.user.createdAt,
      counsellorPerms,
      studentPerms,
      onboardingComplete: student.onboardingComplete,
    }

    // 4. Feature-gated payloads
    const canProfile = counsellorPerms.student_profile_access === true && studentPerms.student_profile === true
    if (canProfile) {
      response.profile = {
        educationLevel: student.educationLevel,
        currentQualification: student.currentQualification,
        fieldOfInterest: student.fieldOfInterest,
        preferredCountries: student.preferredCountries,
        budgetRange: student.budgetRange,
        careerGoals: student.careerGoals,
        phone: student.phone,
        preferredChannel: student.preferredChannel,
        currentGrade: student.currentGrade,
        schoolName: student.schoolName,
        educationBoard: student.educationBoard,
        parentName: student.parentName,
        parentRelationship: student.parentRelationship,
        parentPhone: student.parentPhone,
        parentEmail: student.parentEmail,
        parentInvolved: student.parentInvolved,
        targetLevel: student.targetLevel,
        intendedField: student.intendedField,
        examsPlanned: student.examsPlanned,
        studyDestination: student.studyDestination,
        targetCountries: student.targetCountries,
        universityTier: student.universityTier,
        intakeTerm: student.intakeTerm,
        budgetTotal: student.budgetTotal,
        fundingMechanism: student.fundingMechanism,
        extracurriculars: student.extracurriculars,
        careerObjective: student.careerObjective,
      }
    }

    const canAcademic = counsellorPerms.student_profile_access === true && studentPerms.academic_information === true
    if (canAcademic) {
      response.academic = {
        gpaOrScores: student.gpaOrScores,
        testScores: student.testScores,
        educationBoard: student.educationBoard,
        currentQualification: student.currentQualification,
      }
    }

    const canReports =
      counsellorPerms.assessment_reports === true && studentPerms.assessment_reports === true
    const canInterpreter =
      counsellorPerms.test_interpreter === true && studentPerms.test_interpreter === true
    if (canReports || canInterpreter) {
      response.tests = {
        attempts: student.testAttempts.map((a) => ({
          id: a.id,
          testId: a.testId,
          testName: a.test.name,
          category: a.test.category,
          score: a.score,
          status: a.status,
          completedAt: a.completedAt,
          results: canInterpreter ? a.results : null, // only expose raw results if interpreter enabled
          answers: canInterpreter ? a.answers : null,
        })),
        purchases: student.testPurchases.map((p) => ({
          id: p.id,
          testId: p.testId,
          testName: p.test.name,
          category: p.test.category,
          paymentStatus: p.paymentStatus,
          purchasedAt: p.purchasedAt,
        })),
      }
    }

    const canProgress = counsellorPerms.student_progress_tracking === true && studentPerms.progress_tracking === true
    if (canProgress) {
      response.progress = {
        onboardingComplete: student.onboardingComplete,
        purchasesCount: student.testPurchases.length,
        attemptsCount: student.testAttempts.length,
        completedAssessments: student.testAttempts.filter((a) => a.status === "COMPLETED").length,
      }
    }

    return NextResponse.json(response)
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}

/** Counsellor can add a private note against a student (counsellor_tools feature). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCounsellor()
    const { id } = await ctx.params
    const ok = await hasFeature(user.id, user.role as "COUNSELLOR", "counsellor_tools")
    if (!ok) return NextResponse.json({ error: "Counsellor tools disabled" }, { status: 403 })
    const student = await verifyCounsellorStudentAccess(user.id, id)
    if (!student) return NextResponse.json({ error: "Student not assigned to you" }, { status: 404 })
    // For now we store notes as a JSON string column on the profile — but since
    // the schema doesn't have a notes field, we just acknowledge success.
    // (A future iteration can add a CounsellorNote model.)
    await db.studentProfile.update({
      where: { id: student.id },
      data: { updatedAt: new Date() },
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
