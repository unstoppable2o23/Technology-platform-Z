// ============================================================================
// PHASE 9 (WP-4) — Storage service: LOCAL disk adapter (private root)
// ============================================================================
// Hardening contract (every property is enforced in code, not by convention):
//   - Key validation happens in keys.ts (traversal / NUL / percent-encoding /
//     absolute paths / bad charset — all rejected before the filesystem is
//     touched).
//   - RESOLVED-PATH CONTAINMENT: path.resolve(root, key) must stay inside the
//     resolved root — checked BEFORE any filesystem call.
//   - SYMLINK-ESCAPE GUARD: fs.realpath is resolved for the root, the deepest
//     existing ancestor (writes) and the file itself (reads) and re-checked
//     against containment — a symlink planted inside the root cannot
//     redirect I/O outside it.
//   - ATOMIC WRITES: bytes land in a uniquely-named temp file in the SAME
//     directory, are fsync-flushed and then rename(2)d onto the final key —
//     a crash can never leave a half-written object at a valid key.
//   - PERMISSIONS: directories 0o700, files 0o600, forced with chmod after
//     creation so a permissive umask cannot widen them.
// ============================================================================

import { randomBytes } from "crypto"
import { chmod, mkdir, open, readFile, rename, realpath, unlink, writeFile } from "fs/promises"
import path from "path"
import { StorageError } from "./errors"
import { validateStorageKey } from "./keys"
import { createSignedFileUrl } from "./signed"
import type { SignedUrlResult, StoragePutMeta } from "./types"

export type LocalStorageOptions = {
  /** Storage root override (tests). Defaults to DOCUMENT_STORAGE_ROOT env, then <cwd>/.private-docs. */
  root?: string
}

export function localDocumentStorageRoot(): string {
  return process.env.DOCUMENT_STORAGE_ROOT?.trim() || path.join(process.cwd(), ".private-docs")
}

export class LocalDiskStorage {
  readonly provider = "LOCAL" as const

  constructor(private readonly options: LocalStorageOptions = {}) {}

  private rootCandidate(): string {
    return this.options.root?.trim() || localDocumentStorageRoot()
  }

  /**
   * Resolve + create the storage root and return its REAL path (symlinks in
   * the root's own ancestry are collapsed so containment checks compare
   * real paths against real paths).
   */
  private async resolveRoot(): Promise<string> {
    const root = path.resolve(this.rootCandidate())
    await mkdir(root, { recursive: true, mode: 0o700 })
    await chmod(root, 0o700)
    return realpath(root)
  }

  /** Ensure `dir` (inside an already-resolved root) exists, 0o700, and is real. */
  private async ensurePrivateDir(rootReal: string, dirAbs: string): Promise<void> {
    await mkdir(dirAbs, { recursive: true, mode: 0o700 })
    const real = await realpath(dirAbs)
    this.assertUnderRoot(rootReal, real)
    await chmod(real, 0o700)
  }

  /** Candidate must be the root itself or strictly inside it (ancestors may be the root). */
  private assertUnderRoot(rootReal: string, candidateReal: string): void {
    if (candidateReal !== rootReal && !candidateReal.startsWith(rootReal + path.sep)) {
      throw new StorageError("Resolved storage path escapes the storage root", {
        code: "ESCAPE_BLOCKED",
        provider: "LOCAL",
      })
    }
  }

  /** An OBJECT path must be strictly inside the root — never the root itself. */
  private assertObjectPath(rootReal: string, candidateReal: string): void {
    if (candidateReal === rootReal) {
      throw new StorageError("Resolved storage path is the root itself, not an object", {
        code: "ESCAPE_BLOCKED",
        provider: "LOCAL",
      })
    }
    this.assertUnderRoot(rootReal, candidateReal)
  }

  /**
   * Resolve a key to an absolute path with resolved-path containment, then
   * realpath the deepest EXISTING ancestor so a planted symlinked directory
   * cannot redirect the write outside the root.
   */
  private async absoluteForWrite(key: string): Promise<{ rootReal: string; abs: string }> {
    validateStorageKey(key)
    const rootReal = await this.resolveRoot()
    const abs = path.resolve(rootReal, key)
    this.assertObjectPath(rootReal, abs)
    let probe = abs
    for (;;) {
      try {
        const realAncestor = await realpath(probe)
        this.assertUnderRoot(rootReal, realAncestor) // ancestors may legitimately be the root
        break
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") {
          const parent = path.dirname(probe)
          if (parent === probe) break
          probe = parent
          continue
        }
        throw e
      }
    }
    return { rootReal, abs }
  }

  /** Real-path the FINAL file and verify containment (symlink-escape guard). */
  private async realContainedPath(rootReal: string, key: string): Promise<string> {
    validateStorageKey(key)
    const abs = path.resolve(rootReal, key)
    this.assertObjectPath(rootReal, abs)
    const real = await realpath(abs) // throws ENOENT when the object is absent
    this.assertObjectPath(rootReal, real)
    return real
  }

  async put(key: string, data: Buffer, _meta: StoragePutMeta): Promise<{ key: string; sizeBytes: number }> {
    if (!data || data.length === 0) {
      throw new StorageError("Refusing to store an empty payload", { code: "INVALID_KEY", provider: "LOCAL" })
    }
    const { rootReal, abs } = await this.absoluteForWrite(key)
    await this.ensurePrivateDir(rootReal, path.dirname(abs))

    // Atomic write: unique temp file in the SAME directory, fsync, rename.
    const tmp = path.join(path.dirname(abs), `.${path.basename(abs)}.${randomBytes(8).toString("hex")}.tmp`)
    const fd = await open(tmp, "w", 0o600)
    try {
      await writeFile(fd, data)
      await chmod(tmp, 0o600) // force regardless of umask
      await fd.sync() // flush before the rename lands the final name
    } finally {
      await fd.close()
    }
    try {
      await rename(tmp, abs)
    } catch (e) {
      try {
        await unlink(tmp)
      } catch {
        /* best-effort temp cleanup */
      }
      throw e
    }
    await chmod(abs, 0o600)
    return { key, sizeBytes: data.length }
  }

  async get(key: string): Promise<Buffer> {
    const rootReal = await this.resolveRoot()
    let real: string
    try {
      real = await this.realContainedPath(rootReal, key)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") {
        throw new StorageError("Object not found in storage", { code: "NOT_FOUND", provider: "LOCAL" })
      }
      throw e
    }
    return readFile(real)
  }

  async delete(key: string): Promise<void> {
    const rootReal = await this.resolveRoot()
    let real: string
    try {
      real = await this.realContainedPath(rootReal, key)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return // already gone — idempotent
      throw e // ESCAPE_BLOCKED and other failures are honest, never silent
    }
    await unlink(real)
  }

  async exists(key: string): Promise<boolean> {
    validateStorageKey(key)
    const rootReal = await this.resolveRoot()
    try {
      await this.realContainedPath(rootReal, key)
      return true
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return false
      throw e // ESCAPE_BLOCKED is honest, never masked as "does not exist"
    }
  }

  /**
   * Application-level signed download URL (see signed.ts). The LOCAL adapter
   * streams bytes through /api/files/[token] — it never exposes filesystem
   * paths, and the token alone still grants nothing without a session.
   */
  async signedUrl(key: string, opts: { ttlSeconds: number; userId: string }): Promise<SignedUrlResult> {
    return createSignedFileUrl(key, opts.userId, opts.ttlSeconds)
  }
}
