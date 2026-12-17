import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import {
  getUnifiedProfile,
  updateUnifiedProfile,
  calculateProfileCompletion,
} from "@/lib/student-profile-service"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

// GET /api/profile — unified student profile (or null)
export async function GET() {
  try {
    const profile = await getUnifiedProfile()

    if (!profile) {
      return NextResponse.json({ profile: null })
    }

    return NextResponse.json({ profile })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Profile GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PUT /api/profile — update the unified student profile
export async function PUT(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))

    // Map legacy fields for backward compatibility
    const updates: Record<string, any> = {}

    // New unified fields
    const stringFields = [
      "academicBackground", "degree", "specialization", "streamSubcategory",
      "institution", "currentYear", "graduationYear", "careerStatus",
      "preferredMode", "preferredDuration", "budgetPreference",
      "preferredLanguage", "city", "state", "phone",
    ]
    for (const f of stringFields) {
      if (body[f] !== undefined) updates[f] = body[f]
    }

    // Array fields
    const arrayFields = [
      "favoriteSubjects", "strongestSubjects", "avoidSubjects",
      "skills", "desiredSkills", "interests", "topInterests",
      "careerFields", "careerMotivations", "careerGoals",
    ]
    for (const f of arrayFields) {
      if (Array.isArray(body[f])) updates[f] = body[f]
    }

    if (body.skillLevels && typeof body.skillLevels === "object") {
      updates.skillLevels = body.skillLevels
    }

    // Legacy fields (keep for backward compat with onboarding)
    const legacyStringFields = [
      "educationLevel", "currentQualification", "fieldOfInterest",
      "preferredCountries", "budgetRange", "careerGoals",
      "preferredChannel", "currentGrade", "schoolName",
      "educationBoard", "gpaOrScores", "parentName", "parentRelationship",
      "parentPhone", "parentEmail", "parentInvolved", "targetLevel",
      "intendedField", "studyDestination", "universityTier", "intakeTerm",
      "budgetTotal", "fundingMechanism", "extracurriculars", "careerObjective",
    ]
    const legacyData: Record<string, any> = {}
    for (const f of legacyStringFields) {
      if (typeof body[f] === "string") legacyData[f] = body[f]
    }
    if (typeof body.examsPlanned === "string") legacyData.examsPlanned = body.examsPlanned
    if (typeof body.targetCountries === "string") legacyData.targetCountries = body.targetCountries
    if (typeof body.onboardingComplete === "boolean") legacyData.onboardingComplete = body.onboardingComplete

    // If legacy fields are present, update them directly on the model
    if (Object.keys(legacyData).length > 0) {
      const user = await requireUser()
      await db.studentProfile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...legacyData },
        update: legacyData,
      })
    }

    // Update unified fields via the service
    if (Object.keys(updates).length > 0) {
      const profile = await updateUnifiedProfile(updates)
      return NextResponse.json({ profile })
    }

    // If only legacy fields were updated, return the current profile
    const profile = await getUnifiedProfile()
    return NextResponse.json({ profile })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Profile PUT error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
