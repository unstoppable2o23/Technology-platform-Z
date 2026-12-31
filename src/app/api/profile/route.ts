import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { withUserTransaction } from "@/lib/tenant/client"
import {
  getUnifiedProfile,
  updateUnifiedProfile,
  calculateProfileCompletion,
} from "@/lib/student-profile-service"
import { guardModuleApi } from "@/lib/tenant/module-guard"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

// Preferred Mode selections (onboarding step 8) — stored as JSON-stringified
// arrays in legacy String? columns on StudentProfile. Parsed for read paths.
const PREFERRED_MODE_FIELDS = [
  "preferredEmploymentTypes",
  "preferredWorkArrangements",
  "preferredLearningModes",
] as const

function parsePreferredModeValues(value: string | null | undefined): string[] {
  const parsed = safeParse<unknown>(value)
  return Array.isArray(parsed) ? parsed.map(String) : []
}

// GET /api/profile — unified student profile (or null)
export async function GET() {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const profile = await getUnifiedProfile()

    if (!profile) {
      return NextResponse.json({ profile: null })
    }

    // Surface the three Preferred Mode columns (non-fatal — display only)
    let preferredModePrefs: Record<string, string[]> | null = null
    try {
      const user = await requireUser()
      // PHASE 9 (WP-3c): own StudentProfile read under user scope.
      const raw = await withUserTransaction(user.id, null, (tx) =>
        tx.studentProfile.findUnique({
          where: { userId: user.id },
          select: {
            preferredEmploymentTypes: true,
            preferredWorkArrangements: true,
            preferredLearningModes: true,
          },
        }),
      )
      if (raw) {
        preferredModePrefs = {
          preferredEmploymentTypes: parsePreferredModeValues(raw.preferredEmploymentTypes),
          preferredWorkArrangements: parsePreferredModeValues(raw.preferredWorkArrangements),
          preferredLearningModes: parsePreferredModeValues(raw.preferredLearningModes),
        }
      }
    } catch {
      preferredModePrefs = null
    }

    return NextResponse.json({ profile: { ...profile, ...preferredModePrefs } })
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
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const body = await req.json().catch(() => ({}))

    // Map legacy fields for backward compatibility
    const updates: Record<string, any> = {}

    // New unified fields (Phase 1 + Phase 2 — Complete Student Profile)
    const stringFields = [
      "academicBackground", "degree", "specialization", "streamSubcategory",
      "institution", "currentYear", "graduationYear", "careerStatus",
      "preferredMode", "preferredDuration", "budgetPreference",
      "preferredLanguage", "city", "state", "country", "dateOfBirth", "gender", "phone",
      "learningStylePreference", "workOrientation", "workStyle",
      "dreamRole", "preferredQualification", "shortTermGoals", "longTermGoals",
      "higherEdPlans", "financialConstraints", "admissionTimeline",
      "employmentStatus", "workExperience", "industryRole",
      "educationCountry", "previousEducationCountry", "educationSystem",
    ]
    for (const f of stringFields) {
      if (body[f] !== undefined && body[f] !== null && typeof body[f] === "string") updates[f] = body[f]
    }
    if (typeof body.careerUndecided === "boolean") updates.careerUndecided = body.careerUndecided
    if (typeof body.scholarshipNeeded === "boolean") updates.scholarshipNeeded = body.scholarshipNeeded

    // Array fields
    const arrayFields = [
      "favoriteSubjects", "strongestSubjects", "avoidSubjects", "weakSubjects",
      "academicAchievements", "skills", "desiredSkills", "interests", "topInterests",
      "careerFields", "careerMotivations", "careerGoals", "activitiesEnjoyed",
      "fieldsToExplore", "preferredIndustries", "coursesConsidering",
    ]
    for (const f of arrayFields) {
      if (Array.isArray(body[f])) updates[f] = body[f]
    }

    if (body.skillLevels && typeof body.skillLevels === "object") {
      updates.skillLevels = body.skillLevels
    }
    if (body.subjectProficiency && typeof body.subjectProficiency === "object") {
      updates.subjectProficiency = body.subjectProficiency
    }
    // Academic history records (full-list replace semantics)
    if (Array.isArray(body.academicRecords)) {
      updates.academicRecords = body.academicRecords
        .filter((r: any) => r && typeof r.level === "string")
        .map((r: any, i: number) => ({
          level: String(r.level),
          qualification: r.qualification ?? null,
          institution: r.institution ?? null,
          board: r.board ?? null,
          stream: r.stream ?? null,
          subjects: Array.isArray(r.subjects) ? r.subjects.map(String) : [],
          overallResult: r.overallResult ?? null,
          subjectMarks: (r.subjectMarks && typeof r.subjectMarks === "object") ? r.subjectMarks : {},
          status: typeof r.status === "string" ? r.status : "completed",
          currentYear: r.currentYear ?? null,
          yearOfCompletion: r.yearOfCompletion ?? null,
          backlogs: typeof r.backlogs === "number" ? r.backlogs : null,
          highlights: Array.isArray(r.highlights) ? r.highlights.map(String) : [],
          // International fields (country-aware academic history)
          country: typeof r.country === "string" ? r.country : null,
          city: typeof r.city === "string" ? r.city : null,
          stateProvince: typeof r.stateProvince === "string" ? r.stateProvince : null,
          gradingScale: typeof r.gradingScale === "string" ? r.gradingScale : null,
          maxScore: typeof r.maxScore === "string" ? r.maxScore : null,
          minPassScore: typeof r.minPassScore === "string" ? r.minPassScore : null,
          equivalentScore: typeof r.equivalentScore === "string" ? r.equivalentScore : null,
          equivalentMethod: typeof r.equivalentMethod === "string" ? r.equivalentMethod : null,
          equivalentSource: typeof r.equivalentSource === "string" ? r.equivalentSource : null,
          equivalentDate: typeof r.equivalentDate === "string" ? r.equivalentDate : null,
          equivalentConfidence: typeof r.equivalentConfidence === "string" ? r.equivalentConfidence : null,
          standardizedStage: typeof r.standardizedStage === "string" ? r.standardizedStage : null,
          classificationNote: typeof r.classificationNote === "string" ? r.classificationNote : null,
          isCustomQualification: typeof r.isCustomQualification === "boolean" ? r.isCustomQualification : null,
          verificationStatus: typeof r.verificationStatus === "string" ? r.verificationStatus : null,
          sortOrder: typeof r.sortOrder === "number" ? r.sortOrder : i,
        }))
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
    else if (Array.isArray(body.examsPlanned) && body.examsPlanned.length > 0) {
      legacyData.examsPlanned = JSON.stringify(body.examsPlanned.map(String))
    }
    if (typeof body.targetCountries === "string") legacyData.targetCountries = body.targetCountries
    else if (Array.isArray(body.targetCountries) && body.targetCountries.length > 0) {
      legacyData.targetCountries = JSON.stringify(body.targetCountries.map(String))
    }
    if (typeof body.onboardingComplete === "boolean") legacyData.onboardingComplete = body.onboardingComplete

    // Preferred Mode selections (onboarding step 8) — all optional. Accept a raw
    // array (stringified here, like examsPlanned) or a pre-stringified string
    // (passed through). Empty array / empty string / undefined are OMITTED so
    // the DB columns are never defaulted — skipping leaves them untouched.
    for (const f of PREFERRED_MODE_FIELDS) {
      const v = body[f]
      if (Array.isArray(v)) {
        if (v.length > 0) legacyData[f] = JSON.stringify(v.map(String))
      } else if (typeof v === "string" && v.trim() !== "") {
        legacyData[f] = v
      }
    }

    // If legacy fields are present, update them directly on the model
    if (Object.keys(legacyData).length > 0) {
      const user = await requireUser()
      // PHASE 9 (WP-3c): own-row upsert under user scope (RLS phase3 WITH
      // CHECK passes for the caller's own StudentProfile rows).
      await withUserTransaction(user.id, null, (tx) =>
        tx.studentProfile.upsert({
          where: { userId: user.id },
          create: { userId: user.id, ...legacyData },
          update: legacyData,
        }),
      )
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
