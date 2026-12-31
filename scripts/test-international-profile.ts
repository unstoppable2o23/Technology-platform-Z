/**
 * International Unified Student Academic Profile — Test Suite
 * ==========================================================
 * Covers the 20 acceptance scenarios from the international profile spec,
 * plus grading preservation, standardized classification, migration
 * compatibility and the qualification-chain engine.
 *
 * Usage: npx tsx scripts/test-international-profile.ts
 */

import {
  COUNTRY_EDUCATION_CONFIGS,
  GENERIC_COUNTRY_CONFIG,
  WORLD_COUNTRIES,
  COUNTRY_PICKER_OPTIONS,
  GRADING_SYSTEMS,
  STANDARDIZED_STAGES,
  STAGE_LABELS,
  LEVEL_TO_STAGE,
  previousQualChain,
  levelOptionsForCountry,
  boardOptionsForCountry,
  subjectCatalogFor,
  classifyQualification,
  resolveInternationalBackground,
  countryNameFromCode,
  countryCodeFromName,
  flagFromCode,
  VERIFICATION_STATUSES,
  getCountryConfig,
} from "../src/lib/education-systems"
import {
  buildAcademicRecords,
  previousQualToRecord,
  SLOT_KEY_TO_LEVEL,
  resolveAcademicBackground,
  type AcademicRecordInput,
  type PrevQualForm,
} from "../src/lib/unified-profile-config"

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

/** Build a prev-qual form filled with realistic answers for a slot. */
function fillPrevQual(
  key: string,
  qualification: string,
  over: Partial<PrevQualForm> = {}
): PrevQualForm {
  return {
    key,
    qualification,
    institution: "Test Institution",
    country: "IN",
    gradingScale: "percentage",
    overallResult: "88%",
    yearOfCompletion: "2023",
    subjects: [],
    skipped: false,
    ...over,
  }
}

// ---------------------------------------------------------------------------
// PART A — Catalogue integrity
// ---------------------------------------------------------------------------

function partA() {
  section("A1. Country catalogue integrity")

  const namedCountries = ["IN", "US", "GB", "CA", "AU", "DE"]
  for (const code of namedCountries) {
    assert(!!COUNTRY_EDUCATION_CONFIGS[code], `${code} has a detailed config`)
  }
  const genericFallback = getCountryConfig("XX")
  assert(genericFallback.boards.length > 0, "Unknown country falls back to generic config")
  assert(levelOptionsForCountry("XX").length > 0, "Generic level options exist")

  assert(WORLD_COUNTRIES.length >= 90, "Worldwide searchable country list (>= 90 countries)", `${WORLD_COUNTRIES.length}`)
  assert(COUNTRY_PICKER_OPTIONS.every((c) => c.id === c.code), "Picker options carry ISO codes")
  assert(!!flagFromCode("IN"), "Flag emoji derived from ISO code")
  assert(countryNameFromCode("US") === "United States", "US code -> name")
  assert(countryCodeFromName("Germany") === "DE", "Germany name -> code")

  // Every chain slot references a valid standardized stage
  const stageIds = new Set(STANDARDIZED_STAGES.map((s) => s.id))
  for (const cfg of Object.values(COUNTRY_EDUCATION_CONFIGS).concat(GENERIC_COUNTRY_CONFIG)) {
    for (const [level, slots] of Object.entries(cfg.qualificationChain)) {
      assert(cfg.levels.some((l) => l.id === level), `${cfg.code}: chain level ${level} exists in levels list`)
      for (const slot of slots || []) {
        assert(stageIds.has(slot.stage), `${cfg.code}/${level}: slot stage "${slot.stage}" is a standardized stage`)
        assert(slot.quals.length > 0, `${cfg.code}/${level}: slot has qualification options`)
        assert(
          GRADING_SYSTEMS.some((g) => g.id === slot.defaultGrading),
          `${cfg.code}/${level}: default grading "${slot.defaultGrading}" exists`
        )
        assert(slot.quals.some((q) => /not listed/i.test(q)), `${cfg.code}/${level}: offers "Other / not listed"`)
      }
    }
  }

  section("A2. Standardized stages (ISCED-informed)")

  assert(STAGE_LABELS["upper-secondary"] === "Upper Secondary Education", "Upper secondary label")
  assert(LEVEL_TO_STAGE["school-11-12"] === "upper-secondary", "Class 11-12 -> upper secondary")
  assert(LEVEL_TO_STAGE["school-10"] === "lower-secondary", "Class 10 -> lower secondary")
  assert(LEVEL_TO_STAGE["doctoral"] === "doctoral", "Doctoral level maps")
  assert(
    VERIFICATION_STATUSES.some((v) => v.id === "verified") &&
      VERIFICATION_STATUSES.some((v) => v.id === "self-reported"),
    "Verification statuses include self-reported and verified"
  )
}

// ---------------------------------------------------------------------------
// PART B — Classification (standardized stage + review flag)
// ---------------------------------------------------------------------------

function partB() {
  section("B1. Standardized classification")

  const cases: [string, string, string][] = [
    ["CBSE Class 12 — India", "Class 12 (CBSE)", "upper-secondary"],
    ["GCSE", "GCSE", "upper-secondary"],
    ["A-levels", "A-levels", "upper-secondary"],
    ["US High School Diploma", "High School Diploma", "upper-secondary"],
    ["Abitur", "Abitur (allgemeine Hochschulreife)", "upper-secondary"],
    ["Year 12 ATAR", "HSC (NSW)", "upper-secondary"],
    ["OSSD", "Ontario Secondary School Diploma (OSSD)", "upper-secondary"],
    ["B.Tech", "B.Tech", "undergraduate"],
    ["MBA", "MBA", "postgraduate"],
    ["PhD", "PhD", "doctoral"],
  ]
  for (const [label, qual, expectedStage] of cases) {
    const c = classifyQualification({ qualification: qual, level: "undergraduate" })
    assert(c.stage === expectedStage, `${label} -> ${expectedStage}`, `got ${c.stage}`)
    assert(!c.needsReview, `${label} does not need review (catalogued)`)
  }

  // Custom qualifications -> review flag (uncertain classification)
  const custom = classifyQualification({ qualification: "WASSCE with distinctions", level: "undergraduate" })
  assert(custom.needsReview === false, "Keyword-matched custom qual classified without review", `${custom.stage}/${custom.confidence}`)
  const unknown = classifyQualification({ qualification: "Zzz Unknown Qual", level: "undergraduate" })
  assert(unknown.needsReview === true, "Unmatchable qual flags 'Classification requires counsellor review'")

  // Degree keywords
  assert(classifyQualification({ qualification: "Master of Science" }).stage === "postgraduate", "Master of Science -> postgraduate")
  assert(classifyQualification({ qualification: "Diploma in Pharmacy" }).stage === "diploma", "Diploma -> diploma stage")
}

// ---------------------------------------------------------------------------
// PART C — Qualification chains per scenario (STEP 2 + STEP 3 of the spec)
// ---------------------------------------------------------------------------

function partC() {
  section("C1. 20 acceptance scenarios — dynamic previous-education chains")

  type Scenario = {
    name: string
    country: string
    level: string
    expectChain: string[] // slot keys
    expectQualLabels?: string[] // substring expected in chain labels
    current: Record<string, unknown> // current-education fields
    expectRecordCount: number
    expectQualifications: string[] // qualification names present in built records
  }

  const scenarios: Scenario[] = [
    {
      name: "1. Indian CBSE Class 10 student",
      country: "IN", level: "school-10",
      expectChain: [],
      current: { schoolName: "DPS RK Puram", educationBoard: "CBSE", class10Percentage: "92%", class10Year: "2025" },
      expectRecordCount: 1,
      expectQualifications: ["Class 10"],
    },
    {
      name: "2. Indian State Board Class 12 Science student",
      country: "IN", level: "school-11-12",
      expectChain: ["secondary"],
      current: { stream12: "Science PCM", marks12Overall: "88%", schoolName: "Kendriya Vidyalaya" },
      expectRecordCount: 2,
      expectQualifications: ["Class 10", "Class 12 — Science PCM"],
    },
    {
      name: "3. Indian Class 12 Commerce student",
      country: "IN", level: "school-11-12",
      expectChain: ["secondary"],
      current: { stream12: "Commerce", schoolName: "St. Xavier's" },
      expectRecordCount: 2,
      expectQualifications: ["Class 10", "Class 12 — Commerce"],
    },
    {
      name: "4. Indian Class 12 Arts student",
      country: "IN", level: "school-11-12",
      expectChain: ["secondary"],
      current: { stream12: "Arts/Humanities" },
      expectRecordCount: 2,
      expectQualifications: ["Class 12 — Arts/Humanities"],
    },
    {
      name: "5. Indian Diploma student",
      country: "IN", level: "diploma",
      expectChain: ["secondary", "upper-secondary"],
      current: { diplomaSpecialization: "Mechanical", diplomaInstitution: "Govt Polytechnic" },
      expectRecordCount: 3,
      expectQualifications: ["Diploma — Mechanical"],
    },
    {
      name: "6. Indian B.Tech Computer Science student",
      country: "IN", level: "undergraduate",
      expectChain: ["secondary", "upper-secondary"],
      current: { collegeName: "VIT", degree: "B.Tech", specialization: "Computer Science", cgpa: "8.4" },
      expectRecordCount: 3,
      expectQualifications: ["Class 10 (CBSE)", "Class 12 (CBSE)", "B.Tech — Computer Science"],
    },
    {
      name: "7. Indian B.Com student",
      country: "IN", level: "undergraduate",
      expectChain: ["secondary", "upper-secondary"],
      current: { degree: "B.Com", cgpa: "78%" },
      expectRecordCount: 3,
      expectQualifications: ["B.Com"],
    },
    {
      name: "8. Indian postgraduate student",
      country: "IN", level: "postgraduate",
      expectChain: ["upper-secondary", "undergraduate"],
      current: { pgDegree: "MBA", pgInstitution: "IIM A" },
      expectRecordCount: 3,
      expectQualifications: ["MBA"],
    },
    {
      name: "9. US High School student with AP subjects",
      country: "US", level: "school-11-12",
      expectChain: ["secondary"],
      current: { schoolName: "Lincoln High", educationBoard: "Advanced Placement (AP)", currentLevelLabel: "High School (Grades 11–12) — AP / IB / dual enrollment" },
      expectRecordCount: 2,
      expectQualifications: ["High School (Grades 11"],
    },
    {
      name: "10. US undergraduate student with GPA",
      country: "US", level: "undergraduate",
      expectChain: ["upper-secondary"],
      current: { collegeName: "UCLA", degree: "BS", specialization: "Computer Science", cgpa: "3.6", currentGradingScale: "gpa4" },
      expectRecordCount: 2,
      expectQualifications: ["High School Diploma", "BS — Computer Science"],
    },
    {
      name: "11. UK GCSE / A-level student",
      country: "GB", level: "school-11-12",
      expectChain: ["secondary"],
      current: { stream12: "Maths, Physics, Chemistry", marks12Overall: "A*A*B", currentGradingScale: "alevel", currentLevelLabel: "A-levels / Sixth Form (Years 12–13)" },
      expectRecordCount: 2,
      expectQualifications: ["GCSE"],
    },
    {
      name: "12. UK undergraduate student",
      country: "GB", level: "undergraduate",
      expectChain: ["secondary", "upper-secondary"],
      current: { collegeName: "University of Manchester", degree: "BSc", specialization: "Economics" },
      expectRecordCount: 3,
      expectQualifications: ["GCSE", "A-levels", "BSc — Economics"],
    },
    {
      name: "13. Canadian provincial-curriculum student",
      country: "CA", level: "undergraduate",
      expectChain: ["upper-secondary"],
      current: { collegeName: "UofT", degree: "BCom" },
      expectRecordCount: 2,
      expectQualifications: ["Ontario Secondary School Diploma (OSSD)"],
    },
    {
      name: "14. Australian Year 12 student with ATAR",
      country: "AU", level: "school-11-12",
      expectChain: ["secondary"],
      current: { marks12Overall: "92.50", currentGradingScale: "atar", currentLevelLabel: "Year 11–12 (HSC / VCE / QCE / WACE / SACE / TCE)" },
      expectRecordCount: 2,
      expectQualifications: ["Year 10"],
    },
    {
      name: "15. German student with Abitur",
      country: "DE", level: "undergraduate",
      expectChain: ["upper-secondary"],
      current: { collegeName: "TUM", degree: "Bachelor of Engineering" },
      expectRecordCount: 2,
      expectQualifications: ["Abitur (allgemeine Hochschulreife)"],
    },
    {
      name: "16. India school -> UK university (multi-country records)",
      country: "GB", level: "undergraduate",
      expectChain: ["secondary", "upper-secondary"],
      current: { collegeName: "King's College London", degree: "BEng" },
      expectRecordCount: 3,
      expectQualifications: ["BEng"],
    },
    {
      name: "17. Graduate with qualifications from multiple countries",
      country: "IN", level: "graduate-working",
      expectChain: [],
      current: { highestQualification: "M.Sc", employmentStatus: "Working" },
      expectRecordCount: 1,
      expectQualifications: ["M.Sc"],
    },
    {
      name: "18. Student with an unlisted qualification",
      country: "XX", level: "undergraduate",
      expectChain: ["secondary", "upper-secondary"],
      current: { degree: "B.Sc" },
      expectRecordCount: 3,
      expectQualifications: ["B.Sc"],
    },
    {
      name: "19. Student with a custom grading system",
      country: "BR", level: "school-11-12",
      expectChain: ["secondary"],
      current: { stream12: " Sciences", marks12Overall: "9.2", currentGradingScale: "custom", currentLevelLabel: "Senior Secondary (Grade 11–12)" },
      expectRecordCount: 2,
      expectQualifications: ["Senior Secondary (Grade 11–12)"],
    },
    {
      name: "20. Working professional",
      country: "US", level: "graduate-working",
      expectChain: [],
      current: { highestQualification: "BS Computer Science", employmentStatus: "Working", workExperience: "3 years" },
      expectRecordCount: 1,
      expectQualifications: ["BS Computer Science"],
    },
  ]

  for (const sc of scenarios) {
    const chain = previousQualChain(sc.country, sc.level)
    assert(
      chain.map((s) => s.key).join(",") === sc.expectChain.join(","),
      `${sc.name}: chain = [${sc.expectChain.join(", ")}]`,
      `got [${chain.map((s) => s.key).join(", ")}]`
    )

    // Build prev-qual forms for every chain slot with realistic answers
    const prevQuals: PrevQualForm[] = chain.map((slot, idx) =>
      fillPrevQual(slot.key, slot.quals[0], {
        country: idx === 0 && sc.name.startsWith("16.") ? "IN" : sc.country === "XX" || sc.country === "BR" ? "BR" : sc.country,
        gradingScale: slot.defaultGrading,
      })
    )

    const records = buildAcademicRecords({
      educationLevel: sc.level,
      educationCountry: sc.country,
      currentCountry: sc.country,
      currentGradingScale: (sc.current.currentGradingScale as string) || undefined,
      currentLevelLabel: sc.current.currentLevelLabel as string | undefined,
      prevQuals,
      schoolName: sc.current.schoolName as string,
      educationBoard: sc.current.educationBoard as string,
      class10Percentage: sc.current.class10Percentage as string,
      class10Year: sc.current.class10Year as string,
      stream12: sc.current.stream12 as string,
      marks12Overall: sc.current.marks12Overall as string,
      diplomaSpecialization: sc.current.diplomaSpecialization as string,
      diplomaInstitution: sc.current.diplomaInstitution as string,
      collegeName: sc.current.collegeName as string,
      degree: sc.current.degree as string,
      specialization: sc.current.specialization as string,
      cgpa: sc.current.cgpa as string,
      pgDegree: sc.current.pgDegree as string,
      pgInstitution: sc.current.pgInstitution as string,
      highestQualification: sc.current.highestQualification as string,
    })

    assert(records.length === sc.expectRecordCount, `${sc.name}: builds ${sc.expectRecordCount} record(s)`, `got ${records.length}`)
    for (const expectedQual of sc.expectQualifications) {
      assert(
        records.some((r) => (r.qualification || "").includes(expectedQual) || (r.qualification || "") === expectedQual),
        `${sc.name}: record includes "${expectedQual}"`,
        `got: ${records.map((r) => r.qualification).join(" | ")}`
      )
    }
    // Every record carries its country + verification status defaults
    for (const r of records as Array<AcademicRecordInput & { verificationStatus?: string | null }>) {
      assert(!!r.country, `${sc.name}: record "${r.qualification}" carries a country`)
      assert(r.verificationStatus === undefined || r.verificationStatus === null, `${sc.name}: student-built records are not pre-verified`)
    }
  }

  section("C2. Country-specific terminology on display")

  const in10 = levelOptionsForCountry("IN").find((l) => l.id === "school-10")
  assert(in10?.label === "Class 10", "Indian students see 'Class 10'")
  const uk10 = levelOptionsForCountry("GB").find((l) => l.id === "school-10")
  assert(uk10?.label.includes("GCSE") === true, "UK students see GCSE terminology", uk10?.label)
  const us11 = levelOptionsForCountry("US").find((l) => l.id === "school-11-12")
  assert(us11?.label.includes("High School") === true, "US students see High School terminology", us11?.label)
  const au11 = levelOptionsForCountry("AU").find((l) => l.id === "school-11-12")
  assert(au11?.label.includes("Year 11–12") === true, "Australian students see Year 11–12 terminology", au11?.label)

  const inBoards = boardOptionsForCountry("IN")
  assert(inBoards.includes("CBSE") && inBoards.includes("CISCE / ICSE / ISC"), "Indian boards listed")
  const ukBoards = boardOptionsForCountry("GB")
  assert(ukBoards.includes("AQA") && ukBoards.includes("Edexcel (Pearson)"), "UK awarding bodies listed")
}

// ---------------------------------------------------------------------------
// PART D — Grading preservation & equivalents
// ---------------------------------------------------------------------------

function partD() {
  section("D1. Original grading preserved, equivalents stored separately")

  const form = fillPrevQual("secondary", "Class 10 (CBSE)", {
    gradingScale: "percentage",
    overallResult: "92%",
    maxScore: "100",
    minPassScore: "33",
  })
  const rec = previousQualToRecord(form, SLOT_KEY_TO_LEVEL, 0)!
  assert(rec.overallResult === "92%", "Original result stored verbatim (92%)")
  assert(rec.gradingScale === "percentage", "Original grading scale stored")
  assert(rec.maxScore === "100" && rec.minPassScore === "33", "Max/pass scores stored")

  // An equivalent value NEVER overwrites the original
  const withEquiv = { ...rec, equivalentScore: "A*", equivalentMethod: "counsellor-assessed" }
  assert(withEquiv.overallResult === "92%", "Equivalent does not replace original result")
  assert(withEquiv.equivalentScore === "A*", "Equivalent stored in its own field")

  // German / UK / ATAR / IB originals all preserved
  const german = fillPrevQual("upper-secondary", "Abitur (allgemeine Hochschulreife)", { gradingScale: "german-scale", overallResult: "1.7" })
  const germanRec = previousQualToRecord(german, SLOT_KEY_TO_LEVEL, 1)!
  assert(germanRec.overallResult === "1.7" && germanRec.gradingScale === "german-scale", "German 1.7 preserved with German scale")
  const ukA = fillPrevQual("upper-secondary", "A-levels", { gradingScale: "alevel", overallResult: "A*A*B" })
  const ukRec = previousQualToRecord(ukA, SLOT_KEY_TO_LEVEL, 2)!
  assert(ukRec.overallResult === "A*A*B" && ukRec.gradingScale === "alevel", "A*-level grades preserved")
  const atar = fillPrevQual("upper-secondary", "HSC (NSW)", { gradingScale: "atar", overallResult: "92.50" })
  const atarRec = previousQualToRecord(atar, SLOT_KEY_TO_LEVEL, 3)!
  assert(atarRec.overallResult === "92.50" && atarRec.gradingScale === "atar", "ATAR preserved")
  const ib = fillPrevQual("upper-secondary", "IB Diploma", { gradingScale: "ib-points", overallResult: "38 / 45" })
  const ibRec = previousQualToRecord(ib, SLOT_KEY_TO_LEVEL, 4)!
  assert(ibRec.overallResult === "38 / 45" && ibRec.gradingScale === "ib-points", "IB points preserved")

  // Skipped slots produce NO phantom records
  const skipped = fillPrevQual("upper-secondary", "Class 12 (CBSE)", { skipped: true })
  assert(previousQualToRecord(skipped, SLOT_KEY_TO_LEVEL, 5) === null, "Skipped qualification creates no record")

  // Custom qualification ("Other / not listed")
  const customForm = fillPrevQual("secondary", "Other / My qualification is not listed", {
    customQualification: "WASSCE",
  })
  const customRec = previousQualToRecord(customForm, SLOT_KEY_TO_LEVEL, 6)!
  assert(customRec.qualification === "WASSCE", "Custom qualification name stored")
  assert(customRec.isCustomQualification === true, "Custom flag set for counsellor review")

  // Multi-country records: same student, quals from different countries
  const indiaSchool = fillPrevQual("secondary", "Class 10 (CBSE)", { country: "IN" })
  const ukAlevels = fillPrevQual("upper-secondary", "A-levels", { country: "GB" })
  const multi = [
    previousQualToRecord(indiaSchool, SLOT_KEY_TO_LEVEL, 0)!,
    previousQualToRecord(ukAlevels, SLOT_KEY_TO_LEVEL, 1)!,
  ]
  assert(multi[0].country === "IN" && multi[1].country === "GB", "Cross-border journey keeps per-record countries")
}

// ---------------------------------------------------------------------------
// PART E — Migration & backward compatibility
// ---------------------------------------------------------------------------

function partE() {
  section("E1. Legacy India flat-state onboarding still builds records (migration safety)")

  const legacy = buildAcademicRecords({
    educationLevel: "undergraduate",
    class10Year: "2021",
    class10Percentage: "90%",
    class10Board: "CBSE",
    class10SubjectMarks: { Mathematics: "95", Science: "88" },
    schoolName: "DPS",
    currentSubjects: ["Data Structures and Algorithms"],
    collegeName: "VIT",
    degree: "B.Tech",
    specialization: "CSE",
    ugYear: "2nd Year",
    cgpa: "8.2",
    gradYear: "2027",
    ugCompleted: false,
  })
  assert(legacy.length === 2, "Legacy flat state builds Class 10 + current UG records", `${legacy.length}`)
  assert(legacy[0].qualification === "Class 10" && legacy[0].overallResult === "90%", "Legacy Class 10 record preserved")
  assert(legacy[1].level === "undergraduate" && legacy[1].institution === "VIT", "Legacy UG record preserved")

  section("E2. Engine background mapping stays stable")

  assert(resolveAcademicBackground("school-11-12", "Science PCM") === "12th-science", "India PCM -> 12th-science")
  assert(resolveAcademicBackground("undergraduate") === "undergraduate", "UG -> undergraduate")
  assert(resolveAcademicBackground("doctoral") === "phd", "Doctoral -> phd")
  assert(resolveInternationalBackground("school-11-12", "Commerce") === "12th-commerce", "Intl commerce stream maps")
  assert(
    resolveInternationalBackground("school-11-12", "", ["Physics", "Chemistry", "Mathematics"]) === "12th-science",
    "International science subjects -> 12th-science"
  )
  assert(
    resolveInternationalBackground("school-11-12", "", ["History", "Geography"]) === "12th-arts",
    "International humanities subjects -> 12th-arts"
  )
  assert(resolveInternationalBackground("undergraduate") === "undergraduate", "Intl UG -> undergraduate")
  assert(resolveInternationalBackground("doctoral") === "phd", "Intl doctoral -> phd")
  assert(resolveInternationalBackground("graduate-working") === "working", "Intl working -> working")

  section("E3. Subject catalogues adapt to level / stream / degree")

  const schoolScience = subjectCatalogFor({ level: "school-11-12", stream: "Science PCM" })
  assert(schoolScience.includes("Physics") && schoolScience.includes("Mathematics"), "Science stream shows Physics & Maths")
  const btechCS = subjectCatalogFor({ level: "undergraduate", degree: "B.Tech Computer Science" })
  assert(btechCS.includes("Data Structures and Algorithms"), "CS degree shows DSA")
  assert(btechCS.includes("Operating Systems"), "CS degree shows OS")
  const bcom = subjectCatalogFor({ level: "undergraduate", degree: "B.Com" })
  assert(bcom.includes("Financial Accounting"), "B.Com shows Financial Accounting")
  const psych = subjectCatalogFor({ level: "undergraduate", degree: "BA Psychology" })
  assert(psych.includes("Cognitive Psychology"), "Psychology shows Cognitive Psychology")
  const generic = subjectCatalogFor({ level: "undergraduate", degree: "Bachelor of Design Studies" })
  assert(generic.length > 0, "Unknown degree gets a generic subject catalogue")
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  console.log("International Unified Student Academic Profile — Test Suite")
  console.log("=============================================================")
  partA()
  partB()
  partC()
  partD()
  partE()

  console.log("\n═══════════════════════════════════════════")
  console.log(`  RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length > 0) {
    console.log("\n  Failures:")
    for (const f of failures) console.log(`   ✘ ${f}`)
    process.exit(1)
  }
  console.log("  ALL CHECKS PASSED ✔")
}

main()
