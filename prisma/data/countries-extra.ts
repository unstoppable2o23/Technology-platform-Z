// Extra countries for the EduCompass database.
// Shape mirrors the Country create input. Array fields (documentsRequired,
// popularCourses, intakeMonths) are kept as real JS arrays — the seed script
// will JSON.stringify them before writing to SQLite.

export interface CountrySeed {
  name: string
  code: string
  flagEmoji: string
  region: string
  capital: string
  currency: string
  language: string
  about: string
  educationSystem: string
  visaProcess: string
  postStudyWork: string
  costOfLiving: string
  tuitionRange: string
  admissionCycle: string
  documentsRequired: string[]
  popularCourses: string[]
  intakeMonths: string[]
  workWhileStudy: string
}

export const extraCountries: CountrySeed[] = [
  {
    name: "France",
    code: "FR",
    flagEmoji: "🇫🇷",
    region: "Europe",
    capital: "Paris",
    currency: "EUR (€)",
    language: "French, English",
    about: "France combines academic excellence with rich culture and relatively low public-university tuition. It is a global hub for business, fashion, and engineering education.",
    educationSystem:
      "Bachelor's degrees (Licence) take 3 years; Master's 2 years; PhDs 3-5 years. Public universities charge low tuition for EU students and capped rates for non-EU students, with many English-taught master's programs available.",
    visaProcess:
      "Apply for a long-stay student visa (VLS-TS) after receiving an admission letter from a French institution. Proof of funds (~EUR 615/month), health insurance, and a Campus France registration (for some countries) are required. Processing takes 2-4 weeks.",
    postStudyWork:
      "Graduates may apply for the APS (Autorisation Provisoire de Séjour) — a 12-month residence permit to seek work. A change-of-status to a talent passport or work permit is possible once employed.",
    costOfLiving: "EUR 10,000-15,000 per year (Paris is significantly more expensive).",
    tuitionRange:
      "EUR 2,770/year (UG) and EUR 3,770/year (PG) for non-EU at public universities; business schools charge EUR 10,000-50,000/year.",
    admissionCycle:
      "Primary intake September; applications via Études en France (for some countries) or directly via Parcoursup/university portals. Deadlines: Dec-Apr.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (blocked account or sponsor)",
      "Health insurance (CPAM)",
      "Campus France registration",
      "Academic transcripts (translated)",
      "French/English proficiency (TCF/DELF/IELTS/TOEFL)",
      "Proof of accommodation",
    ],
    popularCourses: ["Business (MBA/MIM)", "Luxury Management", "Engineering", "Fashion Design", "Political Science"],
    intakeMonths: ["September", "January"],
    workWhileStudy: "Up to 964 hours/year (~20 hours/week) for international students.",
  },
  {
    name: "Netherlands",
    code: "NL",
    flagEmoji: "🇳🇱",
    region: "Europe",
    capital: "Amsterdam",
    currency: "EUR (€)",
    language: "Dutch, English",
    about: "The Netherlands offers a high quality of life, English-taught programs at all levels, and a strong international outlook, making it a popular European study destination.",
    educationSystem:
      "Bachelor's degrees take 3 years; Master's 1-2 years; PhDs 4 years. Over 2,100 programs are taught in English. Research universities and universities of applied sciences form the dual system.",
    visaProcess:
      "The host university applies for the Entry Visa (MVV) and residence permit (VVR) on the student's behalf. Proof of funds (~EUR 14,476/year) and tuberculosis tests (for some nationalities) are required. Processing takes 2-4 weeks.",
    postStudyWork:
      "The Orientation Year (Zoekjaar) permit allows graduates to stay for one year to find a job or start a business. Skilled work leads to a highly skilled migrant residence permit.",
    costOfLiving: "EUR 10,000-15,000 per year.",
    tuitionRange:
      "EUR 8,000-15,000/year for EU/EEA; EUR 10,000-20,000/year for non-EU at research universities; university colleges may charge more.",
    admissionCycle:
      "Primary intake September; a smaller February intake at some universities. Deadlines: Jan 15 (numerus fixus), Apr-May (rolling).",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (EUR 14,476/year)",
      "Health insurance",
      "Academic transcripts",
      "English proficiency (IELTS/TOEFL)",
      "MVV/VVR application via university",
    ],
    popularCourses: ["Computer Science", "Business Administration", "Engineering", "Data Science", "International Relations"],
    intakeMonths: ["September", "February"],
    workWhileStudy: "Up to 16 hours/week with a work permit; full-time in summer (Jun-Aug).",
  },
  {
    name: "Singapore",
    code: "SG",
    flagEmoji: "🇸🇬",
    region: "Asia",
    capital: "Singapore",
    currency: "SGD (S$)",
    language: "English",
    about: "Singapore is Asia's premier education hub with world-class universities, strong industry-academia links, and a safe, multicultural environment.",
    educationSystem:
      "Bachelor's degrees take 3-4 years; Master's 1-2 years; PhDs 4-5 years. Universities offer broad-based curricula with honors tracks, and polytechnics offer 3-year diplomas.",
    visaProcess:
      "The university applies for a Student's Pass on the student's behalf via the SOLAR system after enrollment confirmation. An in-principle approval letter is issued before arrival. Processing takes 2-4 weeks.",
    postStudyWork:
      "Graduates may apply for a Long-Term Visit Pass (LTVP, up to 1 year) to seek employment. An Employment Pass (EP) is required once employed; tech and finance sectors are major recruiters.",
    costOfLiving: "SGD 14,000-24,000 per year.",
    tuitionRange:
      "SGD 31,000-40,000/year (international, non-subsidized); tuition grants reduce fees in exchange for a 3-year work bond.",
    admissionCycle:
      "Primary intake August; some universities offer a January intake. Deadlines: Oct-Mar for August intake.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "SOLAR Student's Pass application",
      "Proof of funds",
      "Academic transcripts",
      "English proficiency (IELTS/TOEFL)",
      "Medical insurance",
    ],
    popularCourses: ["Computer Science", "Business", "Engineering", "Data Science", "Finance"],
    intakeMonths: ["August", "January"],
    workWhileStudy: "Up to 16 hours/week during term; full-time during vacations (with approval).",
  },
  {
    name: "Ireland",
    code: "IE",
    flagEmoji: "🇮🇪",
    region: "Europe",
    capital: "Dublin",
    currency: "EUR (€)",
    language: "English, Irish",
    about: "Ireland offers English-medium education, a friendly culture, and is home to European headquarters of major tech and pharma companies — strong pathways to post-study work.",
    educationSystem:
      "Bachelor's degrees take 3-4 years; Master's 1-2 years; PhDs 3-4 years. The National Framework of Qualifications (NFQ) standardizes levels across universities, institutes of technology, and technological universities.",
    visaProcess:
      "Apply for a Long Stay 'D' visa after receiving an offer and paying fees. Proof of funds (EUR 7,000-10,000), private medical insurance, and a letter of enrollment are required. Processing takes 4-8 weeks.",
    postStudyWork:
      "The Third Level Graduate Scheme allows graduates with a Level 8+ qualification to stay for 1-2 years to seek employment. A Critical Skills Employment Permit is available for in-demand roles.",
    costOfLiving: "EUR 10,000-15,000 per year (Dublin is notably more expensive).",
    tuitionRange:
      "EUR 9,000-25,000/year for EU; EUR 10,000-35,000/year for non-EU (higher for medicine/business).",
    admissionCycle:
      "Primary intake September; some institutions offer a January/February intake. Applications via CAO for UG or directly to institutions for PG.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of fees paid",
      "Proof of funds",
      "Private medical insurance",
      "Academic transcripts",
      "English proficiency (IELTS/TOEFL)",
    ],
    popularCourses: ["Computer Science", "Business", "Pharma & Biotech", "Data Analytics", "Engineering"],
    intakeMonths: ["September", "January"],
    workWhileStudy: "Up to 20 hours/week during term; 40 hours/week during vacations.",
  },
  {
    name: "New Zealand",
    code: "NZ",
    flagEmoji: "🇳🇿",
    region: "Oceania",
    capital: "Wellington",
    currency: "NZD (NZ$)",
    language: "English",
    about: "New Zealand offers high-quality education in a safe, scenic environment with strong post-study work rights and a clear path to residency.",
    educationSystem:
      "Bachelor's degrees take 3 years (4 for honours); Master's 1-2 years; PhDs 3-4 years. Eight universities form a unified system; institutes of technology offer vocational and applied degrees.",
    visaProcess:
      "Apply for a Student Visa after receiving an Offer of Place. Proof of funds (NZD 20,000/year living + tuition), health insurance, and a chest X-ray (for some) are required. Processing takes 4-6 weeks.",
    postStudyWork:
      "The Post-Study Work Visa allows 1-3 years of work depending on the qualification level and study location. Doctoral graduates may work for 3 years. A pathway to skilled migrant residency.",
    costOfLiving: "NZD 18,000-25,000 per year.",
    tuitionRange:
      "NZD 22,000-40,000/year for UG; NZD 26,000-50,000/year for PG (higher for medicine/veterinary).",
    admissionCycle:
      "Primary intakes February and July; some institutions offer November intake. Deadlines: Oct-Nov (Feb), Apr-May (Jul).",
    documentsRequired: [
      "Valid passport",
      "Offer of Place",
      "Proof of funds (NZD 20,000/year + tuition)",
      "Health insurance",
      "Chest X-ray (for some nationalities)",
      "Academic transcripts",
      "English proficiency (IELTS/PTE)",
    ],
    popularCourses: ["Agriculture & Forestry", "Nursing", "Engineering", "IT", "Hospitality"],
    intakeMonths: ["February", "July", "November"],
    workWhileStudy: "Up to 20 hours/week during term; full-time during holidays.",
  },
  {
    name: "United Arab Emirates",
    code: "AE",
    flagEmoji: "🇦🇪",
    region: "Asia",
    capital: "Abu Dhabi",
    currency: "AED (د.إ)",
    language: "Arabic, English",
    about: "The UAE has rapidly built a global education hub in Dubai and Abu Dhabi with branch campuses of leading universities, English-medium instruction, and tax-free post-study work opportunities.",
    educationSystem:
      "Bachelor's degrees take 3-4 years; Master's 1-2 years; PhDs 3-5 years. Both local institutions and international branch campuses (US, UK, Australian, French) operate, often following their parent curriculum.",
    visaProcess:
      "Apply for a Student Residence Visa sponsored by the university after admission. A medical fitness test and health insurance are required. Processing takes 2-4 weeks after arrival on an entry permit.",
    postStudyWork:
      "Graduates can apply for a job exploration visa (6-12 months) or transition to an employment residence visa sponsored by an employer. Free zones like DIFC and DWTC host many graduate employers.",
    costOfLiving: "AED 30,000-60,000 per year (Sharjah cheaper than Dubai/Abu Dhabi).",
    tuitionRange:
      "AED 40,000-100,000/year (UG); AED 50,000-120,000/year (PG) depending on institution and program.",
    admissionCycle:
      "Primary intake September; many universities offer January/February and May intakes. Rolling applications at most private institutions.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Visa sponsorship form from university",
      "Medical fitness test",
      "Health insurance",
      "Academic transcripts (attested)",
      "English proficiency (IELTS/TOEFL)",
    ],
    popularCourses: ["Business (MBA)", "Engineering", "Computer Science", "Architecture", "Hospitality"],
    intakeMonths: ["September", "January", "May"],
    workWhileStudy: "Part-time work permitted on-campus and at approved locations with a labor permit.",
  },
  {
    name: "Japan",
    code: "JP",
    flagEmoji: "🇯🇵",
    region: "Asia",
    capital: "Tokyo",
    currency: "JPY (¥)",
    language: "Japanese, English",
    about: "Japan blends tradition with cutting-edge technology. It offers research-strong universities, generous MEXT scholarships, and growing numbers of English-taught programs.",
    educationSystem:
      "Bachelor's degrees take 4 years (6 for medicine); Master's 2 years; PhDs 3-5 years. Top national universities (former Imperial Universities) lead research output. Many graduate programs are taught in English.",
    visaProcess:
      "Apply for a College Student Visa after receiving a Certificate of Eligibility (CoE) from the university. Proof of funds (~JPY 1.5-2 million/year) and a sponsor are required. Processing takes 1-3 months.",
    postStudyWork:
      "Graduates may switch to a Designated Activities visa for up to 1 year of job hunting. A work visa (Engineer/Humanities/International Services) is the typical next step. Recent policy favors STEM graduates.",
    costOfLiving: "JPY 1.2-2 million per year (Tokyo highest; regional cities cheaper).",
    tuitionRange:
      "JPY 535,800-820,000/year at national universities (same for all students); private universities charge JPY 1-1.5 million/year.",
    admissionCycle:
      "Primary intake April; many graduate programs offer October (fall) intake. Applications: Aug-Jan for April, Mar-Jul for October.",
    documentsRequired: [
      "Valid passport",
      "Certificate of Eligibility (CoE)",
      "Admission letter",
      "Proof of funds / sponsor",
      "Academic transcripts",
      "Japanese (JLPT) or English proficiency",
      "Health certificate (some)",
    ],
    popularCourses: ["Engineering", "Computer Science", "Robotics", "Business", "Life Sciences"],
    intakeMonths: ["April", "October"],
    workWhileStudy: "Up to 28 hours/week during term; up to 8 hours/day during breaks (with permission).",
  },
  {
    name: "China",
    code: "CN",
    flagEmoji: "🇨🇳",
    region: "Asia",
    capital: "Beijing",
    currency: "CNY (¥)",
    language: "Chinese, English",
    about: "China invests heavily in higher education, with Project 985/211 and Double First-Class universities now ranked among the world's best. English-taught MBBS and engineering programs attract many international students.",
    educationSystem:
      "Bachelor's degrees take 4 years (5-6 for medicine); Master's 2-3 years; PhDs 3-4 years. Top institutions are research-intensive; growing number of English-medium programs across disciplines.",
    visaProcess:
      "Apply for an X1 visa (long study) or X2 visa (short study) after receiving a JW201/JW202 form and admission letter from the university. Processing takes 2-4 weeks; residence permit applied for after arrival.",
    postStudyWork:
      "Graduates can apply for a 2-year work permit to seek employment, especially in free trade zones. Z visa (work visa) is the standard employment route. STEM and language graduates are in demand.",
    costOfLiving: "CNY 30,000-60,000 per year (Beijing/Shanghai higher; smaller cities lower).",
    tuitionRange:
      "CNY 22,000-45,000/year (UG, non-medical); CNY 30,000-50,000/year (PG); MBBS in English CNY 30,000-50,000/year.",
    admissionCycle:
      "Primary intake September; some universities offer a March intake. Applications: Nov-Jun for September, Sep-Jan for March.",
    documentsRequired: [
      "Valid passport",
      "JW201/JW202 form",
      "Admission letter",
      "Physical examination form",
      "Proof of funds",
      "Academic transcripts (notarized)",
      "HSK (Chinese) or English proficiency",
    ],
    popularCourses: ["Engineering", "Medicine (MBBS)", "Computer Science", "Business", "Chinese Language"],
    intakeMonths: ["September", "March"],
    workWhileStudy: "Limited; off-campus work requires permission. On-campus assistantships are common.",
  },
  {
    name: "South Korea",
    code: "KR",
    flagEmoji: "🇰🇷",
    region: "Asia",
    capital: "Seoul",
    currency: "KRW (₩)",
    language: "Korean, English",
    about: "South Korea is a leader in technology, media, and engineering education, with strong government scholarship programs (KGSP/GKS) and a growing number of English-taught programs.",
    educationSystem:
      "Bachelor's degrees take 4 years (6 for medicine); Master's 2 years; PhDs 3-4 years. Universities follow a 2-semester system; SKY universities (Seoul National, Korea, Yonsei) are highly prestigious.",
    visaProcess:
      "Apply for a D-2 student visa after receiving admission and a CAS-like confirmation from the university. Proof of funds (~KRW 20 million/year) and a sponsor are required. Processing takes 2-4 weeks.",
    postStudyWork:
      "Graduates can switch to a D-10 job-seeker visa (up to 6 months, extendable to 2 years), then an E-7 work visa. Korea offers a points-based permanent residency route for high-skilled workers.",
    costOfLiving: "KRW 8-15 million per year (Seoul highest).",
    tuitionRange:
      "KRW 4-7 million/year (national universities); KRW 7-12 million/year (private, UG); higher for medicine and business.",
    admissionCycle:
      "Primary intakes March and September; some universities offer September-only for international programs. Deadlines: Sep-Nov (Mar), Apr-May (Sep).",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (KRW 20 million/year)",
      "Academic transcripts (apostilled)",
      "Korean (TOPIK) or English proficiency",
      "Self-introduction & study plan",
    ],
    popularCourses: ["Engineering", "Computer Science", "Business", "Korean Studies", "Media & Communications"],
    intakeMonths: ["March", "September"],
    workWhileStudy: "Up to 20 hours/week (undergrad) or 30 hours/week (grad) with permission; full-time in breaks.",
  },
  {
    name: "Switzerland",
    code: "CH",
    flagEmoji: "🇨🇭",
    region: "Europe",
    capital: "Bern",
    currency: "CHF (Fr)",
    language: "German, French, English",
    about: "Switzerland is home to ETH Zurich and EPFL — world leaders in STEM — and offers high salaries, low tuition at public universities, and a multilingual European experience.",
    educationSystem:
      "Bachelor's degrees take 3 years; Master's 1.5-2 years; PhDs 3-5 years (often treated as employment). Public universities charge low tuition; programs offered in German, French, Italian, and English.",
    visaProcess:
      "EU/EFTA students do not need a visa. Others apply for a long-stay visa at the Swiss embassy after receiving admission. Proof of funds (~CHF 21,000/year) and health insurance are required. Processing takes 6-12 weeks.",
    postStudyWork:
      "Graduates get a 6-month extension to seek employment. Work permits are subject to quota for non-EU nationals but favored for STEM graduates. PhD holders often transition directly to employment.",
    costOfLiving: "CHF 18,000-28,000 per year (highest in Europe).",
    tuitionRange:
      "CHF 500-1,500/semester at public universities (ETH, EPFL, etc.); private institutions may charge CHF 30,000-80,000/year.",
    admissionCycle:
      "Primary intakes September (autumn) and February (spring) at most institutions. Deadlines: Feb-Apr (autumn), Sep-Nov (spring).",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (CHF 21,000/year)",
      "Health insurance",
      "Academic transcripts (translated)",
      "Language proficiency (German/French/English)",
    ],
    popularCourses: ["Engineering", "Hospitality & Tourism", "Computer Science", "Finance", "Pharma & Life Sciences"],
    intakeMonths: ["September", "February"],
    workWhileStudy: "Up to 15 hours/week during term; full-time during holidays (EU/EFTA unrestricted).",
  },
  {
    name: "Sweden",
    code: "SE",
    flagEmoji: "🇸🇪",
    region: "Europe",
    capital: "Stockholm",
    currency: "SEK (kr)",
    language: "Swedish, English",
    about: "Sweden is known for sustainability, innovation, and student-centric learning. Universities offer many English-taught master's programs and a relaxed, eco-conscious lifestyle.",
    educationSystem:
      "Bachelor's degrees take 3 years; Master's 1-2 years; PhDs 4 years (usually salaried). The Bologna system applies; English-taught master's programs are abundant across disciplines.",
    visaProcess:
      "Non-EU students apply for a residence permit for higher education after paying the first tuition installment. Proof of funds (SEK 10,584/month) and health insurance are required. Processing takes 1-3 months.",
    postStudyWork:
      "Graduates can apply for a 6-month permit to look for work or start a business. A work permit is the next step; Sweden offers a clear path to permanent residency after 4 years of work.",
    costOfLiving: "SEK 95,000-110,000 per year.",
    tuitionRange:
      "Free for EU/EEA/Swiss citizens; SEK 80,000-295,000/year for non-EU (varies by program; medicine and design higher).",
    admissionCycle:
      "Primary intake autumn (August); a smaller spring (January) intake. Applications via universityadmissions.se. Deadlines: mid-Jan (autumn), mid-Aug (spring).",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of first tuition payment",
      "Proof of funds (SEK 10,584/month)",
      "Health insurance",
      "Academic transcripts",
      "English proficiency (IELTS/TOEFL)",
    ],
    popularCourses: ["Sustainability", "Computer Science", "Engineering", "Design", "Business"],
    intakeMonths: ["August", "January"],
    workWhileStudy: "No hour limit (with a residence permit); realistically part-time during term.",
  },
  {
    name: "Italy",
    code: "IT",
    flagEmoji: "🇮🇹",
    region: "Europe",
    capital: "Rome",
    currency: "EUR (€)",
    language: "Italian, English",
    about: "Italy is the birthplace of the modern university (Bologna) and offers affordable public education, world-class design and architecture schools, and rich cultural heritage.",
    educationSystem:
      "Bachelor's degrees (Laurea) take 3 years; Master's (Laurea Magistrale) 2 years; PhDs 3-4 years. Public universities charge low income-based tuition; many English-taught programs available at all levels.",
    visaProcess:
      "Apply for a Type D long-stay visa after pre-enrollment at an Italian university. Proof of funds (~EUR 5,829/year), health insurance, and a Declaration of Value of prior qualifications are required. Processing takes 3-8 weeks.",
    postStudyWork:
      "Graduates can convert their student permit to a residence permit for job seeking (up to 12 months). Once employed, a work permit (Permesso per Motivi di Lavoro) is issued.",
    costOfLiving: "EUR 8,000-14,000 per year (Northern cities and Rome higher than the South).",
    tuitionRange:
      "EUR 0-3,000/year at public universities (income-based); private and design schools (Bocconi, Polimi) EUR 12,000-20,000/year.",
    admissionCycle:
      "Primary intake September/October; some universities offer February intake. Pre-enrollment via Universitaly: Feb-Jul.",
    documentsRequired: [
      "Valid passport",
      "Pre-enrollment letter",
      "Declaration of Value of qualifications",
      "Proof of funds (EUR 5,829/year)",
      "Health insurance",
      "Academic transcripts (legalized)",
      "Italian/English proficiency (CILS/IELTS)",
    ],
    popularCourses: ["Design & Architecture", "Business", "Engineering", "Fashion", "Arts & Humanities"],
    intakeMonths: ["September", "February"],
    workWhileStudy: "Up to 20 hours/week with a work permit; 1,040 hours/year maximum.",
  },
  {
    name: "Spain",
    code: "ES",
    flagEmoji: "🇪🇸",
    region: "Europe",
    capital: "Madrid",
    currency: "EUR (€)",
    language: "Spanish, English",
    about: "Spain offers affordable education, sunny climate, and strong business, hospitality, and engineering programs. Several Spanish universities rank among Europe's best.",
    educationSystem:
      "Bachelor's degrees (Grado) take 4 years; Master's 1-2 years; PhDs 3-5 years. Public universities charge regulated fees; many English-taught programs especially in business and STEM.",
    visaProcess:
      "Apply for a long-stay student visa at the Spanish consulate after admission. Proof of funds (~EUR 6,000/year), health insurance, and a clean criminal record certificate are required. Processing takes 4-8 weeks.",
    postStudyWork:
      "Graduates can apply for a residence permit to look for work or start a business for up to 12 months (recent 'Ley de Startups'). A work permit is required once employed.",
    costOfLiving: "EUR 8,000-13,000 per year (Madrid and Barcelona higher).",
    tuitionRange:
      "EUR 700-2,000/year for EU at public universities; EUR 6,000-15,000/year for non-EU at public; private EUR 10,000-25,000/year.",
    admissionCycle:
      "Primary intake September; some universities offer a February intake. Deadlines: Jan-Jun (September), Sep-Nov (February).",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (EUR 6,000/year)",
      "Health insurance",
      "Criminal record certificate",
      "Academic transcripts (homologated)",
      "Spanish (DELE) or English proficiency",
    ],
    popularCourses: ["Business", "Engineering", "Tourism & Hospitality", "Architecture", "Renewable Energy"],
    intakeMonths: ["September", "February"],
    workWhileStudy: "Up to 20 hours/week with a work permit; full-time during holidays with approval.",
  },
  {
    name: "Malaysia",
    code: "MY",
    flagEmoji: "🇲🇾",
    region: "Asia",
    capital: "Kuala Lumpur",
    currency: "MYR (RM)",
    language: "Malay, English",
    about: "Malaysia is an affordable Asian education hub with branch campuses of UK, Australian, and US universities alongside top public institutions. English-medium instruction is widespread.",
    educationSystem:
      "Bachelor's degrees take 3-4 years; Master's 1-2 years; PhDs 3-5 years. Public universities, private universities, and foreign branch campuses all operate; many programs offer dual UK/Australian degrees.",
    visaProcess:
      "Apply for a Student Pass via the EMGS (Education Malaysia Global Services) portal after admission. Medical screening and health insurance are required. Processing takes 4-8 weeks.",
    postStudyWork:
      "Graduates can apply for an Employment Pass sponsored by a Malaysian employer. Recent policies allow skilled graduates to stay up to 1 year to seek work in selected sectors.",
    costOfLiving: "MYR 14,000-24,000 per year (Kuala Lumpur higher).",
    tuitionRange:
      "MYR 10,000-25,000/year (public); MYR 25,000-60,000/year (private & branch campuses, UG); PG higher.",
    admissionCycle:
      "Primary intakes February, July, and September; private institutions often have rolling intakes.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "EMGS Student Pass application",
      "Medical screening report",
      "Health insurance",
      "Academic transcripts",
      "English proficiency (IELTS/TOEFL/MUET)",
    ],
    popularCourses: ["Business", "Engineering", "Computer Science", "Medicine", "Hospitality & Tourism"],
    intakeMonths: ["February", "July", "September"],
    workWhileStudy: "Up to 20 hours/week during term in selected sectors (with approval).",
  },
  {
    name: "Hong Kong",
    code: "HK",
    flagEmoji: "🇭🇰",
    region: "Asia",
    capital: "Hong Kong",
    currency: "HKD (HK$)",
    language: "Chinese, English",
    about: "Hong Kong hosts several world top-100 universities with English-medium instruction, strong links to mainland China, and a vibrant international finance sector.",
    educationSystem:
      "Bachelor's degrees take 4 years; Master's 1-2 years; PhDs 3-4 years. Eight publicly funded universities (UGC-funded) follow a credit-based system; English is the primary medium of instruction.",
    visaProcess:
      "The university sponsors the student visa/entry permit application after admission. Proof of funds and a local sponsor (often the university) are required. Processing takes 4-6 weeks.",
    postStudyWork:
      "Graduates of UGC-funded institutions may stay for 24 months under the Immigration Arrangements for Non-local Graduates (IANG) to work or start a business, freely changeable between employers.",
    costOfLiving: "HKD 80,000-130,000 per year (housing is the largest cost).",
    tuitionRange:
      "HKD 145,000-182,000/year (UG, non-local); HKD 150,000-300,000/year (PG) depending on program.",
    admissionCycle:
      "Primary intake September; some universities offer a January intake for select programs. Deadlines: Oct-Jan (Sep), Jul-Sep (Jan).",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Visa sponsorship by university",
      "Proof of funds",
      "Academic transcripts",
      "English proficiency (IELTS/TOEFL)",
      "Local sponsor form",
    ],
    popularCourses: ["Business & Finance", "Computer Science", "Engineering", "Law", "Medicine"],
    intakeMonths: ["September", "January"],
    workWhileStudy: "Up to 20 hours/week during term; full-time during summer (Jun-Aug) with permission.",
  },
  // ---------- Medical-study destinations ----------
  {
    name: "Georgia",
    code: "GE",
    flagEmoji: "🇬🇪",
    region: "Asia/Caucasus",
    capital: "Tbilisi",
    currency: "Georgian Lari (GEL)",
    language: "Georgian, English (medical programs)",
    about:
      "Georgia has become a popular destination for international students pursuing an MBBS-equivalent medical degree, thanks to affordable English-medium programs, globally recognised universities, and a safe European environment.",
    educationSystem:
      "Medical (MD) programs last 6 years and are taught in English at most private and several public universities. The degree is recognised by WHO, ECFMG (USMLE-eligible), and the Medical Council of India (NMC) subject to screening-test requirements.",
    visaProcess:
      "International students receive a university invitation letter and apply for a study visa (D3) at a Georgian embassy. On arrival, a residence permit is arranged through the university. Processing takes 1-3 weeks.",
    postStudyWork:
      "Graduates may apply for a residence permit to seek work. Georgia is not in the EU, but the MD degree is recognised across the EEA and many countries, enabling further licensure.",
    costOfLiving: "GEL 8,000-15,000 per year (very affordable).",
    tuitionRange: "USD 4,000-8,000/year for English-medium MD programs.",
    admissionCycle:
      "Two intakes: Autumn (September) and Spring (February). Rolling admissions at most private universities.",
    documentsRequired: [
      "Valid passport",
      "Invitation/offer letter",
      "10+2 transcripts with Biology",
      "NEET scorecard (for Indian students)",
      "Medical fitness certificate",
      "Passport photos",
      "HIV test report",
    ],
    popularCourses: ["Medicine (MD)", "Dentistry", "Pharmacy", "Nursing", "Business"],
    intakeMonths: ["September", "February"],
    workWhileStudy:
      "Students may work part-time; in practice most focus on studies. No formal hour cap on a student residence permit.",
  },
  {
    name: "Philippines",
    code: "PH",
    flagEmoji: "🇵🇭",
    region: "Asia",
    capital: "Manila",
    currency: "Philippine Peso (PHP)",
    language: "English, Filipino",
    about:
      "The Philippines is one of the largest providers of English-medium medical education in Asia, with a US-style curriculum that makes its MD degree popular among international students aiming for the USMLE or practice in India.",
    educationSystem:
      "Medical education follows the American pattern: a pre-med BS (e.g. Biology, Psychology) followed by a 4-year Doctor of Medicine (MD) program. Many universities offer a combined BS-MD track. The degree is recognised by WHO, ECFMG, and the NMC (India).",
    visaProcess:
      "Students enter on a 9(a) tourist visa and convert to a Special Study Permit (SSP) or student visa after enrolment. Requirements include the university notice of admission, proof of funds, and a medical exam.",
    postStudyWork:
      "Graduates may pursue residency in the Philippines or return home for licensure. The US-aligned curriculum makes USMLE and US residency a common pathway.",
    costOfLiving: "PHP 150,000-250,000 per year.",
    tuitionRange: "USD 3,000-8,000/year for MD (varies by university).",
    admissionCycle:
      "Main intake August/September; some universities offer January intake. BS pre-med intakes in June and November.",
    documentsRequired: [
      "Valid passport",
      "Notice of admission",
      "10+2 transcripts (PCB)",
      "NEET scorecard (for Indian students)",
      "Apostilled documents",
      "Medical certificate",
      "Police clearance",
    ],
    popularCourses: ["Medicine (MD)", "Nursing", "Dentistry", "Pharmacy", "Public Health"],
    intakeMonths: ["August", "January", "June"],
    workWhileStudy:
      "Part-time work allowed up to 20 hours/week on a student permit; off-campus requires permission.",
  },
  {
    name: "Kyrgyzstan",
    code: "KG",
    flagEmoji: "🇰🇬",
    region: "Asia/Central Asia",
    capital: "Bishkek",
    currency: "Kyrgyzstani Som (KGS)",
    language: "Kyrgyz, Russian, English (medical programs)",
    about:
      "Kyrgyzstan offers very affordable English-medium medical education and is a growing destination for international students seeking an MBBS-equivalent degree at low cost.",
    educationSystem:
      "The MD program lasts 6 years (including internship) and is taught in English at several universities. Degrees are recognised by WHO, ECFMG, and the NMC (India) subject to screening-test requirements.",
    visaProcess:
      "Students receive an invitation letter from the university and apply for a student visa at a Kyrgyz embassy. On arrival, registration is completed through the university. Processing takes 1-2 weeks.",
    postStudyWork:
      "Limited local opportunities; most graduates return home or pursue postgraduation elsewhere. The MD degree enables licensure pathways in India, the US, and other countries.",
    costOfLiving: "KGS 60,000-120,000 per year (very affordable).",
    tuitionRange: "USD 2,500-5,000/year for English-medium MD programs.",
    admissionCycle:
      "Primary intake September; some universities offer February intake.",
    documentsRequired: [
      "Valid passport",
      "Invitation letter",
      "10+2 transcripts with Biology",
      "NEET scorecard (for Indian students)",
      "Medical fitness certificate",
      "Passport photos",
      "Birth certificate (apostilled)",
    ],
    popularCourses: ["Medicine (MD)", "Dentistry", "Nursing", "Pharmacy", "Pediatrics"],
    intakeMonths: ["September", "February"],
    workWhileStudy:
      "Part-time work is permitted but limited; international students typically focus on studies.",
  },
  {
    name: "Russia",
    code: "RU",
    flagEmoji: "🇷🇺",
    region: "Europe/Asia",
    capital: "Moscow",
    currency: "Russian Ruble (RUB)",
    language: "Russian, English (medical programs)",
    about:
      "Russia has a long tradition of medical education and offers English-medium MD programs at a reasonable cost, with globally recognised degrees and strong clinical training.",
    educationSystem:
      "Medical (MD/MBBS-equivalent) programs last 6 years, including clinical internship. Many universities offer English-medium tracks for the first 3 years, with Russian-language clinicals thereafter. Degrees are recognised by WHO, ECFMG, and the NMC (India).",
    visaProcess:
      "Students receive a university invitation and apply for a study visa at a Russian embassy. On arrival, a multi-entry student visa and registration are arranged through the university. Processing takes 2-4 weeks.",
    postStudyWork:
      "Graduates may apply for a work permit or pursue postgraduation. The MD degree is recognised worldwide, enabling licensure in India, the US, the UK, and the EU subject to local exams.",
    costOfLiving: "RUB 200,000-400,000 per year (Moscow/St Petersburg higher).",
    tuitionRange: "USD 4,000-9,000/year for English-medium MD programs.",
    admissionCycle:
      "Primary intake September; some universities offer February intake. Applications open January-August.",
    documentsRequired: [
      "Valid passport",
      "Invitation letter",
      "10+2 transcripts with Biology",
      "NEET scorecard (for Indian students)",
      "HIV test report",
      "Medical fitness certificate",
      "Passport photos",
      "Birth certificate (apostilled)",
    ],
    popularCourses: ["Medicine (MD)", "Dentistry", "Pharmacy", "Nursing", "Pediatrics"],
    intakeMonths: ["September", "February"],
    workWhileStudy:
      "Students may work part-time with university permission; full-time during holidays.",
  },
]
