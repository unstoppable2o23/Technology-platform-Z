import { db } from "@/lib/db"

type DbClient = typeof db | Parameters<Parameters<typeof db.$transaction>[0]>[0]

/**
 * Counsellor shared helpers
 * =========================
 * Pure helpers used by the counsellor API routes: profile completion
 * analysis (which fields are missing) and share-consent resolution.
 */

// ---- Profile completion analysis ----------------------------------------

/** Weighted profile sections — must stay in sync with the UI's ring. */
export const PROFILE_SECTIONS: { key: string; label: string; weight: number; fields: string[] }[] = [
  { key: "academicBackground", label: "Academic background", weight: 15, fields: ["academicBackground", "degree"] },
  { key: "specialization", label: "Specialization / stream", weight: 10, fields: ["specialization", "streamSubcategory"] },
  { key: "subjects", label: "Favourite & strong subjects", weight: 12, fields: ["favoriteSubjects"] },
  { key: "skills", label: "Current skills", weight: 12, fields: ["skills"] },
  { key: "desiredSkills", label: "Skills to develop", weight: 10, fields: ["desiredSkills"] },
  { key: "interests", label: "Interests", weight: 10, fields: ["interests"] },
  { key: "careerFields", label: "Career field preferences", weight: 10, fields: ["careerFields"] },
  { key: "careerGoals", label: "Career goals", weight: 12, fields: ["careerGoals", "careerObjective"] },
  { key: "preferences", label: "Study mode & budget", weight: 9, fields: ["preferredMode", "budgetPreference"] },
]

function sectionFilled(p: Record<string, unknown>, fields: string[]): boolean {
  return fields.every((f) => {
    const v = p[f]
    if (v === null || v === undefined) return false
    if (typeof v === "string") {
      const t = v.trim()
      if (!t || t === "[]") return false
      // JSON arrays need at least one item
      if (t.startsWith("[")) {
        try {
          return (JSON.parse(t) as unknown[]).length > 0
        } catch {
          return false
        }
      }
      return true
    }
    return true
  })
}

/** Profile completion percentage (0-100), consistent across the app. */
export function computeProfileCompletion(p: Record<string, unknown>): number {
  const total = PROFILE_SECTIONS.reduce((s, x) => s + x.weight, 0)
  const filled = PROFILE_SECTIONS.filter((s) => sectionFilled(p, s.fields))
  const got = filled.reduce((s, x) => s + x.weight, 0)
  return Math.round((got / total) * 100)
}

/** Human-readable list of what's still missing from the profile. */
export function missingProfileSections(p: Record<string, unknown>): string[] {
  return PROFILE_SECTIONS.filter((s) => !sectionFilled(p, s.fields)).map((s) => s.label)
}

// ---- Share consent --------------------------------------------------------

export type ConsentMap = {
  shareProfile: boolean
  shareAssessments: boolean
  shareRecommendations: boolean
  shareProgress: boolean
}

export const DEFAULT_CONSENT: ConsentMap = {
  shareProfile: true,
  shareAssessments: true,
  shareRecommendations: true,
  shareProgress: true,
}

/**
 * Resolve the student's share consent. If no record exists, sharing is
 * ON by default (counsellors can guide effectively; students may opt out).
 *
 * PHASE 9 (WP-3c): `client` is optional — pass the transaction client when
 * the read must run inside a user/tenant transaction. ProfileShareConsent
 * has no RLS policy today, but routing it through the caller's transaction
 * keeps it consistent with the student-profile scope it belongs to.
 */
export async function getShareConsent(studentProfileId: string, client: DbClient = db): Promise<ConsentMap> {
  const row = await client.profileShareConsent.findUnique({
    where: { studentProfileId },
  })
  if (!row) return { ...DEFAULT_CONSENT }
  return {
    shareProfile: row.shareProfile,
    shareAssessments: row.shareAssessments,
    shareRecommendations: row.shareRecommendations,
    shareProgress: row.shareProgress,
  }
}
