/**
 * Student Profile Service — Shared Intelligence Layer
 * ===================================================
 * Central service for fetching and updating the unified student profile.
 * Used by AI Course Finder, Career Predictor, and Career Match.
 *
 * ENTER ONCE, USE EVERYWHERE — all three features consume this same service.
 */
import { db } from "@/lib/db"
import { withUserTransaction } from "@/lib/tenant/client"
import { requireUser } from "@/lib/session"
import { BACKGROUND_TO_EDUCATION_LEVEL, BACKGROUND_TO_STREAM, inferStreamFromDegree } from "@/lib/academic-backgrounds"
import type { AssessmentAnswers } from "@/lib/course-finder"
import { classifyQualification, VERIFICATION_STATUSES } from "@/lib/education-systems"

// ---- Types ----------------------------------------------------------------

const VERIFICATION_STATUSES_VALID = new Set<string>(VERIFICATION_STATUSES.map((v) => v.id))

export type AcademicRecordData = {
  id?: string
  level: string // school-10 | school-12 | diploma | undergraduate | postgraduate | doctoral | working | other
  qualification?: string | null
  institution?: string | null
  board?: string | null
  stream?: string | null
  subjects?: string[]
  overallResult?: string | null
  subjectMarks?: Record<string, string>
  status: string // completed | pursuing | expected
  currentYear?: string | null
  yearOfCompletion?: string | null
  backlogs?: number | null
  highlights?: string[]
  sortOrder?: number
  // ---- International fields ----
  country?: string | null
  city?: string | null
  stateProvince?: string | null
  gradingScale?: string | null
  maxScore?: string | null
  minPassScore?: string | null
  equivalentScore?: string | null
  equivalentMethod?: string | null
  equivalentSource?: string | null
  equivalentDate?: string | null
  equivalentConfidence?: string | null
  standardizedStage?: string | null
  classificationNote?: string | null
  isCustomQualification?: boolean | null
  verificationStatus?: string | null
}

export type UnifiedProfile = {
  id: string
  userId: string
  // Academic background
  academicBackground: string | null
  degree: string | null
  specialization: string | null
  streamSubcategory: string | null
  institution: string | null
  currentYear: string | null
  graduationYear: string | null
  careerStatus: string | null
  // International (country-aware) profile
  educationCountry: string | null
  previousEducationCountry: string | null
  educationSystem: string | null
  // Academic history (multi-record)
  academicRecords: AcademicRecordData[]
  // Derived for the engines
  currentEducation: string
  stream: string
  // JSON-array fields
  favoriteSubjects: string[]
  strongestSubjects: string[]
  avoidSubjects: string[]
  weakSubjects: string[]
  academicAchievements: string[]
  skills: string[]
  skillLevels: Record<string, string>
  desiredSkills: string[]
  interests: string[]
  topInterests: string[]
  careerFields: string[]
  careerMotivations: string[]
  careerGoals: string[]
  activitiesEnjoyed: string[]
  fieldsToExplore: string[]
  preferredIndustries: string[]
  coursesConsidering: string[]
  // Preferences
  preferredMode: string
  preferredDuration: string
  budgetPreference: string
  subjectProficiency: Record<string, string>
  learningStylePreference: string | null
  workOrientation: string | null
  workStyle: string | null
  // Stage 7 — Career aspirations
  dreamRole: string | null
  preferredQualification: string | null
  shortTermGoals: string | null
  longTermGoals: string | null
  higherEdPlans: string | null
  careerUndecided: boolean
  // Stage 8 — Study preferences & constraints
  scholarshipNeeded: boolean
  financialConstraints: string | null
  admissionTimeline: string | null
  employmentStatus: string | null
  workExperience: string | null
  industryRole: string | null
  // Study-abroad plan (used by Exams / Universities / Scholarships / Abroad tools)
  examsPlanned: string[]
  studyDestination: string | null
  targetCountries: string[]
  universityTier: string | null
  intakeTerm: string | null
  // Stage 1 — Personal information
  dateOfBirth: string | null
  gender: string | null
  country: string | null
  // Legacy fields
  educationLevel: string | null
  currentQualification: string | null
  fieldOfInterest: string | null
  preferredCountries: string | null
  budgetRange: string | null
  careerGoalsLegacy: string | null
  // Metadata
  profileCompletion: number
  preferredLanguage: string | null
  city: string | null
  state: string | null
  phone: string | null
  onboardingComplete: boolean
  createdAt: Date
  updatedAt: Date
}

// ---- Helpers --------------------------------------------------------------

function safeParseArray(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

function safeParseObject(value: string | null | undefined): Record<string, string> {
  if (!value) return {}
  try {
    const parsed = JSON.parse(value)
    return typeof parsed === "object" && parsed !== null ? parsed : {}
  } catch {
    return {}
  }
}

function stringifyArray(arr: string[]): string {
  return JSON.stringify(arr)
}

/**
 * Calculate profile completion percentage (0-100).
 * Checks for presence of key fields that improve recommendations.
 */
export function calculateProfileCompletion(profile: {
  academicBackground?: string | null
  degree?: string | null
  specialization?: string | null
  favoriteSubjects?: string | null
  skills?: string | null
  desiredSkills?: string | null
  interests?: string | null
  careerFields?: string | null
  careerGoals?: string | null
  careerUndecided?: boolean | null
  preferredMode?: string | null
  budgetPreference?: string | null
  institution?: string | null
  city?: string | null
  country?: string | null
}): number {
  const checks = [
    !!profile.academicBackground,      // ~8%
    !!profile.degree,                  // ~8%
    !!profile.specialization,          // ~8%
    !!profile.institution,             // ~8%
    !!profile.favoriteSubjects,        // ~8%
    !!profile.skills,                  // ~8%
    !!profile.desiredSkills,           // ~8%
    !!profile.interests,               // ~8%
    !!profile.careerFields,            // ~8%
    // Career goals count even when the student is undecided — the point is
    // the question was answered, not that a career was chosen.
    !!profile.careerGoals || profile.careerUndecided === true, // ~8%
    !!profile.preferredMode,           // ~4%
    !!profile.budgetPreference,        // ~4%
    !!profile.city && !!profile.country, // ~8%
  ]
  const weightPerCheck = 100 / checks.length
  const completed = checks.filter(Boolean).length
  return Math.min(100, Math.round(completed * weightPerCheck))
}

// ---- Main service functions ----------------------------------------------

/**
 * Get the unified profile for the currently authenticated student.
 * If no profile exists, returns null.
 */
export async function getUnifiedProfile(): Promise<UnifiedProfile | null> {
  const user = await requireUser()
  return getUnifiedProfileByUserId(user.id)
}

/**
 * Get the unified profile by user ID (for server-side use).
 *
 * PHASE 9 (WP-3c): StudentProfile is RLS-protected — the phase3 policy
 * grants users their OWN profile via app.current_user_id, so the read runs
 * inside a user-scoped transaction. On SQLite this is a plain transaction.
 */
export async function getUnifiedProfileByUserId(userId: string): Promise<UnifiedProfile | null> {
  const profile = await withUserTransaction(userId, null, (tx) =>
    tx.studentProfile.findUnique({
      where: { userId },
      include: { academicRecords: { orderBy: { sortOrder: "asc" } } },
    }),
  )
  if (!profile) return null

  const academicBackground = profile.academicBackground || null
  const degree = profile.degree || null

  // Derive currentEducation and stream from academic background + degree
  const currentEducation =
    BACKGROUND_TO_EDUCATION_LEVEL[academicBackground || ""] ||
    profile.educationLevel ||
    "12th"
  const stream =
    (degree && inferStreamFromDegree(degree)) ||
    BACKGROUND_TO_STREAM[academicBackground || ""] ||
    "Science"

  const academicRecords: AcademicRecordData[] = profile.academicRecords.map((r) => ({
    id: r.id,
    level: r.level,
    qualification: r.qualification,
    institution: r.institution,
    board: r.board,
    stream: r.stream,
    subjects: safeParseArray(r.subjects),
    overallResult: r.overallResult,
    subjectMarks: safeParseObject(r.subjectMarks),
    status: r.status,
    currentYear: r.currentYear,
    yearOfCompletion: r.yearOfCompletion,
    backlogs: r.backlogs,
    highlights: safeParseArray(r.highlights),
    sortOrder: r.sortOrder,
    country: r.country,
    city: r.city,
    stateProvince: r.stateProvince,
    gradingScale: r.gradingScale,
    maxScore: r.maxScore,
    minPassScore: r.minPassScore,
    equivalentScore: r.equivalentScore,
    equivalentMethod: r.equivalentMethod,
    equivalentSource: r.equivalentSource,
    equivalentDate: r.equivalentDate,
    equivalentConfidence: r.equivalentConfidence,
    standardizedStage: r.standardizedStage,
    classificationNote: r.classificationNote,
    isCustomQualification: r.isCustomQualification,
    verificationStatus: r.verificationStatus,
  }))

  return {
    id: profile.id,
    userId: profile.userId,
    academicBackground,
    degree,
    specialization: profile.specialization || null,
    streamSubcategory: profile.streamSubcategory || null,
    institution: profile.institution || null,
    currentYear: profile.currentYear || null,
    graduationYear: profile.graduationYear || null,
    careerStatus: profile.careerStatus || null,
    academicRecords,
    currentEducation,
    stream,
    favoriteSubjects: safeParseArray(profile.favoriteSubjects),
    strongestSubjects: safeParseArray(profile.strongestSubjects),
    avoidSubjects: safeParseArray(profile.avoidSubjects),
    weakSubjects: safeParseArray(profile.weakSubjects),
    academicAchievements: safeParseArray(profile.academicAchievements),
    skills: safeParseArray(profile.skills),
    skillLevels: safeParseObject(profile.skillLevels),
    desiredSkills: safeParseArray(profile.desiredSkills),
    interests: safeParseArray(profile.interests),
    topInterests: safeParseArray(profile.topInterests),
    careerFields: safeParseArray(profile.careerFields),
    careerMotivations: safeParseArray(profile.careerMotivations),
    careerGoals: safeParseArray(profile.careerGoals),
    activitiesEnjoyed: safeParseArray(profile.activitiesEnjoyed),
    fieldsToExplore: safeParseArray(profile.fieldsToExplore),
    preferredIndustries: safeParseArray(profile.preferredIndustries),
    coursesConsidering: safeParseArray(profile.coursesConsidering),
    preferredMode: profile.preferredMode || "any",
    preferredDuration: profile.preferredDuration || "any",
    budgetPreference: profile.budgetPreference || "any",
    subjectProficiency: safeParseObject(profile.subjectProficiency),
    learningStylePreference: profile.learningStylePreference || null,
    workOrientation: profile.workOrientation || null,
    workStyle: profile.workStyle || null,
    dreamRole: profile.dreamRole || null,
    preferredQualification: profile.preferredQualification || null,
    shortTermGoals: profile.shortTermGoals || null,
    longTermGoals: profile.longTermGoals || null,
    higherEdPlans: profile.higherEdPlans || null,
    careerUndecided: profile.careerUndecided === true,
    scholarshipNeeded: profile.scholarshipNeeded === true,
    financialConstraints: profile.financialConstraints || null,
    admissionTimeline: profile.admissionTimeline || null,
    employmentStatus: profile.employmentStatus || null,
    workExperience: profile.workExperience || null,
    industryRole: profile.industryRole || null,
    examsPlanned: safeParseArray(profile.examsPlanned),
    studyDestination: profile.studyDestination || null,
    targetCountries: safeParseArray(profile.targetCountries),
    universityTier: profile.universityTier || null,
    intakeTerm: profile.intakeTerm || null,
    dateOfBirth: profile.dateOfBirth || null,
    gender: profile.gender || null,
    country: profile.country || null,
    educationCountry: profile.educationCountry || null,
    previousEducationCountry: profile.previousEducationCountry || null,
    educationSystem: profile.educationSystem || null,
    educationLevel: profile.educationLevel,
    currentQualification: profile.currentQualification,
    fieldOfInterest: profile.fieldOfInterest,
    preferredCountries: profile.preferredCountries,
    budgetRange: profile.budgetRange,
    careerGoalsLegacy: profile.careerGoals,
    profileCompletion: profile.profileCompletion,
    preferredLanguage: profile.preferredLanguage,
    city: profile.city,
    state: profile.state,
    phone: profile.phone,
    onboardingComplete: profile.onboardingComplete,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  }
}

/**
 * Update the unified profile. Merges with existing data.
 * Only updates provided fields — omitted fields are preserved.
 */
export async function updateUnifiedProfile(updates: {
  academicBackground?: string
  degree?: string
  specialization?: string
  streamSubcategory?: string
  institution?: string
  currentYear?: string
  graduationYear?: string
  careerStatus?: string
  favoriteSubjects?: string[]
  strongestSubjects?: string[]
  avoidSubjects?: string[]
  weakSubjects?: string[]
  academicAchievements?: string[]
  skills?: string[]
  skillLevels?: Record<string, string>
  desiredSkills?: string[]
  interests?: string[]
  topInterests?: string[]
  careerFields?: string[]
  careerMotivations?: string[]
  careerGoals?: string[]
  activitiesEnjoyed?: string[]
  fieldsToExplore?: string[]
  preferredIndustries?: string[]
  coursesConsidering?: string[]
  preferredMode?: string
  preferredDuration?: string
  budgetPreference?: string
  subjectProficiency?: Record<string, string>
  learningStylePreference?: string
  workOrientation?: string
  workStyle?: string
  preferredLanguage?: string
  city?: string
  state?: string
  country?: string
  dateOfBirth?: string
  gender?: string
  phone?: string
  dreamRole?: string
  preferredQualification?: string
  shortTermGoals?: string
  longTermGoals?: string
  higherEdPlans?: string
  careerUndecided?: boolean
  scholarshipNeeded?: boolean
  financialConstraints?: string
  admissionTimeline?: string
  employmentStatus?: string
  workExperience?: string
  industryRole?: string
  educationCountry?: string
  previousEducationCountry?: string
  educationSystem?: string
  academicRecords?: AcademicRecordData[]
}): Promise<UnifiedProfile> {
  const user = await requireUser()

  const data: Record<string, any> = {}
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
    if (updates[f as keyof typeof updates] !== undefined) {
      data[f] = updates[f as keyof typeof updates] as string
    }
  }
  const arrayFields = [
    "favoriteSubjects", "strongestSubjects", "avoidSubjects", "weakSubjects",
    "academicAchievements", "skills", "desiredSkills", "interests", "topInterests",
    "careerFields", "careerMotivations", "careerGoals", "activitiesEnjoyed",
    "fieldsToExplore", "preferredIndustries", "coursesConsidering",
  ]
  for (const f of arrayFields) {
    if (updates[f as keyof typeof updates] !== undefined) {
      data[f] = stringifyArray(updates[f as keyof typeof updates] as string[])
    }
  }
  if (updates.skillLevels !== undefined) {
    data.skillLevels = JSON.stringify(updates.skillLevels)
  }
  if (updates.subjectProficiency !== undefined) {
    data.subjectProficiency = JSON.stringify(updates.subjectProficiency)
  }
  if (updates.careerUndecided !== undefined) {
    data.careerUndecided = updates.careerUndecided
  }
  if (updates.scholarshipNeeded !== undefined) {
    data.scholarshipNeeded = updates.scholarshipNeeded
  }

  // PHASE 9 (WP-3c): the whole read-merge-upsert-replace flow runs inside a
  // single user-scoped transaction — StudentProfile is RLS-protected and the
  // phase3 policy grants the user their OWN rows via app.current_user_id
  // (WITH CHECK passes for the upsert create/update of their own profile).
  // AcademicRecord is policy-free but joins the same transaction so the
  // replace stays atomic. On SQLite this is a plain transaction.
  const profile = await withUserTransaction(user.id, null, async (tx) => {
    // Calculate profile completion after the update
    const existing = await tx.studentProfile.findUnique({ where: { userId: user.id } })
    const merged = { ...existing, ...data }
    data.profileCompletion = calculateProfileCompletion(merged)

    const upserted = await tx.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    })

    // Replace the academic history records when provided (the onboarding and
    // My Profile send the full list — keeps history in sync in one transaction).
    if (updates.academicRecords !== undefined) {
      // Preserve staff-set verification decisions across the replace: students
      // can never grant themselves verified / under-review statuses.
      const STAFF_STATUSES = new Set([
        "documents-submitted",
        "under-review",
        "verified",
        "verification-failed",
        "additional-info-required",
      ])
      const previous = await tx.academicRecord.findMany({
        where: { studentProfileId: upserted.id },
        select: { level: true, qualification: true, verificationStatus: true },
      })
      const staffStatuses = new Map(
        previous
          .filter((p) => STAFF_STATUSES.has(p.verificationStatus))
          .map((p) => [`${p.level}|${p.qualification || ""}`, p.verificationStatus])
      )
      const resolveVerification = (r: AcademicRecordData): string => {
        const staff = staffStatuses.get(`${r.level}|${r.qualification || ""}`)
        if (staff) return staff
        const incoming =
          r.verificationStatus && VERIFICATION_STATUSES_VALID.has(r.verificationStatus)
            ? r.verificationStatus
            : "self-reported"
        return STAFF_STATUSES.has(incoming) ? "self-reported" : incoming
      }
      await tx.academicRecord.deleteMany({ where: { studentProfileId: upserted.id } })
      if (updates.academicRecords.length > 0) {
        await tx.academicRecord.createMany({
          data: updates.academicRecords.map((r, i) => ({
            studentProfileId: upserted.id,
            level: r.level,
            qualification: r.qualification || null,
            institution: r.institution || null,
            board: r.board || null,
            stream: r.stream || null,
            subjects: r.subjects && r.subjects.length > 0 ? JSON.stringify(r.subjects) : null,
            overallResult: r.overallResult || null,
            subjectMarks: r.subjectMarks && Object.keys(r.subjectMarks).length > 0 ? JSON.stringify(r.subjectMarks) : null,
            status: r.status || "completed",
            currentYear: r.currentYear || null,
            yearOfCompletion: r.yearOfCompletion || null,
            backlogs: r.backlogs ?? null,
            highlights: r.highlights && r.highlights.length > 0 ? JSON.stringify(r.highlights) : null,
            country: r.country || null,
            city: r.city || null,
            stateProvince: r.stateProvince || null,
            gradingScale: r.gradingScale || null,
            maxScore: r.maxScore || null,
            minPassScore: r.minPassScore || null,
            equivalentScore: r.equivalentScore || null,
            equivalentMethod: r.equivalentMethod || null,
            equivalentSource: r.equivalentSource || null,
            equivalentDate: r.equivalentDate || null,
            equivalentConfidence: r.equivalentConfidence || null,
            isCustomQualification: r.isCustomQualification ?? null,
            verificationStatus: resolveVerification(r),
            // Standardized classification for the counsellor dashboard. Computed
            // from the catalogue; uncertain mappings surface a review flag.
            standardizedStage: r.standardizedStage || classifyQualification(r).stage,
            classificationNote:
              r.classificationNote ||
              (classifyQualification(r).needsReview ? "Classification requires counsellor review" : null),
            sortOrder: r.sortOrder ?? i,
          })),
        })
      }
    }

    return upserted
  })

  // Log activity (StudentActivity is policy-free — stays on the shared client)
  await logActivity(profile.id, "profile-update", undefined, "Profile updated").catch(() => {})

  // Re-fetch the full unified profile
  const unified = await getUnifiedProfileByUserId(user.id)
  return unified!
}

/**
 * Convert the unified profile to AssessmentAnswers format for the
 * Course Finder engine. This is the bridge that lets the Course Finder
 * use the shared profile without re-asking questions.
 */
export function profileToAssessmentAnswers(profile: UnifiedProfile): AssessmentAnswers {
  return {
    currentEducation: profile.currentEducation,
    stream: profile.stream,
    streamSubcategory: profile.streamSubcategory || undefined,
    academicBackground: profile.academicBackground || undefined,
    degree: profile.degree || undefined,
    specialization: profile.specialization || undefined,
    yearOfStudy: profile.currentYear || undefined,
    favoriteSubjects: profile.favoriteSubjects,
    strongestSubjects: profile.strongestSubjects,
    avoidSubjects: profile.avoidSubjects,
    subjectProficiency: profile.subjectProficiency as Record<string, "beginner" | "intermediate" | "advanced">,
    skills: profile.skills,
    skillLevels: profile.skillLevels as Record<string, "beginner" | "intermediate" | "advanced">,
    desiredSkills: profile.desiredSkills,
    interests: profile.interests,
    topInterests: profile.topInterests,
    careerFields: profile.careerFields,
    careerGoals: profile.careerGoals,
    careerMotivations: profile.careerMotivations,
    budget: profile.budgetPreference,
    preferredDuration: profile.preferredDuration,
    mode: profile.preferredMode,
  }
}

/**
 * Whether the saved profile already carries enough information to power the
 * AI Course Finder without re-asking the 7 assessment steps. The bar is low
 * by design: academic background plus at least one interests/skills signal.
 */
export function profilePowersFinder(profile: {
  academicBackground?: string | null
  favoriteSubjects?: string[]
  interests?: string[]
  skills?: string[]
  careerFields?: string[]
}): boolean {
  const hasBackground = !!profile.academicBackground
  const hasSignal =
    (profile.favoriteSubjects?.length ?? 0) > 0 ||
    (profile.interests?.length ?? 0) > 0 ||
    (profile.skills?.length ?? 0) > 0 ||
    (profile.careerFields?.length ?? 0) > 0
  return hasBackground && hasSignal
}

/**
 * Save an assessment result to the centralized database.
 * Preserves historical assessments for comparison.
 */
export async function saveAssessment(
  feature: "course-finder" | "career-predictor" | "career-match",
  answers: Record<string, unknown>,
): Promise<void> {
  const profile = await getUnifiedProfile()
  if (!profile) return

  await db.careerAssessment.create({
    data: {
      studentProfileId: profile.id,
      assessmentAnswers: JSON.stringify(answers),
      feature,
      completionStatus: "completed",
    },
  })

  await logActivity(profile.id, "assessment-completed", undefined, `${feature} assessment completed`).catch(() => {})
}

/**
 * Save course recommendations to the centralized database.
 */
export async function saveCourseRecommendations(
  recommendations: { id: string; title: string; score: number; reason?: string }[],
  feature = "course-finder",
): Promise<void> {
  const profile = await getUnifiedProfile()
  if (!profile) return

  // Save top 10 recommendations
  await db.courseRecommendation.createMany({
    data: recommendations.slice(0, 10).map((r) => ({
      studentProfileId: profile.id,
      courseId: r.id,
      courseTitle: r.title,
      matchScore: r.score,
      recommendationReason: r.reason || null,
      feature,
    })),
  })

  await logActivity(profile.id, "recommendations-generated", undefined, `${recommendations.length} course recommendations saved`).catch(() => {})
}

/**
 * Save career recommendations to the centralized database.
 */
export async function saveCareerRecommendations(
  recommendations: { careerId?: string; careerName: string; matchScore: number; explanation?: string[] }[],
  feature = "career-predictor",
): Promise<void> {
  const profile = await getUnifiedProfile()
  if (!profile) return

  await db.careerRecommendation.createMany({
    data: recommendations.slice(0, 10).map((r) => ({
      studentProfileId: profile.id,
      careerId: r.careerId || null,
      careerName: r.careerName,
      matchScore: r.matchScore,
      matchExplanation: r.explanation ? JSON.stringify(r.explanation) : null,
      feature,
    })),
  })

  await logActivity(profile.id, "recommendations-generated", undefined, `${recommendations.length} career recommendations saved`).catch(() => {})
}

/**
 * Log a student activity for the activity feed.
 */
export async function logActivity(
  studentProfileId: string,
  activityType: string,
  referenceId?: string,
  description?: string,
): Promise<void> {
  await db.studentActivity.create({
    data: {
      studentProfileId,
      activityType,
      referenceId: referenceId || null,
      description: description || null,
    },
  })
}

/**
 * Get recent student activity for the dashboard.
 */
export async function getRecentActivity(limit = 10): Promise<{
  id: string
  activityType: string
  description: string | null
  createdAt: Date
}[]> {
  const profile = await getUnifiedProfile()
  if (!profile) return []

  const activities = await db.studentActivity.findMany({
    where: { studentProfileId: profile.id },
    orderBy: { createdAt: "desc" },
    take: limit,
  })

  return activities.map((a) => ({
    id: a.id,
    activityType: a.activityType,
    description: a.description,
    createdAt: a.createdAt,
  }))
}
