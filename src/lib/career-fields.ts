/**
 * Career Fields — Multidisciplinary Career Interest Categories
 * ============================================================
 * 18 career fields covering every academic discipline. Used in Step 4
 * (Interests) of the Course Finder assessment.
 *
 * Each career field maps to:
 *   - Relevant skill categories (for desired-skill suggestions)
 *   - Relevant course fields (for the recommendation engine)
 *   - Career goal suggestions (for Step 7)
 */

export type CareerField = {
  /** Stable id. */
  id: string
  /** Human-readable label. */
  label: string
  /** Lucide icon name. */
  icon: string
  /** Short description. */
  description: string
  /** Skill categories relevant to this field. */
  skillCategories: string[]
  /** Course fields (DB) this career field connects to. */
  courseFields: string[]
  /** Suggested career goals for this field. */
  careerGoals: string[]
}

export const CAREER_FIELDS: CareerField[] = [
  {
    id: "healthcare",
    label: "Healthcare & Medicine",
    icon: "stethoscope",
    description: "Patient care, medical practice, healthcare management",
    skillCategories: ["medical", "science", "professional"],
    courseFields: ["Medicine", "Pharmacy", "Health Sciences", "Public Health", "Dentistry"],
    careerGoals: ["Doctor", "Dentist", "Pharmacist", "Nurse", "Physiotherapist", "Public Health Specialist", "Healthcare Manager", "Biotechnologist"],
  },
  {
    id: "engineering",
    label: "Engineering",
    icon: "cog",
    description: "Mechanical, civil, electrical, electronics engineering",
    skillCategories: ["engineering", "science", "professional"],
    courseFields: ["Engineering"],
    careerGoals: ["Mechanical Engineer", "Civil Engineer", "Electrical Engineer", "Aerospace Engineer", "Structural Engineer"],
  },
  {
    id: "ai-tech",
    label: "Artificial Intelligence & Technology",
    icon: "cpu",
    description: "AI, ML, data science, software development",
    skillCategories: ["engineering", "science", "professional"],
    courseFields: ["Computer Science", "Data Science", "Engineering"],
    careerGoals: ["Software Engineer", "AI Engineer", "Data Scientist", "Machine Learning Engineer", "Data Engineer", "AI Researcher", "Cloud Engineer", "Cybersecurity Analyst"],
  },
  {
    id: "finance",
    label: "Finance & Banking",
    icon: "banknote",
    description: "Banking, investment, financial analysis, fintech",
    skillCategories: ["commerce", "business", "professional"],
    courseFields: ["Commerce", "Business"],
    careerGoals: ["Investment Banker", "Chartered Accountant", "Financial Analyst", "Banker", "Risk Manager", "FinTech Specialist"],
  },
  {
    id: "business",
    label: "Business & Management",
    icon: "briefcase",
    description: "Management, marketing, operations, HR",
    skillCategories: ["business", "commerce", "professional"],
    courseFields: ["Business", "Commerce"],
    careerGoals: ["Entrepreneur", "Business Analyst", "Product Manager", "Marketing Manager", "HR Manager", "Consultant", "Operations Manager"],
  },
  {
    id: "research",
    label: "Research & Development",
    icon: "flask-conical",
    description: "Scientific research, innovation, academia",
    skillCategories: ["science", "medical", "professional"],
    courseFields: ["Sciences", "Engineering", "Medicine"],
    careerGoals: ["Research Scientist", "Researcher", "Professor", "Data Scientist", "Biotechnologist"],
  },
  {
    id: "government",
    label: "Government & Public Services",
    icon: "landmark",
    description: "Civil services, public administration, policy",
    skillCategories: ["arts", "law", "professional"],
    courseFields: ["Arts & Humanities", "Law"],
    careerGoals: ["Civil Services Officer", "Diplomat", "Public Policy Analyst", "Public Administrator"],
  },
  {
    id: "law",
    label: "Law & Legal Services",
    icon: "scale",
    description: "Legal practice, corporate law, compliance",
    skillCategories: ["law", "arts", "professional"],
    courseFields: ["Law"],
    careerGoals: ["Lawyer", "Corporate Lawyer", "Legal Consultant", "Compliance Officer", "Judge"],
  },
  {
    id: "education",
    label: "Education & Teaching",
    icon: "graduation-cap",
    description: "Teaching, curriculum design, edtech",
    skillCategories: ["education", "professional"],
    courseFields: ["Education"],
    careerGoals: ["Teacher", "Professor", "Educational Consultant", "Instructional Designer", "Academic Counsellor"],
  },
  {
    id: "agriculture",
    label: "Agriculture & Food Technology",
    icon: "leaf",
    description: "Farming, agri-tech, food science",
    skillCategories: ["agriculture", "science", "professional"],
    courseFields: ["Sciences", "Engineering"],
    careerGoals: ["Agricultural Scientist", "Food Technologist", "Agricultural Engineer", "Agribusiness Manager", "Organic Farmer"],
  },
  {
    id: "design",
    label: "Design & Creative Industries",
    icon: "palette",
    description: "UI/UX, graphic, fashion, product design",
    skillCategories: ["design", "professional"],
    courseFields: ["Arts & Humanities", "Engineering"],
    careerGoals: ["UX Designer", "UI Designer", "Graphic Designer", "Product Designer", "Fashion Designer", "Interior Designer", "Animator"],
  },
  {
    id: "media",
    label: "Media & Communication",
    icon: "newspaper",
    description: "Journalism, PR, content, film",
    skillCategories: ["arts", "design", "professional"],
    courseFields: ["Arts & Humanities"],
    careerGoals: ["Journalist", "Content Writer", "PR Specialist", "Film Director", "Content Creator", "Media Analyst"],
  },
  {
    id: "psychology",
    label: "Psychology & Counselling",
    icon: "brain",
    description: "Mental health, counselling, therapy",
    skillCategories: ["arts", "medical", "professional"],
    courseFields: ["Arts & Humanities", "Sciences"],
    careerGoals: ["Psychologist", "Counsellor", "Therapist", "Behavioral Analyst", "School Counsellor"],
  },
  {
    id: "environment",
    label: "Environment & Sustainability",
    icon: "trees",
    description: "Climate, conservation, green energy",
    skillCategories: ["agriculture", "science", "professional"],
    courseFields: ["Sciences", "Engineering"],
    careerGoals: ["Environmental Scientist", "Sustainability Consultant", "Climate Analyst", "Renewable Energy Engineer", "Conservationist"],
  },
  {
    id: "entrepreneurship",
    label: "Entrepreneurship & Startups",
    icon: "rocket",
    description: "Founding ventures, innovation",
    skillCategories: ["business", "professional", "design"],
    courseFields: ["Business", "Commerce"],
    careerGoals: ["Entrepreneur", "Startup Founder", "Product Manager", "Business Strategist", "Innovation Lead"],
  },
  {
    id: "hospitality",
    label: "Hospitality & Tourism",
    icon: "utensils",
    description: "Hotels, travel, events, culinary",
    skillCategories: ["hospitality", "business", "professional"],
    courseFields: ["Hospitality", "Business"],
    careerGoals: ["Hotel Manager", "Event Manager", "Tourism Manager", "Chef", "Travel Consultant"],
  },
  {
    id: "aviation",
    label: "Aviation",
    icon: "plane",
    description: "Pilots, airport ops, airline management",
    skillCategories: ["hospitality", "professional"],
    courseFields: ["Sciences", "Engineering"],
    careerGoals: ["Pilot", "Airport Operations Manager", "Airline Manager", "Aviation Safety Officer"],
  },
  {
    id: "other",
    label: "Other",
    icon: "circle",
    description: "Explore fields not listed above",
    skillCategories: ["professional"],
    courseFields: [],
    careerGoals: [],
  },
]

/** Flat list of all career field labels. */
export const ALL_CAREER_FIELDS: string[] = CAREER_FIELDS.map((c) => c.label)

/** Get a career field by label. */
export function getCareerField(label: string): CareerField | undefined {
  return CAREER_FIELDS.find((c) => c.label === label)
}

/** Get a career field by id. */
export function getCareerFieldById(id: string): CareerField | undefined {
  return CAREER_FIELDS.find((c) => c.id === id)
}

/** Get all career goals from selected career fields (deduplicated). */
export function getCareerGoalsForFields(fields: string[]): string[] {
  const goals = new Set<string>()
  for (const f of fields) {
    const cf = getCareerField(f)
    if (cf) cf.careerGoals.forEach((g) => goals.add(g))
  }
  return [...goals]
}
