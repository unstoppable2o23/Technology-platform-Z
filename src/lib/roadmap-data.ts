/**
 * Roadmap data — shared between the career path engine and the Learning
 * Roadmap view. Extracted here so the view can import it without pulling
 * the full engine (which needs DbCareer types).
 */

export const ROADMAP_TEMPLATES: Record<string, { stage: string; description: string; skills: string[] }[]> = {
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

export const SPECIALIZATION_SUGGESTIONS: Record<string, string[]> = {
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

/** Career field id → [label, short label] for display */
export const CAREER_FIELD_LABELS: Record<string, string[]> = {
  healthcare: ["Healthcare & Medicine", "Healthcare"],
  engineering: ["Engineering", "Engineering"],
  "ai-tech": ["Artificial Intelligence & Technology", "AI & Tech"],
  finance: ["Finance & Banking", "Finance"],
  business: ["Business & Management", "Business"],
  research: ["Research & Development", "Research"],
  government: ["Government & Public Services", "Government"],
  law: ["Law & Legal Services", "Law"],
  education: ["Education & Teaching", "Education"],
  agriculture: ["Agriculture & Food Technology", "Agriculture"],
  design: ["Design & Creative Industries", "Design"],
  media: ["Media & Communication", "Media"],
  psychology: ["Psychology & Counselling", "Psychology"],
  environment: ["Environment & Sustainability", "Environment"],
  entrepreneurship: ["Entrepreneurship & Startups", "Entrepreneurship"],
  hospitality: ["Hospitality & Tourism", "Hospitality"],
  aviation: ["Aviation", "Aviation"],
}
