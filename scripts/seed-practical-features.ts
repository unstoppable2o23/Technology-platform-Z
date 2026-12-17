/**
 * Seed interview questions and external resources.
 * Run with: npx tsx scripts/seed-practical-features.ts
 */
import { db } from "../src/lib/db"

const INTERVIEW_QUESTIONS = [
  // ---- Medical & Healthcare ----
  { category: "medical", questionType: "technical", question: "Explain the difference between type I and type II diabetes.", sampleAnswer: "Type I diabetes is an autoimmune condition where the pancreas produces little to no insulin. Type II diabetes is characterized by insulin resistance and relative insulin deficiency. Type I usually presents in childhood, while Type II is more common in adults and associated with lifestyle factors.", tips: '["Mention autoimmune nature","Distinguish insulin production vs resistance","Note age of onset"]', difficulty: "intermediate" },
  { category: "medical", questionType: "technical", question: "What are the cardinal signs of inflammation?", sampleAnswer: "The five cardinal signs are rubor (redness), calor (heat), tumor (swelling), dolor (pain), and functio laesa (loss of function). These result from increased blood flow and vascular permeability during the inflammatory response.", tips: '["List all five signs","Explain the underlying mechanism","Use Latin terms"]', difficulty: "beginner" },
  { category: "medical", questionType: "hr", question: "Why did you choose medicine as a career?", sampleAnswer: "I chose medicine because it combines my interest in science with a direct ability to help people. During my volunteering at a local hospital, I saw how physicians combine knowledge with compassion to make a real difference, which motivated me to pursue this path.", tips: '["Share a personal story","Connect science + service","Be genuine"]', difficulty: "beginner" },
  { category: "medical", questionType: "subject-specific", question: "Describe the blood flow through the heart.", sampleAnswer: "Deoxygenated blood enters the right atrium via the superior and inferior vena cava, flows through the tricuspid valve to the right ventricle, then through the pulmonary valve to the lungs. Oxygenated blood returns via pulmonary veins to the left atrium, through the mitral valve to the left ventricle, and out through the aortic valve to the aorta.", tips: '["Trace the path step by step","Name all valves","Distinguish right vs left side"]', difficulty: "intermediate" },

  // ---- Engineering ----
  { category: "engineering", questionType: "technical", question: "Explain the difference between stress and strain.", sampleAnswer: "Stress is the internal force per unit area within a material (measured in Pascals), while strain is the deformation or change in dimension relative to the original dimension (dimensionless). Stress causes strain, and their relationship is defined by Young's modulus.", tips: '["Define both terms clearly","Mention units","Introduce Young\'s modulus"]', difficulty: "intermediate" },
  { category: "engineering", questionType: "technical", question: "What is the difference between a compiler and an interpreter?", sampleAnswer: "A compiler translates the entire source code into machine code before execution, producing an executable file. An interpreter executes code line by line without producing a separate executable. Compilers are faster at runtime but slower to compile; interpreters are slower at runtime but allow immediate execution.", tips: '["Contrast translation approach","Mention speed trade-offs","Give examples"]', difficulty: "beginner" },
  { category: "engineering", questionType: "hr", question: "Describe a challenging engineering problem you solved.", sampleAnswer: "During my final year project, our team faced a persistent overheating issue in a motor circuit. I systematically isolated the problem by testing each component, identified a faulty heat sink design, and proposed a revised cooling solution that reduced operating temperature by 15°C.", tips: '["Use STAR format","Show analytical thinking","Quantify results"]', difficulty: "intermediate" },

  // ---- Commerce & Finance ----
  { category: "commerce", questionType: "technical", question: "What is the difference between debit and credit in accounting?", sampleAnswer: "In double-entry bookkeeping, debit is an entry on the left side of an account and credit is on the right. For assets and expenses, debits increase the balance; for liabilities, equity, and revenue, credits increase the balance. Every transaction must have equal debits and credits.", tips: '["Explain double-entry system","Distinguish asset vs liability treatment","Mention the balancing rule"]', difficulty: "beginner" },
  { category: "commerce", questionType: "technical", question: "Explain the concept of depreciation.", sampleAnswer: "Depreciation is the systematic allocation of the cost of a tangible asset over its useful life. It accounts for wear and tear, obsolescence, and age. Common methods include straight-line and reducing balance. Depreciation reduces taxable income and reflects the asset's declining value on the balance sheet.", tips: '["Define the concept","Mention methods","Explain tax/balance sheet impact"]', difficulty: "intermediate" },
  { category: "commerce", questionType: "hr", question: "Why do you want to pursue a career in finance?", sampleAnswer: "I have always been fascinated by how financial decisions impact businesses and economies. My commerce background and internship experience confirmed my interest in financial analysis, and I want to help organizations make informed investment decisions.", tips: '["Connect to background","Show practical experience","Demonstrate passion"]', difficulty: "beginner" },

  // ---- Business & Management ----
  { category: "business", questionType: "hr", question: "What makes a good leader?", sampleAnswer: "A good leader combines vision with empathy, communicates clearly, delegates effectively, and takes responsibility. Good leaders inspire their teams, provide constructive feedback, and adapt their style to different situations and individuals.", tips: '["List key qualities","Give examples","Show self-awareness"]', difficulty: "beginner" },
  { category: "business", questionType: "technical", question: "What is a SWOT analysis?", sampleAnswer: "SWOT stands for Strengths, Weaknesses, Opportunities, and Threats. It is a strategic planning tool used to assess an organization's internal capabilities (strengths and weaknesses) and external environment (opportunities and threats) to inform strategy.", tips: '["Explain the acronym","Distinguish internal vs external","Give an example"]', difficulty: "beginner" },

  // ---- Arts & Humanities ----
  { category: "arts", questionType: "hr", question: "How does your humanities background prepare you for this role?", sampleAnswer: "My humanities education developed my critical thinking, research, and communication skills. Analyzing complex texts and historical events taught me to synthesize information and present arguments clearly — skills that transfer directly to research, writing, and analytical roles.", tips: '["Highlight transferable skills","Give specific examples","Connect to the role"]', difficulty: "intermediate" },
  { category: "arts", questionType: "subject-specific", question: "Explain the significance of the Renaissance period.", sampleAnswer: "The Renaissance was a period of cultural and intellectual revival in Europe (14th-17th century) that marked the transition from medieval to modern times. It renewed interest in classical learning, promoted humanism, and produced advances in art, science, and literature that shaped Western civilization.", tips: '["Define the period","Mention humanism","Note key contributions"]', difficulty: "intermediate" },

  // ---- Law ----
  { category: "law", questionType: "technical", question: "What is the difference between civil law and criminal law?", sampleAnswer: "Civil law deals with disputes between individuals or organizations (e.g., contracts, property, torts) and typically results in compensation or injunctions. Criminal law deals with offenses against the state or society (e.g., theft, assault) and results in punishment such as imprisonment or fines. The burden of proof is higher in criminal cases (beyond reasonable doubt) than civil cases (balance of probabilities).", tips: '["Contrast the parties involved","Mention outcomes","Compare burden of proof"]', difficulty: "beginner" },
  { category: "law", questionType: "hr", question: "Why do you want to become a lawyer?", sampleAnswer: "I want to become a lawyer because I believe in using the legal system to protect rights and ensure justice. My internship at a legal aid clinic showed me how legal knowledge can empower vulnerable people, and I want to dedicate my career to that purpose.", tips: '["Show commitment to justice","Share practical experience","Be specific about motivation"]', difficulty: "beginner" },

  // ---- General HR ----
  { category: "hr", questionType: "hr", question: "Tell me about yourself.", sampleAnswer: "I am a final-year student pursuing my degree with a focus on my specialization. I have developed skills through my coursework and projects, and I recently completed an internship where I applied my knowledge to real-world challenges. I am eager to start my career in a role where I can continue learning and contributing.", tips: '["Keep it concise (2 min)","Cover education + experience + goals","Tailor to the role"]', difficulty: "beginner" },
  { category: "hr", questionType: "hr", question: "What are your greatest strengths?", sampleAnswer: "My greatest strengths are my analytical skills, attention to detail, and ability to work well in teams. In my recent project, I analyzed complex data to identify trends, and my team praised my thoroughness and collaborative approach.", tips: '["Pick 2-3 relevant strengths","Back with examples","Connect to the role"]', difficulty: "beginner" },
  { category: "hr", questionType: "hr", question: "Where do you see yourself in five years?", sampleAnswer: "In five years, I see myself having grown professionally in this field, having taken on increasing responsibilities, and having developed expertise in my specialization. I am committed to continuous learning and want to be in a position where I can mentor others.", tips: '["Show growth mindset","Be realistic","Align with company direction"]', difficulty: "beginner" },
  { category: "hr", questionType: "hr", question: "Why should we hire you?", sampleAnswer: "You should hire me because I bring a combination of relevant skills, a strong work ethic, and genuine enthusiasm for this role. My academic background and project experience have prepared me to contribute quickly, and I am eager to learn and grow within your organization.", tips: '["Match skills to job requirements","Show enthusiasm","Be confident not arrogant"]', difficulty: "intermediate" },

  // ---- Internship ----
  { category: "internship", questionType: "hr", question: "What do you hope to gain from this internship?", sampleAnswer: "I hope to gain practical experience applying my academic knowledge to real-world problems, learn from experienced professionals, and understand how the industry operates. I also want to identify areas where I need to develop further and build a professional network.", tips: '["Show eagerness to learn","Mention practical application","Be specific about the industry"]', difficulty: "beginner" },
  { category: "internship", questionType: "hr", question: "How do you handle working under pressure?", sampleAnswer: "I handle pressure by staying organized, prioritizing tasks, and breaking large projects into smaller manageable steps. During exam season, I create detailed schedules and focus on one task at a time, which helps me stay calm and productive even with tight deadlines.", tips: '["Describe coping strategies","Give a concrete example","Show composure"]', difficulty: "beginner" },

  // ---- Freshers ----
  { category: "fresher", questionType: "hr", question: "Why should we hire a fresher like you?", sampleAnswer: "As a fresher, I bring fresh perspectives, a strong willingness to learn, and up-to-date knowledge from my recent education. I am adaptable, eager to contribute, and free from rigid ways of working. I am ready to work hard and grow with the organization.", tips: '["Highlight adaptability","Emphasize eagerness to learn","Show energy"]', difficulty: "beginner" },
  { category: "fresher", questionType: "hr", question: "What is your biggest weakness?", sampleAnswer: "I sometimes focus too much on details, which can slow me down. I have been working on this by setting time limits for each task and learning when a task is good enough to move forward. This has helped me balance quality with efficiency.", tips: '["Pick a real but fixable weakness","Show what you are doing about it","Avoid clichés"]', difficulty: "intermediate" },
]

const EXTERNAL_RESOURCES = [
  // Internship portals
  { resourceType: "internship-portal", name: "AICTE National Internship Portal", description: "Official government portal for verified internship opportunities across India for students of all disciplines.", url: "https://internship.aicte-india.org/", provider: "AICTE", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "internship-portal", name: "National Career Service — Internships", description: "Government of India portal with internship listings and career services for students and job seekers.", url: "https://www.ncs.gov.in/", provider: "Government of India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "internship-portal", name: "Skill India Digital Hub — Internships", description: "Skill development courses, training programs, and internship opportunities with digital CV facilities.", url: "https://web.skillindiadigital.gov.in/", provider: "Skill India", category: "all", lastVerifiedDate: "2026-12-17" },

  // Job portals
  { resourceType: "job-portal", name: "National Career Service (NCS)", description: "Government of India's official career service with job listings, career guidance, and employment opportunities.", url: "https://www.ncs.gov.in/", provider: "Government of India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "job-portal", name: "UPSC — Union Public Service Commission", description: "Official portal for civil services examinations and government job notifications.", url: "https://www.upsc.gov.in/", provider: "UPSC", category: "government", lastVerifiedDate: "2026-12-17" },
  { resourceType: "job-portal", name: "SSC — Staff Selection Commission", description: "Official portal for staff selection examinations and government job vacancies.", url: "https://ssc.nic.in/", provider: "SSC", category: "government", lastVerifiedDate: "2026-12-17" },
  { resourceType: "job-portal", name: "Employment News (Government of India)", description: "Official weekly publication of government job notifications and employment-related information.", url: "https://employmentnews.gov.in/", provider: "Government of India", category: "government", lastVerifiedDate: "2026-12-17" },

  // Skill platforms
  { resourceType: "skill-platform", name: "Skill India Digital Hub", description: "Skill development courses, training programs, and certification opportunities across domains.", url: "https://web.skillindiadigital.gov.in/", provider: "Skill India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "skill-platform", name: "SWAYAM — Online Courses", description: "Government of India's MOOC platform offering free online courses from Class 9 to postgraduate level.", url: "https://swayam.gov.in/", provider: "Government of India", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "skill-platform", name: "NPTEL — Engineering & Science Courses", description: "National Programme on Technology Enhanced Learning — engineering and science online courses and certifications.", url: "https://nptel.ac.in/", provider: "IITs/IISc", category: "engineering", lastVerifiedDate: "2026-12-17" },

  // Career resources
  { resourceType: "career-resource", name: "MyNextMove — Career Exploration", description: "Career exploration tool with information on occupations, skills, and training requirements.", url: "https://www.mynextmove.org/", provider: "O*NET (US Dept of Labor)", category: "all", lastVerifiedDate: "2026-12-17" },
  { resourceType: "career-resource", name: "NCERT — Educational Resources", description: "Official NCERT portal with educational resources, textbooks, and learning materials.", url: "https://ncert.nic.in/", provider: "NCERT", category: "education", lastVerifiedDate: "2026-12-17" },
]

async function main() {
  console.log("Seeding interview questions...")
  for (const q of INTERVIEW_QUESTIONS) {
    await db.interviewQuestion.upsert({
      where: { id: `iq-${q.category}-${q.question.slice(0, 20).replace(/\s+/g, "-").toLowerCase()}` },
      create: { ...q, id: `iq-${q.category}-${q.question.slice(0, 20).replace(/\s+/g, "-").toLowerCase()}` },
      update: q,
    })
  }
  console.log(`Seeded ${INTERVIEW_QUESTIONS.length} interview questions.`)

  console.log("Seeding external resources...")
  for (const r of EXTERNAL_RESOURCES) {
    await db.externalResource.upsert({
      where: { id: `er-${r.url.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 40)}` },
      create: { ...r, id: `er-${r.url.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 40)}` },
      update: r,
    })
  }
  console.log(`Seeded ${EXTERNAL_RESOURCES.length} external resources.`)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
