// Expansion set of 13 country-guidance records for the EduCompass database.
// Shape mirrors the existing Country record (see scripts/ref-country-sample.json).
// Array fields (documentsRequired, popularCourses, intakeMonths, prBenefits,
// officialPortals, inDemandOccupations) are kept as real JS values — the sync
// script will JSON.stringify them before writing to the database.
//
// Content is general guidance written from well-established public knowledge.
// Figures marked "approx" are rounded 2024-25 exchange-rate estimates
// (EUR ~₹90, DKK ~₹13, NOK ~₹8.5, PLN ~₹22, CZK ~₹3.7, HUF ~₹0.22,
// TWD ~₹2.6, SAR ~₹22.5, QAR ~₹23, ZAR ~₹4.7). Students should always
// verify current rules with official sources.

export type NewCountry = {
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
  englishRequirement: string
  officialPortals: { name: string; url: string }[]
  whyCountry: {
    jobOpportunities: string
    immigrantSeats: string
    recessionInfo: string
    yearsToCitizenship: string
  }
  prBenefits: string[]
  inDemandOccupations: { count: number; occupations: string[] }
  prPathways: string
}

const expansionCountries = [
  // ------------------------------------------------------------------ FINLAND
  {
    name: "Finland",
    code: "FI",
    flagEmoji: "🇫🇮",
    region: "Europe",
    capital: "Helsinki",
    currency: "EUR (€)",
    language: "Finnish, Swedish, English",
    about:
      "Finland is consistently ranked among the world's best education systems, with safe cities, pristine nature and a strong technology industry (Nokia's legacy, plus major gaming and telecom firms). Universities and Universities of Applied Sciences (UAS) offer hundreds of English-taught degrees, and the country actively recruits international graduates to stay and work.",
    educationSystem:
      "Bologna system: Bachelor's 3-3.5 years, Master's 2 years, PhD ~4 years. Two sectors: research universities and Universities of Applied Sciences (AMK/UAS). Hundreds of English-taught Bachelor's and Master's programs; Finnish/Swedish is mainly needed for local-facing fields.",
    visaProcess:
      "Apply online for a residence permit for studies through the Finnish Immigration Service (Migri), ideally before travel. Key documents: admission letter, proof of funds (approx EUR 800/month as of recent years; verify the current amount), health insurance and a valid passport. Processing is commonly 1-3 months. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates can apply for an extended residence permit to look for work or start a business — valid for 2 years (extended from 1 year in 2022). After finding work, standard work-based residence permits lead to permanent residence (P permit).",
    costOfLiving:
      "Approx EUR 9,600-13,200/year (₹8.5-12 lakh approx). Helsinki is notably pricier than student cities like Tampere, Oulu or Lappeenranta; student housing and subsidised student meals keep costs manageable.",
    tuitionRange:
      "Free for EU/EEA citizens. Non-EU students have paid tuition since autumn 2017: approx EUR 4,000-18,000/year depending on institution and level (UAS programs are often cheaper than research universities). Fee waivers and scholarships are common (often 25-100% tuition waivers) — verify current rules per university.",
    admissionCycle:
      "Main intake August/September; a smaller January intake exists at some UAS. Joint application windows are typically early January (for the autumn start) and September (for January-start programs); many English programs also use university-specific deadlines (Nov-Mar). Verify each program's deadline.",
    documentsRequired: [
      "Valid passport",
      "Admission letter from a Finnish institution",
      "Proof of funds (approx EUR 800/month; Migri account or bank statement)",
      "Health insurance",
      "Academic transcripts and certificates",
      "English proficiency proof (IELTS/TOEFL where required)",
      "Passport-style photographs",
    ],
    popularCourses: [
      "Computer Science & Software Engineering",
      "Electrical & Telecommunications Engineering",
      "Mechanical Engineering",
      "Data Science & AI",
      "Business & International Management",
      "Education & Pedagogy",
      "Environmental & Energy Engineering",
      "Nursing & Healthcare",
    ],
    intakeMonths: ["August", "September", "January"],
    workWhileStudy:
      "International students may work an average of 30 hours/week (averaged over a month; individual weeks may exceed this) — verify the current limit on migri.fi.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.0-6.5 (or TOEFL iBT 79-92 or accepted equivalents); Finnish/Swedish-taught programs ask for national language certificates. Verify exact scores per program.",
    officialPortals: [
      { name: "Study in Finland (EDUFI)", url: "https://www.studyinfinland.fi" },
      { name: "Finnish Immigration Service (Migri)", url: "https://migri.fi" },
      { name: "Finnish National Agency for Education", url: "https://www.oph.fi/en" },
    ],
    whyCountry: {
      jobOpportunities:
        "Strong demand in IT/software, telecoms, gaming, clean energy, machinery (KONE, Wärtsilä) and healthcare (a well-known nursing shortage). Hubs: Helsinki, Espoo, Tampere, Oulu, Turku. As of recent years overall unemployment has hovered around 7-8%, but specialist and STEM roles remain hard to fill.",
      immigrantSeats:
        "Finland actively seeks work-based immigration — there is no fixed annual quota; decisions are individual. Governments through the 2020s have set policy targets to raise work immigration substantially. Permanent residence is available after 4 years of continuous residence on A-type permits.",
      recessionInfo:
        "Finland's economy contracted slightly in 2023-2024 (a mild recession linked to weak exports and high interest rates), with recovery widely expected from 2025-2026. Earlier downturns: the 1990s banking crisis and the 2009-2015 period (Nokia's decline). Long-term it remains an advanced, stable economy.",
      yearsToCitizenship:
        "Generally 5 years of continuous residence with sufficient Finnish/Swedish (or Sámi) language skills, secure income and a clean record (2 years for Nordic citizens). Dual citizenship is allowed. Verify current requirements on migri.fi.",
    },
    prBenefits: [
      "High salaries in tech: software engineers commonly earn EUR 45,000-75,000/year (approx ₹40-67 LPA) — several times typical Indian salaries.",
      "Comprehensive public healthcare via Kela and occupational health systems; family members get access too.",
      "Work-life balance: ~5 weeks statutory annual leave, strong parental leave, subsidised childcare.",
      "Path to permanent residence after 4 years and citizenship after ~5 years — EU passport afterwards.",
      "Safe, low-corruption society where English is widely used in workplaces.",
      "Family reunification is straightforward with sufficient income; children's education (including university) is free.",
    ],
    inDemandOccupations: {
      count: 12,
      occupations: [
        "Software Developers & IT Specialists",
        "Nurses & Public Healthcare Workers",
        "Doctors & Dentists",
        "Early Childhood Educators",
        "Teachers (STEM & special education)",
        "Electrical & Automation Engineers",
        "Mechanical & Machine Engineers",
        "Telecommunications Engineers",
        "Renewable Energy & Green Transition Specialists",
        "Welders & Metalworkers",
        "Bus & Truck Drivers",
        "Restaurant & Hospitality Staff",
      ],
    },
    prPathways:
      "Student residence permit (A) → 2-year post-study job-search permit → work-based permit (specialist, researcher or other routes) → permanent residence (P) after 4 years of continuous A-permit residence → citizenship after ~5 years with language skills. EU Blue Card and ICT permits are also available for qualified workers.",
  },

  // ------------------------------------------------------------------ DENMARK
  {
    name: "Denmark",
    code: "DK",
    flagEmoji: "🇩🇰",
    region: "Europe",
    capital: "Copenhagen",
    currency: "DKK (kr)",
    language: "Danish, English",
    about:
      "Denmark combines one of the world's strongest welfare states with a flexible, innovation-driven labour market known as 'flexicurity'. It is a global leader in wind energy, pharmaceuticals, shipping and design, and Copenhagen ranks among the world's most liveable (and most expensive) capitals.",
    educationSystem:
      "Bologna system: professional Bachelor's 3-3.5 years, academic Bachelor's 3 years, Master's (candidatus) 2 years, PhD 3 years. Three sectors: research universities, university colleges and academies of professional higher education. Many Master's programs (fewer Bachelor's) are taught in English.",
    visaProcess:
      "Non-EU students apply for a residence permit for studies, processed by the Danish Agency for International Recruitment and Integration (SIRI). You need an admission letter, proof of funds (around DKK 7,000-8,000/month as of recent years; verify the current amount) and, where applicable, confirmation of paid tuition. Processing is commonly 2-3 months. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates of Danish higher education can apply for an Establishment Card (Etableringskort) — a 2-year residence permit to seek work or start a business, with broad labour-market access during that period.",
    costOfLiving:
      "Approx DKK 72,000-120,000/year (₹9.4-15.6 lakh approx). Copenhagen and Aarhus are the most expensive cities; student housing associations and student discounts help keep budgets realistic.",
    tuitionRange:
      "Free for EU/EEA/Swiss citizens. Non-EU students pay full-cost tuition (Denmark has charged non-EU fees since the mid-2000s): approx DKK 45,000-120,000+/year (EUR 6,000-16,000+; some specialist programs higher). Scholarships are limited and competitive — verify current rules.",
    admissionCycle:
      "Main intake September; a smaller February intake at some programs. Non-EU application deadlines are typically 1 March (September intake) and 1 September (February intake) via optagelse.dk or direct university portals. Verify each program.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (bank statement)",
      "Paid tuition fee receipt (if applicable)",
      "Health insurance",
      "Academic transcripts",
      "English proficiency proof (IELTS/TOEFL)",
    ],
    popularCourses: [
      "Wind & Sustainable Energy Engineering",
      "Pharmaceutical Sciences & Life Sciences",
      "Computer Science & Software",
      "Business & Economics (candidatus programs)",
      "Food Science & Technology",
      "Design & Architecture",
      "Maritime & Shipping Management",
      "Environmental Engineering",
    ],
    intakeMonths: ["September", "February"],
    workWhileStudy:
      "Denmark does not apply a strict weekly hour cap for full-time students under the rules in place in recent years — work must simply remain compatible with full-time studies (historically a 20 hours/week term-time limit with full-time allowed in the summer months applied; rules have been updated more than once). Verify current limits with SIRI/nyidanmark.dk.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.5 (TOEFL iBT 88 or equivalent); academic Bachelor's programs often add mathematics/subject prerequisites. Danish proficiency (Study Test in Danish PD2) is needed for Danish-taught programs. Verify per program.",
    officialPortals: [
      { name: "Study in Denmark (official portal)", url: "https://studyindenmark.dk" },
      { name: "Danish Agency for International Recruitment and Integration (SIRI)", url: "https://www.nyidanmark.dk" },
      { name: "Optagelse.dk (application portal)", url: "https://www.optagelse.dk" },
    ],
    whyCountry: {
      jobOpportunities:
        "Very low unemployment (roughly 2-3% as of recent years) and chronic shortages in nursing, engineering and skilled trades. Key employers: Vestas and Ørsted (wind), Novo Nordisk (pharma — Denmark's largest company), Maersk (shipping) plus a dense IT and cleantech cluster. Hubs: Copenhagen, Aarhus, Odense, Aalborg.",
      immigrantSeats:
        "Permits run through demand-driven schemes (Positive List, Fast-Track, Pay Limit) with no fixed annual quota; the Positive List of shortage occupations is updated regularly. As of recent years the government has actively sought more international labour, including students who stay after graduation.",
      recessionInfo:
        "No recent recession — GDP grew steadily through 2023-2024 (partly boosted by Novo Nordisk's outsized weight on the economy), though growth is forecast to normalise. Last meaningful downturns: 2008-09 and the brief 2020 contraction.",
      yearsToCitizenship:
        "Danish citizenship requires roughly 8-10 years of continuous lawful residence (the exact requirement has changed over time), plus Danish-language and citizenship tests; it is granted by act of parliament. Verify current requirements.",
    },
    prBenefits: [
      "High wages: nurses, engineers and IT specialists commonly earn DKK 450,000-650,000/year+ (approx ₹58-85 LPA), underpinned by strong collective agreements.",
      "Free healthcare and education, plus extensive welfare: unemployment benefits, long shared parental leave and child allowances.",
      "Work-life balance: 37-hour standard work week, 5 weeks paid holiday, strong unions.",
      "Permanent residence normally possible after ~8 years — or earlier (~4 years) if you meet extra criteria such as employment, self-support and language.",
      "Family reunification with reasonable conditions; children get free schooling and after-school care.",
      "EU/EEA mobility once you gain long-term EU residence or citizenship.",
    ],
    inDemandOccupations: {
      count: 12,
      occupations: [
        "Registered Nurses",
        "Doctors (incl. GPs)",
        "IT Specialists & Software Developers",
        "Engineers (wind, mechanical, electrical)",
        "Skilled Trades (electricians, plumbers, welders)",
        "Teachers (STEM & vocational)",
        "Data Scientists",
        "Pharmaceutical & Biotech Specialists",
        "Food & Agricultural Scientists",
        "Bus & Truck Drivers",
        "Social & Healthcare Assistants (SOSU)",
        "Civil Engineers & Construction Specialists",
      ],
    },
    prPathways:
      "Student permit → Establishment Card (2 years, job-seeking) → work permit via the Pay Limit scheme, Positive List, Fast-Track or EU Blue Card → permanent residence (normally after 8 years; earlier with extra integration criteria) → citizenship (~8-10 years, granted by parliament).",
  },

  // ------------------------------------------------------------------- NORWAY
  {
    name: "Norway",
    code: "NO",
    flagEmoji: "🇳🇴",
    region: "Europe",
    capital: "Oslo",
    currency: "NOK (kr)",
    language: "Norwegian, English",
    about:
      "Norway offers spectacular nature, one of the world's highest living standards and a huge sovereign wealth fund built on oil, gas and hydropower. Its universities emphasise research and outdoor life, and the country is racing to lead the green-energy transition (electric mobility, offshore wind, carbon capture).",
    educationSystem:
      "Bologna system: Bachelor's 3 years, Master's 2 years, PhD 3 years (PhD candidates hold salaried positions). Institutions include universities, specialist universities and university colleges. A wide range of English-taught Master's programs exists (fewer English Bachelor's).",
    visaProcess:
      "Apply for a student residence permit through the Norwegian Directorate of Immigration (UDI) before travel — applications are lodged online via the university/UDI portal. Key documents: admission letter, proof of funds (approx NOK 150,000-165,000/year as of recent years; verify the current amount) and accommodation information. Processing is commonly 1-2 months. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates can apply for a 12-month job-seeker residence permit ('job seekers who have completed higher education') to find skilled work; standard skilled-worker permits apply afterwards.",
    costOfLiving:
      "Approx NOK 120,000-180,000/year (₹10-15 lakh approx). Oslo is the priciest; student welfare organisation housing, student discounts and part-time work make budgets workable.",
    tuitionRange:
      "Free for EU/EEA/Swiss students. From autumn 2023, public universities charge tuition to non-EU/EEA students (previously free for everyone): approx NOK 130,000-400,000/year depending on program (medicine and some engineering higher; some universities offer scholarships that offset fees). Verify current rules per university.",
    admissionCycle:
      "Main intake August; a limited January intake at some programs. English-taught program deadlines typically run December-March (some as early as 1 December or 1 February) via university portals; Norwegian-taught admission runs through samordna opptak (deadline ~15 April). Verify each program.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (approx NOK 150,000-165,000/year; deposit account or bank statement)",
      "Accommodation confirmation (where required)",
      "Health insurance",
      "Academic transcripts and certificates",
      "English proficiency proof",
    ],
    popularCourses: [
      "Renewable & Offshore Wind Energy",
      "Marine & Maritime Engineering",
      "Petroleum & Geosciences",
      "Computer Science & Cybersecurity",
      "Marine Biology & Environmental Sciences",
      "Nursing & Public Health",
      "Business & Economics (NHH/BI)",
      "Peace & Conflict Studies",
    ],
    intakeMonths: ["August", "January"],
    workWhileStudy:
      "International students may work up to 20 hours/week during term and full-time during semester breaks — verify current limits with UDI.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.0-6.5 (TOEFL iBT 80-90); PhD positions require documented English proficiency. Norwegian is needed for most Bachelor's programs, but universities often offer free Norwegian courses. Verify per program.",
    officialPortals: [
      { name: "Study in Norway (official portal)", url: "https://www.studyinnorway.no" },
      { name: "Norwegian Directorate of Immigration (UDI)", url: "https://www.udi.no" },
    ],
    whyCountry: {
      jobOpportunities:
        "A near-full-employment economy — unemployment has hovered around 3.5-4% as of recent years. Demand for engineers (energy, maritime, offshore wind), nurses, doctors, IT specialists and skilled trades. Hubs: Oslo, Bergen, Trondheim, Stavanger. Key employers: Equinor, DNV, Statkraft, Telenor and a fast-growing startup scene.",
      immigrantSeats:
        "Skilled-worker permits are demand-driven with no fixed annual quota. Norway has increased work-immigration targets in recent years; for non-EU students the 1-year graduate job-seeker permit is the main bridge to a skilled-worker permit. Permanent residence requires ~3 years of residence plus Norwegian language/social-studies tuition for most applicants.",
      recessionInfo:
        "No recent recession — mainland GDP growth slowed to near-flat in 2023-2024 as interest rates rose, but the sovereign wealth fund (over USD 1.5 trillion, the world's largest) buffers public finances. Oil and gas revenues underwrite long-term stability.",
      yearsToCitizenship:
        "Generally 8 years of residence (raised from 7 in 2020) with permanent residence held first, plus passing Norwegian language and social-studies tests. Dual citizenship is allowed. Verify current rules on udi.no.",
    },
    prBenefits: [
      "Very high salaries: engineers commonly earn NOK 600,000-800,000/year and nurses NOK 500,000+ (approx ₹50-70 LPA for engineers).",
      "Near-universal public healthcare and the oil-funded welfare state (parental leave ~49 weeks, child benefits).",
      "Strong worker protections: normal ~37.5-hour week, 25+ days paid holiday, robust job security.",
      "Permanent residence after only ~3 years of residence — among Europe's fastest — then citizenship after ~8 years.",
      "Pristine environment, extreme safety and consistently top-tier quality-of-life rankings.",
      "Family reunification with good conditions; children's education, including university, is free.",
    ],
    inDemandOccupations: {
      count: 10,
      occupations: [
        "Registered Nurses",
        "Doctors",
        "Engineers (energy, offshore wind, maritime)",
        "IT & Cybersecurity Specialists",
        "Skilled Trades (electricians, plumbers, carpenters)",
        "Teachers (esp. STEM)",
        "Preschool Teachers & Kindergarten Staff",
        "Oil & Gas / Geoscience Specialists",
        "Bus & HGV Drivers",
        "Social Workers & Child Welfare Staff",
      ],
    },
    prPathways:
      "Student permit → 1-year job-seeker permit → skilled-worker permit → permanent residence after 3 years of continuous residence (plus Norwegian language/social-studies requirements) → citizenship after ~8 years. Skilled-worker permits are occupation-tied but flexible within that occupation.",
  },

  // ------------------------------------------------------------------ BELGIUM
  {
    name: "Belgium",
    code: "BE",
    flagEmoji: "🇧🇪",
    region: "Europe",
    capital: "Brussels",
    currency: "EUR (€)",
    language: "Dutch, French, German, English",
    about:
      "Belgium sits at the heart of the EU — Brussels hosts the European Commission, Parliament and NATO HQ, giving students unmatched access to international institutions, internships and policy networks. It offers strong universities across three official language communities and a central location for exploring Europe.",
    educationSystem:
      "Bologna system: Bachelor's 3 years (academic or professional), Master's 1-2 years, PhD 3-6 years. Education is run by the Flemish, French and German-speaking Communities; Flemish universities dominate international rankings. Many English-taught Master's exist (fewer English Bachelor's).",
    visaProcess:
      "Non-EU students apply for a long-stay student visa (visa D) at the Belgian embassy/consulate after admission. Key documents: admission/enrolment letter, proof of sufficient means (roughly EUR 800-950/month as of recent years; verify the current amount), health insurance and a medical certificate. Processing commonly takes 4-10 weeks. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates of a Master's, PhD or one-year complementary program can apply for a 12-month 'search year' (zoekjaar/année de recherche) residence permit to look for work or start a business; work permits afterwards lead to EU long-term residence.",
    costOfLiving:
      "Approx EUR 10,800-13,500/year (₹9.7-12 lakh approx). Brussels is pricier; Leuven, Ghent and Louvain-la-Neuve are more student-friendly. Student housing and subsidised student restaurants help.",
    tuitionRange:
      "Non-EU students pay 'differentiated' fees at public universities: approx EUR 830-4,200/year in Flanders (program-dependent; some English Master's higher) with similar bands in the French Community; management/business schools and private institutions charge EUR 10,000-20,000+. EU/EEA students pay standard low fees (~EUR 900-1,000). Verify current rules.",
    admissionCycle:
      "Main intake September/October (a minor February intake exists for some programs). Applications typically open November-February with deadlines between February and June (Flemish universities often require non-EU applications by around March-April). Verify each program.",
    documentsRequired: [
      "Valid passport",
      "Admission/enrolment letter",
      "Proof of sufficient means (blocked account or sponsor)",
      "Medical certificate",
      "Health insurance",
      "Academic transcripts and diplomas",
      "English (or French/Dutch) proficiency proof",
      "Police clearance (where required)",
    ],
    popularCourses: [
      "European & International Affairs / Law",
      "Business & Management (KU Leuven, Solvay, Vlerick)",
      "Computer Science & AI",
      "Biomedical & Pharmaceutical Sciences",
      "Engineering (electromechanical, civil)",
      "Logistics & Supply Chain (Antwerp)",
      "Public Health",
      "Hospitality & Tourism Management",
    ],
    intakeMonths: ["September", "February"],
    workWhileStudy:
      "International students may work up to 20 hours/week during term (or 612 hours/year under the student-work rules, whichever applies) with a student work contract — verify current limits.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.5 (TOEFL iBT 80-90 or equivalents); Dutch/French-taught programs usually require B2-level language skills. Verify per program.",
    officialPortals: [
      { name: "Study in Flanders (official portal)", url: "https://www.studyinflanders.be" },
      { name: "Belgium.be (federal government portal)", url: "https://www.belgium.be" },
    ],
    whyCountry: {
      jobOpportunities:
        "EU institutions, NATO and 1,500+ international organisations create a unique market for policy, law, communications and multilingual professionals. Pharma/chemicals (Brussels, Antwerp, Ghent), logistics (Port of Antwerp-Bruges) and IT are strong. Unemployment has been ~5.5-6% as of recent years (higher in Brussels); EN/NL/FR multilingual candidates are in demand.",
      immigrantSeats:
        "Work permits run through the Flemish/French regional systems with no annual cap; highly skilled workers, researchers and graduates of Belgian universities get eased routes via the single permit. EU long-term residence is possible after 5 years of legal residence.",
      recessionInfo:
        "No recent recession — growth has been modest (~0.5-1.5%) through 2023-2024 with inflation pressure easing. Belgium remains a stable, export-driven economy with strong services and industry.",
      yearsToCitizenship:
        "Naturalisation requires 5 years of lawful residence (raised from 3 in 2013) plus language/integration proof (Dutch or French A2-B1) — one of the shorter EU routes. Verify current requirements.",
    },
    prBenefits: [
      "Central EU location: direct access to Brussels' international job ecosystem; EU long-term residence after 5 years.",
      "Strong salaries for skilled roles (IT and engineering commonly EUR 45,000-70,000/year, approx ₹40-63 LPA).",
      "Comprehensive social security: healthcare, child benefits and generous parental leave.",
      "Citizenship possible after 5 years with language proof — fast for the EU.",
      "Multilingual environment where English is widely used in international workplaces.",
      "Free/low-cost public education for residents' children and excellent rail connectivity across Europe.",
    ],
    inDemandOccupations: {
      count: 11,
      occupations: [
        "Software Developers & Data Specialists",
        "Registered Nurses",
        "Doctors",
        "Engineers (electromechanical, chemical, civil)",
        "Logistics & Supply Chain Professionals",
        "Multilingual Customer Service & Support Staff",
        "Pharmaceutical & Biotech Specialists",
        "Construction & Skilled Trades",
        "Teachers (French/Dutch-speaking systems)",
        "Accountants & Finance Professionals",
        "Cybersecurity Specialists",
      ],
    },
    prPathways:
      "Student visa → 12-month search year → single permit (highly skilled/salaried worker) or EU Blue Card → EU long-term residence after 5 years of legal residence → citizenship after 5 years with language proof. Researchers and the self-employed have dedicated routes.",
  },

  // ------------------------------------------------------------------ AUSTRIA
  {
    name: "Austria",
    code: "AT",
    flagEmoji: "🇦🇹",
    region: "Europe",
    capital: "Vienna",
    currency: "EUR (€)",
    language: "German, English",
    about:
      "Austria pairs alpine scenery with a highly industrialised economy — machinery, steel, vehicles and tourism — and Vienna repeatedly ranks at the top of global liveability indexes. Public universities charge very modest tuition, and the Red-White-Red Card gives skilled workers a clear immigration route.",
    educationSystem:
      "Bologna system: Bachelor's 3 years, Master's 2 years, PhD 3 years. Sectors: universities, universities of applied sciences (FH) and university colleges of teacher education. A solid range of English-taught Master's exists (English Bachelor's are more limited); German dominates bachelor-level teaching.",
    visaProcess:
      "Non-EU students apply for a 'Student' residence permit at the Austrian embassy/consulate BEFORE travelling — the permit is decided in Austria. Documents: admission letter, proof of funds (approx EUR 1,100-1,300/month depending on age; verify the current amount), accommodation and health insurance. Processing commonly takes 2-3+ months. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates may obtain a 12-month job-seeker residence permit; after finding work, the Red-White-Red Card (RWR Card) or EU Blue Card provides skilled-worker residence with a path to settlement.",
    costOfLiving:
      "Approx EUR 11,000-13,500/year (₹10-12 lakh approx). Vienna is moderate by EU-capital standards; Innsbruck and Salzburg cost more. Student union (ÖH) benefits and dormitory options keep housing affordable.",
    tuitionRange:
      "EU/EEA students pay only the students' union fee (~EUR 20-25/semester). Non-EU students at public universities pay ~EUR 726/semester (≈EUR 1,450/year) — among Europe's lowest; universities of applied sciences (FH) charge approx EUR 3,000-10,000/year and private universities more. Verify current amounts.",
    admissionCycle:
      "Winter semester starts October (main intake); summer semester starts March (limited programs). Non-EU applicants usually face earlier deadlines (many universities require documents by March for winter entry; some by June). Verify each university's deadline.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (approx EUR 1,100-1,300/month)",
      "Health insurance",
      "Proof of accommodation",
      "Birth certificate (apostilled/translated)",
      "Academic transcripts",
      "German/English proficiency proof",
    ],
    popularCourses: [
      "Mechanical & Industrial Engineering",
      "Computer Science & Informatics",
      "Business & International Management (WU Vienna)",
      "Music & Performing Arts (Vienna/Mozarteum)",
      "Architecture & Urban Planning",
      "Physics & Materials Science",
      "Tourism Management",
      "Medical & Biomedical Sciences",
    ],
    intakeMonths: ["October", "March"],
    workWhileStudy:
      "Non-EU students generally may work up to 20 hours/week during term (raised from the earlier 10-hour limit for bachelor-level students in recent years) — verify the current limit with the AMS/embassy.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.0-6.5 (TOEFL iBT 80-90); German-taught programs require B2/C1 German. Verify per program.",
    officialPortals: [
      { name: "Study in Austria (OeAD)", url: "https://www.studyinaustria.at" },
      { name: "OeAD — Austrian Agency for Education and Internationalisation", url: "https://oead.at/en" },
      { name: "Migration.gv.at (official migration portal, RWR Card info)", url: "https://www.migration.gv.at" },
    ],
    whyCountry: {
      jobOpportunities:
        "A strong industrial base: machinery, automotive suppliers, steel (voestalpine), chemicals and a large IT/consultancy sector in Vienna, Graz and Linz; tourism employs hundreds of thousands. Unemployment has been ~5% as of recent years — among the EU's lower figures — and skilled trades plus engineers are chronically short.",
      immigrantSeats:
        "The Red-White-Red Card is points-based (qualification, experience, language, age) with no annual quota; graduates of Austrian universities benefit from eased salary thresholds. A settlement permit is possible after 5 years of residence.",
      recessionInfo:
        "No deep recent recession — GDP stagnated slightly in 2023-2024 (industry weakness, high energy costs) with a modest recovery expected. Long-term Austria is one of Europe's wealthiest economies.",
      yearsToCitizenship:
        "Among Europe's strictest: generally 10 years of residence (including 5 with a settlement permit) plus German B1, stable income and a clean record; dual citizenship is restricted. Verify current requirements.",
    },
    prBenefits: [
      "Vienna's quality of life — repeatedly ranked the world's most liveable city, with excellent public transport (EUR 365/year annual ticket).",
      "Robust social insurance: healthcare, unemployment benefits, pension and 25+ days paid leave.",
      "Low public-university costs extend to residents; children's education is free.",
      "Central EU location — Vienna is a gateway to Central & Eastern European business markets.",
      "Strong salaries for engineers/IT (commonly EUR 50,000-75,000/year, approx ₹45-67 LPA).",
      "Family reunification with reasonable conditions; very safe cities and top-ranked healthcare.",
    ],
    inDemandOccupations: {
      count: 11,
      occupations: [
        "Software Developers & IT Consultants",
        "Engineers (mechanical, electrical, mechatronics)",
        "Skilled Trades (electricians, welders, roofers, bakers)",
        "Registered Nurses & Caregivers",
        "Doctors",
        "Construction Workers & Civil Engineers",
        "Hotel, Gastronomy & Tourism Staff",
        "Drivers (HGV, bus)",
        "Sales & Key-Account Professionals",
        "Pharmaceutical & Chemical Specialists",
        "Teachers (STEM shortage)",
      ],
    },
    prPathways:
      "Student residence permit → 12-month job-seeker permit → Red-White-Red Card (points-based) or EU Blue Card → Red-White-Red Card Plus → settlement permit (Daueraufenthalt-EU) after 5 years → citizenship generally after 10 years with a strict German-language requirement.",
  },

  // ------------------------------------------------------------------- POLAND
  {
    name: "Poland",
    code: "PL",
    flagEmoji: "🇵🇱",
    region: "Europe",
    capital: "Warsaw",
    currency: "PLN (zł)",
    language: "Polish, English",
    about:
      "Poland is one of Europe's fastest-growing economies and a major IT and manufacturing hub, offering EU education at a fraction of Western European costs. Warsaw and Kraków are thriving business centres, and Polish universities are especially popular with international students for medicine, engineering and business.",
    educationSystem:
      "Bologna system: Bachelor's (licencjat) 3 years or engineering (inżynier) 3.5 years, Master's 1.5-2 years, PhD 3-4 years. 400+ higher education institutions including universities, technical universities, medical academies and private schools. Broad English-taught offerings — medicine, IT and business are especially popular.",
    visaProcess:
      "Non-EU students apply for a national long-stay D-type student visa at the Polish consulate (in India often via VFS centres), then a temporary residence permit for longer stays. Documents: admission letter, proof of sufficient funds (historically ~PLN 800+/month plus return-trip money; verify the current amount), health insurance and accommodation. Processing is commonly 2-8 weeks but can be longer. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates of Polish universities can obtain a temporary residence permit for job-seeking — 9 months to find work — and then standard work permits (often employer-sponsored, or an EU Blue Card at higher salaries). Verify the current scheme.",
    costOfLiving:
      "Approx PLN 30,000-50,000/year (₹6.6-11 lakh approx) — among the cheapest EU options. Warsaw is pricier than Lublin, Łódź or Rzeszów; student dormitories are very affordable.",
    tuitionRange:
      "Approx PLN 8,000-16,000/year (EUR 2,000-4,000) for most English-taught programs; medicine approx EUR 10,000-15,000/year; top business schools charge more. Polish-language studies at public universities can be free for those with Polish proficiency — verify current fees.",
    admissionCycle:
      "Main intake October; a smaller March intake at many universities. Application windows usually run February-September (medicine earlier, around April-July). Verify per university.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (bank statement or sponsor)",
      "Health insurance (NFZ or private)",
      "Academic transcripts and certificates",
      "English proficiency proof (or preparatory course)",
      "Accommodation confirmation",
      "Medical certificate (where required)",
    ],
    popularCourses: [
      "Medicine & Dentistry",
      "Computer Science & Software Engineering",
      "Business & Management",
      "Engineering (mechanical, civil, aerospace)",
      "International Relations & Political Science",
      "Logistics & Supply Chain",
      "Data Science & Analytics",
      "Pharmacy & Nursing",
    ],
    intakeMonths: ["October", "March"],
    workWhileStudy:
      "Full-time students with legal residence status may work in Poland without a separate work permit; typical practice is part-time hours (commonly ~20 hours/week) during term — verify current limits.",
    englishRequirement:
      "English-taught programs commonly require IELTS 5.5-6.5 — and many universities accept Medium-of-Instruction certificates or internal tests, so requirements are lenient by EU standards. Verify per program.",
    officialPortals: [
      { name: "Study in Poland (official portal)", url: "https://studyinpoland.pl" },
      { name: "Gov.pl — Polish government services", url: "https://www.gov.pl" },
    ],
    whyCountry: {
      jobOpportunities:
        "A regional IT powerhouse (one of Europe's largest developer pools — home of CD Projekt and hundreds of outsourcing/GBS centres) with booming manufacturing, logistics and shared services. GDP growth has run ~3% in recent years with unemployment ~3-5%. Warsaw, Kraków, Wrocław and the Trójmiasto are the main hubs. Salaries are lower than Western Europe but rising fast.",
      immigrantSeats:
        "Poland has become one of Europe's main destinations for labour migration (large Ukrainian, Belarusian and growing Indian communities); work permits are demand-driven with employer sponsorship. EU long-term residence is possible after 5 years of continuous legal residence.",
      recessionInfo:
        "No recent recession — Poland was the only EU economy to avoid GDP contraction in 2009 and has grown steadily since; growth moderated (~2.5-3%) in 2023-2024 amid high inflation, with a solid medium-term outlook.",
      yearsToCitizenship:
        "Permanent residence typically becomes possible after 5 years of continuous legal residence; citizenship by naturalisation is generally possible a few years later on permanent residence (commonly ~8 years total) with Polish-language proof. Verify current requirements.",
    },
    prBenefits: [
      "EU membership with Schengen travel once resident; very low living costs make savings possible even on regional salaries.",
      "Fast-growing tech sector: developers in Warsaw/Kraków commonly earn PLN 12,000-25,000/month (approx ₹2.6-5.5 lakh/month).",
      "Very affordable living: dorms from ~PLN 400-800/month; food and transport are cheap.",
      "EU long-term residence after 5 years; citizenship generally possible after ~8 years total.",
      "One of Europe's largest and most diverse international student communities.",
      "Family reunification is available with residence permits; public healthcare (NFZ) access with contributions.",
    ],
    inDemandOccupations: {
      count: 12,
      occupations: [
        "Software Developers & QA Engineers",
        "Nurses & Care Workers",
        "Doctors",
        "Truck & Bus Drivers",
        "Construction Workers & Engineers",
        "Welders & Metalworkers",
        "Machine Operators & Manufacturing Staff",
        "Warehouse & Logistics Staff",
        "Accountants",
        "Cook & Hospitality Staff",
        "Electrical & Automation Engineers",
        "Teachers (English/STEM)",
      ],
    },
    prPathways:
      "Student visa → temporary residence permit → 9-month job-seeker permit after graduation → work permit (employer-sponsored) or EU Blue Card → EU long-term residence after 5 years → citizenship by naturalisation (commonly ~8 years total, Polish language required).",
  },

  // ----------------------------------------------------------- CZECH REPUBLIC
  {
    name: "Czech Republic",
    code: "CZ",
    flagEmoji: "🇨🇿",
    region: "Europe",
    capital: "Prague",
    currency: "CZK (Kč)",
    language: "Czech, English",
    about:
      "The Czech Republic (Czechia) sits at the heart of Europe with Prague as one of the continent's most beautiful and safest capitals. It offers free Czech-taught education, affordable English-taught programs, and a highly industrialised economy anchored by automotive (Škoda), machinery and IT.",
    educationSystem:
      "Bologna system: Bachelor's 3-4 years, Master's 1.5-2 years, PhD 3-4 years. Czech-taught programs at public universities are FREE for all nationalities (including internationals) with Czech proficiency; English-taught programs charge tuition. Strong English offerings exist in medicine, engineering and IT.",
    visaProcess:
      "Non-EU students apply for a long-term residence permit for study purposes at the Czech embassy (in India applications are handled via VFS). Documents: admission letter, proof of funds (approx CZK 15,000-16,500/month as of recent years; verify), accommodation confirmation and health insurance. Processing commonly takes 60-90 days, so apply early. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates of Czech universities can switch to a long-term residence permit for job-seeking — up to 9 months to find employment — then Employee Cards or Blue Cards lead to permanent residence. Verify the current scheme.",
    costOfLiving:
      "Approx CZK 200,000-350,000/year (₹7.4-13 lakh approx). Prague costs the most; Brno, Ostrava and Olomouc are far cheaper. Student dormitories run roughly CZK 5,000-9,000/month.",
    tuitionRange:
      "Czech-language programs at public universities: FREE for all nationalities (Czech proficiency required). English-taught programs: approx CZK 50,000-150,000/year (EUR 2,000-6,000); medicine approx CZK 300,000-450,000/year (EUR 12,000-19,000). Verify current fees.",
    admissionCycle:
      "Main intake September/October; some programs start February/March. Applications are typically due February-April for autumn (medicine deadlines often Feb-Mar); entrance exams are common. Verify per university.",
    documentsRequired: [
      "Valid passport",
      "Admission letter (acknowledged by the university)",
      "Proof of funds (approx CZK 15,000-16,500/month)",
      "Accommodation confirmation",
      "Health insurance",
      "No-criminal-record certificate",
      "Academic transcripts (apostilled)",
      "Photos (Czech specification)",
    ],
    popularCourses: [
      "General Medicine & Dentistry",
      "Computer Science & Informatics",
      "Engineering (mechanical, electrical, cybernetics)",
      "Economics & Business",
      "Architecture",
      "Chemistry & Materials Science",
      "International Relations & Security Studies",
      "Automotive & Transport Engineering",
    ],
    intakeMonths: ["September", "October", "February"],
    workWhileStudy:
      "Students with long-term residence permits may work without a separate work permit; typical guidance is part-time hours (commonly ~20 hours/week) during term — verify current limits.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.0-6.5 (some accept equivalent certificates or university entrance exams). Czech-taught routes need Czech proficiency or a preparatory year. Verify per program.",
    officialPortals: [
      { name: "Study in Czechia (official portal)", url: "https://www.studyin.cz" },
      { name: "Ministry of the Interior (residence permits)", url: "https://www.mvcr.cz/mvcren/" },
    ],
    whyCountry: {
      jobOpportunities:
        "Near-full employment — unemployment has been among the EU's lowest (~2.5-4% as of recent years). Demand for engineers, IT specialists, skilled trades and healthcare staff. Automotive (Škoda), machinery, semiconductor supply chains and a large IT/GBS sector in Prague and Brno. Wages are lower than Western Europe but rising.",
      immigrantSeats:
        "Employee Card and Blue Card schemes are demand-driven with no annual quota; the government maintains shortage-occupation lists (nurses, teachers, engineers and others) that ease qualification requirements. EU long-term residence is possible after 5 years.",
      recessionInfo:
        "A mild recession in 2023 (inflation and energy shock pushed GDP slightly negative) with weak-to-recovering growth into 2024-2025; long-term fundamentals — industry, exports, low debt — remain strong.",
      yearsToCitizenship:
        "EU long-term residence after ~5 years; citizenship generally requires ~5 further years with permanent residence (total commonly ~10 years), Czech-language proof and a clean record. Verify current requirements.",
    },
    prBenefits: [
      "One of Europe's safest countries with excellent public transport and central location (Vienna, Berlin and Warsaw within hours by train).",
      "Regionally competitive IT salaries: Prague developers commonly earn CZK 80,000-150,000/month (approx ₹2.9-5.5 lakh/month).",
      "Very affordable living costs compared with Western Europe; healthcare is covered via insurance once employed.",
      "Free Czech-taught university education extends to residents.",
      "EU long-term residence after 5 years with Schengen travel access.",
      "Strong expat infrastructure in Prague/Brno and widespread English in tech workplaces.",
    ],
    inDemandOccupations: {
      count: 11,
      occupations: [
        "Software Developers & IT Specialists",
        "Engineers (mechanical, electrical, automation)",
        "Registered Nurses & Caregivers",
        "Doctors",
        "Skilled Trades (welders, electricians, CNC operators)",
        "Teachers (esp. STEM & languages)",
        "Truck & Bus Drivers",
        "Machine Operators",
        "Construction Workers",
        "Data Analysts",
        "Hospitality & Gastronomy Staff",
      ],
    },
    prPathways:
      "Long-term residence for studies → 9-month job-seeker permit → Employee Card (shortage lists ease requirements) or EU Blue Card → permanent residence (EU long-term) after 5 years → citizenship after ~5 further years with Czech language (B1) and a clean record.",
  },

  // ------------------------------------------------------------------ HUNGARY
  {
    name: "Hungary",
    code: "HU",
    flagEmoji: "🇭🇺",
    region: "Europe",
    capital: "Budapest",
    currency: "HUF (Ft)",
    language: "Hungarian, English",
    about:
      "Hungary offers EU education at very low cost, with Budapest as one of Central Europe's most dynamic capitals. It is a major automotive manufacturing base (Audi, Mercedes and BMW plants) and hosts the popular Stipendium Hungaricum government scholarship for international students.",
    educationSystem:
      "Bologna system: Bachelor's 3-4 years, Master's 1.5-2 years, PhD ~4 years; some unified 5-6 year programs (medicine, law, architecture). A wide English-taught range exists — medicine is famous (Semmelweis, Debrecen, Pécs, Szeged) — while Hungarian dominates local programs.",
    visaProcess:
      "Non-EU students apply for a residence permit for study purposes at the Hungarian consulate or via the EnterHungary online system. Documents: admission letter, proof of sufficient funds (the required amount varies; verify with the consulate), accommodation and health insurance. Processing commonly takes 1-2 months. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates can stay to seek work — typically via a job-search residence permit or by changing status to a work-based permit (commonly up to ~6-9 months of job-search stay; verify the current scheme). Hungary's White Card also exists for remote workers.",
    costOfLiving:
      "Approx HUF 3,000,000-5,000,000/year (₹6.6-11 lakh approx). Budapest is pricier; Debrecen, Szeged and Miskolc are much cheaper. Dormitories and Stipendium Hungaricum stipends keep costs low.",
    tuitionRange:
      "Approx HUF 900,000-2,500,000/year (EUR 2,300-6,400) for most English-taught programs; medicine approx HUF 3,500,000-6,000,000/year (EUR 9,000-15,000+). The Stipendium Hungaricum scholarship (open to citizens of partner countries, including India) covers tuition plus a monthly stipend — verify eligibility and deadlines.",
    admissionCycle:
      "Main intake September; a smaller February intake at some programs. Application windows typically run November-April (Stipendium Hungaricum deadline ~mid-January). Verify per university.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (bank statement or sponsor)",
      "Health insurance or travel insurance",
      "Accommodation confirmation",
      "Academic transcripts and certificates",
      "English proficiency proof (IELTS/TOEFL)",
      "Medical certificate (where required)",
    ],
    popularCourses: [
      "General Medicine & Dentistry (Semmelweis, Debrecen, Pécs, Szeged)",
      "Engineering (mechanical, automotive, mechatronics)",
      "Computer Science & AI",
      "Business & Economics (Corvinus)",
      "Pharmacy",
      "Viticulture & Food Science",
      "Architecture",
      "Agricultural Sciences",
    ],
    intakeMonths: ["September", "February"],
    workWhileStudy:
      "Full-time students may work 24 hours/week during term (or full-time during official breaks, up to roughly 90 days/66 working days a year) — verify current limits.",
    englishRequirement:
      "English-taught programs commonly require IELTS 5.5-6.5 or equivalent; medical universities run their own entrance exams (biology/chemistry). Verify per program.",
    officialPortals: [
      { name: "Study in Hungary (Tempus Public Foundation)", url: "https://studyinhungary.hu" },
      { name: "Stipendium Hungaricum scholarship", url: "https://stipendiumhungaricum.hu" },
    ],
    whyCountry: {
      jobOpportunities:
        "A major European automotive and electronics manufacturing base (Audi Hungaria in Győr, Mercedes in Kecskemét, BMW in Debrecen, Samsung/SK sites, Gedeon Richter pharma) plus a large IT and shared-services sector in Budapest. Growth has fluctuated (~2-4% in recent years with dips) and unemployment is ~4%. Wages are lower than Western Europe but rising.",
      immigrantSeats:
        "Work residence permits are employer-driven with no annual quota; the national permanent residence permit is available after 3 years of continuous residence (EU permanent residence after 5). Guest-worker schemes target specific trades.",
      recessionInfo:
        "GDP dipped slightly in 2023 (inflation and energy shock) and recovered modestly into 2024-2025; long-term Hungary is an industrial, export-driven economy embedded in EU supply chains.",
      yearsToCitizenship:
        "Naturalisation generally requires 8 years of continuous residence, Hungarian-language knowledge and a clean record (a simplified 3-year route exists for those born in Hungary or refugees). Verify current requirements.",
    },
    prBenefits: [
      "Low cost of living with EU residency — among Europe's most affordable capitals.",
      "Growing automotive/IT salaries: Budapest developers commonly earn HUF 700,000-1,200,000/month (approx ₹1.5-2.7 lakh/month).",
      "National permanent residence after only 3 years of continuous residence — faster than most EU states.",
      "Central location: Vienna, Bratislava and Zagreb within hours; Schengen access once resident.",
      "Healthcare access with insurance and a famous thermal-wellness culture.",
      "A large international student community — tens of thousands of internationals, heavily supported by scholarships.",
    ],
    inDemandOccupations: {
      count: 10,
      occupations: [
        "Engineers (automotive, mechatronics)",
        "Software Developers & IT Support",
        "Skilled Trades (welders, electricians, CNC)",
        "Nurses & Caregivers",
        "Doctors",
        "Hospitality & Gastronomy Staff",
        "Logistics & Warehouse Staff",
        "Pharmaceutical Specialists",
        "Call-Centre & Multilingual Support",
        "Teachers (English/STEM)",
      ],
    },
    prPathways:
      "Residence permit for studies → job-search permit (~6-9 months) → work residence permit (employer-sponsored) or EU Blue Card → national permanent residence after 3 years (EU permanent residence after 5) → citizenship after 8 years with Hungarian language knowledge.",
  },

  // ----------------------------------------------------------------- PORTUGAL
  {
    name: "Portugal",
    code: "PT",
    flagEmoji: "🇵🇹",
    region: "Europe",
    capital: "Lisbon",
    currency: "EUR (€)",
    language: "Portuguese, English",
    about:
      "Portugal combines Atlantic beaches, a mild climate and one of Western Europe's lowest costs of living with a fast-rising tech scene — Lisbon hosts global startups and major tech events. Public universities are affordable, and citizenship is possible after just 5 years of legal residence.",
    educationSystem:
      "Bologna system: Licenciatura (Bachelor's) 3 years, Mestrado 1.5-2 years, integrated Master's 5-6 years (medicine, some engineering), PhD 3-4 years. Public universities and polytechnics; English-taught offerings are growing, especially at Master's level, while Bachelor's are mostly in Portuguese.",
    visaProcess:
      "Non-EU students apply for a study visa at the Portuguese consulate and then a residence permit after arrival (immigration is handled by AIMA, the agency that replaced SEF in 2023). Documents: admission letter, proof of sufficient means (roughly one national minimum wage per month as of recent years; verify the current amount), health insurance and accommodation. Processing commonly takes 1-3 months. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "Graduates can switch to a residence permit to seek work (commonly up to ~1 year; verify the current scheme) or directly to work-based residence permits. Portugal's 5-year citizenship timeline makes staying especially attractive.",
    costOfLiving:
      "Approx EUR 8,400-12,000/year (₹7.5-11 lakh approx). Lisbon and Porto are pricier; Coimbra, Braga and Aveiro are much cheaper. Public transport and food are affordable.",
    tuitionRange:
      "Non-EU students at public universities pay approx EUR 700-3,000/year (statutory baseline ~EUR 700-900, program-dependent); private and business schools charge EUR 5,000-15,000/year. Among Western Europe's cheapest options. Verify current fees.",
    admissionCycle:
      "Main intake September/October; a limited February intake exists. National application windows typically run January-May for autumn (some international deadlines are earlier); second windows are sometimes available in July. Verify per university.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of funds (bank statement or sponsor)",
      "Health insurance",
      "Accommodation confirmation",
      "Academic transcripts (translated)",
      "Criminal record certificate",
      "Portuguese/English proficiency proof",
    ],
    popularCourses: [
      "Computer Science & Software Engineering",
      "Business & Economics (Católica/NOVA/ISEG)",
      "Tourism & Hospitality Management",
      "Marine & Environmental Sciences",
      "Design & Architecture",
      "Medicine & Health Sciences",
      "Renewable Energy Engineering",
      "International Relations",
    ],
    intakeMonths: ["September", "October", "February"],
    workWhileStudy:
      "International students may work part-time — typically up to 20 hours/week during term (full-time during holidays) — verify current limits.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.0-6.5 or equivalent; Portuguese-taught programs may require B1-B2 Portuguese (or university Portuguese courses). Verify per program.",
    officialPortals: [
      { name: "Portugal.gov.pt (official government portal)", url: "https://www.portugal.gov.pt" },
      { name: "Direção-Geral do Ensino Superior (Higher Education)", url: "https://www.dges.gov.pt" },
    ],
    whyCountry: {
      jobOpportunities:
        "Booming tourism, a fast-growing tech/startup scene (Lisbon is the long-time Web Summit host) and shared-service centres hiring multilingual staff; healthcare and construction also run short. Growth has been ~2% in recent years and unemployment ~6-7%. Salaries are lower than Northern Europe (minimum wage ~EUR 870/month as of 2025) but quality of life is high.",
      immigrantSeats:
        "Portugal has welcomed large immigrant inflows in recent years; work residence permits are demand-driven and graduate job-seeker options exist. EU long-term residence is possible after 5 years of legal residence.",
      recessionInfo:
        "Fully recovered from the 2010s debt crisis — steady growth of ~2% in 2023-2024 driven by tourism and services, with housing affordability the main pressure point. No recent recession.",
      yearsToCitizenship:
        "Citizenship after just 5 years of legal residence (plus an A2 Portuguese test) — among the EU's fastest. Permanent/long-term residence status also comes at 5 years. Verify current requirements.",
    },
    prBenefits: [
      "EU citizenship possible after 5 years — one of Europe's shortest routes.",
      "Low cost of living for Western Europe with a pleasant climate year-round.",
      "Growing tech salaries in Lisbon/Porto (developers commonly EUR 30,000-60,000/year, approx ₹27-54 LPA).",
      "Safe, family-friendly society with strong expat communities; English widely spoken in cities.",
      "Public healthcare (SNS) access for residents and supported family reunification.",
      "Schengen mobility and access to the wider EU job market once resident.",
    ],
    inDemandOccupations: {
      count: 10,
      occupations: [
        "Software Developers & IT Support",
        "Multilingual Customer Service (Lisbon/Porto GBS hubs)",
        "Nurses & Healthcare Workers",
        "Hospitality & Tourism Staff",
        "Construction Workers & Engineers",
        "Renewable Energy Technicians",
        "Doctors",
        "Logistics & E-commerce Staff",
        "Teachers (English/international schools)",
        "Agriculture & Food Processing Workers",
      ],
    },
    prPathways:
      "Study visa → residence permit → job-seeker permit (~1 year) or work residence permit → permanent/EU long-term residence after 5 years → citizenship after 5 years of legal residence with A2 Portuguese. Note that golden-visa and D7-type routes have been reformed in recent years — verify current rules.",
  },

  // ------------------------------------------------------------------- TAIWAN
  {
    name: "Taiwan",
    code: "TW",
    flagEmoji: "🇹🇼",
    region: "Asia",
    capital: "Taipei",
    currency: "TWD (NT$)",
    language: "Mandarin Chinese, English",
    about:
      "Taiwan is the global heart of the semiconductor industry (TSMC) and a leader in electronics, precision manufacturing and ICT. It offers affordable tuition, universal healthcare, very low crime, and a growing set of English-taught programs as it courts international talent amid a technology talent shortage.",
    educationSystem:
      "Bachelor's 4 years, Master's 1-2 years, PhD 3-7 years. 150+ universities (public and private), with growing English-taught degree programs (NTU, NTHU, NYCU international programs and others). Mandarin is the main teaching language — TOCFL/HSK Chinese skills open far more doors.",
    visaProcess:
      "Apply for a Resident Visa at the Taipei Economic and Cultural Center (Taiwan's representative office abroad), then convert it to an Alien Resident Certificate (ARC) after arrival via the National Immigration Agency. Documents: admission letter, proof of financial support (bank statement or sponsor letter), health insurance and a study plan. Processing commonly takes 2-4 weeks. Always verify current requirements and processing times with the official Taiwan representative office or embassy/consulate.",
    postStudyWork:
      "Graduates can transition to employer-sponsored work permits; skilled professionals can apply for the points-based Employment Gold Card (combined work + residence card, up to 3 years, no employer needed). Some graduate job-search extensions exist — verify current rules with the National Immigration Agency.",
    costOfLiving:
      "Approx TWD 180,000-300,000/year (₹4.7-7.8 lakh approx). Taipei costs the most; Taichung, Tainan and Kaohsiung are far cheaper. Dorms are subsidised and food is inexpensive.",
    tuitionRange:
      "Public universities: approx TWD 55,000-65,000/semester (~TWD 110,000-130,000/year, ₹2.9-3.5 lakh approx); private universities approx TWD 100,000-160,000/semester (medicine and some specialist programs higher). Government scholarships (Taiwan Scholarship, New Southbound Policy-linked awards) are available — verify current fees.",
    admissionCycle:
      "Main intake September (fall semester); a spring intake in February/March exists at many universities. Application windows typically run November-May depending on the program, with scholarship deadlines earlier. Verify per university.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Proof of financial support (bank statement or sponsor letter)",
      "Study plan (English/Chinese)",
      "Health certificate (post-arrival medical check for ARC)",
      "Academic transcripts and certificates",
      "Language proficiency proof (TOCFL/HSK or IELTS/TOEFL)",
      "Passport photos (Taiwan specification)",
    ],
    popularCourses: [
      "Electrical & Electronic Engineering",
      "Semiconductor & Materials Science",
      "Computer Science & AI",
      "Mechanical & Precision Engineering",
      "Business & International Management",
      "Medicine & Public Health",
      "Environmental & Green Energy Engineering",
      "Chinese Language & Culture",
    ],
    intakeMonths: ["September", "February"],
    workWhileStudy:
      "International students need a work permit and may work up to 20 hours/week during term (full-time during vacations) — verify current limits with the Ministry of Labor.",
    englishRequirement:
      "English-taught programs commonly require IELTS 5.5-6.5 or TOEFL iBT 60-80 (many accept Medium-of-Instruction certificates); Mandarin-taught programs require TOCFL/HSK scores. Verify per program.",
    officialPortals: [
      { name: "National Immigration Agency (ARC & visas)", url: "https://www.immigration.gov.tw" },
      { name: "Ministry of Education (English site)", url: "https://english.moe.gov.tw" },
    ],
    whyCountry: {
      jobOpportunities:
        "A historic engineering-talent shortage tied to the semiconductor boom — TSMC, MediaTek, Foxconn and thousands of suppliers hire aggressively; electrical/IC-design engineers, software developers and manufacturing specialists are in demand. Hubs: Taipei, Hsinchu Science Park, Tainan/Kaohsiung. Growth has run ~3% as of recent years with unemployment ~3.5%.",
      immigrantSeats:
        "Taiwan has relaxed rules for foreign professionals (Employment Gold Card, eased ARC conditions for skilled workers) to attract talent; there is no PR quota — the APRC (Alien Permanent Resident Certificate) is available after ~5 years of continuous legal residence (183+ days/year).",
      recessionInfo:
        "No recent recession — the economy grew ~3%+ into 2024 on semiconductor export demand (the AI boom); earlier dips (2015-16, 2020) were shallow. The economy is export-cyclical but fiscally stable.",
      yearsToCitizenship:
        "PR (APRC) after ~5 years of continuous residence is realistic; full citizenship requires long residence, Mandarin ability and — critically — renouncing your original citizenship, so many foreigners settle as APRC holders. Verify current rules.",
    },
    prBenefits: [
      "Universal National Health Insurance (NHI) — among the world's best-value healthcare systems.",
      "Very low cost of living relative to income; excellent and cheap public transport.",
      "One of the world's safest countries with very low violent crime.",
      "APRC (permanent residency) after ~5 years — settlement without needing citizenship.",
      "Semiconductor/AI industry salaries for engineers commonly TWD 70,000-120,000+/month (approx ₹1.8-3.2 lakh/month) plus bonuses.",
      "A growing English-friendly workplace environment and an expanding international student community.",
    ],
    inDemandOccupations: {
      count: 10,
      occupations: [
        "Semiconductor Process & IC Design Engineers",
        "Electrical & Electronics Engineers",
        "Software Developers & AI Engineers",
        "Mechanical & Precision Manufacturing Engineers",
        "Data Scientists",
        "Healthcare Professionals (nurses, doctors)",
        "ESG & Green Energy Specialists",
        "Supply Chain & Manufacturing Managers",
        "Chinese-language Educators",
        "Sales & Business Development (cross-border trade)",
      ],
    },
    prPathways:
      "Resident Visa → ARC (student) → employer-sponsored work permit or Employment Gold Card (points-based, up to 3 years) → APRC permanent residency after ~5 years of continuous residence (183+ days/year) → citizenship is rarely pursued as it requires renouncing the original citizenship.",
  },

  // ------------------------------------------------------------ SAUDI ARABIA
  {
    name: "Saudi Arabia",
    code: "SA",
    flagEmoji: "🇸🇦",
    region: "Middle East",
    capital: "Riyadh",
    currency: "SAR (SR)",
    language: "Arabic, English",
    about:
      "Saudi Arabia is transforming rapidly under Vision 2030, with giga-projects like NEOM, Qiddiya and the Red Sea developments creating large demand for engineers and specialists. Top universities (KAUST, King Saud, KFUPM) offer generous scholarships that typically cover tuition, accommodation and a monthly stipend.",
    educationSystem:
      "Bachelor's 4 years, Master's 1-2 years, PhD 3-5 years. Public universities are well funded; many graduate programs and STEM courses are taught in English. International students usually attend on full government or university scholarships (KAUST offers fully funded MS/PhD places with stipends).",
    visaProcess:
      "Students apply through a Saudi university or the government scholarship program, which typically arranges the student visa (via the embassy) and sponsorship. Documents: admission/scholarship letter, passport, medical report, police clearance and attested academic documents. Processing commonly takes 2-6 weeks. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "There is no formal post-study job-search permit — graduates move to employer sponsorship (iqama) if hired. Recent labour reforms have made sponsor transfers easier, and the separate paid Premium Residency ('Green Card') scheme offers long-term residence without sponsorship, but it is not a graduate pathway as such. Verify current rules.",
    costOfLiving:
      "Approx SAR 30,000-50,000/year (₹6.8-11 lakh approx) — university housing and subsidised meals reduce this substantially for scholarship students. Riyadh and Jeddah are the main hubs.",
    tuitionRange:
      "Scholarship students (the majority of internationals) usually pay no tuition — government and university scholarships typically cover tuition, housing, medical care and a monthly stipend. Self-funded options vary widely by university (approx SAR 20,000-80,000/year at some institutions). Verify current fees.",
    admissionCycle:
      "Two semesters: fall (August/September start) and spring (January/February). Scholarship application windows typically close several months before each semester (often January-April for fall entry). Verify per university/program.",
    documentsRequired: [
      "Valid passport",
      "University admission/scholarship letter",
      "Attested academic transcripts and certificates",
      "Medical report",
      "Police clearance certificate",
      "Passport photos",
      "Sponsor/university approval documents (for the visa)",
    ],
    popularCourses: [
      "Petroleum & Chemical Engineering",
      "Computer Science & Cybersecurity",
      "Renewable & Solar Energy Engineering",
      "Islamic Studies & Arabic",
      "Business & Project Management",
      "Medicine & Health Sciences",
      "Environmental & Water Resources Engineering",
      "Architecture & Urban Planning",
    ],
    intakeMonths: ["August", "September", "January"],
    workWhileStudy:
      "Part-time work is generally not a formal right for international students; scholarship students normally focus on their studies, with some universities allowing limited on-campus roles. Verify current rules with the university/embassy.",
    englishRequirement:
      "Graduate programs commonly require IELTS 6.0-6.5 or TOEFL iBT 70-90 (KAUST and others set their own minimums); undergraduate routes may include foundation/preparatory English. Verify per program.",
    officialPortals: [
      { name: "King Abdullah University of Science and Technology (KAUST)", url: "https://www.kaust.edu.sa" },
      { name: "Saudi Ministry of Education", url: "https://moe.gov.sa" },
    ],
    whyCountry: {
      jobOpportunities:
        "Vision 2030 has created one of the world's largest construction and infrastructure programs (NEOM and other giga-projects, the Riyadh expansion) plus booming demand in cybersecurity, data, healthcare and education. Tax-free salaries for skilled expatriates remain the draw. GDP growth has fluctuated with oil output (~1-3% in recent years) while non-oil sectors keep expanding.",
      immigrantSeats:
        "There is no immigration-to-settlement system — residence is employment-based (iqama sponsorship) with no PR quota. The paid Premium Residency card allows long-term residence without a sponsor; citizenship is granted only exceptionally.",
      recessionInfo:
        "GDP dipped in 2023-2024 partly due to voluntary oil-production cuts (around flat or slightly negative in some quarters) while non-oil GDP stayed robust; 2020 saw a brief pandemic/oil-crash contraction. Government finances are backed by large reserves and sovereign-fund investments.",
      yearsToCitizenship:
        "No practical citizenship path for foreigners — naturalisation is exceptional. Long-term residence is via Premium Residency or continued sponsorship, so students seeking settlement options typically look elsewhere in the Gulf or build experience for a return.",
    },
    prBenefits: [
      "Tax-free salaries for skilled professionals — engineers/IT commonly SAR 15,000-35,000/month (approx ₹3.4-7.9 lakh/month) with living costs far below that level.",
      "Fully funded scholarships (tuition + stipend + housing) make studying nearly free for many internationals.",
      "Fast-growing job market across construction, energy transition, tech and healthcare.",
      "Modern infrastructure, high safety and large South Asian expatriate communities.",
      "Premium Residency option for long-term residence without an employer sponsor (paid scheme).",
      "Proximity to India (short flights) and well-established Indian schools in Riyadh, Jeddah and Dammam.",
    ],
    inDemandOccupations: {
      count: 11,
      occupations: [
        "Civil & Construction Engineers (giga-projects)",
        "Project & Program Managers (construction)",
        "IT & Cybersecurity Specialists",
        "Data Scientists & AI Engineers",
        "Nurses & Healthcare Technicians",
        "Doctors",
        "Petroleum & Energy Engineers",
        "Renewable Energy Specialists",
        "Teachers (STEM, English)",
        "Hospitality & Tourism Staff",
        "Accountants & Finance Professionals",
      ],
    },
    prPathways:
      "No immigration-to-PR pathway: residence is via employer sponsorship (iqama) after graduation, transferable between employers under reformed labour rules; the independent Premium Residency ('Green Card') scheme offers indefinite residence for a fee. Citizenship is exceptional and not a practical route.",
  },

  // -------------------------------------------------------------------- QATAR
  {
    name: "Qatar",
    code: "QA",
    flagEmoji: "🇶🇦",
    region: "Middle East",
    capital: "Doha",
    currency: "QAR (QR)",
    language: "Arabic, English",
    about:
      "Qatar is one of the world's richest countries per capita, powered by LNG exports. Education City in Doha hosts branch campuses of leading international universities alongside Qatar University and Hamad Bin Khalifa University, with generous scholarships and a safe, modern environment.",
    educationSystem:
      "Bachelor's 4 years, Master's 1-2 years. Qatar Foundation's Education City hosts branch campuses of Georgetown, Carnegie Mellon, Northwestern, Texas A&M, Weill Cornell Medicine, HEC Paris and others; Qatar University is the national flagship and HBKU the graduate-focused research university. English is the primary instruction language at these institutions.",
    visaProcess:
      "The admitting university (Qatar University, Qatar Foundation or a branch campus) typically sponsors the student visa. Documents: admission letter, passport, medical examination, police clearance and attested documents. Processing commonly takes 2-6 weeks. Always verify current requirements and processing times with the official university and embassy/consulate.",
    postStudyWork:
      "There is no formal post-study job-search permit — graduates seek employment through employer sponsorship (work visa/iqama); Education City graduates often find roles with Qatar Foundation, energy majors, banks or consultancies. A permanent-residence law exists for exceptional cases but approvals are rare. Verify current rules.",
    costOfLiving:
      "Approx QAR 40,000-70,000/year (₹9.2-16 lakh approx) — university housing reduces costs substantially; Doha offers good quality of life at lower cost than many Western capitals.",
    tuitionRange:
      "Varies widely: Qatar University charges non-Qatari students per-credit fees (roughly QAR 50,000-90,000/year depending on program, approximate); branch campuses in Education City commonly charge USD 20,000-50,000+/year (approximate). Scholarships from Qatar University and Qatar Foundation can cover tuition and housing. Verify current fees.",
    admissionCycle:
      "Two intakes: fall (August/September) and spring (January). Application windows typically close January-April for fall and around September-October for spring; scholarship deadlines are earlier. Verify per institution.",
    documentsRequired: [
      "Valid passport",
      "Admission letter",
      "Attested academic transcripts",
      "Medical examination report",
      "Police clearance certificate",
      "Passport photos",
      "Financial guarantee/sponsorship documents (where required)",
      "English proficiency proof",
    ],
    popularCourses: [
      "Petroleum & Energy Engineering",
      "Business & Finance (HBKU/Georgetown-Qatar)",
      "Computer Science & Information Systems (CMU-Q)",
      "Journalism & Communication (NU-Q)",
      "Medicine (Weill Cornell Medicine-Qatar)",
      "International Affairs",
      "Islamic Studies & Law",
      "Engineering (mechanical, electrical, chemical)",
    ],
    intakeMonths: ["August", "September", "January"],
    workWhileStudy:
      "Part-time work is limited — some universities allow on-campus roles or internships with approval; a general right to part-time work is not established. Verify current rules with the university/Ministry of Labour.",
    englishRequirement:
      "English-taught programs commonly require IELTS 6.0-7.0 or TOEFL iBT 79-100 depending on the institution (branch campuses often mirror home-campus standards); some undergraduate programs ask for SAT/entrance tests. Verify per program.",
    officialPortals: [
      { name: "Qatar Foundation (Education City)", url: "https://www.qf.org.qa" },
      { name: "Qatar University", url: "https://www.qu.edu.qa" },
    ],
    whyCountry: {
      jobOpportunities:
        "LNG expansion (the North Field projects) keeps demand high for energy engineering, construction and finance; healthcare, education and hospitality are expanding. Tax-free salaries attract expatriates; growth has been ~1-2% in recent years with unemployment very low (~1-2%). Employers often prefer experienced candidates for mid/senior roles.",
      immigrantSeats:
        "No immigration/settlement system — residence runs on employment or family sponsorship. A permanent-residence law (2018) exists for exceptional cases (long-serving residents with special skills) but approvals are rare, and citizenship is effectively unavailable to foreigners.",
      recessionInfo:
        "No recent recession — the 2017-2021 Gulf blockade was overcome and LNG revenues boomed after 2022; growth has run ~1-2% with major LNG expansion phases ahead. Public finances are exceptionally strong.",
      yearsToCitizenship:
        "Not a realistic path — Qatari citizenship is rarely granted to foreigners, so long-term stay means renewable work/family residencies. Expatriates typically use Qatar for high savings and career building.",
    },
    prBenefits: [
      "Tax-free salaries with no personal income tax — strong savings potential.",
      "Fully or partially funded scholarships at Education City and Qatar University.",
      "Extremely safe, modern cities with a large South Asian expatriate community.",
      "Short flights to India with well-established Indian schools and community infrastructure in Doha.",
      "High-quality private healthcare and world-class infrastructure.",
      "A regional hub for energy, finance and aviation careers (QatarEnergy, QNB, Qatar Airways).",
    ],
    inDemandOccupations: {
      count: 10,
      occupations: [
        "Energy & Petroleum Engineers",
        "Construction & Project Managers",
        "IT & Cybersecurity Specialists",
        "Nurses & Healthcare Staff",
        "Doctors",
        "Finance & Banking Professionals",
        "Hospitality & Aviation Staff",
        "Teachers (international schools)",
        "Safety & Quality Engineers (LNG)",
        "Logistics & Procurement Specialists",
      ],
    },
    prPathways:
      "No conventional residence→PR route: work residence via employer sponsorship (iqama) or family sponsorship; the 2018 permanent-residence law applies only to exceptional cases. Plan on renewable residencies rather than settlement — verify current rules.",
  },

  // ------------------------------------------------------------ SOUTH AFRICA
  {
    name: "South Africa",
    code: "ZA",
    flagEmoji: "🇿🇦",
    region: "Africa",
    capital: "Pretoria (administrative)",
    currency: "ZAR (R)",
    language: "English, Zulu, Xhosa, Afrikaans + other official languages",
    about:
      "South Africa offers the continent's strongest universities (UCT, Wits, Stellenbosch), English-language instruction and a diverse, beautiful country from Cape Town to the Kruger. It is the most industrialised African economy — mining, finance, manufacturing and a growing tech scene — with very affordable living costs.",
    educationSystem:
      "Bachelor's 3 years (4 for professional degrees), Honours 1 year, Master's 1-2 years, PhD 2-4 years. 26 public universities across research universities, comprehensive universities and universities of technology. The academic year starts in February; English is the main instruction language.",
    visaProcess:
      "Non-South Africans apply for a study visa through the Department of Home Affairs (often via VFS centres abroad). Documents: admission letter from a registered institution, proof of sufficient funds for tuition and living (the required amount is set in regulations; verify the current figure), medical and radiological reports, and police clearance. Processing commonly takes 8-12+ weeks, so apply well ahead. Always verify current requirements and processing times with the official embassy/consulate.",
    postStudyWork:
      "There is no automatic post-study job-search permit; graduates typically move onto a Critical Skills Work Visa (if their occupation is on the critical skills list maintained by the Department of Home Affairs) or a General Work Visa with employer sponsorship. Verify the current critical skills list.",
    costOfLiving:
      "Approx ZAR 120,000-200,000/year (₹5.6-9.4 lakh approx). Cape Town and Johannesburg are pricier; Pretoria, Stellenbosch and smaller cities are cheaper. Student accommodation and food are affordable.",
    tuitionRange:
      "Approx ZAR 70,000-150,000/year for international students at public universities (₹3.3-7 lakh approx; program-dependent — medicine and engineering higher). Universities also offer bursaries and merit awards. Verify current fees.",
    admissionCycle:
      "Southern-hemisphere year: main intake February; some programs allow mid-year (July) entry. Applications typically open around March and close May-September for the February start (earlier for medicine and popular programs). Verify per university.",
    documentsRequired: [
      "Valid passport",
      "Admission letter from a registered institution",
      "Proof of funds (bank statement/sponsor/bursary)",
      "Medical report",
      "Radiological report (chest X-ray)",
      "Police clearance certificate",
      "Vaccination certificate (yellow fever, where applicable)",
      "Academic transcripts",
    ],
    popularCourses: [
      "Mining & Metallurgical Engineering",
      "Business & Finance",
      "Computer Science & Information Systems",
      "Medicine & Health Sciences",
      "Wildlife Conservation & Zoology",
      "Law (SA/International)",
      "Viticulture & Oenology (Stellenbosch)",
      "Renewable Energy & Electrical Engineering",
    ],
    intakeMonths: ["February", "July"],
    workWhileStudy:
      "International students on study visas may work up to 20 hours/week during term (full-time during official holidays) — verify current limits with the Department of Home Affairs.",
    englishRequirement:
      "English is the main instruction language; universities commonly require IELTS 6.0-7.0 (or TOEFL equivalents) for international applicants, and many accept prior English-medium education as proof. Verify per program.",
    officialPortals: [
      { name: "Department of Home Affairs (visas & permits)", url: "https://www.dha.gov.za" },
      { name: "Department of Higher Education and Training", url: "https://www.dhet.gov.za" },
    ],
    whyCountry: {
      jobOpportunities:
        "Africa's most industrialised economy: mining, banking (Johannesburg), manufacturing, IT (Cape Town's tech scene), tourism and agriculture. Official unemployment is very high (over 30% as of recent years) overall, but critical-skill occupations — engineers, IT, healthcare, trades — remain in demand, hence the Critical Skills list. Growth is modest (~0.5-1.5% in recent years), with improved electricity supply (load-shedding eased in 2024) boosting the outlook.",
      immigrantSeats:
        "No points-based immigration system; visas run through employer sponsorship (General Work, Critical Skills, Intra-company) and business visas. The Critical Skills Work Visa targets shortage occupations and can lead to PR; annual quotas are not published.",
      recessionInfo:
        "A brief COVID contraction in 2020, then stagnant-but-positive growth since (load-shedding and rail/logistics constraints suppressed output). 2024 saw better power supply and a more business-friendly shift, with a gradual recovery expected.",
      yearsToCitizenship:
        "Permanent residence typically becomes possible after ~5 years on qualifying work visas; citizenship by naturalisation generally requires ~5 further years as a permanent resident (plus language/character requirements). Verify current requirements with Home Affairs.",
    },
    prBenefits: [
      "Very low cost of living with first-world city infrastructure in the major metros.",
      "English-speaking environment — no language barrier for work or study.",
      "Critical-skills professionals enjoy targeted visa options and strong demand.",
      "World-class universities and research (UCT is consistently ranked Africa's top university).",
      "Unique lifestyle: beaches, mountains, safari, wine regions and a vibrant cultural scene.",
      "Gateway to African markets for business and regional careers.",
    ],
    inDemandOccupations: {
      count: 12,
      occupations: [
        "Civil & Mining Engineers",
        "Software Developers & IT Specialists",
        "Electricians & Skilled Trades",
        "Registered Nurses",
        "Doctors & Specialists",
        "Teachers (maths, science, English)",
        "Data Analysts & Data Scientists",
        "Accountants & Auditors",
        "Solar/Renewable Energy Technicians",
        "Agricultural Specialists",
        "Logistics & Supply Chain Managers",
        "Sales & Business Development Managers",
      ],
    },
    prPathways:
      "Study visa → Critical Skills Work Visa (shortage list; supports a PR application) or General Work Visa (employer-sponsored) → permanent residence typically after ~5 years on qualifying visas → citizenship by naturalisation after ~5 further years as a permanent resident (verify with the Department of Home Affairs).",
  },
] satisfies NewCountry[]

export default expansionCountries

// CJS/ESM interop shim (no-op under real ESM): this project's package.json has
// no "type" field, so bundlers/tsx may transpile this file to CommonJS, where
// Node's dynamic import() wraps module.exports as { default: {...} } and
// `m.default` would no longer point at the array itself. Keeping module.exports
// as the array (with a self-referencing `default` key, which JSON.stringify
// ignores for arrays) makes every access style — `import().default`,
// `import().default.default`, `require(...)` and `require(...).default` —
// resolve to the same 13-country list.
if (typeof module !== "undefined" && typeof module.exports === "object") {
  ;(expansionCountries as unknown as { default: typeof expansionCountries }).default =
    expansionCountries
  module.exports = expansionCountries
}
