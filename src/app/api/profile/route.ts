import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

// GET /api/profile — current user's StudentProfile (or null)
export async function GET() {
  try {
    const user = await requireUser()

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
    })

    if (!profile) {
      return NextResponse.json({ profile: null })
    }

    return NextResponse.json({
      profile: {
        id: profile.id,
        userId: profile.userId,
        educationLevel: profile.educationLevel,
        currentQualification: profile.currentQualification,
        fieldOfInterest: profile.fieldOfInterest,
        preferredCountries: profile.preferredCountries,
        budgetRange: profile.budgetRange,
        careerGoals: profile.careerGoals,
        testScores: safeParse(profile.testScores),
        // Onboarding fields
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
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Profile GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PUT /api/profile — upsert StudentProfile (supports onboarding fields)
export async function PUT(req: Request) {
  try {
    const user = await requireUser()

    const body = await req.json().catch(() => ({}))

    // Build data object from all known fields
    const data: Record<string, any> = {}
    const stringFields = [
      "educationLevel", "currentQualification", "fieldOfInterest",
      "preferredCountries", "budgetRange", "careerGoals",
      "phone", "preferredChannel", "currentGrade", "schoolName",
      "educationBoard", "gpaOrScores", "parentName", "parentRelationship",
      "parentPhone", "parentEmail", "parentInvolved", "targetLevel",
      "intendedField", "studyDestination", "universityTier", "intakeTerm",
      "budgetTotal", "fundingMechanism", "extracurriculars", "careerObjective",
    ]
    for (const f of stringFields) {
      if (typeof body[f] === "string") data[f] = body[f]
    }
    // JSON array fields
    if (typeof body.examsPlanned === "string") data.examsPlanned = body.examsPlanned
    if (typeof body.targetCountries === "string") data.targetCountries = body.targetCountries
    // Boolean
    if (typeof body.onboardingComplete === "boolean") data.onboardingComplete = body.onboardingComplete

    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    })

    return NextResponse.json({
      profile: {
        id: profile.id,
        userId: profile.userId,
        educationLevel: profile.educationLevel,
        currentQualification: profile.currentQualification,
        fieldOfInterest: profile.fieldOfInterest,
        preferredCountries: profile.preferredCountries,
        budgetRange: profile.budgetRange,
        careerGoals: profile.careerGoals,
        testScores: safeParse(profile.testScores),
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
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Profile PUT error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
