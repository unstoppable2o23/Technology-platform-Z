import { db } from "../src/lib/db"
import { hashPassword } from "../src/lib/password"
import { extraCountries } from "./data/countries-extra"
import { allUniversities } from "./data/universities-data"
import { medicalCourses } from "./data/medical-courses"
import { eduArtsCourses, specialisedUniversities } from "./data/edu-arts-courses"
import { comprehensiveCourses } from "./data/comprehensive-courses"
import { countryGuidance } from "./data/country-guidance"
import { careersData } from "./data/careers-data"

async function main() {
  console.log("Seeding database...")

  // ---------- Admin & demo student ----------
  const admin = await db.user.upsert({
    where: { email: "admin@educompass.com" },
    update: {},
    create: {
      email: "admin@educompass.com",
      name: "Admin",
      password: hashPassword("admin123"),
      role: "ADMIN",
    },
  })

  const student = await db.user.upsert({
    where: { email: "student@educompass.com" },
    update: {},
    create: {
      email: "student@educompass.com",
      name: "Demo Student",
      password: hashPassword("student123"),
      role: "STUDENT",
      phone: "+91 98765 43210",
      profile: {
        create: {
          educationLevel: "12th",
          currentQualification: "Science (PCM)",
          fieldOfInterest: "Engineering, Computer Science",
          preferredCountries: "USA, Germany, Canada",
          budgetRange: "20-40 Lakhs INR/year",
          careerGoals: "Software Engineer / Data Scientist",
        },
      },
    },
  })
  console.log("Users created:", admin.email, student.email)

  // ---------- Countries ----------
  const countriesData = [
    {
      name: "United States", code: "US", flagEmoji: "🇺🇸", region: "North America",
      capital: "Washington, D.C.", currency: "USD ($)", language: "English",
      about: "The United States hosts the largest number of international students globally, offering world-class education, cutting-edge research, and unmatched career opportunities across diverse fields.",
      educationSystem: "The US offers a flexible credit-based system. Undergraduate (Bachelor's) degrees take 4 years; graduate (Master's) programs 1-2 years; PhDs 4-6 years. Students can transfer credits and switch majors.",
      visaProcess: "International students need an F-1 visa. After admission and I-20 issuance, pay the SEVIS fee (USD 350), complete the DS-160 form, and attend a visa interview. The process takes 2-6 weeks.",
      postStudyWork: "F-1 students get 12 months of OPT (Optional Practical Training). STEM graduates can extend OPT by 24 months (total 36 months). H-1B work visa sponsorship is the common next step.",
      costOfLiving: "USD 10,000-18,000 per year depending on location and lifestyle.",
      tuitionRange: "USD 20,000-55,000 per year (public universities cheaper than private).",
      admissionCycle: "Fall (August) intake is primary; Spring (January) intake is secondary. Deadlines: Fall (Dec-Jan), Spring (Sep-Oct).",
      documentsRequired: ["Valid passport", "Academic transcripts", "Standardized test scores (SAT/GRE/GMAT)", "English proficiency (TOEFL/IELTS)", "Statement of Purpose", "Letters of Recommendation", "Financial proof", "I-20 form"],
      popularCourses: ["Computer Science", "Business Administration (MBA)", "Engineering", "Data Science", "Medicine"],
      intakeMonths: ["August", "January"],
      workWhileStudy: "Up to 20 hours/week on-campus during semester; full-time during breaks.",
    },
    {
      name: "United Kingdom", code: "GB", flagEmoji: "🇬🇧", region: "Europe",
      capital: "London", currency: "GBP (£)", language: "English",
      about: "The UK is home to some of the world's oldest and most prestigious universities. It offers shorter, intensive programs and a rich academic heritage.",
      educationSystem: "Bachelor's degrees take 3 years (4 in Scotland); Master's programs 1 year (taught) or 2 years (research); PhDs 3-4 years. The system is specialized from the start.",
      visaProcess: "Apply for a Student Visa (Tier 4 replacement). Need a Confirmation of Acceptance for Studies (CAS) from a licensed sponsor. Pay the visa fee (£490) and Immigration Health Surcharge. Processing takes ~3 weeks.",
      postStudyWork: "The Graduate Route allows students to stay and work for 2 years after graduation (3 years for PhD graduates) without a job offer.",
      costOfLiving: "GBP 12,000-15,000 per year (London is more expensive).",
      tuitionRange: "GBP 10,000-38,000 per year depending on course and university.",
      admissionCycle: "Main intake September; some universities offer January intake. Applications via UCAS for undergraduates.",
      documentsRequired: ["Valid passport", "Academic transcripts", "CAS letter", "English proficiency (IELTS)", "Financial evidence", "TB test results (if applicable)"],
      popularCourses: ["Business Management", "Law", "Engineering", "Computer Science", "Arts & Humanities"],
      intakeMonths: ["September", "January"],
      workWhileStudy: "Up to 20 hours/week during term; full-time during vacations.",
    },
    {
      name: "Canada", code: "CA", flagEmoji: "🇨🇦", region: "North America",
      capital: "Ottawa", currency: "CAD (C$)", language: "English, French",
      about: "Canada is known for its high-quality education, welcoming immigration policies, and post-graduation work opportunities, making it a top choice for international students.",
      educationSystem: "Bachelor's degrees take 4 years; Master's 1-2 years; PhDs 4-6 years. Colleges offer diplomas and certificates (1-3 years). Co-op programs combine study with work terms.",
      visaProcess: "Apply for a Study Permit. Need a Letter of Acceptance, proof of funds, and may need a Provincial Attestation Letter (PAL). Biometrics required. Processing takes 4-12 weeks.",
      postStudyWork: "The Post-Graduation Work Permit (PGWP) allows graduates to work for up to 3 years, depending on program length. A pathway to permanent residency.",
      costOfLiving: "CAD 12,000-15,000 per year.",
      tuitionRange: "CAD 15,000-35,000 per year.",
      admissionCycle: "Fall (September) primary; Winter (January) and Summer (May) intakes available.",
      documentsRequired: ["Valid passport", "Letter of Acceptance", "Proof of funds (GIC)", "Provincial Attestation Letter", "Medical exam", "Statement of Purpose"],
      popularCourses: ["Computer Science", "Engineering", "Business", "Health Sciences", "Hospitality"],
      intakeMonths: ["September", "January", "May"],
      workWhileStudy: "Up to 24 hours/week off-campus during academic sessions; full-time during breaks.",
    },
    {
      name: "Australia", code: "AU", flagEmoji: "🇦🇺", region: "Oceania",
      capital: "Canberra", currency: "AUD (A$)", language: "English",
      about: "Australia offers a high standard of living, globally recognized qualifications, and strong post-study work rights, with universities consistently ranked among the world's best.",
      educationSystem: "Bachelor's degrees take 3 years (4 for honours); Master's 1-2 years; PhDs 3-4 years. The Australian Qualifications Framework (AQF) standardizes all levels.",
      visaProcess: "Apply for a Student Visa (Subclass 500). Need a Confirmation of Enrolment (CoE), proof of funds, and English proficiency. Processing takes 2-6 weeks.",
      postStudyWork: "Temporary Graduate Visa (Subclass 485) allows 2-4 years of work depending on qualification and location. Regional graduates get extended stay.",
      costOfLiving: "AUD 21,000-27,000 per year.",
      tuitionRange: "AUD 20,000-45,000 per year.",
      admissionCycle: "Primary intakes: February and July; some universities offer November intake.",
      documentsRequired: ["Valid passport", "CoE", "OSHC health insurance", "Financial proof", "English proficiency (IELTS/PTE)", "GTE statement"],
      popularCourses: ["Nursing", "Engineering", "IT", "Business", "Hospitality"],
      intakeMonths: ["February", "July"],
      workWhileStudy: "Up to 48 hours per fortnight during study; unlimited during breaks.",
    },
    {
      name: "Germany", code: "DE", flagEmoji: "🇩🇪", region: "Europe",
      capital: "Berlin", currency: "EUR (€)", language: "German, English",
      about: "Germany offers world-class education with little or no tuition fees at public universities, strong engineering programs, and a robust economy ideal for international students.",
      educationSystem: "Bachelor's degrees take 3-4 years; Master's 1-2 years; PhDs 3-5 years. Public universities charge only a semester fee (EUR 150-350). Programs available in English and German.",
      visaProcess: "Apply for a German Student Visa. Need a university admission letter, proof of funds (blocked account with EUR 11,208/year), and health insurance. Processing takes 4-12 weeks.",
      postStudyWork: "An 18-month residence permit allows graduates to seek qualified employment. Germany offers clear pathways to permanent residency and the EU Blue Card.",
      costOfLiving: "EUR 10,000-12,000 per year.",
      tuitionRange: "EUR 0-1,500 per year at public universities; private universities charge EUR 10,000-20,000.",
      admissionCycle: "Winter semester (October) and Summer semester (April). Deadlines: Jan 15 (winter), Jul 15 (summer).",
      documentsRequired: ["Valid passport", "Admission letter", "Blocked account proof", "Health insurance", "APS certificate (for Indian students)", "Academic transcripts"],
      popularCourses: ["Mechanical Engineering", "Automotive Engineering", "Computer Science", "Renewable Energy", "Business"],
      intakeMonths: ["October", "April"],
      workWhileStudy: "120 full days or 240 half days per year.",
    },
    {
      name: "India", code: "IN", flagEmoji: "🇮🇳", region: "Asia",
      capital: "New Delhi", currency: "INR (₹)", language: "Hindi, English",
      about: "India offers affordable, high-quality education with premier institutions like the IITs, IIMs, and AIIMS. A hub for engineering, management, and medical education.",
      educationSystem: "Bachelor's degrees take 3-4 years; Master's 2 years; PhDs 3-6 years. The NEP 2020 introduces flexible multidisciplinary programs with multiple exit options.",
      visaProcess: "International students need a Student Visa (S Visa). Requires admission confirmation from a recognized institution and proof of funds. Apply at Indian embassies abroad.",
      postStudyWork: "Foreign students can seek employment with an employment visa. India's growing tech and startup ecosystem offers ample opportunities.",
      costOfLiving: "INR 60,000-1,50,000 per year.",
      tuitionRange: "INR 50,000-5,00,000 per year (government institutions affordable; private institutions higher).",
      admissionCycle: "Main admission cycle July-August; some institutions have January intake.",
      documentsRequired: ["Valid passport", "Admission letter", "Educational transcripts (apostilled)", "Visa application", "Medical fitness certificate", "Financial proof"],
      popularCourses: ["Engineering (B.Tech)", "Medicine (MBBS)", "Management (MBA)", "Computer Applications (BCA)", "Pharmacy"],
      intakeMonths: ["July", "January"],
      workWhileStudy: "Limited; student visa does not typically permit employment.",
    },
  ]

  for (const c of countriesData) {
    await db.country.upsert({
      where: { code: c.code },
      update: {
        ...c,
        documentsRequired: JSON.stringify(c.documentsRequired),
        popularCourses: JSON.stringify(c.popularCourses),
        intakeMonths: JSON.stringify(c.intakeMonths),
      },
      create: {
        ...c,
        documentsRequired: JSON.stringify(c.documentsRequired),
        popularCourses: JSON.stringify(c.popularCourses),
        intakeMonths: JSON.stringify(c.intakeMonths),
      },
    })
  }
  console.log("Countries created:", countriesData.length)

  // ---------- Extra Countries (Task 7: 15 new countries) ----------
  for (const c of extraCountries) {
    await db.country.upsert({
      where: { code: c.code },
      update: {
        name: c.name,
        flagEmoji: c.flagEmoji,
        region: c.region,
        capital: c.capital,
        currency: c.currency,
        language: c.language,
        about: c.about,
        educationSystem: c.educationSystem,
        visaProcess: c.visaProcess,
        postStudyWork: c.postStudyWork,
        costOfLiving: c.costOfLiving,
        tuitionRange: c.tuitionRange,
        admissionCycle: c.admissionCycle,
        documentsRequired: JSON.stringify(c.documentsRequired),
        popularCourses: JSON.stringify(c.popularCourses),
        intakeMonths: JSON.stringify(c.intakeMonths),
        workWhileStudy: c.workWhileStudy,
      },
      create: {
        name: c.name,
        code: c.code,
        flagEmoji: c.flagEmoji,
        region: c.region,
        capital: c.capital,
        currency: c.currency,
        language: c.language,
        about: c.about,
        educationSystem: c.educationSystem,
        visaProcess: c.visaProcess,
        postStudyWork: c.postStudyWork,
        costOfLiving: c.costOfLiving,
        tuitionRange: c.tuitionRange,
        admissionCycle: c.admissionCycle,
        documentsRequired: JSON.stringify(c.documentsRequired),
        popularCourses: JSON.stringify(c.popularCourses),
        intakeMonths: JSON.stringify(c.intakeMonths),
        workWhileStudy: c.workWhileStudy,
      },
    })
  }
  console.log("Extra countries created:", extraCountries.length)

  // ---------- Country immigration & PR guidance ----------
  // Why [Country] (job opportunities, immigrant seats, recession, years to citizenship),
  // PR benefits, in-demand occupations, and PR pathways for each country.
  let guidanceUpdated = 0
  for (const g of countryGuidance) {
    const country = await db.country.findUnique({ where: { code: g.code } })
    if (!country) continue
    await db.country.update({
      where: { code: g.code },
      data: {
        whyCountry: JSON.stringify(g.whyCountry),
        prBenefits: JSON.stringify(g.prBenefits),
        inDemandOccupations: JSON.stringify(g.inDemandOccupations),
        prPathways: g.prPathways,
      },
    })
    guidanceUpdated++
  }
  console.log("Country guidance updated:", guidanceUpdated)

  // ---------- Courses ----------
  const usCountry = await db.country.findUnique({ where: { code: "US" } })
  const gbCountry = await db.country.findUnique({ where: { code: "GB" } })
  const caCountry = await db.country.findUnique({ where: { code: "CA" } })
  const auCountry = await db.country.findUnique({ where: { code: "AU" } })
  const deCountry = await db.country.findUnique({ where: { code: "DE" } })
  const inCountry = await db.country.findUnique({ where: { code: "IN" } })

  const coursesData = [
    { title: "B.Tech in Computer Science Engineering", level: "UG", field: "Engineering", countryId: inCountry?.id, description: "A 4-year undergraduate program covering algorithms, programming, data structures, AI, and software engineering.", duration: "4 years", mode: "Full-time", avgFees: "INR 2-10 Lakhs/year", eligibility: "10+2 with Physics, Chemistry, Mathematics; JEE Main/Advanced scores", careerProspects: ["Software Engineer", "Data Scientist", "Product Manager", "Cloud Architect", "AI/ML Engineer"] },
    { title: "Bachelor of Science in Computer Science", level: "UG", field: "Computer Science", countryId: usCountry?.id, description: "A 4-year program covering programming, algorithms, systems, and AI with hands-on projects and internships.", duration: "4 years", mode: "Full-time", avgFees: "USD 25,000-55,000/year", eligibility: "High school diploma; SAT scores; TOEFL/IELTS for international students", careerProspects: ["Software Developer", "Systems Analyst", "DevOps Engineer", "Data Engineer", "Cybersecurity Specialist"] },
    { title: "Master of Science in Data Science", level: "PG", field: "Data Science", countryId: usCountry?.id, description: "Advanced program in statistics, machine learning, data visualization, and big data technologies.", duration: "1.5-2 years", mode: "Full-time", avgFees: "USD 30,000-50,000/year", eligibility: "Bachelor's degree in CS/Stats/Math; GRE; programming knowledge", careerProspects: ["Data Scientist", "ML Engineer", "Data Analyst", "Business Intelligence Developer", "AI Researcher"] },
    { title: "Master of Business Administration (MBA)", level: "PG", field: "Business", countryId: gbCountry?.id, description: "A prestigious 1-year intensive MBA developing leadership, strategy, and management skills.", duration: "1 year", mode: "Full-time", avgFees: "GBP 30,000-70,000/year", eligibility: "Bachelor's degree; 2-5 years work experience; GMAT/GRE; IELTS", careerProspects: ["Management Consultant", "Investment Banker", "Product Manager", "Entrepreneur", "Operations Director"] },
    { title: "B.Tech in Mechanical Engineering", level: "UG", field: "Engineering", countryId: deCountry?.id, description: "A program covering thermodynamics, manufacturing, robotics, and automotive engineering.", duration: "3.5-4 years", mode: "Full-time", avgFees: "EUR 150-350/semester (public)", eligibility: "10+2 with PCM; IELTS/TestDaF; APS certificate for Indian students", careerProspects: ["Design Engineer", "Automotive Engineer", "Manufacturing Manager", "R&D Engineer", "Project Manager"] },
    { title: "Bachelor of Nursing", level: "UG", field: "Health Sciences", countryId: auCountry?.id, description: "A program preparing registered nurses with clinical placements and evidence-based practice.", duration: "3 years", mode: "Full-time", avgFees: "AUD 30,000-42,000/year", eligibility: "High school with science; IELTS 7.0; immunization records", careerProspects: ["Registered Nurse", "Nurse Practitioner", "Clinical Coordinator", "Public Health Nurse", "Nurse Educator"] },
    { title: "Master of Engineering in Electrical & Computer", level: "PG", field: "Engineering", countryId: caCountry?.id, description: "Coursework and research in circuits, signals, embedded systems, and communications.", duration: "1.5-2 years", mode: "Full-time", avgFees: "CAD 20,000-35,000/year", eligibility: "Bachelor's in EE/ECE; IELTS 6.5; statement of purpose", careerProspects: ["Electrical Engineer", "Embedded Systems Engineer", "Power Systems Engineer", "Hardware Developer", "Telecommunications Specialist"] },
    { title: "Doctor of Philosophy (PhD) in Biological Sciences", level: "DOCTORAL", field: "Sciences", countryId: usCountry?.id, description: "Research-focused doctoral program with funded assistantships in cutting-edge biology labs.", duration: "4-6 years", mode: "Full-time", avgFees: "Often fully funded", eligibility: "Master's or Bachelor's with research; GRE; strong SOP and references", careerProspects: ["Research Scientist", "University Professor", "Biotech R&D Lead", "Clinical Research Director", "Science Policy Advisor"] },
    { title: "Diploma in Hospitality Management", level: "DIPLOMA", field: "Hospitality", countryId: caCountry?.id, description: "A practical diploma with co-op work terms in hotel, tourism, and event management.", duration: "2 years", mode: "Full-time", avgFees: "CAD 14,000-20,000/year", eligibility: "10+2; IELTS 6.0; basic English proficiency", careerProspects: ["Hotel Manager", "Event Coordinator", "Restaurant Manager", "Tourism Officer", "Cruise Director"] },
    { title: "MBBS (Bachelor of Medicine)", level: "UG", field: "Medicine", countryId: inCountry?.id, description: "A 5.5-year program (including internship) to become a medical doctor.", duration: "5.5 years", mode: "Full-time", avgFees: "INR 1-20 Lakhs/year", eligibility: "10+2 with PCB; NEET qualification; minimum 50% marks", careerProspects: ["General Physician", "Surgeon", "Medical Specialist", "Public Health Officer", "Medical Researcher"] },
    { title: "Bachelor of Laws (LLB)", level: "UG", field: "Law", countryId: gbCountry?.id, description: "A qualifying law degree covering constitutional, criminal, and contract law.", duration: "3 years", mode: "Full-time", avgFees: "GBP 18,000-25,000/year", eligibility: "High school qualifications; IELTS 6.5; personal statement", careerProspects: ["Solicitor", "Barrister", "Legal Advisor", "Corporate Counsel", "Judge"] },
    { title: "Master of Science in Renewable Energy", level: "PG", field: "Engineering", countryId: deCountry?.id, description: "Specialized program in solar, wind, biomass, and energy systems engineering.", duration: "1.5-2 years", mode: "Full-time", avgFees: "EUR 150-350/semester (public)", eligibility: "Bachelor's in engineering/science; IELTS 6.5; SOP", careerProspects: ["Renewable Energy Engineer", "Sustainability Consultant", "Energy Analyst", "Project Developer", "Policy Advisor"] },
    { title: "Bachelor of Information Technology", level: "UG", field: "Computer Science", countryId: auCountry?.id, description: "Covers networking, databases, web technologies, and cybersecurity.", duration: "3 years", mode: "Full-time", avgFees: "AUD 32,000-40,000/year", eligibility: "High school with maths; IELTS 6.5", careerProspects: ["IT Consultant", "Network Administrator", "Cybersecurity Analyst", "Web Developer", "Systems Architect"] },
    { title: "Chartered Accountancy (CA)", level: "PROFESSIONAL", field: "Commerce", countryId: inCountry?.id, description: "A professional accounting qualification with three levels: Foundation, Intermediate, and Final.", duration: "4-5 years", mode: "Distance + Articleship", avgFees: "INR 3-4 Lakhs total", eligibility: "10+2 (any stream) or graduation; CA Foundation registration", careerProspects: ["Chartered Accountant", "Auditor", "Financial Controller", "CFO", "Tax Consultant"] },
    { title: "Master of Science in Artificial Intelligence", level: "PG", field: "Computer Science", countryId: caCountry?.id, description: "Advanced study in machine learning, deep learning, NLP, and computer vision.", duration: "1.5-2 years", mode: "Full-time", avgFees: "CAD 25,000-40,000/year", eligibility: "Bachelor's in CS/Math; programming skills; IELTS 6.5", careerProspects: ["AI Engineer", "ML Researcher", "NLP Specialist", "Computer Vision Engineer", "AI Product Manager"] },
  ]

  for (const c of coursesData) {
    const existing = await db.course.findFirst({ where: { title: c.title } })
    if (!existing) {
      await db.course.create({
        data: {
          ...c,
          careerProspects: JSON.stringify(c.careerProspects),
        },
      })
    }
  }
  console.log("Courses created:", coursesData.length)

  // ---------- Medical & health-sciences courses ----------
  // One MD/MBBS, Nursing, Pharmacy, Dentistry and MPH entry per country.
  // Uniqueness is (title + countryId) — the same title (e.g. "Bachelor of
  // Nursing") legitimately exists in multiple countries.
  let medicalCreated = 0
  for (const mc of medicalCourses) {
    const country = await db.country.findUnique({ where: { code: mc.countryCode } })
    if (!country) {
      console.warn(`  ⚠ medical course "${mc.title}" — country ${mc.countryCode} not found, skipping`)
      continue
    }
    const existing = await db.course.findFirst({
      where: { title: mc.title, countryId: country.id },
    })
    if (existing) continue
    await db.course.create({
      data: {
        title: mc.title,
        level: mc.level,
        field: mc.field,
        countryId: country.id,
        description: mc.description,
        duration: mc.duration,
        mode: mc.mode,
        avgFees: mc.avgFees,
        eligibility: mc.eligibility,
        careerProspects: JSON.stringify(mc.careerProspects),
      },
    })
    medicalCreated++
  }
  console.log("Medical courses created:", medicalCreated)

  // ---------- Education & Arts & Humanities courses + Hospitality boost ----------
  // These fields were previously empty in the DB; this adds real courses so
  // the corresponding course-field filters return results.
  let eduArtsCreated = 0
  for (const c of eduArtsCourses) {
    const country = await db.country.findUnique({ where: { code: c.countryCode } })
    if (!country) {
      console.warn(`  ⚠ edu/arts course "${c.title}" — country ${c.countryCode} not found, skipping`)
      continue
    }
    const existing = await db.course.findFirst({
      where: { title: c.title, countryId: country.id },
    })
    if (existing) continue
    await db.course.create({
      data: {
        title: c.title,
        level: c.level,
        field: c.field,
        countryId: country.id,
        description: c.description,
        duration: c.duration,
        mode: c.mode,
        avgFees: c.avgFees,
        eligibility: c.eligibility,
        careerProspects: JSON.stringify(c.careerProspects),
      },
    })
    eduArtsCreated++
  }
  console.log("Education/Arts/Hospitality courses created:", eduArtsCreated)

  // ---------- Comprehensive courses (all fields, all levels, all countries) ----------
  // ~49 courses per country across UG/PG/DIPLOMA/DOCTORAL/PROFESSIONAL and all
  // fields (Engineering, CS, Business, Sciences, Arts, Law, Education, etc.).
  // This ensures every country has a rich set of courses and every field/level
  // filter returns substantial results.
  let compCreated = 0
  for (const c of comprehensiveCourses) {
    const country = await db.country.findUnique({ where: { code: c.countryCode } })
    if (!country) continue
    // Uniqueness: title + countryId (same title can exist in different countries)
    const existing = await db.course.findFirst({
      where: { title: c.title, countryId: country.id },
    })
    if (existing) continue
    await db.course.create({
      data: {
        title: c.title,
        level: c.level,
        field: c.field,
        countryId: country.id,
        description: c.description,
        duration: c.duration,
        mode: c.mode,
        avgFees: c.avgFees,
        eligibility: c.eligibility,
        careerProspects: JSON.stringify(c.careerProspects),
      },
    })
    compCreated++
  }
  console.log("Comprehensive courses created:", compCreated)

  // ---------- Specialised universities ----------
  // Education (normal/teacher-training), Arts & Humanities (art academies,
  // conservatories, design schools), and Hospitality schools. These strengthen
  // field coverage so every course field surfaces a diverse list.
  let specCreated = 0
  let specSkipped = 0
  for (const u of specialisedUniversities) {
    const existing = await db.university.findFirst({ where: { name: u.name } })
    if (existing) {
      specSkipped++
      continue
    }
    const country = await db.country.findUnique({ where: { code: u.countryCode } })
    if (!country) {
      console.warn(`  ⚠ specialised university "${u.name}" — country ${u.countryCode} not found, skipping`)
      continue
    }
    await db.university.create({
      data: {
        name: u.name,
        countryId: country.id,
        city: u.city,
        website: u.website,
        logoUrl: null,
        imageUrl: null,
        qsRanking: u.qsRanking ?? null,
        ranking: u.ranking ?? null,
        about: u.about,
        establishedYear: u.establishedYear,
        type: u.type,
        tuitionFeeRange: u.tuitionFeeRange ?? null,
        admissionRequirements: null,
        popularCourses: JSON.stringify(u.popularCourses),
        acceptanceRate: u.acceptanceRate ?? null,
      },
    })
    specCreated++
  }
  console.log("Specialised universities — created:", specCreated, "skipped:", specSkipped)

  // ---------- Universities ----------
  // Task 7: We seed from the comprehensive `allUniversities` dataset
  // (from prisma/data/universities-data.ts). For each entry, we resolve the
  // countryCode to a countryId at runtime. Seeding is idempotent — we use
  // findFirst by name; if the university already exists we skip creating it
  // but update its countryId if it differs (this corrects any legacy
  // miscategorization, e.g. ETH Zurich which was previously linked to DE).
  let universitiesCreated = 0
  let universitiesUpdated = 0
  let universitiesSkipped = 0

  // Cache country lookups by code to avoid N+1 queries.
  const countryCodeCache = new Map<string, string | null>()
  async function getCountryId(code: string): Promise<string | null> {
    if (countryCodeCache.has(code)) return countryCodeCache.get(code) ?? null
    const country = await db.country.findUnique({ where: { code } })
    const id = country?.id ?? null
    countryCodeCache.set(code, id)
    return id
  }

  for (const u of allUniversities) {
    const countryId = await getCountryId(u.countryCode)
    const existing = await db.university.findFirst({ where: { name: u.name } })
    if (!existing) {
      await db.university.create({
        data: {
          name: u.name,
          countryId,
          city: u.city,
          website: u.website,
          qsRanking: u.qsRanking ?? null,
          ranking: u.ranking,
          about: u.about,
          establishedYear: u.establishedYear,
          type: u.type,
          tuitionFeeRange: u.tuitionFeeRange,
          admissionRequirements: null,
          popularCourses: JSON.stringify(u.popularCourses),
          acceptanceRate: u.acceptanceRate ?? null,
        },
      })
      universitiesCreated++
    } else {
      // Idempotent: update countryId if it differs (corrects legacy miscategorizations).
      if (countryId && existing.countryId !== countryId) {
        await db.university.update({
          where: { id: existing.id },
          data: { countryId },
        })
        universitiesUpdated++
      } else {
        universitiesSkipped++
      }
    }
  }
  console.log(
    `Universities — created: ${universitiesCreated}, updated (countryId fixed): ${universitiesUpdated}, skipped: ${universitiesSkipped}, total in dataset: ${allUniversities.length}`
  )

  // ---------- Exams ----------
  const examsData = [
    { name: "JEE Main", category: "Engineering", conductingBody: "National Testing Agency (NTA)", description: "Joint Entrance Examination Main is the gateway for admission to NITs, IIITs, and other engineering colleges, and a qualifier for JEE Advanced.", eligibility: "10+2 with Physics, Chemistry, and Mathematics; no age limit; 3 attempts allowed.", examPattern: "Computer-based test; 90 questions (30 each in Physics, Chemistry, Maths); 300 marks; 3 hours; +4 for correct, -1 for wrong.", syllabus: "Class 11 & 12 syllabus of Physics, Chemistry, Mathematics (CBSE).", applicationProcess: "Register online at jeemain.nta.nic.in; upload documents; pay fee (INR 1000 boys/INR 800 girls); download admit card.", frequency: "Twice a year (January & April sessions).", officialWebsite: "https://jeemain.nta.nic.in", importantDates: [{ event: "Session 1 Registration", date: "November" }, { event: "Session 1 Exam", date: "January" }, { event: "Session 2 Exam", date: "April" }], preparationTips: "Master NCERT thoroughly; practice previous year papers; take mock tests; focus on time management and accuracy.", avgDifficulty: "Hard" },
    { name: "JEE Advanced", category: "Engineering", conductingBody: "IIT (rotating zones)", description: "The entrance exam for admission to the Indian Institutes of Technology (IITs), considered one of the toughest exams globally.", eligibility: "Top 2.5 lakh JEE Main rank holders; 10+2 with PCM; two consecutive attempts.", examPattern: "Two papers (3 hours each); objective + numerical problems; 360 marks total; negative marking; covers PCM.", syllabus: "Advanced level Class 11-12 Physics, Chemistry, Mathematics.", applicationProcess: "Register at jeeadv.ac.in after JEE Main results; pay fee; choose exam center.", frequency: "Once a year (May/June).", officialWebsite: "https://jeeadv.ac.in", importantDates: [{ event: "Registration", date: "April" }, { event: "Exam", date: "May/June" }, { event: "Result", date: "June" }], preparationTips: "Deep conceptual understanding; solve Irodov, HC Verma; regular mock tests; analyze mistakes thoroughly.", avgDifficulty: "Hard" },
    { name: "NEET (UG)", category: "Medical", conductingBody: "National Testing Agency (NTA)", description: "National Eligibility cum Entrance Test for admission to MBBS, BDS, and other medical courses in India.", eligibility: "10+2 with Physics, Chemistry, Biology/Biotechnology; minimum 50% (40% for reserved); 17 years age.", examPattern: "Pen-and-paper; 200 questions (50 each Physics, Chemistry, Botany, Zoology); 180 to attempt; 720 marks; 3 hours; +4/-1.", syllabus: "Class 11-12 Physics, Chemistry, Biology (NCERT).", applicationProcess: "Register at neet.nta.nic.in; upload documents; pay fee (INR 1700 general); download admit card.", frequency: "Once a year (May).", officialWebsite: "https://neet.nta.nic.in", importantDates: [{ event: "Registration", date: "March" }, { event: "Exam", date: "May" }, { event: "Result", date: "June" }], preparationTips: "Master NCERT Biology; regular revision; practice MCQs; focus on Biology (50% weightage); take full mock tests.", avgDifficulty: "Hard" },
    { name: "CAT (Common Admission Test)", category: "Management", conductingBody: "IIMs (rotating)", description: "The entrance exam for admission to the Indian Institutes of Management and 1000+ B-schools in India.", eligibility: "Bachelor's degree with 50% (45% for reserved); final-year students eligible; no age limit.", examPattern: "Computer-based; 66 questions; 198 marks; 2 hours; 3 sections (VARL, DILR, QA); +3/-1.", syllabus: "Verbal Ability & Reading Comprehension; Data Interpretation & Logical Reasoning; Quantitative Ability.", applicationProcess: "Register at iimcat.ac.in; pay fee (INR 2400 general); schedule test slot; download admit card.", frequency: "Once a year (November).", officialWebsite: "https://iimcat.ac.in", importantDates: [{ event: "Registration", date: "August-September" }, { event: "Exam", date: "November" }, { event: "Result", date: "January" }], preparationTips: "Build strong fundamentals in QA; daily reading for VARC; practice DILR puzzles; take 40+ mock tests; analyze each thoroughly.", avgDifficulty: "Hard" },
    { name: "GRE (Graduate Record Examinations)", category: "Language/Aptitude", conductingBody: "ETS", description: "A standardized test for admission to graduate programs worldwide, especially in the US, for master's and doctoral programs.", eligibility: "No formal eligibility; typically taken by graduates aiming for master's/PhD abroad.", examPattern: "Computer-based; ~1h 58min; Analytical Writing, Verbal Reasoning, Quantitative Reasoning; scored 260-340.", syllabus: "Analytical Writing (essay); Verbal (reading, vocabulary); Quant (arithmetic, algebra, geometry, data analysis).", applicationProcess: "Create ETS account; select test date/center; pay USD 220; take test; send scores to 4 free schools.", frequency: "Multiple times a year (computer-based, year-round).", officialWebsite: "https://www.ets.org/gre", importantDates: [{ event: "Available", date: "Year-round" }], preparationTips: "Build vocabulary daily; practice timed sections; use official ETS material; focus on quantitative fundamentals; write practice essays.", avgDifficulty: "Moderate" },
    { name: "IELTS (International English Language Testing System)", category: "Language", conductingBody: "British Council, IDP, Cambridge", description: "The world's most popular English proficiency test for study, work, and migration to English-speaking countries.", eligibility: "Open to all; no minimum age (16+ recommended); valid for 2 years.", examPattern: "Four sections: Listening (30 min), Reading (60 min), Writing (60 min), Speaking (11-14 min); band score 0-9.", syllabus: "Listening: 4 recordings; Reading: 3 passages; Writing: 2 tasks; Speaking: 3-part interview.", applicationProcess: "Register at ieltsidp.com or britishcouncil.org; pay INR 17,000; select test date/location.", frequency: "Multiple dates per month (48 days/year for paper-based).", officialWebsite: "https://www.ielts.org", importantDates: [{ event: "Test dates", date: "Multiple per month" }], preparationTips: "Practice all four skills daily; use Cambridge IELTS books; record yourself speaking; learn time management for reading; get feedback on writing.", avgDifficulty: "Moderate" },
    { name: "TOEFL (Test of English as a Foreign Language)", category: "Language", conductingBody: "ETS", description: "An English proficiency test accepted by 11,000+ universities worldwide, primarily for US admissions.", eligibility: "Open to all non-native English speakers; valid for 2 years.", examPattern: "Internet-based (iBT): Reading, Listening, Speaking, Writing; ~2 hours; scored 0-120.", syllabus: "Reading: 3-4 passages; Listening: lectures/conversations; Speaking: 4 tasks; Writing: 2 tasks.", applicationProcess: "Create ETS account; register for a test date; pay USD 185-265; choose test center or home edition.", frequency: "More than 60 dates per year.", officialWebsite: "https://www.ets.org/toefl", importantDates: [{ event: "Test dates", date: "Multiple per week" }], preparationTips: "Practice note-taking for listening; type essays under time limits; use official TPO tests; build academic vocabulary; speak clearly with structure.", avgDifficulty: "Moderate" },
    { name: "GMAT (Graduate Management Admission Test)", category: "Management", conductingBody: "GMAC", description: "A standardized test for admission to global MBA and business master's programs.", eligibility: "Open to all; typically taken by graduates with work experience aiming for MBA.", examPattern: "Computer-adaptive; 2h 15min; Quantitative, Verbal, Data Insights; scored 205-805.", syllabus: "Quant: problem-solving; Verbal: reading, critical reasoning, sentence correction; Data Insights: data sufficiency, multi-source reasoning.", applicationProcess: "Create mba.com account; schedule test; pay USD 275; take at center or online.", frequency: "Year-round (5 attempts/year max).", officialWebsite: "https://www.mba.com", importantDates: [{ event: "Available", date: "Year-round" }], preparationTips: "Master data sufficiency; practice with official guides; build endurance with full mocks; focus on time management; analyze mistakes.", avgDifficulty: "Hard" },
    { name: "SAT (Scholastic Assessment Test)", category: "Aptitude", conductingBody: "College Board", description: "A standardized test for undergraduate admissions, primarily to US colleges and universities.", eligibility: "Open to high school students; typically taken in Class 11-12.", examPattern: "Digital; ~2h 14min; Reading & Writing + Math; scored 400-1600; adaptive.", syllabus: "Reading & Writing: comprehension, grammar, vocabulary; Math: algebra, advanced math, problem-solving, data analysis.", applicationProcess: "Create College Board account; register at sat.org; pay USD 60 (USD 103 for India); choose test date/center.", frequency: "7 times a year (March, May, June, August, October, November, December).", officialWebsite: "https://satsuite.collegeboard.org", importantDates: [{ event: "Test dates", date: "7 times/year" }], preparationTips: "Use Khan Academy Official SAT Practice; master calculator use; practice with Bluebook app; focus on algebra; read widely.", avgDifficulty: "Moderate" },
    { name: "GATE (Graduate Aptitude Test in Engineering)", category: "Engineering", conductingBody: "IISc Bangalore & IITs", description: "An entrance exam for M.Tech/ME admissions in India and recruitment in PSUs; also accepted by some foreign universities.", eligibility: "Bachelor's/Master's in relevant engineering/science field; no age limit.", examPattern: "Computer-based; 3 hours; 65 questions; 100 marks; MCQs, MSQs, NAT; +1/+2 correct, -1/3 for wrong MCQs.", syllabus: "Subject-specific (23 papers) + General Aptitude (15%).", applicationProcess: "Register at gate.iitk.ac.in (or rotating institute); pay fee (INR 1850 general); download admit card.", frequency: "Once a year (February).", officialWebsite: "https://gate.iitk.ac.in", importantDates: [{ event: "Registration", date: "August-September" }, { event: "Exam", date: "February" }, { event: "Result", date: "March" }], preparationTips: "Understand the syllabus and weightage; practice previous 15 years' papers; focus on core concepts; use standard textbooks; take mock tests.", avgDifficulty: "Hard" },
  ]

  for (const e of examsData) {
    const existing = await db.exam.findFirst({ where: { name: e.name } })
    if (!existing) {
      await db.exam.create({
        data: {
          ...e,
          importantDates: JSON.stringify(e.importantDates),
        },
      })
    }
  }
  console.log("Exams created:", examsData.length)

  // ---------- Scholarships ----------
  const scholarshipsData = [
    { name: "Fulbright-Nehru Master's Fellowships", provider: "USIEF", countryId: usCountry?.id, amount: "Full tuition + living stipend + travel", eligibility: "Indian citizens with bachelor's; 3+ years experience; admission to US master's program; 50% minimum.", deadline: "May (annual)", description: "Prestigious fellowship for outstanding Indians to pursue master's degrees at US institutions.", type: "Government", level: "PG", officialLink: "https://www.usief.org.in" },
    { name: "Chevening Scholarships", provider: "UK Government (FCDO)", countryId: gbCountry?.id, amount: "Full tuition + living allowance + travel", eligibility: "Citizens of eligible countries; 2+ years work experience; leadership potential; admission to UK master's.", deadline: "November (annual)", description: "The UK government's global scholarship program funding one-year master's degrees at any UK university.", type: "Government", level: "PG", officialLink: "https://www.chevening.org" },
    { name: "Vanier Canada Graduate Scholarships", provider: "Government of Canada", countryId: caCountry?.id, amount: "CAD 50,000/year for 3 years", eligibility: "Doctoral applicants; demonstrated leadership; high scholarly achievement; nominated by Canadian institution.", deadline: "November (annual)", description: "Attracts world-class doctoral students to Canadian institutions with substantial funding.", type: "Government", level: "DOCTORAL", officialLink: "https://vanier.gc.ca" },
    { name: "DAAD Scholarship", provider: "Deutscher Akademischer Austauschdienst", countryId: deCountry?.id, amount: "EUR 861-1,200/month + tuition + travel", eligibility: "Bachelor's degree; 2+ years experience; admission to German university; English/German proficiency.", deadline: "Varies by program (Oct-Jan)", description: "Germany's leading scholarship for international students pursuing postgraduate degrees in Germany.", type: "Government", level: "PG", officialLink: "https://www.daad.de" },
    { name: "Australia Awards Scholarships", provider: "Australian Government", countryId: auCountry?.id, amount: "Full tuition + living + travel + health", eligibility: "Citizens of eligible countries; admission to participating Australian university; return to home country post-study.", deadline: "April (annual)", description: "Long-term awards for study at Australian universities, building skills and knowledge for development.", type: "Government", level: "All", officialLink: "https://www.australiaawards.gov.au" },
    { name: "Commonwealth Scholarships", provider: "UK Government", countryId: gbCountry?.id, amount: "Full tuition + living allowance + travel", eligibility: "Citizens of Commonwealth countries; bachelor's with upper second class; admission to UK master's/PhD.", deadline: "October (annual)", description: "Scholarships for students from Commonwealth countries to pursue master's and doctoral study in the UK.", type: "Government", level: "All", officialLink: "https://cscuk.fcdo.gov.uk" },
    { name: "Stanford Knight-Hennessy Scholars", provider: "Stanford University", countryId: usCountry?.id, amount: "Full funding for graduate study + living stipend", eligibility: "Any nationality; bachelor's within 7 years; admission to Stanford graduate program; leadership qualities.", deadline: "October (annual)", description: "A premier scholarship program developing a community of scholars to solve global challenges at Stanford.", type: "University", level: "All", officialLink: "https://knight-hennessy.stanford.edu" },
    { name: "Rhodes Scholarship", provider: "University of Oxford", countryId: gbCountry?.id, amount: "Full Oxford tuition + stipend + travel", eligibility: "Outstanding young leaders worldwide; age 18-24; admission to Oxford; exceptional academic record.", deadline: "October (annual)", description: "The world's oldest and most prestigious international scholarship, funding study at the University of Oxford.", type: "University", level: "All", officialLink: "https://www.rhodeshouse.ox.ac.uk" },
    { name: "Central Sector Scheme of Scholarships", provider: "Government of India", countryId: inCountry?.id, amount: "INR 12,000/year (UG), INR 20,000/year (PG)", eligibility: "Indian students; 80+ percentile in 12th; family income < INR 8 lakhs; not receiving other scholarships.", deadline: "September (annual)", description: "National scholarship for meritorious students from lower income groups pursuing higher education in India.", type: "Government", level: "All", officialLink: "https://scholarships.gov.in" },
    { name: "Inlaks Shivdasani Foundation Scholarships", provider: "Inlaks Shivdasani Foundation", countryId: usCountry?.id, amount: "Up to USD 100,000", eligibility: "Indian citizens; below 30; admission to top US/UK/Europe institution; exceptional talent.", deadline: "March (annual)", description: "Scholarships for exceptional Indian students to study at top institutions in North America or Europe.", type: "Private", level: "All", officialLink: "https://www.inlaksfoundation.org" },
  ]

  for (const s of scholarshipsData) {
    const existing = await db.scholarship.findFirst({ where: { name: s.name } })
    if (!existing) {
      await db.scholarship.create({ data: s })
    }
  }
  console.log("Scholarships created:", scholarshipsData.length)

  // ---------- Psychometric Tests ----------
  await createPsychometricTests()

  // ---------- Careers ----------
  // Idempotent seeding of the Global Career Library (~131 careers across
  // 14 categories). Looks up by unique `slug` and creates-or-updates so
  // re-running the seed refreshes existing rows without creating duplicates.
  // Array fields are JSON.stringified to match the schema's String columns.
  let careersCreated = 0
  let careersUpdated = 0
  for (const c of careersData) {
    const existing = await db.career.findUnique({ where: { slug: c.slug } })
    const payload = {
      name: c.name,
      slug: c.slug,
      category: c.category,
      icon: c.icon ?? null,
      summary: c.summary,
      description: c.description,
      workNature: c.workNature,
      keySkills: JSON.stringify(c.keySkills),
      educationPath: JSON.stringify(c.educationPath),
      careerPath: JSON.stringify(c.careerPath),
      avgSalary: c.avgSalary ?? null,
      outlook: c.outlook ?? null,
      relatedFields: JSON.stringify(c.relatedFields),
      relatedExams: c.relatedExams ? JSON.stringify(c.relatedExams) : null,
      pros: c.pros ? JSON.stringify(c.pros) : null,
      cons: c.cons ? JSON.stringify(c.cons) : null,
      isPublished: true,
    }
    if (!existing) {
      await db.career.create({ data: payload })
      careersCreated++
    } else {
      await db.career.update({ where: { id: existing.id }, data: payload })
      careersUpdated++
    }
  }
  console.log(
    `Careers — created: ${careersCreated}, updated: ${careersUpdated}, total in dataset: ${careersData.length}`
  )

  console.log("Seed complete!")
}

async function createPsychometricTests() {
  // Test 1: Career Interest Assessment (RIASEC/Holland based)
  const interestTest = {
    name: "Career Interest Assessment",
    description: "Discover your career interests based on the proven Holland (RIASEC) model. This 24-question assessment identifies your dominant interest types—Realistic, Investigative, Artistic, Social, Enterprising, and Conventional—and matches them to suitable careers and courses.",
    category: "Interest",
    price: 499,
    currency: "INR",
    duration: 20,
    totalQuestions: 24,
    reportIntro: "Based on John Holland's RIASEC theory, your results reveal which of six interest types resonate most with you. People with similar interest profiles tend to thrive in related careers. Use these insights alongside your skills and values to make informed educational and career decisions.",
    scoringLogic: JSON.stringify({
      type: "dimensional",
      dimensions: ["R", "I", "A", "S", "E", "C"],
      labels: {
        R: "Realistic — Doers who enjoy hands-on, mechanical, and outdoor activities",
        I: "Investigative — Thinkers who love analysis, research, and problem-solving",
        A: "Artistic — Creators who value self-expression, creativity, and originality",
        S: "Social — Helpers who thrive on teaching, guiding, and supporting others",
        E: "Enterprising — Persuaders who lead, influence, and drive business",
        C: "Conventional — Organizers who excel at structure, data, and detail",
      },
      careers: {
        R: ["Mechanical Engineer", "Civil Engineer", "Pilot", "Architect", "Electrician", "Automotive Engineer"],
        I: ["Data Scientist", "Research Scientist", "Doctor", "Software Engineer", "Economist", "Biotechnologist"],
        A: ["Graphic Designer", "UX Designer", "Writer", "Architect", "Filmmaker", "Musician"],
        S: ["Teacher", "Counselor", "Nurse", "HR Manager", "Social Worker", "Speech Therapist"],
        E: ["Business Manager", "Marketing Executive", "Lawyer", "Entrepreneur", "Sales Director", "Politician"],
        C: ["Accountant", "Financial Analyst", "Bank Officer", "Operations Manager", "Auditor", "Logistics Coordinator"],
      },
    }),
    questions: JSON.stringify([
      { id: "q1", text: "Operating machinery, tools, or equipment", options: [{ text: "Strongly Dislike", scores: { R: 0 } }, { text: "Dislike", scores: { R: 1 } }, { text: "Unsure", scores: { R: 2 } }, { text: "Like", scores: { R: 3 } }, { text: "Strongly Like", scores: { R: 4 } }] },
      { id: "q2", text: "Investigating how things work scientifically", options: [{ text: "Strongly Dislike", scores: { I: 0 } }, { text: "Dislike", scores: { I: 1 } }, { text: "Unsure", scores: { I: 2 } }, { text: "Like", scores: { I: 3 } }, { text: "Strongly Like", scores: { I: 4 } }] },
      { id: "q3", text: "Creating art, music, or creative writing", options: [{ text: "Strongly Dislike", scores: { A: 0 } }, { text: "Dislike", scores: { A: 1 } }, { text: "Unsure", scores: { A: 2 } }, { text: "Like", scores: { A: 3 } }, { text: "Strongly Like", scores: { A: 4 } }] },
      { id: "q4", text: "Teaching or mentoring others", options: [{ text: "Strongly Dislike", scores: { S: 0 } }, { text: "Dislike", scores: { S: 1 } }, { text: "Unsure", scores: { S: 2 } }, { text: "Like", scores: { S: 3 } }, { text: "Strongly Like", scores: { S: 4 } }] },
      { id: "q5", text: "Leading a team or persuading others", options: [{ text: "Strongly Dislike", scores: { E: 0 } }, { text: "Dislike", scores: { E: 1 } }, { text: "Unsure", scores: { E: 2 } }, { text: "Like", scores: { E: 3 } }, { text: "Strongly Like", scores: { E: 4 } }] },
      { id: "q6", text: "Organizing data, records, or schedules", options: [{ text: "Strongly Dislike", scores: { C: 0 } }, { text: "Dislike", scores: { C: 1 } }, { text: "Unsure", scores: { C: 2 } }, { text: "Like", scores: { C: 3 } }, { text: "Strongly Like", scores: { C: 4 } }] },
      { id: "q7", text: "Building or repairing physical structures", options: [{ text: "Strongly Dislike", scores: { R: 0 } }, { text: "Dislike", scores: { R: 1 } }, { text: "Unsure", scores: { R: 2 } }, { text: "Like", scores: { R: 3 } }, { text: "Strongly Like", scores: { R: 4 } }] },
      { id: "q8", text: "Solving complex mathematical or logical problems", options: [{ text: "Strongly Dislike", scores: { I: 0 } }, { text: "Dislike", scores: { I: 1 } }, { text: "Unsure", scores: { I: 2 } }, { text: "Like", scores: { I: 3 } }, { text: "Strongly Like", scores: { I: 4 } }] },
      { id: "q9", text: "Designing visual concepts or layouts", options: [{ text: "Strongly Dislike", scores: { A: 0 } }, { text: "Dislike", scores: { A: 1 } }, { text: "Unsure", scores: { A: 2 } }, { text: "Like", scores: { A: 3 } }, { text: "Strongly Like", scores: { A: 4 } }] },
      { id: "q10", text: "Helping people solve personal problems", options: [{ text: "Strongly Dislike", scores: { S: 0 } }, { text: "Dislike", scores: { S: 1 } }, { text: "Unsure", scores: { S: 2 } }, { text: "Like", scores: { S: 3 } }, { text: "Strongly Like", scores: { S: 4 } }] },
      { id: "q11", text: "Selling products or promoting ideas", options: [{ text: "Strongly Dislike", scores: { E: 0 } }, { text: "Dislike", scores: { E: 1 } }, { text: "Unsure", scores: { E: 2 } }, { text: "Like", scores: { E: 3 } }, { text: "Strongly Like", scores: { E: 4 } }] },
      { id: "q12", text: "Managing budgets or financial accounts", options: [{ text: "Strongly Dislike", scores: { C: 0 } }, { text: "Dislike", scores: { C: 1 } }, { text: "Unsure", scores: { C: 2 } }, { text: "Like", scores: { C: 3 } }, { text: "Strongly Like", scores: { C: 4 } }] },
      { id: "q13", text: "Working outdoors or with nature", options: [{ text: "Strongly Dislike", scores: { R: 0 } }, { text: "Dislike", scores: { R: 1 } }, { text: "Unsure", scores: { R: 2 } }, { text: "Like", scores: { R: 3 } }, { text: "Strongly Like", scores: { R: 4 } }] },
      { id: "q14", text: "Conducting experiments or research", options: [{ text: "Strongly Dislike", scores: { I: 0 } }, { text: "Dislike", scores: { I: 1 } }, { text: "Unsure", scores: { I: 2 } }, { text: "Like", scores: { I: 3 } }, { text: "Strongly Like", scores: { I: 4 } }] },
      { id: "q15", text: "Performing in front of audiences", options: [{ text: "Strongly Dislike", scores: { A: 0 } }, { text: "Dislike", scores: { A: 1 } }, { text: "Unsure", scores: { A: 2 } }, { text: "Like", scores: { A: 3 } }, { text: "Strongly Like", scores: { A: 4 } }] },
      { id: "q16", text: "Volunteering for community service", options: [{ text: "Strongly Dislike", scores: { S: 0 } }, { text: "Dislike", scores: { S: 1 } }, { text: "Unsure", scores: { S: 2 } }, { text: "Like", scores: { S: 3 } }, { text: "Strongly Like", scores: { S: 4 } }] },
      { id: "q17", text: "Starting your own business venture", options: [{ text: "Strongly Dislike", scores: { E: 0 } }, { text: "Dislike", scores: { E: 1 } }, { text: "Unsure", scores: { E: 2 } }, { text: "Like", scores: { E: 3 } }, { text: "Strongly Like", scores: { E: 4 } }] },
      { id: "q18", text: "Following established procedures and rules", options: [{ text: "Strongly Dislike", scores: { C: 0 } }, { text: "Dislike", scores: { C: 1 } }, { text: "Unsure", scores: { C: 2 } }, { text: "Like", scores: { C: 3 } }, { text: "Strongly Like", scores: { C: 4 } }] },
      { id: "q19", text: "Working with electronics or computers (hardware)", options: [{ text: "Strongly Dislike", scores: { R: 0 } }, { text: "Dislike", scores: { R: 1 } }, { text: "Unsure", scores: { R: 2 } }, { text: "Like", scores: { R: 3 } }, { text: "Strongly Like", scores: { R: 4 } }] },
      { id: "q20", text: "Analyzing data to find patterns", options: [{ text: "Strongly Dislike", scores: { I: 0 } }, { text: "Dislike", scores: { I: 1 } }, { text: "Unsure", scores: { I: 2 } }, { text: "Like", scores: { I: 3 } }, { text: "Strongly Like", scores: { I: 4 } }] },
      { id: "q21", text: "Writing stories, poems, or articles", options: [{ text: "Strongly Dislike", scores: { A: 0 } }, { text: "Dislike", scores: { A: 1 } }, { text: "Unsure", scores: { A: 2 } }, { text: "Like", scores: { A: 3 } }, { text: "Strongly Like", scores: { A: 4 } }] },
      { id: "q22", text: "Caring for the sick or elderly", options: [{ text: "Strongly Dislike", scores: { S: 0 } }, { text: "Dislike", scores: { S: 1 } }, { text: "Unsure", scores: { S: 2 } }, { text: "Like", scores: { S: 3 } }, { text: "Strongly Like", scores: { S: 4 } }] },
      { id: "q23", text: "Negotiating deals or contracts", options: [{ text: "Strongly Dislike", scores: { E: 0 } }, { text: "Dislike", scores: { E: 1 } }, { text: "Unsure", scores: { E: 2 } }, { text: "Like", scores: { E: 3 } }, { text: "Strongly Like", scores: { E: 4 } }] },
      { id: "q24", text: "Maintaining detailed records and files", options: [{ text: "Strongly Dislike", scores: { C: 0 } }, { text: "Dislike", scores: { C: 1 } }, { text: "Unsure", scores: { C: 2 } }, { text: "Like", scores: { C: 3 } }, { text: "Strongly Like", scores: { C: 4 } }] },
    ]),
  }

  // Test 2: Personality Assessment (Big Five based)
  const personalityTest = {
    name: "Personality Profile Assessment",
    description: "Understand your personality through the scientifically validated Big Five (OCEAN) model. This 20-question assessment measures Openness, Conscientiousness, Extraversion, Agreeableness, and Neuroticism to reveal how your traits shape your ideal work environment and career fit.",
    category: "Personality",
    price: 399,
    currency: "INR",
    duration: 15,
    totalQuestions: 20,
    reportIntro: "The Big Five personality model is the most scientifically validated framework for understanding personality. Your scores across five dimensions—Openness, Conscientiousness, Extraversion, Agreeableness, and Emotional Stability—reveal your natural tendencies and the work environments where you'll flourish.",
    scoringLogic: JSON.stringify({
      type: "dimensional",
      dimensions: ["O", "C", "E", "A", "N"],
      labels: {
        O: "Openness — Curiosity, imagination, and openness to new experiences",
        C: "Conscientiousness — Organization, discipline, and dependability",
        E: "Extraversion — Sociability, energy, and assertiveness",
        A: "Agreeableness — Warmth, cooperation, and compassion",
        N: "Emotional Sensitivity — Responsiveness to stress (lower = more resilient)",
      },
      careers: {
        O: ["Researcher", "Designer", "Entrepreneur", "Writer", "Innovation Lead", "Architect"],
        C: ["Project Manager", "Accountant", "Surgeon", "Quality Analyst", "Auditor", "Operations Head"],
        E: ["Sales Manager", "Event Planner", "PR Executive", "Teacher", "Politician", "Hospitality Manager"],
        A: ["Counselor", "Nurse", "HR Professional", "Social Worker", "Therapist", "Customer Success Manager"],
        N: ["Crisis Manager", "Air Traffic Controller", "Emergency Responder", "Stock Trader", "Journalist"],
      },
    }),
    questions: JSON.stringify([
      { id: "p1", text: "I have a vivid imagination and rich ideas.", options: [{ text: "Strongly Disagree", scores: { O: 1 } }, { text: "Disagree", scores: { O: 2 } }, { text: "Neutral", scores: { O: 3 } }, { text: "Agree", scores: { O: 4 } }, { text: "Strongly Agree", scores: { O: 5 } }] },
      { id: "p2", text: "I keep things organized and follow plans.", options: [{ text: "Strongly Disagree", scores: { C: 1 } }, { text: "Disagree", scores: { C: 2 } }, { text: "Neutral", scores: { C: 3 } }, { text: "Agree", scores: { C: 4 } }, { text: "Strongly Agree", scores: { C: 5 } }] },
      { id: "p3", text: "I feel energized around other people.", options: [{ text: "Strongly Disagree", scores: { E: 1 } }, { text: "Disagree", scores: { E: 2 } }, { text: "Neutral", scores: { E: 3 } }, { text: "Agree", scores: { E: 4 } }, { text: "Strongly Agree", scores: { E: 5 } }] },
      { id: "p4", text: "I genuinely care about others' feelings.", options: [{ text: "Strongly Disagree", scores: { A: 1 } }, { text: "Disagree", scores: { A: 2 } }, { text: "Neutral", scores: { A: 3 } }, { text: "Agree", scores: { A: 4 } }, { text: "Strongly Agree", scores: { A: 5 } }] },
      { id: "p5", text: "I often feel stressed or worried.", options: [{ text: "Strongly Disagree", scores: { N: 5 } }, { text: "Disagree", scores: { N: 4 } }, { text: "Neutral", scores: { N: 3 } }, { text: "Agree", scores: { N: 2 } }, { text: "Strongly Agree", scores: { N: 1 } }] },
      { id: "p6", text: "I love exploring new ideas and concepts.", options: [{ text: "Strongly Disagree", scores: { O: 1 } }, { text: "Disagree", scores: { O: 2 } }, { text: "Neutral", scores: { O: 3 } }, { text: "Agree", scores: { O: 4 } }, { text: "Strongly Agree", scores: { O: 5 } }] },
      { id: "p7", text: "I pay attention to details and finish tasks.", options: [{ text: "Strongly Disagree", scores: { C: 1 } }, { text: "Disagree", scores: { C: 2 } }, { text: "Neutral", scores: { C: 3 } }, { text: "Agree", scores: { C: 4 } }, { text: "Strongly Agree", scores: { C: 5 } }] },
      { id: "p8", text: "I enjoy being the center of attention.", options: [{ text: "Strongly Disagree", scores: { E: 1 } }, { text: "Disagree", scores: { E: 2 } }, { text: "Neutral", scores: { E: 3 } }, { text: "Agree", scores: { E: 4 } }, { text: "Strongly Agree", scores: { E: 5 } }] },
      { id: "p9", text: "I try to understand others' perspectives.", options: [{ text: "Strongly Disagree", scores: { A: 1 } }, { text: "Disagree", scores: { A: 2 } }, { text: "Neutral", scores: { A: 3 } }, { text: "Agree", scores: { A: 4 } }, { text: "Strongly Agree", scores: { A: 5 } }] },
      { id: "p10", text: "I stay calm under pressure.", options: [{ text: "Strongly Disagree", scores: { N: 5 } }, { text: "Disagree", scores: { N: 4 } }, { text: "Neutral", scores: { N: 3 } }, { text: "Agree", scores: { N: 2 } }, { text: "Strongly Agree", scores: { N: 1 } }] },
      { id: "p11", text: "I enjoy thinking about abstract ideas.", options: [{ text: "Strongly Disagree", scores: { O: 1 } }, { text: "Disagree", scores: { O: 2 } }, { text: "Neutral", scores: { O: 3 } }, { text: "Agree", scores: { O: 4 } }, { text: "Strongly Agree", scores: { O: 5 } }] },
      { id: "p12", text: "I work hard to achieve my goals.", options: [{ text: "Strongly Disagree", scores: { C: 1 } }, { text: "Disagree", scores: { C: 2 } }, { text: "Neutral", scores: { C: 3 } }, { text: "Agree", scores: { C: 4 } }, { text: "Strongly Agree", scores: { C: 5 } }] },
      { id: "p13", text: "I start conversations with strangers.", options: [{ text: "Strongly Disagree", scores: { E: 1 } }, { text: "Disagree", scores: { E: 2 } }, { text: "Neutral", scores: { E: 3 } }, { text: "Agree", scores: { E: 4 } }, { text: "Strongly Agree", scores: { E: 5 } }] },
      { id: "p14", text: "I trust people easily.", options: [{ text: "Strongly Disagree", scores: { A: 1 } }, { text: "Disagree", scores: { A: 2 } }, { text: "Neutral", scores: { A: 3 } }, { text: "Agree", scores: { A: 4 } }, { text: "Strongly Agree", scores: { A: 5 } }] },
      { id: "p15", text: "My moods change frequently.", options: [{ text: "Strongly Disagree", scores: { N: 5 } }, { text: "Disagree", scores: { N: 4 } }, { text: "Neutral", scores: { N: 3 } }, { text: "Agree", scores: { N: 2 } }, { text: "Strongly Agree", scores: { N: 1 } }] },
      { id: "p16", text: "I prefer variety over routine.", options: [{ text: "Strongly Disagree", scores: { O: 1 } }, { text: "Disagree", scores: { O: 2 } }, { text: "Neutral", scores: { O: 3 } }, { text: "Agree", scores: { O: 4 } }, { text: "Strongly Agree", scores: { O: 5 } }] },
      { id: "p17", text: "I plan ahead rather than improvise.", options: [{ text: "Strongly Disagree", scores: { C: 1 } }, { text: "Disagree", scores: { C: 2 } }, { text: "Neutral", scores: { C: 3 } }, { text: "Agree", scores: { C: 4 } }, { text: "Strongly Agree", scores: { C: 5 } }] },
      { id: "p18", text: "I take charge in group situations.", options: [{ text: "Strongly Disagree", scores: { E: 1 } }, { text: "Disagree", scores: { E: 2 } }, { text: "Neutral", scores: { E: 3 } }, { text: "Agree", scores: { E: 4 } }, { text: "Strongly Agree", scores: { E: 5 } }] },
      { id: "p19", text: "I go out of my way to help others.", options: [{ text: "Strongly Disagree", scores: { A: 1 } }, { text: "Disagree", scores: { A: 2 } }, { text: "Neutral", scores: { A: 3 } }, { text: "Agree", scores: { A: 4 } }, { text: "Strongly Agree", scores: { A: 5 } }] },
      { id: "p20", text: "I handle setbacks with resilience.", options: [{ text: "Strongly Disagree", scores: { N: 5 } }, { text: "Disagree", scores: { N: 4 } }, { text: "Neutral", scores: { N: 3 } }, { text: "Agree", scores: { N: 2 } }, { text: "Strongly Agree", scores: { N: 1 } }] },
    ]),
  }

  // Test 3: Aptitude Assessment
  const aptitudeTest = {
    name: "Career Aptitude Assessment",
    description: "Measure your natural aptitudes across verbal, numerical, and logical reasoning domains. This 15-question timed assessment helps identify your cognitive strengths and matches them to career fields where you're likely to excel.",
    category: "Aptitude",
    price: 599,
    currency: "INR",
    duration: 15,
    totalQuestions: 15,
    reportIntro: "Aptitude refers to your natural potential to learn and perform specific tasks. Your scores across verbal, numerical, and logical reasoning reveal where your cognitive strengths lie. Strong aptitude in an area often means faster learning and greater satisfaction in related careers.",
    scoringLogic: JSON.stringify({
      type: "correctness",
      dimensions: ["V", "N", "L"],
      labels: {
        V: "Verbal Reasoning — Understanding, analyzing, and using language effectively",
        N: "Numerical Reasoning — Working with numbers, data, and quantitative patterns",
        L: "Logical Reasoning — Identifying patterns, deducing conclusions, and solving problems",
      },
      careers: {
        V: ["Lawyer", "Journalist", "Content Strategist", "Public Relations", "Teacher", "Editor"],
        N: ["Data Analyst", "Accountant", "Financial Analyst", "Actuary", "Statistician", "Economist"],
        L: ["Software Engineer", "Systems Analyst", "Operations Researcher", "Logistics Manager", "Research Scientist", "Detective"],
      },
    }),
    questions: JSON.stringify([
      { id: "a1", dimension: "V", text: "Choose the word most similar to 'BENEVOLENT':", options: [{ text: "Hostile", scores: {}, correct: false }, { text: "Kind", scores: {}, correct: true }, { text: "Greedy", scores: {}, correct: false }, { text: "Lazy", scores: {}, correct: false }] },
      { id: "a2", dimension: "N", text: "If a shirt costs ₹800 after a 20% discount, what was the original price?", options: [{ text: "₹960", scores: {}, correct: false }, { text: "₹1,000", scores: {}, correct: true }, { text: "₹1,200", scores: {}, correct: false }, { text: "₹820", scores: {}, correct: false }] },
      { id: "a3", dimension: "L", text: "Find the next number: 2, 6, 12, 20, 30, ?", options: [{ text: "40", scores: {}, correct: false }, { text: "42", scores: {}, correct: true }, { text: "44", scores: {}, correct: false }, { text: "36", scores: {}, correct: false }] },
      { id: "a4", dimension: "V", text: "'EPHEMERAL' means most nearly:", options: [{ text: "Eternal", scores: {}, correct: false }, { text: "Short-lived", scores: {}, correct: true }, { text: "Bright", scores: {}, correct: false }, { text: "Heavy", scores: {}, correct: false }] },
      { id: "a5", dimension: "N", text: "What is 15% of 240?", options: [{ text: "30", scores: {}, correct: false }, { text: "36", scores: {}, correct: true }, { text: "40", scores: {}, correct: false }, { text: "24", scores: {}, correct: false }] },
      { id: "a6", dimension: "L", text: "If CAT = 24, DOG = 26, then FOX = ?", options: [{ text: "42", scores: {}, correct: false }, { text: "45", scores: {}, correct: true }, { text: "48", scores: {}, correct: false }, { text: "50", scores: {}, correct: false }] },
      { id: "a7", dimension: "V", text: "Choose the antonym of 'VERBOSE':", options: [{ text: "Talkative", scores: {}, correct: false }, { text: "Concise", scores: {}, correct: true }, { text: "Loud", scores: {}, correct: false }, { text: "Wordy", scores: {}, correct: false }] },
      { id: "a8", dimension: "N", text: "A train travels 360 km in 4 hours. What is its speed in km/h?", options: [{ text: "80", scores: {}, correct: false }, { text: "90", scores: {}, correct: true }, { text: "100", scores: {}, correct: false }, { text: "120", scores: {}, correct: false }] },
      { id: "a9", dimension: "L", text: "Which shape does not belong: Circle, Sphere, Square, Cylinder?", options: [{ text: "Circle", scores: {}, correct: false }, { text: "Sphere", scores: {}, correct: false }, { text: "Square", scores: {}, correct: true }, { text: "Cylinder", scores: {}, correct: false }] },
      { id: "a10", dimension: "V", text: "Rearrange 'LISTEN' to form another meaningful word:", options: [{ text: "TINSEL", scores: {}, correct: false }, { text: "SILENT", scores: {}, correct: true }, { text: "ENLIST", scores: {}, correct: false }, { text: "Both SILENT and ENLIST", scores: {}, correct: false }] },
      { id: "a11", dimension: "N", text: "If 3 workers complete a job in 12 days, how many days will 4 workers take?", options: [{ text: "8", scores: {}, correct: false }, { text: "9", scores: {}, correct: true }, { text: "10", scores: {}, correct: false }, { text: "16", scores: {}, correct: false }] },
      { id: "a12", dimension: "L", text: "Complete the analogy: Book : Author :: Painting : ?", options: [{ text: "Canvas", scores: {}, correct: false }, { text: "Artist", scores: {}, correct: true }, { text: "Brush", scores: {}, correct: false }, { text: "Gallery", scores: {}, correct: false }] },
      { id: "a13", dimension: "V", text: "Choose the correctly spelled word:", options: [{ text: "Accomodation", scores: {}, correct: false }, { text: "Accommodation", scores: {}, correct: true }, { text: "Acommodation", scores: {}, correct: false }, { text: "Acomodation", scores: {}, correct: false }] },
      { id: "a14", dimension: "N", text: "The average of 5 numbers is 18. If one number is removed, the average becomes 16. What is the removed number?", options: [{ text: "22", scores: {}, correct: false }, { text: "24", scores: {}, correct: true }, { text: "26", scores: {}, correct: false }, { text: "20", scores: {}, correct: false }] },
      { id: "a15", dimension: "L", text: "If all Bloops are Razzies and some Razzies are Lazzies, then:", options: [{ text: "All Bloops are Lazzies", scores: {}, correct: false }, { text: "Some Bloops may be Lazzies", scores: {}, correct: true }, { text: "No Bloops are Lazzies", scores: {}, correct: false }, { text: "All Razzies are Bloops", scores: {}, correct: false }] },
    ]),
  }

  // Test 4: Career Direction Test
  const directionTest = {
    name: "Career Direction Compass",
    description: "A holistic assessment combining your work-style preferences, values, and motivations to recommend a clear career direction. This 16-question test is perfect for students unsure about which field to pursue after 10th or 12th.",
    category: "Career",
    price: 349,
    currency: "INR",
    duration: 12,
    totalQuestions: 16,
    reportIntro: "This assessment blends your preferred work environment, core values, and motivational drivers to suggest broad career directions. Think of it as a compass—it points you toward fields worth exploring, which you can refine with the Interest and Aptitude assessments.",
    scoringLogic: JSON.stringify({
      type: "dimensional",
      dimensions: ["TECH", "BIZ", "CARE", "CREATE", "STUDY"],
      labels: {
        TECH: "Technology & Engineering — Building systems, solving technical problems",
        BIZ: "Business & Commerce — Leading, managing, and driving enterprise",
        CARE: "People & Care — Helping, healing, and supporting others",
        CREATE: "Creative & Design — Expressing ideas through art and innovation",
        STUDY: "Research & Academia — Discovering knowledge and teaching",
      },
      careers: {
        TECH: ["Software Engineer", "Mechanical Engineer", "Data Scientist", "Architect", "Electronics Engineer"],
        BIZ: ["Business Manager", "Chartered Accountant", "Marketing Professional", "Entrepreneur", "Investment Banker"],
        CARE: ["Doctor", "Nurse", "Teacher", "Counselor", "Physiotherapist"],
        CREATE: ["Graphic Designer", "UX/UI Designer", "Filmmaker", "Content Creator", "Architect"],
        STUDY: ["Research Scientist", "Professor", "Data Researcher", "Lab Analyst", "Policy Researcher"],
      },
    }),
    questions: JSON.stringify([
      { id: "d1", text: "I enjoy taking things apart to understand how they work.", options: [{ text: "Not me", scores: { TECH: 0 } }, { text: "A little", scores: { TECH: 1 } }, { text: "Somewhat", scores: { TECH: 2 } }, { text: "Very much", scores: { TECH: 3 } }] },
      { id: "d2", text: "I'm interested in starting or running a business.", options: [{ text: "Not me", scores: { BIZ: 0 } }, { text: "A little", scores: { BIZ: 1 } }, { text: "Somewhat", scores: { BIZ: 2 } }, { text: "Very much", scores: { BIZ: 3 } }] },
      { id: "d3", text: "I feel fulfilled when I help people in need.", options: [{ text: "Not me", scores: { CARE: 0 } }, { text: "A little", scores: { CARE: 1 } }, { text: "Somewhat", scores: { CARE: 2 } }, { text: "Very much", scores: { CARE: 3 } }] },
      { id: "d4", text: "I love expressing ideas through art, music, or writing.", options: [{ text: "Not me", scores: { CREATE: 0 } }, { text: "A little", scores: { CREATE: 1 } }, { text: "Somewhat", scores: { CREATE: 2 } }, { text: "Very much", scores: { CREATE: 3 } }] },
      { id: "d5", text: "I'm curious to research and discover new knowledge.", options: [{ text: "Not me", scores: { STUDY: 0 } }, { text: "A little", scores: { STUDY: 1 } }, { text: "Somewhat", scores: { STUDY: 2 } }, { text: "Very much", scores: { STUDY: 3 } }] },
      { id: "d6", text: "Coding or working with computers excites me.", options: [{ text: "Not me", scores: { TECH: 0 } }, { text: "A little", scores: { TECH: 1 } }, { text: "Somewhat", scores: { TECH: 2 } }, { text: "Very much", scores: { TECH: 3 } }] },
      { id: "d7", text: "I'm good with numbers, money, and analysis.", options: [{ text: "Not me", scores: { BIZ: 0 } }, { text: "A little", scores: { BIZ: 1 } }, { text: "Somewhat", scores: { BIZ: 2 } }, { text: "Very much", scores: { BIZ: 3 } }] },
      { id: "d8", text: "Teaching or mentoring others energizes me.", options: [{ text: "Not me", scores: { CARE: 0 } }, { text: "A little", scores: { CARE: 1 } }, { text: "Somewhat", scores: { CARE: 2 } }, { text: "Very much", scores: { CARE: 3 } }] },
      { id: "d9", text: "I notice aesthetics—colors, layouts, and design.", options: [{ text: "Not me", scores: { CREATE: 0 } }, { text: "A little", scores: { CREATE: 1 } }, { text: "Somewhat", scores: { CREATE: 2 } }, { text: "Very much", scores: { CREATE: 3 } }] },
      { id: "d10", text: "Reading academic books and papers appeals to me.", options: [{ text: "Not me", scores: { STUDY: 0 } }, { text: "A little", scores: { STUDY: 1 } }, { text: "Somewhat", scores: { STUDY: 2 } }, { text: "Very much", scores: { STUDY: 3 } }] },
      { id: "d11", text: "I like building or fixing physical things.", options: [{ text: "Not me", scores: { TECH: 0 } }, { text: "A little", scores: { TECH: 1 } }, { text: "Somewhat", scores: { TECH: 2 } }, { text: "Very much", scores: { TECH: 3 } }] },
      { id: "d12", text: "I enjoy negotiating and persuading people.", options: [{ text: "Not me", scores: { BIZ: 0 } }, { text: "A little", scores: { BIZ: 1 } }, { text: "Somewhat", scores: { BIZ: 2 } }, { text: "Very much", scores: { BIZ: 3 } }] },
      { id: "d13", text: "Healthcare and wellbeing topics interest me.", options: [{ text: "Not me", scores: { CARE: 0 } }, { text: "A little", scores: { CARE: 1 } }, { text: "Somewhat", scores: { CARE: 2 } }, { text: "Very much", scores: { CARE: 3 } }] },
      { id: "d14", text: "I'd enjoy a career in media, film, or content.", options: [{ text: "Not me", scores: { CREATE: 0 } }, { text: "A little", scores: { CREATE: 1 } }, { text: "Somewhat", scores: { CREATE: 2 } }, { text: "Very much", scores: { CREATE: 3 } }] },
      { id: "d15", text: "I'd like to contribute to science and discovery.", options: [{ text: "Not me", scores: { STUDY: 0 } }, { text: "A little", scores: { STUDY: 1 } }, { text: "Somewhat", scores: { STUDY: 2 } }, { text: "Very much", scores: { STUDY: 3 } }] },
      { id: "d16", text: "Solving logical puzzles and brainteasers is fun.", options: [{ text: "Not me", scores: { TECH: 0 } }, { text: "A little", scores: { TECH: 1 } }, { text: "Somewhat", scores: { TECH: 2 } }, { text: "Very much", scores: { TECH: 3 } }] },
    ]),
  }

  for (const t of [interestTest, personalityTest, aptitudeTest, directionTest]) {
    const existing = await db.psychometricTest.findFirst({ where: { name: t.name } })
    if (!existing) {
      await db.psychometricTest.create({ data: t as any })
    }
  }
  console.log("Psychometric tests created: 4")

  // ---------- Careers (Global Career Library) ----------
  // Inspired by careermilestone.edumilestones.com/global-career-library.
  // ~100+ real careers across 14 categories, each with summary, work nature,
  // key skills, education path, a 3-stage career roadmap, salary, outlook,
  // related course fields (for linking to universities), related exams, pros/cons.
  let careersCreated = 0
  for (const c of careersData) {
    const existing = await db.career.findUnique({ where: { slug: c.slug } })
    if (existing) {
      // Update in place to keep data fresh on re-seed.
      await db.career.update({
        where: { slug: c.slug },
        data: {
          name: c.name,
          category: c.category,
          icon: c.icon ?? null,
          summary: c.summary,
          description: c.description,
          workNature: c.workNature,
          keySkills: JSON.stringify(c.keySkills),
          educationPath: JSON.stringify(c.educationPath),
          careerPath: JSON.stringify(c.careerPath),
          avgSalary: c.avgSalary ?? null,
          outlook: c.outlook ?? null,
          relatedFields: JSON.stringify(c.relatedFields),
          relatedExams: c.relatedExams ? JSON.stringify(c.relatedExams) : null,
          pros: c.pros ? JSON.stringify(c.pros) : null,
          cons: c.cons ? JSON.stringify(c.cons) : null,
        },
      })
      continue
    }
    await db.career.create({
      data: {
        name: c.name,
        slug: c.slug,
        category: c.category,
        icon: c.icon ?? null,
        summary: c.summary,
        description: c.description,
        workNature: c.workNature,
        keySkills: JSON.stringify(c.keySkills),
        educationPath: JSON.stringify(c.educationPath),
        careerPath: JSON.stringify(c.careerPath),
        avgSalary: c.avgSalary ?? null,
        outlook: c.outlook ?? null,
        relatedFields: JSON.stringify(c.relatedFields),
        relatedExams: c.relatedExams ? JSON.stringify(c.relatedExams) : null,
        pros: c.pros ? JSON.stringify(c.pros) : null,
        cons: c.cons ? JSON.stringify(c.cons) : null,
      },
    })
    careersCreated++
  }
  console.log("Careers created:", careersCreated)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
