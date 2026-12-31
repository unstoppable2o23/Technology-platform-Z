// ============================================================================
// PHASE 9 (WP-4) — Storage service: Supabase Storage adapter (pure fetch)
// ============================================================================
// ZERO new dependencies: every call is plain fetch against the Supabase
// Storage REST surface (service-role key in the Authorization header):
//
//   upload    POST   {url}/storage/v1/object/{bucket}/{key}   x-upsert: true
//   download  GET    {url}/storage/v1/object/authenticated/{bucket}/{key}
//   sign      POST   {url}/storage/v1/object/sign/{bucket}/{key}  {expireInSeconds}
//   delete    DELETE {url}/storage/v1/object/{bucket}/{key}
//
// Security posture:
//   - The service-role key travels ONLY in the Authorization header of
//     server-side calls — never in URLs, never in errors, never in logs.
//   - signedUrl() does NOT return provider presigned URLs to callers. It
//     validates provider-side signability (the /object/sign POST, which also
//     fails early when the object is absent) and then returns the app's own
//     audited /api/files/{token} route. A Supabase signed URL is a bearer
//     credential that would bypass tenant checks, permissions and the
//     DocumentAccessLog — so it is deliberately discarded.
//   - Keys are validated (keys.ts) and percent-encoded PER SEGMENT, so a key
//     can never rewrite the bucket or object path via encoding tricks.
//   - Every request has a 15s AbortController timeout; non-2xx responses
//     raise honest StorageErrors with a truncated, redacted body snippet.
// ============================================================================

import { StorageError } from "./errors"
import { encodeKeySegments } from "./keys"
import { createSignedFileUrl } from "./signed"
import type { SignedUrlResult, StoragePutMeta } from "./types"

export const SUPABASE_REQUEST_TIMEOUT_MS = 15_000

const MAX_BODY_SNIPPET = 200

export type SupabaseStorageConfig = {
  /** e.g. https://xyzcompany.supabase.co (no trailing slash) */
  url: string
  /** storage bucket name (private — never web-served) */
  bucket: string
  /** service_role key — server-side only */
  serviceKey: string
}

/** Truncate + scrub a provider error body before embedding it in an error. */
function redactBodySnippet(body: string): string {
  const flat = body.replace(/\s+/g, " ").trim()
  const scrubbed = flat.replace(/ey[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/g, "[redacted-jwt]")
  return scrubbed.length > MAX_BODY_SNIPPET ? scrubbed.slice(0, MAX_BODY_SNIPPET) + "…" : scrubbed
}

export class SupabaseStorage {
  readonly provider = "SUPABASE" as const

  private readonly url: string
  private readonly bucket: string
  private readonly serviceKey: string

  constructor(config: SupabaseStorageConfig) {
    const url = (config.url || "").trim().replace(/\/+$/, "")
    const bucket = (config.bucket || "").trim()
    const serviceKey = (config.serviceKey || "").trim()
    if (!url || !/^https?:\/\//.test(url)) {
      throw new StorageError("SUPABASE_URL must be an absolute http(s) project URL", {
        code: "MISCONFIGURED",
        provider: "SUPABASE",
      })
    }
    if (!bucket) {
      throw new StorageError("SUPABASE_STORAGE_BUCKET must be a non-empty bucket name", {
        code: "MISCONFIGURED",
        provider: "SUPABASE",
      })
    }
    if (!serviceKey) {
      throw new StorageError("SUPABASE_SERVICE_ROLE_KEY must be set for server-side storage access", {
        code: "MISCONFIGURED",
        provider: "SUPABASE",
      })
    }
    this.url = url
    this.bucket = bucket
    this.serviceKey = serviceKey
  }

  /** Encoded REST path for an object: /storage/v1/object[/flavor]/{bucket}/{key}. */
  private objectPath(key: string, flavor: "" | "authenticated/" | "sign/" = ""): string {
    const encodedKey = encodeKeySegments(key)
    return `/storage/v1/object/${flavor}${encodeURIComponent(this.bucket)}/${encodedKey}`
  }

  private async request(
    method: "GET" | "POST" | "DELETE",
    path: string,
    init: { body?: BodyInit; contentType?: string; extraHeaders?: Record<string, string> } = {},
  ): Promise<Response> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), SUPABASE_REQUEST_TIMEOUT_MS)
    let res: Response
    try {
      res = await fetch(`${this.url}${path}`, {
        method,
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.serviceKey}`,
          ...(init.contentType ? { "Content-Type": init.contentType } : {}),
          ...(init.extraHeaders || {}),
        },
        body: init.body,
      })
    } catch (e) {
      const err = e as Error
      if (err.name === "AbortError") {
        throw new StorageError(`Supabase storage ${method} timed out after ${SUPABASE_REQUEST_TIMEOUT_MS}ms`, {
          code: "TIMEOUT",
          provider: "SUPABASE",
        })
      }
      throw new StorageError(`Supabase storage ${method} failed: ${redactBodySnippet(err.message || "network error")}`, {
        code: "NETWORK",
        provider: "SUPABASE",
      })
    } finally {
      clearTimeout(timer)
    }
    if (!res.ok) {
      let snippet = ""
      try {
        snippet = redactBodySnippet(await res.text())
      } catch {
        snippet = "<unreadable body>"
      }
      throw new StorageError(
        `Supabase storage ${method} ${path} answered HTTP ${res.status}: ${snippet || "<empty body>"}`,
        { code: "PROVIDER_ERROR", status: res.status, provider: "SUPABASE" },
      )
    }
    return res
  }

  async put(key: string, data: Buffer, meta: StoragePutMeta): Promise<{ key: string; sizeBytes: number }> {
    if (!data || data.length === 0) {
      throw new StorageError("Refusing to store an empty payload", { code: "INVALID_KEY", provider: "SUPABASE" })
    }
    await this.request("POST", this.objectPath(key), {
      body: new Uint8Array(data),
      contentType: meta.contentType || "application/octet-stream",
      extraHeaders: { "x-upsert": "true" },
    })
    return { key, sizeBytes: data.length }
  }

  async get(key: string): Promise<Buffer> {
    const res = await this.request("GET", this.objectPath(key, "authenticated/"))
    return Buffer.from(await res.arrayBuffer())
  }

  async delete(key: string): Promise<void> {
    await this.request("DELETE", this.objectPath(key))
  }

  async exists(key: string): Promise<boolean> {
    try {
      const res = await this.request("GET", this.objectPath(key, "authenticated/"))
      // Dispose of the body without buffering the whole object.
      try {
        await res.body?.cancel()
      } catch {
        /* body already consumed or unavailable */
      }
      return res.ok
    } catch (e) {
      if (e instanceof StorageError && e.status !== undefined && e.status >= 400 && e.status < 500) {
        return false // honest absence: 404/400 from the provider
      }
      throw e // network/timeout/provider 5xx — never guess
    }
  }

  /** Provider-side sign POST — validates the object is signable/exists. */
  private async signObject(key: string, expireInSeconds: number): Promise<{ signedUrl: string; expiresAt: string | null }> {
    const ttl = Math.max(1, Math.round(expireInSeconds))
    const res = await this.request("POST", this.objectPath(key, "sign/"), {
      body: JSON.stringify({ expireInSeconds: ttl }),
      contentType: "application/json",
    })
    const parsed = (await res.json()) as { signedURL?: string; expiresAt?: string }
    if (!parsed.signedURL) {
      throw new StorageError("Supabase sign response did not include signedURL", {
        code: "PROVIDER_ERROR",
        provider: "SUPABASE",
      })
    }
    return {
      signedUrl: `${this.url}/storage/v1${parsed.signedURL}`,
      expiresAt: parsed.expiresAt ?? null,
    }
  }

  /**
   * Application-level signed download URL. Validates provider-side
   * signability, then returns the app's audited /api/files/{token} route.
   * The provider signed URL is deliberately DISCARDED — see header comment.
   */
  async signedUrl(key: string, opts: { ttlSeconds: number; userId: string }): Promise<SignedUrlResult> {
    await this.signObject(key, opts.ttlSeconds) // fails early (404/400) when absent
    return createSignedFileUrl(key, opts.userId, opts.ttlSeconds)
  }
}
