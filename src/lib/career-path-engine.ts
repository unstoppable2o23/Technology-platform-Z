/**
 * Career Path Recommendation Engine — Multidisciplinary
 * =====================================================
 * Generates personalized career path recommendations based on the student's
 * academic background, degree, skills, desired skills, career fields, and
 * career goals.
 *
 * For every student, generates:
 *   - Recommended career paths (traditional + emerging)
 *   - Relevant job roles
 *   - Skills required for each career
 *   - Skills the user already possesses
 *   - Skills they need to develop
 *   - Recommended courses and certifications
 *   - Beginner-to-advanced learning roadmap
 *   - Potential specialization areas
 *   - Related emerging career opportunities
 *
 * NO external AI APIs. Pure rule-based, explainable, DB-driven.
 * Every recommendation is derived from the student's profile and the
 * platform's internal career library (144+ careers) + skill taxonomy.
 */

import type { DbCareer } from "./career-types"
import { isEmergingCareer } from "./career-matcher"
import { normalize, fuzzyMatch, distinctiveMatch, tokens } from "./match-utils"
import { SKILL_TAXONOMY, getCareerField, getCareerFieldById } from "./skill-taxonomy-bridge"

// ---- Types ----------------------------------------------------------------

export type CareerPathRecommendation = {
  career: {
    id: string
    name: string
    slug: string
    category: string
    avgSalary: string | null
    outlook: string | null
    isEmerging: boolean
  }
  /** Relevance score 0–100 */
  relevance: number
  /** Why this career matches the student's profile */
  reasons: string[]
  /** Skills the student already has that this career needs */
  matchedSkills: string[]
  /** Skills the student needs to develop for this career */
  skillsGap: string[]
  /** Beginner-to-advanced learning roadmap */
  roadmap: { stage: string; description: string; skills: string[] }[]
  /** Specialization areas within this career */
  specializations: string[]
  /** Related emerging career opportunities */
  emergingOpportunities: string[]
}

export type CareerPathResult = {
  paths: CareerPathRecommendation[]
  totalCareersConsidered: number
}

// ---- Profile → Career Field mapping ---------------------------------------

/**
 * Map academic backgrounds to career field ids. This is the multidisciplinary
 * intelligence — an MBBS student gets Healthcare paths, a B.Com student gets
 * Finance paths, an LLB student gets Law paths, etc.
 */
const BACKGROUND_TO_CAREER_FIELDS: Record<string, string[]> = {
  "10th": ["professional", "entrepreneurship"],
  "12th-science": ["healthcare", "engineering", "ai-tech", "research", "environment"],
  "12th-commerce": ["finance", "business", "entrepreneurship"],
  "12th-arts": ["arts", "media", "psychology", "government", "education", "law"],
  "diploma": ["engineering", "design", "hospitality"],
  "iti": ["engineering", "aviation"],
  "undergraduate": [], // derived from degree
  "postgraduate": [], // derived from degree + specialization
  "phd": ["research", "education"],
  "working": [],
  "career-changer": [],
  "other": [],
}

/**
 * Map degrees to career field ids. This handles the multidisciplinary
 * precision — MBBS → Healthcare, B.Com → Finance, LLB → Law, etc.
 */
const DEGREE_TO_CAREER_FIELDS: Record<string, string[]> = {
  // Medical
  "mbbs": ["healthcare", "research"],
  "bds": ["healthcare"],
  "b.pharm": ["healthcare", "research"],
  "pharm.d": ["healthcare", "research"],
  "b.sc. nursing": ["healthcare"],
  "bpt": ["healthcare"],
  "bams": ["healthcare"],
  "bhms": ["healthcare"],
  "bvsc": ["healthcare", "agriculture"],
  // Engineering
  "b.tech": ["engineering", "ai-tech"],
  "b.e.": ["engineering", "ai-tech"],
  "bca": ["ai-tech"],
  "b.sc.": ["research", "ai-tech", "environment"],
  "b.sc. biotechnology": ["research", "healthcare"],
  "b.sc. agriculture": ["agriculture", "research"],
  // Commerce/Business
  "b.com": ["finance", "business"],
  "bba": ["business", "entrepreneurship"],
  "mba": ["business", "finance", "entrepreneurship"],
  "mca": ["ai-tech"],
  // Arts/Humanities
  "ba": ["arts", "media", "psychology", "government", "education"],
  "llb": ["law", "government"],
  "llm": ["law", "government"],
  // Design
  "b.des": ["design", "media"],
  "m.des": ["design", "media"],
  // Architecture
  "b.arch": ["design"],
  "m.arch": ["design"],
  // Agriculture
  "b.agri": ["agriculture", "environment"],
  // Education
  "b.ed.": ["education"],
  "m.ed.": ["education"],
  // Hospitality
  "bhm": ["hospitality"],
  // Postgraduate medical
  "md": ["healthcare", "research"],
  "ms": ["healthcare"],
  "mds": ["healthcare"],
  "m.pharm": ["healthcare", "research"],
  "mpt": ["healthcare"],
  // Postgraduate engineering
  "m.tech": ["engineering", "ai-tech", "research"],
  "m.e.": ["engineering", "ai-tech", "research"],
  "m.sc.": ["research", "ai-tech", "environment"],
  // Postgraduate commerce/arts
  "m.com": ["finance", "business"],
  "ma": ["arts", "media", "psychology", "government", "education"],
  // Doctoral
  "phd": ["research", "education"],
}

/**
 * Map career fields to skill categories (for matching careers to skills).
 */
const CAREER_FIELD_TO_SKILL_CATEGORIES: Record<string, string[]> = {
  healthcare: ["medical", "science", "professional"],
  engineering: ["engineering", "science", "professional"],
  "ai-tech": ["engineering", "science", "professional"],
  finance: ["commerce", "business", "professional"],
  business: ["business", "commerce", "professional"],
  research: ["science", "medical", "professional"],
  government: ["arts", "law", "professional"],
  law: ["law", "arts", "professional"],
  education: ["education", "professional"],
  agriculture: ["agriculture", "science", "professional"],
  design: ["design", "professional"],
  media: ["arts", "design", "professional"],
  psychology: ["arts", "medical", "professional"],
  environment: ["agriculture", "science", "professional"],
  entrepreneurship: ["business", "professional", "design"],
  hospitality: ["hospitality", "business", "professional"],
  aviation: ["hospitality", "professional"],
  other: ["professional"],
}

// ---- Roadmap templates ----------------------------------------------------

/** Beginner-to-advanced learning roadmaps for common career fields. */
const ROADMAP_TEMPLATES: Record<string, { stage: string; description: string; skills: string[] }[]> = {
  healthcare: [
    { stage: "Foundation", description: "Core medical sciences & patient care fundamentals", skills: ["Anatomy", "Physiology", "Patient Care"] },
    { stage: "Intermediate", description: "Clinical skills & specialization", skills: ["Clinical Research", "Pharmacology", "Medical Ethics"] },
    { stage: "Advanced", description: "Specialized practice & research", skills: ["Medical AI", "Bioinformatics", "Healthcare Management"] },
  ],
  engineering: [
    { stage: "Foundation", description: "Engineering fundamentals & core mathematics", skills: ["Mathematics", "Physics", "AutoCAD"] },
    { stage: "Intermediate", description: "Specialization & design tools", skills: ["MATLAB", "SolidWorks", "Structural Engineering"] },
    { stage: "Advanced", description: "Advanced systems & innovation", skills: ["Robotics", "Renewable Energy", "VLSI Design"] },
  ],
  "ai-tech": [
    { stage: "Foundation", description: "Programming & data fundamentals", skills: ["Python", "Mathematics", "Statistics"] },
    { stage: "Intermediate", description: "ML & AI core", skills: ["Machine Learning", "Data Analysis", "Software Development"] },
    { stage: "Advanced", description: "Advanced AI & specialization", skills: ["Artificial Intelligence", "Cloud Computing", "Cybersecurity"] },
  ],
  finance: [
    { stage: "Foundation", description: "Accounting & finance basics", skills: ["Accounting", "Economics", "Business Mathematics"] },
    { stage: "Intermediate", description: "Financial analysis & modeling", skills: ["Financial Analysis", "Financial Modelling", "Taxation"] },
    { stage: "Advanced", description: "Advanced finance & fintech", skills: ["Investment Analysis", "FinTech", "Risk Management"] },
  ],
  business: [
    { stage: "Foundation", description: "Business fundamentals", skills: ["Business Administration", "Marketing", "Business Communication"] },
    { stage: "Intermediate", description: "Management & strategy", skills: ["Project Management", "Strategic Management", "Business Analytics"] },
    { stage: "Advanced", description: "Leadership & entrepreneurship", skills: ["Leadership", "Entrepreneurship", "International Business"] },
  ],
  law: [
    { stage: "Foundation", description: "Legal fundamentals", skills: ["Constitutional Law", "Civil Law", "Legal Research"] },
    { stage: "Intermediate", description: "Specialized law & drafting", skills: ["Corporate Law", "Legal Drafting", "Contract Management"] },
    { stage: "Advanced", description: "Advanced practice & compliance", skills: ["Cyber Law", "Intellectual Property Rights", "Compliance"] },
  ],
  arts: [
    { stage: "Foundation", description: "Humanities & social sciences", skills: ["Psychology", "Sociology", "History"] },
    { stage: "Intermediate", description: "Communication & research", skills: ["Journalism", "Creative Writing", "Mass Communication"] },
    { stage: "Advanced", description: "Specialization & leadership", skills: ["Public Relations", "International Relations", "Cultural Studies"] },
  ],
  agriculture: [
    { stage: "Foundation", description: "Agricultural sciences", skills: ["Agronomy", "Soil Science", "Plant Pathology"] },
    { stage: "Intermediate", description: "Technology & management", skills: ["Precision Agriculture", "Food Technology", "Agricultural Economics"] },
    { stage: "Advanced", description: "Sustainability & innovation", skills: ["Organic Farming", "Sustainable Development", "Environmental Management"] },
  ],
  design: [
    { stage: "Foundation", description: "Design fundamentals", skills: ["Graphic Design", "Illustration", "Web Design"] },
    { stage: "Intermediate", description: "Specialization & tools", skills: ["UI/UX Design", "Animation", "Video Editing"] },
    { stage: "Advanced", description: "Advanced design & direction", skills: ["Product Design", "3D Modelling", "Film Making"] },
  ],
  education: [
    { stage: "Foundation", description: "Teaching fundamentals", skills: ["Teaching", "Educational Psychology", "Classroom Management"] },
    { stage: "Intermediate", description: "Curriculum & technology", skills: ["Curriculum Development", "Educational Technology", "Instructional Design"] },
    { stage: "Advanced", description: "Leadership & research", skills: ["Educational Research", "Academic Counselling", "Learning & Development"] },
  ],
  research: [
    { stage: "Foundation", description: "Research fundamentals", skills: ["Scientific Research", "Data Analysis", "Laboratory Techniques"] },
    { stage: "Intermediate", description: "Specialization & methods", skills: ["Statistics", "Computational Science", "Materials Science"] },
    { stage: "Advanced", description: "Advanced research & publication", skills: ["Genetics", "Bioinformatics", "Astronomy"] },
  ],
  media: [
    { stage: "Foundation", description: "Communication fundamentals", skills: ["Journalism", "Creative Writing", "Mass Communication"] },
    { stage: "Intermediate", description: "Media production", skills: ["Photography", "Video Editing", "Content Creation"] },
    { stage: "Advanced", description: "Advanced media & direction", skills: ["Film Making", "Public Relations", "Music Production"] },
  ],
  psychology: [
    { stage: "Foundation", description: "Psychology fundamentals", skills: ["Psychology", "Research", "Communication"] },
    { stage: "Intermediate", description: "Counselling & therapy", skills: ["Counselling", "Social Work", "Educational Psychology"] },
    { stage: "Advanced", description: "Clinical & specialized practice", skills: ["Clinical Psychology", "Behavioral Analysis", "Mental Health"] },
  ],
  environment: [
    { stage: "Foundation", description: "Environmental sciences", skills: ["Environmental Science", "Biology", "Chemistry"] },
    { stage: "Intermediate", description: "Sustainability & management", skills: ["Environmental Management", "Climate Science", "Sustainable Development"] },
    { stage: "Advanced", description: "Advanced environmental practice", skills: ["Renewable Energy", "Water Resource Management", "Forestry"] },
  ],
  entrepreneurship: [
    { stage: "Foundation", description: "Business fundamentals", skills: ["Business Administration", "Marketing", "Business Communication"] },
    { stage: "Intermediate", description: "Venture building", skills: ["Entrepreneurship", "Product Management", "Digital Marketing"] },
    { stage: "Advanced", description: "Scaling & leadership", skills: ["Leadership", "Strategic Management", "International Business"] },
  ],
  hospitality: [
    { stage: "Foundation", description: "Hospitality fundamentals", skills: ["Hotel Management", "Customer Experience Management", "Communication"] },
    { stage: "Intermediate", description: "Operations & management", skills: ["Food & Beverage Management", "Event Management", "Tourism Management"] },
    { stage: "Advanced", description: "Leadership & strategy", skills: ["Aviation Management", "Strategic Management", "Leadership"] },
  ],
  aviation: [
    { stage: "Foundation", description: "Aviation fundamentals", skills: ["Aviation Management", "Customer Experience Management", "Communication"] },
    { stage: "Intermediate", description: "Operations", skills: ["Airport Operations", "Airline Management", "Tourism Management"] },
    { stage: "Advanced", description: "Leadership & safety", skills: ["Leadership", "Risk Management", "Strategic Management"] },
  ],
  government: [
    { stage: "Foundation", description: "Public service fundamentals", skills: ["Political Science", "History", "Public Administration"] },
    { stage: "Intermediate", description: "Policy & governance", skills: ["Public Relations", "International Relations", "Legal Research"] },
    { stage: "Advanced", description: "Leadership & diplomacy", skills: ["Leadership", "Negotiation", "Strategic Management"] },
  ],
}

// ---- Specialization suggestions -------------------------------------------

const SPECIALIZATION_SUGGESTIONS: Record<string, string[]> = {
  healthcare: ["Cardiology", "Neurology", "Pediatrics", "Oncology", "Public Health", "Medical AI", "Telemedicine"],
  engineering: ["Robotics", "Renewable Energy", "Automotive", "Aerospace", "Structural", "Industrial Automation"],
  "ai-tech": ["Machine Learning", "Natural Language Processing", "Computer Vision", "Cloud Architecture", "Cybersecurity", "Generative AI"],
  finance: ["Investment Banking", "FinTech", "Risk Management", "Wealth Management", "Corporate Finance", "InsurTech"],
  business: ["Product Management", "Business Analytics", "International Business", "Strategic Management", "Operations", "Digital Marketing"],
  law: ["Corporate Law", "Cyber Law", "Intellectual Property", "International Law", "Tax Law", "Alternative Dispute Resolution"],
  arts: ["Clinical Psychology", "Journalism", "Public Policy", "International Relations", "Social Research", "Cultural Studies"],
  agriculture: ["Precision Agriculture", "Agribusiness", "Food Technology", "Organic Farming", "Agricultural Data Analytics", "Sustainable Agriculture"],
  design: ["UI/UX Research", "Motion Graphics", "3D Animation", "Product Design", "Creative Direction", "Design Systems"],
  education: ["Educational Technology", "Special Education", "Curriculum Design", "Online Pedagogy", "Academic Leadership"],
  research: ["Computational Biology", "Materials Science", "Quantum Computing", "Biotechnology", "Environmental Research"],
  media: ["Digital Journalism", "Film Direction", "Content Strategy", "Media Analytics", "Broadcast Production"],
  psychology: ["Clinical Psychology", "Organizational Psychology", "Child Psychology", "Neuropsychology", "Counseling Psychology"],
  environment: ["Climate Science", "Renewable Energy", "Conservation", "Sustainability Consulting", "Environmental Policy"],
  entrepreneurship: ["Tech Startups", "Social Entrepreneurship", "Venture Capital", "Product Innovation", "Scale-up Strategy"],
  hospitality: ["Luxury Hospitality", "Event Management", "Culinary Arts", "Travel Technology", "Resort Management"],
  aviation: ["Flight Operations", "Airport Management", "Aviation Safety", "Airline Strategy", "Drone Operations"],
  government: ["Civil Services", "Diplomacy", "Public Policy", "Urban Governance", "Defense Services"],
}

// ---- Emerging career suggestions ------------------------------------------

const EMERGING_CAREERS_BY_FIELD: Record<string, string[]> = {
  healthcare: ["Medical AI Specialist", "Telemedicine Director", "Genomic Counselor", "Health Informatics Analyst", "Precision Medicine Specialist"],
  engineering: ["Robotics Engineer", "EV Battery Engineer", "Smart Infrastructure Engineer", "3D Printing Engineer", "Renewable Energy Engineer"],
  "ai-tech": ["AI Product Manager", "ML Ops Engineer", "Generative AI Engineer", "AI Ethics Officer", "Computer Vision Researcher"],
  finance: ["FinTech Product Manager", "Blockchain Analyst", "ESG Investment Analyst", "Robo-Advisor Specialist", "Crypto Compliance Officer"],
  business: ["Growth Hacker", "Product Operations Manager", "Business Intelligence Analyst", "Customer Success Manager", "Digital Transformation Lead"],
  law: ["Cyber Law Specialist", "AI Law Consultant", "Data Privacy Officer", "Blockchain Legal Advisor", "IP Strategist"],
  arts: ["Digital Humanities Researcher", "UX Researcher", "Cultural Data Analyst", "Social Impact Consultant", "Content Strategist"],
  agriculture: ["AgriTech Entrepreneur", "Precision Farming Specialist", "Vertical Farming Manager", "Agricultural Drone Operator", "Food Tech Innovator"],
  design: ["AR/VR Designer", "Design Systems Lead", "Motion Designer", "Creative Technologist", "Brand Experience Designer"],
  education: ["EdTech Product Designer", "Learning Experience Designer", "AI Education Specialist", "Micro-credential Designer", "Gamification Expert"],
  research: ["Computational Biologist", "Quantum Researcher", "Climate Modeler", "Bioinformatics Scientist", "AI Research Scientist"],
  media: ["Immersive Media Creator", "Podcast Producer", "Social Media Strategist", "AI Content Curator", "Interactive Storyteller"],
  psychology: ["Digital Therapist", "AI Psychology Researcher", "Workplace Wellness Consultant", "Neurofeedback Specialist", "Mental Health App Designer"],
  environment: ["Carbon Analyst", "Circular Economy Consultant", "Climate Risk Analyst", "Green Building Consultant", "Biodiversity Data Scientist"],
  entrepreneurship: ["Web3 Founder", "Climate Tech Entrepreneur", "Deep Tech Founder", "Social Impact Entrepreneur", "Creator Economy Builder"],
  hospitality: ["Virtual Event Manager", "Sustainable Tourism Designer", "Hotel Tech Innovator", "Food Experience Designer", "Wellness Hospitality Manager"],
  aviation: ["Urban Air Mobility Manager", "Drone Delivery Operations", "Sustainable Aviation Fuel Specialist", "Aviation Data Analyst", "eVTOL Operations Manager"],
  government: ["Digital Governance Specialist", "Smart City Planner", "Public Sector AI Lead", "Climate Policy Advisor", "Data Governance Officer"],
}

// ---- Main engine ----------------------------------------------------------

/**
 * Generate career path recommendations for a student.
 *
 * @param answers The student's assessment answers
 * @param careers The complete career library (144+ careers)
 * @param limit Max paths to return (default 8)
 */
export function recommendCareerPaths(
  answers: {
    academicBackground?: string
    degree?: string
    specialization?: string
    skills: string[]
    desiredSkills?: string[]
    careerFields?: string[]
    careerGoals: string[]
    favoriteSubjects?: string[]
    interests?: string[]
  },
  careers: DbCareer[],
  limit = 8,
): CareerPathResult {
  // 1. Determine which career fields are relevant to this student
  const relevantFields = new Set<string>()

  // From explicit career field selection
  for (const cf of answers.careerFields || []) {
    const field = getCareerField(cf)
    if (field) relevantFields.add(field.id)
  }

  // From academic background
  const bgFields = BACKGROUND_TO_CAREER_FIELDS[answers.academicBackground || ""]
  if (bgFields) bgFields.forEach((f) => relevantFields.add(f))

  // From degree (highest precision)
  const degreeKey = (answers.degree || "").toLowerCase().replace(/\s+/g, " ").trim()
  const degreeFields = DEGREE_TO_CAREER_FIELDS[degreeKey]
  if (degreeFields) degreeFields.forEach((f) => relevantFields.add(f))

  // From career goals (map goal → field)
  for (const goal of answers.careerGoals) {
    for (const cf of CAREER_FIELD_IDS) {
      const field = getCareerField(cf)
      if (field?.careerGoals.some((g) => fuzzyMatch(g, goal) || distinctiveMatch(g, goal))) {
        relevantFields.add(field.id)
      }
    }
  }

  // 2. Score each career against the student's profile
  const scored = careers.map((career) => {
    let relevance = 0
    const reasons: string[] = []
    const careerCategory = career.category.toLowerCase()

    // A. Career field match (0–40)
    let fieldMatch = false
    for (const fieldId of relevantFields) {
      const field = getCareerFieldById(fieldId)
      if (!field) continue
      // Check if career category matches any of the field's course fields
      const fieldMatchesCategory = field.courseFields.some((cf) =>
        fuzzyMatch(cf, career.category) || fuzzyMatch(career.category, cf)
      )
      if (fieldMatchesCategory) {
        relevance += 40
        reasons.push(`Aligns with your interest in ${field.label}`)
        fieldMatch = true
        break
      }
    }
    if (!fieldMatch) {
      // Check career.relatedFields against relevant course fields
      for (const fieldId of relevantFields) {
        const field = getCareerFieldById(fieldId)
        if (!field) continue
        if (career.relatedFields.some((rf) =>
          field.courseFields.some((cf) => fuzzyMatch(rf, cf) || fuzzyMatch(cf, rf))
        )) {
          relevance += 25
          reasons.push(`Related to your selected career fields`)
          fieldMatch = true
          break
        }
      }
    }

    // B. Career goal match (0–30)
    const goalMatch = answers.careerGoals.some((goal) =>
      distinctiveMatch(goal, career.name) || fuzzyMatch(goal, career.name)
    )
    if (goalMatch) {
      relevance += 30
      reasons.push(`Matches your career goal`)
    }

    // C. Skills match (0–20)
    const studentSkills = [...answers.skills, ...(answers.desiredSkills || [])]
    const skillHits = career.keySkills.filter((ks) =>
      studentSkills.some((ss) => fuzzyMatch(ss, ks))
    )
    if (skillHits.length > 0) {
      relevance += Math.min(20, 5 + skillHits.length * 3)
      reasons.push(`You have relevant skills: ${skillHits.slice(0, 3).join(", ")}`)
    }

    // D. Subjects match (0–10)
    const subjectHits = (answers.favoriteSubjects || []).filter((sub) =>
      career.keySkills.some((ks) => fuzzyMatch(sub, ks)) ||
      career.relatedFields.some((rf) => fuzzyMatch(sub, rf))
    )
    if (subjectHits.length > 0) {
      relevance += Math.min(10, subjectHits.length * 4)
    }

    // E. Specialization match (0–5)
    if (answers.specialization) {
      const specMatch = fuzzyMatch(answers.specialization, career.name) ||
        career.relatedFields.some((rf) => fuzzyMatch(answers.specialization!, rf))
      if (specMatch) {
        relevance += 5
        reasons.push(`Matches your specialization: ${answers.specialization}`)
      }
    }

    return { career, relevance: Math.min(100, relevance), reasons, fieldMatch }
  })

  // 3. Filter to relevant careers (must have at least one field match or goal match)
  const relevant = scored.filter((s) => s.relevance >= 25)

  // 4. Sort by relevance, then by emerging (to surface new careers)
  relevant.sort((a, b) => {
    if (b.relevance !== a.relevance) return b.relevance - a.relevance
    // Tie-breaker: prefer emerging careers slightly (they're valuable to surface)
    const aEmerging = isEmergingCareer(a.career) ? 1 : 0
    const bEmerging = isEmergingCareer(b.career) ? 1 : 0
    return bEmerging - aEmerging
  })

  // 5. Build full recommendations with roadmaps
  const paths: CareerPathRecommendation[] = relevant.slice(0, limit).map(({ career, relevance, reasons }) => {
    const studentSkills = [...answers.skills, ...(answers.desiredSkills || [])]
    const matchedSkills = career.keySkills.filter((ks) =>
      studentSkills.some((ss) => fuzzyMatch(ss, ks))
    )
    const skillsGap = career.keySkills.filter((ks) =>
      !studentSkills.some((ss) => fuzzyMatch(ss, ks))
    ).slice(0, 6)

    // Determine the best-matching career field for roadmap
    let bestFieldId = ""
    for (const fieldId of relevantFields) {
      const field = getCareerFieldById(fieldId)
      if (!field) continue
      // Match career category against field label OR course fields
      const catMatch = fuzzyMatch(field.label, career.category) ||
        field.courseFields.some((cf) => fuzzyMatch(cf, career.category) || fuzzyMatch(career.category, cf))
      if (catMatch) {
        bestFieldId = fieldId
        break
      }
    }
    if (!bestFieldId) {
      // Fallback: use the career category to infer a field
      for (const fieldId of CAREER_FIELD_IDS) {
        const field = getCareerFieldById(fieldId)
        if (!field) continue
        if (fuzzyMatch(field.label, career.category) ||
          field.courseFields.some((cf) => fuzzyMatch(cf, career.category) || fuzzyMatch(career.category, cf))) {
          bestFieldId = fieldId
          break
        }
      }
    }

    const roadmap = ROADMAP_TEMPLATES[bestFieldId] || ROADMAP_TEMPLATES.business
    const specializations = SPECIALIZATION_SUGGESTIONS[bestFieldId] || []
    const emergingOpportunities = EMERGING_CAREERS_BY_FIELD[bestFieldId] || []

    return {
      career: {
        id: career.id,
        name: career.name,
        slug: career.slug,
        category: career.category,
        avgSalary: career.avgSalary,
        outlook: career.outlook,
        isEmerging: isEmergingCareer(career),
      },
      relevance,
      reasons: reasons.slice(0, 4),
      matchedSkills: matchedSkills.slice(0, 5),
      skillsGap,
      roadmap,
      specializations: specializations.slice(0, 5),
      emergingOpportunities: emergingOpportunities.slice(0, 4),
    }
  })

  return {
    paths,
    totalCareersConsidered: careers.length,
  }
}

/** All career field ids (for iteration). */
const CAREER_FIELD_IDS = [
  "healthcare", "engineering", "ai-tech", "finance", "business",
  "research", "government", "law", "education", "agriculture",
  "design", "media", "psychology", "environment", "entrepreneurship",
  "hospitality", "aviation", "other",
]
