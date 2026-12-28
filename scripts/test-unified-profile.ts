/**
 * Unified Student Profile — Test Suite
 * =====================================
 * Part A: pure logic tests (mapping, records builder, completion, finder gate)
 * Part B: end-to-end API tests against a running dev server (http://localhost:3000)
 *
 * Usage:
 *   npx tsx scripts/test-unified-profile.ts            # logic only (fast)
 *   BASE_URL=http://localhost:3000 npx tsx scripts/test-unified-profile.ts  # + E2E
 */

import {
  resolveAcademicBackground,
  buildAcademicRecords,
  budgetPreferenceToLegacy,
  legacyToBudgetPreference,
} from "../src/lib/unified-profile-config"
import { calculateProfileCompletion, profilePowersFinder } from "../src/lib/student-profile-service"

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

function section(title: string) {
  console.log(`\n━━ ${title} ━━`)
}

// ---------------------------------------------------------------------------
// PART A — Pure logic
// ---------------------------------------------------------------------------

function partA() {
  section("A1. resolveAcademicBackground (level → engine background id)")

  assert(resolveAcademicBackground("school-9") === "10th", "school-9 → 10th")
  assert(resolveAcademicBackground("school-10") === "10th", "school-10 → 10th")
  assert(
    resolveAcademicBackground("school-11-12", "Science PCM") === "12th-science",
    "11-12 Science PCM → 12th-science"
  )
  assert(
    resolveAcademicBackground("school-11-12", "Commerce") === "12th-commerce",
    "11-12 Commerce → 12th-commerce"
  )
  assert(
    resolveAcademicBackground("school-11-12", "Arts/Humanities") === "12th-arts",
    "11-12 Arts → 12th-arts"
  )
  assert(resolveAcademicBackground("diploma") === "diploma", "diploma → diploma")
  assert(resolveAcademicBackground("undergraduate") === "undergraduate", "undergraduate → undergraduate")
  assert(resolveAcademicBackground("postgraduate") === "postgraduate", "postgraduate → postgraduate")
  assert(resolveAcademicBackground("graduate-working") === "working", "graduate-working → working")

  section("A2. buildAcademicRecords — Class 10 student (pursuing)")
  const class10 = buildAcademicRecords({
    educationLevel: "school-10",
    schoolName: "DPS RK Puram",
    class10Board: "CBSE",
    currentSubjects: ["Mathematics", "Science"],
  })
  assert(class10.length === 1, "one record created")
  assert(class10[0].level === "school-10", "level is school-10")
  assert(class10[0].status === "pursuing", "no percentage yet → pursuing", `got ${class10[0].status}`)
  assert(class10[0].qualification === "Class 10", "qualification labelled")

  section("A3. buildAcademicRecords — Class 12 Science student (completed 10th + 12 marks)")
  const class12 = buildAcademicRecords({
    educationLevel: "school-11-12",
    schoolName: "DPS RK Puram",
    class10Year: "2023",
    class10Percentage: "92%",
    class10SubjectMarks: { Mathematics: "95", Science: "90" },
    class10Board: "CBSE",
    stream12: "Science PCM",
    currentSubjects: ["Physics", "Chemistry", "Mathematics"],
    marks12Overall: "88%",
    yearOfCompletion12: "2025",
  })
  assert(class12.length === 2, "two records (Class 10 + Class 12)", `got ${class12.length}`)
  assert(class12[0].level === "school-10" && class12[0].status === "completed", "Class 10 completed")
  assert(class12[0].overallResult === "92%", "Class 10 result stored")
  assert(
    Object.keys(class12[0].subjectMarks || {}).length === 2,
    "Class 10 subject-wise marks stored"
  )
  assert(class12[1].level === "school-12" && class12[1].stream === "Science PCM", "Class 12 record with stream")
  assert(class12[1].status === "completed", "Class 12 completed (marks present)")

  section("A4. buildAcademicRecords — Undergraduate student")
  const ug = buildAcademicRecords({
    educationLevel: "undergraduate",
    educationLevelNote: undefined as never,
    schoolName: "DPS",
    class10Year: "2021",
    class10Percentage: "90%",
    class10Board: "CBSE",
    collegeName: "VIT Vellore",
    degree: "B.Tech",
    specialization: "Computer Science",
    ugYear: "3rd Year",
    cgpa: "8.4",
    gradYear: "2027",
  } as never extends never ? Parameters<typeof buildAcademicRecords>[0] : never)
  assert(ug.length === 2, "two records (Class 10 + UG)", `got ${ug.length}`)
  const ugRec = ug.find((r) => r.level === "undergraduate")
  assert(!!ugRec, "undergraduate record present")
  assert(ugRec?.qualification === "B.Tech — Computer Science", "qualification = degree — specialization", `got ${ugRec?.qualification}`)
  assert(ugRec?.status === "pursuing", "UG is pursuing")
  assert(ugRec?.overallResult === "8.4", "CGPA stored as overallResult")

  // Regression: UG student who skipped the Class 10 section must NOT get a
  // phantom Class 10 record (empty {} is truthy — guard must check keys).
  const ugNoTenth = buildAcademicRecords({
    educationLevel: "undergraduate",
    schoolName: "KJ Somaiya",
    class10Year: "",
    class10Percentage: "",
    class10Board: "",
    class10SubjectMarks: {},
    collegeName: "KJ Somaiya College of Engineering",
    degree: "B.Tech",
    specialization: "Information Technology",
    ugYear: "2nd Year",
    cgpa: "8.1 CGPA",
    gradYear: "2027",
    ugCompleted: false,
  })
  assert(
    ugNoTenth.length === 1 && ugNoTenth[0].level === "undergraduate",
    "UG with no Class 10 data → only the UG record (no phantom)",
    `got ${ugNoTenth.map((r) => r.level).join(", ")}`
  )

  section("A5. buildAcademicRecords — Postgraduate keeps UG history")
  const pg = buildAcademicRecords({
    educationLevel: "postgraduate",
    schoolName: "DPS",
    class10Year: "2018",
    class10Percentage: "91%",
    class10Board: "CBSE",
    ugQualification: "B.Sc. Computer Science",
    ugInstitution: "Delhi University",
    ugSpecialization: "Computer Science",
    ugResult: "8.2 CGPA",
    pgDegree: "MBA",
    pgInstitution: "IIM Ahmedabad",
    pgSpecialization: "Finance",
    pgPerformance: "7.9 CGPA",
  })
  assert(pg.length === 3, "three records (10th + UG + PG)", `got ${pg.length}`)
  assert(pg.some((r) => r.level === "undergraduate" && r.qualification === "B.Sc. Computer Science"), "UG record preserved")
  assert(pg.some((r) => r.level === "postgraduate" && r.qualification === "MBA"), "PG record created")

  section("A6. Budget mapping (finder ↔ legacy)")
  assert(budgetPreferenceToLegacy("under-5L") === "Under ₹5 Lakhs/year", "under-5L → legacy text")
  assert(budgetPreferenceToLegacy("20L+") === "₹30+ Lakhs/year", "20L+ → legacy text")
  assert(legacyToBudgetPreference("Under ₹5 Lakhs/year") === "under-5L", "legacy → under-5L round-trip")
  assert(legacyToBudgetPreference("₹15-30 Lakhs/year") === "10-20L", "legacy → 10-20L")
  assert(legacyToBudgetPreference("") === "", "empty legacy → empty")

  section("A7. calculateProfileCompletion")
  const empty = calculateProfileCompletion({})
  assert(empty === 0, "empty profile → 0%")
  const undecided = calculateProfileCompletion({
    academicBackground: "12th-science",
    degree: "—",
    careerUndecided: true,
  })
  assert(undecided > 0, "undecided student still earns completion credit")
  const full = calculateProfileCompletion({
    academicBackground: "undergraduate",
    degree: "B.Tech",
    specialization: "CSE",
    institution: "VIT",
    favoriteSubjects: "yes",
    skills: "yes",
    desiredSkills: "yes",
    interests: "yes",
    careerFields: "yes",
    careerUndecided: false,
    careerGoals: "Engineer",
    preferredMode: "any",
    budgetPreference: "any",
    city: "Pune",
    country: "India",
  })
  assert(full === 100, "all checks present → 100%", `got ${full}`)

  section("A8. profilePowersFinder gate")
  assert(!profilePowersFinder({}), "empty profile does NOT power finder")
  assert(
    !profilePowersFinder({ academicBackground: "12th-science" }),
    "background alone is not enough"
  )
  assert(
    profilePowersFinder({ academicBackground: "12th-science", interests: ["Computer Science and AI"] }),
    "background + interests powers finder"
  )
  assert(
    profilePowersFinder({ academicBackground: "10th", favoriteSubjects: ["Mathematics"] }),
    "background + favourite subjects powers finder"
  )
  assert(
    !profilePowersFinder({ interests: ["Law"] }),
    "interests without background does NOT power finder"
  )
}

// ---------------------------------------------------------------------------
// PART B — E2E API tests (require dev server)
// ---------------------------------------------------------------------------

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE_URL}${path}`, init)
  const text = await res.text()
  let body: any = null
  try {
    body = JSON.parse(text)
  } catch {}
  return { status: res.status, body, headers: res.headers }
}

/** Programmatic NextAuth credentials login — returns the session cookie. */
async function loginUser(email: string, password: string): Promise<string> {
  // 1. Fetch a CSRF token (also sets the csrf cookie)
  const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`)
  const csrfToken = ((await csrfRes.json()) as any).csrfToken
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

async function partB() {
  section("B1. Unauthenticated access is blocked")
  const anon = await api("/api/profile")
  assert(anon.status === 401, "GET /api/profile without session → 401", `got ${anon.status}`)

  section("B2. Signup → unified profile PUT → GET round-trip")
  const stamp = Date.now()
  const email = `teststudent_${stamp}@educompass.test`
  const password = "TestPass123!"
  const signup = await api("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Test Student", email, password }),
  })
  assert(signup.status === 200 || signup.status === 201, "signup succeeds", `got ${signup.status}`)

  // Login via credentials endpoint to get the session cookie
  const cookie = await loginUser(email, password)
  assert(cookie.length > 0, "login returns session cookie")
  const authHeaders = {
    "Content-Type": "application/json",
    Cookie: cookie,
  }

  // The unified 8-stage payload exactly as the new onboarding submits it
  const academicRecords = buildAcademicRecords({
    educationLevel: "school-11-12",
    schoolName: "DPS RK Puram",
    class10Year: "2023",
    class10Percentage: "92%",
    class10SubjectMarks: { Mathematics: "95", Science: "90" },
    class10Board: "CBSE",
    stream12: "Science PCM",
    currentSubjects: ["Physics", "Chemistry", "Mathematics"],
    marks12Overall: "88%",
    yearOfCompletion12: "2026",
  })
  const putPayload = {
    academicBackground: resolveAcademicBackground("school-11-12", "Science PCM"),
    degree: "",
    specialization: "",
    streamSubcategory: "Science PCM",
    institution: "DPS RK Puram",
    currentYear: "",
    graduationYear: "2026",
    careerStatus: "Student",
    academicRecords,
    favoriteSubjects: ["Mathematics", "Physics", "Computer Science"],
    strongestSubjects: ["Mathematics"],
    weakSubjects: ["Chemistry"],
    academicAchievements: ["National Science Olympiad Rank 47"],
    skills: ["Python", "Problem Solving"],
    skillLevels: { Python: "beginner" },
    desiredSkills: ["Machine Learning"],
    interests: ["Computer Science and AI", "Engineering and Technology"],
    topInterests: ["Computer Science and AI"],
    careerFields: ["Computer Science and AI"],
    careerGoals: ["Software Engineer"],
    careerMotivations: ["High earning potential"],
    activitiesEnjoyed: ["Coding / building apps"],
    fieldsToExplore: ["Astrophysics"],
    preferredIndustries: ["Information Technology"],
    coursesConsidering: ["B.Tech CSE"],
    preferredMode: "Full-time",
    preferredDuration: "3-4",
    budgetPreference: "10-20L",
    learningStylePreference: "practical",
    workOrientation: "analytical",
    workStyle: "team",
    dreamRole: "AI Researcher",
    preferredQualification: "UG",
    shortTermGoals: "Score 90%+ in Class 12",
    longTermGoals: "Lead an AI team",
    higherEdPlans: "Bachelor's degree (UG)",
    careerUndecided: false,
    scholarshipNeeded: false,
    admissionTimeline: "Within 1 year",
    dateOfBirth: "2008-05-14",
    gender: "Prefer not to say",
    country: "India",
    city: "New Delhi",
    state: "Delhi",
    phone: "+919876543210",
    onboardingComplete: true,
  }
  const put = await api("/api/profile", {
    method: "PUT",
    headers: authHeaders,
    body: JSON.stringify(putPayload),
  })
  assert(put.status === 200, "PUT unified profile → 200", `got ${put.status}`)

  const get = await api("/api/profile", { headers: { Cookie: cookie } })
  assert(get.status === 200, "GET profile → 200")
  const p = get.body?.profile || {}
  assert(p.academicBackground === "12th-science", "academicBackground saved", `got ${p.academicBackground}`)
  assert(Array.isArray(p.favoriteSubjects) && p.favoriteSubjects.length === 3, "favoriteSubjects saved")
  assert(Array.isArray(p.weakSubjects) && p.weakSubjects[0] === "Chemistry", "weakSubjects saved (new field)")
  assert(p.dreamRole === "AI Researcher", "dreamRole saved (new field)", `got ${p.dreamRole}`)
  assert(p.country === "India" && p.city === "New Delhi", "country/city saved (new field)")
  assert(p.careerUndecided === false, "careerUndecided saved (new boolean field)")
  assert(Array.isArray(p.academicRecords) && p.academicRecords.length === 2, "academicRecords list returned", `got ${p.academicRecords?.length}`)
  const r10 = p.academicRecords?.find((r: any) => r.level === "school-10")
  assert(r10?.overallResult === "92%", "Class 10 record result round-trips")
  assert(
    r10?.subjectMarks && Object.keys(r10.subjectMarks).length === 2,
    "Class 10 subject-wise marks round-trip"
  )
  assert(p.profileCompletion > 50, "profileCompletion recalculated > 50", `got ${p.profileCompletion}`)

  section("B3. Profile update (partial) preserves other fields")
  const update = await api("/api/profile", {
    method: "PUT",
    headers: authHeaders,
    body: JSON.stringify({ dreamRole: "ML Engineer at Google" }),
  })
  assert(update.status === 200, "partial PUT → 200")
  const get2 = await api("/api/profile", { headers: { Cookie: cookie } })
  const p2 = get2.body?.profile || {}
  assert(p2.dreamRole === "ML Engineer at Google", "dreamRole updated")
  assert(p2.favoriteSubjects?.length === 3, "favoriteSubjects preserved on partial update")

  section("B4. Legacy payload (old onboarding format) still accepted")
  const legacy = await api("/api/profile", {
    method: "PUT",
    headers: authHeaders,
    body: JSON.stringify({
      phone: "+919876543210",
      preferredChannel: "WhatsApp",
      currentGrade: "12th",
      schoolName: "DPS RK Puram",
      educationBoard: "CBSE",
      gpaOrScores: "92% in 10th",
      targetLevel: "UG",
      intendedField: "Computer Science",
      examsPlanned: JSON.stringify(["JEE Main", "SAT"]),
      studyDestination: "Both",
      targetCountries: JSON.stringify(["India", "United States"]),
      budgetTotal: "₹15-30 Lakhs/year",
      fundingMechanism: "Self-funded",
      extracurriculars: "School quiz team",
      careerObjective: "Research / Academia / PhD",
      onboardingComplete: true,
    }),
  })
  assert(legacy.status === 200, "legacy PUT → 200", `got ${legacy.status}`)
  const get3 = await api("/api/profile", { headers: { Cookie: cookie } })
  const p3 = get3.body?.profile || {}
  assert(Array.isArray(p3.favoriteSubjects) && p3.favoriteSubjects.length === 3, "unified fields survive legacy write")
  assert(p3.phone === "+919876543210", "legacy phone mirrored")

  section("B5. Student A cannot read Student B's profile")
  const emailB = `teststudentb_${stamp}@educompass.test`
  await api("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Student B", email: emailB, password }),
  })
  const cookieB = await loginUser(emailB, password)
  const getB = await api("/api/profile", { headers: { Cookie: cookieB } })
  const pb = getB.body?.profile || {}
  assert(pb.dreamRole !== "ML Engineer at Google", "student B does not see student A's data")
  assert(Array.isArray(pb.academicRecords) ? pb.academicRecords.length === 0 : true, "student B has no academic records")

  section("B6. AI Course Finder consumes profile data (real internal courses)")
  const finder = await api("/api/courses/finder", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      currentEducation: "12th",
      stream: "Science",
      streamSubcategory: "Science PCM",
      academicBackground: "12th-science",
      favoriteSubjects: ["Mathematics", "Physics", "Computer Science"],
      strongestSubjects: ["Mathematics"],
      skills: ["Python"],
      desiredSkills: ["Machine Learning"],
      interests: ["Computer Science and AI", "Engineering and Technology"],
      topInterests: ["Computer Science and AI"],
      careerFields: ["Computer Science and AI"],
      careerGoals: ["Software Engineer"],
      budget: "10-20L",
      preferredDuration: "3-4",
      mode: "Full-time",
    }),
  })
  assert(finder.status === 200, "finder POST → 200", `got ${finder.status}`)
  const recs = finder.body?.courses || finder.body?.recommendations || []
  assert(Array.isArray(recs) && recs.length > 0, "finder returns real course recommendations", `got ${recs.length}`)

  section("B7. Profile survives across sessions (logout → login)")
  const cookieAgain = await loginUser(email, password)
  const getAgain = await api("/api/profile", { headers: { Cookie: cookieAgain } })
  const pAgain = getAgain.body?.profile || {}
  assert(pAgain.dreamRole === "ML Engineer at Google", "profile persists after re-login")
  assert(pAgain.academicRecords?.length === 2, "academic history persists after re-login")
}

// ---------------------------------------------------------------------------

async function main() {
  console.log("Unified Student Profile — Test Suite")
  partA()
  if (BASE_URL) {
    try {
      await partB()
    } catch (e) {
      failed++
      failures.push(`E2E suite crashed: ${e instanceof Error ? e.message : String(e)}`)
      console.error("  ✘ E2E suite crashed:", e)
    }
  } else {
    console.log("\n(skip E2E — set BASE_URL=http://localhost:3000 to run them)")
  }
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
  console.log(`RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length > 0) {
    console.log("\nFailures:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

main()
