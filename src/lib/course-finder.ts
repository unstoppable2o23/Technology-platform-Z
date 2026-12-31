/**
 * AI Course Finder — Deterministic Recommendation Engine
 * ======================================================
 * No external AI APIs. Pure rule-based, explainable scoring against the
 * complete internal course database.
 *
 * The engine works in five stages (per the master specification):
 *
 *   Stage 1 — Student Profile: structure all 7-step assessment answers.
 *   Stage 2 — Eligibility Filtering: separate eligible / needs-prerequisite /
 *             ineligible courses. Ineligible courses are never shown as
 *             primary recommendations.
 *   Stage 3 — Weighted Matching: score every eligible course across 7
 *             configurable dimensions (Part 10 weight model).
 *   Stage 4 — Semantic Matching: recognise relationships between interests,
 *             subjects, skills, career goals and course fields/keywords —
 *             not just exact keyword matching.
 *   Stage 5 — Ranking: deterministic tie-breakers, deduplication by title,
 *             skills-gap analysis and alternative pathways.
 *
 * Every recommendation is traceable to an internal course record and a
 * reproducible scoring calculation. The engine never fabricates courses,
 * institutions, fees or career outcomes.
 */

import { normalize, fuzzyMatch, distinctiveMatch, tokens } from "./match-utils"

// ---- Types ----------------------------------------------------------------

export type AssessmentAnswers = {
  currentEducation: string // 10th, 12th, UG, PG, Working (derived from academicBackground)
  stream: string // Science, Commerce, Arts/Humanities, Engineering, Medicine, ...
  /** Optional subcategory — PCM, PCB, PCMB, etc. (Part 2). */
  streamSubcategory?: string
  /** NEW: Academic background id (multidisciplinary). */
  academicBackground?: string // "10th", "12th-science", "undergraduate", "phd", etc.
  /** NEW: Degree — MBBS, B.Tech, B.Com, BA, LLB, etc. */
  degree?: string
  /** NEW: Specialization — Computer Science, Cardiology, Marketing, etc. */
  specialization?: string
  /** NEW: Current year of study. */
  yearOfStudy?: string
  favoriteSubjects: string[] // e.g. ["Mathematics", "Physics", "Computer Science"]
  /** Subjects the student is strongest in (Part 3). */
  strongestSubjects?: string[]
  /** Subjects the student wants to avoid (Part 3). */
  avoidSubjects?: string[]
  /** Per-subject proficiency (Part 3). */
  subjectProficiency?: Record<string, "beginner" | "intermediate" | "advanced">
  skills: string[] // e.g. ["Python", "Problem Solving", "Creativity"]
  /** Per-skill level (Part 4). */
  skillLevels?: Record<string, "beginner" | "intermediate" | "advanced">
  /** Skills the student wants to develop (Part 4 / new multidisciplinary). */
  skillsToDevelop?: string[]
  /** NEW: Desired skills (multidisciplinary — separate from current skills). */
  desiredSkills?: string[]
  interests: string[] // categories from EMERGING/CLASSIC/INTERDISCIPLINARY lists
  /** Ranked top-5 interests (Part 5). */
  topInterests?: string[]
  /** NEW: Career fields (multidisciplinary — Healthcare, Engineering, Law, etc.) */
  careerFields?: string[]
  budget: string // "under-5L", "5-10L", "10-20L", "20L+", "any"
  preferredDuration: string // "1-2", "3-4", "2", "any" (years)
  careerGoals: string[] // e.g. ["Software Engineer", "Researcher", "Entrepreneur"]
  /** Career motivations (Part 7) — high earning, stability, etc. */
  careerMotivations?: string[]
  mode: string // "Full-time", "Online", "Part-time", "any"
}

export type ScoredCourse = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  eligibility: string | null
  avgFees: string | null
  careerProspects: string[]
  skills: string[]
  syllabus: string[]
  certifications: string[]
  country: { name: string; code: string } | null
  score: number // 0–100
  reasons: string[]
  scoreBreakdown: { dimension: string; score: number; max: number }[]
  /** Eligibility determination (Stage 2). */
  eligibilityStatus: "eligible" | "needs-prerequisite" | "ineligible"
  eligibilityNote: string | null
  /** Subjects in the course that match the student's favourites/strongest. */
  matchedSubjects: string[]
  /** Interests that align with this course. */
  matchedInterests: string[]
  /** Student skills that the course builds on. */
  matchedSkills: string[]
  /** Skills the course teaches that the student doesn't yet have (gap). */
  skillsGap: string[]
  /** Alternative courses with the same normalized title (other institutions). */
  alternatives: { id: string; title: string; score: number }[]
}

export type FinderWeightsConfig = {
  /** Education level + eligibility (20%) */
  educationEligibility: number
  /** Subject compatibility (15%) */
  subject: number
  /** Career goal alignment (20%) */
  careerGoal: number
  /** Interest compatibility (15%) */
  interest: number
  /** Skills compatibility (10%) */
  skills: number
  /** Budget compatibility (10%) */
  budget: number
  /** Duration + preferred mode (10%) */
  durationMode: number
}

/** Part 10 default weight model — totals 100. */
const WEIGHTS: FinderWeightsConfig = {
  educationEligibility: 20,
  subject: 15,
  careerGoal: 20,
  interest: 15,
  skills: 10,
  budget: 10,
  durationMode: 10,
}

export const DEFAULT_FINDER_WEIGHTS = WEIGHTS

// ---- Semantic maps (Stage 4) ---------------------------------------------
// These maps connect student-profile concepts (interests, subjects, skills,
// career goals) to the course fields and keywords used in the database.
// They enable semantic matching — "AI interest" recognises Computer Science
// courses even when the words don't share a substring.

type SemanticExpansion = {
  fields: string[] // matching course.field values
  keywords: string[] // keywords to match in title/description/skills/syllabus
}

/** Interest category → course fields + keywords. */
const INTEREST_SEMANTICS: Record<string, SemanticExpansion> = {
  "AI and Advanced Computing": {
    fields: ["Computer Science", "Data Science"],
    keywords: ["artificial intelligence", "machine learning", "deep learning", "neural", "ai", "ml", "data science", "data analytics", "algorithm", "computing", "software", "programming"],
  },
  "Cybersecurity and Cloud Technology": {
    fields: ["Computer Science", "Engineering"],
    keywords: ["cybersecurity", "cyber security", "cloud", "network", "security", "information security", "aws", "azure", "devops", "penetration", "ethical hacking", "cryptography"],
  },
  "Robotics and Engineering": {
    fields: ["Engineering"],
    keywords: ["robotics", "robot", "automation", "mechatronics", "embedded", "iot", "internet of things", "drone", "control systems", "sensors", "actuators"],
  },
  "Healthcare and Biotechnology": {
    fields: ["Medicine", "Pharmacy", "Health Sciences", "Public Health", "Dentistry"],
    keywords: ["biotechnology", "biotech", "bioinformatics", "genetics", "genomics", "molecular biology", "microbiology", "biochemistry", "biomedical", "medical technology", "healthcare", "health care", "pharmacology", "clinical", "therapeutics"],
  },
  "Green Energy and Sustainability": {
    fields: ["Engineering", "Sciences"],
    keywords: ["renewable energy", "solar", "wind", "green energy", "clean energy", "sustainability", "sustainable", "climate", "environmental", "ev", "electric vehicle", "carbon", "energy systems", "photovoltaic", "thermal energy"],
  },
  "Finance and Business Technology": {
    fields: ["Business", "Commerce"],
    keywords: ["fintech", "financial technology", "finance", "banking", "investment", "accounting", "blockchain", "trading", "risk management", "actuarial", "insurance", "mba", "business analytics"],
  },
  "Creative Technology and Digital Media": {
    fields: ["Arts & Humanities"],
    keywords: ["ux", "ui", "user experience", "user interface", "animation", "vfx", "visual effects", "game development", "game design", "gaming", "ar", "vr", "augmented reality", "virtual reality", "digital media", "graphic design", "motion graphics", "3d", "content creation"],
  },
  // Classic fields
  "Engineering": {
    fields: ["Engineering"],
    keywords: ["engineering", "b tech", "btech", "mechanical", "civil", "electrical", "electronics", "computer science", "aerospace", "chemical", "automobile", "robotics"],
  },
  "Computer Science": {
    fields: ["Computer Science", "Data Science", "Engineering"],
    keywords: ["computer science", "computing", "software", "programming", "coding", "algorithm", "data structure", "operating system", "database", "network", "ai", "machine learning"],
  },
  "Business": {
    fields: ["Business", "Commerce"],
    keywords: ["business", "management", "mba", "bba", "entrepreneurship", "marketing", "hr", "human resources", "operations", "strategy", "leadership"],
  },
  "Medicine": {
    fields: ["Medicine", "Health Sciences", "Public Health", "Dentistry", "Pharmacy"],
    keywords: ["medicine", "medical", "mbbs", "md", "physician", "surgeon", "clinical", "patient care", "anatomy", "physiology", "pathology", "pharmacology"],
  },
  "Law": {
    fields: ["Law"],
    keywords: ["law", "legal", "llb", "llm", "judiciary", "advocate", "litigation", "corporate law", "criminal law", "constitutional", "bar council"],
  },
  "Sciences": {
    fields: ["Sciences", "Engineering"],
    keywords: ["science", "physics", "chemistry", "biology", "mathematics", "statistics", "research", "laboratory", "scientific", "natural science"],
  },
  "Arts & Humanities": {
    fields: ["Arts & Humanities"],
    keywords: ["arts", "humanities", "literature", "history", "philosophy", "sociology", "political science", "psychology", "geography", "anthropology", "cultural studies"],
  },
  "Education": {
    fields: ["Education"],
    keywords: ["education", "teaching", "b ed", "pedagogy", "curriculum", "educational", "teacher training", "early childhood"],
  },
}

/** Subject → course fields + keywords. */
const SUBJECT_SEMANTICS: Record<string, SemanticExpansion> = {
  "Mathematics": {
    fields: ["Engineering", "Computer Science", "Sciences", "Data Science", "Business", "Commerce"],
    keywords: ["mathematics", "maths", "math", "calculus", "algebra", "statistics", "geometry", "trigonometry", "probability", "linear algebra", "discrete mathematics", "numerical methods"],
  },
  "Physics": {
    fields: ["Engineering", "Sciences"],
    keywords: ["physics", "mechanics", "thermodynamics", "optics", "electromagnetism", "quantum", "electronics", "energy", "materials science", "applied physics"],
  },
  "Chemistry": {
    fields: ["Engineering", "Sciences", "Pharmacy", "Medicine"],
    keywords: ["chemistry", "chemical", "organic", "inorganic", "physical chemistry", "biochemistry", "materials", "polymer", "pharmaceutical chemistry"],
  },
  "Biology": {
    fields: ["Medicine", "Sciences", "Health Sciences", "Pharmacy"],
    keywords: ["biology", "biological", "biotechnology", "genetics", "microbiology", "zoology", "botany", "ecology", "anatomy", "physiology", "molecular biology", "life sciences"],
  },
  "Anatomy": {
    fields: ["Medicine", "Health Sciences", "Sciences"],
    keywords: ["anatomy", "human anatomy", "dissection", "histology", "embryology", "osteology", "neuroanatomy", "gross anatomy", "clinical anatomy"],
  },
  "Human Physiology": {
    fields: ["Medicine", "Health Sciences", "Sciences"],
    keywords: ["physiology", "human physiology", "pathophysiology", "organ systems", "homeostasis", "neurophysiology", "cardiovascular", "respiratory", "endocrine"],
  },
  "Pathology": {
    fields: ["Medicine", "Health Sciences", "Sciences"],
    keywords: ["pathology", "pathophysiology", "disease", "histopathology", "clinical pathology", "hematology", "microbiology", "molecular pathology"],
  },
  "Pharmacology": {
    fields: ["Medicine", "Pharmacy", "Health Sciences"],
    keywords: ["pharmacology", "pharmacokinetics", "pharmacodynamics", "drug", "therapeutics", "toxicology", "clinical pharmacology", "pharmacy", "pharmaceutical"],
  },
  "Microbiology": {
    fields: ["Medicine", "Sciences", "Pharmacy", "Health Sciences"],
    keywords: ["microbiology", "bacteriology", "virology", "immunology", "parasitology", "mycology", "microbial", "infection", "pathogen"],
  },
  "Biochemistry": {
    fields: ["Medicine", "Sciences", "Pharmacy"],
    keywords: ["biochemistry", "biochemical", "enzymology", "metabolism", "molecular biology", "proteins", "clinical biochemistry", "biomolecules"],
  },
  "Clinical Research": {
    fields: ["Medicine", "Health Sciences", "Pharmacy", "Public Health"],
    keywords: ["clinical research", "clinical trials", "drug development", "pharmacovigilance", "regulatory affairs", "gcp", "good clinical practice", "research methodology"],
  },
  "Patient Care": {
    fields: ["Medicine", "Health Sciences", "Public Health"],
    keywords: ["patient care", "nursing", "healthcare", "clinical practice", "bedside", "caregiving", "medical care", "healthcare management"],
  },
  "Nursing": {
    fields: ["Health Sciences", "Medicine"],
    keywords: ["nursing", "nurse", "patient care", "healthcare", "clinical nursing", "community health nursing", "midwifery", "critical care"],
  },
  "Public Health": {
    fields: ["Public Health", "Medicine", "Health Sciences"],
    keywords: ["public health", "epidemiology", "community health", "global health", "health policy", "biostatistics", "health promotion", "preventive medicine"],
  },
  "Physiotherapy": {
    fields: ["Health Sciences", "Medicine"],
    keywords: ["physiotherapy", "physical therapy", "rehabilitation", "exercise therapy", "manual therapy", "sports therapy", "musculoskeletal", "neurological rehabilitation"],
  },
  "Dentistry": {
    fields: ["Dentistry", "Medicine"],
    keywords: ["dentistry", "dental", "oral health", "orthodontics", "periodontics", "endodontics", "oral surgery", "prosthodontics", "dental surgery"],
  },
  "Biotechnology": {
    fields: ["Sciences", "Medicine", "Engineering"],
    keywords: ["biotechnology", "biotech", "genetic engineering", "recombinant dna", "fermentation", "bioprocess", "molecular biology", "bioinformatics"],
  },
  "Genetics": {
    fields: ["Sciences", "Medicine"],
    keywords: ["genetics", "genomics", "molecular genetics", "gene", "dna", "heredity", "genetic engineering", "population genetics", "human genetics"],
  },
  "Nutrition & Dietetics": {
    fields: ["Health Sciences", "Medicine", "Sciences"],
    keywords: ["nutrition", "dietetics", "diet", "food science", "clinical nutrition", "community nutrition", "sports nutrition", "therapeutic diet"],
  },
  "Epidemiology": {
    fields: ["Public Health", "Medicine", "Sciences"],
    keywords: ["epidemiology", "disease surveillance", "outbreak investigation", "biostatistics", "public health research", "infectious disease", "chronic disease"],
  },
  "Computer Science": {
    fields: ["Computer Science", "Data Science", "Engineering"],
    keywords: ["computer science", "computing", "programming", "software", "algorithm", "data structure", "coding", "java", "python", "c++", "javascript", "database", "operating system"],
  },
  "Economics": {
    fields: ["Business", "Commerce", "Sciences"],
    keywords: ["economics", "economy", "microeconomics", "macroeconomics", "econometrics", "economic analysis", "development economics", "fiscal"],
  },
  "Accountancy": {
    fields: ["Commerce", "Business"],
    keywords: ["accountancy", "accounting", "financial accounting", "taxation", "auditing", "bookkeeping", "ca", "chartered accountant"],
  },
  "Statistics": {
    fields: ["Sciences", "Data Science", "Business", "Commerce"],
    keywords: ["statistics", "statistical", "probability", "data analysis", "biostatistics", "inferential", "regression", "hypothesis testing"],
  },
  "Data Science": {
    fields: ["Data Science", "Computer Science", "Sciences", "Business"],
    keywords: ["data science", "data analytics", "machine learning", "big data", "data mining", "predictive analytics", "business intelligence", "data visualization"],
  },
  "Information Technology": {
    fields: ["Computer Science", "Engineering"],
    keywords: ["information technology", "it", "networking", "database management", "system administration", "cybersecurity", "cloud computing", "web technology"],
  },
  "Electronics": {
    fields: ["Engineering"],
    keywords: ["electronics", "electronic", "vlsi", "semiconductor", "microprocessor", "digital electronics", "analog", "circuit design", "signal processing", "embedded systems"],
  },
  "Business Studies": {
    fields: ["Business", "Commerce"],
    keywords: ["business studies", "business management", "entrepreneurship", "corporate", "business law", "marketing", "finance", "operations"],
  },
  "Psychology": {
    fields: ["Arts & Humanities", "Sciences"],
    keywords: ["psychology", "cognitive", "behavioral", "counselling", "mental health", "social psychology", "clinical psychology", "organizational behavior"],
  },
  "Political Science": {
    fields: ["Arts & Humanities", "Law"],
    keywords: ["political science", "political", "governance", "public policy", "international relations", "diplomacy", "constitution", "public administration"],
  },
  "English": {
    fields: ["Arts & Humanities"],
    keywords: ["english", "literature", "language", "linguistics", "creative writing", "communication", "journalism"],
  },
  "History": {
    fields: ["Arts & Humanities"],
    keywords: ["history", "historical", "archaeology", "ancient", "medieval", "modern history", "civilization"],
  },
  "Geography": {
    fields: ["Arts & Humanities", "Sciences"],
    keywords: ["geography", "geoinformatics", "gis", "urban planning", "environmental studies", "cartography", "remote sensing"],
  },
}

/** Skill → course fields + keywords. */
const SKILL_SEMANTICS: Record<string, SemanticExpansion> = {
  "Python": {
    fields: ["Computer Science", "Data Science", "Engineering", "Sciences"],
    keywords: ["python", "programming", "coding", "software development", "data science", "machine learning", "ai", "scripting"],
  },
  "Java": {
    fields: ["Computer Science", "Engineering"],
    keywords: ["java", "programming", "software engineering", "object oriented", "spring", "android", "enterprise"],
  },
  "JavaScript": {
    fields: ["Computer Science"],
    keywords: ["javascript", "web development", "frontend", "react", "node", "full stack", "html", "css"],
  },
  "SQL": {
    fields: ["Computer Science", "Data Science", "Business"],
    keywords: ["sql", "database", "data management", "data analytics", "dbms", "queries", "data warehouse"],
  },
  "Machine Learning": {
    fields: ["Computer Science", "Data Science", "Engineering"],
    keywords: ["machine learning", "ml", "deep learning", "neural networks", "ai", "artificial intelligence", "data science", "predictive modeling", "nlp", "computer vision"],
  },
  "Data Analysis": {
    fields: ["Data Science", "Business", "Sciences", "Computer Science"],
    keywords: ["data analysis", "data analytics", "statistics", "excel", "power bi", "tableau", "business intelligence", "data visualization"],
  },
  "Programming": {
    fields: ["Computer Science", "Engineering"],
    keywords: ["programming", "coding", "software development", "software engineering", "algorithm", "data structure", "computer science"],
  },
  "Problem Solving": {
    fields: ["Engineering", "Computer Science", "Sciences", "Business"],
    keywords: ["problem solving", "analytical", "logic", "algorithm", "critical thinking", "engineering", "research"],
  },
  "Analytical Thinking": {
    fields: ["Engineering", "Computer Science", "Sciences", "Business", "Commerce"],
    keywords: ["analytical", "analysis", "research", "data", "statistics", "logical reasoning", "quantitative"],
  },
  "Design": {
    fields: ["Arts & Humanities"],
    keywords: ["design", "ux", "ui", "graphic design", "visual", "creative", "product design", "animation", "digital media"],
  },
  "Creativity": {
    fields: ["Arts & Humanities"],
    keywords: ["creative", "design", "animation", "media", "film", "fashion", "interior design", "performing arts", "writing"],
  },
  "Communication": {
    fields: ["Arts & Humanities", "Business", "Education"],
    keywords: ["communication", "journalism", "media", "public relations", "marketing", "english", "literature", "presentation"],
  },
  "Leadership": {
    fields: ["Business"],
    keywords: ["leadership", "management", "mba", "business administration", "organizational", "strategy", "entrepreneurship"],
  },
  "Research": {
    fields: ["Sciences", "Engineering", "Medicine"],
    keywords: ["research", "phd", "doctoral", "scientific", "laboratory", "thesis", "investigation", "academic"],
  },
  "Writing": {
    fields: ["Arts & Humanities", "Education", "Media"],
    keywords: ["writing", "english", "literature", "journalism", "content", "creative writing", "technical writing", "communication"],
  },
  // ---- Medical skills ----
  "Anatomy": {
    fields: ["Medicine", "Health Sciences", "Sciences"],
    keywords: ["anatomy", "medical", "medicine", "mbbs", "clinical", "healthcare", "nursing", "physiotherapy", "dental"],
  },
  "Patient Care": {
    fields: ["Medicine", "Health Sciences", "Public Health"],
    keywords: ["patient care", "nursing", "healthcare", "clinical", "medicine", "medical", "healthcare management"],
  },
  "Clinical Research": {
    fields: ["Medicine", "Health Sciences", "Pharmacy", "Public Health"],
    keywords: ["clinical research", "clinical trials", "medical research", "pharmacology", "drug development", "healthcare"],
  },
  "Pharmacy": {
    fields: ["Pharmacy", "Medicine", "Health Sciences"],
    keywords: ["pharmacy", "pharmaceutical", "pharmacology", "drug", "medicine", "clinical pharmacy", "pharmaceutics"],
  },
  "Nursing": {
    fields: ["Health Sciences", "Medicine"],
    keywords: ["nursing", "patient care", "healthcare", "clinical nursing", "midwifery", "community health"],
  },
  "Physiotherapy": {
    fields: ["Health Sciences", "Medicine"],
    keywords: ["physiotherapy", "physical therapy", "rehabilitation", "healthcare", "allied health"],
  },
  "Dentistry": {
    fields: ["Dentistry", "Medicine"],
    keywords: ["dentistry", "dental", "oral health", "dental surgery", "orthodontics"],
  },
  "Public Health": {
    fields: ["Public Health", "Medicine", "Health Sciences"],
    keywords: ["public health", "epidemiology", "community health", "global health", "health policy", "preventive medicine"],
  },
  "Microbiology": {
    fields: ["Sciences", "Medicine", "Pharmacy"],
    keywords: ["microbiology", "bacteriology", "virology", "infection", "pathogen", "laboratory"],
  },
  "Biochemistry": {
    fields: ["Sciences", "Medicine", "Pharmacy"],
    keywords: ["biochemistry", "biochemical", "molecular biology", "metabolism", "clinical biochemistry"],
  },
  "Biotechnology": {
    fields: ["Sciences", "Medicine", "Engineering"],
    keywords: ["biotechnology", "biotech", "genetic engineering", "molecular biology", "bioinformatics"],
  },
  // ---- Commerce/Finance skills ----
  "Accounting": {
    fields: ["Commerce", "Business"],
    keywords: ["accounting", "accountancy", "financial accounting", "taxation", "auditing", "ca", "chartered accountant"],
  },
  "Financial Analysis": {
    fields: ["Commerce", "Business"],
    keywords: ["financial analysis", "finance", "investment", "banking", "financial modelling", "corporate finance"],
  },
  "Banking": {
    fields: ["Commerce", "Business"],
    keywords: ["banking", "bank", "finance", "investment", "financial services", "credit", "loan"],
  },
  "Taxation": {
    fields: ["Commerce", "Business"],
    keywords: ["taxation", "tax", "gst", "income tax", "corporate tax", "indirect tax", "direct tax"],
  },
  "FinTech": {
    fields: ["Commerce", "Business", "Computer Science"],
    keywords: ["fintech", "financial technology", "blockchain", "digital payment", "cryptocurrency", "digital banking"],
  },
  // ---- Arts/Humanities skills ----
  "Psychology": {
    fields: ["Arts & Humanities", "Sciences"],
    keywords: ["psychology", "counselling", "mental health", "behavioral", "cognitive", "clinical psychology"],
  },
  "Journalism": {
    fields: ["Arts & Humanities"],
    keywords: ["journalism", "news", "reporting", "media", "mass communication", "editorial", "broadcast"],
  },
  "Creative Writing": {
    fields: ["Arts & Humanities"],
    keywords: ["creative writing", "writing", "content", "literature", "english", "scriptwriting", "storytelling"],
  },
  // ---- Law skills ----
  "Legal Research": {
    fields: ["Law"],
    keywords: ["legal research", "law", "legal", "jurisprudence", "case law", "statutory", "precedent"],
  },
  "Corporate Law": {
    fields: ["Law"],
    keywords: ["corporate law", "company law", "mergers", "acquisitions", "corporate governance", "commercial law"],
  },
  // ---- Agriculture skills ----
  "Agronomy": {
    fields: ["Sciences", "Engineering"],
    keywords: ["agronomy", "agriculture", "crop science", "soil science", "plant breeding", "farming"],
  },
  "Food Technology": {
    fields: ["Sciences", "Engineering"],
    keywords: ["food technology", "food science", "food processing", "nutrition", "food engineering", "dairy technology"],
  },
  // ---- Design skills ----
  "UI/UX Design": {
    fields: ["Arts & Humanities", "Computer Science"],
    keywords: ["ui ux", "user experience", "user interface", "design", "interaction design", "product design", "wireframe"],
  },
  "Graphic Design": {
    fields: ["Arts & Humanities"],
    keywords: ["graphic design", "visual design", "typography", "illustration", "branding", "layout", "adobe"],
  },
  "Animation": {
    fields: ["Arts & Humanities"],
    keywords: ["animation", "3d", "motion graphics", "vfx", "visual effects", "maya", "blender", "after effects"],
  },
}

/** Career goal → course fields + keywords + prospect titles. */
const CAREER_SEMANTICS: Record<string, SemanticExpansion> = {
  "Software Engineer": {
    fields: ["Computer Science", "Engineering"],
    keywords: ["software", "computer science", "programming", "coding", "development", "engineering"],
  },
  "Data Scientist": {
    fields: ["Data Science", "Computer Science", "Sciences"],
    keywords: ["data science", "data analytics", "machine learning", "statistics", "python", "ai"],
  },
  "AI Engineer": {
    fields: ["Computer Science", "Engineering", "Data Science"],
    keywords: ["artificial intelligence", "machine learning", "ai", "ml", "deep learning", "neural", "data science"],
  },
  "ML Engineer": {
    fields: ["Computer Science", "Engineering", "Data Science"],
    keywords: ["machine learning", "ml", "deep learning", "ai", "data science", "neural networks"],
  },
  "Doctor": {
    fields: ["Medicine"],
    keywords: ["medicine", "mbbs", "medical", "physician", "clinical", "patient care", "anatomy"],
  },
  "Lawyer": {
    fields: ["Law"],
    keywords: ["law", "legal", "llb", "litigation", "advocate", "judiciary", "bar council"],
  },
  "Entrepreneur": {
    fields: ["Business", "Commerce"],
    keywords: ["entrepreneurship", "business", "startup", "management", "mba", "innovation"],
  },
  "Designer": {
    fields: ["Arts & Humanities"],
    keywords: ["design", "ux", "ui", "graphic", "fashion", "interior", "product design", "animation"],
  },
  "UX Designer": {
    fields: ["Arts & Humanities", "Computer Science"],
    keywords: ["ux", "user experience", "ui", "user interface", "design", "hci", "interaction design"],
  },
  "Researcher": {
    fields: ["Sciences", "Engineering", "Medicine"],
    keywords: ["research", "phd", "doctoral", "scientific", "laboratory", "academic", "thesis"],
  },
  "Banker": {
    fields: ["Business", "Commerce"],
    keywords: ["banking", "finance", "financial", "investment", "commerce", "accounting"],
  },
  "Teacher": {
    fields: ["Education"],
    keywords: ["education", "teaching", "b ed", "pedagogy", "curriculum", "teacher"],
  },
  "Consultant": {
    fields: ["Business", "Commerce"],
    keywords: ["consulting", "business", "management", "strategy", "mba", "analytics"],
  },
  "Analyst": {
    fields: ["Business", "Commerce", "Data Science", "Computer Science"],
    keywords: ["analyst", "analytics", "data", "business", "financial", "research"],
  },
  "Web Developer": {
    fields: ["Computer Science"],
    keywords: ["web development", "javascript", "html", "css", "react", "frontend", "full stack", "software"],
  },
  "Cloud Engineer": {
    fields: ["Computer Science", "Engineering"],
    keywords: ["cloud", "aws", "azure", "devops", "infrastructure", "networking", "virtualization"],
  },
  "Cybersecurity Analyst": {
    fields: ["Computer Science", "Engineering"],
    keywords: ["cybersecurity", "security", "information security", "ethical hacking", "network security", "cryptography"],
  },
  "Mechanical Engineer": {
    fields: ["Engineering"],
    keywords: ["mechanical", "mechanics", "thermal", "manufacturing", "machine design", "automobile"],
  },
  "Civil Engineer": {
    fields: ["Engineering"],
    keywords: ["civil", "construction", "structural", "transportation", "urban planning", "infrastructure"],
  },
  "Electrical Engineer": {
    fields: ["Engineering"],
    keywords: ["electrical", "electronics", "power", "circuit", "control systems", "energy systems"],
  },
  "Business Analyst": {
    fields: ["Business", "Commerce", "Data Science"],
    keywords: ["business analytics", "business analysis", "data", "statistics", "management", "operations"],
  },
  "Product Manager": {
    fields: ["Business", "Computer Science"],
    keywords: ["product management", "business", "mba", "technology management", "innovation", "strategy"],
  },
  "Professor": {
    fields: ["Education", "Sciences"],
    keywords: ["education", "research", "phd", "academic", "teaching", "higher education"],
  },
  "Research Scientist": {
    fields: ["Sciences", "Medicine", "Engineering"],
    keywords: ["research", "scientific", "laboratory", "investigation", "epidemiology", "clinical research", "biotechnology", "biomedical", "academic", "phd", "doctoral"],
  },
  "Public Health Specialist": {
    fields: ["Public Health", "Medicine", "Health Sciences"],
    keywords: ["public health", "epidemiology", "community health", "global health", "health policy", "preventive medicine", "health promotion"],
  },
  "Epidemiologist": {
    fields: ["Public Health", "Medicine", "Sciences"],
    keywords: ["epidemiology", "public health", "disease surveillance", "biostatistics", "outbreak", "infectious disease"],
  },
  "Biotechnologist": {
    fields: ["Sciences", "Medicine", "Engineering"],
    keywords: ["biotechnology", "biotech", "genetic engineering", "molecular biology", "bioinformatics", "bioprocess"],
  },
  "Physiotherapist": {
    fields: ["Health Sciences", "Medicine"],
    keywords: ["physiotherapy", "physical therapy", "rehabilitation", "allied health", "exercise therapy"],
  },
  "Pharmacist": {
    fields: ["Pharmacy", "Medicine", "Health Sciences"],
    keywords: ["pharmacy", "pharmaceutical", "pharmacology", "drug", "clinical pharmacy", "pharmaceutics"],
  },
  "Nurse": {
    fields: ["Health Sciences", "Medicine"],
    keywords: ["nursing", "patient care", "healthcare", "clinical nursing", "midwifery"],
  },
  "Dentist": {
    fields: ["Dentistry", "Medicine"],
    keywords: ["dentistry", "dental", "oral health", "dental surgery", "orthodontics"],
  },
}

/** Stream → eligible course fields (used for eligibility + stream scoring). */
const STREAM_FIELDS: Record<string, string[]> = {
  "Science": ["Engineering", "Computer Science", "Sciences", "Medicine", "Data Science", "Health Sciences", "Pharmacy", "Dentistry", "Public Health"],
  "Commerce": ["Commerce", "Business"],
  "Arts/Humanities": ["Arts & Humanities", "Law", "Education"],
  "Engineering": ["Engineering", "Computer Science", "Data Science"],
  "Medicine": ["Medicine", "Pharmacy", "Health Sciences", "Public Health", "Dentistry", "Sciences"],
  "Computer Science and IT": ["Computer Science", "Data Science", "Engineering"],
  "Management": ["Business", "Commerce"],
  "Law": ["Law"],
  "Design": ["Arts & Humanities"],
  "Agriculture": ["Sciences"],
  "Vocational and Polytechnic": [],
  "Other": [],
}

/** Stream subcategory → required subject hints (for eligibility refinement). */
const SUBCATEGORY_SUBJECTS: Record<string, string[]> = {
  "PCM": ["Mathematics", "Physics"],
  "PCB": ["Physics", "Chemistry", "Biology"],
  "PCMB": ["Mathematics", "Physics", "Chemistry", "Biology"],
  "General Science": [],
  "With Mathematics": ["Mathematics"],
  "Without Mathematics": [],
  "Liberal Arts": [],
  "Humanities": [],
  "Computer Science": ["Computer Science", "Mathematics"],
  "Mechanical": ["Mathematics", "Physics"],
  "Civil": ["Mathematics", "Physics"],
  "Electrical": ["Mathematics", "Physics"],
  "Electronics": ["Mathematics", "Physics"],
  "Medical": ["Physics", "Chemistry", "Biology"],
  "Dental": ["Physics", "Chemistry", "Biology"],
  "Nursing": ["Biology"],
  "Pharmacy": ["Chemistry", "Biology"],
  "Allied Health": ["Biology"],
}

// ---- Helpers --------------------------------------------------------------

function parseFee(fees: string | null): { min: number; max: number } | null {
  if (!fees) return null
  const lower = fees.toLowerCase()
  // Only trust INR / Lakh denominated strings — USD/GBP/EUR fees are not
  // comparable without fabricating exchange rates, so they return null.
  if (!/(inr|₹|rs\.?|lakh)/.test(lower)) return null
  const nums = lower.match(/(\d+(?:\.\d+)?)/g)
  if (!nums || nums.length === 0) return null
  const values = nums.map(Number)
  const max = Math.max(...values)
  if (/year|annual|p\.?a\.?/.test(lower)) {
    return { min: Math.min(...values), max: max * 4 }
  }
  return { min: Math.min(...values), max }
}

function parseDurationYears(duration: string | null): number | null {
  if (!duration) return null
  const lower = duration.toLowerCase()
  const months = lower.match(/(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(?:month|months)/)
  if (months) return parseInt(months[1], 10) / 12
  const years = lower.match(/(\d+(?:\.\d+)?)/)
  if (!years) return null
  return parseFloat(years[1])
}

function budgetToRange(budget: string): { min: number; max: number } | null {
  switch (budget) {
    case "under-5L": return { min: 0, max: 5 }
    case "5-10L": return { min: 0, max: 10 }
    case "10-20L": return { min: 0, max: 20 }
    case "20L+": return { min: 0, max: 100 }
    case "any": return null
    default: return null
  }
}

/** Expand a concept (interest/subject/skill/career) into fields + keywords. */
function expandConcept(
  concept: string,
  map: Record<string, SemanticExpansion>,
): SemanticExpansion {
  const direct = map[concept]
  if (direct) return direct
  // Fuzzy lookup — handle minor label variations
  const nc = normalize(concept)
  for (const key of Object.keys(map)) {
    if (fuzzyMatch(key, nc)) return map[key]
  }
  return { fields: [], keywords: [nc] }
}

/** Collect all semantic expansions for a list of concepts.
 *  When `primaryFieldsOnly` is true, only the first field in each expansion
 *  is used — this prevents over-broad field matching (e.g. "Sciences" being
 *  a secondary field for "Anatomy" shouldn't make every Sciences course
 *  match an Anatomy subject). */
function collectExpansions(
  concepts: string[],
  map: Record<string, SemanticExpansion>,
  primaryFieldsOnly = false,
): { fields: Set<string>; keywords: Set<string> } {
  const fields = new Set<string>()
  const keywords = new Set<string>()
  for (const c of concepts) {
    const exp = expandConcept(c, map)
    if (primaryFieldsOnly && exp.fields.length > 0) {
      fields.add(exp.fields[0])
    } else {
      exp.fields.forEach((f) => fields.add(f))
    }
    exp.keywords.forEach((k) => keywords.add(k))
  }
  return { fields, keywords }
}

/** Check if a course field matches any of the given fields.
 *  Uses distinctiveMatch to avoid false positives like "Sciences" matching
 *  "Health Sciences" via substring. */
function fieldMatchesAny(courseField: string | null, fields: Set<string>): boolean {
  if (!courseField || fields.size === 0) return false
  for (const f of fields) {
    if (distinctiveMatch(courseField, f)) return true
  }
  return false
}

/** Count keyword hits in course text.
 *  By default checks title + description + syllabus + careerProspects —
 *  NOT skills (which may include implied skills that would create false
 *  matches between unrelated courses and interests/subjects).
 *  Short keywords (< 4 chars) use word-boundary matching to avoid false
 *  positives ("ai" inside "available", "ml" inside "html"). */
function countKeywordHits(
  course: { title: string; description: string; skills: string[]; syllabus: string[]; careerProspects: string[] },
  keywords: Set<string>,
  includeSkills = false,
): string[] {
  if (keywords.size === 0) return []
  const haystacks = [
    course.title,
    course.description,
    course.syllabus.join(" "),
    course.careerProspects.join(" "),
  ]
  if (includeSkills) haystacks.push(course.skills.join(" "))
  const combined = normalize(haystacks.join(" "))
  const hits: string[] = []
  for (const kw of keywords) {
    if (kw.length < 4) {
      // Word-boundary match for short abbreviations (ai, ml, it, ev, ar, vr)
      const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`)
      if (re.test(combined)) hits.push(kw)
    } else {
      if (combined.includes(kw)) hits.push(kw)
    }
  }
  return hits
}

// ---- Implied-skills derivation -------------------------------------------
// Most courses in the database store only a job-title array (no structured
// skills/syllabus). To score the Skills dimension honestly we derive the
// skills a course IMPLICITLY teaches from its title, field and description
// using the semantic maps. This is factual inference ("a B.Sc in Computer
// Science teaches programming"), never fabrication.

/**
 * Derive implied skills for a course by checking which SKILL_SEMANTICS entries
 * match the course's field, title or description. Returns a de-duplicated list.
 */
export function deriveImpliedSkills(course: {
  title: string
  field: string | null
  description: string
}): string[] {
  const combined = normalize([course.title, course.field || "", course.description].join(" "))
  const courseFieldNorm = normalize(course.field || "")
  const implied = new Set<string>()
  for (const [skill, exp] of Object.entries(SKILL_SEMANTICS)) {
    // Field match — EXACT normalized match only. "Sciences" != "Health
    // Sciences" even though it's a substring. This prevents a Mathematics
    // course (field "Sciences") from inheriting medical skills.
    if (courseFieldNorm && exp.fields.length > 0) {
      const primaryFieldNorm = normalize(exp.fields[0])
      if (courseFieldNorm === primaryFieldNorm) {
        implied.add(skill)
        continue
      }
    }
    // Keyword match — any of the skill's keywords appear in the course text.
    // Short keywords (< 4 chars) use word-boundary matching to avoid false
    // positives ("ai" inside "available").
    if (exp.keywords.some((kw) => {
      if (kw.length < 4) {
        const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`)
        return re.test(combined)
      }
      return combined.includes(kw)
    })) {
      implied.add(skill)
    }
  }
  return [...implied]
}

// ---- Eligibility (Stage 2) ------------------------------------------------

/** Determine course eligibility based on education level + stream. */
function determineEligibility(
  course: { level: string; field: string | null; eligibility: string | null },
  answers: AssessmentAnswers,
): { status: "eligible" | "needs-prerequisite" | "ineligible"; note: string | null } {
  const eligibleLevels: Record<string, string[]> = {
    "10th": ["DIPLOMA"],
    "12th": ["UG", "DIPLOMA"],
    "UG": ["PG", "DIPLOMA", "PROFESSIONAL"],
    "PG": ["DOCTORAL", "PROFESSIONAL"],
    "Working": ["PG", "DIPLOMA", "PROFESSIONAL"],
  }
  const allowed = eligibleLevels[answers.currentEducation] || []
  const levelOk = allowed.includes(course.level)

  // Stream compatibility — a Commerce student isn't eligible for Medicine UG
  const streamFields = STREAM_FIELDS[answers.stream] || []
  let streamOk = true
  let streamNote: string | null = null
  if (course.field && streamFields.length > 0) {
    // If the stream has defined fields and the course field isn't among them
    // (even fuzzily), mark as needs-prerequisite.
    if (!fieldMatchesAny(course.field, new Set(streamFields))) {
      streamOk = false
      streamNote = `Typically requires ${answers.stream === "Commerce" ? "Science" : "a different"} background`
    }
  }

  if (!levelOk) {
    return {
      status: "ineligible",
      note: `Requires ${course.level} level — you are at ${answers.currentEducation}`,
    }
  }
  if (!streamOk) {
    return {
      status: "needs-prerequisite",
      note: streamNote,
    }
  }
  // Check eligibility text for hard requirements (e.g. "NEET", "JEE")
  const eligText = normalize(course.eligibility || "")
  if (eligText) {
    if (/neet/.test(eligText) && answers.stream !== "Science" && !answers.streamSubcategory?.includes("PCB")) {
      return {
        status: "needs-prerequisite",
        note: "Requires NEET (Science with Biology)",
      }
    }
    if (/jee/.test(eligText) && answers.stream !== "Science" && !answers.streamSubcategory?.includes("PCM")) {
      return {
        status: "needs-prerequisite",
        note: "Requires JEE (Science with Mathematics)",
      }
    }
  }
  return { status: "eligible", note: null }
}

// ---- Scoring functions (Stage 3 + Stage 4) --------------------------------

type ScoreResult = { score: number; max: number; reason?: string }

function scoreEducationEligibility(
  course: { level: string; field: string | null; eligibility: string | null },
  answers: AssessmentAnswers,
  eligibility: { status: string; note: string | null },
  max: number,
): ScoreResult {
  if (eligibility.status === "ineligible") {
    return { score: 0, max }
  }
  if (eligibility.status === "needs-prerequisite") {
    return { score: max * 0.4, max, reason: eligibility.note || "May need additional prerequisites" }
  }
  return { score: max, max, reason: `Eligible for your ${answers.currentEducation} background` }
}

function scoreSubject(
  course: { title: string; description: string; skills: string[]; syllabus: string[]; field: string | null },
  answers: AssessmentAnswers,
  max: number,
): ScoreResult & { matched: string[] } {
  const allSubjects = [
    ...answers.favoriteSubjects,
    ...(answers.strongestSubjects || []),
  ]
  if (allSubjects.length === 0) return { score: max * 0.3, max, matched: [] }

  const { fields, keywords } = collectExpansions(allSubjects, SUBJECT_SEMANTICS, true)
  const fieldHit = fieldMatchesAny(course.field, fields)
  // For subject scoring, only check title + description + syllabus — NOT
  // skills (which may include implied skills that would create false matches
  // between unrelated courses and subjects).
  const subjectHaystack = normalize([course.title, course.description, course.syllabus.join(" ")].join(" "))
  const keywordHits: string[] = []
  for (const kw of keywords) {
    if (kw.length < 4) {
      const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`)
      if (re.test(subjectHaystack)) keywordHits.push(kw)
    } else {
      if (subjectHaystack.includes(kw)) keywordHits.push(kw)
    }
  }

  // Match subject names directly against course syllabus + title only
  const directHits = allSubjects.filter((s) =>
    course.syllabus.some((sy) => fuzzyMatch(sy, s)) ||
    fuzzyMatch(course.title, s),
  )

  const matched = [...new Set([...directHits, ...keywordHits.map((k) => k)])]
  if (matched.length === 0 && !fieldHit) {
    return { score: 0, max, matched: [] }
  }

  let score = 0
  if (fieldHit) score += max * 0.4
  if (matched.length > 0) score += max * 0.6 * Math.min(matched.length / 2, 1)
  score = Math.round(Math.min(score, max))

  const reason = matched.length > 0
    ? `Matches your subjects: ${matched.slice(0, 3).join(", ")}`
    : "Related to your subject background"
  return { score, max, reason, matched }
}

function scoreInterest(
  course: { title: string; description: string; skills: string[]; syllabus: string[]; careerProspects: string[]; field: string | null },
  answers: AssessmentAnswers,
  max: number,
): ScoreResult & { matched: string[] } {
  if (answers.interests.length === 0) return { score: max * 0.3, max, matched: [] }

  const { fields, keywords } = collectExpansions(answers.interests, INTEREST_SEMANTICS)
  const fieldHit = fieldMatchesAny(course.field, fields)
  const keywordHits = countKeywordHits(course, keywords)

  // Weight top interests more heavily
  const topInterests = answers.topInterests || []
  let topBonus = 0
  if (topInterests.length > 0) {
    const { fields: topFields, keywords: topKeywords } = collectExpansions(topInterests, INTEREST_SEMANTICS)
    if (fieldMatchesAny(course.field, topFields)) topBonus = max * 0.15
    else if (countKeywordHits(course, topKeywords).length > 0) topBonus = max * 0.1
  }

  const matchedInterests = answers.interests.filter((i) => {
    const exp = INTEREST_SEMANTICS[i]
    if (!exp) return false
    // Hoist the nullable field into a local so narrowing survives inside the closure.
    const field = course.field
    const fieldMatch = field !== null && field.length > 0 && exp.fields.some((f) => fuzzyMatch(field, f))
 const kwMatch = countKeywordHits(course, new Set(exp.keywords)).length > 0
    return fieldMatch || kwMatch
  })
  const matched = [...new Set([...keywordHits, ...matchedInterests])]

  if (!fieldHit && keywordHits.length === 0) {
    return { score: 0, max, matched: [] }
  }

  let score = 0
  if (fieldHit) score += max * 0.3
  if (keywordHits.length > 0) score += max * 0.5 * Math.min(keywordHits.length / 2, 1)
  score += topBonus
  score = Math.round(Math.min(score, max))

  const reason = fieldHit
    ? `Aligns with your interest in ${answers.interests[0]}`
    : `Related to your interests`
  return { score, max, reason, matched }
}

function scoreCareerGoal(
  course: { title: string; description: string; careerProspects: string[]; field: string | null; skills: string[]; syllabus: string[] },
  answers: AssessmentAnswers,
  max: number,
): ScoreResult & { matched: string[] } {
  if (answers.careerGoals.length === 0) return { score: max * 0.2, max, matched: [] }

  const { fields, keywords } = collectExpansions(answers.careerGoals, CAREER_SEMANTICS)
  const fieldHit = fieldMatchesAny(course.field, fields)
  const keywordHits = countKeywordHits(course, keywords)

  // Direct prospect title matching (strongest signal) — distinctiveMatch
  // ONLY, never fuzzyMatch, so "AI Engineer" doesn't match "Software
  // Engineer" via the shared generic word "engineer".
  const prospectHits: string[] = []
  for (const goal of answers.careerGoals) {
    for (const prospect of course.careerProspects) {
      if (distinctiveMatch(goal, prospect)) {
        prospectHits.push(prospect)
        break
      }
    }
  }

  const matched = [...new Set([...prospectHits, ...keywordHits])]
  if (matched.length === 0 && !fieldHit) {
    return { score: 0, max, matched: [] }
  }

  let score = 0
  if (prospectHits.length > 0) score += max * 0.6 * Math.min(prospectHits.length, 1)
  if (fieldHit) score += max * 0.15
  if (keywordHits.length > 0 && prospectHits.length === 0) score += max * 0.35
  score = Math.round(Math.min(score, max))

  const reason = prospectHits.length > 0
    ? `Leads to ${[...new Set(prospectHits)].slice(0, 2).join(", ")}`
    : fieldHit
      ? `Pathway to ${answers.careerGoals[0]}`
      : `Related to your career goal`
  return { score, max, reason, matched }
}

function scoreSkills(
  course: { skills: string[]; syllabus: string[]; title: string; description: string },
  answers: AssessmentAnswers,
  max: number,
): ScoreResult & { matched: string[]; gap: string[] } {
  const courseSkills = [...course.skills, ...course.syllabus]
  if (courseSkills.length === 0) return { score: max * 0.2, max, matched: [], gap: [] }

  if (answers.skills.length === 0) return { score: max * 0.3, max, matched: [], gap: courseSkills.slice(0, 5) }

  const { fields, keywords } = collectExpansions(answers.skills, SKILL_SEMANTICS)
  const keywordHits = countKeywordHits(
    { ...course, title: course.title, description: course.description, skills: course.skills, syllabus: course.syllabus, careerProspects: [] },
    keywords,
  )

  // Direct skill matching
  const directHits = answers.skills.filter((s) =>
    courseSkills.some((cs) => fuzzyMatch(cs, s)),
  )

  const matched = [...new Set([...directHits, ...keywordHits.map((k) => k)])]
  // Skills gap — course skills the student doesn't have
  const gap = courseSkills
    .filter((cs) => !answers.skills.some((s) => fuzzyMatch(cs, s)))
    .slice(0, 5)

  if (matched.length === 0) {
    return { score: max * 0.1, max, matched: [], gap }
  }

  const ratio = Math.min(matched.length / Math.min(3, answers.skills.length), 1)
  const score = Math.round(max * ratio)
  const reason = `Builds on your skills: ${matched.slice(0, 3).join(", ")}`
  return { score, max, reason, matched, gap }
}

function scoreBudget(
  courseFees: string | null,
  budget: string,
  max: number,
): ScoreResult {
  if (budget === "any") return { score: max, max, reason: "Budget is flexible" }
  const budgetRange = budgetToRange(budget)
  const feeRange = parseFee(courseFees)
  if (!feeRange || !budgetRange) return { score: max * 0.5, max }

  if (feeRange.max <= budgetRange.max) {
    return { score: max, max, reason: `Within your ${budget.replace("-", " to ")} Lakhs budget` }
  }
  if (feeRange.min <= budgetRange.max) {
    return { score: max * 0.5, max, reason: "Partially within budget" }
  }
  return { score: 0, max }
}

function scoreDurationMode(
  course: { duration: string | null; mode: string | null },
  answers: AssessmentAnswers,
  max: number,
): ScoreResult {
  const halfMax = max / 2
  let dScore = 0
  let mScore = 0
  const reasons: string[] = []

  // Duration
  if (answers.preferredDuration === "any") {
    dScore = halfMax
  } else {
    const courseYears = parseDurationYears(course.duration)
    if (!courseYears) {
      dScore = halfMax * 0.5
    } else {
      const prefMap: Record<string, [number, number]> = {
        "1-2": [1, 2],
        "3-4": [3, 4],
        "2": [1, 3],
      }
      const range = prefMap[answers.preferredDuration]
      if (range && courseYears >= range[0] && courseYears <= range[1]) {
        dScore = halfMax
        reasons.push(`${courseYears} year${courseYears !== 1 ? "s" : ""} — matches your preference`)
      } else {
        dScore = 0
      }
    }
  }

  // Mode
  if (answers.mode === "any") {
    mScore = halfMax
  } else if (!course.mode) {
    mScore = halfMax * 0.5
  } else if (fuzzyMatch(course.mode, answers.mode)) {
    mScore = halfMax
    reasons.push(`${course.mode} mode available`)
  } else {
    mScore = 0
  }

  const score = Math.round(dScore + mScore)
  return { score, max, reason: reasons[0] }
}

// ---- Main scoring function ------------------------------------------------

export function scoreCourse(
  course: {
    id: string
    title: string
    level: string
    field: string | null
    description: string
    duration: string | null
    mode: string | null
    eligibility: string | null
    avgFees: string | null
    careerProspects: string[]
    skills: string[]
    syllabus: string[]
    certifications: string[]
    country: { name: string; code: string } | null
  },
  answers: AssessmentAnswers,
  w: FinderWeightsConfig = WEIGHTS,
): ScoredCourse {
  const eligibility = determineEligibility(course, answers)

  const s1 = scoreEducationEligibility(course, answers, eligibility, w.educationEligibility)
  const s2 = scoreSubject(course, answers, w.subject)
  const s3 = scoreCareerGoal(course, answers, w.careerGoal)
  const s4 = scoreInterest(course, answers, w.interest)
  const s5 = scoreSkills(course, answers, w.skills)
  const s6 = scoreBudget(course.avgFees, answers.budget, w.budget)
  const s7 = scoreDurationMode(course, answers, w.durationMode)

  const rawScore = s1.score + s2.score + s3.score + s4.score + s5.score + s6.score + s7.score
  const totalWeight = w.educationEligibility + w.subject + w.careerGoal + w.interest + w.skills + w.budget + w.durationMode
  const score = Math.round((rawScore / totalWeight) * 100)

  const reasons: string[] = []
  for (const s of [s1, s2, s3, s4, s5, s6, s7]) {
    if (s.reason) reasons.push(s.reason)
  }

  const scoreBreakdown = [
    { dimension: "Education & Eligibility", score: s1.score, max: s1.max },
    { dimension: "Subject Compatibility", score: s2.score, max: s2.max },
    { dimension: "Career Goal Alignment", score: s3.score, max: s3.max },
    { dimension: "Interest Compatibility", score: s4.score, max: s4.max },
    { dimension: "Skills Compatibility", score: s5.score, max: s5.max },
    { dimension: "Budget", score: s6.score, max: s6.max },
    { dimension: "Duration & Mode", score: s7.score, max: s7.max },
  ]

  return {
    ...course,
    score,
    reasons: reasons.slice(0, 5),
    scoreBreakdown,
    eligibilityStatus: eligibility.status,
    eligibilityNote: eligibility.note,
    matchedSubjects: s2.matched,
    matchedInterests: s4.matched,
    matchedSkills: s5.matched,
    skillsGap: s5.gap,
    alternatives: [],
  }
}

// ---- Ranking with deduplication + tie-breakers (Stage 5) ------------------

/** Normalize a course title for deduplication. */
function normalizeTitle(title: string): string {
  return normalize(title)
    .replace(/\b(bachelor of science|bachelor of technology|master of science|b sc|bsc|b tech|btech|m sc|msc|m tech|mtech|b a|b a|b com|m a|m com|bba|mba|b arch|m arch|phd|doctor of)\b/g, " ")
    .replace(/\b(in|of|the|for|and)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Rank all courses and return the top N.
 *
 * - Ineligible courses are excluded from primary results.
 * - Courses are deduplicated by normalized title (keep highest score; note
 *   alternatives as a sub-list).
 * - Deterministic tie-breakers: score desc → title asc → field asc → id asc.
 */
export function recommendCourses(
  courses: Parameters<typeof scoreCourse>[0][],
  answers: AssessmentAnswers,
  limit = 10,
  w: FinderWeightsConfig = WEIGHTS,
): ScoredCourse[] {
  const scored = courses
    .map((c) => scoreCourse(c, answers, w))
    .filter((c) => c.eligibilityStatus !== "ineligible" && c.score > 0)

  // Group by normalized title for deduplication
  const byTitle = new Map<string, ScoredCourse[]>()
  for (const c of scored) {
    const key = normalizeTitle(c.title)
    const arr = byTitle.get(key) || []
    arr.push(c)
    byTitle.set(key, arr)
  }

  // For each title group, keep the best and attach alternatives
  const deduped: ScoredCourse[] = []
  for (const arr of byTitle.values()) {
    // Sort within group: score desc, then title asc, then field asc, then id
    arr.sort((a, b) =>
      b.score - a.score ||
      a.title.localeCompare(b.title) ||
      (a.field || "").localeCompare(b.field || "") ||
      a.id.localeCompare(b.id),
    )
    const best = arr[0]
    best.alternatives = arr.slice(1, 4).map((c) => ({
      id: c.id,
      title: c.title,
      score: c.score,
    }))
    deduped.push(best)
  }

  // Sort the deduped list with deterministic tie-breakers
  deduped.sort((a, b) =>
    b.score - a.score ||
    a.title.localeCompare(b.title) ||
    (a.field || "").localeCompare(b.field || "") ||
    a.id.localeCompare(b.id),
  )

  return deduped.slice(0, limit)
}
