/**
 * Recommendation configuration — reads scoring weights from the SystemConfig
 * table so administrators can tune the engines from the Admin Panel without
 * code changes. Falls back to built-in defaults when no config exists.
 * Results are cached briefly to avoid a DB round-trip on every request.
 */

import { db } from "@/lib/db"
import { DEFAULT_CAREER_WEIGHTS, type PredictorWeights } from "./career-matcher"

export type FinderWeights = {
  educationLevel: number
  fieldInterest: number
  skillsAlignment: number
  budget: number
  duration: number
  careerGoal: number
  mode: number
}

export const DEFAULT_FINDER_WEIGHTS: FinderWeights = {
  educationLevel: 20,
  fieldInterest: 25,
  skillsAlignment: 20,
  budget: 10,
  duration: 8,
  careerGoal: 12,
  mode: 5,
}

export type RecommendationConfig = {
  careerPredictor: PredictorWeights
  courseFinder: FinderWeights
}

export const DEFAULT_CONFIG: RecommendationConfig = {
  careerPredictor: DEFAULT_CAREER_WEIGHTS,
  courseFinder: DEFAULT_FINDER_WEIGHTS,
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

export async function getRecommendationConfig(): Promise<RecommendationConfig> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.config
  try {
    let row: { key: string; value: string } | null = null
    try {
      row = await db.systemConfig.findUnique({ where: { key: "recommendation_weights" } })
    } catch {
      // First run on a database without the table yet — create it and retry.
      await db.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS "SystemConfig" (
           "key" TEXT NOT NULL PRIMARY KEY,
           "value" TEXT NOT NULL,
           "updatedAt" TIMESTAMP(3) NOT NULL
         )`
      )
      row = null
    }
    let config = DEFAULT_CONFIG
    if (row?.value) {
      const parsed = JSON.parse(row.value)
      config = {
        careerPredictor: clampWeights(parsed.careerPredictor, DEFAULT_CAREER_WEIGHTS),
        courseFinder: clampFinder(parsed.courseFinder, DEFAULT_FINDER_WEIGHTS),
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
