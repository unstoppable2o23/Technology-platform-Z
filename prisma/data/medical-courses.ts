// Medical & health-sciences courses for the EduCompass database.
// Covers MBBS/MD (the primary medical degree), Nursing, Pharmacy, Dentistry,
// and Public Health for every supported country. Course naming follows local
// convention (MBBS in Commonwealth countries, MD in the US/Philippines, etc.)
// and fees are realistic ranges for international students where relevant.
//
// Shape (matches the existing seed `coursesData` entries):
//   { title, level, field, countryCode, description, duration, mode,
//     avgFees, eligibility, careerProspects: string[] }
//
// The seed script resolves `countryCode` (e.g. "US") to a countryId at runtime.

export interface MedicalCourseSeed {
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

const mdCareerProspects = [
  "General Physician",
  "Surgeon",
  "Medical Specialist",
  "Public Health Officer",
  "Medical Researcher",
]
const nursingCareerProspects = [
  "Registered Nurse",
  "Nurse Practitioner",
  "Clinical Coordinator",
  "Public Health Nurse",
  "Nurse Educator",
]
const pharmacyCareerProspects = [
  "Pharmacist",
  "Clinical Pharmacist",
  "Pharmaceutical Scientist",
  "Drug Safety Associate",
  "Pharmacy Manager",
]
const dentalCareerProspects = [
  "Dentist",
  "Dental Surgeon",
  "Orthodontist",
  "Oral Health Researcher",
  "Dental Public Health Officer",
]
const mphCareerProspects = [
  "Public Health Officer",
  "Epidemiologist",
  "Health Policy Analyst",
  "Program Manager",
  "Global Health Consultant",
]

// Helper to build a medicine (MBBS/MD) course for a country.
function medCourse(args: {
  title: string
  countryCode: string
  duration: string
  avgFees: string
  eligibility: string
  description: string
}): MedicalCourseSeed {
  return {
    title: args.title,
    level: "UG",
    field: "Medicine",
    countryCode: args.countryCode,
    description: args.description,
    duration: args.duration,
    mode: "Full-time",
    avgFees: args.avgFees,
    eligibility: args.eligibility,
    careerProspects: mdCareerProspects,
  }
}

// Helper to build a B.Sc Nursing course for a country.
function nursingCourse(args: {
  title: string
  countryCode: string
  duration: string
  avgFees: string
  eligibility: string
  description: string
}): MedicalCourseSeed {
  return {
    title: args.title,
    level: "UG",
    field: "Health Sciences",
    countryCode: args.countryCode,
    description: args.description,
    duration: args.duration,
    mode: "Full-time",
    avgFees: args.avgFees,
    eligibility: args.eligibility,
    careerProspects: nursingCareerProspects,
  }
}

// Helper to build a pharmacy course for a country.
function pharmacyCourse(args: {
  title: string
  countryCode: string
  duration: string
  avgFees: string
  eligibility: string
  description: string
}): MedicalCourseSeed {
  return {
    title: args.title,
    level: "UG",
    field: "Pharmacy",
    countryCode: args.countryCode,
    description: args.description,
    duration: args.duration,
    mode: "Full-time",
    avgFees: args.avgFees,
    eligibility: args.eligibility,
    careerProspects: pharmacyCareerProspects,
  }
}

// Helper to build a dentistry course for a country.
function dentalCourse(args: {
  title: string
  countryCode: string
  duration: string
  avgFees: string
  eligibility: string
  description: string
}): MedicalCourseSeed {
  return {
    title: args.title,
    level: "UG",
    field: "Dentistry",
    countryCode: args.countryCode,
    description: args.description,
    duration: args.duration,
    mode: "Full-time",
    avgFees: args.avgFees,
    eligibility: args.eligibility,
    careerProspects: dentalCareerProspects,
  }
}

// Helper to build a Master of Public Health course for a country.
function mphCourse(args: {
  title: string
  countryCode: string
  avgFees: string
  description: string
}): MedicalCourseSeed {
  return {
    title: args.title,
    level: "PG",
    field: "Public Health",
    countryCode: args.countryCode,
    description: args.description,
    duration: "1-2 years",
    mode: "Full-time",
    avgFees: args.avgFees,
    eligibility: "Bachelor's degree in health, sciences, or social sciences; IELTS/TOEFL for international students",
    careerProspects: mphCareerProspects,
  }
}

export const medicalCourses: MedicalCourseSeed[] = [
  // ---------- India ----------
  medCourse({ title: "MBBS (Bachelor of Medicine, Bachelor of Surgery)", countryCode: "IN", duration: "5.5 years (incl. internship)", avgFees: "INR 1-25 Lakhs/year", eligibility: "10+2 with PCB and English; NEET qualification; min 50% (40% reserved)", description: "A 5.5-year program (including a compulsory rotating internship) leading to registration as a medical doctor with the NMC." }),
  nursingCourse({ title: "B.Sc Nursing", countryCode: "IN", duration: "4 years", avgFees: "INR 50,000-2 Lakhs/year", eligibility: "10+2 with PCB; NEET/State nursing entrance; min 45%", description: "A 4-year degree preparing registered nurses for hospital, community, and public-health practice." }),
  pharmacyCourse({ title: "B.Pharm (Bachelor of Pharmacy)", countryCode: "IN", duration: "4 years", avgFees: "INR 1-3 Lakhs/year", eligibility: "10+2 with PCM/PCB; state/university entrance", description: "A 4-year professional degree covering pharmacology, pharmaceutics, and clinical pharmacy." }),
  dentalCourse({ title: "BDS (Bachelor of Dental Surgery)", countryCode: "IN", duration: "5 years (incl. internship)", avgFees: "INR 1-5 Lakhs/year", eligibility: "10+2 with PCB; NEET qualification", description: "A 5-year program (including internship) leading to registration as a dental surgeon." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "IN", avgFees: "INR 2-6 Lakhs/year", description: "Postgraduate program in epidemiology, biostatistics, health policy, and community health." }),

  // ---------- United States ----------
  medCourse({ title: "Doctor of Medicine (MD)", countryCode: "US", duration: "4 years (after bachelor's)", avgFees: "USD 40,000-70,000/year", eligibility: "Bachelor's degree with pre-med prerequisites; MCAT; high GPA; clinical experience", description: "A 4-year graduate medical program (after a bachelor's) leading to the MD degree, followed by residency training." }),
  nursingCourse({ title: "Bachelor of Science in Nursing (BSN)", countryCode: "US", duration: "4 years", avgFees: "USD 25,000-55,000/year", eligibility: "High school diploma; SAT; TOEFL for international students", description: "A 4-year nursing degree leading to RN licensure via the NCLEX-RN exam." }),
  pharmacyCourse({ title: "Doctor of Pharmacy (PharmD)", countryCode: "US", duration: "6 years (0-6) or 4 years (post-bachelor's)", avgFees: "USD 30,000-60,000/year", eligibility: "High school diploma (0-6) or bachelor's + PCAT; prerequisite courses", description: "A professional doctorate preparing pharmacists for licensure (NAPLEX)." }),
  dentalCourse({ title: "Doctor of Dental Surgery (DDS) / Doctor of Dental Medicine (DMD)", countryCode: "US", duration: "4 years (after bachelor's)", avgFees: "USD 45,000-80,000/year", eligibility: "Bachelor's degree; DAT; prerequisite science courses", description: "A 4-year professional doctorate leading to dental licensure." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "US", avgFees: "USD 30,000-60,000/year", description: "Graduate program in epidemiology, biostatistics, health policy, and environmental health at leading schools of public health." }),

  // ---------- United Kingdom ----------
  medCourse({ title: "MBBS (Bachelor of Medicine, Bachelor of Surgery)", countryCode: "GB", duration: "5-6 years", avgFees: "GBP 30,000-50,000/year (international)", eligibility: "A-levels (Chemistry + Biology); UCAT/BMAT; IELTS 7.0; interview", description: "A 5-6 year undergraduate medical degree leading to GMC registration, followed by foundation training." }),
  nursingCourse({ title: "BSc (Hons) Nursing (Adult / Child / Mental Health)", countryCode: "GB", duration: "3 years", avgFees: "GBP 20,000-30,000/year (international)", eligibility: "A-levels or equivalent; IELTS 7.0; literacy/numeracy assessment", description: "A 3-year degree leading to NMC registration as an adult, child, or mental-health nurse." }),
  pharmacyCourse({ title: "MPharm (Master of Pharmacy)", countryCode: "GB", duration: "4 years", avgFees: "GBP 25,000-40,000/year (international)", eligibility: "A-levels in Chemistry + one science; IELTS 7.0; interview", description: "A 4-year integrated master's leading to pre-registration training and GPhC registration." }),
  dentalCourse({ title: "BDS (Bachelor of Dental Surgery)", countryCode: "GB", duration: "5 years", avgFees: "GBP 35,000-50,000/year (international)", eligibility: "A-levels (Chemistry + Biology); UCAT; IELTS 7.0; interview", description: "A 5-year degree leading to GDC registration as a dentist." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "GB", avgFees: "GBP 25,000-40,000/year (international)", description: "Graduate program at leading UK schools of public health, covering epidemiology and global health." }),

  // ---------- Canada ----------
  medCourse({ title: "Doctor of Medicine (MD)", countryCode: "CA", duration: "4 years (after bachelor's)", avgFees: "CAD 25,000-90,000/year (international)", eligibility: "Bachelor's degree; MCAT (most); prerequisite courses; CASPer", description: "A 4-year graduate medical program leading to MD, followed by residency and MCC licensure." }),
  nursingCourse({ title: "Bachelor of Science in Nursing (BScN)", countryCode: "CA", duration: "4 years", avgFees: "CAD 20,000-45,000/year (international)", eligibility: "High school with English + sciences; IELTS 7.0; supplemental application", description: "A 4-year nursing degree leading to NCLEX-RN and provincial registration." }),
  pharmacyCourse({ title: "Doctor of Pharmacy (PharmD)", countryCode: "CA", duration: "4 years (after 1-2 yrs pre-pharmacy)", avgFees: "CAD 25,000-50,000/year (international)", eligibility: "Pre-pharmacy coursework; PCAT (some); interview", description: "A professional doctorate preparing pharmacists for PEBC and licensure." }),
  dentalCourse({ title: "Doctor of Dental Surgery (DDS) / Doctor of Dental Medicine (DMD)", countryCode: "CA", duration: "4 years (after bachelor's)", avgFees: "CAD 40,000-90,000/year (international)", eligibility: "Bachelor's degree; DAT; prerequisite courses", description: "A 4-year professional degree leading to NDEB certification and licensure." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "CA", avgFees: "CAD 20,000-40,000/year (international)", description: "Graduate program in public-health sciences at Canadian universities." }),

  // ---------- Australia ----------
  medCourse({ title: "Doctor of Medicine (MD) / MBBS", countryCode: "AU", duration: "4-6 years", avgFees: "AUD 45,000-80,000/year (international)", eligibility: "Bachelor's (grad-entry) or high school (undergrad); GAMSAT/UMAT; IELTS 7.0; interview", description: "A 4-year graduate-entry or 5-6 year undergraduate medical degree leading to AMC registration." }),
  nursingCourse({ title: "Bachelor of Nursing", countryCode: "AU", duration: "3 years", avgFees: "AUD 30,000-42,000/year (international)", eligibility: "High school with English; IELTS 7.0; immunisation records; criminal check", description: "A 3-year degree leading to AHPRA registration as a Registered Nurse." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy / Master of Pharmacy", countryCode: "AU", duration: "4 years (BPharm) or 2 years (MPharm)", avgFees: "AUD 40,000-55,000/year (international)", eligibility: "High school (BPharm) or bachelor's (MPharm); IELTS 7.0; prerequisite sciences", description: "Leads to AHPRA registration after intern training and exams." }),
  dentalCourse({ title: "Bachelor of Dental Surgery (BDS) / Doctor of Dental Medicine (DMD)", countryCode: "AU", duration: "5 years", avgFees: "AUD 60,000-85,000/year (international)", eligibility: "High school with high ATAR or bachelor's; UCAT; IELTS 7.0; interview", description: "A 5-year degree leading to ADC registration as a dentist." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "AU", avgFees: "AUD 35,000-50,000/year (international)", description: "Graduate program in public health at Australian universities." }),

  // ---------- Germany ----------
  medCourse({ title: "Medizin (State Examination / Dr. med.)", countryCode: "DE", duration: "6 years + 1 year internship", avgFees: "EUR 150-350/semester (public) + semester contribution", eligibility: "Abitur/high school with high grades; TestAS; C1 German (TestDaF/DSH) for most programs; TMS (some)", description: "A 6-year program (in German, with some English pilot tracks) culminating in the state medical exam (Approbation)." }),
  nursingCourse({ title: "B.Sc. Nursing (Pflege)", countryCode: "DE", duration: "3-4 years", avgFees: "EUR 150-350/semester (public); vocational training often paid", eligibility: "Secondary school certificate; B1/B2 German; health check", description: "Nursing is offered as a dual vocational training (paid) or a B.Sc. at universities of applied sciences." }),
  pharmacyCourse({ title: "Pharmazie (State Examination)", countryCode: "DE", duration: "4 years + 1 year internship", avgFees: "EUR 150-350/semester (public)", eligibility: "Abitur; TestAS; C1 German; strong chemistry/biology", description: "A regulated 4-year program + practical year leading to the state pharmacy exam (Approbation)." }),
  dentalCourse({ title: "Zahnmedizin (Dentistry, State Examination)", countryCode: "DE", duration: "5-6 years", avgFees: "EUR 150-350/semester (public)", eligibility: "Abitur; C1 German; TestAS; strong biology/chemistry", description: "A 5-6 year program leading to the state dental exam (Approbation) and licensure." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "DE", avgFees: "EUR 150-1,500/semester (public)", description: "English-taught master's in public health at German universities." }),

  // ---------- France ----------
  medCourse({ title: "Diplôme de Formation Générale en Sciences Médicales (DFGSM) → Doctorat en Médecine", countryCode: "FR", duration: "9 years (incl. internship/residency)", avgFees: "EUR 170-3,770/year (public)", eligibility: "Baccalauréat with sciences; PASS/LAS first-year selection; C1 French", description: "Medical studies begin with a competitive first year (PACES/PASS), followed by a long cycle leading to the State Doctor of Medicine diploma." }),
  nursingCourse({ title: "Diplôme d'État d'Infirmier (DEI) → B.Sc. Nursing", countryCode: "FR", duration: "3 years", avgFees: "EUR 170-3,770/year (public)", eligibility: "Baccalauréat; B2 French; selection interview", description: "A 3-year program (often apprenticeship-based) leading to the State Nursing Diploma and EU recognition." }),
  pharmacyCourse({ title: "Diplôme d'État de Docteur en Pharmacie", countryCode: "FR", duration: "6-9 years", avgFees: "EUR 170-3,770/year (public)", eligibility: "Baccalauréat; PASS first-year selection; C1 French", description: "Pharmacy studies via PASS selection, leading to the State Doctor of Pharmacy diploma." }),
  dentalCourse({ title: "Diplôme de Docteur en Chirurgie Dentaire", countryCode: "FR", duration: "6 years", avgFees: "EUR 170-3,770/year (public)", eligibility: "Baccalauréat; PASS selection; C1 French", description: "A 6-year dental program leading to the State Doctor of Dental Surgery diploma." }),
  mphCourse({ title: "Master Santé Publique (MPH)", countryCode: "FR", avgFees: "EUR 243-3,770/year (public)", description: "Master's in public health at French schools of public health (e.g. EHESP)." }),

  // ---------- Netherlands ----------
  medCourse({ title: "Bachelor + Master in Medicine (Geneeskunde)", countryCode: "NL", duration: "6 years (3+3)", avgFees: "EUR 8,000-15,000/year (EU); higher for non-EU", eligibility: "VWO diploma with biology/chemistry; C1 Dutch (most programs); numerus fixus selection", description: "A 3-year BSc + 3-year MSc in medicine leading to the medical doctor qualification and BIG registration." }),
  nursingCourse({ title: "Bachelor of Nursing (Verpleegkunde)", countryCode: "NL", duration: "4 years", avgFees: "EUR 8,000-15,000/year (EU)", eligibility: "HAVO/VWO; B2 Dutch; selection (numerous fixus for some schools)", description: "A 4-year HBO bachelor leading to nursing registration." }),
  pharmacyCourse({ title: "Master Pharmacy", countryCode: "NL", duration: "6 years (3+3)", avgFees: "EUR 8,000-15,000/year (EU)", eligibility: "VWO with chemistry; C1 Dutch; numerus fixus", description: "A 3-year BSc + 3-year MSc leading to pharmacist registration." }),
  dentalCourse({ title: "Master Dentistry (Tandheelkunde)", countryCode: "NL", duration: "6 years (3+3)", avgFees: "EUR 8,000-15,000/year (EU)", eligibility: "VWO with biology/chemistry; C1 Dutch; numerus fixus", description: "A 3-year BSc + 3-year MSc leading to dentist registration." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "NL", avgFees: "EUR 15,000-25,000/year (non-EU)", description: "English-taught MPH at Dutch universities." }),

  // ---------- Singapore ----------
  medCourse({ title: "MBBS / MD (Graduate Medicine)", countryCode: "SG", duration: "5 years (MBBS) or 4 years (MD grad-entry)", avgFees: "SGD 40,000-75,000/year (international, subsidised with bond)", eligibility: "A-Levels/IB or bachelor's; BMAT/GAMSAT; interview; high grades", description: "A 5-year undergraduate or 4-year graduate medical degree at NUS/NTM leading to SMC registration." }),
  nursingCourse({ title: "Bachelor of Science (Nursing)", countryCode: "SG", duration: "3-4 years", avgFees: "SGD 20,000-40,000/year (international, subsidised with bond)", eligibility: "A-Levels/IB; English proficiency; interview; health clearance", description: "A degree leading to SNB registration as a Registered Nurse." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy (Hons)", countryCode: "SG", duration: "4 years", avgFees: "SGD 25,000-45,000/year (international, subsidised)", eligibility: "A-Levels/IB with chemistry; interview", description: "A 4-year honours degree leading to pharmacist registration with the SPC." }),
  dentalCourse({ title: "Bachelor of Dental Surgery (BDS)", countryCode: "SG", duration: "4 years (grad-entry)", avgFees: "SGD 50,000-80,000/year (international, subsidised)", eligibility: "A-Levels or bachelor's; DAT/qualifying test; interview", description: "A 4-year graduate dental degree leading to SDC registration." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "SG", avgFees: "SGD 40,000-60,000/year (international)", description: "MPH at the NUS Saw Swee Hock School of Public Health." }),

  // ---------- Ireland ----------
  medCourse({ title: "MB BCh BAO (Bachelor of Medicine, Surgery and Obstetrics)", countryCode: "IE", duration: "5-6 years", avgFees: "EUR 35,000-55,000/year (non-EU)", eligibility: "Leaving Cert / A-Levels with chemistry; HPAT; IELTS 7.0; interview", description: "A 5-6 year medical degree (RCSI, Trinity, UCD, Galway, Limerick) leading to IMC registration." }),
  nursingCourse({ title: "BSc Nursing (General / Psychiatric / Intellectual Disability)", countryCode: "IE", duration: "4 years", avgFees: "EUR 15,000-25,000/year (non-EU)", eligibility: "Leaving Cert with sciences; IELTS 6.5; interview", description: "A 4-year degree leading to NMBI registration." }),
  pharmacyCourse({ title: "BSc Pharmacy / MPharm", countryCode: "IE", duration: "5 years (4+1)", avgFees: "EUR 25,000-45,000/year (non-EU)", eligibility: "Leaving Cert with chemistry; IELTS 6.5; selection", description: "Leads to PSI registration after internship." }),
  dentalCourse({ title: "BDS (Bachelor of Dental Surgery)", countryCode: "IE", duration: "5 years", avgFees: "EUR 35,000-45,000/year (non-EU)", eligibility: "Leaving Cert / A-Levels with chemistry; HPAT; interview", description: "A 5-year degree at Trinity/UCC leading to Dental Council registration." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "IE", avgFees: "EUR 15,000-25,000/year (non-EU)", description: "MPH at Irish universities." }),

  // ---------- New Zealand ----------
  medCourse({ title: "MB ChB (Bachelor of Medicine and Bachelor of Surgery)", countryCode: "NZ", duration: "6 years", avgFees: "NZD 40,000-80,000/year (international)", eligibility: "1st-year Health Sciences + UMAT; or graduate entry; high grades; interview", description: "A 6-year medical degree (Otago/Auckland) leading to MCNZ registration." }),
  nursingCourse({ title: "Bachelor of Nursing", countryCode: "NZ", duration: "3 years", avgFees: "NZD 30,000-45,000/year (international)", eligibility: "NCEA L3 / equivalent; IELTS 7.0; health clearance", description: "A 3-year degree leading to NCNZ registration." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy (BPharm)", countryCode: "NZ", duration: "4 years + internship", avgFees: "NZD 40,000-55,000/year (international)", eligibility: "1st-year Health Sciences selection; IELTS 7.0", description: "A 4-year degree + internship leading to Pharmaceutical Council registration." }),
  dentalCourse({ title: "BDS (Bachelor of Dental Surgery)", countryCode: "NZ", duration: "5 years", avgFees: "NZD 70,000-90,000/year (international)", eligibility: "1st-year Health Sciences; UMAT; interview", description: "A 5-year degree (Otago) leading to DCNZ registration." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "NZ", avgFees: "NZD 40,000-55,000/year (international)", description: "MPH at Otago and Auckland." }),

  // ---------- United Arab Emirates ----------
  medCourse({ title: "Doctor of Medicine (MD) / MBBS", countryCode: "AE", duration: "6 years", avgFees: "AED 120,000-180,000/year", eligibility: "High school with sciences; entrance exam; IELTS; interview", description: "6-year medical degrees at Gulf Medical University, Mohammed Bin Rashid University, and Khalifa University." }),
  nursingCourse({ title: "BSc Nursing", countryCode: "AE", duration: "4 years", avgFees: "AED 60,000-100,000/year", eligibility: "High school with sciences; IELTS 6.5; interview", description: "A 4-year degree leading to DHA/MOH licensure eligibility." }),
  pharmacyCourse({ title: "Doctor of Pharmacy (PharmD) / BPharm", countryCode: "AE", duration: "5-6 years", avgFees: "AED 80,000-130,000/year", eligibility: "High school with sciences; entrance exam; IELTS", description: "Professional pharmacy degree at Gulf/Sharjah universities." }),
  dentalCourse({ title: "Doctor of Dental Medicine (DMD) / BDS", countryCode: "AE", duration: "5-6 years", avgFees: "AED 120,000-170,000/year", eligibility: "High school with sciences; entrance exam; interview", description: "A 5-6 year dental degree at UAE dental colleges." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "AE", avgFees: "AED 70,000-110,000/year", description: "MPH at UAE and Sharjah universities." }),

  // ---------- Japan ----------
  medCourse({ title: "Doctor of Medicine (MD / Igakuhakase)", countryCode: "JP", duration: "6 years", avgFees: "JPY 3,000,000-9,000,000/year (private); lower at national (entrance exam)", eligibility: "High school; entrance exam (EJU for international); high Japanese (N1/N2) for most programs", description: "A 6-year undergraduate medical program leading to the national medical licensing exam." }),
  nursingCourse({ title: "Bachelor of Nursing (Kango)", countryCode: "JP", duration: "4 years", avgFees: "JPY 1,000,000-1,800,000/year (private)", eligibility: "High school; entrance exam; Japanese proficiency", description: "A 4-year degree leading to the national nursing licensing exam." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy (6-year)", countryCode: "JP", duration: "6 years", avgFees: "JPY 1,500,000-2,500,000/year (private)", eligibility: "High school; entrance exam; Japanese proficiency", description: "A 6-year pharmacy degree leading to the national pharmacist licensing exam." }),
  dentalCourse({ title: "Doctor of Dental Surgery (DDS / Shika)", countryCode: "JP", duration: "6 years", avgFees: "JPY 4,000,000-8,000,000/year (private)", eligibility: "High school; entrance exam; Japanese proficiency", description: "A 6-year dental program leading to the national dental licensing exam." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "JP", avgFees: "JPY 800,000-1,200,000/year", description: "English-taught MPH programs at Japanese graduate schools of public health." }),

  // ---------- China ----------
  medCourse({ title: "MBBS (English-medium) / Bachelor of Medicine", countryCode: "CN", duration: "6 years (incl. internship)", avgFees: "USD 3,000-6,000/year (English MBBS)", eligibility: "10+2 with PCB; NEET for Indian students; high school transcripts; HSK for Chinese-medium", description: "A 6-year English-medium MBBS offered by 45+ MOE-approved Chinese medical universities; recognised by WHO and NMC (India)." }),
  nursingCourse({ title: "Bachelor of Nursing (English-medium)", countryCode: "CN", duration: "4 years", avgFees: "USD 2,500-4,500/year", eligibility: "High school with sciences; IELTS/TOEFL or English-medium proof", description: "A 4-year English-medium nursing degree at Chinese medical universities." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy", countryCode: "CN", duration: "4 years", avgFees: "USD 2,800-5,000/year", eligibility: "High school with sciences; English proficiency", description: "A 4-year pharmacy degree at Chinese universities, some English-medium." }),
  dentalCourse({ title: "BDS (Bachelor of Dental Surgery)", countryCode: "CN", duration: "5-6 years", avgFees: "USD 3,500-6,000/year", eligibility: "High school with sciences; English proficiency", description: "A 5-6 year dental surgery degree at Chinese stomatological universities." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "CN", avgFees: "USD 4,000-8,000/year", description: "English-taught MPH at Chinese universities, e.g. Peking Union / Fudan." }),

  // ---------- South Korea ----------
  medCourse({ title: "Doctor of Medicine (MD / Uihak)", countryCode: "KR", duration: "6 years", avgFees: "KRW 8,000,000-15,000,000/year (private)", eligibility: "High school; CSAT (Suneung) at top percentile; Korean proficiency", description: "A 6-year undergraduate medical program leading to the Korean medical licensing exam." }),
  nursingCourse({ title: "Bachelor of Science in Nursing (Ganho)", countryCode: "KR", duration: "4 years", avgFees: "KRW 5,000,000-10,000,000/year (private)", eligibility: "High school; CSAT; Korean proficiency", description: "A 4-year degree leading to the national nursing licensing exam." }),
  pharmacyCourse({ title: "Doctor of Pharmacy (PharmD, 6-year)", countryCode: "KR", duration: "6 years (2+4)", avgFees: "KRW 7,000,000-12,000,000/year (private)", eligibility: "Pre-pharmacy 2 years + PEET entrance exam; Korean proficiency", description: "A 6-year (2+4) professional doctorate leading to the pharmacist licensing exam." }),
  dentalCourse({ title: "Doctor of Dental Surgery (DDS / Chigwa)", countryCode: "KR", duration: "6 years", avgFees: "KRW 10,000,000-16,000,000/year (private)", eligibility: "High school; CSAT at top percentile; Korean proficiency", description: "A 6-year dental program leading to the dental licensing exam." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "KR", avgFees: "KRW 6,000,000-10,000,000/year", description: "English-taught MPH at Korean graduate schools of public health." }),

  // ---------- Switzerland ----------
  medCourse({ title: "Master of Medicine (Humanmedizin)", countryCode: "CH", duration: "6 years (BSc 3 + MSc 3)", avgFees: "CHF 730-1,500/semester (public)", eligibility: "Matura/gymnasium; HIN entrance exam; C1 German/French for most programs", description: "A 6-year BSc+MSc at Swiss medical faculties (Zurich, Geneva, Basel, Bern, Lausanne) leading to the federal medical diploma." }),
  nursingCourse({ title: "BSc in Nursing (Pflege)", countryCode: "CH", duration: "3 years", avgFees: "CHF 730-3,000/semester", eligibility: "Vocational baccalaureate; B2 German/French; apprenticeship option", description: "A 3-year degree at universities of applied sciences (or paid vocational training)." }),
  pharmacyCourse({ title: "Master of Pharmacy", countryCode: "CH", duration: "5-6 years (BSc+MSc)", avgFees: "CHF 730-1,500/semester (public)", eligibility: "Matura; HIN exam (some); C1 German/French", description: "Leads to the federal pharmacy diploma and cantonal licensure." }),
  dentalCourse({ title: "Master of Dental Medicine (Zahnmedizin)", countryCode: "CH", duration: "6 years (BSc+MSc)", avgFees: "CHF 730-1,500/semester (public)", eligibility: "Matura; C1 German/French", description: "A 6-year program leading to the federal dental diploma." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "CH", avgFees: "CHF 730-3,000/semester (public)", description: "MPH at Swiss schools of public health (e.g. SSPH+)." }),

  // ---------- Sweden ----------
  medCourse({ title: "Läkarprogrammet (Medical Programme)", countryCode: "SE", duration: "5.5-6 years", avgFees: "SEK 0 (EU) / SEK 180,000-260,000/year (non-EU)", eligibility: "Upper-secondary with biology/Chemistry/Physics; C1 Swedish; högskoleprovet; selection", description: "A 5.5-6 year integrated medical programme leading to the Swedish medical licence." }),
  nursingCourse({ title: "Sjuksköterskeprogrammet (BSc Nursing)", countryCode: "SE", duration: "3 years", avgFees: "SEK 0 (EU) / SEK 110,000-180,000/year (non-EU)", eligibility: "Upper-secondary; C1 Swedish; biology/chemistry", description: "A 3-year degree leading to registration with the National Board of Health and Welfare." }),
  pharmacyCourse({ title: "Master of Science in Pharmacy (Receptarie/Apotekare)", countryCode: "SE", duration: "5 years", avgFees: "SEK 0 (EU) / SEK 140,000-220,000/year (non-EU)", eligibility: "Upper-secondary with chemistry; C1 Swedish", description: "A 5-year programme leading to pharmacist qualification." }),
  dentalCourse({ title: "Tandläkarprogrammet (Dentistry)", countryCode: "SE", duration: "5 years", avgFees: "SEK 0 (EU) / SEK 220,000-300,000/year (non-EU)", eligibility: "Upper-secondary with sciences; C1 Swedish; högskoleprovet", description: "A 5-year dental programme leading to the dental licence." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "SE", avgFees: "SEK 110,000-180,000/year (non-EU)", description: "English-taught MPH at Karolinska Institutet and other Swedish universities." }),

  // ---------- Italy ----------
  medCourse({ title: "Laurea Magistrale in Medicina e Chirurgia (LM-41)", countryCode: "IT", duration: "6 years", avgFees: "EUR 156-4,000/year (public, income-based)", eligibility: "High school diploma; IMAT admission test; English for English-medium (Pavia, Milan, Rome, Naples, Bari)", description: "A 6-year single-cycle degree (English-medium at several universities via IMAT) leading to the state medical exam." }),
  nursingCourse({ title: "Laurea in Infermieristica (BSc Nursing)", countryCode: "IT", duration: "3 years", avgFees: "EUR 156-4,000/year (public)", eligibility: "High school diploma; entrance test; Italian B2", description: "A 3-year degree leading to nursing registration." }),
  pharmacyCourse({ title: "Laurea Magistrale in Farmacia (LM-13)", countryCode: "IT", duration: "5 years (single-cycle)", avgFees: "EUR 156-4,000/year (public)", eligibility: "High school diploma; entrance test; Italian B2", description: "A 5-year single-cycle degree leading to the state pharmacy exam." }),
  dentalCourse({ title: "Laurea Magistrale in Odontoiatria e Protesi Dentaria (LM-46)", countryCode: "IT", duration: "6 years", avgFees: "EUR 156-4,000/year (public)", eligibility: "High school diploma; entrance test; Italian B2", description: "A 6-year single-cycle degree leading to the dental licence." }),
  mphCourse({ title: "Master in Public Health (MPH)", countryCode: "IT", avgFees: "EUR 1,500-6,000/year", description: "MPH at Italian universities (e.g. Sapienza, Bologna)." }),

  // ---------- Spain ----------
  medCourse({ title: "Grado en Medicina", countryCode: "ES", duration: "6 years", avgFees: "EUR 700-3,000/year (public); EUR 8,000-18,000/year (private)", eligibility: "Bachillerato + EBAU/Selectividad; high cut-off mark; Spanish B2/C1", description: "A 6-year single-cycle degree leading to the MIR specialisation pathway." }),
  nursingCourse({ title: "Grado en Enfermería", countryCode: "ES", duration: "4 years", avgFees: "EUR 700-2,500/year (public); EUR 6,000-12,000/year (private)", eligibility: "Bachillerato + EBAU; Spanish B2", description: "A 4-year degree leading to nursing registration." }),
  pharmacyCourse({ title: "Grado en Farmacia", countryCode: "ES", duration: "5 years", avgFees: "EUR 900-2,500/year (public); EUR 8,000-15,000/year (private)", eligibility: "Bachillerato + EBAU; Spanish B2", description: "A 5-year degree leading to the pharmacist registration." }),
  dentalCourse({ title: "Grado en Odontología", countryCode: "ES", duration: "5 years", avgFees: "EUR 1,200-3,000/year (public); EUR 12,000-20,000/year (private)", eligibility: "Bachillerato + EBAU; Spanish B2", description: "A 5-year degree leading to dental registration." }),
  mphCourse({ title: "Máster Universitario en Salud Pública (MPH)", countryCode: "ES", avgFees: "EUR 1,500-5,000/year", description: "MPH at Spanish universities (e.g. Barcelona, Autónoma de Madrid)." }),

  // ---------- Malaysia ----------
  medCourse({ title: "Doctor of Medicine (MD) / MBBS", countryCode: "MY", duration: "5-6 years", avgFees: "MYR 60,000-150,000/year (international)", eligibility: "A-Levels/IB/STPM with chemistry and biology; IELTS 6.5; interview; MMC recognition", description: "A 5-6 year medical degree at MMC-recognised Malaysian medical schools, leading to MMC registration." }),
  nursingCourse({ title: "BSc (Hons) Nursing", countryCode: "MY", duration: "4 years", avgFees: "MYR 25,000-50,000/year (international)", eligibility: "A-Levels/STPM; IELTS 6.0; health clearance", description: "A 4-year degree leading to Nursing Board Malaysia registration." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy (Hons)", countryCode: "MY", duration: "4 years", avgFees: "MYR 50,000-90,000/year (international)", eligibility: "A-Levels/STPM with chemistry; IELTS 6.5; interview", description: "A 4-year degree leading to pharmacist registration (provisional then full)." }),
  dentalCourse({ title: "Bachelor of Dental Surgery (BDS)", countryCode: "MY", duration: "5 years", avgFees: "MYR 90,000-160,000/year (international)", eligibility: "A-Levels/STPM with chemistry and biology; IELTS 6.5; interview", description: "A 5-year dental degree leading to Malaysian Dental Council registration." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "MY", avgFees: "MYR 30,000-60,000/year (international)", description: "MPH at Malaysian universities (e.g. Malaya, USM)." }),

  // ---------- Hong Kong ----------
  medCourse({ title: "MBBS (Bachelor of Medicine and Bachelor of Surgery)", countryCode: "HK", duration: "6 years", avgFees: "HKD 145,000-182,000/year (non-local)", eligibility: "IB/A-Levels with chemistry; high grades; interview; IELTS 6.5", description: "A 6-year medical degree at HKU/CUHK leading to MCHK registration." }),
  nursingCourse({ title: "Bachelor of Nursing (BNurs)", countryCode: "HK", duration: "5 years", avgFees: "HKD 145,000-182,000/year (non-local)", eligibility: "IB/A-Levels; IELTS 6.5; interview", description: "A 5-year degree leading to Nursing Council of Hong Kong registration." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy (BPharm)", countryCode: "HK", duration: "4 years", avgFees: "HKD 145,000-182,000/year (non-local)", eligibility: "IB/A-Levels with chemistry; IELTS 6.5", description: "A 4-year degree leading to Pharmacy and Poisons Board registration." }),
  dentalCourse({ title: "Bachelor of Dental Surgery (BDS)", countryCode: "HK", duration: "6 years", avgFees: "HKD 145,000-182,000/year (non-local)", eligibility: "IB/A-Levels with chemistry; high grades; interview", description: "A 6-year dental degree at HKU leading to Dental Council registration." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "HK", avgFees: "HKD 150,000-180,000/year (non-local)", description: "MPH at HKU and CUHK schools of public health." }),

  // ---------- Georgia ----------
  medCourse({ title: "Doctor of Medicine (MD, English-medium)", countryCode: "GE", duration: "6 years", avgFees: "USD 4,000-8,000/year", eligibility: "10+2 with Biology; NEET for Indian students; English proficiency; no entrance exam at most universities", description: "A 6-year English-medium MD program recognised by WHO, ECFMG and NMC (India), with clinical training at Georgian hospitals." }),
  nursingCourse({ title: "Bachelor of Nursing", countryCode: "GE", duration: "4 years", avgFees: "USD 3,000-5,000/year", eligibility: "High school with sciences; English proficiency", description: "A 4-year nursing degree at Georgian medical universities." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy", countryCode: "GE", duration: "4 years", avgFees: "USD 3,500-5,500/year", eligibility: "High school with sciences; English proficiency", description: "A 4-year pharmacy degree at Georgian universities." }),
  dentalCourse({ title: "Doctor of Dental Medicine (DMD)", countryCode: "GE", duration: "5 years", avgFees: "USD 4,500-7,000/year", eligibility: "10+2 with Biology; English proficiency", description: "A 5-year English-medium dental degree at Georgian medical universities." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "GE", avgFees: "USD 3,500-5,500/year", description: "MPH at Georgian medical universities." }),

  // ---------- Philippines ----------
  medCourse({ title: "Doctor of Medicine (MD, US-pattern)", countryCode: "PH", duration: "4 years (after pre-med BS)", avgFees: "USD 3,000-8,000/year", eligibility: "Pre-med BS (Biology/Psychology); NMAT; NEET for Indian students; English proficiency", description: "A 4-year MD program following the US curriculum, recognised by WHO, ECFMG and NMC (India); prepares students for USMLE." }),
  nursingCourse({ title: "Bachelor of Science in Nursing (BSN)", countryCode: "PH", duration: "4 years", avgFees: "USD 2,000-5,000/year", eligibility: "High school with sciences; English proficiency; entrance exam", description: "A 4-year BSN leading to the Philippine Nurse Licensure Exam and global nursing careers." }),
  pharmacyCourse({ title: "Doctor of Pharmacy (PharmD) / BS Pharmacy", countryCode: "PH", duration: "4-5 years", avgFees: "USD 2,500-5,500/year", eligibility: "High school with sciences; English proficiency; entrance exam", description: "A 4-5 year pharmacy degree leading to the Pharmacist Licensure Exam." }),
  dentalCourse({ title: "Doctor of Dental Medicine (DMD)", countryCode: "PH", duration: "6 years (incl. pre-dent)", avgFees: "USD 3,000-6,000/year", eligibility: "High school with sciences; NMAT-equivalent; English proficiency", description: "A 6-year dental degree leading to the Dental Licensure Exam." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "PH", avgFees: "USD 2,500-5,000/year", description: "MPH at UP Manila and other Philippine universities." }),

  // ---------- Kyrgyzstan ----------
  medCourse({ title: "Doctor of Medicine (MD, English-medium)", countryCode: "KG", duration: "6 years (incl. internship)", avgFees: "USD 2,800-5,500/year", eligibility: "10+2 with Biology; NEET for Indian students; English proficiency; no entrance exam", description: "A 6-year English-medium MD program recognised by WHO, ECFMG and NMC (India), at very affordable tuition." }),
  nursingCourse({ title: "Bachelor of Nursing", countryCode: "KG", duration: "4 years", avgFees: "USD 2,000-3,500/year", eligibility: "High school with sciences; English proficiency", description: "A 4-year nursing degree at Kyrgyz medical academies." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy", countryCode: "KG", duration: "5 years", avgFees: "USD 2,500-4,000/year", eligibility: "High school with sciences; English proficiency", description: "A 5-year pharmacy degree at Kyrgyz medical universities." }),
  dentalCourse({ title: "Doctor of Dental Medicine (DMD) / Dentistry", countryCode: "KG", duration: "5 years", avgFees: "USD 3,000-4,500/year", eligibility: "10+2 with Biology; English proficiency", description: "A 5-year dentistry degree at Kyrgyz medical academies." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "KG", avgFees: "USD 2,500-4,000/year", description: "MPH at Kyrgyz State Medical Academy." }),

  // ---------- Russia ----------
  medCourse({ title: "Doctor of Medicine (MD / Vrach), English-medium", countryCode: "RU", duration: "6 years (incl. internship)", avgFees: "USD 4,000-9,000/year", eligibility: "10+2 with Biology; NEET for Indian students; English proficiency; some universities require Russian for clinicals", description: "A 6-year MD program at Russian medical universities, recognised by WHO, ECFMG and NMC (India). English-medium for first 3 years at most universities." }),
  nursingCourse({ title: "Bachelor of Nursing (Sestrinskoe delo)", countryCode: "RU", duration: "4 years", avgFees: "USD 3,000-5,000/year", eligibility: "High school with sciences; English or Russian proficiency", description: "A 4-year nursing degree at Russian medical colleges." }),
  pharmacyCourse({ title: "Bachelor of Pharmacy (Farmatsiya)", countryCode: "RU", duration: "5 years", avgFees: "USD 4,000-6,500/year", eligibility: "High school with sciences; English or Russian proficiency", description: "A 5-year pharmacy degree at Russian medical universities." }),
  dentalCourse({ title: "Doctor of Dental Medicine (Stomatologiya)", countryCode: "RU", duration: "5 years", avgFees: "USD 4,500-7,500/year", eligibility: "10+2 with Biology; English or Russian proficiency", description: "A 5-year dental degree at Russian medical universities." }),
  mphCourse({ title: "Master of Public Health (MPH)", countryCode: "RU", avgFees: "USD 4,000-6,500/year", description: "English-taught MPH at Russian medical universities." }),
]
