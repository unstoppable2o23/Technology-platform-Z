// Comprehensive courses dataset for EduCompass.
// Generates ~40-50 courses per country across all fields and levels
// (UG, PG, DIPLOMA, DOCTORAL, PROFESSIONAL), with country-appropriate
// degree names, fees, eligibility, and career prospects.
//
// This file is designed to be practical: it uses helper functions to generate
// course variants per country, adapting degree names, fees, and eligibility
// to each country's education system.

export interface CourseSeed {
  title: string
  level: "UG" | "PG" | "DIPLOMA" | "DOCTORAL" | "PROFESSIONAL"
  field: string
  countryCode: string
  description: string
  duration: string
  mode: string
  avgFees: string
  eligibility: string
  careerProspects: string[]
}

// Country profile: degree naming conventions, fee context, currency, exams.
interface CountryProfile {
  code: string
  name: string
  // UG engineering degree name
  engUg: string // "B.Tech" / "BEng" / "BS"
  // PG engineering degree name
  engPg: string // "M.Tech" / "MEng" / "MS"
  // UG science degree name
  sciUg: string // "B.Sc" / "BSc" / "BS"
  // PG science degree name
  sciPg: string // "M.Sc" / "MSc" / "MS"
  // UG arts degree name
  artsUg: string // "B.A" / "BA"
  // PG arts degree name
  artsPg: string // "M.A" / "MA"
  // UG business degree name
  bizUg: string // "BBA" / "B.Com"
  // PG business degree name
  bizPg: string // "MBA" / "MSc Management"
  // Medical degree name + duration
  medDeg: string // "MBBS" / "MD"
  // Fee context for UG engineering (international)
  engUgFee: string
  // Fee context for PG
  pgFee: string
  // Fee context for medical
  medFee: string
  // Common entrance exam
  entranceExam: string
  // Language proficiency
  lang: string
}

const PROFILES: CountryProfile[] = [
  { code: "IN", name: "India", engUg: "B.Tech", engPg: "M.Tech", sciUg: "B.Sc", sciPg: "M.Sc", artsUg: "B.A", artsPg: "M.A", bizUg: "BBA/B.Com", bizPg: "MBA", medDeg: "MBBS", engUgFee: "INR 2-10 Lakhs/year", pgFee: "INR 1-5 Lakhs/year", medFee: "INR 1-25 Lakhs/year", entranceExam: "JEE Main/Advanced; NEET for medical", lang: "English" },
  { code: "US", name: "United States", engUg: "BS", engPg: "MS", sciUg: "BS", sciPg: "MS", artsUg: "BA", artsPg: "MA", bizUg: "BBA", bizPg: "MBA", medDeg: "MD", engUgFee: "USD 30,000-55,000/year", pgFee: "USD 25,000-50,000/year", medFee: "USD 40,000-70,000/year", entranceExam: "SAT/ACT (UG); GRE/GMAT (PG); MCAT (med)", lang: "TOEFL/IELTS" },
  { code: "GB", name: "United Kingdom", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BSc", bizPg: "MBA/MSc", medDeg: "MBBS", engUgFee: "GBP 20,000-35,000/year", pgFee: "GBP 18,000-40,000/year", medFee: "GBP 30,000-50,000/year", entranceExam: "UCAT/BMAT (med); GMAT (MBA)", lang: "IELTS 6.5-7.0" },
  { code: "CA", name: "Canada", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD", engUgFee: "CAD 25,000-50,000/year", pgFee: "CAD 20,000-45,000/year", medFee: "CAD 25,000-90,000/year", entranceExam: "SAT (some); GRE/GMAT (PG); MCAT (med)", lang: "IELTS 6.5-7.0" },
  { code: "AU", name: "Australia", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD/MBBS", engUgFee: "AUD 35,000-55,000/year", pgFee: "AUD 30,000-50,000/year", medFee: "AUD 45,000-80,000/year", entranceExam: "GAMSAT/UMAT (med); GMAT (MBA)", lang: "IELTS 6.5-7.0" },
  { code: "DE", name: "Germany", engUg: "B.Sc/BEng", engPg: "M.Sc/MEng", sciUg: "B.Sc", sciPg: "M.Sc", artsUg: "B.A", artsPg: "M.A", bizUg: "B.Sc/BBA", bizPg: "MBA/M.Sc", medDeg: "State Exam (Dr. med.)", engUgFee: "EUR 150-350/semester (public)", pgFee: "EUR 150-1,500/semester (public)", medFee: "EUR 150-350/semester (public)", entranceExam: "TestAS; APS (Indian students)", lang: "TestDaF/DSH (German) or IELTS" },
  { code: "FR", name: "France", engUg: "License/BEng", engPg: "Master/MEng", sciUg: "Licence", sciPg: "Master", artsUg: "Licence", artsPg: "Master", bizUg: "Licence/BBA", bizPg: "MBA/MSc", medDeg: "DFGSM→Dr. en Méd.", engUgFee: "EUR 170-3,770/year (public)", pgFee: "EUR 243-5,000/year (public)", medFee: "EUR 170-3,770/year (public)", entranceExam: "PASS (med); GMAT/GRE (PG)", lang: "C1 French or IELTS" },
  { code: "NL", name: "Netherlands", engUg: "BSc", engPg: "MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BSc/BBA", bizPg: "MBA/MSc", medDeg: "BSc+MSc Medicine", engUgFee: "EUR 8,000-15,000/year (EU)", pgFee: "EUR 12,000-25,000/year", medFee: "EUR 8,000-15,000/year (EU)", entranceExam: "Numerus fixus (med/psy); GMAT (MBA)", lang: "IELTS 6.5-7.0" },
  { code: "SG", name: "Singapore", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BSc", bizPg: "MBA/MSc", medDeg: "MBBS/MD", engUgFee: "SGD 25,000-40,000/year (subsidised)", pgFee: "SGD 30,000-50,000/year", medFee: "SGD 40,000-75,000/year (subsidised)", entranceExam: "BMAT/GAMSAT (med); GMAT (MBA)", lang: "IELTS 6.5-7.0" },
  { code: "IE", name: "Ireland", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MB BCh BAO", engUgFee: "EUR 15,000-25,000/year", pgFee: "EUR 12,000-30,000/year", medFee: "EUR 35,000-55,000/year", entranceExam: "HPAT (med); GMAT (MBA)", lang: "IELTS 6.5" },
  { code: "NZ", name: "New Zealand", engUg: "BE", engPg: "ME/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BCom/BBA", bizPg: "MBA/MSc", medDeg: "MB ChB", engUgFee: "NZD 35,000-50,000/year", pgFee: "NZD 30,000-50,000/year", medFee: "NZD 40,000-80,000/year", entranceExam: "UMAT (med); GMAT (MBA)", lang: "IELTS 6.5-7.0" },
  { code: "AE", name: "United Arab Emirates", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD/MBBS", engUgFee: "AED 50,000-90,000/year", pgFee: "AED 60,000-120,000/year", medFee: "AED 120,000-180,000/year", entranceExam: "Entrance exam + interview", lang: "IELTS 6.0-6.5" },
  { code: "JP", name: "Japan", engUg: "BEng", engPg: "MEng", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD", engUgFee: "JPY 800,000-1,800,000/year (private)", pgFee: "JPY 800,000-1,500,000/year", medFee: "JPY 3,000,000-9,000,000/year", entranceExam: "EJU (international); entrance exams", lang: "N1/N2 Japanese or English programs" },
  { code: "CN", name: "China", engUg: "BEng", engPg: "MEng", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MBBS", engUgFee: "CNY 22,000-45,000/year", pgFee: "CNY 25,000-50,000/year", medFee: "USD 3,000-6,000/year (English MBBS)", entranceExam: "Gaokao (domestic); HSK (Chinese-medium)", lang: "HSK 4-6 or English (English-medium)" },
  { code: "KR", name: "South Korea", engUg: "BEng", engPg: "MEng", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD", engUgFee: "KRW 6,000,000-12,000,000/year", pgFee: "KRW 7,000,000-13,000,000/year", medFee: "KRW 8,000,000-15,000,000/year", entranceExam: "CSAT (Suneung) or entrance exam", lang: "TOPIK 3-6 or IELTS" },
  { code: "CH", name: "Switzerland", engUg: "BSc", engPg: "MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BSc/BBA", bizPg: "MBA/MSc", medDeg: "BSc+MSc Medicine", engUgFee: "CHF 730-1,500/semester (public)", pgFee: "CHF 730-1,500/semester (public)", medFee: "CHF 730-1,500/semester (public)", entranceExam: "HIN (med, some); GMAT (MBA)", lang: "C1 German/French or English" },
  { code: "SE", name: "Sweden", engUg: "BSc", engPg: "MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BSc/BBA", bizPg: "MBA/MSc", medDeg: "Läkarprogrammet", engUgFee: "SEK 110,000-180,000/year (non-EU)", pgFee: "SEK 120,000-220,000/year (non-EU)", medFee: "SEK 180,000-260,000/year (non-EU)", entranceExam: "Högskoleprovet; selection", lang: "IELTS 6.5-7.0" },
  { code: "IT", name: "Italy", engUg: "Laurea L-9", engPg: "Laurea Magistrale LM-20", sciUg: "Laurea", sciPg: "Laurea Magistrale", artsUg: "Laurea", artsPg: "Laurea Magistrale", bizUg: "Laurea L-18", bizPg: "MBA/Laurea Magistrale", medDeg: "LM-41 Medicina", engUgFee: "EUR 156-4,000/year (public)", pgFee: "EUR 156-4,000/year (public)", medFee: "EUR 156-4,000/year (public)", entranceExam: "IMAT (med, English); TOLC (UG)", lang: "Italian B2 or IELTS (English programs)" },
  { code: "ES", name: "Spain", engUg: "Grado en Ing.", engPg: "Máster", sciUg: "Grado", sciPg: "Máster", artsUg: "Grado", artsPg: "Máster", bizUg: "Grado", bizPg: "MBA/Máster", medDeg: "Grado en Medicina", engUgFee: "EUR 700-3,000/year (public)", pgFee: "EUR 900-4,000/year (public)", medFee: "EUR 1,200-3,000/year (public)", entranceExam: "EBAU/Selectividad; MIR (med PG)", lang: "Spanish B2 or IELTS" },
  { code: "MY", name: "Malaysia", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD/MBBS", engUgFee: "MYR 40,000-80,000/year", pgFee: "MYR 30,000-60,000/year", medFee: "MYR 60,000-150,000/year", entranceExam: "Entrance exam; interview (med)", lang: "IELTS 6.0-6.5" },
  { code: "HK", name: "Hong Kong", engUg: "BEng", engPg: "MEng/MSc", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BSc", bizPg: "MBA/MSc", medDeg: "MBBS", engUgFee: "HKD 145,000-182,000/year (non-local)", pgFee: "HKD 150,000-300,000/year", medFee: "HKD 145,000-182,000/year (non-local)", entranceExam: "IB/A-Levels; interview (med)", lang: "IELTS 6.5" },
  { code: "GE", name: "Georgia", engUg: "BEng", engPg: "MEng", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD", engUgFee: "USD 3,000-6,000/year", pgFee: "USD 3,500-6,500/year", medFee: "USD 4,000-8,000/year", entranceExam: "NEET (Indian students); no exam at most unis", lang: "English (medical programs)" },
  { code: "PH", name: "Philippines", engUg: "BS", engPg: "MS", sciUg: "BS", sciPg: "MS", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MS", medDeg: "MD", engUgFee: "USD 2,000-5,000/year", pgFee: "USD 2,500-5,500/year", medFee: "USD 3,000-8,000/year", entranceExam: "NMAT (med); entrance exams (UG)", lang: "English" },
  { code: "KG", name: "Kyrgyzstan", engUg: "BEng", engPg: "MEng", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD", engUgFee: "USD 2,000-3,500/year", pgFee: "USD 2,500-4,000/year", medFee: "USD 2,500-5,500/year", entranceExam: "NEET (Indian students); no exam at most unis", lang: "English (medical programs)" },
  { code: "RU", name: "Russia", engUg: "BEng/Spetsialist", engPg: "MEng", sciUg: "BSc", sciPg: "MSc", artsUg: "BA", artsPg: "MA", bizUg: "BBA/BCom", bizPg: "MBA/MSc", medDeg: "MD (Vrach)", engUgFee: "USD 3,000-6,000/year", pgFee: "USD 3,500-7,000/year", medFee: "USD 4,000-9,000/year", entranceExam: "NEET (Indian students); entrance exam (domestic)", lang: "English (first 3 yrs med) or Russian" },
]

// Engineering specializations
const ENG_SPECIALIZATIONS = [
  { spec: "Computer Science", careers: ["Software Engineer", "Systems Architect", "DevOps Engineer"] },
  { spec: "Mechanical Engineering", careers: ["Design Engineer", "Automotive Engineer", "Manufacturing Manager"] },
  { spec: "Electrical Engineering", careers: ["Electrical Engineer", "Power Systems Engineer", "Hardware Developer"] },
  { spec: "Civil Engineering", careers: ["Structural Engineer", "Construction Manager", "Urban Planner"] },
  { spec: "Chemical Engineering", careers: ["Process Engineer", "Plant Manager", "R&D Engineer"] },
  { spec: "Electronics & Communication", careers: ["Electronics Engineer", "Telecom Specialist", "Embedded Systems Engineer"] },
  { spec: "Aerospace Engineering", careers: ["Aerospace Engineer", "Design Engineer", "Flight Systems Engineer"] },
  { spec: "Biomedical Engineering", careers: ["Biomedical Engineer", "Medical Device Designer", "Clinical Engineer"] },
  { spec: "Environmental Engineering", careers: ["Environmental Engineer", "Sustainability Consultant", "Water Systems Engineer"] },
  { spec: "Industrial Engineering", careers: ["Industrial Engineer", "Operations Manager", "Quality Engineer"] },
]

// Science subjects
const SCI_SUBJECTS = [
  { subj: "Physics", careers: ["Research Scientist", "Physicist", "Data Analyst"] },
  { subj: "Chemistry", careers: ["Chemist", "R&D Scientist", "Quality Analyst"] },
  { subj: "Biological Sciences", careers: ["Biologist", "Research Associate", "Lab Manager"] },
  { subj: "Mathematics", careers: ["Data Analyst", "Quant Analyst", "Researcher"] },
  { subj: "Environmental Science", careers: ["Environmental Scientist", "Sustainability Analyst", "EIA Specialist"] },
  { subj: "Biotechnology", careers: ["Biotechnologist", "R&D Scientist", "Lab Manager"] },
]

// Arts & Humanities subjects
const ARTS_SUBJECTS = [
  { subj: "English Literature", careers: ["Writer", "Editor", "Content Strategist"] },
  { subj: "History", careers: ["Historian", "Archivist", "Heritage Manager"] },
  { subj: "Philosophy", careers: ["Academic", "Ethics Consultant", "Writer"] },
  { subj: "Psychology", careers: ["Counselor", "HR Specialist", "Researcher"] },
  { subj: "Sociology", careers: ["Social Researcher", "Policy Analyst", "NGO Manager"] },
  { subj: "Political Science", careers: ["Policy Analyst", "Civil Servant", "Journalist"] },
]

// Business/management programs
const BIZ_PROGRAMS = [
  { spec: "Business Administration", careers: ["Business Manager", "Consultant", "Entrepreneur"] },
  { spec: "Finance", careers: ["Financial Analyst", "Investment Banker", "CFO"] },
  { spec: "Marketing", careers: ["Marketing Manager", "Brand Manager", "Digital Marketer"] },
  { spec: "Human Resource Management", careers: ["HR Manager", "Talent Acquisition", "L&D Specialist"] },
  { spec: "International Business", careers: ["Trade Analyst", "Business Consultant", "Export Manager"] },
  { spec: "Supply Chain Management", careers: ["Supply Chain Manager", "Logistics Lead", "Procurement Manager"] },
]

// CS/IT programs
const CS_PROGRAMS = [
  { spec: "Computer Science", careers: ["Software Engineer", "Systems Architect", "Tech Lead"] },
  { spec: "Information Technology", careers: ["IT Consultant", "Systems Administrator", "IT Manager"] },
  { spec: "Data Science", careers: ["Data Scientist", "ML Engineer", "Data Analyst"] },
  { spec: "Artificial Intelligence", careers: ["AI Engineer", "ML Researcher", "NLP Specialist"] },
  { spec: "Cybersecurity", careers: ["Security Analyst", "Penetration Tester", "Security Architect"] },
  { spec: "Software Engineering", careers: ["Software Engineer", "DevOps Engineer", "Tech Lead"] },
]

// Diploma programs (vocational)
const DIPLOMA_PROGRAMS = [
  { spec: "Computer Engineering", careers: ["IT Support", "Junior Developer", "Network Technician"] },
  { spec: "Mechanical Engineering", careers: ["Technician", "Maintenance Engineer", "Draughtsman"] },
  { spec: "Electrical Engineering", careers: ["Electrician", "Maintenance Technician", " Supervisor"] },
  { spec: "Civil Engineering", careers: ["Site Supervisor", "Surveying Technician", "Draughtsman"] },
  { spec: "Electronics & Communication", careers: ["Service Technician", "Embedded Technician", "Lab Assistant"] },
  { spec: "Hospitality Management", careers: ["Hotel Supervisor", "F&B Executive", "Front Office Manager"] },
  { spec: "Business Administration", careers: ["Office Executive", "Sales Executive", "Admin Assistant"] },
  { spec: "Web Development", careers: ["Junior Web Developer", "Frontend Developer", "Freelancer"] },
  { spec: "Digital Marketing", careers: ["Digital Marketing Executive", "SEO Specialist", "Social Media Manager"] },
  { spec: "Medical Laboratory Technology", careers: ["Lab Technician", "Pathology Assistant", "Lab Supervisor"] },
]

// Professional programs (certifications)
const PROFESSIONAL_PROGRAMS = [
  { spec: "Chartered Accountancy (CA)", careers: ["Chartered Accountant", "Auditor", "Financial Controller"] },
  { spec: "Company Secretaryship (CS)", careers: ["Company Secretary", "Compliance Officer", "Corporate Governance"] },
  { spec: "Cost & Management Accounting (CMA)", careers: ["Cost Accountant", "Finance Manager", "Costing Consultant"] },
  { spec: "Certified Financial Analyst (CFA)", careers: ["Financial Analyst", "Portfolio Manager", "Investment Advisor"] },
  { spec: "Project Management (PMP)", careers: ["Project Manager", "Program Manager", "Scrum Master"] },
]

// Doctoral programs
const DOCTORAL_SUBJECTS = [
  { subj: "Computer Science", careers: ["Professor", "Research Scientist", "R&D Lead"] },
  { subj: "Engineering", careers: ["Professor", "Chief Engineer", "R&D Director"] },
  { subj: "Management", careers: ["Professor", "Management Consultant", "Policy Advisor"] },
  { subj: "Sciences (Physics/Chemistry/Biology)", careers: ["Professor", "Principal Scientist", "Research Director"] },
  { subj: "Medicine (MD/DM/MCh)", careers: ["Senior Consultant", "Professor", "Medical Director"] },
  { subj: "Law (PhD/JSD)", careers: ["Law Professor", "Legal Researcher", "Policy Advisor"] },
]

// PG Law programs
const LAW_PG = [
  { spec: "Corporate Law", careers: ["Corporate Lawyer", "Legal Counsel", "Compliance Head"] },
  { spec: "International Law", careers: ["International Lawyer", "Diplomat", "Legal Advisor"] },
  { spec: "Intellectual Property Law", careers: ["IP Lawyer", "Patent Attorney", "Legal Consultant"] },
]

// Education programs
const EDU_PROGRAMS = [
  { spec: "Education (B.Ed/M.Ed)", careers: ["Teacher", "Principal", "Education Administrator"] },
  { spec: "Special Education", careers: ["Special Educator", "Resource Teacher", "Inclusion Coordinator"] },
  { spec: "Educational Technology", careers: ["EdTech Designer", "Instructional Designer", "Learning Experience Designer"] },
]

// Hospitality programs
const HOSP_PROGRAMS = [
  { spec: "Hospitality Management", careers: ["Hotel Manager", "Resort Manager", "Hospitality Consultant"] },
  { spec: "Culinary Arts", careers: ["Chef", "Pastry Chef", "Restaurant Manager"] },
  { spec: "Tourism Management", careers: ["Tourism Officer", "Travel Consultant", "Destination Manager"] },
]

// Generate courses for a single country profile
function generateCountryCourses(p: CountryProfile): CourseSeed[] {
  const courses: CourseSeed[] = []
  const lang = p.lang

  // ---- Engineering UG (10) ----
  for (const e of ENG_SPECIALIZATIONS) {
    courses.push({
      title: `${p.engUg} in ${e.spec}`,
      level: "UG",
      field: "Engineering",
      countryCode: p.code,
      description: `A comprehensive undergraduate engineering program in ${e.spec}, covering core principles, design, and industry applications with project-based learning and internships.`,
      duration: p.code === "IN" || p.code === "US" ? "4 years" : "3-4 years",
      mode: "Full-time",
      avgFees: p.engUgFee,
      eligibility: `10+2 with PCM; ${p.entranceExam}`,
      careerProspects: e.careers,
    })
  }

  // ---- Engineering PG (4) ----
  for (const e of ENG_SPECIALIZATIONS.slice(0, 4)) {
    courses.push({
      title: `${p.engPg} in ${e.spec}`,
      level: "PG",
      field: "Engineering",
      countryCode: p.code,
      description: `An advanced postgraduate program in ${e.spec} for specialisation, research, and leadership roles in industry and R&D.`,
      duration: "1-2 years",
      mode: "Full-time",
      avgFees: p.pgFee,
      eligibility: `Bachelor's in ${e.spec} or related; ${p.entranceExam.includes("GRE") ? "GRE; " : ""}${lang}`,
      careerProspects: e.careers,
    })
  }

  // ---- Computer Science / IT UG (4) ----
  for (const c of CS_PROGRAMS.slice(0, 4)) {
    courses.push({
      title: `${p.sciUg} in ${c.spec}`,
      level: "UG",
      field: "Computer Science",
      countryCode: p.code,
      description: `An undergraduate program in ${c.spec} covering programming, algorithms, systems, and applications with hands-on projects.`,
      duration: p.code === "IN" || p.code === "US" ? "4 years" : "3-4 years",
      mode: "Full-time",
      avgFees: p.engUgFee,
      eligibility: `10+2 with PCM; ${p.entranceExam}`,
      careerProspects: c.careers,
    })
  }

  // ---- CS/IT PG (2) ----
  for (const c of CS_PROGRAMS.slice(4)) {
    courses.push({
      title: `${p.sciPg} in ${c.spec}`,
      level: "PG",
      field: p.code === "IN" && c.spec === "Data Science" ? "Data Science" : "Computer Science",
      countryCode: p.code,
      description: `A postgraduate program in ${c.spec} for advanced specialisation in high-demand computing fields.`,
      duration: "1-2 years",
      mode: "Full-time",
      avgFees: p.pgFee,
      eligibility: `Bachelor's in CS/IT/Math; ${p.entranceExam.includes("GRE") ? "GRE; " : ""}${lang}`,
      careerProspects: c.careers,
    })
  }

  // ---- Business UG (2) ----
  for (const b of BIZ_PROGRAMS.slice(0, 2)) {
    courses.push({
      title: `${p.bizUg} in ${b.spec}`,
      level: "UG",
      field: "Business",
      countryCode: p.code,
      description: `An undergraduate business program in ${b.spec} building foundational management, analytical, and communication skills.`,
      duration: "3-4 years",
      mode: "Full-time",
      avgFees: p.engUgFee,
      eligibility: `10+2 (any stream); ${p.entranceExam.includes("SAT") ? "SAT; " : ""}${lang}`,
      careerProspects: b.careers,
    })
  }

  // ---- Business PG / MBA (3) ----
  courses.push({
    title: `MBA in Business Administration`,
    level: "PG",
    field: "Business",
    countryCode: p.code,
    description: `A prestigious MBA program developing leadership, strategy, and management skills for career advancement and entrepreneurship.`,
    duration: p.code === "GB" || p.code === "IN" ? "1-2 years" : "2 years",
    mode: "Full-time",
    avgFees: p.pgFee,
    eligibility: `Bachelor's degree; work experience preferred; GMAT/GRE; ${lang}`,
    careerProspects: ["Management Consultant", "Business Manager", "Entrepreneur"],
  })
  for (const b of BIZ_PROGRAMS.slice(2, 4)) {
    courses.push({
      title: `${p.bizPg} in ${b.spec}`,
      level: "PG",
      field: "Business",
      countryCode: p.code,
      description: `A specialised postgraduate program in ${b.spec} for focused management careers.`,
      duration: "1-2 years",
      mode: "Full-time",
      avgFees: p.pgFee,
      eligibility: `Bachelor's degree; ${p.entranceExam.includes("GMAT") ? "GMAT/GRE; " : ""}${lang}`,
      careerProspects: b.careers,
    })
  }

  // ---- Sciences UG (3) ----
  for (const s of SCI_SUBJECTS.slice(0, 3)) {
    courses.push({
      title: `${p.sciUg} in ${s.subj}`,
      level: "UG",
      field: "Sciences",
      countryCode: p.code,
      description: `An undergraduate science degree in ${s.subj} with strong theoretical foundations and laboratory/practical training.`,
      duration: "3-4 years",
      mode: "Full-time",
      avgFees: p.engUgFee,
      eligibility: `10+2 with Science; ${lang}`,
      careerProspects: s.careers,
    })
  }

  // ---- Sciences PG (2) ----
  for (const s of SCI_SUBJECTS.slice(3, 5)) {
    courses.push({
      title: `${p.sciPg} in ${s.subj}`,
      level: "PG",
      field: "Sciences",
      countryCode: p.code,
      description: `A postgraduate program in ${s.subj} for research, industry specialisation, or doctoral preparation.`,
      duration: "1-2 years",
      mode: "Full-time",
      avgFees: p.pgFee,
      eligibility: `Bachelor's in ${s.subj} or related; ${lang}`,
      careerProspects: s.careers,
    })
  }

  // ---- Arts & Humanities UG (3) ----
  for (const a of ARTS_SUBJECTS.slice(0, 3)) {
    courses.push({
      title: `${p.artsUg} in ${a.subj}`,
      level: "UG",
      field: "Arts & Humanities",
      countryCode: p.code,
      description: `An undergraduate degree in ${a.subj} developing critical thinking, research, writing, and analytical skills.`,
      duration: "3-4 years",
      mode: "Full-time",
      avgFees: p.engUgFee,
      eligibility: `10+2 (any stream); ${lang}`,
      careerProspects: a.careers,
    })
  }

  // ---- Arts & Humanities PG (2) ----
  for (const a of ARTS_SUBJECTS.slice(3, 5)) {
    courses.push({
      title: `${p.artsPg} in ${a.subj}`,
      level: "PG",
      field: "Arts & Humanities",
      countryCode: p.code,
      description: `A postgraduate program in ${a.subj} for advanced study, research, or specialised career paths.`,
      duration: "1-2 years",
      mode: "Full-time",
      avgFees: p.pgFee,
      eligibility: `Bachelor's in ${a.subj} or related; ${lang}`,
      careerProspects: a.careers,
    })
  }

  // ---- Law UG + PG (2) ----
  courses.push({
    title: p.code === "GB" || p.code === "IN" ? "LLB (Bachelor of Laws)" : "BA in Law / LLB",
    level: "UG",
    field: "Law",
    countryCode: p.code,
    description: `A qualifying law degree covering constitutional, criminal, contract, and corporate law.`,
    duration: "3-5 years",
    mode: "Full-time",
    avgFees: p.engUgFee,
    eligibility: `10+2 / bachelor's (for 3-yr LLB); ${p.entranceExam.includes("CLAT") ? "CLAT; " : ""}${lang}`,
    careerProspects: ["Lawyer", "Legal Advisor", "Corporate Counsel"],
  })
  courses.push({
    title: "LLM (Master of Laws)",
    level: "PG",
    field: "Law",
    countryCode: p.code,
    description: `A postgraduate law degree for specialisation in corporate, international, or IP law.`,
    duration: "1 year",
    mode: "Full-time",
    avgFees: p.pgFee,
    eligibility: `LLB or equivalent; ${lang}`,
    careerProspects: ["Specialist Lawyer", "Legal Consultant", "Law Professor"],
  })

  // ---- Education UG + PG (2) ----
  courses.push({
    title: p.code === "IN" ? "B.Ed (Bachelor of Education)" : `${p.artsUg} in Education`,
    level: "UG",
    field: "Education",
    countryCode: p.code,
    description: `A professional teaching qualification preparing educators for primary, secondary, and senior-secondary classrooms.`,
    duration: "2-4 years",
    mode: "Full-time",
    avgFees: p.pgFee,
    eligibility: `Bachelor's degree (B.Ed) or 10+2 (integrated); ${lang}`,
    careerProspects: ["Teacher", "Education Coordinator", "Curriculum Developer"],
  })
  courses.push({
    title: "M.Ed (Master of Education)",
    level: "PG",
    field: "Education",
    countryCode: p.code,
    description: `A postgraduate degree in education for leadership, research, and advanced pedagogy.`,
    duration: "1-2 years",
    mode: "Full-time",
    avgFees: p.pgFee,
    eligibility: `B.Ed or equivalent; ${lang}`,
    careerProspects: ["Education Administrator", "Teacher Educator", "Policy Analyst"],
  })

  // ---- Hospitality UG + Diploma (2) ----
  courses.push({
    title: `${p.bizUg} in Hospitality Management`,
    level: "UG",
    field: "Hospitality",
    countryCode: p.code,
    description: `A program preparing hospitality professionals for hotel, resort, event, and F&B management careers.`,
    duration: "3-4 years",
    mode: "Full-time",
    avgFees: p.engUgFee,
    eligibility: `10+2; ${lang}; interview`,
    careerProspects: ["Hotel Manager", "Event Manager", "F&B Director"],
  })
  courses.push({
    title: "Diploma in Culinary Arts",
    level: "DIPLOMA",
    field: "Hospitality",
    countryCode: p.code,
    description: `A hands-on diploma in professional cooking, baking, and kitchen management.`,
    duration: "1-2 years",
    mode: "Full-time",
    avgFees: p.pgFee,
    eligibility: `10+2; ${lang}`,
    careerProspects: ["Chef", "Pastry Chef", "Kitchen Manager"],
  })

  // ---- Commerce UG + PG (2) ----
  courses.push({
    title: p.code === "IN" ? "B.Com (Bachelor of Commerce)" : `${p.bizUg} in Commerce/Accounting`,
    level: "UG",
    field: "Commerce",
    countryCode: p.code,
    description: `An undergraduate commerce degree covering accounting, finance, taxation, and business law.`,
    duration: "3 years",
    mode: "Full-time",
    avgFees: p.engUgFee,
    eligibility: `10+2 (Commerce preferred); ${lang}`,
    careerProspects: ["Accountant", "Financial Analyst", "Tax Consultant"],
  })
  courses.push({
    title: p.code === "IN" ? "M.Com (Master of Commerce)" : `${p.bizPg} in Accounting & Finance`,
    level: "PG",
    field: "Commerce",
    countryCode: p.code,
    description: `A postgraduate program in commerce for advanced accounting, finance, and research careers.`,
    duration: "1-2 years",
    mode: "Full-time",
    avgFees: p.pgFee,
    eligibility: `B.Com or equivalent; ${lang}`,
    careerProspects: ["Senior Accountant", "Finance Manager", "Auditor"],
  })

  // ---- Diplomas (3) ----
  for (const d of DIPLOMA_PROGRAMS.slice(0, 3)) {
    courses.push({
      title: `Diploma in ${d.spec}`,
      level: "DIPLOMA",
      field: d.spec.includes("Hospitality") ? "Hospitality" : d.spec.includes("Business") || d.spec.includes("Digital") ? "Business" : "Engineering",
      countryCode: p.code,
      description: `A practical diploma program in ${d.spec} focused on industry-ready skills and hands-on training.`,
      duration: "1-3 years",
      mode: "Full-time",
      avgFees: p.pgFee,
      eligibility: `10+2 or 10th pass (some); ${lang}`,
      careerProspects: d.careers,
    })
  }

  // ---- Doctoral (2) ----
  courses.push({
    title: `PhD in Computer Science & Engineering`,
    level: "DOCTORAL",
    field: "Computer Science",
    countryCode: p.code,
    description: `A research-focused doctoral program producing original research in computing, AI, systems, or theory, often with funded assistantships.`,
    duration: "3-5 years",
    mode: "Full-time",
    avgFees: p.code === "US" || p.code === "CA" ? "Often fully funded" : p.pgFee,
    eligibility: `Master's in CS/IT or bachelor's with research; strong SOP; recommendations; ${p.entranceExam.includes("GRE") ? "GRE; " : ""}${lang}`,
    careerProspects: ["Professor", "Research Scientist", "R&D Director"],
  })
  courses.push({
    title: `PhD in Management`,
    level: "DOCTORAL",
    field: "Business",
    countryCode: p.code,
    description: `A doctoral program in management for academic, research, and senior consulting careers.`,
    duration: "3-5 years",
    mode: "Full-time",
    avgFees: p.code === "US" || p.code === "CA" ? "Often fully funded" : p.pgFee,
    eligibility: `Master's or bachelor's with strong academics; GMAT/GRE; SOP; ${lang}`,
    careerProspects: ["Professor", "Management Consultant", "Policy Advisor"],
  })

  // ---- Professional (1, India-specific where applicable) ----
  if (p.code === "IN") {
    courses.push({
      title: "Chartered Accountancy (CA) — ICAI",
      level: "PROFESSIONAL",
      field: "Commerce",
      countryCode: p.code,
      description: `India's premier professional accounting qualification with three levels: Foundation, Intermediate, and Final, plus articleship.`,
      duration: "4-5 years",
      mode: "Distance + Articleship",
      avgFees: "INR 3-4 Lakhs total",
      eligibility: `10+2 (any stream) or graduation; CA Foundation registration`,
      careerProspects: ["Chartered Accountant", "Auditor", "CFO"],
    })
  } else {
    courses.push({
      title: "Executive MBA (EMBA)",
      level: "PROFESSIONAL",
      field: "Business",
      countryCode: p.code,
      description: `An executive MBA for experienced professionals seeking leadership advancement while working.`,
      duration: "1-2 years",
      mode: "Part-time / Modular",
      avgFees: p.pgFee,
      eligibility: `Bachelor's + 5+ years work experience; GMAT/GRE (some); ${lang}`,
      careerProspects: ["Senior Manager", "Director", "C-suite Executive"],
    })
  }

  return courses
}

// Generate all courses
export const comprehensiveCourses: CourseSeed[] = PROFILES.flatMap(generateCountryCourses)
