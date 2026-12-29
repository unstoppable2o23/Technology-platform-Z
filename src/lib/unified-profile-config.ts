/**
 * Unified Student Profile — shared configuration & mapping logic
 * ====================================================================
 * One source of truth for the 8-stage Complete Student Profile onboarding,
 * the My Profile editor and the AI Course Finder integration.
 *
 * The pure functions here (resolveAcademicBackground, buildAcademicRecords,
 * budgetPreferenceToLegacy, profilePowersFinderState) are covered by
 * scripts/test-unified-profile.ts.
 */

// ---- Education levels (the master adaptivity switch, Stage 2) -------------

export type EducationLevel =
  | "school-9" // Class 8-9 (or country equivalent: middle school, KS3, ...)
  | "school-10" // Class 10 / secondary school certificate
  | "school-11-12" // Class 11-12 / upper secondary / A-levels / high school
  | "diploma"
  | "undergraduate"
  | "postgraduate"
  | "doctoral" // PhD / doctorate
  | "graduate-working" // graduate seeking employment / working professional

export const EDUCATION_LEVEL_OPTIONS: {
  value: EducationLevel
  label: string
  desc: string
}[] = [
  { value: "school-9", label: "Class 8-9", desc: "Middle school" },
  { value: "school-10", label: "Class 10", desc: "Appearing / completed Class 10" },
  { value: "school-11-12", label: "Class 11-12", desc: "Senior secondary (any stream)" },
  { value: "diploma", label: "Diploma", desc: "Polytechnic / diploma program" },
  { value: "undergraduate", label: "Undergraduate", desc: "Pursuing or completed a bachelor's degree" },
  { value: "postgraduate", label: "Postgraduate", desc: "Pursuing or completed a master's degree" },
  { value: "doctoral", label: "Doctoral (PhD)", desc: "Pursuing or completed a doctorate" },
  { value: "graduate-working", label: "Graduate / Working Professional", desc: "Completed studies, working or seeking employment" },
]

/**
 * Map the Stage 2 education level (+ Stage 3 stream for 11-12 students) to
 * the canonical `academicBackground` id used by the recommendation engines.
 */
export function resolveAcademicBackground(
  level: string,
  stream12?: string
): string {
  switch (level) {
    case "school-9":
    case "school-10":
      return "10th"
    case "school-11-12": {
      const s = (stream12 || "").toLowerCase()
      if (s.startsWith("science pcm")) return "12th-science"
      if (s.startsWith("science pcb")) return "12th-science"
      if (s.startsWith("science pcmb")) return "12th-science"
      if (s.startsWith("commerce")) return "12th-commerce"
      if (s.startsWith("arts")) return "12th-arts"
      return "12th-science" // science is the common default for undetermined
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

/** Legacy `currentGrade` label (dashboard / counsellor views read these). */
export const LEVEL_TO_LEGACY_GRADE: Record<string, string> = {
  "school-9": "9th",
  "school-10": "10th",
  "school-11-12": "12th",
  diploma: "Diploma",
  undergraduate: "UG",
  postgraduate: "PG",
  doctoral: "PhD",
  "graduate-working": "Working",
}

// ---- Budget & duration (Stage 8 — identical to the AI Course Finder) -------

export const BUDGET_OPTIONS = [
  { value: "under-5L", label: "Under ₹5 Lakhs" },
  { value: "5-10L", label: "₹5 - 10 Lakhs" },
  { value: "10-20L", label: "₹10 - 20 Lakhs" },
  { value: "20L+", label: "Above ₹20 Lakhs" },
  { value: "any", label: "No preference" },
]

export const DURATION_OPTIONS = [
  { value: "1-2", label: "1 - 2 Years" },
  { value: "3-4", label: "3 - 4 Years" },
  { value: "2", label: "Up to 2 Years" },
  { value: "any", label: "No preference" },
]

/** Map the finder-format budget to the legacy display strings the
 * dashboard / smart-recommendations engine parses. */
export function budgetPreferenceToLegacy(pref: string): string {
  switch (pref) {
    case "under-5L":
      return "Under ₹5 Lakhs/year"
    case "5-10L":
      return "₹5-15 Lakhs/year"
    case "10-20L":
      return "₹15-30 Lakhs/year"
    case "20L+":
      return "₹30+ Lakhs/year"
    default:
      return "Not sure yet — need guidance"
  }
}

/** Reverse map for prefilling the unified form from a legacy budget string. */
export function legacyToBudgetPreference(legacy: string | null | undefined): string {
  if (!legacy) return ""
  const l = legacy.toLowerCase()
  if (/(under|below|<)/.test(l)) return "under-5L"
  if (/(\b|₹)5\s*[-–]\s*15/.test(l)) return "5-10L"
  if (/(\b|₹)15\s*[-–]\s*30/.test(l)) return "10-20L"
  if (/(30|50|20l\+)/.test(l)) return "20L+"
  return ""
}

/** Preferred study mode — exactly these choices (Stage 8 spec). */
export const STUDY_MODE_OPTIONS = [
  { value: "Full-time", label: "Full-time" },
  { value: "Online", label: "Online" },
  { value: "Part-time", label: "Part-time" },
  { value: "any", label: "No preference" },
]

export const STUDY_DESTINATION_OPTIONS = [
  { value: "India", label: "Study in India" },
  { value: "Abroad", label: "Study Abroad" },
  { value: "Both", label: "Open to Both India & Abroad" },
  { value: "Not decided", label: "Not decided yet" },
]

// ---- Subjects (shared with the AI Course Finder labels) --------------------

export const SUBJECT_CATEGORIES: { label: string; items: string[] }[] = [
  {
    label: "Mathematics & Science",
    items: ["Mathematics", "Physics", "Chemistry", "Biology", "Statistics", "Applied Mathematics", "Environmental Science", "Astronomy"],
  },
  {
    label: "Technology",
    items: ["Computer Science", "Information Technology", "Artificial Intelligence", "Data Science", "Electronics"],
  },
  {
    label: "Commerce",
    items: ["Economics", "Accountancy", "Business Studies", "Finance", "Marketing", "Entrepreneurship", "Taxation"],
  },
  {
    label: "Humanities",
    items: ["History", "Geography", "Political Science", "Psychology", "Sociology", "Philosophy", "Public Administration", "Anthropology"],
  },
  {
    label: "Languages",
    items: ["English", "Hindi", "Sanskrit", "Foreign Languages", "Linguistics"],
  },
  {
    label: "Creative",
    items: ["Art", "Music", "Photography", "Film Studies", "Media Studies", "Performing Arts"],
  },
]

export const ALL_SUBJECTS = SUBJECT_CATEGORIES.flatMap((c) => c.items)

// ---- Skills (Stage 5) ------------------------------------------------------

export const SKILL_CATEGORIES: { label: string; items: string[] }[] = [
  {
    label: "Technical Skills",
    items: ["Python", "Java", "C", "C++", "JavaScript", "SQL", "HTML", "CSS", "Web Development", "Data Analysis", "Machine Learning", "Computer Applications", "Electronics", "Engineering Design"],
  },
  {
    label: "Creative Skills",
    items: ["Graphic Design", "Video Editing", "Content Creation", "Writing", "Photography", "UI/UX Design", "Animation", "Design"],
  },
  {
    label: "Professional Skills",
    items: ["Communication", "Leadership", "Teamwork", "Problem Solving", "Critical Thinking", "Research", "Time Management", "Public Speaking", "Adaptability", "Negotiation", "Decision Making", "Analytical Thinking", "Creativity", "Attention to Detail"],
  },
]

export const ALL_SKILLS = SKILL_CATEGORIES.flatMap((c) => c.items)

export const PROFICIENCY_LEVELS = ["Beginner", "Intermediate", "Advanced"] as const

// ---- Fields of interest (Stage 6) ------------------------------------------

export const FIELD_OF_INTEREST_OPTIONS = [
  "Engineering and Technology",
  "Computer Science and AI",
  "Medicine and Healthcare",
  "Business and Management",
  "Finance and Economics",
  "Law",
  "Design and Architecture",
  "Science and Research",
  "Psychology",
  "Media and Communication",
  "Education",
  "Entrepreneurship",
  "Social Sciences",
]

export const ACTIVITY_OPTIONS = [
  "Coding / building apps",
  "Science experiments",
  "Debating / public speaking",
  "Writing / blogging",
  "Drawing / design",
  "Music / performing arts",
  "Sports / athletics",
  "Gaming / esports",
  "Volunteering / social work",
  "Entrepreneurship / business clubs",
  "Robotics / tinkering",
  "Photography / video",
]

export const WORK_ORIENTATION_OPTIONS = [
  { value: "analytical", label: "Analytical — solving problems with data & logic" },
  { value: "creative", label: "Creative — designing, writing, imagining" },
  { value: "technical", label: "Technical — building and working with technology" },
  { value: "research", label: "Research-oriented — investigating and discovering" },
  { value: "people-oriented", label: "People-oriented — helping, teaching, leading" },
]

export const WORK_STYLE_OPTIONS = [
  { value: "independent", label: "Working independently" },
  { value: "team", label: "Working in a team" },
  { value: "both", label: "Comfortable with both" },
]

// ---- Career aspirations (Stage 7) ------------------------------------------

export const CAREER_GOAL_CATEGORIES: { label: string; items: string[] }[] = [
  {
    label: "Technology",
    items: ["Software Engineer", "Web Developer", "App Developer", "Cloud Engineer", "Cybersecurity Analyst", "DevOps Engineer", "Software Architect"],
  },
  {
    label: "AI & Data",
    items: ["Data Scientist", "AI Engineer", "Machine Learning Engineer", "AI Researcher", "Data Analyst", "Data Engineer", "AI Product Manager"],
  },
  {
    label: "Engineering",
    items: ["Mechanical Engineer", "Civil Engineer", "Electrical Engineer", "Aerospace Engineer"],
  },
  {
    label: "Healthcare",
    items: ["Doctor", "Dentist", "Pharmacist", "Physiotherapist", "Nurse", "Biotechnologist"],
  },
  {
    label: "Business & Finance",
    items: ["Entrepreneur", "Business Analyst", "Product Manager", "Marketing Manager", "HR Manager", "Investment Banker", "Chartered Accountant", "Financial Analyst", "Banker", "Consultant"],
  },
  {
    label: "Creative",
    items: ["Designer", "UX Designer", "UI Designer", "Animator", "Game Developer", "Film Director"],
  },
  {
    label: "Other",
    items: ["Lawyer", "Civil Services Officer", "Diplomat", "Professor", "Research Scientist", "Environmental Scientist", "Startup Founder", "Freelancer", "Teacher"],
  },
]

export const ALL_CAREER_GOALS = CAREER_GOAL_CATEGORIES.flatMap((c) => c.items)

export const INDUSTRY_OPTIONS = [
  "Information Technology",
  "Healthcare & Pharma",
  "Banking & Finance",
  "Manufacturing",
  "Education",
  "Media & Entertainment",
  "Government & Public Sector",
  "E-commerce & Retail",
  "Energy & Environment",
  "Agriculture",
  "Hospitality & Tourism",
  "Legal Services",
]

export const HIGHER_ED_PLAN_OPTIONS = [
  "Not sure yet",
  "Job / employment after current studies",
  "Bachelor's degree (UG)",
  "Master's degree (PG)",
  "PhD / Research",
  "Professional certification",
]

export const QUALIFICATION_OPTIONS = [
  { value: "UG", label: "Undergraduate / Bachelor's" },
  { value: "PG", label: "Postgraduate / Master's" },
  { value: "Diploma", label: "Diploma / Certificate" },
  { value: "Doctoral", label: "PhD / Doctoral" },
  { value: "Foundation", label: "Foundation / Pathway" },
]

// ---- Boards / exams ---------------------------------------------------------

export const BOARD_OPTIONS = ["CBSE", "ICSE / ISC", "IB", "Cambridge IGCSE", "State Board", "NIOS", "Other"]

export const EXAM_OPTIONS = ["SAT", "ACT", "JEE Main", "JEE Advanced", "NEET", "IELTS", "TOEFL", "PTE", "GRE", "GMAT", "CLAT", "UCAT", "MCAT", "GATE", "CAT"]

export const STREAM_12_OPTIONS = ["Science PCM", "Science PCB", "Science PCMB", "Commerce", "Arts/Humanities", "Other"]

export const COUNTRY_OPTIONS = ["India", "United States", "United Kingdom", "Canada", "Australia", "Germany", "France", "Netherlands", "Ireland", "New Zealand", "Singapore", "UAE", "Japan", "South Korea", "Switzerland", "Italy", "Spain", "Sweden", "Malaysia", "Hong Kong"]

export const ADMISSION_TIMELINE_OPTIONS = [
  "As soon as possible",
  "Next intake (3-6 months)",
  "Within 1 year",
  "1-2 years from now",
  "Not decided",
]

// ---- Academic record builder (Stage 2 + Stage 3 → history rows) ------------

export type AcademicRecordInput = {
  level: string
  qualification?: string | null
  institution?: string | null
  board?: string | null
  stream?: string | null
  subjects?: string[]
  overallResult?: string | null
  subjectMarks?: Record<string, string>
  status?: string
  currentYear?: string | null
  yearOfCompletion?: string | null
  backlogs?: number | null
  highlights?: string[]
  sortOrder?: number
  // ---- International fields (country-aware history) ----
  country?: string | null
  city?: string | null
  stateProvince?: string | null
  gradingScale?: string | null
  maxScore?: string | null
  minPassScore?: string | null
  equivalentScore?: string | null
  equivalentMethod?: string | null
  equivalentSource?: string | null
  equivalentDate?: string | null
  equivalentConfidence?: string | null
  isCustomQualification?: boolean | null
}

/**
 * One previous-qualification form filled in Stage 3 (Academic History).
 * Country-adaptive: the QualSlot from education-systems decides the labels and
 * selectable qualification names; the student's answers land here.
 */
export type PrevQualForm = {
  key: string
  qualification: string
  customQualification?: string
  institution?: string
  board?: string
  country?: string
  city?: string
  stateProvince?: string
  gradingScale?: string
  overallResult?: string
  maxScore?: string
  minPassScore?: string
  subjects?: string[]
  subjectMarks?: Record<string, string>
  yearOfCompletion?: string
  status?: string
  skipped?: boolean
}

/** Backwards-compatible alias. */
export type PreviousQualForm = PrevQualForm

/**
 * Convert a filled previous-qualification form into an AcademicRecordInput.
 * The level for each slot is derived from its standardized stage so the
 * timeline ordering and classification stay consistent.
 */
export function previousQualToRecord(
  form: PreviousQualForm,
  stageToLevel: Record<string, string>,
  sortOrder: number
): AcademicRecordInput | null {
  if (form.skipped) return null
  const isOther = /not listed/i.test(form.qualification || "")
  const qualification = isOther ? form.customQualification || "Other qualification" : form.qualification
  if (!qualification) return null
  const level = stageToLevel[form.key] || "other"
  return {
    level,
    qualification,
    institution: form.institution || null,
    board: form.board || null,
    subjects: form.subjects || [],
    overallResult: form.overallResult || null,
    subjectMarks: form.subjectMarks || {},
    status: form.status || (form.overallResult ? "completed" : "pursuing"),
    yearOfCompletion: form.yearOfCompletion || null,
    country: form.country || null,
    city: form.city || null,
    stateProvince: form.stateProvince || null,
    gradingScale: form.gradingScale || null,
    maxScore: form.maxScore || null,
    minPassScore: form.minPassScore || null,
    isCustomQualification: isOther || undefined,
    sortOrder,
  }
}

/** Slot key (education-systems QualSlot.key) -> record level. */
export const SLOT_KEY_TO_LEVEL: Record<string, string> = {
  secondary: "school-10",
  "upper-secondary": "school-12",
  undergraduate: "undergraduate",
  postgraduate: "postgraduate",
  doctoral: "doctoral",
  free: "other",
}

/**
 * Append the CURRENT education stage record (international path). Country,
 * grading system and location fields are attached so the record preserves the
 * original context of where and how the student is studying.
 */
function pushCurrentStageRecord(
  state: Parameters<typeof buildAcademicRecords>[0],
  records: AcademicRecordInput[]
): void {
  const intl = {
    country: state.currentCountry || state.educationCountry || null,
    city: state.currentCity || null,
    stateProvince: state.currentStateProvince || null,
    gradingScale: state.currentGradingScale || null,
    maxScore: state.currentMaxScore || null,
    minPassScore: state.currentMinPassScore || null,
  }
  const has = (v?: string | null) => !!v && String(v).trim() !== ""

  switch (state.educationLevel) {
    case "school-9":
      if (has(state.schoolName) || (state.currentSubjects || []).length > 0) {
        records.push({
          level: "school-10",
          qualification: "Current secondary schooling",
          institution: state.schoolName || null,
          board: state.educationBoard || null,
          subjects: state.currentSubjects || [],
          status: "pursuing",
          currentYear: state.currentYear || "Current grade",
          ...intl,
          sortOrder: records.length,
        })
      }
      break
    case "school-10":
      // Class 10 details were collected in the previous-quals section when
      // the student already completed it; if still appearing, capture current
      // schooling here.
      if (has(state.schoolName) && !records.some((r) => r.level === "school-10" && r.status === "completed")) {
        records.push({
          level: "school-10",
          qualification: "Class 10 / Secondary",
          institution: state.schoolName || null,
          board: state.educationBoard || null,
          subjects: state.currentSubjects || [],
          overallResult: state.class10Percentage || null,
          status: "pursuing",
          currentYear: "Appearing",
          yearOfCompletion: state.class10Year || null,
          ...intl,
          sortOrder: records.length,
        })
      }
      break
    case "school-11-12":
      records.push({
        level: "school-12",
        // Non-Indian students get their country's level terminology; Indian
        // students get the familiar "Class 12 — Stream" label.
        qualification:
          state.currentLevelLabel ||
          (state.stream12 ? `Class 12 — ${state.stream12}` : "Class 12 / Upper secondary"),
        institution: state.schoolName || null,
        board: state.educationBoard || null,
        stream: state.stream12 || null,
        subjects: state.currentSubjects || [],
        overallResult: state.marks12Overall || null,
        status: state.marks12Overall ? "completed" : "pursuing",
        currentYear: state.marks12Overall ? null : state.currentYear || "Upper secondary",
        yearOfCompletion: state.yearOfCompletion12 || null,
        ...intl,
        sortOrder: records.length,
      })
      break
    case "diploma":
      records.push({
        level: "diploma",
        qualification: state.diplomaSpecialization
          ? `Diploma — ${state.diplomaSpecialization}`
          : "Diploma",
        institution: state.diplomaInstitution || state.schoolName || null,
        subjects: state.currentSubjects || [],
        overallResult: state.diplomaPerformance || null,
        status: state.diplomaCompleted ? "completed" : "pursuing",
        currentYear: state.diplomaCompleted ? null : state.diplomaSemester || null,
        yearOfCompletion: state.diplomaCompleted ? state.gradYear || null : null,
        ...intl,
        sortOrder: records.length,
      })
      break
    case "undergraduate":
      records.push({
        level: "undergraduate",
        qualification: state.degree
          ? state.specialization
            ? `${state.degree} — ${state.specialization}`
            : state.degree
          : "Undergraduate",
        institution: state.collegeName || null,
        stream: state.specialization || null,
        subjects: state.currentSubjects || [],
        overallResult: state.cgpa || null,
        status: state.ugCompleted ? "completed" : "pursuing",
        currentYear: state.ugCompleted ? null : state.ugYear || null,
        yearOfCompletion: state.gradYear || null,
        ...intl,
        sortOrder: records.length,
      })
      break
    case "postgraduate":
      records.push({
        level: "postgraduate",
        qualification: state.pgDegree || "Postgraduate degree",
        institution: state.pgInstitution || null,
        stream: state.pgSpecialization || null,
        overallResult: state.pgPerformance || null,
        status: "pursuing",
        currentYear: state.ugYear || null,
        ...intl,
        sortOrder: records.length,
      })
      break
    case "doctoral":
      records.push({
        level: "doctoral",
        qualification: state.doctoralDegree || "PhD / Doctoral",
        institution: state.doctoralInstitution || null,
        status: state.doctoralCompleted ? "completed" : "pursuing",
        currentYear: state.doctoralCompleted ? null : state.ugYear || null,
        ...intl,
        sortOrder: records.length,
      })
      break
    case "graduate-working":
      // Previous qualifications (multiple, possibly multi-country) arrive via
      // prevQuals; only add a working record if the student gave one directly.
      if (has(state.highestQualification)) {
        records.push({
          level: "working",
          qualification: state.highestQualification,
          institution: state.highestInstitution || null,
          overallResult: state.highestPerformance || null,
          status: "completed",
          yearOfCompletion: state.highestGradYear || null,
          ...intl,
          sortOrder: records.length,
        })
      }
      break
  }
}

/**
 * Build the multi-record academic history from the unified onboarding state.
 * Class 10 always becomes its own record (when provided); the current level
 * becomes the latest record. Older stages the student never studied are
 * simply absent.
 */
export function buildAcademicRecords(state: {
  educationLevel: string
  class10Year?: string
  class10Percentage?: string
  class10Board?: string
  class10SubjectMarks?: Record<string, string>
  schoolName?: string
  educationBoard?: string
  currentYear?: string
  currentSubjects?: string[]
  // 11-12
  stream12?: string
  marks12Overall?: string
  yearOfCompletion12?: string
  schoolCompleted12?: boolean
  // diploma
  diplomaSpecialization?: string
  diplomaInstitution?: string
  diplomaSemester?: string
  diplomaPerformance?: string
  diplomaCompleted?: boolean
  // UG
  collegeName?: string
  degree?: string
  specialization?: string
  ugYear?: string
  cgpa?: string
  gradYear?: string
  ugCompleted?: boolean
  // PG
  ugQualification?: string
  ugInstitution?: string
  ugSpecialization?: string
  ugResult?: string
  pgDegree?: string
  pgInstitution?: string
  pgSpecialization?: string
  pgPerformance?: string
  // working
  highestQualification?: string
  highestInstitution?: string
  highestGradYear?: string
  highestPerformance?: string
  // ---- International (country-aware) inputs ----
  educationCountry?: string
  prevQuals?: PreviousQualForm[]
  currentCountry?: string
  currentCity?: string
  currentStateProvince?: string
  currentGradingScale?: string
  currentMaxScore?: string
  currentMinPassScore?: string
  /** Country-specific label for the current level (e.g. "High School (Grades 11–12)"). */
  currentLevelLabel?: string
  doctoralDegree?: string
  doctoralInstitution?: string
  doctoralCompleted?: boolean
}): AcademicRecordInput[] {
  const records: AcademicRecordInput[] = []
  const class10Marks = state.class10SubjectMarks || {}
  // NB: an empty {} is truthy — check Object.keys length, not the object itself.
  const hasClass10 = !!(
    state.class10Year ||
    state.class10Percentage ||
    Object.keys(class10Marks).length > 0
  )

  // ---- INTERNATIONAL PATH ----------------------------------------------
  // Engaged when the caller supplied country-aware context: either collected
  // previous-qualification forms (Stage 3 Academic History) or an education
  // country. The legacy India flat-fields path below stays fully intact for
  // existing callers and saved drafts.
  const prevQuals = Array.isArray(state.prevQuals) ? state.prevQuals : null
  if ((prevQuals && prevQuals.length > 0) || state.educationCountry) {
    if (prevQuals) {
      for (const form of prevQuals) {
        const rec = previousQualToRecord(form, SLOT_KEY_TO_LEVEL, records.length)
        if (rec) records.push(rec)
      }
    }
    pushCurrentStageRecord(state, records)
    return records
  }

  // --- Class 10 record (everyone who has passed / given class 10) ---
  if (hasClass10 || state.educationLevel === "school-10") {
    records.push({
      level: "school-10",
      qualification: "Class 10",
      institution: state.schoolName || null,
      board: state.class10Board || null,
      subjects: Object.keys(state.class10SubjectMarks || {}),
      overallResult: state.class10Percentage || null,
      subjectMarks: state.class10SubjectMarks || {},
      status:
        state.educationLevel === "school-10" && !state.class10Percentage
          ? "pursuing"
          : "completed",
      yearOfCompletion: state.class10Year || null,
      sortOrder: records.length,
    })
  }

  // --- Current / latest stage record ---
  switch (state.educationLevel) {
    case "school-9":
      records.push({
        level: "school-10",
        qualification: "Class 9",
        institution: state.schoolName || null,
        subjects: state.currentSubjects || [],
        status: "pursuing",
        currentYear: "Class 9",
        sortOrder: records.length,
      })
      break
    case "school-10":
      // Class 10 already covered above (pursuing)
      break
    case "school-11-12":
      records.push({
        level: "school-12",
        qualification: state.stream12 ? `Class 12 — ${state.stream12}` : "Class 12",
        institution: state.schoolName || null,
        board: state.class10Board || null,
        stream: state.stream12 || null,
        subjects: state.currentSubjects || [],
        overallResult: state.marks12Overall || null,
        status: state.marks12Overall ? "completed" : "pursuing",
        currentYear: state.marks12Overall ? null : "Class 11-12",
        yearOfCompletion: state.yearOfCompletion12 || null,
        sortOrder: records.length,
      })
      break
    case "diploma":
      records.push({
        level: "diploma",
        qualification: state.diplomaSpecialization
          ? `Diploma — ${state.diplomaSpecialization}`
          : "Diploma",
        institution: state.diplomaInstitution || null,
        subjects: state.currentSubjects || [],
        overallResult: state.diplomaPerformance || null,
        status: state.diplomaCompleted ? "completed" : "pursuing",
        currentYear: state.diplomaCompleted ? null : state.diplomaSemester || null,
        yearOfCompletion: state.diplomaCompleted ? state.yearOfCompletion12 : null,
        sortOrder: records.length,
      })
      break
    case "undergraduate":
      records.push({
        level: "undergraduate",
        qualification: state.degree
          ? state.specialization
            ? `${state.degree} — ${state.specialization}`
            : state.degree
          : "Undergraduate",
        institution: state.collegeName || null,
        stream: state.specialization || null,
        subjects: state.currentSubjects || [],
        overallResult: state.cgpa || null,
        status: state.ugCompleted ? "completed" : "pursuing",
        currentYear: state.ugCompleted ? null : state.ugYear || null,
        yearOfCompletion: state.gradYear || null,
        sortOrder: records.length,
      })
      break
    case "postgraduate":
      // UG record (previous stage)
      if (state.ugQualification || state.ugInstitution) {
        records.push({
          level: "undergraduate",
          qualification: state.ugQualification || "Undergraduate degree",
          institution: state.ugInstitution || null,
          stream: state.ugSpecialization || null,
          overallResult: state.ugResult || null,
          status: "completed",
          yearOfCompletion: state.highestGradYear || null,
          sortOrder: records.length,
        })
      }
      records.push({
        level: "postgraduate",
        qualification: state.pgDegree || "Postgraduate degree",
        institution: state.pgInstitution || null,
        stream: state.pgSpecialization || null,
        overallResult: state.pgPerformance || null,
        status: "pursuing",
        currentYear: state.ugYear || null,
        sortOrder: records.length,
      })
      break
    case "graduate-working":
      records.push({
        level: "working",
        qualification: state.highestQualification || "Graduate",
        institution: state.highestInstitution || null,
        overallResult: state.highestPerformance || null,
        status: "completed",
        yearOfCompletion: state.highestGradYear || null,
        sortOrder: records.length,
      })
      break
    case "doctoral":
      records.push({
        level: "doctoral",
        qualification: state.doctoralDegree || "PhD / Doctoral",
        institution: state.doctoralInstitution || null,
        status: state.doctoralCompleted ? "completed" : "pursuing",
        currentYear: state.doctoralCompleted ? null : state.ugYear || null,
        sortOrder: records.length,
      })
      break
  }

  return records
}
