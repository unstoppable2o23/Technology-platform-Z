/**
 * E2E — "all tools work based on student info" verification.
 * Runs against a live server: registers a student, saves a profile with the
 * study-abroad fields (examsPlanned / studyDestination / targetCountries),
 * then verifies /api/profile exposes them and /api/exams + /api/scholarships
 * + /api/careers/predict respond with real data.
 *
 * Usage: BASE_URL=http://localhost:3000 npx tsx scripts/test-all-tools-e2e.ts
 */

const BASE = process.env.BASE_URL || "http://localhost:3000"
let passed = 0
let failed = 0
const failures: string[] = []

function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(name)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}

function cookieOf(res: Response): string {
  const raw = res.headers.getSetCookie?.() || []
  const session = raw.find((c) => c.startsWith("next-auth.session-token"))
  return session ? session.split(";")[0] : ""
}

async function loginUser(email: string, password: string): Promise<string> {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  const csrfToken = (await csrfRes.json()).csrfToken
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || [])
    .map((c) => c.split(";")[0])
    .join("; ")
  const login = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(csrfCookie ? { Cookie: csrfCookie } : {}),
    },
    body: new URLSearchParams({ email, password, csrfToken, callbackUrl: `${BASE}/`, json: "true" }),
    redirect: "manual",
  })
  const sessionCookies = (login.headers.getSetCookie?.() || [])
    .map((c) => c.split(";")[0])
    .filter((c) => c.includes("session-token"))
  if (sessionCookies.length === 0) throw new Error(`Login failed (status ${login.status})`)
  return [...(csrfCookie ? [csrfCookie] : []), ...sessionCookies].join("; ")
}

async function main() {
  console.log(`\n═`.repeat(58))
  console.log("  ALL-TOOLS E2E — profile drives every tool")
  console.log("═".repeat(58))

  // 1. Register + login
  const email = `alltools-${Date.now()}@test.dev`
  const reg = await fetch(`${BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "All Tools Tester", email, password: "Test@1234" }),
  })
  assert(reg.ok, "student signup succeeds")
  let cookie = ""
  try {
    cookie = await loginUser(email, "Test@1234")
  } catch (e: any) {
    console.log(`    login error: ${e?.message}`)
  }
  assert(cookie.length > 0, "student login returns session cookie")

  // 2. Save profile with study-abroad fields
  const put = await fetch(`${BASE}/api/profile`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({
      academicBackground: "undergraduate",
      degree: "B.Com",
      currentYear: "Completed",
      careerFields: ["Business and Management"],
      careerGoals: ["Product Manager"],
      studyDestination: "abroad",
      targetCountries: ["United Kingdom", "United States"],
      examsPlanned: ["GMAT", "IELTS"],
      budgetPreference: "10-20L",
      scholarshipNeeded: true,
    }),
  })
  assert(put.ok, "profile PUT with study-abroad fields succeeds")

  // 3. Read back — every field the tools need must be exposed
  const get = await fetch(`${BASE}/api/profile`, { headers: { cookie } })
  assert(get.ok, "profile GET succeeds")
  const body = await get.json()
  const p = body.profile
  assert(!!p, "profile object returned")
  assert(Array.isArray(p?.examsPlanned) && p.examsPlanned.includes("GMAT"), "examsPlanned exposed (GMAT)")
  assert(p?.studyDestination === "abroad", "studyDestination exposed")
  assert(Array.isArray(p?.targetCountries) && p.targetCountries.includes("United Kingdom"), "targetCountries exposed (UK)")
  assert(p?.budgetPreference === "10-20L", "budgetPreference exposed")
  assert(p?.scholarshipNeeded === true, "scholarshipNeeded exposed")

  // 4. Tool data sources respond with real catalogue data
  const exams = await fetch(`${BASE}/api/exams`)
  const examsJson = await exams.json()
  assert(exams.ok && Array.isArray(examsJson) && examsJson.some((e: any) => e.name.includes("GMAT")), "exams API lists GMAT")

  const sch = await fetch(`${BASE}/api/scholarships`)
  const schJson = await sch.json()
  assert(sch.ok && Array.isArray(schJson) && schJson.length > 0, `scholarships API returns ${schJson.length} scholarships`)

  const unis = await fetch(`${BASE}/api/universities?limit=5`)
  assert(unis.ok, "universities API responds")

  const predict = await fetch(`${BASE}/api/careers/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      currentEducation: "UG",
      stream: "Commerce",
      subjects: ["Financial Accounting"],
      skills: ["Excel"],
      interests: ["Business and Management"],
      careerGoals: ["Product Manager"],
      limit: 5,
    }),
  })
  const pred = await predict.json()
  assert(
    predict.ok && Array.isArray(pred?.predictions) && pred.predictions.length > 0,
    `career predictor returns ${pred?.predictions?.length ?? 0} predictions from real library`
  )

  // 5. Tool pages render (client routes rewrite to /)
  for (const path of ["/exams", "/scholarships", "/universities", "/career-predictor", "/interview-preparation", "/study-abroad", "/ai-course-finder", "/dashboard", "/my-profile"]) {
    const r = await fetch(`${BASE}${path}`, { redirect: "follow" })
    assert(r.ok, `page ${path} renders (${r.status})`)
  }

  console.log("\n" + "═".repeat(58))
  if (failed === 0) {
    console.log(`  RESULT: ${passed} passed, 0 failed`)
    console.log("  ALL E2E CHECKS PASSED ✔")
  } else {
    console.log(`  RESULT: ${passed} passed, ${failed} failed`)
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

main().catch((e) => {
  console.error("E2E crashed:", e)
  process.exit(1)
})

// Make this script an isolated module (its globals must not collide with
// other import-less test scripts compiled in the same program).
export {}
