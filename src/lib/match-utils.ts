/**
 * Shared fuzzy text matching with "distinctive token" protection.
 * ---------------------------------------------------------------
 * Generic role-suffix words (engineer, analyst, manager, …) must not make
 * two different professions look identical. A match between "AI Engineer"
 * and "Robotics Engineering" via the shared word "engineer" is a false
 * positive — at least one DISTINCTIVE token must match.
 *
 * Additional protections:
 *  - Substring containment is only trusted for tokens/phrases of length ≥ 4
 *    (so "ar" cannot match "researcher", "ev" cannot match "development").
 *  - Token inclusion is PREFIX-only ("engineer" ⊂ "engineering" is valid;
 *    "technology" ⊂ "biotechnology" is not — different concepts).
 */

const STOPWORDS = new Set(["and", "the", "for", "with", "in", "of", "to", "or", "is", "are", "be"])

const ROLE_SUFFIXES = new Set([
  "engineer", "engineering", "engineers", "scientist", "science", "analyst",
  "analysis", "specialist", "specialisation", "specialization", "developer",
  "development", "manager", "management", "architect", "designer", "design",
  "designs", "doctor", "officer", "consultant", "researcher", "research",
  "technician", "operator", "pilot", "nurse", "teacher", "director",
  "executive", "assistant", "associate", "planner", "writer", "accountant",
  "accountancy", "advisor", "counsellor", "counselor", "coach", "trainer",
  "expert", "professional", "practitioner", "technologist", "administrator",
  "entrepreneur", "strategist", "system", "systems", "technology",
  "technologies", "studies", "solutions", "services",
])

export function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ")
}

export function tokens(s: string): string[] {
  return normalize(s)
    .split(" ")
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
}

export function distinctiveTokens(s: string): string[] {
  return tokens(s).filter((w) => !ROLE_SUFFIXES.has(w))
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** True if the short alias appears as a whole word inside the term. */
export function wordBoundaryIncludes(term: string, alias: string): boolean {
  const re = new RegExp(`\\b${escapeRegex(alias)}\\b`, "i")
  return re.test(term)
}

/** Token-level equivalence: exact or prefix-inclusion (never suffix-inclusion). */
function tokenPairMatch(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length >= 5 && b.length >= 5) {
    if (b.startsWith(a) || a.startsWith(b)) return true
  }
  return false
}

/**
 * Basic fuzzy match — full-string containment (for phrases ≥4 chars) or
 * single-token prefix-inclusion matching. Used where looser matching is
 * acceptable (interests, fields).
 */
export function fuzzyMatch(haystack: string, needle: string): boolean {
  const h = normalize(haystack)
  const n = normalize(needle)
  if (!n || !h) return false
  if (h === n) return true
  const shorter = h.length < n.length ? h : n
  const longer = h.length < n.length ? n : h
  if (shorter.length >= 4 && longer.includes(shorter)) return true
  // Short abbreviations (ai, ev, ml, it…) only match as whole words
  if (shorter.length < 4 && wordBoundaryIncludes(longer, shorter)) return true
  const hWords = tokens(h)
  const nWords = tokens(n)
  for (const hw of hWords) {
    for (const nw of nWords) {
      if (tokenPairMatch(hw, nw)) return true
    }
  }
  return false
}

/**
 * Strict match used where precision matters (career goals, job titles).
 * Requires either a full-string match, or at least one DISTINCTIVE token
 * match — generic role words alone never create a match.
 */
export function distinctiveMatch(a: string, b: string): boolean {
  if (!a || !b) return false
  const na = normalize(a)
  const nb = normalize(b)
  if (na === nb) return true

  const shorter = na.length < nb.length ? na : nb
  const longer = na.length < nb.length ? nb : na
  const da = distinctiveTokens(a)
  const db = distinctiveTokens(b)
  if (shorter.length >= 4 && longer.includes(shorter)) {
    // Containment only when the shorter side carries a distinctive token
    // ("Security Analyst" ⊂ "Cyber Security Analyst" ✓) or both sides are
    // purely generic ("Entrepreneur" ⊂ "Entrepreneurship" ✓), never when a
    // generic word hides inside a bigger concept ("Entrepreneur" ⊂
    // "Food Technology Entrepreneur" ✗).
    if (distinctiveTokens(shorter).length > 0 || (da.length === 0 && db.length === 0)) return true
  }
  // Short abbreviations (ai, ev, ml, it…) only match as whole words
  if (shorter.length < 4 && wordBoundaryIncludes(longer, shorter)) return true

  // Both sides generic (e.g. "Engineer" vs "Engineering") — allow a token match
  if (da.length === 0 && db.length === 0) {
    return tokens(a).some((ta) => tokens(b).some((tb) => tokenPairMatch(ta, tb)))
  }
  // One side generic — the specific side must appear inside the generic phrase
  if (da.length === 0 || db.length === 0) {
    const specific = da.length > 0 ? da : db
    const other = da.length > 0 ? tokens(b) : tokens(a)
    return specific.some((sp) => other.some((tb) => tokenPairMatch(sp, tb)))
  }
  // Both have distinctive tokens — require at least one distinctive pair
  return da.some((ta) => db.some((tb) => tokenPairMatch(ta, tb)))
}
