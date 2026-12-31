// ============================================================================
// PHASE 6 — Lightweight rate limiter (sliding window, pluggable store)
// ============================================================================
// Guards sensitive endpoints (CSV import, communications, document upload,
// parent invitations, consent actions) against runaway/abusive calls.
//
// Scope note (PHASE 9 update): the counter lives in a pluggable store.
//   • Default — in-process memory (unchanged Phase 6 behaviour): protects a
//     single server instance. In-memory counters are NOT shared across
//     instances/runtimes (and Next.js middleware runs in its own edge
//     isolate), so per-IP/per-account limits are per-instance until a shared
//     store is configured.
//   • Optional — Upstash Redis REST store: activated ONLY when BOTH
//     UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set. Uses
//     fetch-based INCR+EXPIRE via the /pipeline endpoint (no SDK). Multi-
//     instance correctness is only guaranteed with this shared store.
//   • Store failures fail OPEN with a logged warning (availability over
//     strictness) — documented in docs/phase9-security-completion.md.
// Existing synchronous call sites keep working unchanged via rateLimit().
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

// ============================================================================
// PHASE 9 — Shared rate-limit store abstraction
// ============================================================================
// A RateLimitStore implements hit (consume), peek (inspect without consuming,
// used by the login lockout check) and reset (clear, used on login success).
// The default MemoryRateLimitStore reuses the Phase 6 sliding-window buckets,
// so behaviour for existing call sites is byte-identical.

export type RateLimitPeek = { count: number; retryAfterMs: number }

export interface RateLimitStore {
  /** Consume one hit; ok=false + retryAfterMs when over the limit. */
  hit(key: string, limit: number, windowMs: number): Promise<RateLimitResult>
  /** Read the current window count WITHOUT consuming a hit. */
  peek(key: string, windowMs: number): Promise<RateLimitPeek>
  /** Clear the counter (e.g. clear login lockout on successful login). */
  reset(key: string): Promise<void>
}

/** In-process sliding-window store — same buckets the sync rateLimit() uses. */
export class MemoryRateLimitStore implements RateLimitStore {
  async hit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    return rateLimit(key, limit, windowMs)
  }

  async peek(key: string, windowMs: number): Promise<RateLimitPeek> {
    const now = Date.now()
    const bucket = buckets.get(key)
    if (!bucket) return { count: 0, retryAfterMs: 0 }
    const hits = bucket.hits.filter((t) => now - t < windowMs)
    if (hits.length === 0) return { count: 0, retryAfterMs: 0 }
    return {
      count: hits.length,
      retryAfterMs: Math.max(1, windowMs - (now - hits[0])),
    }
  }

  async reset(key: string): Promise<void> {
    buckets.delete(key)
  }
}

/**
 * Upstash Redis REST store — fetch-based, no SDK, works in Node AND the
 * Next.js edge runtime (which is where the middleware login throttle runs).
 * Fixed-window INCR + EXPIRE(NX) counters via the /pipeline endpoint; the
 * remaining TTL doubles as the retry hint.
 */
export class UpstashRestRateLimitStore implements RateLimitStore {
  private readonly url: string
  private readonly token: string

  constructor(url: string, token: string) {
    this.url = url.replace(/\/+$/, "")
    this.token = token
  }

  private async pipeline(commands: Array<[string, ...string[]]>): Promise<Array<{ result: unknown } | null>> {
    const res = await fetch(`${this.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      cache: "no-store",
    })
    if (!res.ok) throw new Error(`Upstash pipeline HTTP ${res.status}`)
    const json = (await res.json()) as Array<{ result: unknown } | null>
    if (!Array.isArray(json) || json.length !== commands.length) {
      throw new Error("Upstash pipeline response shape mismatch")
    }
    return json
  }

  private static toInt(value: unknown): number {
    const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10)
    return Number.isFinite(n) ? n : 0
  }

  async hit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const ttlSeconds = Math.max(1, Math.ceil(windowMs / 1000))
    const out = await this.pipeline([
      ["INCR", key],
      ["EXPIRE", key, String(ttlSeconds), "NX"],
      ["PTTL", key],
    ])
    const count = UpstashRestRateLimitStore.toInt(out[0]?.result)
    const pttl = UpstashRestRateLimitStore.toInt(out[2]?.result)
    // PTTL of -1 (no expiry) / missing → fall back to the full window.
    const retryAfterMs = count > 0 && pttl > 0 ? pttl : windowMs
    if (count > limit) {
      return { ok: false, remaining: 0, retryAfterMs: Math.max(1, retryAfterMs) }
    }
    return { ok: true, remaining: Math.max(0, limit - count), retryAfterMs: 0 }
  }

  async peek(key: string, windowMs: number): Promise<RateLimitPeek> {
    const out = await this.pipeline([
      ["GET", key],
      ["PTTL", key],
    ])
    const raw = out[0]?.result
    const count = raw === null || raw === undefined ? 0 : UpstashRestRateLimitStore.toInt(raw)
    if (count <= 0) return { count: 0, retryAfterMs: 0 }
    const pttl = UpstashRestRateLimitStore.toInt(out[1]?.result)
    return {
      count,
      retryAfterMs: Math.max(1, pttl > 0 ? pttl : windowMs),
    }
  }

  async reset(key: string): Promise<void> {
    await this.pipeline([["DEL", key]])
  }
}

// --- Store selection + fail-open wrappers ---------------------------------

const memoryStore = new MemoryRateLimitStore()
let upstashStore: UpstashRestRateLimitStore | null = null

/** True when BOTH Upstash REST env vars are configured (shared store active). */
export function isSharedRateLimitStoreConfigured(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)
}

/**
 * The store used by async call sites. Upstash REST only when BOTH env vars
 * are set; otherwise in-memory. NEVER throws — store failures fail open.
 */
export function getRateLimitStore(): RateLimitStore {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (url && token) {
    if (!upstashStore) upstashStore = new UpstashRestRateLimitStore(url, token)
    return upstashStore
  }
  return memoryStore
}

// Warn-dedupe so a down store does not flood the logs (once per 60s).
let lastStoreWarnAt = 0
function warnFailOpen(scope: string, key: string, err: unknown) {
  const now = Date.now()
  if (now - lastStoreWarnAt < 60_000) return
  lastStoreWarnAt = now
  const detail = err instanceof Error ? err.message : String(err)
  console.warn(
    `[rate-limit] store failure (fail-open) scope=${scope} key=${key} error=${detail}` +
      ` — per-IP/account limits are enforced per-instance in memory mode; multi-instance deployments must set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN`,
  )
}

/** Consume one hit via the shared store. Fails OPEN on store errors. */
export async function rateLimitAsync(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  try {
    return await getRateLimitStore().hit(key, limit, windowMs)
  } catch (err) {
    warnFailOpen("hit", key, err)
    return { ok: true, remaining: limit, retryAfterMs: 0 }
  }
}

/** Read the current window count WITHOUT consuming. Fails OPEN (count 0). */
export async function peekRateLimit(key: string, windowMs: number): Promise<RateLimitPeek> {
  try {
    return await getRateLimitStore().peek(key, windowMs)
  } catch (err) {
    warnFailOpen("peek", key, err)
    return { count: 0, retryAfterMs: 0 }
  }
}

/** Clear a counter via the shared store. Fails OPEN (clear is best-effort). */
export async function resetRateLimit(key: string): Promise<void> {
  try {
    await getRateLimitStore().reset(key)
  } catch (err) {
    warnFailOpen("reset", key, err)
  }
}
