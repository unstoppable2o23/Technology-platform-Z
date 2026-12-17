/**
 * Centralized Multidisciplinary Skill Taxonomy
 * =============================================
 * A single source of truth for ALL skills across every academic discipline.
 * Used by:
 *   - The AI Course Finder assessment (current skills + desired skills)
 *   - The recommendation engine (semantic matching)
 *   - The career path generator (skill-gap analysis)
 *
 * 13 categories covering every academic background:
 *   Medical, Engineering, Science, Commerce, Business, Arts/Humanities,
 *   Law, Agriculture, Education, Design, Architecture, Hospitality,
 *   General Professional.
 *
 * Each skill carries metadata for the recommendation engine:
 *   - category: which academic discipline it belongs to
 *   - relatedFields: course fields this skill connects to
 *   - relatedCareers: career goals this skill supports
 */

export type SkillCategory = {
  /** Stable id used in state and the API. */
  id: string
  /** Human-readable label shown in the UI. */
  label: string
  /** Lucide icon name for the category badge. */
  icon: string
  /** Skills in this category. */
  skills: string[]
}

export const SKILL_TAXONOMY: SkillCategory[] = [
  {
    id: "medical",
    label: "Medical & Healthcare",
    icon: "stethoscope",
    skills: [
      "Anatomy", "Human Physiology", "Pathology", "Pharmacology",
      "Microbiology", "Biochemistry", "Clinical Research", "Patient Care",
      "Nursing", "Medical Coding", "Medical Laboratory Technology", "Radiology",
      "Physiotherapy", "Pharmacy", "Dentistry", "Public Health",
      "Epidemiology", "Medical Ethics", "Healthcare Management", "Bioinformatics",
      "Health Informatics", "Medical AI", "Clinical Data Management", "Biotechnology",
      "Nutrition & Dietetics",
    ],
  },
  {
    id: "engineering",
    label: "Engineering & Technology",
    icon: "cog",
    skills: [
      "Mechanical Engineering", "Civil Engineering", "Electrical Engineering",
      "Electronics Engineering", "Computer Science", "Artificial Intelligence",
      "Machine Learning", "Robotics", "Internet of Things", "Embedded Systems",
      "VLSI Design", "AutoCAD", "SolidWorks", "MATLAB",
      "Structural Engineering", "Renewable Energy", "Cybersecurity", "Cloud Computing",
      "Software Development",
    ],
  },
  {
    id: "science",
    label: "Science & Research",
    icon: "flask-conical",
    skills: [
      "Physics", "Chemistry", "Mathematics", "Biology",
      "Biotechnology", "Genetics", "Molecular Biology", "Environmental Science",
      "Statistics", "Scientific Research", "Data Analysis", "Laboratory Techniques",
      "Computational Science", "Astronomy", "Materials Science",
    ],
  },
  {
    id: "commerce",
    label: "Commerce & Finance",
    icon: "banknote",
    skills: [
      "Accounting", "Financial Analysis", "Banking", "Taxation",
      "Auditing", "Economics", "Business Mathematics", "Financial Modelling",
      "Investment Analysis", "Stock Market Analysis", "GST", "Tally",
      "Corporate Finance", "Risk Management", "Insurance", "FinTech",
    ],
  },
  {
    id: "business",
    label: "Business & Management",
    icon: "briefcase",
    skills: [
      "Business Administration", "Marketing", "Digital Marketing", "Human Resource Management",
      "Project Management", "Operations Management", "Supply Chain Management", "Entrepreneurship",
      "Business Analytics", "Strategic Management", "Sales Management", "International Business",
      "Leadership", "Business Communication", "Product Management",
    ],
  },
  {
    id: "arts",
    label: "Arts, Humanities & Social Sciences",
    icon: "book-open",
    skills: [
      "Psychology", "Sociology", "Political Science", "History",
      "Geography", "Philosophy", "Literature", "Journalism",
      "Mass Communication", "Public Relations", "Social Work", "Anthropology",
      "International Relations", "Linguistics", "Creative Writing", "Cultural Studies",
    ],
  },
  {
    id: "law",
    label: "Law & Legal Studies",
    icon: "scale",
    skills: [
      "Constitutional Law", "Criminal Law", "Corporate Law", "Civil Law",
      "Cyber Law", "Intellectual Property Rights", "Legal Research", "Contract Management",
      "Legal Drafting", "Human Rights", "International Law", "Tax Law",
      "Compliance", "Alternative Dispute Resolution",
    ],
  },
  {
    id: "agriculture",
    label: "Agriculture & Environment",
    icon: "leaf",
    skills: [
      "Agronomy", "Horticulture", "Agricultural Engineering", "Soil Science",
      "Plant Pathology", "Animal Husbandry", "Veterinary Science", "Food Technology",
      "Agricultural Economics", "Organic Farming", "Precision Agriculture", "Environmental Management",
      "Climate Science", "Forestry", "Water Resource Management", "Sustainable Development",
    ],
  },
  {
    id: "education",
    label: "Education & Teaching",
    icon: "graduation-cap",
    skills: [
      "Teaching", "Educational Psychology", "Curriculum Development", "Instructional Design",
      "Educational Technology", "Special Education", "Early Childhood Education", "Classroom Management",
      "Educational Research", "Online Teaching", "Academic Counselling", "Learning & Development",
    ],
  },
  {
    id: "design",
    label: "Design, Media & Creative Arts",
    icon: "palette",
    skills: [
      "Graphic Design", "UI/UX Design", "Web Design", "Fashion Design",
      "Interior Design", "Product Design", "Animation", "Video Editing",
      "Photography", "Illustration", "3D Modelling", "Content Creation",
      "Film Making", "Music Production", "Creative Writing",
    ],
  },
  {
    id: "architecture",
    label: "Architecture & Planning",
    icon: "building-2",
    skills: [
      "Architecture", "Interior Architecture", "Urban Planning", "Landscape Architecture",
      "Sustainable Architecture", "Building Information Modelling", "Revit", "SketchUp",
      "Construction Management", "Quantity Surveying", "Geographic Information Systems",
    ],
  },
  {
    id: "hospitality",
    label: "Hospitality, Tourism & Aviation",
    icon: "plane",
    skills: [
      "Hotel Management", "Tourism Management", "Travel Management", "Event Management",
      "Culinary Arts", "Food & Beverage Management", "Aviation Management", "Airport Operations",
      "Airline Management", "Customer Experience Management",
    ],
  },
  {
    id: "professional",
    label: "General & Professional Skills",
    icon: "users",
    skills: [
      "Communication", "Critical Thinking", "Problem Solving", "Research",
      "Leadership", "Teamwork", "Time Management", "Decision Making",
      "Public Speaking", "Negotiation", "Adaptability", "Creativity",
      "Analytical Thinking", "Entrepreneurship",
    ],
  },
]

/** Flat list of all skills (derived). */
export const ALL_SKILLS: string[] = SKILL_TAXONOMY.flatMap((c) => c.skills)

/** Total skill count (for display). */
export const TOTAL_SKILLS = ALL_SKILLS.length

/** Map skill → category id (for quick lookup). */
export const SKILL_TO_CATEGORY: Record<string, string> = (() => {
  const m: Record<string, string> = {}
  for (const cat of SKILL_TAXONOMY) {
    for (const s of cat.skills) m[s] = cat.id
  }
  return m
})()

/** Get a skill category by id. */
export function getSkillCategory(id: string): SkillCategory | undefined {
  return SKILL_TAXONOMY.find((c) => c.id === id)
}

/** Search skills by query (case-insensitive, returns matches with category). */
export function searchSkills(query: string): { skill: string; category: string; categoryId: string }[] {
  const q = query.toLowerCase().trim()
  if (!q) return []
  const results: { skill: string; category: string; categoryId: string }[] = []
  for (const cat of SKILL_TAXONOMY) {
    for (const skill of cat.skills) {
      if (skill.toLowerCase().includes(q)) {
        results.push({ skill, category: cat.label, categoryId: cat.id })
      }
    }
  }
  return results.slice(0, 20)
}

/**
 * Suggest skills to develop based on the user's academic background and
 * career goals. Returns skills the user does NOT already have, filtered to
 * relevant categories.
 */
export function suggestDesiredSkills(
  academicBackground: string,
  careerFields: string[],
  currentSkills: string[],
  limit = 12,
): string[] {
  const have = new Set(currentSkills)
  const suggestions: string[] = []

  // Map career fields to skill categories
  const careerToCategories: Record<string, string[]> = {
    "Healthcare & Medicine": ["medical", "science", "professional"],
    "Engineering": ["engineering", "science", "professional"],
    "Artificial Intelligence & Technology": ["engineering", "science", "professional"],
    "Finance & Banking": ["commerce", "business", "professional"],
    "Business & Management": ["business", "commerce", "professional"],
    "Research & Development": ["science", "professional", "medical"],
    "Government & Public Services": ["arts", "law", "professional"],
    "Law & Legal Services": ["law", "arts", "professional"],
    "Education & Teaching": ["education", "professional"],
    "Agriculture & Food Technology": ["agriculture", "science", "professional"],
    "Design & Creative Industries": ["design", "professional"],
    "Media & Communication": ["arts", "design", "professional"],
    "Psychology & Counselling": ["arts", "medical", "professional"],
    "Environment & Sustainability": ["agriculture", "science", "professional"],
    "Entrepreneurship & Startups": ["business", "professional", "design"],
    "Hospitality & Tourism": ["hospitality", "business", "professional"],
    "Aviation": ["hospitality", "professional"],
  }

  // Map academic backgrounds to skill categories
  const backgroundToCategories: Record<string, string[]> = {
    "10th": ["professional"],
    "12th Science": ["science", "professional"],
    "12th Commerce": ["commerce", "business", "professional"],
    "12th Arts/Humanities": ["arts", "professional"],
    "Diploma": ["engineering", "professional"],
    "ITI": ["engineering", "professional"],
    "Undergraduate": ["professional"],
    "Postgraduate": ["professional"],
    "PhD / Doctoral Studies": ["science", "professional"],
    "Working Professional": ["professional"],
    "Career Changer": ["professional"],
  }

  const targetCategories = new Set<string>(backgroundToCategories[academicBackground] || ["professional"])
  for (const cf of careerFields) {
    for (const cat of careerToCategories[cf] || []) targetCategories.add(cat)
  }

  for (const cat of SKILL_TAXONOMY) {
    if (!targetCategories.has(cat.id)) continue
    for (const skill of cat.skills) {
      if (!have.has(skill) && !suggestions.includes(skill)) {
        suggestions.push(skill)
      }
    }
  }
  return suggestions.slice(0, limit)
}
