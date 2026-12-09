/**
 * Counsellor referral URL helper
 * --------------------------------
 * Every counsellor gets a permanent, unique referral URL of the form:
 *
 *   https://psychometric-test-n.vercel.app/counsellor/<COUNSELLOR-ID>
 *
 * The COUNSELLOR-ID is the non-guessable `urlId` stored on
 * `CounsellorProfile.urlId` (e.g. "c-6492303a61ee9bd08818694e").
 *
 * The base domain comes from `NEXT_PUBLIC_SITE_URL` so the same code works
 * in preview, staging and production without hard-coding a host.
 */

/** Return the configured site origin (no trailing slash). */
export function getSiteOrigin(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXTAUTH_URL ||
    ""
  if (!raw) return ""
  return raw.replace(/\/+$/, "")
}

/**
 * Build the full, absolute referral URL for a counsellor given their urlId.
 * Returns "" if no site origin is configured (callers should fall back to
 * a relative `/counsellor/<id>` path in that case).
 */
export function buildCounsellorUrl(urlId: string): string {
  const origin = getSiteOrigin()
  const path = `/counsellor/${urlId}`
  return origin ? `${origin}${path}` : path
}

/**
 * Relative path version (for internal navigation / links that should work
 * regardless of the deployed domain).
 */
export function counsellorPath(urlId: string): string {
  return `/counsellor/${urlId}`
}
