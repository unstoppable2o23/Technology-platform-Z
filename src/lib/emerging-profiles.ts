/**
 * Emerging-career deep-dive profiles.
 * -----------------------------------
 * Rich enrichment data (certifications, job opportunities, 4-stage salary
 * progression with sources, industry trends) keyed by the SLUG of careers in
 * the Career library database. Careers WITHOUT a profile still work fully —
 * they display their own database record (keySkills, educationPath,
 * careerPath, avgSalary, outlook, relatedExams).
 *
 * The profiles are keyed by DB slug so they attach automatically to the
 * existing Career Library records — nothing is replaced or duplicated.
 */

export type JobOpportunity = {
  role: string
  sector: string
  demand: "High" | "Very High" | "Growing"
}

export type ProgressionStage = {
  stage: string
  title: string
  salaryRange: string
  description: string
}

export type SalaryRange = {
  entry: string
  mid: string
  senior: string
  source: string
}

export type EmergingProfile = {
  /** DB slug this profile enriches */
  slug: string
  title: string
  icon: string
  overview: string
  requiredQualifications: string[]
  skills: string[]
  certifications: string[]
  jobOpportunities: JobOpportunity[]
  careerProgression: ProgressionStage[]
  salaryRange: SalaryRange
  industryTrends: string[]
  /** Keywords that strengthen matching in the Career Predictor */
  matchKeywords?: string[]
  matchSubjects?: string[]
  matchSkills?: string[]
  matchInterests?: string[]
}

export const EMERGING_PROFILES: Record<string, EmergingProfile> = {
  // ---- Existing Career Library records, enriched ---------------------------
  "artificial-intelligence": {
    slug: "artificial-intelligence",
    title: "AI Engineer",
    icon: "Brain",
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
      "Generative AI boom — demand for LLM fine-tuning and deployment skills surged through 2024",
      "AI adoption in Indian enterprises grew rapidly (NASSCOM 2024 report)",
      "India aims to have 1 million AI professionals by 2026 (MeitY mandate)",
      "Average AI Engineer salary in India up ~22% year-over-year",
      "MLOps and AI safety emerging as specialized sub-fields with premium salaries",
    ],
    matchKeywords: ["ai", "artificial intelligence", "machine learning", "ml", "deep learning", "neural network"],
    matchSubjects: ["mathematics", "physics", "computer science", "statistics"],
    matchSkills: ["python", "programming", "problem solving", "analytical thinking", "data analysis", "mathematics", "logic", "research"],
    matchInterests: ["ai and advanced computing", "computer science", "engineering"],
  },

  "data-science": {
    slug: "data-science",
    title: "Data Scientist",
    icon: "BarChart3",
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
      "Data Scientist consistently ranked among top jobs in India (LinkedIn)",
      "India's analytics industry expected to reach $201B by 2028 (NASSCOM)",
      "Demand for data professionals grew ~45% in 2024 vs 2023",
      "Banking, healthcare, and e-commerce are the top hiring sectors",
      "Rise of 'full-stack data scientist' — combining ML, engineering, and business skills",
    ],
    matchKeywords: ["data scientist", "data science", "statistics", "analytics", "data analyst"],
    matchSubjects: ["mathematics", "statistics", "economics", "computer science"],
    matchSkills: ["python", "data analysis", "analytical thinking", "statistics", "sql", "problem solving", "research", "mathematics"],
    matchInterests: ["ai and advanced computing", "computer science", "business", "sciences"],
  },

  "cyber-security": {
    slug: "cyber-security",
    title: "Cybersecurity Analyst",
    icon: "ShieldCheck",
    overview:
      "Cybersecurity Analysts protect organizations from digital threats by monitoring networks, investigating breaches, and implementing security measures. With cyber attacks rising sharply in India, this is one of the fastest-growing tech careers.",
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
      "Cyber attacks on Indian organizations increased ~300% in 2024",
      "DPDP Act 2023 created mandatory data protection officer roles",
      "Zero-trust architecture adoption driving demand for identity security skills",
      "Cybersecurity skills gap: 3.5M unfilled positions globally (ISC2)",
    ],
    matchKeywords: ["cyber", "cybersecurity", "security", "hacking", "ethical hacking", "network security", "cloud security", "devops"],
    matchSubjects: ["computer science", "mathematics"],
    matchSkills: ["python", "problem solving", "analytical thinking", "attention to detail", "logic", "programming", "research"],
    matchInterests: ["cybersecurity and cloud technology", "computer science"],
  },

  "robotics-engineering": {
    slug: "robotics-engineering",
    title: "Robotics Engineer",
    icon: "Bot",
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
      "Industrial robotics market in India expected to grow at ~12.5% CAGR through 2028",
      "Government's 'Make in India' boosting manufacturing automation demand",
      "Autonomous vehicles investment in India: $3B+ committed by 2027",
      "Surgical robotics market growing at 20%+ annually",
      "Humanoid robots entering commercial deployment (Tesla Optimus, Figure AI)",
    ],
    matchKeywords: ["robot", "robotics", "automation", "mechatronics", "drone", "uav", "iot", "embedded systems"],
    matchSubjects: ["physics", "mathematics", "computer science"],
    matchSkills: ["python", "c++", "programming", "problem solving", "analytical thinking", "design", "mathematics", "logic"],
    matchInterests: ["robotics and engineering", "engineering"],
  },

  "bioinformatics": {
    slug: "bioinformatics",
    title: "Bioinformatics Analyst",
    icon: "Microscope",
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
      "India's bioinformatics market growing at ~14% CAGR",
      "Genome India Project sequencing 10,000 genomes — creating data analysis demand",
      "AI-powered drug discovery reducing development time by ~40%",
      "Personalized medicine market in India projected to reach $12B by 2030",
      "CRISPR gene editing creating new bioinformatics analysis requirements",
    ],
    matchKeywords: ["bioinformatics", "biology", "bio", "genomics", "biotech", "pharma", "computational biology", "biostatistics"],
    matchSubjects: ["biology", "chemistry", "computer science", "mathematics"],
    matchSkills: ["python", "data analysis", "analytical thinking", "research", "statistics", "attention to detail", "problem solving", "mathematics"],
    matchInterests: ["healthcare and biotechnology", "sciences", "ai and advanced computing"],
  },

  "cloud-computing": {
    slug: "cloud-computing",
    title: "Cloud Architect",
    icon: "CloudCog",
    overview:
      "Cloud Architects design and oversee an organization's cloud computing strategy — selecting platforms, designing scalable and secure architectures, and optimising cost. As Indian enterprises accelerate cloud adoption, architects who can combine AWS, Azure or GCP expertise with security and cost governance are among the best-paid infrastructure professionals.",
    requiredQualifications: [
      "B.Tech/B.Sc in CS, IT, or related field (or equivalent experience)",
      "5+ years in cloud/infrastructure roles before architect positions (typical)",
      "Deep knowledge of at least one major platform (AWS, Azure, GCP)",
      "Strong grasp of networking, security, and cost optimisation",
    ],
    skills: [
      "AWS / Azure / GCP", "Terraform (IaC)", "Kubernetes",
      "Networking & Security", "Cost Optimisation", "Linux",
      "Migration Strategy", "DevOps & CI/CD", "Monitoring & SRE",
    ],
    certifications: [
      "AWS Certified Solutions Architect – Professional",
      "Microsoft Azure Solutions Architect Expert",
      "Google Professional Cloud Architect",
      "HashiCorp Terraform Associate",
    ],
    jobOpportunities: [
      { role: "Cloud Architect", sector: "Technology / Consulting", demand: "Very High" },
      { role: "Cloud Engineer", sector: "Technology", demand: "Very High" },
      { role: "DevOps / SRE Lead", sector: "Technology", demand: "High" },
      { role: "Cloud Security Architect", sector: "All sectors", demand: "Growing" },
      { role: "FinOps Analyst", sector: "Enterprise", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Cloud Support / Associate Cloud Engineer", salaryRange: "₹4-8 LPA", description: "Operate cloud infrastructure, assist deployments, and earn first platform certifications." },
      { stage: "Mid (3-6 yrs)", title: "Senior Cloud Engineer / DevOps Engineer", salaryRange: "₹12-25 LPA", description: "Automate infrastructure, own production systems, and lead migrations." },
      { stage: "Senior (7+ yrs)", title: "Cloud Architect", salaryRange: "₹28-55 LPA", description: "Design multi-cloud architecture, set governance and cost strategy." },
      { stage: "Leadership", title: "Principal Architect / Head of Cloud", salaryRange: "₹55-120+ LPA", description: "Own enterprise cloud strategy and architecture standards." },
    ],
    salaryRange: {
      entry: "₹4-8 LPA",
      mid: "₹12-25 LPA",
      senior: "₹28-55 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "India public cloud services market growing >25% annually (IDC)",
      "Multi-cloud and hybrid-cloud now the default enterprise pattern",
      "FinOps (cloud cost optimisation) roles growing fastest in the cloud family",
      "AI/ML workloads driving new cloud architecture specialisations",
      "Cloud skills remain among the top-5 most requested in Indian tech job postings",
    ],
    matchKeywords: ["cloud", "aws", "azure", "devops", "infrastructure", "sre", "architect", "kubernetes"],
    matchSubjects: ["computer science", "mathematics"],
    matchSkills: ["python", "programming", "problem solving", "analytical thinking", "linux", "networking", "automation"],
    matchInterests: ["cybersecurity and cloud technology", "computer science"],
  },

  "quantum-computing-engineering": {
    slug: "quantum-computing-engineering",
    title: "Quantum Computing Specialist",
    icon: "Atom",
    overview:
      "Quantum Computing Specialists build software and algorithms that exploit quantum-mechanical phenomena — superposition and entanglement — to solve problems intractable for classical computers. India's National Quantum Mission (₹6,003 crore, 2023) is seeding a domestic ecosystem of research labs and startups.",
    requiredQualifications: [
      "B.Tech/B.Sc in Physics, CS, Mathematics, or Engineering",
      "M.Tech/MSc/PhD in Quantum Computing or Quantum Physics (typical for research roles)",
      "Strong linear algebra and probability foundations",
      "Familiarity with Qiskit, Cirq, or PennyLane frameworks",
    ],
    skills: [
      "Quantum Mechanics Basics", "Linear Algebra", "Qiskit / Cirq",
      "Python", "Algorithms", "Cryptography",
      "Quantum Error Correction", "Research & Publications",
    ],
    certifications: [
      "Qiskit Developer Certification (IBM)",
      "Microsoft Azure Quantum (learning paths)",
      "Quantum Computing specializations (edX/Coursera university programs)",
    ],
    jobOpportunities: [
      { role: "Quantum Research Scientist", sector: "R&D Labs", demand: "Growing" },
      { role: "Quantum Algorithm Engineer", sector: "Technology", demand: "Growing" },
      { role: "Quantum Applications Researcher (finance/chemistry)", sector: "Enterprise R&D", demand: "Growing" },
      { role: "Quantum Software Developer", sector: "Startups", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Research Assistant / Quantum Software Intern", salaryRange: "₹6-12 LPA", description: "Assist experiments, implement algorithms on simulators, and publish findings." },
      { stage: "Mid (3-6 yrs)", title: "Quantum Engineer / Scientist", salaryRange: "₹15-30 LPA", description: "Own research tracks or product components in a quantum team." },
      { stage: "Senior (7+ yrs)", title: "Principal Quantum Scientist", salaryRange: "₹35-70 LPA", description: "Lead research groups and define technical direction." },
      { stage: "Leadership", title: "Head of Quantum Research", salaryRange: "₹70-150+ LPA", description: "Set strategy for national labs or quantum startups." },
    ],
    salaryRange: {
      entry: "₹6-12 LPA",
      mid: "₹15-30 LPA",
      senior: "₹35-70 LPA",
      source: "Glassdoor, LinkedIn Salary, industry reports (2024-2025)",
    },
    industryTrends: [
      "India's National Quantum Mission: ₹6,003 crore over 8 years (2023)",
      "Global quantum computing investment exceeded $40B across national programs",
      "Post-quantum cryptography standards published by NIST (2024)",
      "Quantum-hybrid cloud offerings from IBM, AWS Braket, and Azure Quantum",
      "Talent pool remains tiny globally — strong research profiles command premium pay",
    ],
    matchKeywords: ["quantum", "quantum computing", "quantum physics", "quantum algorithms", "cryptography"],
    matchSubjects: ["physics", "mathematics", "computer science"],
    matchSkills: ["python", "mathematics", "research", "analytical thinking", "problem solving", "logic"],
    matchInterests: ["ai and advanced computing", "sciences", "engineering"],
  },

  // ---- New careers (added alongside the existing library) ------------------
  "semiconductor-engineer": {
    slug: "semiconductor-engineer",
    title: "Semiconductor Engineer",
    icon: "Cpu",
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
      "New fab plants approved in India (2024-2025) — creating 30,000+ jobs",
      "Global semiconductor market projected to reach $1T by 2030",
      "AI chip demand driving explosive growth in custom silicon design",
      "India expected to become one of the largest semiconductor markets by 2030",
    ],
    matchKeywords: ["semiconductor", "vlsi", "chip design", "electronics", "hardware", "circuit design", "embedded"],
    matchSubjects: ["physics", "mathematics", "computer science"],
    matchSkills: ["python", "c++", "programming", "analytical thinking", "problem solving", "mathematics", "attention to detail", "logic"],
    matchInterests: ["robotics and engineering", "engineering"],
  },

  "electric-vehicle-technology-specialist": {
    slug: "electric-vehicle-technology-specialist",
    title: "EV Technology Specialist",
    icon: "Zap",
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
      "India EV market expected to reach $113B by 2029 (CAGR ~66%)",
      "Government FAME-II scheme: ₹10,000 cr for EV adoption",
      "30% EV target by 2030 (NITI Aayog) — creating 50M+ jobs across the value chain",
      "Battery manufacturing: multiple Giga-factories planned in India by 2026-27",
      "Tata Motors, Mahindra, Ola Electric, Ather leading EV hiring in India",
    ],
    matchKeywords: ["ev", "electric vehicle", "battery technology", "automotive", "e mobility", "charging infrastructure", "powertrain"],
    matchSubjects: ["physics", "mathematics", "chemistry"],
    matchSkills: ["python", "problem solving", "analytical thinking", "design", "mathematics", "attention to detail", "teamwork"],
    matchInterests: ["green energy and sustainability", "engineering", "robotics and engineering"],
  },

  "machine-learning-engineer": {
    slug: "machine-learning-engineer",
    title: "Machine Learning Engineer (MLOps)",
    icon: "Workflow",
    overview:
      "Machine Learning Engineers sit between data science and software engineering — they take models from notebooks to reliable production systems. The MLOps variant focuses on pipelines, deployment, monitoring, and scaling, making them the backbone of every serious AI product team.",
    requiredQualifications: [
      "B.Tech/B.Sc in CS, IT, or related field",
      "Strong Python + software engineering fundamentals (testing, versioning, CI/CD)",
      "Working knowledge of ML frameworks and model serving",
      "M.Sc/M.Tech (preferred) for research-adjacent teams",
    ],
    skills: [
      "Python", "PyTorch / TensorFlow", "Model Serving (TorchServe, TF Serving)",
      "Docker & Kubernetes", "MLflow / Weights & Biases", "Feature Stores",
      "SQL & Data Pipelines", "CI/CD for ML", "Cloud (AWS SageMaker / GCP Vertex)",
    ],
    certifications: [
      "AWS Certified Machine Learning – Specialty",
      "Google Professional ML Engineer",
      "Docker / Kubernetes certifications (CKA)",
      "MLflow / MLOps specializations",
    ],
    jobOpportunities: [
      { role: "ML Engineer", sector: "Technology", demand: "Very High" },
      { role: "MLOps Engineer", sector: "Technology / Finance", demand: "Very High" },
      { role: "LLM / GenAI Ops Engineer", sector: "AI startups", demand: "Growing" },
      { role: "Applied Scientist", sector: "Product companies", demand: "High" },
      { role: "Data Platform Engineer", sector: "Enterprise", demand: "High" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Junior ML Engineer", salaryRange: "₹6-12 LPA", description: "Build features, train baseline models, and own small services end-to-end." },
      { stage: "Mid (3-6 yrs)", title: "ML Engineer / MLOps Engineer", salaryRange: "₹15-30 LPA", description: "Own training pipelines, deployment, and monitoring for production models." },
      { stage: "Senior (7+ yrs)", title: "Senior / Staff ML Engineer", salaryRange: "₹35-65 LPA", description: "Design ML platforms, set standards, and lead cross-team initiatives." },
      { stage: "Leadership", title: "Principal Engineer / Head of ML Platform", salaryRange: "₹60-140+ LPA", description: "Own the ML platform strategy for the organisation." },
    ],
    salaryRange: {
      entry: "₹6-12 LPA",
      mid: "₹15-30 LPA",
      senior: "₹35-65 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "MLOps among the fastest-growing job titles in Indian tech hiring",
      "LLM deployment skills command a significant salary premium",
      "AI platform teams now standard at large Indian product companies",
      "Model monitoring & governance demanded by regulators (DPDP Act, EU AI Act)",
      "Hybrid data-science + software-engineering profiles are the most recruited",
    ],
    matchKeywords: ["machine learning", "ml", "mlops", "ai", "ml deployment", "model deployment"],
    matchSubjects: ["mathematics", "statistics", "computer science"],
    matchSkills: ["python", "programming", "problem solving", "analytical thinking", "data analysis", "automation", "logic"],
    matchInterests: ["ai and advanced computing", "computer science", "cybersecurity and cloud technology"],
  },

  "generative-ai-specialist": {
    slug: "generative-ai-specialist",
    title: "Generative AI Specialist",
    icon: "Sparkles",
    overview:
      "Generative AI Specialists build applications on top of large language models and diffusion models — prompt systems, RAG pipelines, fine-tuning, evaluation, and agentic workflows. It is the fastest-emerging role in the AI family, with demand spanning startups and large enterprises.",
    requiredQualifications: [
      "B.Tech/B.Sc in CS or related field (or equivalent practical portfolio)",
      "Strong Python and applied NLP skills",
      "Hands-on experience with LLM APIs and frameworks (LangChain, LlamaIndex)",
      "Understanding of evaluation, safety, and cost control for LLM systems",
    ],
    skills: [
      "Prompt Engineering", "RAG (Retrieval-Augmented Generation)",
      "LangChain / LlamaIndex", "Vector Databases", "Fine-tuning (LoRA)",
      "Python", "LLM Evaluation", "AI Safety & Guardrails", "Cloud AI Services",
    ],
    certifications: [
      "NVIDIA Generative AI Professional Certification",
      "Google Cloud Generative AI Leader / Engineer credentials",
      "Microsoft Azure AI Engineer Associate",
      "DeepLearning.AI Generative AI specializations",
    ],
    jobOpportunities: [
      { role: "GenAI Engineer", sector: "AI startups / Technology", demand: "Very High" },
      { role: "Prompt Engineer / LLM Ops", sector: "Product companies", demand: "High" },
      { role: "AI Product Engineer", sector: "SaaS", demand: "High" },
      { role: "Conversational AI Designer", sector: "Enterprise IT", demand: "Growing" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "GenAI / LLM Engineer (Junior)", salaryRange: "₹6-14 LPA", description: "Build LLM-powered features, integrate APIs, and run evaluations." },
      { stage: "Mid (3-6 yrs)", title: "Senior GenAI Engineer", salaryRange: "₹18-35 LPA", description: "Own RAG systems, fine-tuning pipelines, and production LLM reliability." },
      { stage: "Senior (7+ yrs)", title: "Lead AI Engineer / AI Architect", salaryRange: "₹40-70 LPA", description: "Define the GenAI platform and evaluation strategy for the organisation." },
      { stage: "Leadership", title: "Head of AI Products", salaryRange: "₹70-150+ LPA", description: "Drive the AI product roadmap and adoption strategy." },
    ],
    salaryRange: {
      entry: "₹6-14 LPA",
      mid: "₹18-35 LPA",
      senior: "₹40-70 LPA",
      source: "Glassdoor, LinkedIn Salary, AmbitionBox (2024-2025)",
    },
    industryTrends: [
      "Enterprise GenAI pilots moved to production across BFSI, IT services and e-commerce",
      "Prompt engineering evolved into full LLM-ops discipline (evaluation, cost, safety)",
      "India among the top countries in AI-skill adoption (LinkedIn/AI Index reports)",
      "RAG and domain fine-tuning now standard GenAI interview topics",
      "Agentic AI workflows emerging as the next hiring wave",
    ],
    matchKeywords: ["generative", "genai", "llm", "prompt", "ai", "artificial intelligence", "chatbot", "language model"],
    matchSubjects: ["computer science", "mathematics", "english"],
    matchSkills: ["python", "programming", "creativity", "problem solving", "writing", "analytical thinking", "research"],
    matchInterests: ["ai and advanced computing", "computer science", "creative technology and digital media"],
  },

  "green-hydrogen-energy-storage-specialist": {
    slug: "green-hydrogen-energy-storage-specialist",
    title: "Green Hydrogen & Energy Storage Specialist",
    icon: "Wind",
    overview:
      "Green Hydrogen & Energy Storage Specialists design and operate the systems that make renewable energy reliable — electrolysers, hydrogen storage, fuel cells, and grid-scale batteries. India's National Green Hydrogen Mission (₹19,744 crore) aims to make the country a global hydrogen hub, creating demand across energy, industry, and mobility.",
    requiredQualifications: [
      "B.Tech in Chemical / Electrical / Mechanical / Energy Engineering",
      "M.Tech or PG specialisation in Energy Systems / Hydrogen / Battery Technology (preferred for R&D)",
      "Thermodynamics and electrochemistry fundamentals",
      "Familiarity with process simulation and energy modelling tools",
    ],
    skills: [
      "Electrolyser Technologies", "Fuel Cells", "Thermodynamics",
      "Energy Modelling", "Battery Systems", "Process Simulation",
      "MATLAB / Python", "Grid Integration", "Safety & Standards",
    ],
    certifications: [
      "Certified Energy Manager (BEE, India)",
      "Hydrogen safety training programs (IEA / industry bodies)",
      "Energy storage professional certifications (IIT / NPTEL programs)",
      "ISO 50001 Energy Management awareness",
    ],
    jobOpportunities: [
      { role: "Green Hydrogen Process Engineer", sector: "Energy / Heavy Industry", demand: "Growing" },
      { role: "Energy Storage (BESS) Engineer", sector: "Renewables / Utilities", demand: "Very High" },
      { role: "Fuel Cell Engineer", sector: "Mobility / Defence", demand: "Growing" },
      { role: "Energy Systems Analyst", sector: "Consulting / Policy", demand: "High" },
      { role: "Sustainability Engineer", sector: "Manufacturing", demand: "High" },
    ],
    careerProgression: [
      { stage: "Entry (0-2 yrs)", title: "Graduate Energy Engineer", salaryRange: "₹4-8 LPA", description: "Support plant design, simulations, and pilot projects under senior engineers." },
      { stage: "Mid (3-6 yrs)", title: "Energy Storage / Hydrogen Engineer", salaryRange: "₹9-18 LPA", description: "Own subsystems — electrolyser trains, BESS deployments, or fuel-cell integration." },
      { stage: "Senior (7+ yrs)", title: "Lead Energy Systems Engineer", salaryRange: "₹20-40 LPA", description: "Lead project engineering, techno-economic analysis, and vendor strategy." },
      { stage: "Leadership", title: "Head of Energy Storage / Hydrogen", salaryRange: "₹40-90+ LPA", description: "Set the technology roadmap for energy storage and hydrogen businesses." },
    ],
    salaryRange: {
      entry: "₹4-8 LPA",
      mid: "₹9-18 LPA",
      senior: "₹20-40 LPA",
      source: "Glassdoor, LinkedIn Salary, TeamLease (2024-2025)",
    },
    industryTrends: [
      "National Green Hydrogen Mission: ₹19,744 crore outlay, 5 MMT/year target by 2030",
      "Green hydrogen could create 6 lakh+ jobs in India by 2030 (MNRE estimates)",
      "Battery Energy Storage Systems (BESS) tenders crossed multiple GWh in India (2024)",
      "PLI schemes for advanced chemistry cell manufacturing",
      "Global energy-transition investment exceeded $1.7T (IEA, 2023)",
    ],
    matchKeywords: ["hydrogen", "energy", "storage", "battery", "renewable", "solar", "wind", "sustainability", "climate", "green"],
    matchSubjects: ["physics", "chemistry", "mathematics"],
    matchSkills: ["python", "analytical thinking", "problem solving", "research", "mathematics", "attention to detail"],
    matchInterests: ["green energy and sustainability", "engineering", "sciences"],
  },
}

/** Slugs that have a rich deep-dive profile. */
export const PROFILED_SLUGS = Object.keys(EMERGING_PROFILES)
