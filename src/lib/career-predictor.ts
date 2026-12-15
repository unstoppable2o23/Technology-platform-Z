/**
 * Future Career Predictor — Rule-Based Engine
 * -------------------------------------------
 * No external AI APIs. Pure weighted scoring that matches a student's
 * education, skills, interests, and career goals against a curated set
 * of emerging career paths.
 *
 * Each career includes: overview, required qualifications, skills,
 * certifications, recommended courses (linked to the existing Course DB),
 * job opportunities, career progression, salary ranges, and industry trends.
 */

// ---- Types ----------------------------------------------------------------

export type CareerPredictionInput = {
  currentEducation: string
  stream: string
  subjects: string[]
  skills: string[]
  interests: string[]
  careerGoals: string[]
}

export type EmergingCareer = {
  id: string
  title: string
  slug: string
  icon: string
  category: string
  overview: string
  requiredQualifications: string[]
  skills: string[]
  certifications: string[]
  recommendedCourseFields: string[] // matches Course.field values
  jobOpportunities: { role: string; sector: string; demand: "High" | "Very High" | "Growing" }[]
  careerProgression: { stage: string; title: string; salaryRange: string; description: string }[]
  salaryRange: { entry: string; mid: string; senior: string; source: string }
  industryTrends: string[]
  // Internal matching keywords used by the prediction engine
  matchKeywords: string[]
  matchSubjects: string[]
  matchSkills: string[]
  matchInterests: string[]
}

export type ScoredCareer = {
  career: EmergingCareer
  score: number // 0–100
  reasons: string[]
}

// ---- Career Data (7 emerging careers) -------------------------------------

export const EMERGING_CAREERS: EmergingCareer[] = [
  {
    id: "ai-engineer",
    title: "AI Engineer",
    slug: "ai-engineer",
    icon: "Brain",
    category: "AI and Advanced Computing",
    overview:
      "AI Engineers design, build, and deploy artificial intelligence systems that can perceive, reason, and act. They work on machine learning models, neural networks, natural language processing, and computer vision systems that power products used by millions of people.",
    requiredQualifications: [
      "B.Tech/B.E. in Computer Science, AI, or related field (4 years)",
      "M.Tech in AI/ML for senior roles (preferred)",
      "Strong foundation in mathematics (linear algebra, calculus, probability)",
      "Proficiency in Python and ML frameworks",
    ],
    skills: [
      "Python", "TensorFlow", "PyTorch", "Deep Learning",
      "Natural Language Processing", "Computer Vision",
      "Statistics", "Distributed Computing", "MLOps", "Cloud (AWS/GCP)",
    ],
    certifications: [
      "Google TensorFlow Developer Certificate",
      "AWS Machine Learning Specialty",
      "Microsoft AI Engineer Associate",
      "NVIDIA Deep Learning Institute Certification",
    ],
    recommendedCourseFields: [
      "AI and Advanced Computing",
      "Computer Science",
    ],
    jobOpportunities: [
      { role: "AI/ML Engineer", sector: "Technology", demand: "Very High" },
      { role: "NLP Engineer", sector: "Technology", demand: "High" },
      { role: "Computer Vision Engineer", sector: "Automotive / Healthcare", demand: "High" },
      { role: "AI Research Scientist", sector: "R&D", demand: "Growing" },
      { role: "AI Solutions Architect", sector: "Consulting", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior AI Engineer / ML Engineer", salaryRange: "₹6-12 LPA", description: "Build and train ML models under guidance. Focus on data pipelines and model experimentation." },
      { stage: "Mid (3-6 yrs)", title: "Senior AI Engineer", salaryRange: "₹15-30 LPA", description: "Lead model development projects. Design architectures, mentor juniors, and own production ML systems." },
      { stage: "Senior (7+ yrs)", title: "AI Architect / Principal Engineer", salaryRange: "₹35-80 LPA", description: "Define AI strategy for organizations. Make architectural decisions for enterprise-scale AI platforms." },
      { stage: "Leadership", title: "Head of AI / VP of AI", salaryRange: "₹60-150+ LPA", description: "Lead AI organizations, set research direction, and drive AI-driven business transformation." },
    ],
    salaryRange: {
      entry: "₹6-12 LPA",
      mid: "₹15-30 LPA",
      senior: "₹35-80 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "Generative AI boom — demand for LLM fine-tuning and deployment skills has surged 300% in 2024",
      "AI adoption in Indian enterprises grew from 12% to 48% (NASSCOM 2024 report)",
      "India aims to have 1 million AI professionals by 2026 (MeitY mandate)",
      "Average AI Engineer salary in India up 22% year-over-year",
      "MLOps and AI safety emerging as specialized sub-fields with premium salaries",
    ],
    matchKeywords: ["ai", "artificial intelligence", "machine learning", "ml", "deep learning", "neural network", "data scientist", "software engineer", "researcher"],
    matchSubjects: ["mathematics", "physics", "computer science", "statistics"],
    matchSkills: ["python", "programming", "problem solving", "analytical thinking", "data analysis", "mathematics", "logic", "research"],
    matchInterests: ["ai and advanced computing", "computer science", "engineering"],
  },
  {
    id: "data-scientist",
    title: "Data Scientist",
    slug: "data-scientist",
    icon: "BarChart3",
    category: "AI and Advanced Computing",
    overview:
      "Data Scientists extract insights from large datasets using statistics, machine learning, and programming. They are the bridge between raw data and business decisions, building predictive models and data products that drive revenue and efficiency.",
    requiredQualifications: [
      "B.Sc/B.Tech in Statistics, Mathematics, CS, or related field",
      "M.Sc in Data Science or Analytics (preferred for senior roles)",
      "Strong statistics and probability foundation",
      "Proficiency in Python/R and SQL",
    ],
    skills: [
      "Python", "R", "SQL", "Statistics",
      "Machine Learning", "Data Visualization",
      "Pandas", "NumPy", "Tableau/Power BI", "Big Data (Spark/Hadoop)",
    ],
    certifications: [
      "Google Data Analytics Professional Certificate",
      "IBM Data Science Professional Certificate",
      "Microsoft Certified: Data Analyst Associate",
      "SAS Certified Data Scientist",
    ],
    recommendedCourseFields: [
      "AI and Advanced Computing",
      "Computer Science",
      "Sciences",
    ],
    jobOpportunities: [
      { role: "Data Scientist", sector: "Technology / Finance", demand: "Very High" },
      { role: "Data Analyst", sector: "All sectors", demand: "Very High" },
      { role: "ML Engineer", sector: "Technology", demand: "High" },
      { role: "Business Intelligence Analyst", sector: "Consulting", demand: "High" },
      { role: "Data Engineer", sector: "Technology", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior Data Scientist / Data Analyst", salaryRange: "₹5-10 LPA", description: "Clean and analyze data, build dashboards, and assist in model development." },
      { stage: "Mid (3-6 yrs)", title: "Senior Data Scientist", salaryRange: "₹12-25 LPA", description: "Own end-to-end ML projects, from problem framing to production deployment." },
      { stage: "Senior (7+ yrs)", title: "Lead Data Scientist / Principal", salaryRange: "₹28-50 LPA", description: "Lead data science teams, define data strategy, and drive analytics initiatives." },
      { stage: "Leadership", title: "Chief Data Officer / VP Analytics", salaryRange: "₹50-120+ LPA", description: "Set organization-wide data strategy and build data-driven culture." },
    ],
    salaryRange: {
      entry: "₹5-10 LPA",
      mid: "₹12-25 LPA",
      senior: "₹28-50 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "Data Scientist ranked #1 job in India for 4 consecutive years (LinkedIn)",
      "India's analytics industry expected to reach $201B by 2028 (NASSCOM)",
      "Demand for data professionals grew 45% in 2024 vs 2023",
      "Banking, healthcare, and e-commerce are the top hiring sectors",
      "Rise of 'full-stack data scientist' — combining ML, engineering, and business skills",
    ],
    matchKeywords: ["data", "data scientist", "analyst", "statistics", "analytics", "business", "researcher"],
    matchSubjects: ["mathematics", "statistics", "economics", "computer science"],
    matchSkills: ["python", "data analysis", "analytical thinking", "statistics", "sql", "problem solving", "research", "mathematics"],
    matchInterests: ["ai and advanced computing", "computer science", "business", "sciences"],
  },
  {
    id: "cybersecurity-analyst",
    title: "Cybersecurity Analyst",
    slug: "cybersecurity-analyst",
    icon: "ShieldCheck",
    category: "Cybersecurity and Cloud Technology",
    overview:
      "Cybersecurity Analysts protect organizations from digital threats by monitoring networks, investigating breaches, and implementing security measures. With cyber attacks increasing 300% in India, this is one of the fastest-growing tech careers.",
    requiredQualifications: [
      "B.Tech/B.Sc in CS, IT, or Cybersecurity (or any degree + security certifications)",
      "Industry certifications: CompTIA Security+, CEH, or OSCP",
      "Understanding of networking protocols and operating systems",
      "Programming knowledge (Python, Bash) for automation",
    ],
    skills: [
      "Network Security", "Penetration Testing", "Linux",
      "Python", "Bash", "Wireshark", "SIEM Tools",
      "Incident Response", "Cryptography", "Cloud Security",
    ],
    certifications: [
      "CompTIA Security+",
      "Certified Ethical Hacker (CEH)",
      "OSCP (Offensive Security Certified Professional)",
      "CISSP (for senior roles)",
      "CCSP (Cloud Security)",
    ],
    recommendedCourseFields: [
      "Cybersecurity and Cloud Technology",
      "Computer Science",
    ],
    jobOpportunities: [
      { role: "SOC Analyst", sector: "All sectors", demand: "Very High" },
      { role: "Penetration Tester", sector: "Consulting", demand: "High" },
      { role: "Security Engineer", sector: "Technology", demand: "High" },
      { role: "Cloud Security Specialist", sector: "Technology", demand: "Growing" },
      { role: "Digital Forensics Investigator", sector: "Law Enforcement / Legal", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior SOC Analyst / Security Analyst", salaryRange: "₹4-8 LPA", description: "Monitor security alerts, investigate incidents, and assist in vulnerability management." },
      { stage: "Mid (3-6 yrs)", title: "Senior Security Engineer / Pentester", salaryRange: "₹10-20 LPA", description: "Lead penetration tests, design security architectures, and manage incident response." },
      { stage: "Senior (7+ yrs)", title: "Security Architect / Manager", salaryRange: "₹22-40 LPA", description: "Define security strategy, manage security teams, and oversee enterprise security programs." },
      { stage: "Leadership", title: "CISO (Chief Information Security Officer)", salaryRange: "₹40-100+ LPA", description: "Lead organization-wide cybersecurity strategy and report to the board." },
    ],
    salaryRange: {
      entry: "₹4-8 LPA",
      mid: "₹10-20 LPA",
      senior: "₹22-40 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "India's cybersecurity market projected to reach $13.6B by 2028",
      "Cyber attacks on Indian organizations increased 300% in 2024",
      "DPDP Act 2023 created mandatory data protection officer roles",
      "Zero-trust architecture adoption driving demand for identity security skills",
      "Cybersecurity skills gap: 3.5M unfilled positions globally (ISC2)",
    ],
    matchKeywords: ["cyber", "security", "hacking", "ethical hacking", "network", "cloud", "devops", "analyst"],
    matchSubjects: ["computer science", "mathematics"],
    matchSkills: ["python", "problem solving", "analytical thinking", "attention to detail", "logic", "programming", "research"],
    matchInterests: ["cybersecurity and cloud technology", "computer science"],
  },
  {
    id: "robotics-engineer",
    title: "Robotics Engineer",
    slug: "robotics-engineer",
    icon: "Bot",
    category: "Robotics and Engineering",
    overview:
      "Robotics Engineers design and build autonomous machines — from industrial arms to self-driving cars, drones, and surgical robots. This interdisciplinary field combines mechanical, electrical, and software engineering to create intelligent physical systems.",
    requiredQualifications: [
      "B.Tech in Robotics, Mechatronics, or Mechanical/ECE with robotics specialization",
      "M.Tech in Robotics for R&D roles",
      "Proficiency in C/C++ and ROS (Robot Operating System)",
      "Understanding of kinematics, dynamics, and control systems",
    ],
    skills: [
      "C/C++", "Python", "ROS", "MATLAB",
      "Computer Vision", "Embedded Systems", "Control Systems",
      "CAD", "Sensor Integration", "Motion Planning",
    ],
    certifications: [
      "ROS Certification (Open Robotics)",
      "FANUC Robotics Certification",
      "ABB Robotics Training",
      "NVIDIA Jetson Certification",
    ],
    recommendedCourseFields: [
      "Robotics and Engineering",
      "Engineering",
    ],
    jobOpportunities: [
      { role: "Robotics Software Engineer", sector: "Manufacturing / Tech", demand: "High" },
      { role: "Automation Engineer", sector: "Manufacturing", demand: "Very High" },
      { role: "Autonomous Vehicle Engineer", sector: "Automotive", demand: "Growing" },
      { role: "Drone/UAV Engineer", sector: "Aerospace / Defense", demand: "Growing" },
      { role: "R&D Robotics Engineer", sector: "Research", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior Robotics Engineer", salaryRange: "₹5-10 LPA", description: "Program robot behaviors, integrate sensors, and assist in robot cell design." },
      { stage: "Mid (3-6 yrs)", title: "Senior Robotics Engineer", salaryRange: "₹12-22 LPA", description: "Lead robot system design, own subsystems, and mentor junior engineers." },
      { stage: "Senior (7+ yrs)", title: "Robotics Architect / Lead", salaryRange: "₹25-45 LPA", description: "Define robotics platform architecture, lead R&D, and drive product innovation." },
      { stage: "Leadership", title: "VP Engineering / CTO (Robotics)", salaryRange: "₹45-100+ LPA", description: "Lead robotics organizations and set technology vision for autonomous systems." },
    ],
    salaryRange: {
      entry: "₹5-10 LPA",
      mid: "₹12-22 LPA",
      senior: "₹25-45 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "Industrial robotics market in India expected to grow at 12.5% CAGR through 2028",
      "Government's 'Make in India' boosting manufacturing automation demand",
      "Autonomous vehicles investment in India: $3B+ committed by 2027",
      "Surgical robotics market growing at 20%+ annually",
      "Humanoid robots entering commercial deployment (Tesla Optimus, Figure AI)",
    ],
    matchKeywords: ["robot", "robotics", "automation", "mechanical", "engineer", "drone", "iot", "embedded"],
    matchSubjects: ["physics", "mathematics", "computer science"],
    matchSkills: ["python", "c++", "programming", "problem solving", "analytical thinking", "design", "mathematics", "logic"],
    matchInterests: ["robotics and engineering", "engineering"],
  },
  {
    id: "semiconductor-engineer",
    title: "Semiconductor Engineer",
    slug: "semiconductor-engineer",
    icon: "Cpu",
    category: "Robotics and Engineering",
    overview:
      "Semiconductor Engineers design and manufacture the chips that power everything from smartphones to AI data centers. With India's $10B semiconductor mission and global chip shortage, this is a strategically critical and rapidly growing career.",
    requiredQualifications: [
      "B.Tech in Electronics, VLSI Design, or Electrical Engineering",
      "M.Tech in VLSI/Semiconductor Design (preferred)",
      "Knowledge of digital/analog circuit design",
      "Familiarity with EDA tools (Cadence, Synopsys, Mentor)",
    ],
    skills: [
      "VLSI Design", "Verilog/VHDL", "EDA Tools (Cadence/Synopsys)",
      "Digital Signal Processing", "Analog Design", "C/C++",
      "Python (for automation)", "Semiconductor Physics", "Fabrication Processes",
    ],
    certifications: [
      "Cadence Certified",
      "Synopsys Certified",
      "IEEE Solid-State Circuits Society",
      "Mentor Graphics Certification",
    ],
    recommendedCourseFields: [
      "Robotics and Engineering",
      "Engineering",
    ],
    jobOpportunities: [
      { role: "VLSI Design Engineer", sector: "Semiconductor", demand: "Very High" },
      { role: "Verification Engineer", sector: "Semiconductor", demand: "Very High" },
      { role: "Physical Design Engineer", sector: "Semiconductor", demand: "High" },
      { role: "DFT Engineer", sector: "Semiconductor", demand: "High" },
      { role: "Process Engineer (Fab)", sector: "Manufacturing", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior Design/Verification Engineer", salaryRange: "₹6-12 LPA", description: "Design and verify digital circuits using EDA tools. Work on sub-blocks of larger chips." },
      { stage: "Mid (3-6 yrs)", title: "Senior VLSI Engineer", salaryRange: "₹14-28 LPA", description: "Own full chip blocks, lead verification strategies, and mentor juniors." },
      { stage: "Senior (7+ yrs)", title: "Architect / Lead Engineer", salaryRange: "₹30-55 LPA", description: "Define chip architecture, lead design teams, and make critical technical decisions." },
      { stage: "Leadership", title: "Director of Engineering / VP Silicon", salaryRange: "₹55-120+ LPA", description: "Lead semiconductor engineering organizations and drive product roadmaps." },
    ],
    salaryRange: {
      entry: "₹6-12 LPA",
      mid: "₹14-28 LPA",
      senior: "₹30-55 LPA",
      source: "Glassdoor, LinkedIn Salary, TeamLease (2024-2025)",
    },
    industryTrends: [
      "India's semiconductor mission: $10B PLI scheme attracting Micron, TSMC, Intel",
      "3 new fab plants approved in India (2024-2025) — creating 30,000+ jobs",
      "Global semiconductor market projected to reach $1T by 2030",
      "AI chip demand driving explosive growth in custom silicon design",
      "India expected to become 2nd largest semiconductor market by 2030",
    ],
    matchKeywords: ["semiconductor", "vlsi", "chip", "electronics", "hardware", "circuit", "embedded", "engineer"],
    matchSubjects: ["physics", "mathematics", "computer science"],
    matchSkills: ["python", "c++", "programming", "analytical thinking", "problem solving", "mathematics", "attention to detail", "logic"],
    matchInterests: ["robotics and engineering", "engineering"],
  },
  {
    id: "ev-specialist",
    title: "EV Specialist",
    slug: "ev-specialist",
    icon: "Zap",
    category: "Green Energy and Sustainability",
    overview:
      "EV (Electric Vehicle) Specialists work on the design, development, and deployment of electric vehicles and charging infrastructure. With India targeting 30% EV adoption by 2030, this career spans battery technology, power electronics, motor design, and charging systems.",
    requiredQualifications: [
      "B.Tech in Electrical/Mechanical/Automotive Engineering",
      "Specialization or PG in EV Technology / Power Electronics",
      "Knowledge of battery management systems (BMS)",
      "Understanding of power electronics and motor drives",
    ],
    skills: [
      "Battery Management Systems", "Power Electronics",
      "Motor Design", "MATLAB/Simulink", "Python",
      "EV Charging Standards", "Embedded Systems", "CAN Protocol",
      "Thermal Management", "Automotive Diagnostics",
    ],
    certifications: [
      "SAE International EV Certification",
      "ISO 26262 Functional Safety",
      "Battery Safety Certification",
      "Autodesk / Ansys EV Simulation",
    ],
    recommendedCourseFields: [
      "Green Energy and Sustainability",
      "Engineering",
    ],
    jobOpportunities: [
      { role: "EV Powertrain Engineer", sector: "Automotive", demand: "Very High" },
      { role: "Battery Engineer", sector: "Energy / Automotive", demand: "Very High" },
      { role: "BMS Engineer", sector: "Automotive", demand: "High" },
      { role: "Charging Infrastructure Engineer", sector: "Energy", demand: "Growing" },
      { role: "EV Test Engineer", sector: "Automotive", demand: "High" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior EV Engineer", salaryRange: "₹5-10 LPA", description: "Work on EV subsystems — battery packs, motor controllers, or charging modules." },
      { stage: "Mid (3-6 yrs)", title: "Senior EV Engineer", salaryRange: "₹12-22 LPA", description: "Own EV powertrain design, lead battery system development, or manage charging projects." },
      { stage: "Senior (7+ yrs)", title: "EV Platform Architect / Lead", salaryRange: "₹25-45 LPA", description: "Define EV platform architecture, lead engineering teams, and drive product strategy." },
      { stage: "Leadership", title: "VP Engineering (EV) / CTO", salaryRange: "₹45-100+ LPA", description: "Lead EV organizations and drive technology innovation in electric mobility." },
    ],
    salaryRange: {
      entry: "₹5-10 LPA",
      mid: "₹12-22 LPA",
      senior: "₹25-45 LPA",
      source: "Glassdoor, LinkedIn Salary, TeamLease (2024-2025)",
    },
    industryTrends: [
      "India EV market expected to reach $113B by 2029 (CAGR 66%)",
      "Government FAME-II scheme: ₹10,000 cr for EV adoption",
      "30% EV target by 2030 (NITI Aayog) — creating 50M+ jobs",
      "Battery manufacturing: 5 Giga-factories planned in India by 2026",
      "Tata Motors, Mahindra, Ola Electric, Ather leading EV hiring in India",
    ],
    matchKeywords: ["ev", "electric vehicle", "battery", "energy", "automotive", "sustainability", "green", "power", "engineer"],
    matchSubjects: ["physics", "mathematics", "chemistry"],
    matchSkills: ["python", "problem solving", "analytical thinking", "design", "mathematics", "attention to detail", "teamwork"],
    matchInterests: ["green energy and sustainability", "engineering"],
  },
  {
    id: "bioinformatics-analyst",
    title: "Bioinformatics Analyst",
    slug: "bioinformatics-analyst",
    icon: "Microscope",
    category: "Healthcare and Biotechnology",
    overview:
      "Bioinformatics Analysts bridge biology and computing — analyzing genomic data, modeling protein structures, and developing algorithms for drug discovery. This career sits at the intersection of life sciences and data science, driving personalized medicine and biotech innovation.",
    requiredQualifications: [
      "B.Sc/M.Sc in Bioinformatics, Biotechnology, or Computational Biology",
      "B.Tech in CS with biology electives (also accepted)",
      "Strong programming skills (Python, R)",
      "Understanding of molecular biology and genetics",
    ],
    skills: [
      "Python", "R", "Bioconductor", "BLAST",
      "Genomics", "Proteomics", "Statistics",
      "Machine Learning", "SQL", "Next-Gen Sequencing",
    ],
    certifications: [
      "EBI Bioinformatics Certification",
      "ISCB Certified",
      "Coursera Bioinformatics Specialization (Johns Hopkins)",
      "Galaxy Training Certification",
    ],
    recommendedCourseFields: [
      "Healthcare and Biotechnology",
      "Sciences",
      "AI and Advanced Computing",
    ],
    jobOpportunities: [
      { role: "Bioinformatics Scientist", sector: "Pharma / Biotech", demand: "High" },
      { role: "Computational Biologist", sector: "Research", demand: "High" },
      { role: "Genomics Analyst", sector: "Healthcare", demand: "Growing" },
      { role: "Drug Discovery Scientist", sector: "Pharma", demand: "Growing" },
      { role: "Clinical Data Analyst", sector: "Healthcare", demand: "High" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior Bioinformatics Analyst", salaryRange: "₹4-8 LPA", description: "Analyze genomic data, run pipelines, and assist in research projects." },
      { stage: "Mid (3-6 yrs)", title: "Senior Bioinformatics Scientist", salaryRange: "₹10-18 LPA", description: "Lead analysis projects, develop custom pipelines, and publish research." },
      { stage: "Senior (7+ yrs)", title: "Principal Investigator / Lead", salaryRange: "₹20-35 LPA", description: "Lead research groups, secure grants, and define bioinformatics strategy." },
      { stage: "Leadership", title: "Head of Bioinformatics / CSO", salaryRange: "₹35-80+ LPA", description: "Lead bioinformatics departments in pharma or research institutions." },
    ],
    salaryRange: {
      entry: "₹4-8 LPA",
      mid: "₹10-18 LPA",
      senior: "₹20-35 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "India's bioinformatics market growing at 14% CAGR",
      "Genome India Project sequencing 10,000 genomes — creating data analysis demand",
      "AI-powered drug discovery reducing development time by 40%",
      "Personalized medicine market in India to reach $12B by 2030",
      "CRISPR gene editing creating new bioinformatics analysis requirements",
    ],
    matchKeywords: ["bio", "bioinformatics", "biology", "genomics", "biotech", "pharma", "healthcare", "data", "analyst", "researcher"],
    matchSubjects: ["biology", "chemistry", "computer science", "mathematics"],
    matchSkills: ["python", "data analysis", "analytical thinking", "research", "statistics", "attention to detail", "problem solving", "mathematics"],
    matchInterests: ["healthcare and biotechnology", "sciences", "ai and advanced computing"],
  },
]

// ---- Prediction Engine ----------------------------------------------------

function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9 ]/g, "")
}

function fuzzyMatch(haystack: string, needle: string): boolean {
  const h = normalize(haystack)
  const n = normalize(needle)
  if (!n) return false
  if (h.includes(n) || n.includes(h)) return true
  // Partial word matching
  const hWords = h.split(" ").filter((w) => w.length > 2)
  const nWords = n.split(" ").filter((w) => w.length > 2)
  for (const hw of hWords) {
    for (const nw of nWords) {
      if (hw.includes(nw) || nw.includes(hw)) return true
    }
  }
  return false
}

/**
 * Score a single career against the student's input.
 * Weights:
 *   - Career goals match: 30%
 *   - Interests match: 25%
 *   - Skills match: 20%
 *   - Subjects match: 15%
 *   - Stream match: 10%
 */
export function predictCareer(
  career: EmergingCareer,
  input: CareerPredictionInput,
): ScoredCareer {
  let score = 0
  const reasons: string[] = []
  const TOTAL = 100

  // 1. Career goals match (30%)
  if (input.careerGoals.length > 0) {
    let goalMatches = 0
    for (const goal of input.careerGoals) {
      for (const keyword of career.matchKeywords) {
        if (fuzzyMatch(goal, keyword)) {
          goalMatches++
          break
        }
      }
      // Also check against the career title itself
      if (fuzzyMatch(goal, career.title)) {
        goalMatches++
        break
      }
    }
    const goalScore = Math.min(goalMatches / input.careerGoals.length, 1) * 30
    score += goalScore
    if (goalMatches > 0) {
      reasons.push(`Aligns with your career goal: ${input.careerGoals[0]}`)
    }
  } else {
    score += 15 // neutral if no goals specified
  }

  // 2. Interests match (25%)
  if (input.interests.length > 0) {
    let interestMatches = 0
    for (const interest of input.interests) {
      for (const matchInterest of career.matchInterests) {
        if (fuzzyMatch(interest, matchInterest)) {
          interestMatches++
          break
        }
      }
      // Also check against the career category
      if (fuzzyMatch(interest, career.category)) {
        interestMatches++
        break
      }
    }
    const interestScore = Math.min(interestMatches / Math.min(2, input.interests.length), 1) * 25
    score += interestScore
    if (interestMatches > 0) {
      reasons.push(`Matches your interest in ${career.category}`)
    }
  } else {
    score += 12
  }

  // 3. Skills match (20%)
  if (input.skills.length > 0) {
    let skillMatches = 0
    const matchedSkills: string[] = []
    for (const skill of input.skills) {
      for (const matchSkill of career.matchSkills) {
        if (fuzzyMatch(skill, matchSkill)) {
          skillMatches++
          matchedSkills.push(matchSkill)
          break
        }
      }
    }
    const skillScore = Math.min(skillMatches / Math.min(3, input.skills.length), 1) * 20
    score += skillScore
    if (matchedSkills.length > 0) {
      reasons.push(`Your skills align: ${[...new Set(matchedSkills)].slice(0, 3).join(", ")}`)
    }
  } else {
    score += 10
  }

  // 4. Subjects match (15%)
  if (input.subjects.length > 0) {
    let subjectMatches = 0
    for (const subject of input.subjects) {
      for (const matchSubject of career.matchSubjects) {
        if (fuzzyMatch(subject, matchSubject)) {
          subjectMatches++
          break
        }
      }
    }
    const subjectScore = Math.min(subjectMatches / Math.min(2, input.subjects.length), 1) * 15
    score += subjectScore
    if (subjectMatches > 0) {
      reasons.push(`Strong subject foundation: ${input.subjects.filter((s) => career.matchSubjects.some((ms) => fuzzyMatch(s, ms))).slice(0, 2).join(", ")}`)
    }
  } else {
    score += 7
  }

  // 5. Stream match (10%)
  const streamMap: Record<string, string[]> = {
    Science: ["AI Engineer", "Data Scientist", "Cybersecurity Analyst", "Robotics Engineer", "Semiconductor Engineer", "EV Specialist", "Bioinformatics Analyst"],
    Engineering: ["AI Engineer", "Robotics Engineer", "Semiconductor Engineer", "EV Specialist", "Cybersecurity Analyst"],
    Medicine: ["Bioinformatics Analyst"],
    Commerce: ["Data Scientist"],
    "Arts/Humanities": ["Data Scientist", "Cybersecurity Analyst"],
    Other: [],
  }
  const streamCareers = streamMap[input.stream] || []
  if (streamCareers.includes(career.title)) {
    score += 10
    reasons.push(`Your ${input.stream} stream is a great foundation`)
  } else {
    score += 5
  }

  const finalScore = Math.round(Math.min(score, TOTAL))
  return {
    career,
    score: finalScore,
    reasons: reasons.slice(0, 4),
  }
}

/**
 * Rank all careers and return the top N.
 */
export function predictCareers(
  input: CareerPredictionInput,
  limit = 5,
): ScoredCareer[] {
  return EMERGING_CAREERS
    .map((career) => predictCareer(career, input))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}
