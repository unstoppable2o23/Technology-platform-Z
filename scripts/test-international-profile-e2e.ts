/**
 * International profile — E2E API tests (require dev server)
 * ==========================================================
 * End-to-end persistence + access-control verification for the
 * country-aware academic profile and document verification workflow.
 *
 * Usage: BASE_URL=http://localhost:3000 npx tsx scripts/test-international-profile-e2e.ts
 */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000"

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

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE_URL}${path}`, init)
  const text = await res.text()
  let body: any = null
  try {
    body = JSON.parse(text)
  } catch {}
  return { status: res.status, body, headers: res.headers }
}

async function loginUser(email: string, password: string): Promise<string> {
  // 1. Fetch a CSRF token (also sets the csrf cookie)
  const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`)
  const csrfToken = (await csrfRes.json()).csrfToken
  const csrfCookie = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ")
  // 2. Submit credentials with the token + cookie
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

const rnd = Date.now()

async function main() {
  console.log("International profile — E2E API tests")
  console.log(`  target: ${BASE_URL}\n`)

  // ---------------------------------------------------------------- signup
  console.log("━━ E2E-1. UK undergraduate signup + profile ━━")
  const ukEmail = `uk-ug-${rnd}@e2etest.dev`
  const ukSignup = await api("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Aisha Rahman",
      email: ukEmail,
      password: "E2Etest!123",
    }),
  })
  assert(ukSignup.status === 200 || ukSignup.status === 201, "UK student signup succeeds", `status ${ukSignup.status}`)
  const ukCookie = await loginUser(ukEmail, "E2Etest!123")
  assert(ukCookie.length > 0, "UK student login returns session cookie")

  // Save an international (UK undergraduate) profile with GCSE + A-levels
  const prevQuals = [
    {
      key: "secondary",
      qualification: "GCSE",
      institution: "Kings College School",
      board: "AQA",
      country: "GB",
      gradingScale: "gcse",
      overallResult: "9, 8, 8, 7, 7",
      yearOfCompletion: "2022",
      subjects: ["Mathematics", "English"],
      skipped: false,
    },
    {
      key: "upper-secondary",
      qualification: "A-levels",
      institution: "Kings College School",
      board: "Edexcel (Pearson)",
      country: "GB",
      gradingScale: "alevel",
      overallResult: "A*A*B",
      yearOfCompletion: "2024",
      subjects: ["Mathematics", "Physics", "Chemistry"],
      skipped: false,
    },
  ]
  const put = await api("/api/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie: ukCookie },
    body: JSON.stringify({
      educationCountry: "GB",
      previousEducationCountry: "",
      educationSystem: "AQA",
      preferredLanguage: "English",
      academicBackground: "12th-science",
      degree: "BSc",
      specialization: "Computer Science",
      institution: "University of Manchester",
      currentYear: "1st Year",
      careerStatus: "Student",
      favoriteSubjects: ["Mathematics", "Physics"],
      interests: ["Computer Science and AI"],
      academicRecords: [
        ...prevQuals.map((q) => ({
          level: q.key === "secondary" ? "school-10" : "school-12",
          qualification: q.qualification,
          institution: q.institution,
          board: q.board,
          country: q.country,
          gradingScale: q.gradingScale,
          overallResult: q.overallResult,
          yearOfCompletion: q.yearOfCompletion,
          subjects: q.subjects,
          status: "completed",
          verificationStatus: "self-reported",
        })),
        {
          level: "undergraduate",
          qualification: "BSc — Computer Science",
          institution: "University of Manchester",
          country: "GB",
          gradingScale: "uk-degree-class",
          currentYear: "1st Year",
          status: "pursuing",
          verificationStatus: "self-reported",
        },
      ],
      onboardingComplete: true,
    }),
  })
  assert(put.status === 200, "UK profile PUT succeeds", `status ${put.status}`)

  // Read it back — every international field must round-trip
  const get = await api("/api/profile", { headers: { cookie: ukCookie } })
  assert(get.status === 200 && get.body?.profile, "UK profile GET succeeds")
  const p = get.body?.profile || {}
  assert(p.educationCountry === "GB", "educationCountry persisted", `got ${p.educationCountry}`)
  assert(Array.isArray(p.academicRecords) && p.academicRecords.length === 3, "3 academic records persisted", `${p.academicRecords?.length}`)
  const gcse = p.academicRecords?.find((r: any) => r.qualification === "GCSE")
  assert(!!gcse, "GCSE record persisted")
  assert(gcse?.country === "GB", "GCSE record carries country GB", `got ${gcse?.country}`)
  assert(gcse?.gradingScale === "gcse", "GCSE record carries original grading system", `got ${gcse?.gradingScale}`)
  assert(gcse?.overallResult === "9, 8, 8, 7, 7", "GCSE original grades preserved verbatim")
  assert(gcse?.verificationStatus === "self-reported", "Student records default to self-reported (never auto-verified)")
  const alevel = p.academicRecords?.find((r: any) => r.qualification === "A-levels")
  assert(alevel?.standardizedStage === "upper-secondary", "A-levels standardized as Upper Secondary", `got ${alevel?.standardizedStage}`)
  assert(alevel?.classificationNote == null, "Catalogued A-levels need no counsellor review")

  // ------------------------------------------------------------------
  console.log("\n━━ E2E-2. Cross-student data isolation ━━")
  const otherEmail = `other-${rnd}@e2etest.dev`
  await api("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Other Student", email: otherEmail, password: "E2Etest!123" }),
  })
  const otherCookie = await loginUser(otherEmail, "E2Etest!123")
  const otherGet = await api("/api/profile", { headers: { cookie: otherCookie } })
  const otherRecords = otherGet.body?.profile?.academicRecords || []
  assert(otherRecords.length === 0, "Other student sees NO academic records of the UK student")
  const otherDocs = await api("/api/profile/documents", { headers: { cookie: otherCookie } })
  assert(Array.isArray(otherDocs.body?.documents) && otherDocs.body.documents.length === 0, "Other student sees NO documents of the UK student")

  // ------------------------------------------------------------------
  console.log("\n━━ E2E-3. Document upload + verification workflow ━━")
  // Small valid PDF (1x1 blank page)
  const pdf = Buffer.from(
    "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 100 100]>>endobj\nxref\n0 4\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n0\n%%EOF",
    "utf-8"
  )
  const form = new FormData()
  form.append("file", new Blob([pdf], { type: "application/pdf" }), "a-level-certificates.pdf")
  form.append("docType", "Grade report")
  form.append("uploadNote", "A-level certificates 2024")
  const upload = await fetch(`${BASE_URL}/api/profile/documents`, {
    method: "POST",
    headers: { cookie: ukCookie },
    body: form,
  })
  const uploadBody = await upload.json().catch(() => ({}))
  assert(upload.status === 201 && uploadBody?.document, "Document upload succeeds (student)", `status ${upload.status}`)
  assert(uploadBody?.document?.verificationStatus === "documents-submitted", "Upload lands as documents-submitted (never verified)")

  // Student cannot delete an under-review doc — but can delete before review:
  const list = await api("/api/profile/documents", { headers: { cookie: ukCookie } })
  assert(list.body?.documents?.length === 1, "Student sees own document in list")

  // Unauthenticated access is denied
  const anonList = await api("/api/profile/documents")
  assert(anonList.status === 401, "Anonymous document list denied")

  // Counsellor endpoints require a counsellor session — a student cookie is rejected
  const studentAsCounsellor = await api(`/api/counsellor/students/xxx/documents`, {
    headers: { cookie: ukCookie },
  })
  assert(
    studentAsCounsellor.status === 401 || studentAsCounsellor.status === 403,
    "Student cookie cannot access counsellor document review",
    `status ${studentAsCounsellor.status}`
  )

  // ------------------------------------------------------------------
  console.log("\n━━ E2E-4. Verification status protection ━━")
  // A student trying to mark their OWN record verified is demoted to self-reported
  const tamper = await api("/api/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json", cookie: ukCookie },
    body: JSON.stringify({
      educationCountry: "GB",
      academicRecords: [
        {
          level: "school-12",
          qualification: "A-levels",
          institution: "Kings College School",
          country: "GB",
          gradingScale: "alevel",
          overallResult: "A*A*B",
          status: "completed",
          verificationStatus: "verified",
        },
      ],
    }),
  })
  assert(tamper.status === 200, "Tamper attempt accepted by API")
  const tamperedGet = await api("/api/profile", { headers: { cookie: ukCookie } })
  const tampered = (tamperedGet.body?.profile?.academicRecords || []).find((r: any) => r.qualification === "A-levels")
  assert(
    tampered?.verificationStatus === "self-reported",
    "Self-granted 'verified' status demoted to self-reported",
    `got ${tampered?.verificationStatus}`
  )

  console.log("\n═══════════════════════════════════════════")
  console.log(`  RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length > 0) {
    console.log("\n  Failures:")
    for (const f of failures) console.log(`   ✘ ${f}`)
    process.exit(1)
  }
  console.log("  ALL E2E CHECKS PASSED ✔")
}

main().catch((e) => {
  console.error("E2E run crashed:", e)
  process.exit(1)
})

// Make this script an isolated module (its globals must not collide with
// other import-less test scripts compiled in the same program).
export {}
