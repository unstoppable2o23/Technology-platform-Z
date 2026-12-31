// ============================================================================
// PHASE 6 — Lightweight in-process rate limiter (sliding window)
// ============================================================================
// Guards sensitive endpoints (CSV import, communications, document upload,
// parent invitations, consent actions) against runaway/abusive calls.
//
// Scope note: the counter lives in the Node process — this protects a single
// server instance (the current deployment shape). Multi-instance production
// deployments should swap the store for Redis; the call sites stay unchanged.
// ============================================================================

type Bucket = {
  hits: number[]
}

const buckets = new Map<string, Bucket>()

// Periodically prune stale buckets so the map cannot grow unbounded.
let lastPrune = 0
function prune(now: number, windowMs: number) {
  if (now - lastPrune < Math.max(windowMs, 60_000)) return
  lastPrune = now
  for (const [key, bucket] of buckets) {
    bucket.hits = bucket.hits.filter((t) => now - t < windowMs)
    if (bucket.hits.length === 0) buckets.delete(key)
  }
}

export type RateLimitResult = {
  ok: boolean
  remaining: number
  retryAfterMs: number
}

/**
 * Consume one hit from the bucket `key`. Returns ok=false with a retry hint
 * when the caller exceeded `limit` hits within `windowMs`.
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  prune(now, windowMs)

  const bucket = buckets.get(key) ?? { hits: [] }
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs)

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0]
    buckets.set(key, bucket)
    return {
      ok: false,
      remaining: 0,
      retryAfterMs: Math.max(1, windowMs - (now - oldest)),
    }
  }

  bucket.hits.push(now)
  buckets.set(key, bucket)
  return { ok: true, remaining: limit - bucket.hits.length, retryAfterMs: 0 }
}

/** Threw by call sites when the limit is exceeded (mapped to HTTP 429). */
export class RateLimitExceeded extends Error {
  status = 429
  code = "RATE_LIMITED"
  retryAfterMs: number
  constructor(retryAfterMs: number) {
    super("Too many requests — please retry shortly.")
    this.retryAfterMs = retryAfterMs
  }
}

/** Assert helper for API routes. */
export function assertRateLimit(key: string, limit: number, windowMs: number): void {
  const res = rateLimit(key, limit, windowMs)
  if (!res.ok) throw new RateLimitExceeded(res.retryAfterMs)
}
