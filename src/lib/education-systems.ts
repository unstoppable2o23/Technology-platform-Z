/**
 * International Education Systems Catalog
 * ========================================
 * The configurable catalogue that makes the student profile country-aware:
 *
 *   STEP 1  country of education        -> CountryEduConfig
 *   STEP 2  current education level     -> country-specific level terminology
 *           (mapped to internal level ids)
 *   STEP 3  previous qualifications     -> qualificationChain[level]
 *   STEP 4  grading systems             -> GRADING_SYSTEMS (originals preserved)
 *   STEP 5  subject catalogues          -> subjectCatalogFor(...)
 *
 * The catalogue is data-driven: new countries / boards / qualifications can be
 * added by extending COUNTRY_EDUCATION_CONFIGS — no application rewrite.
 *
 * Standardized stages reference UNESCO ISCED 2011 *broadly* (level labels
 * only). They are an internal reading aid — NOT an official equivalency
 * statement. Uncertain classifications surface "Classification requires
 * counsellor review" to staff instead of guessing.
 *
 * Only real, publicly-known qualifications are listed. Every picker also
 * offers "Other / My qualification is not listed" with free-text entry.
 */

// ---------------------------------------------------------------------------
// Standardized internal education stages (UNESCO ISCED-informed)
// ---------------------------------------------------------------------------

export type StandardizedStage =
  | "primary"
  | "lower-secondary"
  | "upper-secondary"
  | "vocational"
  | "diploma"
  | "undergraduate"
  | "postgraduate"
  | "doctoral"
  | "professional"
  | "other"

export const STANDARDIZED_STAGES: {
  id: StandardizedStage
  label: string
  isced: string
}[] = [
  { id: "primary", label: "Primary Education", isced: "ISCED 1" },
  { id: "lower-secondary", label: "Lower Secondary Education", isced: "ISCED 2" },
  { id: "upper-secondary", label: "Upper Secondary Education", isced: "ISCED 3" },
  { id: "vocational", label: "Vocational / Technical Education", isced: "ISCED 3/4" },
  { id: "diploma", label: "Diploma / Short-cycle Higher Education", isced: "ISCED 4/5" },
  { id: "undergraduate", label: "Undergraduate", isced: "ISCED 6" },
  { id: "postgraduate", label: "Postgraduate", isced: "ISCED 7" },
  { id: "doctoral", label: "Doctoral", isced: "ISCED 8" },
  { id: "professional", label: "Professional / Continuing Education", isced: "ISCED 4" },
  { id: "other", label: "Other", isced: "" },
]

export const STAGE_LABELS: Record<StandardizedStage, string> = STANDARDIZED_STAGES.reduce(
  (acc, s) => ({ ...acc, [s.id]: s.label }),
  {} as Record<StandardizedStage, string>
)

/** Internal level ids (shared with unified-profile-config EducationLevel). */
export type InternalLevel =
  | "school-9"
  | "school-10"
  | "school-11-12"
  | "diploma"
  | "undergraduate"
  | "postgraduate"
  | "doctoral"
  | "graduate-working"

/** Internal level -> standardized stage (the internal classification). */
export const LEVEL_TO_STAGE: Record<InternalLevel, StandardizedStage> = {
  "school-9": "lower-secondary",
  "school-10": "lower-secondary",
  "school-11-12": "upper-secondary",
  diploma: "diploma",
  undergraduate: "undergraduate",
  postgraduate: "postgraduate",
  doctoral: "doctoral",
  "graduate-working": "other",
}

// ---------------------------------------------------------------------------
// Grading systems — originals are ALWAYS preserved, never auto-converted
// ---------------------------------------------------------------------------

export type GradingSystemId =
  | "percentage"
  | "cgpa10"
  | "gpa4"
  | "sgpa10"
  | "letter"
  | "alevel"
  | "gcse"
  | "ib-points"
  | "atar"
  | "pass-merit-distinction"
  | "uk-degree-class"
  | "german-scale"
  | "custom"

export const GRADING_SYSTEMS: {
  id: GradingSystemId
  label: string
  scaleHint: string
  example?: string
}[] = [
  { id: "percentage", label: "Percentage", scaleHint: "0 – 100 %", example: "88%" },
  { id: "cgpa10", label: "CGPA (out of 10)", scaleHint: "0 – 10", example: "8.4 / 10" },
  { id: "gpa4", label: "GPA (out of 4.0)", scaleHint: "0 – 4.0", example: "3.6 / 4.0" },
  { id: "sgpa10", label: "SGPA (out of 10)", scaleHint: "0 – 10 per semester", example: "8.1" },
  { id: "letter", label: "Letter grades", scaleHint: "A – F", example: "A-" },
  { id: "alevel", label: "A-level grades", scaleHint: "A* – E", example: "A*, A, B" },
  { id: "gcse", label: "GCSE / IGCSE grades", scaleHint: "9 – 1", example: "9, 8, 8, 7" },
  { id: "ib-points", label: "IB Diploma points", scaleHint: "0 – 45", example: "38 / 45" },
  { id: "atar", label: "ATAR", scaleHint: "up to 99.95", example: "92.50" },
  { id: "pass-merit-distinction", label: "Pass / Merit / Distinction", scaleHint: "P / M / D", example: "D* D D" },
  { id: "uk-degree-class", label: "UK degree classification", scaleHint: "First / 2:1 / 2:2 / Third / Pass", example: "Upper Second (2:1)" },
  { id: "german-scale", label: "German grade scale", scaleHint: "1.0 (best) – 4.0 (pass)", example: "1.7" },
  { id: "custom", label: "Custom / other grading system", scaleHint: "describe below", example: "—" },
]

export const GRADING_LABEL: Record<string, string> = GRADING_SYSTEMS.reduce(
  (acc, g) => ({ ...acc, [g.id]: g.label }),
  {} as Record<string, string>
)

/** Default grading per country family and education stage. */
export const DEFAULT_GRADING: Record<string, Partial<Record<"secondary" | "upper" | "higher", GradingSystemId>>> = {
  IN: { secondary: "percentage", upper: "percentage", higher: "cgpa10" },
  US: { secondary: "gpa4", upper: "gpa4", higher: "gpa4" },
  UK: { secondary: "gcse", upper: "alevel", higher: "uk-degree-class" },
  CA: { secondary: "percentage", upper: "percentage", higher: "gpa4" },
  AU: { secondary: "percentage", upper: "atar", higher: "gpa4" },
  DE: { secondary: "german-scale", upper: "german-scale", higher: "german-scale" },
  GENERIC: { secondary: "percentage", upper: "percentage", higher: "gpa4" },
}

// ---------------------------------------------------------------------------
// World countries (searchable dropdown) — flag emoji derived from ISO code
// ---------------------------------------------------------------------------

export function flagFromCode(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return "🌍"
  return String.fromCodePoint(
    ...code
      .toUpperCase()
      .split("")
      .map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)
  )
}

export type WorldCountry = { code: string; name: string; region: string }

const COUNTRY_ROWS: [string, string, string][] = [
  // South & Southeast Asia
  ["IN", "India", "Asia"], ["PK", "Pakistan", "Asia"], ["BD", "Bangladesh", "Asia"],
  ["LK", "Sri Lanka", "Asia"], ["NP", "Nepal", "Asia"], ["BT", "Bhutan", "Asia"],
  ["MV", "Maldives", "Asia"], ["AF", "Afghanistan", "Asia"], ["MM", "Myanmar", "Asia"],
  ["TH", "Thailand", "Asia"], ["VN", "Vietnam", "Asia"], ["ID", "Indonesia", "Asia"],
  ["MY", "Malaysia", "Asia"], ["SG", "Singapore", "Asia"], ["PH", "Philippines", "Asia"],
  ["KH", "Cambodia", "Asia"], ["LA", "Laos", "Asia"], ["MN", "Mongolia", "Asia"],
  // East Asia
  ["CN", "China", "Asia"], ["JP", "Japan", "Asia"], ["KR", "South Korea", "Asia"],
  ["TW", "Taiwan", "Asia"], ["HK", "Hong Kong", "Asia"],
  // Middle East / West Asia
  ["AE", "United Arab Emirates", "Asia"], ["SA", "Saudi Arabia", "Asia"], ["QA", "Qatar", "Asia"],
  ["KW", "Kuwait", "Asia"], ["OM", "Oman", "Asia"], ["BH", "Bahrain", "Asia"],
  ["IL", "Israel", "Asia"], ["TR", "Turkey", "Asia"], ["IR", "Iran", "Asia"],
  ["IQ", "Iraq", "Asia"], ["JO", "Jordan", "Asia"], ["LB", "Lebanon", "Asia"],
  // Central Asia
  ["KZ", "Kazakhstan", "Asia"], ["UZ", "Uzbekistan", "Asia"],
  // Europe
  ["GB", "United Kingdom", "Europe"], ["DE", "Germany", "Europe"], ["FR", "France", "Europe"],
  ["IT", "Italy", "Europe"], ["ES", "Spain", "Europe"], ["NL", "Netherlands", "Europe"],
  ["CH", "Switzerland", "Europe"], ["IE", "Ireland", "Europe"], ["SE", "Sweden", "Europe"],
  ["NO", "Norway", "Europe"], ["DK", "Denmark", "Europe"], ["FI", "Finland", "Europe"],
  ["BE", "Belgium", "Europe"], ["AT", "Austria", "Europe"], ["PT", "Portugal", "Europe"],
  ["GR", "Greece", "Europe"], ["PL", "Poland", "Europe"], ["CZ", "Czechia", "Europe"],
  ["HU", "Hungary", "Europe"], ["RO", "Romania", "Europe"], ["BG", "Bulgaria", "Europe"],
  ["UA", "Ukraine", "Europe"], ["RU", "Russia", "Europe"], ["HR", "Croatia", "Europe"],
  ["RS", "Serbia", "Europe"], ["SK", "Slovakia", "Europe"], ["SI", "Slovenia", "Europe"],
  ["EE", "Estonia", "Europe"], ["LV", "Latvia", "Europe"], ["LT", "Lithuania", "Europe"],
  ["LU", "Luxembourg", "Europe"], ["IS", "Iceland", "Europe"], ["MT", "Malta", "Europe"],
  ["CY", "Cyprus", "Europe"],
  // North America
  ["US", "United States", "North America"], ["CA", "Canada", "North America"], ["MX", "Mexico", "North America"],
  // South America
  ["BR", "Brazil", "South America"], ["AR", "Argentina", "South America"], ["CL", "Chile", "South America"],
  ["CO", "Colombia", "South America"], ["PE", "Peru", "South America"], ["VE", "Venezuela", "South America"],
  ["EC", "Ecuador", "South America"], ["UY", "Uruguay", "South America"], ["BO", "Bolivia", "South America"],
  ["PY", "Paraguay", "South America"],
  // Africa
  ["ZA", "South Africa", "Africa"], ["NG", "Nigeria", "Africa"], ["EG", "Egypt", "Africa"],
  ["KE", "Kenya", "Africa"], ["GH", "Ghana", "Africa"], ["ET", "Ethiopia", "Africa"],
  ["TZ", "Tanzania", "Africa"], ["UG", "Uganda", "Africa"], ["ZW", "Zimbabwe", "Africa"],
  ["ZM", "Zambia", "Africa"], ["MA", "Morocco", "Africa"], ["DZ", "Algeria", "Africa"],
  ["TN", "Tunisia", "Africa"], ["SD", "Sudan", "Africa"], ["SN", "Senegal", "Africa"],
  ["CI", "Ivory Coast", "Africa"], ["CM", "Cameroon", "Africa"], ["RW", "Rwanda", "Africa"],
  // Oceania
  ["AU", "Australia", "Oceania"], ["NZ", "New Zealand", "Oceania"], ["FJ", "Fiji", "Oceania"],
]

export const WORLD_COUNTRIES: WorldCountry[] = COUNTRY_ROWS.map(([code, name, region]) => ({
  code,
  name,
  region,
}))

export function countryNameFromCode(code: string): string {
  return WORLD_COUNTRIES.find((c) => c.code === code)?.name || code
}

export function countryCodeFromName(name: string): string {
  if (/^[A-Za-z]{2}$/.test(name)) return name.toUpperCase()
  return WORLD_COUNTRIES.find((c) => c.name.toLowerCase() === name.toLowerCase())?.code || ""
}

/** Options for the searchable country picker (flag + name). */
export const COUNTRY_PICKER_OPTIONS = WORLD_COUNTRIES.map((c) => ({
  id: c.code,
  code: c.code,
  name: c.name,
  flagEmoji: flagFromCode(c.code),
  region: c.region,
}))

// ---------------------------------------------------------------------------
// Qualification slots — what to ask BEFORE the current level
// ---------------------------------------------------------------------------

export type QualSlot = {
  /** Stable key: secondary | upper-secondary | undergraduate | postgraduate | free */
  key: string
  /** Section heading shown to the student (country terminology). */
  sectionLabel: string
  /** Short helper under the heading. */
  hint: string
  stage: StandardizedStage
  /** Real qualification names the student can pick (plus Other/custom in UI). */
  quals: string[]
  defaultGrading: GradingSystemId
  /** True = student may mark it "Not applicable / skip". */
  skippable?: boolean
}

export type CountryEduConfig = {
  code: string
  name: string
  /** Boards / curricula / awarding bodies for current schooling. */
  boards: string[]
  /** Country-specific level terminology mapped to internal ids. */
  levels: { id: InternalLevel; label: string; desc: string }[]
  /** Previous qualifications to collect per current level. */
  qualificationChain: Partial<Record<InternalLevel, QualSlot[]>>
}

const OTHER_QUAL = "Other / My qualification is not listed"

// --- Reusable real qualification names -------------------------------------

const IN_BOARDS = ["CBSE", "CISCE / ICSE / ISC", "State Board", "NIOS", "IB", "Cambridge International", "Other"]

// ---------------------------------------------------------------------------
// Country configurations
// ---------------------------------------------------------------------------

export const GENERIC_COUNTRY_CONFIG: CountryEduConfig = {
  code: "GENERIC",
  name: "Other country",
  boards: ["National curriculum", "IB", "Cambridge International", "Other"],
  levels: [
    { id: "school-9", label: "Middle / Lower Secondary (Grade 8–9)", desc: "Currently in lower secondary school" },
    { id: "school-10", label: "Secondary School (Grade 10)", desc: "Appearing or completed secondary school" },
    { id: "school-11-12", label: "Senior Secondary (Grade 11–12)", desc: "Upper secondary / pre-university" },
    { id: "diploma", label: "Diploma / Vocational", desc: "Diploma, technical or professional program" },
    { id: "undergraduate", label: "Undergraduate", desc: "Pursuing or completed a bachelor's degree" },
    { id: "postgraduate", label: "Postgraduate", desc: "Pursuing or completed a master's degree" },
    { id: "doctoral", label: "Doctoral (PhD)", desc: "Pursuing or completed a doctorate" },
    { id: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking employment" },
  ],
  qualificationChain: {
    "school-11-12": [
      {
        key: "secondary",
        sectionLabel: "Secondary School Certificate (Grade 10 or equivalent)",
        hint: "Your grade-10 / secondary school qualification.",
        stage: "lower-secondary",
        quals: ["Secondary School Certificate (SSC)", "O Levels", "IGCSE", OTHER_QUAL],
        defaultGrading: "percentage",
        skippable: true,
      },
    ],
    diploma: [
      {
        key: "secondary",
        sectionLabel: "Secondary School Certificate (Grade 10 or equivalent)",
        hint: "Your secondary school qualification before the diploma.",
        stage: "lower-secondary",
        quals: ["Secondary School Certificate (SSC)", "O Levels", "IGCSE", OTHER_QUAL],
        defaultGrading: "percentage",
      },
      {
        key: "upper-secondary",
        sectionLabel: "Senior Secondary (Grade 12, if completed)",
        hint: "Skip if your diploma did not require grade 12.",
        stage: "upper-secondary",
        quals: ["Higher Secondary Certificate (HSC)", "Senior Secondary Certificate", "A Levels", OTHER_QUAL],
        defaultGrading: "percentage",
        skippable: true,
      },
    ],
    undergraduate: [
      {
        key: "secondary",
        sectionLabel: "Secondary School Certificate (Grade 10 or equivalent)",
        hint: "Your grade-10 qualification.",
        stage: "lower-secondary",
        quals: ["Secondary School Certificate (SSC)", "O Levels", "IGCSE", OTHER_QUAL],
        defaultGrading: "percentage",
        skippable: true,
      },
      {
        key: "upper-secondary",
        sectionLabel: "University-entry qualification (Grade 12 / senior secondary)",
        hint: "The qualification you completed before entering university.",
        stage: "upper-secondary",
        quals: ["Higher Secondary Certificate (HSC)", "Senior Secondary Certificate", "A Levels", "IB Diploma", OTHER_QUAL],
        defaultGrading: "percentage",
      },
    ],
    postgraduate: [
      {
        key: "upper-secondary",
        sectionLabel: "University-entry qualification (if known)",
        hint: "Optional — skip if you prefer.",
        stage: "upper-secondary",
        quals: ["Higher Secondary Certificate (HSC)", "A Levels", "IB Diploma", OTHER_QUAL],
        defaultGrading: "percentage",
        skippable: true,
      },
      {
        key: "undergraduate",
        sectionLabel: "Bachelor's degree",
        hint: "Your undergraduate qualification.",
        stage: "undergraduate",
        quals: ["Bachelor's Degree", "Bachelor of Science", "Bachelor of Arts", "Bachelor of Commerce", "Bachelor of Engineering / Technology", "Other / My qualification is not listed"],
        defaultGrading: "gpa4",
      },
    ],
    "graduate-working": [],
    doctoral: [
      {
        key: "undergraduate",
        sectionLabel: "Bachelor's degree",
        hint: "Your undergraduate qualification.",
        stage: "undergraduate",
        quals: ["Bachelor's Degree", "Other / My qualification is not listed"],
        defaultGrading: "gpa4",
      },
      {
        key: "postgraduate",
        sectionLabel: "Master's degree",
        hint: "Your postgraduate qualification.",
        stage: "postgraduate",
        quals: ["Master's Degree", "Other / My qualification is not listed"],
        defaultGrading: "gpa4",
      },
    ],
  },
}

export const COUNTRY_EDUCATION_CONFIGS: Record<string, CountryEduConfig> = {
  // ------------------------------------------------------------------ INDIA
  IN: {
    code: "IN",
    name: "India",
    boards: IN_BOARDS,
    levels: [
      { id: "school-9", label: "Class 8–9", desc: "Middle school" },
      { id: "school-10", label: "Class 10", desc: "Appearing or completed Class 10" },
      { id: "school-11-12", label: "Class 11–12", desc: "Senior secondary (any stream)" },
      { id: "diploma", label: "Diploma / Polytechnic", desc: "Diploma program after Class 10 or 12" },
      { id: "undergraduate", label: "Undergraduate", desc: "Pursuing or completed a bachelor's degree" },
      { id: "postgraduate", label: "Postgraduate", desc: "Pursuing or completed a master's degree" },
      { id: "doctoral", label: "Doctoral (PhD)", desc: "Pursuing or completed a PhD" },
      { id: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking" },
    ],
    qualificationChain: {
      "school-11-12": [
        {
          key: "secondary",
          sectionLabel: "Class 10 (Secondary School)",
          hint: "Your Class 10 qualification.",
          stage: "lower-secondary",
          quals: ["Class 10 (CBSE)", "Class 10 (ICSE)", "Class 10 (State Board)", "Class 10 (NIOS)", "Class 10 (Other)", OTHER_QUAL],
          defaultGrading: "percentage",
        },
      ],
      diploma: [
        {
          key: "secondary",
          sectionLabel: "Class 10 (Secondary School)",
          hint: "Your Class 10 qualification before the diploma.",
          stage: "lower-secondary",
          quals: ["Class 10 (CBSE)", "Class 10 (ICSE)", "Class 10 (State Board)", "Class 10 (NIOS)", OTHER_QUAL],
          defaultGrading: "percentage",
        },
        {
          key: "upper-secondary",
          sectionLabel: "Class 12 (if completed)",
          hint: "Skip if you entered the diploma after Class 10.",
          stage: "upper-secondary",
          quals: ["Class 12 (CBSE)", "Class 12 (ICSE)", "Class 12 (State Board)", OTHER_QUAL],
          defaultGrading: "percentage",
          skippable: true,
        },
      ],
      undergraduate: [
        {
          key: "secondary",
          sectionLabel: "Class 10 (Secondary School)",
          hint: "Your Class 10 qualification.",
          stage: "lower-secondary",
          quals: ["Class 10 (CBSE)", "Class 10 (ICSE)", "Class 10 (State Board)", "Class 10 (NIOS)", OTHER_QUAL],
          defaultGrading: "percentage",
        },
        {
          key: "upper-secondary",
          sectionLabel: "Class 12 (Senior Secondary)",
          hint: "The qualification you completed before entering university.",
          stage: "upper-secondary",
          quals: ["Class 12 (CBSE)", "Class 12 (ICSE)", "Class 12 (State Board)", "Class 12 (NIOS)", OTHER_QUAL],
          defaultGrading: "percentage",
        },
      ],
      postgraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "Class 12 (optional)",
          hint: "Skip if you don't have these details handy.",
          stage: "upper-secondary",
          quals: ["Class 12 (CBSE)", "Class 12 (ICSE)", "Class 12 (State Board)", OTHER_QUAL],
          defaultGrading: "percentage",
          skippable: true,
        },
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["B.Tech", "B.E.", "B.Sc", "B.Com", "B.A.", "B.A. (Hons)", "BBA", "BCA", "MBBS", "LLB", "Other / My qualification is not listed"],
          defaultGrading: "cgpa10",
        },
      ],
      "graduate-working": [],
      doctoral: [
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["B.Tech", "B.Sc", "B.A.", "Other / My qualification is not listed"],
          defaultGrading: "cgpa10",
        },
        {
          key: "postgraduate",
          sectionLabel: "Master's degree",
          hint: "Your postgraduate qualification.",
          stage: "postgraduate",
          quals: ["M.Tech", "M.Sc", "M.A.", "MBA", "M.Com", "Other / My qualification is not listed"],
          defaultGrading: "cgpa10",
        },
      ],
    },
  },

  // ---------------------------------------------------------- UNITED STATES
  US: {
    code: "US",
    name: "United States",
    boards: ["Public school district", "Private school", "Charter school", "IB", "Advanced Placement (AP)", "Home school", "GED", "Other"],
    levels: [
      { id: "school-9", label: "Middle School (Grades 6–8)", desc: "Currently in middle school" },
      { id: "school-10", label: "High School (Grades 9–10)", desc: "First half of high school" },
      { id: "school-11-12", label: "High School (Grades 11–12)", desc: "Upper high school, AP / IB / dual enrollment" },
      { id: "diploma", label: "Associate Degree / Community College / Vocational", desc: "Associate degree, community college or technical program" },
      { id: "undergraduate", label: "Undergraduate (Bachelor's)", desc: "Pursuing or completed a bachelor's degree" },
      { id: "postgraduate", label: "Graduate (Master's)", desc: "Pursuing or completed a master's degree" },
      { id: "doctoral", label: "Doctoral (PhD / EdD / JD / MD)", desc: "Pursuing or completed a doctorate or professional doctorate" },
      { id: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking" },
    ],
    qualificationChain: {
      "school-11-12": [
        {
          key: "secondary",
          sectionLabel: "Earlier high school / middle school record (optional)",
          hint: "Skip if not applicable.",
          stage: "lower-secondary",
          quals: ["Middle school record", OTHER_QUAL],
          defaultGrading: "letter",
          skippable: true,
        },
      ],
      diploma: [
        {
          key: "upper-secondary",
          sectionLabel: "High School (if completed)",
          hint: "Skip if you entered the associate program without finishing high school.",
          stage: "upper-secondary",
          quals: ["High School Diploma", "GED", OTHER_QUAL],
          defaultGrading: "gpa4",
          skippable: true,
        },
      ],
      undergraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "High School",
          hint: "Your high school / university-entry qualification.",
          stage: "upper-secondary",
          quals: ["High School Diploma", "GED", "IB Diploma", OTHER_QUAL],
          defaultGrading: "gpa4",
        },
      ],
      postgraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "High School (optional)",
          hint: "Skip if you prefer.",
          stage: "upper-secondary",
          quals: ["High School Diploma", "GED", OTHER_QUAL],
          defaultGrading: "gpa4",
          skippable: true,
        },
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["Bachelor of Science (BS)", "Bachelor of Arts (BA)", "Bachelor of Business Administration (BBA)", "Bachelor of Engineering (BEng)", "Other / My qualification is not listed"],
          defaultGrading: "gpa4",
        },
      ],
      doctoral: [
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["BS", "BA", "Other / My qualification is not listed"],
          defaultGrading: "gpa4",
        },
        {
          key: "postgraduate",
          sectionLabel: "Master's degree",
          hint: "Your postgraduate qualification.",
          stage: "postgraduate",
          quals: ["MS", "MA", "MBA", "Other / My qualification is not listed"],
          defaultGrading: "gpa4",
        },
      ],
      "graduate-working": [],
      "school-9": [],
      "school-10": [],
    },
  },

  // --------------------------------------------------------- UNITED KINGDOM
  GB: {
    code: "GB",
    name: "United Kingdom",
    boards: ["AQA", "Edexcel (Pearson)", "OCR", "WJEC / Eduqas", "CCEA", "CISCE / Cambridge International", "IB", "Other"],
    levels: [
      { id: "school-9", label: "Secondary School (Years 7–9)", desc: "Key Stage 3" },
      { id: "school-10", label: "GCSE / IGCSE (Years 10–11)", desc: "Studying for or completed GCSEs" },
      { id: "school-11-12", label: "A-levels / Sixth Form (Years 12–13)", desc: "A-levels, AS-levels, BTEC, T Levels or IB" },
      { id: "diploma", label: "BTEC / Vocational / Foundation / Access to HE", desc: "Vocational and technical qualifications" },
      { id: "undergraduate", label: "Undergraduate", desc: "Pursuing or completed a bachelor's degree" },
      { id: "postgraduate", label: "Postgraduate (Master's)", desc: "Pursuing or completed a master's degree" },
      { id: "doctoral", label: "Doctoral (PhD)", desc: "Pursuing or completed a doctorate" },
      { id: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking" },
    ],
    qualificationChain: {
      "school-11-12": [
        {
          key: "secondary",
          sectionLabel: "GCSE / IGCSE",
          hint: "Your GCSE or IGCSE qualifications.",
          stage: "upper-secondary",
          quals: ["GCSE", "IGCSE", OTHER_QUAL],
          defaultGrading: "gcse",
        },
      ],
      diploma: [
        {
          key: "secondary",
          sectionLabel: "GCSE / IGCSE (if completed)",
          hint: "Skip if you went straight into a vocational route.",
          stage: "upper-secondary",
          quals: ["GCSE", "IGCSE", OTHER_QUAL],
          defaultGrading: "gcse",
          skippable: true,
        },
      ],
      undergraduate: [
        {
          key: "secondary",
          sectionLabel: "GCSE / IGCSE",
          hint: "Your secondary school qualifications.",
          stage: "upper-secondary",
          quals: ["GCSE", "IGCSE", OTHER_QUAL],
          defaultGrading: "gcse",
        },
        {
          key: "upper-secondary",
          sectionLabel: "A-levels / BTEC / IB (university-entry qualification)",
          hint: "The qualification you completed before entering university.",
          stage: "upper-secondary",
          quals: ["A-levels", "AS-levels", "BTEC Level 3", "IB Diploma", "T Levels", "Access to Higher Education Diploma", "Foundation Course", OTHER_QUAL],
          defaultGrading: "alevel",
        },
      ],
      postgraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "A-levels / equivalent (optional)",
          hint: "Skip if you prefer.",
          stage: "upper-secondary",
          quals: ["A-levels", "BTEC Level 3", "IB Diploma", "Access to Higher Education Diploma", OTHER_QUAL],
          defaultGrading: "alevel",
          skippable: true,
        },
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["BA", "BSc", "BEng", "LLB", "BBA", "MBBS", "Other / My qualification is not listed"],
          defaultGrading: "uk-degree-class",
        },
      ],
      doctoral: [
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["BA", "BSc", "Other / My qualification is not listed"],
          defaultGrading: "uk-degree-class",
        },
        {
          key: "postgraduate",
          sectionLabel: "Master's degree",
          hint: "Your postgraduate qualification.",
          stage: "postgraduate",
          quals: ["MA", "MSc", "MBA", "Other / My qualification is not listed"],
          defaultGrading: "uk-degree-class",
        },
      ],
      "graduate-working": [],
      "school-9": [],
      "school-10": [],
    },
  },

  // ----------------------------------------------------------------- CANADA
  CA: {
    code: "CA",
    name: "Canada",
    boards: ["Provincial curriculum", "Ontario (OSSD)", "Quebec (MEQ)", "British Columbia", "Alberta", "IB", "Advanced Placement (AP)", "Other"],
    levels: [
      { id: "school-9", label: "Middle School (Grades 7–8)", desc: "Currently in middle school" },
      { id: "school-10", label: "Secondary School (Grades 9–10)", desc: "Early secondary" },
      { id: "school-11-12", label: "High School (Grades 11–12) / OSSD / CEGEP", desc: "Provincial diploma years" },
      { id: "diploma", label: "College Diploma / CEGEP / Vocational", desc: "College diploma or technical program" },
      { id: "undergraduate", label: "Undergraduate (Bachelor's)", desc: "Pursuing or completed a bachelor's degree" },
      { id: "postgraduate", label: "Postgraduate (Master's)", desc: "Pursuing or completed a master's degree" },
      { id: "doctoral", label: "Doctoral (PhD)", desc: "Pursuing or completed a doctorate" },
      { id: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking" },
    ],
    qualificationChain: {
      "school-11-12": [],
      diploma: [
        {
          key: "upper-secondary",
          sectionLabel: "High School Diploma (if completed)",
          hint: "Skip if not applicable.",
          stage: "upper-secondary",
          quals: ["Ontario Secondary School Diploma (OSSD)", "Quebec Secondary School Diploma", "Provincial High School Diploma", OTHER_QUAL],
          defaultGrading: "percentage",
          skippable: true,
        },
      ],
      undergraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "High School Diploma / CEGEP",
          hint: "Your university-entry qualification.",
          stage: "upper-secondary",
          quals: ["Ontario Secondary School Diploma (OSSD)", "Quebec Secondary School Diploma + CEGEP", "Provincial High School Diploma", "IB Diploma", OTHER_QUAL],
          defaultGrading: "percentage",
        },
      ],
      postgraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "High School (optional)",
          hint: "Skip if you prefer.",
          stage: "upper-secondary",
          quals: ["Provincial High School Diploma", "CEGEP", OTHER_QUAL],
          defaultGrading: "percentage",
          skippable: true,
        },
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["BA", "BSc", "BCom", "BEng", "Other / My qualification is not listed"],
          defaultGrading: "gpa4",
        },
      ],
      doctoral: [
        { key: "undergraduate", sectionLabel: "Bachelor's degree", hint: "Your undergraduate qualification.", stage: "undergraduate", quals: ["BA", "BSc", "Other / My qualification is not listed"], defaultGrading: "gpa4" },
        { key: "postgraduate", sectionLabel: "Master's degree", hint: "Your postgraduate qualification.", stage: "postgraduate", quals: ["MA", "MSc", "MBA", "Other / My qualification is not listed"], defaultGrading: "gpa4" },
      ],
      "graduate-working": [],
      "school-9": [],
      "school-10": [],
    },
  },

  // ------------------------------------------------------------- AUSTRALIA
  AU: {
    code: "AU",
    name: "Australia",
    boards: ["NSW (HSC)", "Victoria (VCE)", "Queensland (QCE)", "Western Australia (WACE)", "South Australia (SACE)", "Tasmania (TCE)", "IB", "Other"],
    levels: [
      { id: "school-9", label: "Year 9 or below", desc: "Junior secondary" },
      { id: "school-10", label: "Year 10", desc: "Middle secondary / School Certificate" },
      { id: "school-11-12", label: "Year 11–12 (HSC / VCE / QCE / WACE / SACE / TCE)", desc: "Senior secondary, ATAR" },
      { id: "diploma", label: "VET / TAFE / Diploma", desc: "Vocational education and training" },
      { id: "undergraduate", label: "Undergraduate (Bachelor's)", desc: "Pursuing or completed a bachelor's degree" },
      { id: "postgraduate", label: "Postgraduate (Master's)", desc: "Pursuing or completed a master's degree" },
      { id: "doctoral", label: "Doctoral (PhD)", desc: "Pursuing or completed a doctorate" },
      { id: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking" },
    ],
    qualificationChain: {
      "school-11-12": [
        {
          key: "secondary",
          sectionLabel: "Year 10 (if completed)",
          hint: "Skip if not applicable.",
          stage: "lower-secondary",
          quals: ["Year 10 Certificate", OTHER_QUAL],
          defaultGrading: "letter",
          skippable: true,
        },
      ],
      diploma: [
        {
          key: "secondary",
          sectionLabel: "Year 10 / Year 12 (if completed)",
          hint: "Skip if you entered VET/TAFE directly.",
          stage: "upper-secondary",
          quals: ["Year 10 Certificate", "Senior Secondary Certificate", OTHER_QUAL],
          defaultGrading: "letter",
          skippable: true,
        },
      ],
      undergraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "Year 12 Certificate (HSC / VCE / QCE / WACE / SACE / TCE)",
          hint: "Your university-entry qualification, with ATAR if you received one.",
          stage: "upper-secondary",
          quals: ["HSC (NSW)", "VCE (Victoria)", "QCE (Queensland)", "WACE (Western Australia)", "SACE (South Australia)", "TCE (Tasmania)", "IB Diploma", OTHER_QUAL],
          defaultGrading: "atar",
        },
      ],
      postgraduate: [
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["BA", "BSc", "BCom", "BEng", "LLB", "Other / My qualification is not listed"],
          defaultGrading: "gpa4",
        },
      ],
      doctoral: [
        { key: "undergraduate", sectionLabel: "Bachelor's degree", hint: "Your undergraduate qualification.", stage: "undergraduate", quals: ["BA", "BSc", "Other / My qualification is not listed"], defaultGrading: "gpa4" },
        { key: "postgraduate", sectionLabel: "Master's degree", hint: "Your postgraduate qualification.", stage: "postgraduate", quals: ["MA", "MSc", "MBA", "Other / My qualification is not listed"], defaultGrading: "gpa4" },
      ],
      "graduate-working": [],
      "school-9": [],
      "school-10": [],
    },
  },

  // --------------------------------------------------------------- GERMANY
  DE: {
    code: "DE",
    name: "Germany",
    boards: ["Public (staatlich)", "Abitur / Gymnasium", "Realschule", "Hauptschule", "Gesamtschule", "IB", "Other"],
    levels: [
      { id: "school-9", label: "Grundschule / Orientierungsstufe", desc: "Primary and lower secondary" },
      { id: "school-10", label: "Class 10 (Mittlere Reife / Realschulabschluss)", desc: "End of Class 10 school-leaving certificate" },
      { id: "school-11-12", label: "Gymnasiale Oberstufe (Abitur / Fachhochschulreife)", desc: "Grades 11–13 leading to Abitur" },
      { id: "diploma", label: "Ausbildung / Vocational", desc: "Dual vocational training program" },
      { id: "undergraduate", label: "Undergraduate (Bachelor's)", desc: "Pursuing or completed a bachelor's degree" },
      { id: "postgraduate", label: "Postgraduate (Master's)", desc: "Pursuing or completed a master's degree" },
      { id: "doctoral", label: "Doctoral (PhD / Promotion)", desc: "Pursuing or completed a doctorate" },
      { id: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking" },
    ],
    qualificationChain: {
      "school-11-12": [
        {
          key: "secondary",
          sectionLabel: "Mittlere Reife / Realschulabschluss (Class 10, if completed)",
          hint: "Skip if your Gymnasium path did not include a separate certificate.",
          stage: "lower-secondary",
          quals: ["Realschulabschluss / Mittlere Reife", "Hauptschulabschluss", OTHER_QUAL],
          defaultGrading: "german-scale",
          skippable: true,
        },
      ],
      diploma: [
        {
          key: "secondary",
          sectionLabel: "School-leaving certificate (Class 10)",
          hint: "Your Class 10 qualification before Ausbildung.",
          stage: "lower-secondary",
          quals: ["Realschulabschluss / Mittlere Reife", "Hauptschulabschluss", OTHER_QUAL],
          defaultGrading: "german-scale",
        },
      ],
      undergraduate: [
        {
          key: "upper-secondary",
          sectionLabel: "Abitur / Fachhochschulreife",
          hint: "Your university-entry qualification.",
          stage: "upper-secondary",
          quals: ["Abitur (allgemeine Hochschulreife)", "Fachhochschulreife", " fachgebundene Hochschulreife", "IB Diploma", OTHER_QUAL].map((q) => q.trim()),
          defaultGrading: "german-scale",
        },
      ],
      postgraduate: [
        {
          key: "undergraduate",
          sectionLabel: "Bachelor's degree",
          hint: "Your undergraduate qualification.",
          stage: "undergraduate",
          quals: ["Bachelor of Science", "Bachelor of Arts", "Bachelor of Engineering", "Other / My qualification is not listed"],
          defaultGrading: "german-scale",
        },
      ],
      doctoral: [
        { key: "undergraduate", sectionLabel: "Bachelor's degree", hint: "Your undergraduate qualification.", stage: "undergraduate", quals: ["Bachelor's Degree", "Other / My qualification is not listed"], defaultGrading: "german-scale" },
        { key: "postgraduate", sectionLabel: "Master's degree", hint: "Your postgraduate qualification.", stage: "postgraduate", quals: ["Master's Degree", "Other / My qualification is not listed"], defaultGrading: "german-scale" },
      ],
      "graduate-working": [],
      "school-9": [],
      "school-10": [],
    },
  },
}

/** Detailed countries first, generic fallback for everything else. */
export function getCountryConfig(countryCodeOrName?: string | null): CountryEduConfig {
  if (!countryCodeOrName) return GENERIC_COUNTRY_CONFIG
  const code =
    countryCodeFromName(countryCodeOrName) || countryCodeOrName.trim().toUpperCase()
  return COUNTRY_EDUCATION_CONFIGS[code] || { ...GENERIC_COUNTRY_CONFIG, code, name: countryNameFromCode(code) || countryCodeOrName }
}

/** Country-specific level options (falls back to generic terminology). */
export function levelOptionsForCountry(countryCodeOrName?: string | null) {
  return getCountryConfig(countryCodeOrName).levels
}

/** Country-specific board / curriculum options. */
export function boardOptionsForCountry(countryCodeOrName?: string | null) {
  return getCountryConfig(countryCodeOrName).boards
}

/** The dynamic previous-education chain for the current level. */
export function previousQualChain(countryCodeOrName: string | null | undefined, level: string): QualSlot[] {
  const cfg = getCountryConfig(countryCodeOrName)
  return cfg.qualificationChain[level as InternalLevel] || []
}

export const OTHER_QUAL_OPTION = OTHER_QUAL

// ---------------------------------------------------------------------------
// Standardized classification (counsellor / super admin view)
// ---------------------------------------------------------------------------

export type Classification = {
  stage: StandardizedStage
  stageLabel: string
  isced: string
  /** high = catalogued qualification; low = inferred from level (needs review). */
  confidence: "high" | "medium" | "low"
  needsReview: boolean
}

/** Known qualification names -> standardized stage, gathered from the catalog. */
const QUALIFICATION_STAGE_INDEX: Map<string, StandardizedStage> = (() => {
  const idx = new Map<string, StandardizedStage>()
  for (const cfg of Object.values(COUNTRY_EDUCATION_CONFIGS).concat(GENERIC_COUNTRY_CONFIG)) {
    for (const slots of Object.values(cfg.qualificationChain)) {
      for (const slot of slots || []) {
        for (const q of slot.quals) {
          if (q !== OTHER_QUAL && !idx.has(q)) idx.set(q, slot.stage)
        }
      }
    }
  }
  // Well-known extras (real, publicly documented qualifications)
  idx.set("Abitur (allgemeine Hochschulreife)", "upper-secondary")
  idx.set("Fachhochschulreife", "upper-secondary")
  idx.set("Hauptschulabschluss", "lower-secondary")
  idx.set("Realschulabschluss / Mittlere Reife", "lower-secondary")
  idx.set("Grundschule", "primary")
  return idx
})()

const KNOWN_KEYWORDS: [RegExp, StandardizedStage][] = [
  [/ph\.?d|doctoral|promotion/i, "doctoral"],
  [/master|postgraduate|\bmsc\b|\bma\b|\bmba\b|\bm\.?tech\b|\bm\.?sc\b/i, "postgraduate"],
  [/bachelor|undergraduate|\bbtech\b|\bb\.?tech\b|\bbsc\b|\bba\b(?!.*level)|b\.?e\.?\b|mbbs|\bllb\b|bba|bca/i, "undergraduate"],
  [/\bdiploma\b|polytechnic|cegep|associate|vocational|tafe|ausbildung|itec?i\b/i, "diploma"],
  [/a[- ]?level|abitur|ib diploma|higher secondary|senior secondary|class 12|grade 12|year 12|hsc|ossd|wace|vce|qce|sace|tce|t levels|btec/i, "upper-secondary"],
  [/gcse|igcse|o[- ]?level|class 10|grade 10|year 10|ssc|realschule|hauptschule|mittlere reife|middle school/i, "lower-secondary"],
  [/primary|grundschule|elementary/i, "primary"],
]

/**
 * Classify an academic record into the standardized stage.
 * Catalogued names -> high confidence; keyword matches -> medium; otherwise
 * inferred from the internal level -> low confidence + review flag.
 */
export function classifyQualification(input: {
  qualification?: string | null
  level?: string | null
}): Classification {
  const qual = (input.qualification || "").trim()
  const stageFromLevel = LEVEL_TO_STAGE[(input.level || "") as InternalLevel]

  if (qual && QUALIFICATION_STAGE_INDEX.has(qual)) {
    const stage = QUALIFICATION_STAGE_INDEX.get(qual)!
    return {
      stage,
      stageLabel: STAGE_LABELS[stage],
      isced: STANDARDIZED_STAGES.find((s) => s.id === stage)?.isced || "",
      confidence: "high",
      needsReview: false,
    }
  }

  if (qual) {
    for (const [re, stage] of KNOWN_KEYWORDS) {
      if (re.test(qual)) {
        return {
          stage,
          stageLabel: STAGE_LABELS[stage],
          isced: STANDARDIZED_STAGES.find((s) => s.id === stage)?.isced || "",
          confidence: "medium",
          needsReview: false,
        }
      }
    }
  }

  const stage = stageFromLevel || "other"
  return {
    stage,
    stageLabel: STAGE_LABELS[stage],
    isced: STANDARDIZED_STAGES.find((s) => s.id === stage)?.isced || "",
    confidence: "low",
    needsReview: !!(qual && qual !== OTHER_QUAL),
  }
}

// ---------------------------------------------------------------------------
// International -> canonical engine background mapping
// ---------------------------------------------------------------------------

/**
 * Map ANY country's level + stream + subjects to the canonical
 * `academicBackground` id consumed by the recommendation engines
 * (course finder, career predictor, universities). Internal ids only —
 * students never see Indian terminology unless they study in India.
 */
export function resolveInternationalBackground(
  level: string,
  stream?: string | null,
  subjects?: string[]
): string {
  const s = (stream || "").toLowerCase()
  switch (level) {
    case "school-9":
    case "school-10":
      return "10th"
    case "school-11-12": {
      if (s.includes("pcm") || s.includes("pcmb")) return "12th-science"
      if (s.includes("pcb")) return "12th-science"
      if (s.includes("commerce") || s.includes("business")) return "12th-commerce"
      if (s.includes("arts") || s.includes("humanities") || s.includes("liberal")) return "12th-arts"
      // International students: infer from the subjects they actually study
      const set = new Set((subjects || []).map((x) => x.toLowerCase()))
      if (set.has("physics") || set.has("chemistry")) return "12th-science"
      if (set.has("accountancy") || set.has("business studies") || set.has("economics")) return "12th-commerce"
      if (set.has("history") || set.has("geography") || set.has("political science")) return "12th-arts"
      return "12th-science"
    }
    case "diploma":
      return "diploma"
    case "undergraduate":
      return "undergraduate"
    case "postgraduate":
      return "postgraduate"
    case "doctoral":
      return "phd"
    case "graduate-working":
      return "working"
    default:
      return "12th-science"
  }
}

// ---------------------------------------------------------------------------
// Subject catalogues (country / level / stream / degree aware)
// ---------------------------------------------------------------------------

export const SCHOOL_SUBJECT_SETS: Record<string, string[]> = {
  science: ["Mathematics", "Physics", "Chemistry", "Biology", "English", "Computer Science", "Environmental Science", "Statistics", "Applied Mathematics"],
  commerce: ["Accountancy", "Business Studies", "Economics", "Mathematics", "English", "Entrepreneurship", "Finance", "Taxation", "Marketing"],
  arts: ["History", "Geography", "Political Science", "Psychology", "Sociology", "English", "Economics", "Philosophy", "Public Administration", "Languages", "Media Studies", "Art", "Music"],
  general: ["Mathematics", "Physics", "Chemistry", "Biology", "English", "History", "Geography", "Economics", "Business Studies", "Computer Science", "Information Technology", "Languages", "Social Studies", "Environmental Science", "Accountancy", "Political Science", "Psychology", "Statistics", "Art", "Music", "Physical Education"],
}

export const UNIVERSITY_SUBJECT_SETS: Record<string, string[]> = {
  "computer-science": ["Data Structures and Algorithms", "Operating Systems", "Database Management Systems", "Computer Networks", "Software Engineering", "Artificial Intelligence", "Machine Learning", "Web Development", "Cloud Computing", "Discrete Mathematics", "Computer Organization", "Theory of Computation"],
  commerce: ["Financial Accounting", "Corporate Accounting", "Business Law", "Economics", "Taxation", "Cost Accounting", "Auditing", "Financial Management", "Business Statistics", "Marketing Management", "Human Resource Management", "International Business"],
  psychology: ["General Psychology", "Developmental Psychology", "Social Psychology", "Cognitive Psychology", "Research Methods", "Statistics", "Personality Psychology", "Abnormal Psychology", "Clinical Psychology", "Counselling Psychology"],
  engineering: ["Engineering Mathematics", "Engineering Physics", "Engineering Chemistry", "Thermodynamics", "Engineering Mechanics", "Fluid Mechanics", "Electrical Circuits", "Manufacturing Processes", "Control Systems", "Machine Design", "Signals and Systems", "Digital Electronics"],
  medicine: ["Anatomy", "Physiology", "Biochemistry", "Pharmacology", "Pathology", "Microbiology", "Community Medicine", "Forensic Medicine", "Clinical Rotations", "Surgery", "Internal Medicine", "Paediatrics"],
  business: ["Principles of Management", "Marketing", "Financial Management", "Organisational Behaviour", "Human Resource Management", "Operations Management", "Business Analytics", "Strategic Management", "Business Communication", "Entrepreneurship", "Supply Chain Management", "International Business"],
  law: ["Constitutional Law", "Contract Law", "Criminal Law", "Tort Law", "Property Law", "Jurisprudence", "Legal Methods", "International Law", "Corporate Law", "Human Rights Law", "Moot Court / Legal Aid"],
  design: ["Design Fundamentals", "Drawing and Illustration", "Colour Theory", "Typography", "Design Studio", "History of Design", "Digital Tools", "User Research", "Prototyping", "Portfolio Development"],
  generic: ["Core / Major Subjects", "Elective Subjects", "Seminars", "Lab / Practicals", "Projects / Dissertation", "Internship / Placement Module"],
}

const DEGREE_FAMILY_PATTERNS: [RegExp, string][] = [
  [/computer|software|information tech|it\b|data scien|cyber|ai\b|artificial/i, "computer-science"],
  [/b\.?com|commerce|account|finance|banking/i, "commerce"],
  [/psych/i, "psychology"],
  [/eng|tech|mech|civil|electr|aerospace|chemical|instrument/i, "engineering"],
  [/mbbs|medicine|nursing|dental|pharma|physio|health/i, "medicine"],
  [/bba|mba|business|management|marketing|h\.?r\.?|human resource/i, "business"],
  [/llb|law|legal|juris/i, "law"],
  [/design|fashion|animat|film|fine art|visual/i, "design"],
]

export function degreeFamily(degree?: string | null): string {
  const d = (degree || "").toLowerCase()
  for (const [re, fam] of DEGREE_FAMILY_PATTERNS) if (re.test(d)) return fam
  return "generic"
}

/**
 * Subject options for a student, based on level / stream / degree.
 * Always unioned with the general school list so nothing is forced.
 */
export function subjectCatalogFor(opts: {
  level?: string | null
  stream?: string | null
  degree?: string | null
}): string[] {
  const { level, stream, degree } = opts
  const s = (stream || "").toLowerCase()
  if (level === "undergraduate" || level === "postgraduate" || level === "doctoral") {
    const fam = degreeFamily(degree)
    const set = UNIVERSITY_SUBJECT_SETS[fam] || UNIVERSITY_SUBJECT_SETS.generic
    return Array.from(new Set([...set, ...UNIVERSITY_SUBJECT_SETS.generic]))
  }
  if (level === "diploma") {
    return Array.from(new Set([...(UNIVERSITY_SUBJECT_SETS[degreeFamily(degree)] || []), ...SCHOOL_SUBJECT_SETS.general]))
  }
  if (level === "school-11-12" || level === "school-10" || level === "school-9") {
    if (s.includes("pcm") || s.includes("pcb") || s.includes("pcmb") || s.includes("science")) {
      return SCHOOL_SUBJECT_SETS.science
    }
    if (s.includes("commerce") || s.includes("business")) return SCHOOL_SUBJECT_SETS.commerce
    if (s.includes("arts") || s.includes("humanities")) return SCHOOL_SUBJECT_SETS.arts
    return SCHOOL_SUBJECT_SETS.general
  }
  return SCHOOL_SUBJECT_SETS.general
}

// ---------------------------------------------------------------------------
// Document verification
// ---------------------------------------------------------------------------

export type VerificationStatus =
  | "not-submitted"
  | "self-reported"
  | "documents-submitted"
  | "under-review"
  | "verified"
  | "verification-failed"
  | "additional-info-required"

export const VERIFICATION_STATUSES: { id: VerificationStatus; label: string; tone: string }[] = [
  { id: "not-submitted", label: "Not submitted", tone: "muted" },
  { id: "self-reported", label: "Self-reported", tone: "blue" },
  { id: "documents-submitted", label: "Documents submitted", tone: "amber" },
  { id: "under-review", label: "Under review", tone: "purple" },
  { id: "verified", label: "Verified", tone: "green" },
  { id: "verification-failed", label: "Verification failed", tone: "red" },
  { id: "additional-info-required", label: "Additional information required", tone: "orange" },
]

export const VERIFICATION_LABEL: Record<string, string> = VERIFICATION_STATUSES.reduce(
  (acc, v) => ({ ...acc, [v.id]: v.label }),
  {} as Record<string, string>
)

export const DOC_TYPES = [
  "School certificate",
  "Mark sheet",
  "Academic transcript",
  "University certificate",
  "Diploma certificate",
  "Degree certificate",
  "Grade report",
  "Other academic document",
] as const
