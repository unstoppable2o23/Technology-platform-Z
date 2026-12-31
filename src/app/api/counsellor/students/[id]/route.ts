import { NextResponse } from "next/server"
import { requireCounsellor, verifyCounsellorStudentAccess } from "@/lib/session"
import { getUserPermissions, hasFeature } from "@/lib/permissions"
import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import {
  computeProfileCompletion,
  missingProfileSections,
  getShareConsent,
} from "@/lib/counsellor"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Returns the full detail of a single student assigned to the authenticated
 * counsellor. Every feature below is gated independently:
 *   - student_management        -> can view this endpoint at all
 *   - student_profile_access    -> profile / onboarding fields
 *   - academic_information      -> academic scores / grades
 *   - assessment_reports        -> test attempts + career assessments
 *   - student_progress_tracking -> onboarding / application progress
 *   - counsellor_tools          -> counselling notes
 *
 * Additionally the STUDENT's own privacy consent (`ProfileShareConsent`)
 * controls each area — a student can turn sharing off per area at any time.
 *
 * Counsellor-student assignment is verified server-side. A counsellor can
 * never read another counsellor's student.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await guardModuleApi("counsellor_dashboard")
  if (denied) return denied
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

    // 4. Student privacy consent (what the student agreed to share)
    // PHASE 9 (WP-3c): read inside the student's own scope — the assignment
    // was verified above, so the caller may use the student's user + tenant
    // GUCs for this student-owned read.
    const consent = await withUserTransaction(student.user.id, student.institutionId, (tx) =>
      getShareConsent(id, tx),
    )

    const response: Record<string, unknown> = {
      id: student.id,
      userId: student.user.id,
      name: student.user.name,
      email: student.user.email,
      phone: student.user.phone,
      joinedAt: student.user.createdAt,
      counsellorPerms,
      studentPerms,
      consent,
      onboardingComplete: student.onboardingComplete,
      profileCompletion: computeProfileCompletion(student as unknown as Record<string, unknown>),
      missingSections: missingProfileSections(student as unknown as Record<string, unknown>),
    }

    // 5. Feature + consent gated payloads
    const canProfile =
      counsellorPerms.student_profile_access === true &&
      studentPerms.student_profile === true &&
      consent.shareProfile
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
        // Unified profile fields (career journey review)
        academicBackground: student.academicBackground,
        degree: student.degree,
        specialization: student.specialization,
        streamSubcategory: student.streamSubcategory,
        currentYear: student.currentYear,
        favoriteSubjects: student.favoriteSubjects,
        strongestSubjects: student.strongestSubjects,
        skills: student.skills,
        skillLevels: student.skillLevels,
        desiredSkills: student.desiredSkills,
        interests: student.interests,
        topInterests: student.topInterests,
        careerFields: student.careerFields,
        careerMotivations: student.careerMotivations,
        preferredMode: student.preferredMode,
        budgetPreference: student.budgetPreference,
      }
    }

    const canAcademic =
      counsellorPerms.student_profile_access === true &&
      studentPerms.academic_information === true &&
      consent.shareProfile
    if (canAcademic) {
      response.academic = {
        gpaOrScores: student.gpaOrScores,
        testScores: student.testScores,
        educationBoard: student.educationBoard,
        currentQualification: student.currentQualification,
        // ---- Standardized international academic history ----
        // Original qualifications preserved as entered; each row also carries
        // its standardized stage + grading system so any counsellor or super
        // admin can read the journey without guessing equivalencies.
        educationCountry: student.educationCountry,
        previousEducationCountry: student.previousEducationCountry,
        countryOfResidence: student.country,
        educationSystem: student.educationSystem,
        records: await db.academicRecord.findMany({
          where: { studentProfileId: id },
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            level: true,
            qualification: true,
            institution: true,
            board: true,
            stream: true,
            subjects: true,
            overallResult: true,
            subjectMarks: true,
            status: true,
            currentYear: true,
            yearOfCompletion: true,
            country: true,
            city: true,
            stateProvince: true,
            gradingScale: true,
            maxScore: true,
            minPassScore: true,
            equivalentScore: true,
            equivalentMethod: true,
            equivalentConfidence: true,
            standardizedStage: true,
            classificationNote: true,
            isCustomQualification: true,
            verificationStatus: true,
          },
        }),
        documentsSummary: await db.academicDocument.groupBy({
          by: ["verificationStatus"],
          where: { studentProfileId: id },
          _count: { _all: true },
        }).then((rows) =>
          rows.map((r) => ({ verificationStatus: r.verificationStatus, count: r._count._all }))
        ),
      }
    }

    const canReports =
      counsellorPerms.assessment_reports === true &&
      studentPerms.assessment_reports === true &&
      consent.shareAssessments
    const canInterpreter =
      counsellorPerms.test_interpreter === true &&
      studentPerms.test_interpreter === true &&
      consent.shareAssessments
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

    // Career journey — unified-intelligence assessments and recommendations
    // (AI Course Finder / Career Predictor / Career Match submissions).
    if (canReports && consent.shareRecommendations) {
      const [assessments, courseRecs, careerRecs] = await Promise.all([
        db.careerAssessment.findMany({
          where: { studentProfileId: id },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            feature: true,
            assessmentVersion: true,
            completionStatus: true,
            createdAt: true,
          },
        }),
        db.courseRecommendation.findMany({
          where: { studentProfileId: id },
          orderBy: { matchScore: "desc" },
          take: 8,
          select: {
            id: true,
            courseTitle: true,
            matchScore: true,
            recommendationReason: true,
            feature: true,
            recommendationDate: true,
          },
        }),
        db.careerRecommendation.findMany({
          where: { studentProfileId: id },
          orderBy: { matchScore: "desc" },
          take: 8,
          select: {
            id: true,
            careerName: true,
            matchScore: true,
            matchExplanation: true,
            feature: true,
            recommendationDate: true,
          },
        }),
      ])
      response.career = { assessments, courseRecs, careerRecs }
    }

    const canProgress =
      counsellorPerms.student_progress_tracking === true &&
      studentPerms.progress_tracking === true &&
      consent.shareProgress
    if (canProgress) {
      const recentActivity = await db.studentActivity.findMany({
        where: { studentProfileId: id },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, activityType: true, description: true, createdAt: true },
      })
      response.progress = {
        onboardingComplete: student.onboardingComplete,
        purchasesCount: student.testPurchases.length,
        attemptsCount: student.testAttempts.length,
        completedAssessments: student.testAttempts.filter((a) => a.status === "COMPLETED").length,
        recentActivity,
      }
    }

    // Counselling notes — private to this counsellor
    const canNotes = await hasFeature(user.id, user.role as "COUNSELLOR", "counsellor_tools")
    if (canNotes) {
      // PHASE 9 (WP-3c): routed through the verified student's scope so the
      // note list follows the same tenant/user context as the profile above
      // (CounsellingNote has no policy yet — future-proofed, behaviour
      // identical on SQLite).
      const notes = await withUserTransaction(student.user.id, student.institutionId, (tx) =>
        tx.counsellingNote.findMany({
          where: { studentProfileId: id },
          orderBy: { meetingDate: "desc" },
          take: 100,
        }),
      )
      response.notes = notes
    }

    return NextResponse.json(response)
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
