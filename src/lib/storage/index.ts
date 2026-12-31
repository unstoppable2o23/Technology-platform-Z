// ============================================================================
// PHASE 9 (WP-4) — Storage service facade
// ============================================================================
// ONE entry point for the whole platform: getStorage(). It re-reads the
// environment AT CALL TIME (no module-load caching), so a process restart or
// a redeploy with new env picks the right adapter without code changes.
//
// Provider selection matrix (STORAGE_PROVIDER is optional):
//
//   STORAGE_PROVIDER unset   + Supabase trio complete  -> SUPABASE
//   STORAGE_PROVIDER unset   + Supabase trio incomplete-> LOCAL
//   STORAGE_PROVIDER=SUPABASE + trio complete          -> SUPABASE
//   STORAGE_PROVIDER=SUPABASE + trio incomplete         -> THROW (fail loud,
//                                never silently downgrade a requested provider)
//   STORAGE_PROVIDER=LOCAL   (any)                      -> LOCAL
//   STORAGE_PROVIDER=<other>                             -> THROW (honest)
//
// Supabase trio = SUPABASE_URL + SUPABASE_STORAGE_BUCKET + SUPABASE_SERVICE_ROLE_KEY
// (ALL three required — a partial trio is "NOT_CONFIGURED", never "SUPABASE").
//
// storageStatus() reports the SAME decision honestly for /api/health/ready
// and the Super Admin system-health view. Statuses carry variable NAMES only,
// never values.
// ============================================================================

import { LocalDiskStorage, localDocumentStorageRoot } from "./local"
import { SupabaseStorage, type SupabaseStorageConfig } from "./supabase"
import { StorageError } from "./errors"
import type { StorageAdapter, StorageStatus } from "./types"

export const SUPABASE_ENV_VARS = ["SUPABASE_URL", "SUPABASE_STORAGE_BUCKET", "SUPABASE_SERVICE_ROLE_KEY"] as const

export { StorageError, FileTokenError } from "./errors"
export { validateStorageKey, encodeKeySegments } from "./keys"
export {
  createFileToken,
  verifyFileToken,
  assertTokenMatchesUser,
  createSignedFileUrl,
  fileTokenSecretConfigured,
  clampFileTokenTtl,
} from "./signed"
export { LocalDiskStorage, localDocumentStorageRoot } from "./local"
export { SupabaseStorage } from "./supabase"
export type {
  StorageAdapter,
  StorageStatus,
  StorageProvider,
  StoragePutMeta,
  SignedUrlResult,
} from "./types"
export type { SupabaseStorageConfig } from "./supabase"

/**
 * The Supabase config when (and only when) ALL THREE variables are set.
 * Returns the config OBJECT for adapter construction — never expose it to
 * clients or logs; status reporting below uses names only.
 */
export function supabaseStorageConfig(): SupabaseStorageConfig | null {
  const url = (process.env.SUPABASE_URL || "").trim()
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || "").trim()
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
  if (!url || !bucket || !serviceKey) return null
  return { url, bucket, serviceKey }
}

function requestedProviderRaw(): string {
  return (process.env.STORAGE_PROVIDER || "").trim().toUpperCase()
}

/** Honest, name-only status for health surfaces (values are never included). */
export function storageStatus(): StorageStatus {
  const requested = requestedProviderRaw()
  const cfg = supabaseStorageConfig()

  if (requested === "SUPABASE") {
    if (cfg) {
      return {
        configured: true,
        provider: "SUPABASE",
        detail: `Supabase Storage active (private bucket; bucket name and service key withheld). All three of ${SUPABASE_ENV_VARS.join(", ")} are set.`,
      }
    }
    const missing = SUPABASE_ENV_VARS.filter((v) => !(process.env[v] || "").trim())
    return {
      configured: false,
      provider: "NOT_CONFIGURED",
      detail: `STORAGE_PROVIDER=SUPABASE requested but not usable — missing: ${missing.join(", ")}. Refusing to fall back silently.`,
    }
  }

  if (requested && requested !== "SUPABASE" && requested !== "LOCAL") {
    return {
      configured: false,
      provider: "NOT_CONFIGURED",
      detail: `STORAGE_PROVIDER "${requested}" is not a supported provider (expected LOCAL or SUPABASE).`,
    }
  }

  if (cfg && !requested) {
    return {
      configured: true,
      provider: "SUPABASE",
      detail: `Supabase Storage active (all three of ${SUPABASE_ENV_VARS.join(", ")} set). Set STORAGE_PROVIDER=LOCAL to override.`,
    }
  }

  const rootEnv = (process.env.DOCUMENT_STORAGE_ROOT || "").trim()
  return {
    configured: true,
    provider: "LOCAL",
    detail: rootEnv
      ? `LOCAL private disk root via DOCUMENT_STORAGE_ROOT (path withheld; 0o700/0o600 enforced)`
      : `LOCAL private disk root at the default ./.private-docs under the working directory (set DOCUMENT_STORAGE_ROOT to relocate)`,
  }
}

/**
 * The single storage entry point. Env is re-read at every call — nothing is
 * cached at module load, so tests and hot reloads behave identically.
 */
export function getStorage(): StorageAdapter {
  const status = storageStatus()

  if (status.provider === "SUPABASE") {
    const cfg = supabaseStorageConfig()
    if (!cfg) {
      // Unreachable given storageStatus, but fail loud rather than guess.
      throw new StorageError("Supabase storage selected but configuration is incomplete", {
        code: "MISCONFIGURED",
        provider: "SUPABASE",
      })
    }
    return new SupabaseStorage(cfg)
  }

  if (status.provider === "NOT_CONFIGURED") {
    throw new StorageError(`Storage is not usable: ${status.detail}`, { code: "MISCONFIGURED" })
  }

  return new LocalDiskStorage({ root: localDocumentStorageRoot() })
}
