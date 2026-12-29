/**
 * Profile Integration Test Suite — "based on the student info all tools should work"
 * =================================================================================
 * Verifies that every EduCompass tool receives correct, profile-derived signals
 * from the ONE unified student profile, and that guests / empty profiles get
 * neutral behaviour (no crash, no blocking, no fabricated matches).
 *
 * Covers:
 *   - deriveProfileSignals for all education levels + international students
 *   - scholarshipMatch (level + target country)
 *   - examMatch (planned exams + category derivation)
 *   - interview category suggestion
 *   - university filter prefill (degree type + budget)
 *   - career predictor prefill input
 *   - guest / no-profile / partial-profile neutrality
 *
 * Usage: npx tsx scripts/test-profile-integration.ts
 */

import {
  deriveProfileSignals,
  scholarshipMatch,
  examMatch,
  isPreferredCountryUniversity,
  emptySignals,
  INTERVIEW_CATEGORIES,
  type ProfileLike,
} from "../src/lib/profile-signals"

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
// Fixtures
// ---------------------------------------------------------------------------

const cbseClass10: ProfileLike = {
  academicBackground: "10th",
  favoriteSubjects: ["Mathematics", "Science"],
  careerFields: ["Engineering and Technology"],
}

const class12ScienceJEE: ProfileLike = {
  academicBackground: "12th-science",
  stream: "Science",
  favoriteSubjects: ["Physics", "Mathematics"],
  strongestSubjects: ["Physics"],
  careerFields: ["Engineering and Technology", "Computer Science and AI"],
  careerGoals: ["Software Engineer"],
  examsPlanned: ["JEE Main", "JEE Advanced"],
}

const class12CommerceCA: ProfileLike = {
  academicBackground: "12th-commerce",
  stream: "Commerce",
  careerFields: ["Finance and Economics"],
  careerGoals: ["Chartered Accountant"],
  examsPlanned: ["CA Foundation"],
}

const btechCSE: ProfileLike = {
  academicBackground: "undergraduate",
  degree: "B.Tech",
  specialization: "Computer Science",
  currentYear: "2nd Year",
  favoriteSubjects: ["Data Structures and Algorithms"],
  skills: ["Python", "Web Development"],
  careerFields: ["Computer Science and AI"],
  careerGoals: ["Software Engineer"],
}

const mbaAspirantAbroad: ProfileLike = {
  academicBackground: "undergraduate",
  degree: "B.Com",
  currentYear: "Completed",
  careerFields: ["Business and Management"],
  studyDestination: "abroad",
  targetCountries: ["United Kingdom", "United States"],
  examsPlanned: ["GMAT", "IELTS"],
  budgetPreference: "10-20L",
  scholarshipNeeded: true,
}

const pgStudent: ProfileLike = {
  academicBackground: "postgraduate",
  degree: "M.Tech",
  specialization: "AI",
}

const phdStudent: ProfileLike = {
  academicBackground: "phd",
  degree: "PhD",
}

const medicalAspirant: ProfileLike = {
  academicBackground: "12th-science",
  stream: "Science (PCB)",
  careerFields: ["Medicine and Healthcare"],
  careerGoals: ["Doctor"],
  examsPlanned: ["NEET UG"],
}

const lawAspirant: ProfileLike = {
  academicBackground: "12th-arts",
  careerFields: ["Law"],
}

const designStudent: ProfileLike = {
  academicBackground: "12th-arts",
  careerFields: ["Design and Architecture"],
}

const workingProfessional: ProfileLike = {
  academicBackground: "working",
  careerStatus: "Working Professional",
  careerFields: ["Business and Management"],
  dreamRole: "Product Manager",
}

const undecidedStudent: ProfileLike = {
  academicBackground: "10th",
  careerUndecided: true,
  favoriteSubjects: ["English"],
}

// ---------------------------------------------------------------------------
console.log("\n═".repeat(58))
console.log("  PROFILE INTEGRATION — ALL TOOLS WORK FROM THE STUDENT INFO")
console.log("═".repeat(58))

// ---------------------------------------------------------------------------
section("S1. Signal derivation — Indian Class 10 student")
{
  const s = deriveProfileSignals(cbseClass10)
  assert(s.hasProfile, "profile detected")
  assert(s.educationLevel === "10th", "education level 10th")
  assert(s.educationLevelLabel === "Class 10", "level label Class 10")
  assert(s.scholarshipLevels.includes("UG"), "Class 10 student sees UG scholarships")
  assert(s.scholarshipLevels.includes("All"), "All-level scholarships included")
  assert(!s.scholarshipLevels.includes("PG"), "no PG scholarships for Class 10")
  assert(s.interviewCategory === "Engineering", "interest-driven Engineering category (student selected the field)")
  const noFieldC10 = deriveProfileSignals({ academicBackground: "10th", favoriteSubjects: ["English"] })
  assert(noFieldC10.interviewCategory === "Freshers", "Class 10 without career fields defaults to Freshers")
}

section("S2. Signal derivation — Class 12 Science with JEE planned")
{
  const s = deriveProfileSignals(class12ScienceJEE)
  assert(s.examNames.includes("JEE Main"), "planned exam JEE Main surfaced")
  assert(s.examNames.includes("JEE Advanced"), "planned exam JEE Advanced surfaced")
  assert(s.examCategories.includes("Engineering"), "Engineering exam category derived")
  const jee = examMatch({ name: "JEE Main", category: "Engineering" }, s)
  assert(jee === "planned", "JEE Main matches as planned exam")
  const gate = examMatch({ name: "GATE (Graduate Aptitude Test in Engineering)", category: "Engineering" }, s)
  assert(gate === "recommended", "GATE matches via Engineering category")
  const neet = examMatch({ name: "NEET (UG)", category: "Medical" }, s)
  assert(neet === null, "NEET does NOT match a PCM student")
}

section("S3. Signal derivation — Class 12 Commerce CA aspirant")
{
  const s = deriveProfileSignals(class12CommerceCA)
  assert(s.examCategories.includes("Commerce"), "Commerce exam category derived")
  const cat = examMatch({ name: "CA Foundation", category: "Commerce" }, s)
  assert(cat === "planned", "CA Foundation matched as planned")
  const jee = examMatch({ name: "JEE Main", category: "Engineering" }, s)
  assert(jee === null, "JEE does NOT match a Commerce student")
}

section("S4. Signal derivation — B.Tech CSE undergraduate")
{
  const s = deriveProfileSignals(btechCSE)
  assert(s.educationLevel === "UG", "education level UG")
  assert(s.educationLevelLabel === "Undergraduate", "label Undergraduate")
  assert(s.scholarshipLevels.includes("UG"), "UG scholarships surfaced")
  assert(s.universityDegreeType === "PG", "UG student browses PG universities (next step)")
  assert(s.interviewCategory === "Engineering", "Engineering interview category")
  assert(!!s.predictorInput, "predictor prefill built")
  assert(
    s.predictorInput!.currentEducation === "UG" &&
      s.predictorInput!.subjects.includes("Data Structures and Algorithms"),
    "predictor prefill carries education + subjects"
  )
  assert(
    s.predictorInput!.skills.includes("Python"),
    "predictor prefill carries skills"
  )
  assert(
    s.predictorInput!.interests.includes("Computer Science and AI"),
    "predictor prefill carries interests"
  )
  assert(s.summary?.includes("B.Tech") === true, "summary includes degree")
}

section("S5. Signal derivation — study-abroad B.Com graduate (GMAT + IELTS)")
{
  const s = deriveProfileSignals(mbaAspirantAbroad)
  assert(s.prefersAbroad, "abroad preference detected")
  assert(s.studyCountryNames.length === 2, "two target countries")
  assert(s.studyCountryNames.includes("United Kingdom"), "UK in target countries")
  assert(s.universityBudget === "under-20L", "budget 10-20L mapped to under-20L")
  const ukSch = scholarshipMatch({ level: "PG", countryName: "United Kingdom" }, s)
  assert(ukSch === "match", "UK PG scholarship = full match")
  const germanSch = scholarshipMatch({ level: "PG", countryName: "Germany" }, s)
  assert(germanSch === "level", "German PG scholarship = level-only match")
  const ugSch = scholarshipMatch({ level: "UG", countryName: "United Kingdom" }, s)
  assert(ugSch === null, "UG scholarship does not match a graduate")
  const gmat = examMatch({ name: "GMAT (Graduate Management Admission Test)", category: "Management" }, s)
  assert(gmat === "planned", "GMAT matched as planned exam")
  const ielts = examMatch({ name: "IELTS (International English Language Testing System)", category: "Language" }, s)
  assert(ielts === "planned", "IELTS matched as planned exam")
  assert(isPreferredCountryUniversity("United Kingdom", s), "UK university is preferred")
  assert(!isPreferredCountryUniversity("Canada", s), "Canada university is not preferred")
}

section("S6. Signal derivation — PG and PhD students")
{
  const pg = deriveProfileSignals(pgStudent)
  assert(pg.scholarshipLevels.includes("PG"), "PG student sees PG scholarships")
  assert(pg.universityDegreeType === "DOCTORAL", "PG student browses doctoral universities")
  const phd = deriveProfileSignals(phdStudent)
  assert(phd.scholarshipLevels.includes("DOCTORAL"), "PhD student sees DOCTORAL scholarships")
  assert(phd.universityDegreeType === "DOCTORAL", "PhD student browses doctoral universities")
}

section("S7. Interview category mapping")
{
  assert(deriveProfileSignals(medicalAspirant).interviewCategory === "Medical & Healthcare", "medical -> Medical & Healthcare")
  assert(deriveProfileSignals(lawAspirant).interviewCategory === "Law", "law -> Law")
  assert(deriveProfileSignals({ academicBackground: "12th-arts", careerFields: ["Arts and Humanities"] }).interviewCategory === "Arts & Humanities", "humanities -> Arts & Humanities (not Design)")
  assert(deriveProfileSignals({ academicBackground: "12th-arts", careerFields: ["Media and Communication"] }).interviewCategory === "Design", "media -> Design (creative)")
  const commerce = deriveProfileSignals(class12CommerceCA)
  assert(commerce.interviewCategory === "Commerce & Finance", "commerce -> Commerce & Finance")
  const wp = deriveProfileSignals(workingProfessional)
  assert(wp.interviewCategory === "Business & Management", "product goal -> Business & Management")
  // All suggested categories must be real DB categories
  const cats = [
    deriveProfileSignals(medicalAspirant),
    deriveProfileSignals(lawAspirant),
    deriveProfileSignals(designStudent),
    deriveProfileSignals(class12CommerceCA),
    deriveProfileSignals(workingProfessional),
  ]
    .map((s) => s.interviewCategory)
    .filter((x): x is string => !!x)
  assert(
    cats.every((c) => (INTERVIEW_CATEGORIES as readonly string[]).includes(c)),
    "every suggested category exists in the question bank"
  )
}

section("S8. Budget mapping for the Universities tool")
{
  assert(deriveProfileSignals({ ...mbaAspirantAbroad, budgetPreference: "under-5L" }).universityBudget === "under-10L", "under-5L -> under-10L")
  assert(deriveProfileSignals({ ...mbaAspirantAbroad, budgetPreference: "5-10L" }).universityBudget === "under-10L", "5-10L -> under-10L")
  assert(deriveProfileSignals({ ...mbaAspirantAbroad, budgetPreference: "10-20L" }).universityBudget === "under-20L", "10-20L -> under-20L")
  assert(deriveProfileSignals({ ...mbaAspirantAbroad, budgetPreference: "20L+" }).universityBudget === "under-40L", "20L+ -> under-40L")
  assert(deriveProfileSignals({ ...mbaAspirantAbroad, budgetPreference: "any" }).universityBudget === null, "any -> no budget filter")
}

section("S9. Career Predictor prefill — level + stream inference")
{
  const sci = deriveProfileSignals(class12ScienceJEE)
  assert(sci.predictorInput!.currentEducation === "12th", "12th education prefill")
  assert(sci.predictorInput!.stream === "Science", "Science stream prefill")
  const med = deriveProfileSignals(medicalAspirant)
  assert(med.predictorInput!.stream === "Medicine" || med.predictorInput!.stream === "Science", "medical stream prefill")
  const cse = deriveProfileSignals(btechCSE)
  assert(cse.predictorInput!.stream === "Engineering", "B.Tech CSE -> Engineering stream")
  assert(cse.predictorInput!.careerGoals.includes("Software Engineer"), "career goals prefill")
}

section("S10. Neutrality — guests, empty and partial profiles")
{
  const none = deriveProfileSignals(null)
  assert(!none.hasProfile, "no profile -> hasProfile false")
  assert(none.scholarshipLevels.length === 0, "no scholarship levels")
  assert(none.interviewCategory === null, "no interview suggestion")
  assert(none.predictorInput === null, "no predictor prefill")
  assert(
    scholarshipMatch({ level: "UG", countryName: "India" }, none) === null,
    "scholarship matcher returns null without profile"
  )
  assert(
    examMatch({ name: "JEE Main", category: "Engineering" }, none) === null,
    "exam matcher returns null without profile"
  )
  assert(
    !isPreferredCountryUniversity("United States", none),
    "no preferred universities without profile"
  )
  const empty = deriveProfileSignals({})
  assert(!empty.hasProfile, "empty object -> no profile signals")
  assert(empty.predictorInput === null, "empty object -> no predictor prefill")
  const partial = deriveProfileSignals({ favoriteSubjects: ["Mathematics"] })
  assert(partial.hasProfile, "partial profile detected")
  assert(partial.predictorInput !== null, "partial profile still prefills predictor")
  assert(partial.predictorInput!.subjects.includes("Mathematics"), "partial subject carried")
  const e = emptySignals()
  assert(e.studyCountryNames.length === 0 && e.examNames.length === 0, "emptySignals is fully neutral")
}

section("S11. Undecided students are never forced")
{
  const s = deriveProfileSignals(undecidedStudent)
  assert(s.interviewCategory === null, "career-undecided student gets no forced interview category")
  assert(s.predictorInput !== null, "undecided student can still prefill subjects")
}

section("S12. Both-destination and India-only students")
{
  const both = deriveProfileSignals({ ...mbaAspirantAbroad, studyDestination: "both" })
  assert(both.prefersAbroad, "both-destination counts as abroad preference")
  const india = deriveProfileSignals({ ...mbaAspirantAbroad, studyDestination: "india" })
  assert(!india.prefersAbroad, "India-destination is not abroad")
  assert(india.studyCountryNames.length === 0, "India-only student has no target country list")
  assert(scholarshipMatch({ level: "PG", countryName: "Germany" }, india) === "level", "India-only student gets level matches everywhere")
}

// ---------------------------------------------------------------------------
console.log("\n" + "═".repeat(58))
if (failed === 0) {
  console.log(`  RESULT: ${passed} passed, 0 failed`)
  console.log("  ALL CHECKS PASSED ✔")
} else {
  console.log(`  RESULT: ${passed} passed, ${failed} failed`)
  for (const f of failures) console.log(`  ✘ ${f}`)
  process.exit(1)
}
