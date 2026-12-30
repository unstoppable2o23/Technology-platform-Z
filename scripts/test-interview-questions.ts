/**
 * Interview Question Bank — Test Suite
 * =====================================
 * Part A: pure data validation (always runs — fast, no server needed)
 * Part B: end-to-end API tests against a running dev server
 *         (BASE_URL=http://localhost:3000 npx tsx scripts/test-interview-questions.ts)
 *
 * Usage:
 *   npx tsx scripts/test-interview-questions.ts            # data tests only
 *   BASE_URL=http://localhost:3000 npx tsx scripts/test-interview-questions.ts  # + E2E
 */

import {
  INTERVIEW_QUESTION_BANK,
  INTERVIEW_CATEGORIES,
  DIFFICULTY_LEVELS,
  RUBRIC_CRITERIA,
  rubricFeedback,
  validateInterviewQuestionBank,
} from "../src/data/interview-questions"

const BASE_URL = process.env.BASE_URL || ""

let passed = 0
let failed = 0
const failures: string[] = []

function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}

// ---------------------------------------------------------------------------
// Part A — data integrity
// ---------------------------------------------------------------------------

async function runDataTests() {
  console.log("\n=== Part A: Question bank data integrity ===\n")

  const validation = validateInterviewQuestionBank()
  assert(validation.ok, "validateInterviewQuestionBank() passes", validation.errors.slice(0, 3).join("; "))

  assert(
    INTERVIEW_QUESTION_BANK.length === 180,
    "Bank contains exactly 180 questions",
    `got ${INTERVIEW_QUESTION_BANK.length}`,
  )

  assert(
    INTERVIEW_CATEGORIES.length === 12,
    "Exactly 12 categories",
    `got ${INTERVIEW_CATEGORIES.length}`,
  )

  // Per-category coverage
  for (const category of INTERVIEW_CATEGORIES) {
    const inCategory = INTERVIEW_QUESTION_BANK.filter((q) => q.category === category)
    assert(inCategory.length === 15, `Category "${category}" has 15 questions`, `got ${inCategory.length}`)

    for (const level of DIFFICULTY_LEVELS) {
      const atLevel = inCategory.filter((q) => q.difficulty === level)
      assert(
        atLevel.length === 5,
        `  ${category} / ${level}: 5 questions`,
        `got ${atLevel.length}`,
      )
    }
  }

  // Unique, well-formed codes
  const codes = INTERVIEW_QUESTION_BANK.map((q) => q.code)
  assert(new Set(codes).size === codes.length, "All question codes are unique")
  assert(
    codes.every((c) => /^[a-z]+-\d{3}$/.test(c)),
    "All codes follow the prefix-### pattern (e.g. hr-001)",
  )

  // Content completeness
  assert(
    INTERVIEW_QUESTION_BANK.every((q) => q.question.trim().length >= 8),
    "Every question has a real question text",
  )
  assert(
    INTERVIEW_QUESTION_BANK.every((q) => q.description && q.description.trim().length >= 20),
    "Every question has a context/description",
  )
  assert(
    INTERVIEW_QUESTION_BANK.every((q) => q.sampleAnswer && q.sampleAnswer.trim().length >= 100),
    "Every question has a substantive sample answer (>= 100 chars)",
  )
  assert(
    INTERVIEW_QUESTION_BANK.every((q) => Array.isArray(q.keyPoints) && q.keyPoints.length >= 3),
    "Every question has at least 3 key points",
  )
  assert(
    INTERVIEW_QUESTION_BANK.every((q) => q.tips && q.tips.trim().length >= 10),
    "Every question has an interviewer tip",
  )
  assert(
    INTERVIEW_QUESTION_BANK.every((q) => q.questionType.trim().length > 0),
    "Every question has a questionType",
  )

  // Rubric
  assert(RUBRIC_CRITERIA.length === 5, "Rubric has 5 criteria")
  const rubricKeys = RUBRIC_CRITERIA.map((c) => c.key).join(",")
  assert(
    rubricKeys === "relevance,clarity,structure,examples,completeness",
    "Rubric criteria match the 25-point spec",
    rubricKeys,
  )
  assert(rubricFeedback(25).tone === "excellent", "rubricFeedback(25) → excellent")
  assert(rubricFeedback(21).tone === "excellent", "rubricFeedback(21) → excellent")
  assert(rubricFeedback(20).tone === "good", "rubricFeedback(20) → good")
  assert(rubricFeedback(16).tone === "good", "rubricFeedback(16) → good")
  assert(rubricFeedback(15).tone === "average", "rubricFeedback(15) → needs improvement")
  assert(rubricFeedback(11).tone === "average", "rubricFeedback(11) → needs improvement")
  assert(rubricFeedback(10).tone === "low", "rubricFeedback(10) → requires more practice")
  assert(rubricFeedback(5).tone === "low", "rubricFeedback(5) → requires more practice")
}

// ---------------------------------------------------------------------------
// Part B — E2E against a running server
// ---------------------------------------------------------------------------

async function runE2eTests() {
  console.log("\n=== Part B: E2E API tests ===\n")

  // Full bank
  const r = await fetch(`${BASE_URL}/api/interview-questions`)
  assert(r.ok, "GET /api/interview-questions responds 200")
  const body = (await r.json()) as {
    questions: Array<{ category: string; difficulty: string; keyPoints: string[]; code: string }>
    total: number
  }
  assert(body.total === 180, "API returns all 180 questions", `got ${body.total}`)
  assert(
    body.questions.every((q) => Array.isArray(q.keyPoints) && q.keyPoints.length >= 3),
    "API returns keyPoints as a parsed array",
  )
  assert(
    body.questions.every((q) => !!q.code),
    "API returns a stable code for every question",
  )

  // Category + difficulty filters
  const hr = await fetch(`${BASE_URL}/api/interview-questions?category=${encodeURIComponent("General HR")}`)
  const hrBody = (await hr.json()) as { total: number }
  assert(hrBody.total === 15, "General HR filter → 15 questions", `got ${hrBody.total}`)

  const engAdv = await fetch(`${BASE_URL}/api/interview-questions?category=Engineering&difficulty=advanced`)
  const engAdvBody = (await engAdv.json()) as { total: number; questions: Array<{ difficulty: string }> }
  assert(engAdvBody.total === 5, "Engineering + advanced → 5 questions", `got ${engAdvBody.total}`)
  assert(
    engAdvBody.questions.every((q) => q.difficulty === "advanced"),
    "Difficulty filter actually filters",
  )

  const medAll = await fetch(`${BASE_URL}/api/interview-questions?category=${encodeURIComponent("Medical & Healthcare")}`)
  const medAllBody = (await medAll.json()) as { total: number }
  assert(
    medAllBody.total === 15,
    "Medical & Healthcare (all levels) → 15 questions",
    `got ${medAllBody.total}`,
  )

  // Every category non-empty (the "0 questions available" regression check)
  let allCategoriesNonEmpty = true
  for (const category of INTERVIEW_CATEGORIES) {
    const res = await fetch(`${BASE_URL}/api/interview-questions?category=${encodeURIComponent(category)}`)
    const data = (await res.json()) as { total: number }
    if (data.total < 15) {
      allCategoriesNonEmpty = false
      console.log(`    ✗ ${category}: only ${data.total} questions`)
    }
  }
  assert(allCategoriesNonEmpty, "All 12 categories return >= 15 questions (no empty categories)")

  // Practice endpoints are auth-gated
  const pr = await fetch(`${BASE_URL}/api/interview-practice`)
  assert(pr.status === 401, "GET /api/interview-practice is 401 for guests", `got ${pr.status}`)

  const pp = await fetch(`${BASE_URL}/api/interview-practice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ questionId: "whatever", bookmarked: true }),
  })
  assert(pp.status === 401, "POST /api/interview-practice is 401 for guests", `got ${pp.status}`)
}

// ---------------------------------------------------------------------------
// Part C — authenticated practice flow (signup → save → merge → reset)
// ---------------------------------------------------------------------------

/** Programmatic NextAuth credentials login — returns the session cookie. */
async function loginUser(email: string, password: string): Promise<string> {
  const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`)
  const csrfToken = ((await csrfRes.json()) as { csrfToken: string }).csrfToken
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ")
  const login = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(csrfCookie ? { Cookie: csrfCookie } : {}),
    },
    body: new URLSearchParams({ email, password, csrfToken, callbackUrl: `${BASE_URL}/`, json: "true" }),
    redirect: "manual",
  })
  const sessionCookies = (login.headers.getSetCookie?.() || [])
    .map((c) => c.split(";")[0])
    .filter((c) => c.includes("session-token"))
  if (sessionCookies.length === 0) throw new Error(`Login failed for ${email} (status ${login.status})`)
  return [...(csrfCookie ? [csrfCookie] : []), ...sessionCookies].join("; ")
}

async function runAuthenticatedTests() {
  console.log("\n=== Part C: Authenticated practice flow ===\n")

  // Signup a throwaway test account + log in
  const stamp = Date.now()
  const email = `ivtest_${stamp}@educompass.test`
  const password = "TestPass123!"
  const signup = await fetch(`${BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Interview Tester", email, password }),
  })
  assert(signup.status === 200 || signup.status === 201, "Test signup succeeds", `got ${signup.status}`)

  const cookie = await loginUser(email, password)
  assert(!!cookie, "Credentials login yields a session cookie")

  const api = (path: string, init?: RequestInit) =>
    fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Cookie: cookie, ...(init?.headers || {}) },
    })

  // 1. Fresh account — no records
  const initial = (await (await api("/api/interview-practice")).json()) as {
    records: Record<string, unknown>
  }
  assert(
    Object.keys(initial.records || {}).length === 0,
    "Fresh account starts with no practice records",
  )

  // 2. Save an answer
  const qRes = await fetch(`${BASE_URL}/api/interview-questions`)
  const qBody = (await qRes.json()) as { questions: Array<{ id: string; code: string }> }
  const target = qBody.questions.find((q) => q.code === "hr-001") || qBody.questions[0]
  assert(!!target, "Have a question to practice against")

  const save = await api("/api/interview-practice", {
    method: "POST",
    body: JSON.stringify({ questionId: target.id, answer: "My practice answer for hr-001." }),
  })
  assert(save.ok, "POST answer → 200", `got ${save.status}`)
  const saveBody = (await save.json()) as { record: { answer: string } }
  assert(saveBody.record.answer === "My practice answer for hr-001.", "Answer round-trips")

  // 3. Bookmark merges into the existing record (answer survives)
  const bookmark = await api("/api/interview-practice", {
    method: "POST",
    body: JSON.stringify({ questionId: target.id, bookmarked: true }),
  })
  const bookmarkBody = (await bookmark.json()) as {
    record: { answer: string; bookmarked: boolean }
  }
  assert(bookmark.ok && bookmarkBody.record.bookmarked === true, "POST bookmark → 200 + true")
  assert(
    bookmarkBody.record.answer === "My practice answer for hr-001.",
    "Merging a bookmark keeps the saved answer",
  )

  // 4. Valid rubric scores persist
  const scores = { relevance: 4, clarity: 3, structure: 5, examples: 4, completeness: 5 }
  const evalPost = await api("/api/interview-practice", {
    method: "POST",
    body: JSON.stringify({ questionId: target.id, scores, completed: true }),
  })
  const evalBody = (await evalPost.json()) as {
    record: { scores: Record<string, number>; completed: boolean }
  }
  assert(evalPost.ok, "POST valid scores → 200", `got ${evalPost.status}`)
  assert(evalBody.record.scores?.relevance === 4, "Scores round-trip")
  assert(evalBody.record.completed === true, "Completion flag persists")

  // 5. Invalid scores rejected
  const badScores = await api("/api/interview-practice", {
    method: "POST",
    body: JSON.stringify({ questionId: target.id, scores: { relevance: 99 } }),
  })
  assert(badScores.status === 400, "Invalid scores rejected with 400", `got ${badScores.status}`)

  // 6. Unknown question rejected
  const badQuestion = await api("/api/interview-practice", {
    method: "POST",
    body: JSON.stringify({ questionId: "nonexistent-id", bookmarked: true }),
  })
  assert(badQuestion.status === 404, "Unknown questionId rejected with 404", `got ${badQuestion.status}`)

  // 7. GET reflects the saved state
  const final = (await (await api("/api/interview-practice")).json()) as {
    records: Record<string, { answer: string; bookmarked: boolean; completed: boolean }>
  }
  const rec = final.records[target.id]
  assert(
    !!rec && rec.answer.includes("hr-001") && rec.bookmarked && rec.completed,
    "GET returns the fully merged record",
  )

  // 8. Reset clears everything
  const del = await api("/api/interview-practice", { method: "DELETE" })
  const delBody = (await del.json()) as { deleted: number }
  assert(del.ok && delBody.deleted >= 1, "DELETE resets progress", JSON.stringify(delBody))
  const after = (await (await api("/api/interview-practice")).json()) as {
    records: Record<string, unknown>
  }
  assert(
    Object.keys(after.records || {}).length === 0,
    "Records empty after reset",
  )
}

// ---------------------------------------------------------------------------

async function main() {
  await runDataTests()
  if (BASE_URL) {
    await runE2eTests()
    await runAuthenticatedTests()
  } else {
    console.log("\n(No BASE_URL set — skipping E2E. Run with BASE_URL=http://localhost:3000 to include.)")
  }

  console.log("\n" + "=".repeat(60))
  console.log(`Interview questions: ${passed} passed, ${failed} failed`)
  if (failed > 0) {
    console.log("\nFailed checks:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
  console.log("All checks passed.")
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
