/**
 * Recommendation configuration — reads scoring weights from the SystemConfig
 * table so administrators can tune the engines from the Admin Panel without
 * code changes. Falls back to built-in defaults when no config exists.
 * Results are cached briefly to avoid a DB round-trip on every request.
 */

import { db } from "@/lib/db"
import { DEFAULT_CAREER_WEIGHTS, type PredictorWeights } from "./career-matcher"
import { DEFAULT_SEARCH_WEIGHTS, type SearchWeights } from "./conversational-search"

export type FinderWeights = {
  /** Education level + eligibility (20%) */
  educationEligibility: number
  /** Subject compatibility (15%) */
  subject: number
  /** Career goal alignment (20%) */
  careerGoal: number
  /** Interest compatibility (15%) */
  interest: number
  /** Skills compatibility (10%) */
  skills: number
  /** Budget compatibility (10%) */
  budget: number
  /** Duration + preferred mode (10%) */
  durationMode: number
}

export const DEFAULT_FINDER_WEIGHTS: FinderWeights = {
  educationEligibility: 20,
  subject: 15,
  careerGoal: 20,
  interest: 15,
  skills: 10,
  budget: 10,
  durationMode: 10,
}

export type RecommendationConfig = {
  careerPredictor: PredictorWeights
  courseFinder: FinderWeights
  /** Conversational search relevance weights (name/subject/interest/…) */
  searchWeights: SearchWeights
  /**
   * Admin-defined synonym groups for the conversational search — an array of
   * string groups, e.g. [["genai", "generative ai", "llm"]]. Merged with the
   * built-in dictionary so admins only ADD synonyms, never remove defaults.
   */
  searchSynonyms: string[][]
}

export const DEFAULT_CONFIG: RecommendationConfig = {
  careerPredictor: DEFAULT_CAREER_WEIGHTS,
  courseFinder: DEFAULT_FINDER_WEIGHTS,
  searchWeights: DEFAULT_SEARCH_WEIGHTS,
  searchSynonyms: [],
}

const CACHE_TTL_MS = 30_000
let cache: { at: number; config: RecommendationConfig } | null = null

function clampWeights(w: Partial<PredictorWeights>, fallback: PredictorWeights): PredictorWeights {
  const merged = { ...fallback, ...w }
  const total = Object.values(merged).reduce((a, b) => a + (Number(b) || 0), 0)
  if (total <= 0) return fallback
  return merged
}

function clampFinder(w: Partial<FinderWeights>, fallback: FinderWeights): FinderWeights {
  const merged = { ...fallback, ...w }
  const total = Object.values(merged).reduce((a, b) => a + (Number(b) || 0), 0)
  if (total <= 0) return fallback
  return merged
}

function clampSearchWeights(w: Record<string, unknown>, fallback: SearchWeights): SearchWeights {
  const merged = { ...fallback }
  for (const key of Object.keys(fallback) as (keyof SearchWeights)[]) {
    const n = Number(w[key])
    if (Number.isFinite(n) && n >= 0 && n <= 100) merged[key] = n
  }
  const total = Object.values(merged).reduce((a, b) => a + (Number(b) || 0), 0)
  if (total <= 0) return fallback
  return merged
}

function parseSynonymGroups(raw: unknown): string[][] {
  if (!Array.isArray(raw)) return []
  const groups: string[][] = []
  for (const g of raw) {
    if (
      Array.isArray(g) &&
      g.length >= 2 &&
      g.every((x) => typeof x === "string" && x.trim().length > 0)
    ) {
      groups.push(g.map((x) => x.trim().toLowerCase()))
    }
  }
  return groups
}

export async function getRecommendationConfig(): Promise<RecommendationConfig> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.config
  try {
    let rows: { key: string; value: string }[] = []
    try {
      rows = await db.systemConfig.findMany({
        where: { key: { in: ["recommendation_weights", "search_synonyms"] } },
      })
    } catch {
      // First run on a database without the table yet — create it and retry.
      await db.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS "SystemConfig" (
           "key" TEXT NOT NULL PRIMARY KEY,
           "value" TEXT NOT NULL,
           "updatedAt" TIMESTAMP(3) NOT NULL
         )`
      )
      rows = []
    }
    let config = DEFAULT_CONFIG
    const weightsRow = rows.find((r) => r.key === "recommendation_weights")
    if (weightsRow?.value) {
      const parsed = JSON.parse(weightsRow.value)
      config = {
        careerPredictor: clampWeights(parsed.careerPredictor, DEFAULT_CAREER_WEIGHTS),
        courseFinder: clampFinder(parsed.courseFinder, DEFAULT_FINDER_WEIGHTS),
        searchWeights: clampSearchWeights(parsed.searchWeights ?? {}, DEFAULT_SEARCH_WEIGHTS),
        searchSynonyms: config.searchSynonyms,
      }
    }
    const synonymsRow = rows.find((r) => r.key === "search_synonyms")
    if (synonymsRow?.value) {
      try {
        const parsed = JSON.parse(synonymsRow.value)
        config = { ...config, searchSynonyms: parseSynonymGroups(parsed) }
      } catch {
        // Malformed synonyms JSON — keep built-ins only.
      }
    }
    cache = { at: Date.now(), config }
    return config
  } catch {
    return DEFAULT_CONFIG
  }
}

export function invalidateConfigCache() {
  cache = null
}
