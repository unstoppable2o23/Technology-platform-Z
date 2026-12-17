/**
 * Skill Intelligence Service — Shared Skill Management
 * ===================================================
 * Central service for managing student skills across all features.
 * Handles CRUD operations, proficiency, skill gaps, and suggestions.
 */
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { SKILL_TAXONOMY, ALL_SKILLS, searchSkills, suggestDesiredSkills } from "@/lib/skill-taxonomy"
import { logActivity } from "@/lib/student-profile-service"

// ---- Types ----------------------------------------------------------------

export type StudentSkillEntry = {
  id: string
  skillName: string
  categoryId: string | null
  proficiencyLevel: string
  skillStatus: string // have, want, learning, completed
  priority: number
  source: string | null
  createdAt: Date
  updatedAt: Date
}

export type SkillWithCategory = {
  id: string
  name: string
  categoryId: string
  categoryName: string
  categoryIcon: string | null
  active: boolean
}

// ---- Skill Catalog Services ----------------------------------------------

/**
 * Get the full skill catalog (categories + skills) from the DB.
 * Falls back to the static taxonomy if DB is empty.
 */
export async function getSkillCatalog(): Promise<{
  categories: { id: string; name: string; icon: string | null; skills: SkillWithCategory[] }[]
}> {
  try {
    const categories = await db.skillCategory.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      include: {
        skills: {
          where: { active: true },
          orderBy: { name: "asc" },
        },
      },
    })

    if (categories.length === 0) {
      // Fallback to static taxonomy
      return {
        categories: SKILL_TAXONOMY.map((cat) => ({
          id: cat.id,
          name: cat.label,
          icon: cat.icon,
          skills: cat.skills.map((s) => ({
            id: s,
            name: s,
            categoryId: cat.id,
            categoryName: cat.label,
            categoryIcon: cat.icon,
            active: true,
          })),
        })),
      }
    }

    return {
      categories: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        icon: cat.icon,
        skills: cat.skills.map((s) => ({
          id: s.id,
          name: s.name,
          categoryId: cat.id,
          categoryName: cat.name,
          categoryIcon: cat.icon,
          active: s.active,
        })),
      })),
    }
  } catch {
    // DB not available — return static taxonomy
    return {
      categories: SKILL_TAXONOMY.map((cat) => ({
        id: cat.id,
        name: cat.label,
        icon: cat.icon,
        skills: cat.skills.map((s) => ({
          id: s,
          name: s,
          categoryId: cat.id,
          categoryName: cat.label,
          categoryIcon: cat.icon,
          active: true,
        })),
      })),
    }
  }
}

/**
 * Search skills by query (uses static taxonomy for speed).
 */
export function searchSkillCatalog(query: string) {
  return searchSkills(query)
}

// ---- Student Skill Services ----------------------------------------------

/**
 * Get all skills for the current student, grouped by status.
 */
export async function getStudentSkills(): Promise<{
  have: StudentSkillEntry[]
  want: StudentSkillEntry[]
  learning: StudentSkillEntry[]
  completed: StudentSkillEntry[]
}> {
  const user = await requireUser()
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
  if (!profile) return { have: [], want: [], learning: [], completed: [] }

  const skills = await db.studentSkill.findMany({
    where: { studentProfileId: profile.id },
    orderBy: { createdAt: "desc" },
  })

  return {
    have: skills.filter((s) => s.skillStatus === "have"),
    want: skills.filter((s) => s.skillStatus === "want"),
    learning: skills.filter((s) => s.skillStatus === "learning"),
    completed: skills.filter((s) => s.skillStatus === "completed"),
  }
}

/**
 * Add a skill to the student's profile.
 * Prevents duplicates (same skill + same status).
 */
export async function addStudentSkill(params: {
  skillName: string
  proficiencyLevel?: string
  skillStatus?: string
  priority?: number
  source?: string
}): Promise<StudentSkillEntry> {
  const user = await requireUser()
  const profile = await db.studentProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id },
    update: {},
  })

  // Look up skill in catalog to get skillId + categoryId
  const catalogSkill = await db.skill.findUnique({ where: { name: params.skillName } })
  const category = catalogSkill ? await db.skill.findUnique({ where: { name: params.skillName } }) : null

  const skill = await db.studentSkill.upsert({
    where: {
      studentProfileId_skillName_skillStatus: {
        studentProfileId: profile.id,
        skillName: params.skillName,
        skillStatus: params.skillStatus || "have",
      },
    },
    create: {
      studentProfileId: profile.id,
      skillName: params.skillName,
      skillId: catalogSkill?.id || null,
      categoryId: catalogSkill?.categoryId || null,
      proficiencyLevel: params.proficiencyLevel || "intermediate",
      skillStatus: params.skillStatus || "have",
      priority: params.priority || 0,
      source: params.source || "self-reported",
    },
    update: {
      proficiencyLevel: params.proficiencyLevel || "intermediate",
      priority: params.priority || 0,
    },
  })

  // Also update the JSON array on StudentProfile for fast engine access
  await syncSkillsToProfile(profile.id)

  await logActivity(profile.id, "skill-added", skill.id, `Added skill: ${params.skillName} (${params.skillStatus || "have"})`).catch(() => {})

  return {
    id: skill.id,
    skillName: skill.skillName,
    categoryId: skill.categoryId,
    proficiencyLevel: skill.proficiencyLevel,
    skillStatus: skill.skillStatus,
    priority: skill.priority,
    source: skill.source,
    createdAt: skill.createdAt,
    updatedAt: skill.updatedAt,
  }
}

/**
 * Remove a skill from the student's profile.
 */
export async function removeStudentSkill(skillName: string, skillStatus: string): Promise<void> {
  const user = await requireUser()
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
  if (!profile) return

  await db.studentSkill.deleteMany({
    where: {
      studentProfileId: profile.id,
      skillName,
      skillStatus,
    },
  })

  await syncSkillsToProfile(profile.id)

  await logActivity(profile.id, "skill-removed", undefined, `Removed skill: ${skillName} (${skillStatus})`).catch(() => {})
}

/**
 * Update proficiency for a student skill.
 */
export async function updateSkillProficiency(
  skillName: string,
  proficiencyLevel: string,
): Promise<void> {
  const user = await requireUser()
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
  if (!profile) return

  await db.studentSkill.updateMany({
    where: {
      studentProfileId: profile.id,
      skillName,
    },
    data: { proficiencyLevel },
  })

  await syncSkillsToProfile(profile.id)
}

/**
 * Sync the StudentSkill table to the JSON array fields on StudentProfile
 * for fast engine access (the engines read JSON arrays, not the table).
 */
async function syncSkillsToProfile(profileId: string): Promise<void> {
  const allSkills = await db.studentSkill.findMany({
    where: { studentProfileId: profileId },
  })

  const have = allSkills.filter((s) => s.skillStatus === "have").map((s) => s.skillName)
  const want = allSkills.filter((s) => s.skillStatus === "want").map((s) => s.skillName)
  const learning = allSkills.filter((s) => s.skillStatus === "learning").map((s) => s.skillName)

  const skillLevels: Record<string, string> = {}
  for (const s of allSkills.filter((s) => s.skillStatus === "have")) {
    skillLevels[s.skillName] = s.proficiencyLevel
  }

  await db.studentProfile.update({
    where: { id: profileId },
    data: {
      skills: JSON.stringify(have),
      desiredSkills: JSON.stringify([...want, ...learning]),
      skillLevels: JSON.stringify(skillLevels),
    },
  })
}

/**
 * Suggest skills for the student to develop, based on their background
 * and career fields. Uses the static taxonomy's suggestion engine.
 */
export async function suggestSkillsToDevelop(limit = 12): Promise<string[]> {
  const user = await requireUser()
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
  if (!profile) return []

  const currentSkills = JSON.parse(profile.skills || "[]")
  const careerFields = JSON.parse(profile.careerFields || "[]")
  const academicBackground = profile.academicBackground || "12th-science"

  return suggestDesiredSkills(academicBackground, careerFields, currentSkills, limit)
}

/**
 * Identify skill gaps — skills needed for a career that the student doesn't have.
 */
export function identifySkillGap(
  careerKeySkills: string[],
  studentSkills: string[],
): { have: string[]; missing: string[] } {
  const have: string[] = []
  const missing: string[] = []
  for (const skill of careerKeySkills) {
    if (studentSkills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
      have.push(skill)
    } else {
      missing.push(skill)
    }
  }
  return { have, missing }
}
