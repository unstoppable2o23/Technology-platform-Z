/**
 * New emerging & future careers — ADDED ALONGSIDE the existing 144-career
 * Career Library (nothing is replaced). These records follow the exact same
 * shape as the existing library so they flow through the Career Library,
 * Future Career Predictor, Course↔Career mapping and dashboards
 * automatically.
 */

export type EmergingCareerRecord = {
  name: string
  slug: string
  category: string
  icon: string
  summary: string
  description: string
  workNature: string
  keySkills: string[]
  educationPath: string[]
  careerPath: { stage: string; role: string; description: string; salary?: string }[]
  avgSalary: string
  outlook: string
  relatedFields: string[]
  relatedExams: string[]
  pros: string[]
  cons: string[]
}

export const EMERGING_CAREER_ADDITIONS: EmergingCareerRecord[] = [
  {
    name: "Semiconductor Engineer",
    slug: "semiconductor-engineer",
    category: "Engineering & Technology",
    icon: "Cpu",
    summary:
      "Design, verify and manufacture the chips powering everything from smartphones to AI data centres — a strategically critical career boosted by India's $10B semiconductor mission.",
    description:
      "Semiconductor Engineers work on VLSI design, verification, physical design and fabrication of integrated circuits. The role spans RTL coding in Verilog/VHDL, working with EDA tools from Cadence and Synopsys, and taking designs from architecture to silicon. India's semiconductor mission (with fabs from Micron, Tata and partners approved in 2024-25) plus global AI-chip demand make this one of the fastest-growing hardware careers.",
    workNature:
      "Design and simulation work at EDA workstations; verification coding; cross-team reviews with architecture, DFT and physical-design teams; tight tape-out deadlines.",
    keySkills: [
      "VLSI Design", "Verilog / VHDL", "Digital & Analog Circuit Design",
      "EDA Tools (Cadence / Synopsys / Mentor)", "SystemVerilog & UVM (verification)",
      "Python (automation)", "C/C++", "Semiconductor Physics", "Signal Processing", "DFT Concepts",
    ],
    educationPath: [
      "10+2 with PCM (Physics, Chemistry, Mathematics)",
      "B.Tech in Electronics / Electrical / VLSI Design",
      "M.Tech in VLSI / Microelectronics (preferred for design roles)",
      "Hands-on projects with FPGA / open-source EDA tools",
      "Entry into design, verification or physical-design engineering roles",
    ],
    careerPath: [
      {
        stage: "Entry",
        role: "Junior Design / Verification Engineer",
        description: "Design and verify digital sub-blocks using EDA tools under senior guidance.",
        salary: "₹6-12 LPA",
      },
      {
        stage: "Mid",
        role: "Senior VLSI Engineer",
        description: "Own full chip blocks, lead verification strategy, mentor juniors.",
        salary: "₹14-28 LPA",
      },
      {
        stage: "Senior",
        role: "Architect / Lead Engineer",
        description: "Define chip architecture and lead design teams.",
        salary: "₹30-55 LPA",
      },
      {
        stage: "Leadership",
        role: "Director / VP of Silicon Engineering",
        description: "Lead semiconductor engineering organisations and product roadmaps.",
        salary: "₹55-120+ LPA",
      },
    ],
    avgSalary: "₹6-12 LPA entry; ₹14-28 LPA mid; ₹30-55 LPA senior (Glassdoor, LinkedIn, TeamLease 2024-25)",
    outlook:
      "Very high demand. India's $10B semiconductor mission, new fabs and global AI-chip growth are creating tens of thousands of roles; VLSI verification engineers are among the most hired.",
    relatedFields: ["Engineering", "Robotics and Engineering", "Computer Science", "Sciences"],
    relatedExams: ["GATE (EC/EE)", "JEE Main / Advanced", "CUET (for B.Sc pathways)"],
    pros: [
      "Strategically supported by national policy and massive investment",
      "Deep, durable technical skill set with global mobility",
      "AI-chip boom creating premium salaries",
    ],
    cons: [
      "M.Tech often expected for core design roles",
      "Fewer roles than software engineering; concentrated in tech hubs",
      "Long learning curve with specialised tools",
    ],
  },
  {
    name: "Electric Vehicle Technology Specialist",
    slug: "electric-vehicle-technology-specialist",
    category: "Engineering & Technology",
    icon: "Zap",
    summary:
      "Design EV powertrains, battery systems and charging infrastructure for India's 30%-by-2030 electric mobility target.",
    description:
      "EV Technology Specialists work across the electric-vehicle value chain — battery packs and BMS, power electronics, motor design, charging systems and vehicle integration. With India's EV market projected in the ~$113B range by 2029 and companies like Tata Motors, Mahindra, Ola Electric and Ather scaling rapidly, the career spans automotive, energy and infrastructure sectors.",
    workNature:
      "Simulation-heavy engineering (MATLAB/Simulink), battery lab testing, CAN-bus diagnostics, plant visits, standards compliance and supplier coordination.",
    keySkills: [
      "Battery Management Systems (BMS)", "Power Electronics", "Motor Design & Control",
      "MATLAB / Simulink", "CAN Protocol", "Embedded Systems", "Thermal Management",
      "EV Charging Standards (CCS2 / Bharat)", "Python", "Vehicle Diagnostics",
    ],
    educationPath: [
      "10+2 with PCM",
      "B.Tech in Electrical / Mechanical / Automotive Engineering",
      "Specialisation or PG in EV Technology / Power Electronics",
      "Industry certifications (SAE EV, ISO 26262 functional safety)",
      "EV powertrain, battery or charging-infrastructure engineering roles",
    ],
    careerPath: [
      {
        stage: "Entry",
        role: "Junior EV Engineer",
        description: "Work on EV subsystems — battery packs, motor controllers or charging modules.",
        salary: "₹5-10 LPA",
      },
      {
        stage: "Mid",
        role: "Senior EV Engineer",
        description: "Own powertrain design, lead battery system development or charging projects.",
        salary: "₹12-22 LPA",
      },
      {
        stage: "Senior",
        role: "EV Platform Architect / Lead",
        description: "Define EV platform architecture and drive product strategy.",
        salary: "₹25-45 LPA",
      },
      {
        stage: "Leadership",
        role: "VP Engineering (EV) / CTO",
        description: "Lead EV organisations and electric-mobility technology strategy.",
        salary: "₹45-100+ LPA",
      },
    ],
    avgSalary: "₹5-10 LPA entry; ₹12-22 LPA mid; ₹25-45 LPA senior (Glassdoor, LinkedIn, TeamLease 2024-25)",
    outlook:
      "Very high demand. India targets 30% EV penetration by 2030 (NITI Aayog); giga-factories and charging networks are creating engineering jobs across automotive, energy and mobility sectors.",
    relatedFields: ["Engineering", "Green Energy and Sustainability", "Robotics and Engineering"],
    relatedExams: ["JEE Main / Advanced", "GATE (EE/ME)", "State CETs"],
    pros: [
      "Riding a structural, policy-backed growth wave",
      "Interdisciplinary skills transfer well to energy and robotics",
      "Strong startup and OEM hiring pipeline",
    ],
    cons: [
      "Industry still maturing — some roles concentrated in specific cities",
      "Requires continuous learning as battery chemistries evolve",
      "Field/lab work can be demanding near launch cycles",
    ],
  },
  {
    name: "Machine Learning Engineer",
    slug: "machine-learning-engineer",
    category: "IT & Software",
    icon: "Workflow",
    summary:
      "Take ML models from notebooks to reliable production systems — pipelines, deployment, monitoring and MLOps at scale.",
    description:
      "Machine Learning Engineers combine data science with software engineering: they build training pipelines, deploy and serve models, automate CI/CD for ML, and monitor models in production. The MLOps flavour focuses on reliability, reproducibility and cost — making them the backbone of every serious AI product team and one of the most recruited roles in Indian tech.",
    workNature:
      "Coding-heavy: Python services, pipeline orchestration, Docker/Kubernetes deployments, dashboards for model health, on-call for ML incidents.",
    keySkills: [
      "Python", "PyTorch / TensorFlow", "Model Serving (TorchServe, TF Serving)",
      "Docker & Kubernetes", "MLflow / Weights & Biases", "SQL & Data Pipelines",
      "CI/CD for ML", "Cloud ML Platforms (SageMaker / Vertex)", "Feature Engineering",
    ],
    educationPath: [
      "10+2 with PCM (recommended)",
      "B.Tech / B.Sc in Computer Science or related field",
      "Strong software engineering fundamentals + ML projects/internships",
      "M.Tech / M.Sc (preferred for research-adjacent teams)",
      "ML Engineer → Senior → Staff / MLOps architect track",
    ],
    careerPath: [
      {
        stage: "Entry",
        role: "Junior ML Engineer",
        description: "Build features, train baseline models and own small services end-to-end.",
        salary: "₹6-12 LPA",
      },
      {
        stage: "Mid",
        role: "ML Engineer / MLOps Engineer",
        description: "Own training pipelines, deployment and monitoring for production models.",
        salary: "₹15-30 LPA",
      },
      {
        stage: "Senior",
        role: "Senior / Staff ML Engineer",
        description: "Design ML platforms, set standards and lead cross-team initiatives.",
        salary: "₹35-65 LPA",
      },
      {
        stage: "Leadership",
        role: "Principal Engineer / Head of ML Platform",
        description: "Own ML platform strategy for the organisation.",
        salary: "₹60-140+ LPA",
      },
    ],
    avgSalary: "₹6-12 LPA entry; ₹15-30 LPA mid; ₹35-65 LPA senior (Glassdoor, LinkedIn, AmbitionBox 2024-25)",
    outlook:
      "Among the fastest-growing job titles in Indian tech. Enterprise AI adoption, LLM deployment and regulatory model-governance requirements keep demand ahead of supply.",
    relatedFields: ["Computer Science", "AI and Advanced Computing", "Data Science", "Cybersecurity and Cloud Technology"],
    relatedExams: ["JEE Main / Advanced", "GATE (CS/DA)", "University-specific entrance tests"],
    pros: [
      "Top-of-market compensation and remote flexibility",
      "Skills transfer across every industry",
      "Clear progression into architecture and leadership",
    ],
    cons: [
      "High bar on software engineering + math fundamentals",
      "Production on-call and incident pressure",
      "Fast-moving tooling requires constant upskilling",
    ],
  },
  {
    name: "Generative AI Specialist",
    slug: "generative-ai-specialist",
    category: "IT & Software",
    icon: "Sparkles",
    summary:
      "Build applications on large language and diffusion models — prompt systems, RAG pipelines, fine-tuning, evaluation and agentic workflows.",
    description:
      "Generative AI Specialists design and ship LLM-powered products: retrieval-augmented generation (RAG), prompt engineering, LoRA fine-tuning, vector databases, guardrails and evaluation harnesses. It is the fastest-emerging role in the AI family, in demand at startups, IT services and large enterprises moving pilots to production.",
    workNature:
      "Prototype-to-production cycles: prompt and pipeline experiments, evaluation runs, integration with product teams, cost/latency tuning, safety reviews.",
    keySkills: [
      "Prompt Engineering", "RAG (Retrieval-Augmented Generation)", "LangChain / LlamaIndex",
      "Vector Databases (pgvector, Pinecone)", "Fine-tuning (LoRA / PEFT)", "Python",
      "LLM Evaluation & Metrics", "AI Safety / Guardrails", "Cloud AI Services",
    ],
    educationPath: [
      "10+2 with PCM or strong math/logic",
      "B.Tech / B.Sc in CS or related field (or equivalent practical portfolio)",
      "Hands-on GenAI projects and open-source contributions",
      "Vendor certifications (NVIDIA, Google Cloud, Microsoft Azure, DeepLearning.AI)",
      "GenAI Engineer → Senior → Lead AI Engineer track",
    ],
    careerPath: [
      {
        stage: "Entry",
        role: "GenAI / LLM Engineer (Junior)",
        description: "Build LLM-powered features, integrate APIs and run evaluations.",
        salary: "₹6-14 LPA",
      },
      {
        stage: "Mid",
        role: "Senior GenAI Engineer",
        description: "Own RAG systems, fine-tuning pipelines and production LLM reliability.",
        salary: "₹18-35 LPA",
      },
      {
        stage: "Senior",
        role: "Lead AI Engineer / AI Architect",
        description: "Define the GenAI platform and evaluation strategy for the organisation.",
        salary: "₹40-70 LPA",
      },
      {
        stage: "Leadership",
        role: "Head of AI Products",
        description: "Drive the AI product roadmap and adoption strategy.",
        salary: "₹70-150+ LPA",
      },
    ],
    avgSalary: "₹6-14 LPA entry; ₹18-35 LPA mid; ₹40-70 LPA senior (Glassdoor, LinkedIn, AmbitionBox 2024-25)",
    outlook:
      "Explosive demand as enterprises move GenAI pilots to production across BFSI, IT services, e-commerce and SaaS; evaluation and LLM-ops skills command a premium.",
    relatedFields: ["AI and Advanced Computing", "Computer Science", "Creative Technology and Digital Media"],
    relatedExams: ["JEE Main / Advanced", "GATE (CS/DA)", "CUET"],
    pros: [
      "Highest salary premium among emerging AI roles",
      "Portfolios and open-source work can outweigh formal credentials",
      "Direct line into product and research leadership",
    ],
    cons: [
      "Rapidly shifting tooling and techniques",
      "Evaluation and safety responsibilities add pressure",
      "Role expectations vary widely across companies",
    ],
  },
  {
    name: "Green Hydrogen & Energy Storage Specialist",
    slug: "green-hydrogen-energy-storage-specialist",
    category: "Engineering & Technology",
    icon: "Wind",
    summary:
      "Design electrolysers, fuel cells and grid-scale battery systems powering the energy transition under India's National Green Hydrogen Mission.",
    description:
      "Green Hydrogen & Energy Storage Specialists work on the systems that make renewable energy reliable: electrolysers that produce green hydrogen, storage and transport of hydrogen, fuel cells, and grid-scale battery energy storage systems (BESS). India's National Green Hydrogen Mission (₹19,744 crore) targets 5 MMT annual production by 2030 and could create 6 lakh+ jobs.",
    workNature:
      "Process simulation and plant design, techno-economic modelling, pilot-project testing, safety and standards work, coordination with utilities and EPC contractors.",
    keySkills: [
      "Electrolyser Technologies", "Fuel Cells", "Thermodynamics", "Electrochemistry basics",
      "Battery Energy Storage (BESS)", "Energy Modelling", "MATLAB / Python",
      "Grid Integration", "Techno-economic Analysis", "Safety & Standards (ISO 22734)",
    ],
    educationPath: [
      "10+2 with PCM",
      "B.Tech in Chemical / Electrical / Mechanical / Energy Engineering",
      "M.Tech or PG in Energy Systems / Hydrogen / Battery Technology (for R&D roles)",
      "Certifications (BEE Energy Manager, NPTEL energy storage programs)",
      "Process / storage engineering roles across energy and industry",
    ],
    careerPath: [
      {
        stage: "Entry",
        role: "Graduate Energy Engineer",
        description: "Support plant design, simulations and pilot projects under senior engineers.",
        salary: "₹4-8 LPA",
      },
      {
        stage: "Mid",
        role: "Energy Storage / Hydrogen Engineer",
        description: "Own subsystems — electrolyser trains, BESS deployments or fuel-cell integration.",
        salary: "₹9-18 LPA",
      },
      {
        stage: "Senior",
        role: "Lead Energy Systems Engineer",
        description: "Lead project engineering, techno-economic analysis and vendor strategy.",
        salary: "₹20-40 LPA",
      },
      {
        stage: "Leadership",
        role: "Head of Energy Storage / Hydrogen",
        description: "Set technology roadmap for energy storage and hydrogen businesses.",
        salary: "₹40-90+ LPA",
      },
    ],
    avgSalary: "₹4-8 LPA entry; ₹9-18 LPA mid; ₹20-40 LPA senior (Glassdoor, LinkedIn, TeamLease 2024-25)",
    outlook:
      "Growing rapidly. National Green Hydrogen Mission (₹19,744 crore), multi-GWh BESS tenders and PLI schemes for advanced chemistry cells are building a large domestic project pipeline.",
    relatedFields: ["Green Energy and Sustainability", "Engineering", "Sciences"],
    relatedExams: ["JEE Main / Advanced", "GATE (CH/EE/ME)", "State CETs"],
    pros: [
      "Mission-scale policy support and investment",
      "Meaningful climate-impact work",
      "Skills transfer across renewables, utilities and industry",
    ],
    cons: [
      "Projects are capital-intensive — hiring follows policy cycles",
      "Many roles at industrial sites rather than metros",
      "Nascent domestic market for pure-hydrogen specialisations",
    ],
  },
]
