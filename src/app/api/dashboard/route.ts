import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

export async function GET() {
  const denied = await guardModuleApi("student_dashboard")
  if (denied) return denied
  try {
    const user = await requireUser()

    const dbUser = await db.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        profile: {
          include: {
            counsellor: { include: { user: { select: { name: true } } } },
          },
        },
      },
    })

    const [savedItems, purchases, attempts, recentActivity, courseRecs, careerRecs] = await Promise.all([
      db.savedItem.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      db.testPurchase.findMany({
        where: { userId: user.id },
        include: {
          test: true,
          attempt: true,
        },
        orderBy: { purchasedAt: "desc" },
      }),
      db.testAttempt.findMany({
        where: { userId: user.id },
        include: { test: true },
        orderBy: { startedAt: "desc" },
      }),
      dbUser?.profile
        ? db.studentActivity.findMany({
            where: { studentProfileId: dbUser.profile.id },
            orderBy: { createdAt: "desc" },
            take: 8,
          })
        : Promise.resolve([]),
      dbUser?.profile
        ? db.courseRecommendation.findMany({
            where: { studentProfileId: dbUser.profile.id },
            orderBy: { recommendationDate: "desc" },
            take: 3,
          })
        : Promise.resolve([]),
      dbUser?.profile
        ? db.careerRecommendation.findMany({
            where: { studentProfileId: dbUser.profile.id },
            orderBy: { recommendationDate: "desc" },
            take: 3,
          })
        : Promise.resolve([]),
    ])

    const profile = dbUser?.profile ?? null

    const parsedAttempts = attempts.map((a) => ({
      ...a,
      answers: safeParse(a.answers),
      results: safeParse(a.results),
    }))

    const parsedPurchases = purchases.map((p) => ({
      ...p,
      attempt: p.attempt
        ? {
            ...p.attempt,
            answers: safeParse(p.attempt.answers),
            results: safeParse(p.attempt.results),
          }
        : null,
    }))

    return NextResponse.json({
      user: dbUser
        ? {
            id: dbUser.id,
            name: dbUser.name,
            email: dbUser.email,
            role: dbUser.role,
            phone: dbUser.phone,
          }
        : { id: user.id, name: user.name, email: user.email, role: user.role, phone: null },
      profile: profile
        ? {
            id: profile.id,
            userId: profile.userId,
            // Legacy fields
            educationLevel: profile.educationLevel,
            currentQualification: profile.currentQualification,
            fieldOfInterest: profile.fieldOfInterest,
            preferredCountries: profile.preferredCountries,
            budgetRange: profile.budgetRange,
            careerGoals: profile.careerGoals,
            testScores: safeParse(profile.testScores),
            // Onboarding fields — all editable
            phone: profile.phone,
            preferredChannel: profile.preferredChannel,
            currentGrade: profile.currentGrade,
            schoolName: profile.schoolName,
            educationBoard: profile.educationBoard,
            gpaOrScores: profile.gpaOrScores,
            parentName: profile.parentName,
            parentRelationship: profile.parentRelationship,
            parentPhone: profile.parentPhone,
            parentEmail: profile.parentEmail,
            parentInvolved: profile.parentInvolved,
            targetLevel: profile.targetLevel,
            intendedField: profile.intendedField,
            examsPlanned: safeParse(profile.examsPlanned),
            studyDestination: profile.studyDestination,
            targetCountries: safeParse(profile.targetCountries),
            universityTier: profile.universityTier,
            intakeTerm: profile.intakeTerm,
            budgetTotal: profile.budgetTotal,
            fundingMechanism: profile.fundingMechanism,
            extracurriculars: profile.extracurriculars,
            careerObjective: profile.careerObjective,
            onboardingComplete: profile.onboardingComplete,
            profileCompletion: profile.profileCompletion,
            createdAt: profile.createdAt,
            updatedAt: profile.updatedAt,
          }
        : null,
      savedItems,
      purchases: parsedPurchases,
      attempts: parsedAttempts,
      // ---- Guidance extras (next steps / continue where you left off) ----
      counsellor: profile?.counsellor
        ? {
            name: profile.counsellor.user.name,
            organisation: profile.counsellor.organisation,
            specialisation: profile.counsellor.specialisation,
          }
        : null,
      recentActivity: recentActivity.map((a) => ({
        id: a.id,
        activityType: a.activityType,
        description: a.description,
        createdAt: a.createdAt,
      })),
      latestCourseRecs: courseRecs.map((r) => ({
        id: r.id,
        courseTitle: r.courseTitle,
        matchScore: r.matchScore,
        recommendationDate: r.recommendationDate,
      })),
      latestCareerRecs: careerRecs.map((r) => ({
        id: r.id,
        careerName: r.careerName,
        matchScore: r.matchScore,
        recommendationDate: r.recommendationDate,
      })),
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Dashboard error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
