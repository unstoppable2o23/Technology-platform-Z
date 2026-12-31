// ============================================================================
// PHASE 9 (WP-4) — Storage service: object key validation + URL encoding
// ============================================================================
// Object keys are SERVER-GENERATED in this platform ({institutionId}/{year}/
// {uuid}.{ext} — see src/lib/crm/documents.ts). They are never taken from user
// input. Nonetheless every adapter validates keys through THIS single gate so
// that a compromised or buggy caller cannot express:
//   - path traversal ("..", "a/../b")
//   - absolute paths ("/etc/passwd", "C:\\x")
//   - NUL / control characters
//   - percent-encoded traversal ("%2e%2e", "%252e") — "%" is rejected
//     outright, so no encoded form can smuggle a dot-segment past the adapter
//   - backslash / colon (Windows path separators + NTFS alternate streams)
//   - empty or oversized segments
// The allowlist below is deliberately stricter than what saveDocument
// generates — defense in depth costs nothing here.
// ============================================================================

import { StorageError } from "./errors"

export const MAX_KEY_LENGTH = 512
export const MAX_SEGMENT_LENGTH = 255

/** One key segment: letters, digits, dot, underscore, hyphen — no whitespace. */
const SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/

function invalidKey(reason: string, key: string): never {
  throw new StorageError(`Invalid storage key: ${reason}`, { code: "INVALID_KEY" })
}

/**
 * Validate a storage key. Throws StorageError (INVALID_KEY) on ANY violation.
 * Key shape: "segment/segment/segment" — no leading/trailing slash, no empty
 * segments, no "." or ".." segments, strict charset.
 */
export function validateStorageKey(key: string): void {
  if (typeof key !== "string" || key.length === 0) invalidKey("empty", key)
  if (key.length > MAX_KEY_LENGTH) invalidKey(`longer than ${MAX_KEY_LENGTH} characters`, key)
  if (key.includes("\0")) invalidKey("contains a NUL byte", key)
  if (key.includes("\\")) invalidKey("contains a backslash", key)
  if (key.includes("%")) invalidKey("contains '%' (percent-encoded traversal is rejected outright)", key)
  if (/[\u0000-\u001f\u007f]/.test(key)) invalidKey("contains control characters", key)
  if (key.startsWith("/")) invalidKey("is an absolute path", key)
  if (/^[A-Za-z]:/.test(key)) invalidKey("looks like a Windows drive path", key)
  if (key.endsWith("/")) invalidKey("ends with a slash", key)

  const segments = key.split("/")
  for (const segment of segments) {
    if (segment.length === 0) invalidKey("contains an empty segment ('//')", key)
    if (segment === "." || segment === "..") invalidKey("contains a '.' or '..' segment", key)
    if (segment.length > MAX_SEGMENT_LENGTH) {
      invalidKey(`has a segment longer than ${MAX_SEGMENT_LENGTH} characters`, key)
    }
    if (!SEGMENT_PATTERN.test(segment)) {
      invalidKey("contains characters outside [A-Za-z0-9._-]", key)
    }
  }
}

/**
 * Encode a validated key for use in a URL path, ONE SEGMENT AT A TIME.
 * Because validateStorageKey() has already rejected "%" and control chars,
 * encodeURIComponent here is purely for characters like "-" (no-op) — but the
 * per-segment discipline matters: encoding the joined key would encode "/"
 * and produce a single-segment object name on the provider.
 */
export function encodeKeySegments(key: string): string {
  validateStorageKey(key)
  return key.split("/").map((segment) => encodeURIComponent(segment)).join("/")
}
