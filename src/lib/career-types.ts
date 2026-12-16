/**
 * Career record utilities — shared types and parsing helpers for the
 * Career library (140+ records). Every feature (AI Course Finder,
 * Future Career Predictor, Course↔Career mapping, dashboards) works
 * with these shapes so new careers added by administrators flow
 * through the whole platform automatically — no code changes required.
 */

export type CareerStage = {
  stage: string
  role?: string
  title?: string
  salaryRange?: string
  description?: string
}

/** Canonical shape of a career from the database (arrays parsed). */
export type DbCareer = {
  id: string
  name: string
  slug: string
  category: string
  icon: string | null
  summary: string
  description: string
  workNature: string
  keySkills: string[]
  educationPath: string[]
  careerPath: CareerStage[]
  avgSalary: string | null
  outlook: string | null
  relatedFields: string[]
  relatedExams: string[]
  pros: string[]
  cons: string[]
  isPublished: boolean
  createdAt?: string | Date
  updatedAt?: string | Date
}

/** Raw career row as stored by Prisma (JSON strings). */
export type RawCareerRow = {
  id: string
  name: string
  slug: string
  category: string
  icon: string | null
  summary: string
  description: string
  workNature: string
  keySkills: string
  educationPath: string
  careerPath: string
  avgSalary: string | null
  outlook: string | null
  relatedFields: string
  relatedExams: string | null
  pros: string | null
  cons: string | null
  isPublished: boolean
  createdAt?: Date
  updatedAt?: Date
}

export function safeParseArray(value: string | null | undefined): any[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** Convert a raw Prisma Career row into the canonical DbCareer shape. */
export function toDbCareer(row: RawCareerRow): DbCareer {
  const careerPath = safeParseArray(row.careerPath) as CareerStage[]
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    icon: row.icon,
    summary: row.summary,
    description: row.description,
    workNature: row.workNature,
    keySkills: safeParseArray(row.keySkills).map(String),
    educationPath: safeParseArray(row.educationPath).map(String),
    careerPath: Array.isArray(careerPath)
      ? careerPath.map((s) => ({
          stage: String(s?.stage ?? ""),
          role: s?.role ? String(s.role) : undefined,
          title: s?.title ? String(s.title) : undefined,
          salaryRange: s?.salaryRange ? String(s.salaryRange) : undefined,
          description: s?.description ? String(s.description) : undefined,
        }))
      : [],
    avgSalary: row.avgSalary,
    outlook: row.outlook,
    relatedFields: safeParseArray(row.relatedFields).map(String),
    relatedExams: safeParseArray(row.relatedExams).map(String),
    pros: safeParseArray(row.pros).map(String),
    cons: safeParseArray(row.cons).map(String),
    isPublished: row.isPublished,
  }
}
