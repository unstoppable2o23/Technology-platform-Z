/**
 * Student Profile Service — Shared Intelligence Layer
 * ===================================================
 * Central service for fetching and updating the unified student profile.
 * Used by AI Course Finder, Career Predictor, and Career Match.
 *
 * ENTER ONCE, USE EVERYWHERE — all three features consume this same service.
 */
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { BACKGROUND_TO_EDUCATION_LEVEL, BACKGROUND_TO_STREAM, inferStreamFromDegree } from "@/lib/academic-backgrounds"
import type { AssessmentAnswers } from "@/lib/course-finder"

// ---- Types ----------------------------------------------------------------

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
  // Derived for the engines
  currentEducation: string
  stream: string
  // JSON-array fields
  favoriteSubjects: string[]
  strongestSubjects: string[]
  avoidSubjects: string[]
  skills: string[]
  skillLevels: Record<string, string>
  desiredSkills: string[]
  interests: string[]
  topInterests: string[]
  careerFields: string[]
  careerMotivations: string[]
  careerGoals: string[]
  // Preferences
  preferredMode: string
  preferredDuration: string
  budgetPreference: string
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
  preferredMode?: string | null
  budgetPreference?: string | null
}): number {
  const checks = [
    !!profile.academicBackground,      // 12%
    !!profile.degree,                  // 10%
    !!profile.specialization,          // 8%
    !!profile.favoriteSubjects,        // 10%
    !!profile.skills,                  // 10%
    !!profile.desiredSkills,           // 8%
    !!profile.interests,               // 8%
    !!profile.careerFields,            // 8%
    !!profile.careerGoals,             // 8%
    !!profile.preferredMode,           // 6%
    !!profile.budgetPreference,        // 6%
    !!profile.preferredMode,           // 6%
  ]
  const weightPerCheck = Math.round(100 / checks.length)
  const completed = checks.filter(Boolean).length
  return Math.min(100, completed * weightPerCheck)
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
 */
export async function getUnifiedProfileByUserId(userId: string): Promise<UnifiedProfile | null> {
  const profile = await db.studentProfile.findUnique({
    where: { userId },
  })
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
    currentEducation,
    stream,
    favoriteSubjects: safeParseArray(profile.favoriteSubjects),
    strongestSubjects: safeParseArray(profile.strongestSubjects),
    avoidSubjects: safeParseArray(profile.avoidSubjects),
    skills: safeParseArray(profile.skills),
    skillLevels: safeParseObject(profile.skillLevels),
    desiredSkills: safeParseArray(profile.desiredSkills),
    interests: safeParseArray(profile.interests),
    topInterests: safeParseArray(profile.topInterests),
    careerFields: safeParseArray(profile.careerFields),
    careerMotivations: safeParseArray(profile.careerMotivations),
    careerGoals: safeParseArray(profile.careerGoals),
    preferredMode: profile.preferredMode || "any",
    preferredDuration: profile.preferredDuration || "any",
    budgetPreference: profile.budgetPreference || "any",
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
  skills?: string[]
  skillLevels?: Record<string, string>
  desiredSkills?: string[]
  interests?: string[]
  topInterests?: string[]
  careerFields?: string[]
  careerMotivations?: string[]
  careerGoals?: string[]
  preferredMode?: string
  preferredDuration?: string
  budgetPreference?: string
  preferredLanguage?: string
  city?: string
  state?: string
  phone?: string
}): Promise<UnifiedProfile> {
  const user = await requireUser()

  const data: Record<string, any> = {}
  const stringFields = [
    "academicBackground", "degree", "specialization", "streamSubcategory",
    "institution", "currentYear", "graduationYear", "careerStatus",
    "preferredMode", "preferredDuration", "budgetPreference",
    "preferredLanguage", "city", "state", "phone",
  ]
  for (const f of stringFields) {
    if (updates[f as keyof typeof updates] !== undefined) {
      data[f] = updates[f as keyof typeof updates] as string
    }
  }
  const arrayFields = [
    "favoriteSubjects", "strongestSubjects", "avoidSubjects",
    "skills", "desiredSkills", "interests", "topInterests",
    "careerFields", "careerMotivations", "careerGoals",
  ]
  for (const f of arrayFields) {
    if (updates[f as keyof typeof updates] !== undefined) {
      data[f] = stringifyArray(updates[f as keyof typeof updates] as string[])
    }
  }
  if (updates.skillLevels !== undefined) {
    data.skillLevels = JSON.stringify(updates.skillLevels)
  }

  // Calculate profile completion after the update
  const existing = await db.studentProfile.findUnique({ where: { userId: user.id } })
  const merged = { ...existing, ...data }
  data.profileCompletion = calculateProfileCompletion(merged)

  const profile = await db.studentProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
  })

  // Log activity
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
