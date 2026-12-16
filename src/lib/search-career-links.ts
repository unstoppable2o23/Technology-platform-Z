/**
 * Career links for conversational search results.
 * ------------------------------------------------
 * Wraps the two-way course↔career mapping engine (course → careers
 * direction) and prioritises the careers the student actually mentioned in
 * their query so the most relevant career pathways surface first.
 */

import type { DbCareer } from "./career-types"
import { getCareersForCourse, type CareerLink, type MapCourse } from "./course-career-map"
import type { SearchCourse, DetectedCareer } from "./conversational-search"

export type SearchCareerLink = CareerLink

export function getCareersForCareerLinks(
  course: SearchCourse,
  careers: DbCareer[],
  detectedCareers: DetectedCareer[],
  limit = 4,
): SearchCareerLink[] {
  const mapCourse: MapCourse = {
    id: course.id,
    title: course.title,
    level: course.level,
    field: course.field,
    description: course.description,
    duration: course.duration,
    mode: course.mode,
    eligibility: course.eligibility,
    avgFees: course.avgFees,
    skills: course.skills,
    syllabus: course.syllabus,
    certifications: course.certifications,
    careerProspects: course.careerProspects,
    country: course.country ?? null,
  }

  const links = getCareersForCourse(mapCourse, careers, limit + detectedCareers.length)

  // Careers the student named in the query come first.
  const detectedIds = new Set(detectedCareers.map((d) => d.id))
  const detectedLinks = links.filter((l) => detectedIds.has(l.career.id))
  const others = links.filter((l) => !detectedIds.has(l.career.id))

  const result = [...detectedLinks, ...others]
    .slice(0, limit)
    .map((l) =>
      detectedIds.has(l.career.id)
        ? { ...l, reason: `You mentioned this career — ${l.reason.charAt(0).toLowerCase()}${l.reason.slice(1)}` }
        : l,
    )

  return result
}
