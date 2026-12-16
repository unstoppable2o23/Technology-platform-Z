/**
 * Shared course parsing — converts a raw Prisma Course row (JSON strings)
 * into the MapCourse shape used by the recommendation engines and APIs.
 */

export type ParsedCourse = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  eligibility: string | null
  avgFees: string | null
  skills: string[]
  syllabus: string[]
  certifications: string[]
  careerProspects: string[]
}

export function parseCourseRich(value: string | null | undefined): {
  careerProspects: string[]
  skills: string[]
  syllabus: string[]
  certifications: string[]
} {
  const empty = { careerProspects: [] as string[], skills: [] as string[], syllabus: [] as string[], certifications: [] as string[] }
  if (!value) return empty
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return { ...empty, careerProspects: parsed.map(String) }
    if (typeof parsed === "object" && parsed !== null) {
      return {
        careerProspects: Array.isArray(parsed.jobs)
          ? parsed.jobs.map(String)
          : Array.isArray(parsed.careerProspects)
            ? parsed.careerProspects.map(String)
            : [],
        skills: Array.isArray(parsed.skills) ? parsed.skills.map(String) : [],
        syllabus: Array.isArray(parsed.syllabus) ? parsed.syllabus.map(String) : [],
        certifications: Array.isArray(parsed.certifications) ? parsed.certifications.map(String) : [],
      }
    }
    return empty
  } catch {
    return empty
  }
}

export function toParsedCourse(row: {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  eligibility: string | null
  avgFees: string | null
  careerProspects: string | null
}): ParsedCourse {
  const rich = parseCourseRich(row.careerProspects)
  return {
    id: row.id,
    title: row.title,
    level: row.level,
    field: row.field,
    description: row.description,
    duration: row.duration,
    mode: row.mode,
    eligibility: row.eligibility,
    avgFees: row.avgFees,
    skills: rich.skills,
    syllabus: rich.syllabus,
    certifications: rich.certifications,
    careerProspects: rich.careerProspects,
  }
}
