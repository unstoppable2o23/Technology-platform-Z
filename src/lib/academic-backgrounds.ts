/**
 * Academic Backgrounds — Multidisciplinary Degree & Specialization Data
 * ====================================================================
 * Dynamic degree/specialization options that change based on the selected
 * academic background. Used in Step 1 of the Course Finder assessment.
 */

export type AcademicBackground = {
  /** Stable id. */
  id: string
  /** Human-readable label. */
  label: string
  /** Description shown under the label. */
  description: string
  /** Degrees relevant to this background (empty for school-level). */
  degrees: string[]
  /** Common specializations for this background. */
  specializations: string[]
}

export const ACADEMIC_BACKGROUNDS: AcademicBackground[] = [
  {
    id: "10th",
    label: "10th Standard",
    description: "Completed Class 10",
    degrees: [],
    specializations: [],
  },
  {
    id: "12th-science",
    label: "12th Science",
    description: "Class 12 with Science stream",
    degrees: [],
    specializations: ["PCM (Physics, Chemistry, Maths)", "PCB (Physics, Chemistry, Biology)", "PCMB", "General Science"],
  },
  {
    id: "12th-commerce",
    label: "12th Commerce",
    description: "Class 12 with Commerce stream",
    degrees: [],
    specializations: ["With Mathematics", "Without Mathematics", "With Business Studies"],
  },
  {
    id: "12th-arts",
    label: "12th Arts/Humanities",
    description: "Class 12 with Arts/Humanities",
    degrees: [],
    specializations: ["Liberal Arts", "Humanities", "Social Sciences"],
  },
  {
    id: "diploma",
    label: "Diploma",
    description: "Completed a diploma program",
    degrees: ["Diploma in Engineering", "Diploma in Pharmacy", "Diploma in Nursing", "Diploma in Design", "Diploma in Hotel Management", "Diploma in Education"],
    specializations: ["Mechanical", "Civil", "Electrical", "Computer Science", "Electronics", "Pharmacy", "Nursing"],
  },
  {
    id: "iti",
    label: "ITI",
    description: "Industrial Training Institute",
    degrees: ["ITI Trade Certificate"],
    specializations: ["Electrician", "Fitter", "Mechanic", "Welder", "Turner", "Draftsman", "Computer Operator"],
  },
  {
    id: "undergraduate",
    label: "Undergraduate",
    description: "Pursuing or completed a bachelor's degree",
    degrees: [
      "MBBS", "BDS", "B.Pharm", "Pharm.D", "B.Sc. Nursing", "BPT", "B.Tech", "B.E.",
      "BCA", "B.Sc.", "B.Com", "BBA", "BA", "LLB", "B.Arch", "B.Des", "B.Agri", "B.Ed.",
      "BHM", "B.Sc. Agriculture", "B.Sc. Biotechnology", "BVSc", "BAMS", "BHMS",
    ],
    specializations: [
      // Medical
      "General Medicine", "Dentistry", "Pharmacy", "Nursing", "Physiotherapy",
      // Engineering
      "Computer Science", "Mechanical", "Civil", "Electrical", "Electronics", "Information Technology",
      "Artificial Intelligence", "Data Science", "Biotechnology", "Aerospace", "Chemical", "Automobile",
      // Commerce/Business
      "Accounting & Finance", "Marketing", "Human Resources", "International Business",
      // Arts/Humanities
      "Psychology", "Sociology", "Political Science", "History", "English Literature", "Economics",
      // Law
      "Corporate Law", "Criminal Law", "Constitutional Law",
      // Design
      "Graphic Design", "Fashion Design", "Interior Design", "Product Design",
      // Agriculture
      "Agronomy", "Horticulture", "Agricultural Engineering",
      // Science
      "Physics", "Chemistry", "Mathematics", "Biology", "Biotechnology", "Environmental Science",
      // Architecture
      "Architecture", "Urban Planning",
      // Education
      "Education", "Special Education",
      // Hospitality
      "Hotel Management", "Tourism Management",
    ],
  },
  {
    id: "postgraduate",
    label: "Postgraduate",
    description: "Pursuing or completed a master's degree",
    degrees: ["MBA", "MCA", "M.Sc.", "M.Com", "MA", "M.Tech", "M.E.", "LLM", "M.Pharm", "MDS", "MD", "MS", "MPT", "M.Arch", "M.Des", "M.Ed.", "M.Ch.", "DM"],
    specializations: [
      "Business Administration", "Computer Applications", "Data Science", "Artificial Intelligence",
      "Finance", "Marketing", "Human Resources", "Operations",
      "Clinical Medicine", "Surgery", "Pediatrics", "Cardiology", "Neurology",
      "Structural Engineering", "Power Systems", "VLSI Design", "Thermal Engineering",
      "Biotechnology", "Microbiology", "Genetics", "Biochemistry",
      "Psychology", "Sociology", "English", "History", "Political Science",
      "Corporate Law", "Criminal Law", "International Law",
      "Architecture", "Urban Planning", "Industrial Design",
      "Education", "Educational Technology",
    ],
  },
  {
    id: "phd",
    label: "PhD / Doctoral Studies",
    description: "Pursuing or completed doctoral studies",
    degrees: ["PhD"],
    specializations: [
      "Computer Science", "Engineering", "Physics", "Chemistry", "Biology", "Mathematics",
      "Medicine", "Pharmacy", "Management", "Economics", "Psychology", "Education",
      "Law", "Agriculture", "Biotechnology", "Environmental Science",
    ],
  },
  {
    id: "working",
    label: "Working Professional",
    description: "Currently employed",
    degrees: [],
    specializations: [
      "IT/Software", "Healthcare", "Finance/Banking", "Education", "Manufacturing",
      "Government", "Legal", "Design/Creative", "Hospitality", "Agriculture", "Other",
    ],
  },
  {
    id: "career-changer",
    label: "Career Changer",
    description: "Looking to switch careers",
    degrees: [],
    specializations: [
      "From IT to Healthcare", "From Engineering to Design", "From Commerce to Tech",
      "From Arts to Business", "From Teaching to Corporate", "Other",
    ],
  },
  {
    id: "other",
    label: "Other",
    description: "A different background",
    degrees: [],
    specializations: [],
  },
]

/** Map academic background id → old-format education level (for the engine). */
export const BACKGROUND_TO_EDUCATION_LEVEL: Record<string, string> = {
  "10th": "10th",
  "12th-science": "12th",
  "12th-commerce": "12th",
  "12th-arts": "12th",
  "diploma": "12th",
  "iti": "10th",
  "undergraduate": "UG",
  "postgraduate": "PG",
  "phd": "PG",
  "working": "Working",
  "career-changer": "Working",
  "other": "12th",
}

/** Map academic background id → stream (for the engine). */
export const BACKGROUND_TO_STREAM: Record<string, string> = {
  "10th": "Other / Not sure",
  "12th-science": "Science",
  "12th-commerce": "Commerce",
  "12th-arts": "Arts/Humanities",
  "diploma": "Vocational and Polytechnic",
  "iti": "Vocational and Polytechnic",
  "undergraduate": "Other / Not sure",
  "postgraduate": "Other / Not sure",
  "phd": "Sciences",
  "working": "Other / Not sure",
  "career-changer": "Other / Not sure",
  "other": "Other / Not sure",
}

/** Infer stream from degree (for undergraduate+ backgrounds). */
export function inferStreamFromDegree(degree: string): string | null {
  const d = degree.toLowerCase()
  if (["mbbs", "bds", "b.pharm", "pharm.d", "b.sc. nursing", "bpt", "bams", "bhms", "bvsc", "b.sc. biotechnology"].some((x) => d.includes(x))) {
    return "Medicine"
  }
  if (["b.tech", "b.e.", "bca", "b.sc."].some((x) => d.includes(x))) {
    return "Engineering"
  }
  if (["b.com", "bba"].some((x) => d.includes(x))) {
    return "Commerce"
  }
  if (["ba", "llb"].some((x) => d === x || d.includes(x))) {
    return "Arts/Humanities"
  }
  if (["b.arch"].some((x) => d.includes(x))) {
    return "Design"
  }
  if (["b.des"].some((x) => d.includes(x))) {
    return "Design"
  }
  if (["b.agri", "b.sc. agriculture"].some((x) => d.includes(x))) {
    return "Agriculture"
  }
  if (["b.ed."].some((x) => d.includes(x))) {
    return "Other / Not sure"
  }
  if (["mba", "mca", "m.sc.", "m.com", "ma", "m.tech", "m.e.", "llm", "m.pharm", "mds", "md", "ms"].some((x) => d.includes(x))) {
    return "Other / Not sure"
  }
  return null
}

/** Get a background by id. */
export function getAcademicBackground(id: string): AcademicBackground | undefined {
  return ACADEMIC_BACKGROUNDS.find((b) => b.id === id)
}
