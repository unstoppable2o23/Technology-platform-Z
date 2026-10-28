// Comprehensive real-world scholarships database for EduCompass.
// 150 scholarships across 25 countries (6 per country), covering
// Government, University and Private/foundation funding at UG, PG,
// DOCTORAL and All levels. Country is referenced by ISO-style code
// (matching Country.code) and resolved to countryId at seed time.

export interface ScholarshipSeedData {
  name: string
  countryCode: string
  provider?: string
  amount?: string
  eligibility: string
  deadline?: string
  description: string
  type: "Government" | "University" | "Private"
  level: "UG" | "PG" | "DOCTORAL" | "All"
  officialLink?: string
}

export const scholarshipsData: ScholarshipSeedData[] = [
  // ============================= US =============================
  {
    name: "Fulbright Foreign Student Program",
    countryCode: "US",
    provider: "U.S. Department of State / IIE",
    amount: "Full tuition + living stipend + travel + health insurance",
    eligibility:
      "Citizens of eligible countries; bachelor's degree; academic excellence; admission to a U.S. institution; English proficiency (TOEFL/IELTS).",
    deadline: "May-July (varies by country)",
    description:
      "The U.S. Government's flagship international educational exchange program enabling graduate students and professionals to study, teach and conduct research in the United States.",
    type: "Government",
    level: "All",
    officialLink: "https://foreign.fulbrightonline.org",
  },
  {
    name: "Hubert H. Humphrey Fellowship Program",
    countryCode: "US",
    provider: "U.S. Department of State",
    amount: "Full tuition + living allowance + travel + professional development",
    eligibility:
      "Mid-career professionals from eligible countries; bachelor's degree; 5+ years work experience; demonstrated leadership and public service commitment.",
    deadline: "June-July (varies by country)",
    description:
      "A one-year non-degree program bringing accomplished mid-career professionals from designated countries to the U.S. for leadership development and academic study.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.humphreyfellowship.org",
  },
  {
    name: "Stanford Knight-Hennessy Scholars",
    countryCode: "US",
    provider: "Stanford University",
    amount: "Full funding for graduate study + living stipend + travel allowance",
    eligibility:
      "Any nationality; bachelor's degree earned within 7 years; admission to a Stanford graduate program; demonstrated leadership and civic commitment.",
    deadline: "October (annual)",
    description:
      "A premier, fully-funded scholarship program at Stanford University developing a multidisciplinary community of graduate scholars to solve global challenges.",
    type: "University",
    level: "All",
    officialLink: "https://knight-hennessy.stanford.edu",
  },
  {
    name: "AAUW International Fellowships",
    countryCode: "US",
    provider: "American Association of University Women",
    amount: "USD 20,000 (Master's/First Prof.), 25,000 (Doctoral), 50,000 (Postdoc)",
    eligibility:
      "Women who are not U.S. citizens or permanent residents; bachelor's equivalent; intent to return to home country for women's/girls' empowerment.",
    deadline: "November (annual)",
    description:
      "Fellowships supporting women who are not U.S. citizens or permanent residents for graduate and postgraduate study at accredited U.S. institutions.",
    type: "Private",
    level: "All",
    officialLink: "https://www.aauw.org/resources/programs/fellowships-grants/current-opportunities/international/",
  },
  {
    name: "Aga Khan Foundation International Scholarship",
    countryCode: "US",
    provider: "Aga Khan Foundation",
    amount: "Up to USD 50,000 (50% grant, 50% loan)",
    eligibility:
      "Outstanding students from selected developing countries (Bangladesh, India, Pakistan, etc.); admission to a reputable postgraduate institution; financial need.",
    deadline: "March (annual)",
    description:
      "A competitive scholarship providing 50% grant and 50% loan to outstanding students from developing countries for postgraduate study at any reputable institution worldwide.",
    type: "Private",
    level: "PG",
    officialLink: "https://the.akdn/en/how-we-work/our-agencies/aga-khan-foundation",
  },
  {
    name: "Rotary Peace Fellowship",
    countryCode: "US",
    provider: "The Rotary Foundation",
    amount: "Full tuition + living stipend + travel + internship funding",
    eligibility:
      "Professionals with 3+ years peace/development work; bachelor's; proficiency in a second language; commitment to peace and conflict resolution.",
    deadline: "May (annual)",
    description:
      "Fully-funded fellowships for master's study at one of Rotary's partner peace centers (Duke/UNC, Bradford, Uppsala, etc.) or a certificate at Makerere/Chulalongkorn.",
    type: "Private",
    level: "PG",
    officialLink: "https://www.rotary.org/en/our-programs/peace-fellowships",
  },

  // ============================= GB =============================
  {
    name: "Chevening Scholarships",
    countryCode: "GB",
    provider: "UK Government (FCDO)",
    amount: "Full tuition + living allowance + travel + thesis grant",
    eligibility:
      "Citizens of eligible countries; 2+ years work experience (or 2,800 hours); leadership potential; admission to a one-year UK master's program.",
    deadline: "November (annual)",
    description:
      "The UK Government's global scholarship program funding one-year master's degrees at any UK university for outstanding emerging leaders.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.chevening.org",
  },
  {
    name: "Commonwealth Scholarships (Master's & PhD)",
    countryCode: "GB",
    provider: "UK Government (CSC)",
    amount: "Full tuition + living allowance + travel + family allowance (PhD)",
    eligibility:
      "Citizens of Commonwealth countries; upper second-class bachelor's; admission to UK master's/PhD; commitment to home-country development.",
    deadline: "October (annual)",
    description:
      "UK Government scholarships for students from Commonwealth countries to pursue master's and doctoral study at UK institutions, building skills for development.",
    type: "Government",
    level: "All",
    officialLink: "https://cscuk.fcdo.gov.uk",
  },
  {
    name: "Marshall Scholarships",
    countryCode: "GB",
    provider: "Marshall Aid Commemoration Commission",
    amount: "Full tuition + living stipend + travel + research grants",
    eligibility:
      "U.S. citizens; bachelor's with GPA 3.7+; admission to UK university; leadership potential; intention to study 1-2 years in the UK.",
    deadline: "September (annual)",
    description:
      "Financed by the UK Government in gratitude for the Marshall Plan, supporting intellectually distinguished young Americans to study for a degree in the UK.",
    type: "Government",
    level: "All",
    officialLink: "https://www.marshallscholarship.org",
  },
  {
    name: "Rhodes Scholarship",
    countryCode: "GB",
    provider: "Rhodes Trust, University of Oxford",
    amount: "Full Oxford tuition + stipend + travel + settling-in allowance",
    eligibility:
      "Outstanding young leaders worldwide; age 18-24 (varies by constituency); admission to Oxford; exceptional academic record and character.",
    deadline: "October (annual)",
    description:
      "The world's oldest and most prestigious international scholarship, funding exceptional students for full-time postgraduate study at the University of Oxford.",
    type: "University",
    level: "All",
    officialLink: "https://www.rhodeshouse.ox.ac.uk",
  },
  {
    name: "Gates Cambridge Scholarship",
    countryCode: "GB",
    provider: "Bill & Melinda Gates Foundation / University of Cambridge",
    amount: "Full Cambridge tuition + stipend + travel + family allowance",
    eligibility:
      "Any nationality outside UK; outstanding intellectual ability; leadership commitment to improving lives; admission to Cambridge full-time postgraduate course.",
    deadline: "December (annual, US round in October)",
    description:
      "Established by a USD 210m donation from the Gates Foundation, supporting outstanding applicants from outside the UK to study at the University of Cambridge.",
    type: "University",
    level: "All",
    officialLink: "https://www.gatescambridge.org",
  },
  {
    name: "Edinburgh Global Online Learning Masters Scholarship",
    countryCode: "GB",
    provider: "University of Edinburgh",
    amount: "GBP 5,000 towards tuition fees",
    eligibility:
      "International students from eligible countries; admission to a part-time online learning master's program at Edinburgh; academic merit.",
    deadline: "May (annual)",
    description:
      "Awards of GBP 5,000 toward tuition for outstanding students from eligible countries pursuing eligible online learning master's programs at the University of Edinburgh.",
    type: "University",
    level: "PG",
    officialLink: "https://www.ed.ac.uk/student-funding/postgraduate/uk-eu/humanities/online-learning",
  },

  // ============================= CA =============================
  {
    name: "Vanier Canada Graduate Scholarships",
    countryCode: "CA",
    provider: "Government of Canada (CIHR/NSERC/SSHRC)",
    amount: "CAD 50,000/year for 3 years",
    eligibility:
      "Doctoral applicants; demonstrated leadership; high scholarly achievement; nominated by a Canadian institution with an offer of admission.",
    deadline: "November (annual)",
    description:
      "Canada's premier national scholarship attracting and retaining world-class doctoral students who demonstrate leadership skills and a high standard of scholarly achievement.",
    type: "Government",
    level: "DOCTORAL",
    officialLink: "https://vanier.gc.ca",
  },
  {
    name: "Banting Postdoctoral Fellowships",
    countryCode: "CA",
    provider: "Government of Canada",
    amount: "CAD 70,000/year for 2 years",
    eligibility:
      "Recent PhD graduates (within 5 years); international applicants welcome; must be nominated by a Canadian host institution; research excellence.",
    deadline: "September (annual)",
    description:
      "The Government of Canada's flagship postdoctoral fellowship attracting top national and international researchers who positively contribute to Canada's economic and social growth.",
    type: "Government",
    level: "DOCTORAL",
    officialLink: "https://banting.fellowships-bourses.gc.ca",
  },
  {
    name: "Lester B. Pearson International Scholarship",
    countryCode: "CA",
    provider: "University of Toronto",
    amount: "Full tuition + books + incidental fees + residence + living costs for 4 years",
    eligibility:
      "International students (non-Canadian); exceptional academic achievement; creativity; demonstrated leadership at school; nominated by high school.",
    deadline: "January (annual)",
    description:
      "The University of Toronto's most prestigious scholarship for international students, recognizing exceptional students who demonstrate academic accomplishment and leadership.",
    type: "University",
    level: "UG",
    officialLink: "https://future.utoronto.ca/pearson",
  },
  {
    name: "UBC International Leader of Tomorrow Award",
    countryCode: "CA",
    provider: "University of British Columbia",
    amount: "Up to full tuition + living costs (proportional to need)",
    eligibility:
      "International students applying to UBC undergraduate programs; superior academic ability; demonstrated leadership; financial need.",
    deadline: "December (annual)",
    description:
      "UBC's flagship scholarship recognizing outstanding international undergraduate students who demonstrate superior academic achievement, leadership and financial need.",
    type: "University",
    level: "UG",
    officialLink: "https://you.ubc.ca/financial-planning/scholarships-awards-international-students/",
  },
  {
    name: "Trudeau Foundation Scholarships",
    countryCode: "CA",
    provider: "Pierre Elliott Trudeau Foundation",
    amount: "CAD 40,000/year for up to 3 years + travel allowance",
    eligibility:
      "Doctoral candidates (Canadian and international) at Canadian institutions; outstanding academic record; research aligned with Foundation's themes.",
    deadline: "December (annual)",
    description:
      "Highly competitive doctoral scholarships supporting engaged leadership and outstanding research in the humanities and social sciences at Canadian universities.",
    type: "Private",
    level: "DOCTORAL",
    officialLink: "https://trudeaufoundation.ca",
  },
  {
    name: "Mitacs Globalink Research Awards",
    countryCode: "CA",
    provider: "Mitacs (Government-backed)",
    amount: "CAD 6,000 for 12-24 weeks of research in Canada",
    eligibility:
      "Senior undergraduate and graduate students from partner countries; collaboration between home and Canadian universities; research project approved.",
    deadline: "Multiple rounds annually",
    description:
      "Funding for senior undergraduate and graduate students from around the world to conduct 12-24 weeks of research at a Canadian university.",
    type: "Government",
    level: "All",
    officialLink: "https://www.mitacs.ca/en/programs/globalink/globalink-research-award",
  },

  // ============================= AU =============================
  {
    name: "Australia Awards Scholarships",
    countryCode: "AU",
    provider: "Australian Government (DFAT)",
    amount: "Full tuition + living + travel + health (OSHC) + pre-course English",
    eligibility:
      "Citizens of eligible partner countries; admission to a participating Australian university; commitment to return home post-study for development goals.",
    deadline: "April (annual)",
    description:
      "Long-term awards from the Australian Government enabling people from developing countries to study at Australian universities, building skills and knowledge for development.",
    type: "Government",
    level: "All",
    officialLink: "https://www.australiaawards.gov.au",
  },
  {
    name: "Research Training Program (RTP) Scholarships",
    countryCode: "AU",
    provider: "Australian Government (via universities)",
    amount: "Fee offset + RTP Stipend (~AUD 32,000/yr) + sick/parental leave",
    eligibility:
      "Domestic and international applicants; offer of admission to a research doctorate or master's by research at an Australian university; academic merit.",
    deadline: "Varies by institution (typically Aug-Oct)",
    description:
      "The Australian Government's block-grant scheme providing fee offsets and stipends to domestic and international students undertaking research higher degrees at participating universities.",
    type: "Government",
    level: "DOCTORAL",
    officialLink: "https://www.education.gov.au/research-block-grants/research-training-program",
  },
  {
    name: "Melbourne Graduate Research Scholarship",
    countryCode: "AU",
    provider: "University of Melbourne",
    amount: "Full tuition + living stipend + relocation + thesis allowance",
    eligibility:
      "Domestic and international applicants; outstanding academic record; admission to a research doctorate or master's by research at Melbourne.",
    deadline: "Rolling (rounds throughout the year)",
    description:
      "The University of Melbourne's premier scholarship for outstanding domestic and international students undertaking research higher degrees.",
    type: "University",
    level: "DOCTORAL",
    officialLink: "https://scholarships.unimelb.edu.au/awards/graduate-research-scholarship",
  },
  {
    name: "ANU Chancellor's International Scholarship",
    countryCode: "AU",
    provider: "Australian National University",
    amount: "Up to AUD 36,000 per year for up to 4 years (fee remission)",
    eligibility:
      "International students; offer of admission to ANU undergraduate or postgraduate program; outstanding academic merit; not holding another major ANU award.",
    deadline: "Varies (multiple rounds)",
    description:
      "A prestigious ANU scholarship awarding a 25% or 50% tuition fee discount to outstanding international students commencing eligible undergraduate or postgraduate programs.",
    type: "University",
    level: "All",
    officialLink: "https://www.anu.edu.au/study/scholarships/find-a-scholarship/anu-chancellors-international-scholarship",
  },
  {
    name: "Sydney Scholars Awards",
    countryCode: "AU",
    provider: "University of Sydney",
    amount: "AUD 40,000 over 4 years (UG) or AUD 20,000 over 1 year (PG)",
    eligibility:
      "International undergraduate and postgraduate coursework students; strong academic record; offer of admission to the University of Sydney.",
    deadline: "January (annual)",
    description:
      "University of Sydney scholarships for high-achieving international students commencing undergraduate or postgraduate coursework degrees.",
    type: "University",
    level: "All",
    officialLink: "https://www.sydney.edu.au/scholarships/a/sydney-scholars-awards.html",
  },
  {
    name: "Destination Australia Scholarships",
    countryCode: "AU",
    provider: "Australian Government (Department of Education)",
    amount: "AUD 15,000/year for up to 4 years",
    eligibility:
      "Domestic and international students; commencing or continuing study at a regional Australian campus; enrolled in a qualifying AQF qualification.",
    deadline: "Varies by institution",
    description:
      "An Australian Government initiative supporting domestic and international students studying at regional university campuses, helping growth in regional Australia.",
    type: "Government",
    level: "All",
    officialLink: "https://www.education.gov.au/destination-australia",
  },

  // ============================= DE =============================
  {
    name: "DAAD Scholarships for Postgraduate Courses",
    countryCode: "DE",
    provider: "Deutscher Akademischer Austauschdienst (DAAD)",
    amount: "EUR 934-1,200/month + tuition + travel + health insurance",
    eligibility:
      "Bachelor's degree; 2+ years work experience; admission to a German postgraduate program; English (and sometimes German) proficiency.",
    deadline: "Varies by program (typically Oct-Jan)",
    description:
      "Germany's leading scholarship scheme for international graduates of all disciplines to pursue postgraduate degrees at German universities with full funding.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.daad.de/en/",
  },
  {
    name: "Deutschlandstipendium",
    countryCode: "DE",
    provider: "German Federal Government (BMBF) + private sponsors",
    amount: "EUR 300/month for at least 1 year",
    eligibility:
      "Enrolled students at participating German universities (German and international); outstanding academic record; civic engagement; talent.",
    deadline: "Varies by university (often June/July)",
    description:
      "A public-private partnership scholarship providing EUR 300/month to high-achieving students from all nationalities at German universities; half state-funded, half privately-funded.",
    type: "Government",
    level: "All",
    officialLink: "https://www.deutschlandstipendium.de",
  },
  {
    name: "Heinrich Böll Foundation Scholarships",
    countryCode: "DE",
    provider: "Heinrich Böll Foundation",
    amount: "EUR 812-1,300/month + allowances + tuition (where applicable)",
    eligibility:
      "International students admitted to a German university (or DAAD-related master's); excellent academic record; commitment to green values, social justice, democracy.",
    deadline: "March (annual)",
    description:
      "Scholarships for outstanding international students and doctoral candidates in Germany who actively support the Foundation's values of ecology, sustainability and democracy.",
    type: "Private",
    level: "All",
    officialLink: "https://www.boell.de/en/foundation/scholarships",
  },
  {
    name: "Konrad-Adenauer-Stiftung Scholarships",
    countryCode: "DE",
    provider: "Konrad-Adenauer-Stiftung (KAS)",
    amount: "EUR 861/month (PG) / EUR 1,200 (PhD) + tuition + travel + family allowance",
    eligibility:
      "International students above average academic performance; admission to a German university; active political/social engagement; German proficiency (PG).",
    deadline: "January & July (annual)",
    description:
      "Scholarships for international master's and doctoral students in Germany, supporting talented individuals who identify with the Foundation's values of freedom and solidarity.",
    type: "Private",
    level: "All",
    officialLink: "https://www.kas.de/en/web/scholarships",
  },
  {
    name: "Friedrich Ebert Foundation (FES) Scholarship",
    countryCode: "DE",
    provider: "Friedrich-Ebert-Stiftung",
    amount: "EUR 861/month (PG) / EUR 1,200 (PhD) + health insurance + family allowance",
    eligibility:
      "International students admitted to a German university; outstanding academic record; commitment to social-democratic values and civic engagement; German proficiency.",
    deadline: "Rolling applications",
    description:
      "FES supports international students who demonstrate outstanding academic achievement and social-political commitment, in line with the Foundation's social-democratic values.",
    type: "Private",
    level: "All",
    officialLink: "https://www.fes.de/studienfoerderung",
  },
  {
    name: "KAAD Scholarship Program",
    countryCode: "DE",
    provider: "Katholischer Akademischer Ausländer-Dienst (KAAD)",
    amount: "Monthly stipend + travel + tuition + language course",
    eligibility:
      "Catholic (and other Christian) postgraduates from developing/emerging countries; admission to a German university; German language proficiency (or willingness to learn).",
    deadline: "March & September (annual)",
    description:
      "Scholarships for Catholic and other Christian postgraduates from Africa, Asia, the Middle East and Latin America pursuing postgraduate study or research in Germany.",
    type: "Private",
    level: "PG",
    officialLink: "https://www.kaad.de/en/scholarship",
  },

  // ============================= FR =============================
  {
    name: "Eiffel Excellence Scholarship Program",
    countryCode: "FR",
    provider: "French Ministry for Europe and Foreign Affairs / Campus France",
    amount: "EUR 1,181-1,700/month + travel + health insurance + cultural activities",
    eligibility:
      "Non-French nationals up to 25 (master's) / 30 (PhD); admission to a French master's or PhD program in priority fields (engineering, economics, law, political science).",
    deadline: "November-January (annual)",
    description:
      "The French Government's flagship scholarship designed to attract top international students to French master's and doctoral programs in priority fields of study.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.campusfrance.org/en/eiffel-scholarship-program",
  },
  {
    name: "French Government Scholarship (BGF) - France Excellence",
    countryCode: "FR",
    provider: "French Embassy / Campus France",
    amount: "EUR 700-1,200/month + tuition waiver + social cover + visa",
    eligibility:
      "International students from eligible countries; admission to a French higher education institution; academic excellence; co-financed with partner institutions.",
    deadline: "Varies by embassy/program",
    description:
      "Embassy-level French Government scholarships supporting international students pursuing master's, PhD or short research stays in France, often co-funded with partner institutions.",
    type: "Government",
    level: "All",
    officialLink: "https://www.campusfrance.org/en/the-france-excellence-major-program",
  },
  {
    name: "Emile Boutmy Scholarship (Sciences Po)",
    countryCode: "FR",
    provider: "Sciences Po",
    amount: "Up to EUR 19,000/year for 3 years (UG) or 2 years (PG)",
    eligibility:
      "Non-EU students; first-time applicants to Sciences Po undergraduate or master's program; academic excellence; financial need; not eligible for need-based CROUS aid.",
    deadline: "March-May (annual)",
    description:
      "Sciences Po's flagship scholarship for top non-EU students admitted to its undergraduate or graduate programs, awarded based on academic merit and financial need.",
    type: "University",
    level: "All",
    officialLink: "https://www.sciencespo.fr/admissions/en/financing-your-studies/emile-boutmy-scholarship",
  },
  {
    name: "HEC Paris Excellence Scholarship",
    countryCode: "FR",
    provider: "HEC Paris",
    amount: "Up to EUR 25,000 towards tuition",
    eligibility:
      "Outstanding admitted students to HEC master's programs (MIM, MBA, specialized MS); exceptional academic and professional profile; merit-based.",
    deadline: "Varies by program (rounds throughout year)",
    description:
      "HEC Paris's merit-based scholarships for outstanding students admitted to its flagship master's and MBA programs, recognizing academic and professional excellence.",
    type: "University",
    level: "PG",
    officialLink: "https://www.hec.edu/en/master/programs-fees-financial-aid/financial-aid-scholarships",
  },
  {
    name: "Make Our Planet Great Again (MOPGA)",
    countryCode: "FR",
    provider: "French Government / Campus France",
    amount: "Up to EUR 1,700/month + travel + research support for up to 3 years",
    eligibility:
      "International researchers (master's, PhD, postdoc) in climate, energy, earth-system science; non-French nationals; hosted by a French institution.",
    deadline: "January (annual)",
    description:
      "Initiated by President Macron after the U.S. withdrawal from the Paris Agreement, the MOPGA program brings leading climate and environment researchers to France.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.campusfrance.org/en/make-our-planet-great-again",
  },
  {
    name: "Sorbonne University IdEX International Fellowships",
    countryCode: "FR",
    provider: "Sorbonne University",
    amount: "EUR 1,350/month for 10 months + tuition waiver",
    eligibility:
      "International master's students; first-time arrival in France; admitted to a Sorbonne University master's program; academic excellence.",
    deadline: "March-April (annual)",
    description:
      "Fellowships funded by Sorbonne University's IdEX to attract top international students to its master's programs across Sciences, Medicine, Humanities and Engineering.",
    type: "University",
    level: "PG",
    officialLink: "https://www.sorbonne-universite.fr/en/study/scholarships-and-financial-aid",
  },

  // ============================= NL =============================
  {
    name: "Holland Scholarship",
    countryCode: "NL",
    provider: "Dutch Ministry of Education + research universities + universities of applied sciences",
    amount: "EUR 5,000 (one-time, first year)",
    eligibility:
      "Non-EU/EEA international students; applying to a participating Dutch research university or university of applied sciences; first-time study in Netherlands.",
    deadline: "April-May (annual, varies by institution)",
    description:
      "A Dutch Government-backed scholarship financed by the Ministry of Education and Dutch institutions for international students from outside the EEA, worth EUR 5,000 in the first year.",
    type: "Government",
    level: "All",
    officialLink: "https://www.studyinnl.org/finances/scholarships/holland-scholarship",
  },
  {
    name: "Erasmus Mundus Joint Masters Scholarships",
    countryCode: "NL",
    provider: "European Union (EACEA) — programs hosted across EU incl. Netherlands",
    amount: "EUR 1,400/month + tuition + travel + installation for 1-2 years",
    eligibility:
      "Students worldwide applying to an Erasmus Mundus Joint Master (EMJM) program; academic excellence; admission to the consortium program.",
    deadline: "January (annual, varies by consortium)",
    description:
      "Prestigious EU-funded scholarships for international students undertaking integrated joint master's programs delivered by a consortium of European universities, including Dutch partners.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-scholarships_en",
  },
  {
    name: "Amsterdam Excellence Scholarship (AES)",
    countryCode: "NL",
    provider: "University of Amsterdam",
    amount: "Up to EUR 25,000 (full tuition + living allowance)",
    eligibility:
      "Outstanding non-EU/EEA students admitted to an eligible UvA master's program; GPA equivalent of 3.7+/4.0; leadership and extracurricular profile.",
    deadline: "January (annual)",
    description:
      "The University of Amsterdam's flagship scholarship for exceptionally talented students from outside the EU/EEA pursuing eligible master's programs.",
    type: "University",
    level: "PG",
    officialLink: "https://www.uva.nl/en/education/master-scholarships/amsterdam-excellence-scholarship/amsterdam-excellence-scholarship.html",
  },
  {
    name: "Justus & Louise van Effen Excellence Scholarships (TU Delft)",
    countryCode: "NL",
    provider: "Delft University of Technology (TU Delft)",
    amount: "Full tuition + living expenses for 2 years",
    eligibility:
      "Outstanding international students admitted to a TU Delft MSc program; excellent academic record; not eligible for lower EEA tuition rate.",
    deadline: "December (annual)",
    description:
      "TU Delft's top merit scholarship, financed by the Justus & Louise van Effen Foundation, providing full tuition and a contribution to living expenses for excellent MSc students.",
    type: "University",
    level: "PG",
    officialLink: "https://www.tudelft.nl/en/education/practical-matters/scholarships/justus-louise-van-effen-excellence-scholarships",
  },
  {
    name: "Leiden University Excellence Scholarship (LExS)",
    countryCode: "NL",
    provider: "Leiden University",
    amount: "EUR 10,000 (master), EUR 25,000 (LLM) or full tuition",
    eligibility:
      "Non-EU/EEA students admitted to selected Leiden University master's programs; outstanding academic achievement; demonstrated need for funding.",
    deadline: "February (annual)",
    description:
      "Leiden University's scholarship for outstanding non-EEA students enrolling in selected master's programs, ranging from EUR 10,000 up to full tuition.",
    type: "University",
    level: "PG",
    officialLink: "https://www.universiteitleiden.nl/en/education/study-programmes/master/scholarships/lexs",
  },
  {
    name: "Orange Knowledge Programme (OKP)",
    countryCode: "NL",
    provider: "Dutch Government (Nuffic)",
    amount: "Full tuition + living + travel + insurance + research allowance",
    eligibility:
      "Professionals from OKP-eligible countries; 2+ years work experience; employer statement; admission to a Dutch short course or master's program.",
    deadline: "Multiple rounds (spring and autumn)",
    description:
      "The Dutch Government's largest scholarship programme aimed at sustainable development through capacity building of professionals from eligible countries at Dutch institutions.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.nuffic.nl/en/subjects/orange-knowledge-programme",
  },

  // ============================= SG =============================
  {
    name: "Singapore International Graduate Award (SINGA)",
    countryCode: "SG",
    provider: "A*STAR + NUS + NTU + SUTD",
    amount: "Full tuition + SGD 2,200/month (rising to SGD 2,700) + one-time SGD 1,000 + travel",
    eligibility:
      "International students; excellent academic record; passion for research in biomedical, physical science or engineering; admission to a PhD at A*STAR/NUS/NTU/SUTD.",
    deadline: "January and June (annual)",
    description:
      "A collaborative PhD scholarship between A*STAR, NUS, NTU and SUTD providing full funding for international students pursuing doctoral studies in science and engineering in Singapore.",
    type: "Government",
    level: "DOCTORAL",
    officialLink: "https://www.a-star.edu.sg/singa",
  },
  {
    name: "ASEAN Undergraduate Scholarship (NUS)",
    countryCode: "SG",
    provider: "National University of Singapore",
    amount: "Full tuition + SGD 5,800/year living allowance + one-time SGD 200 settling-in",
    eligibility:
      "Citizens of ASEAN member states; admission to NUS undergraduate program; outstanding academic and co-curricular record; bond-free.",
    deadline: "March-April (annual)",
    description:
      "NUS's bond-free scholarship recognizing outstanding ASEAN students entering NUS undergraduate programs, covering full tuition and providing a living allowance.",
    type: "University",
    level: "UG",
    officialLink: "https://www.nus.edu.sg/oam/scholarships/awards/asean-undergraduate-scholarship",
  },
  {
    name: "Nanyang Scholarship (NTU)",
    countryCode: "SG",
    provider: "Nanyang Technological University",
    amount: "Full tuition + SGD 6,500/year living allowance + accommodation + travel + computer allowance",
    eligibility:
      "Outstanding international and Singaporean students admitted to NTU undergraduate program; exceptional academic and leadership record.",
    deadline: "March-April (annual)",
    description:
      "NTU's premier bond-free undergraduate scholarship recognizing students with outstanding academic achievements, leadership and co-curricular records.",
    type: "University",
    level: "UG",
    officialLink: "https://www.ntu.edu.sg/admissions/undergraduate/scholarships/nanyang-scholarship",
  },
  {
    name: "Singapore Government Scholarship (SGS) - Postgraduate",
    countryCode: "SG",
    provider: "Singapore Government / MOE",
    amount: "Full tuition + monthly stipend + settling-in + travel + thesis allowance",
    eligibility:
      "International students from selected ASEAN and other partner countries; admission to NUS/NTU/SMU/SUTD postgraduate program; academic excellence; service obligation.",
    deadline: "Varies by institution",
    description:
      "Singapore Government scholarship supporting outstanding international students for full-time postgraduate studies at Singapore's autonomous universities, with a service obligation in Singapore.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.moe.gov.sg/financial-matters/awards-scholarships",
  },
  {
    name: "NUS Graduate Scholarship for ASEAN (GSA)",
    countryCode: "SG",
    provider: "National University of Singapore",
    amount: "Full tuition + monthly stipend + one-time travel + thesis allowance",
    eligibility:
      "Citizens of ASEAN member states; admission to NUS research master's or PhD; outstanding academic record; graduate research capacity.",
    deadline: "November-January (annual)",
    description:
      "NUS's scholarship for outstanding ASEAN nationals pursuing full-time research programs (Master's/PhD) at NUS, supporting the development of ASEAN research talent.",
    type: "University",
    level: "All",
    officialLink: "https://www.nus.edu.sg/registrar/education-at-nus/graduate-research/scholarships-awards-sponsorships",
  },
  {
    name: "Lee Hsien Loong Graduate Scholarship",
    countryCode: "SG",
    provider: "Singapore Government / NUS",
    amount: "Full tuition + SGD 6,600/month + travel + accommodation + computer + thesis allowance",
    eligibility:
      "Outstanding international and Singaporean students admitted to a research program at NUS; exceptional academic and research record; leadership potential.",
    deadline: "November-January (annual)",
    description:
      "NUS's most prestigious scholarship for outstanding graduate research students across all disciplines, named in honour of Singapore's Prime Minister Lee Hsien Loong.",
    type: "University",
    level: "DOCTORAL",
    officialLink: "https://www.nus.edu.sg/registrar/education-at-nus/graduate-research/scholarships-awards-sponsorships",
  },

  // ============================= IE =============================
  {
    name: "Government of Ireland International Education Scholarships",
    countryCode: "IE",
    provider: "Higher Education Authority (HEA), Irish Government",
    amount: "EUR 10,000 stipend + fee waiver for one year",
    eligibility:
      "Non-EU/EEA students; offer of a place on an eligible Irish higher education program (UG/PG); one-year program or final year of multi-year program.",
    deadline: "March (annual)",
    description:
      "A flagship Irish Government scholarship providing a EUR 10,000 stipend and a full fee waiver to 60 international students studying in Ireland for one year.",
    type: "Government",
    level: "All",
    officialLink: "https://hea.ie/funding-governance-performance/funding/student-funding/goi-ies/",
  },
  {
    name: "Trinity College Dublin Global Excellence Scholarships",
    countryCode: "IE",
    provider: "Trinity College Dublin",
    amount: "EUR 2,000-5,000 towards tuition (UG) / EUR 4,000-6,000 (PG)",
    eligibility:
      "Non-EU students admitted to TCD undergraduate or postgraduate programs; outstanding academic achievement; not holding another major TCD scholarship.",
    deadline: "February-March (annual)",
    description:
      "TCD merit-based scholarships for high-achieving international students commencing undergraduate or postgraduate study, valued EUR 2,000-5,000 toward tuition.",
    type: "University",
    level: "All",
    officialLink: "https://www.tcd.ie/study/international/scholarships/",
  },
  {
    name: "UCD Global Excellence Scholarships",
    countryCode: "IE",
    provider: "University College Dublin",
    amount: "EUR 2,000-10,000 towards tuition fees",
    eligibility:
      "Non-EU/EEA students holding an offer for an eligible UCD undergraduate or postgraduate program; outstanding academic record; not in receipt of full funding elsewhere.",
    deadline: "March-April (annual)",
    description:
      "UCD's merit-based scholarships for international students, valued from EUR 2,000 to EUR 10,000 toward tuition fees for eligible undergraduate and postgraduate programs.",
    type: "University",
    level: "All",
    officialLink: "https://www.ucd.ie/global/scholarships/",
  },
  {
    name: "University of Galway International Student Scholarship",
    countryCode: "IE",
    provider: "University of Galway (formerly NUI Galway)",
    amount: "EUR 2,000-5,000 towards tuition",
    eligibility:
      "Non-EU international students admitted to a full-time undergraduate or master's program at University of Galway; academic merit.",
    deadline: "March-April (annual)",
    description:
      "Partial merit scholarships for non-EU international students enrolling in full-time undergraduate or postgraduate programs at the University of Galway.",
    type: "University",
    level: "All",
    officialLink: "https://www.universityofgalway.ie/international/feesandscholarships/scholarships/",
  },
  {
    name: "DCU International Student Scholarship",
    countryCode: "IE",
    provider: "Dublin City University",
    amount: "EUR 2,000-4,000 towards tuition fees",
    eligibility:
      "Non-EU international students admitted to DCU undergraduate or postgraduate coursework; academic excellence; first-time DCU enrollment.",
    deadline: "May (annual)",
    description:
      "Dublin City University scholarships for international students applying for eligible undergraduate and postgraduate programs, with awards between EUR 2,000-4,000.",
    type: "University",
    level: "All",
    officialLink: "https://www.dcu.ie/international/scholarships",
  },
  {
    name: "Irish Research Council Government of Ireland Postgraduate Scholarship",
    countryCode: "IE",
    provider: "Irish Research Council",
    amount: "EUR 16,000 stipend + EUR 5,750 fee contribution + research expenses",
    eligibility:
      "Bachelor's/master's holders (1.1 or 2.1) intending to pursue a research master's or PhD at an eligible Irish institution; first-time IRC funding.",
    deadline: "November (annual)",
    description:
      "The Irish Research Council's flagship program funding proposals across all disciplines for students pursuing research master's and doctoral degrees in Ireland.",
    type: "Government",
    level: "DOCTORAL",
    officialLink: "https://research.ie/funding/goipg/",
  },

  // ============================= NZ =============================
  {
    name: "Manaaki New Zealand Scholarships",
    countryCode: "NZ",
    provider: "New Zealand Government (MFAT)",
    amount: "Full tuition + living + travel + insurance + settling-in",
    eligibility:
      "Citizens of eligible partner countries in Pacific, Asia, Africa, Caribbean, Latin America; admission to NZ institution; commitment to return home for development.",
    deadline: "March-April (varies by country)",
    description:
      "The New Zealand Government's official development assistance scholarship providing full funding to students from eligible countries to study in New Zealand and the Pacific.",
    type: "Government",
    level: "All",
    officialLink: "https://www.mfat.govt.nz/en/aid-and-development/manaaki-new-zealand-scholarships/",
  },
  {
    name: "University of Auckland International Student Excellence Scholarship",
    countryCode: "NZ",
    provider: "University of Auckland",
    amount: "NZD 10,000-20,000 towards tuition",
    eligibility:
      "International students admitted to undergraduate or postgraduate programs at the University of Auckland; excellent academic record; first-time enrollment.",
    deadline: "April and September (annual)",
    description:
      "The University of Auckland's scholarship for international students with a strong academic record entering undergraduate or postgraduate study, valued up to NZD 20,000.",
    type: "University",
    level: "All",
    officialLink: "https://www.auckland.ac.nz/en/study/scholarships-and-awards/scholarships-and-awards-overview/uoaaw231.html",
  },
  {
    name: "University of Otago International Excellence Scholarship",
    countryCode: "NZ",
    provider: "University of Otago",
    amount: "NZD 13,000 toward tuition for first year (renewable on merit)",
    eligibility:
      "International students admitted to University of Otago undergraduate or postgraduate program; excellent academic record; not holding a full Otago scholarship.",
    deadline: "April and August (annual)",
    description:
      "Otago's scholarship attracting academically excellent international students to undergraduate or postgraduate programs, valued at NZD 13,000 toward tuition.",
    type: "University",
    level: "All",
    officialLink: "https://www.otago.ac.nz/study/scholarships/database/otago026882.html",
  },
  {
    name: "Victoria University of Wellington Wellington International Excellence Scholarship",
    countryCode: "NZ",
    provider: "Victoria University of Wellington",
    amount: "NZD 20,000 toward tuition over 2 years",
    eligibility:
      "International students admitted to Victoria University of Wellington undergraduate or postgraduate program; outstanding academic record; first-year enrollment.",
    deadline: "July and November (annual)",
    description:
      "Victoria University of Wellington scholarships for international students with strong academic records entering undergraduate or postgraduate study, valued up to NZD 20,000.",
    type: "University",
    level: "All",
    officialLink: "https://www.wgtn.ac.nz/scholarships/current/vuw-international-excellence-scholarship",
  },
  {
    name: "New Zealand Excellence Awards (NZEA)",
    countryCode: "NZ",
    provider: "Education New Zealand (ENZ) + universities",
    amount: "NZD 10,000 each toward tuition",
    eligibility:
      " Students from India, China and selected Southeast Asian countries; admission to an NZ university undergraduate or postgraduate program; academic merit.",
    deadline: "Varies by university",
    description:
      "Awards from Education New Zealand and the universities supporting high-achieving students from India and selected Asian countries to study at New Zealand universities.",
    type: "Government",
    level: "All",
    officialLink: "https://enz.govt.nz/",
  },
  {
    name: "University of Canterbury International First Year Scholarship",
    countryCode: "NZ",
    provider: "University of Canterbury",
    amount: "NZD 10,000-20,000 (UG) / NZD 12,000 (PG) toward tuition",
    eligibility:
      "International students admitted to University of Canterbury undergraduate or postgraduate program; outstanding academic record; full-time enrollment.",
    deadline: "August (annual)",
    description:
      "University of Canterbury scholarships supporting high-achieving international students enrolling in their first year of undergraduate or postgraduate study.",
    type: "University",
    level: "All",
    officialLink: "https://www.canterbury.ac.nz/study/scholarships/uc-international-first-year-scholarship",
  },

  // ============================= AE =============================
  {
    name: "Mohamed bin Zayed University of Artificial Intelligence (MBZUAI) Full Scholarship",
    countryCode: "AE",
    provider: "MBZUAI",
    amount: "Full tuition + monthly stipend + accommodation + health insurance",
    eligibility:
      "International students admitted to MBZUAI master's or PhD programs in AI; strong academic background in CS, math, or engineering; English proficiency.",
    deadline: "Rolling admissions (multiple rounds)",
    description:
      "MBZUAI provides a full scholarship to all admitted graduate students in AI disciplines, covering tuition, stipend, housing and insurance at the world's first graduate-level AI university.",
    type: "University",
    level: "PG",
    officialLink: "https://mbzuai.ac.ae/admissions/graduate-admissions/financial-support/",
  },
  {
    name: "Khalifa University Scholarship",
    countryCode: "AE",
    provider: "Khalifa University of Science and Technology",
    amount: "Full tuition + monthly stipend (AED 6,000-10,000) + accommodation + health insurance",
    eligibility:
      "International and UAE students admitted to Khalifa University graduate (MSc/PhD) programs in science, engineering or medical fields; high GPA; English proficiency.",
    deadline: "Rolling (multiple rounds)",
    description:
      "Khalifa University provides comprehensive scholarships to graduate students in engineering, science and medical programs, with full tuition, stipend and benefits.",
    type: "University",
    level: "PG",
    officialLink: "https://www.ku.ac.ae/scholarship-and-financial-aid",
  },
  {
    name: "NYU Abu Dhabi Full Need-Based Financial Aid",
    countryCode: "AE",
    provider: "New York University Abu Dhabi",
    amount: "Up to full tuition + housing + travel + living costs based on need",
    eligibility:
      "International students admitted to NYU Abu Dhabi undergraduate program; demonstrated financial need; competitive academic profile.",
    deadline: "January (annual)",
    description:
      "NYU Abu Dhabi provides generous need-based aid to admitted undergraduate students from around the world, often covering full tuition, room, board and travel.",
    type: "University",
    level: "UG",
    officialLink: "https://nyuad.nyu.edu/en/admissions/undergraduate/financial-scholarships-and-aid.html",
  },
  {
    name: "American University of Sharjah (AUS) Chancellor's Scholarship",
    countryCode: "AE",
    provider: "American University of Sharjah",
    amount: "Up to 100% tuition + housing for up to 4 years",
    eligibility:
      "Outstanding incoming undergraduate students at AUS; exceptional academic achievement; leadership and extracurricular record; renewable on academic performance.",
    deadline: "January (annual)",
    description:
      "AUS's most prestigious undergraduate scholarship covering up to 100% of tuition and housing for exceptionally talented students entering AUS bachelor's programs.",
    type: "University",
    level: "UG",
    officialLink: "https://www.aus.edu/info/200207/financial_assistance_and_scholarships",
  },
  {
    name: "UAE Presidential Court / Mohamed bin Zayed Scholarships (MBZSP)",
    countryCode: "AE",
    provider: "UAE Government / NYU Abu Dhabi",
    amount: "Full funding for graduate study + living + travel",
    eligibility:
      "Outstanding Arab students (often UAE nationals and Arab region); admission to top graduate programs; academic excellence and leadership potential.",
    deadline: "Varies by cycle",
    description:
      "The Mohamed bin Zayed Scholars Program supports outstanding Arab students pursuing graduate study at top universities in the UAE and abroad, building future regional leaders.",
    type: "Government",
    level: "PG",
    officialLink: "https://nyuad.nyu.edu/en/academics/undergraduate/the-mohamed-bin-zayed-scholars-program.html",
  },
  {
    name: "Heriot-Watt University Dubai Scholarship",
    countryCode: "AE",
    provider: "Heriot-Watt University Dubai Campus",
    amount: "Up to 30-50% tuition reduction",
    eligibility:
      "International students admitted to Heriot-Watt Dubai undergraduate or postgraduate programs; strong academic record; met English language requirements.",
    deadline: "Multiple rounds (rolling)",
    description:
      "Heriot-Watt University Dubai offers merit scholarships of up to 50% for international students enrolled in undergraduate or postgraduate programs at its Dubai campus.",
    type: "University",
    level: "All",
    officialLink: "https://www.hw.ac.uk/dubai/scholarships.htm",
  },

  // ============================= JP =============================
  {
    name: "MEXT (Monbukagakusho) Scholarship",
    countryCode: "JP",
    provider: "Ministry of Education, Culture, Sports, Science and Technology, Japan",
    amount: "Monthly stipend (JPY 117,000-148,000) + full tuition + travel + settling-in allowance",
    eligibility:
      "International students recommended by Japanese embassies or universities; admission to Japanese university undergraduate, master's, PhD or college of technology program.",
    deadline: "April-June (varies by embassy)",
    description:
      "The Japanese Government's flagship scholarship program supporting international students at Japanese universities, colleges of technology and professional training colleges.",
    type: "Government",
    level: "All",
    officialLink: "https://www.studyinjapan.go.jp/en/scholarship/",
  },
  {
    name: "ABE Initiative Master's Scholarship",
    countryCode: "JP",
    provider: "JICA (Japan International Cooperation Agency)",
    amount: "Full tuition + monthly stipend + travel + settling-in allowance",
    eligibility:
      "Citizens of African countries under 40; bachelor's degree; admission to Japanese master's program in development-related fields; commitment to African development.",
    deadline: "October-November (annual)",
    description:
      "The African Business Education Initiative for Youth (ABE Initiative) provides master's degree scholarships and internships in Japan for African youth to develop human resources for Africa.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.jica.go.jp/english/our_work/themes/education/abe.html",
  },
  {
    name: "University of Tokyo Scholarship for International Students",
    countryCode: "JP",
    provider: "The University of Tokyo",
    amount: "Monthly stipend (JPY 126,000-148,000) + tuition waiver or reduction",
    eligibility:
      "Privately funded international students admitted to University of Tokyo graduate programs; academic excellence; financial need.",
    deadline: "April and October (annual)",
    description:
      "The University of Tokyo offers various scholarships providing monthly stipends and tuition waivers to privately funded international graduate students with strong academic records.",
    type: "University",
    level: "PG",
    officialLink: "https://www.u-tokyo.ac.jp/adm/conts_students/e_scholarships.html",
  },
  {
    name: "Joint Japan/World Bank Graduate Scholarship Program (JJ/WBGSP)",
    countryCode: "JP",
    provider: "World Bank Group (funded by Japanese Government)",
    amount: "Full tuition + monthly stipend + round-trip airfare + health insurance",
    eligibility:
      " Nationals of World Bank member eligible borrowing countries; 3+ years work experience in development; admission to a participating master's program abroad; bachelor's.",
    deadline: "March-May (annual)",
    description:
      "Funded by the Japanese Government and administered by the World Bank, JJ/WBGSP supports students from developing countries pursuing development-related master's degrees at partner universities.",
    type: "Private",
    level: "PG",
    officialLink: "https://www.worldbank.org/en/programs/scholarships",
  },
  {
    name: "Honjo International Scholarship Foundation",
    countryCode: "JP",
    provider: "Honjo International Scholarship Foundation",
    amount: "JPY 200,000/month (master's) or JPY 250,000/month (PhD) for 2-3 years",
    eligibility:
      "International students enrolled in master's or doctoral programs at Japanese universities; outstanding academic record; intention to contribute to international understanding.",
    deadline: "November (annual)",
    description:
      "A private Japanese foundation scholarship supporting outstanding international graduate students in Japan with generous monthly stipends for up to 3 years of study.",
    type: "Private",
    level: "PG",
    officialLink: "https://www.hisf.or.jp/english/",
  },
  {
    name: "Rotary Yoneyama Memorial Foundation Scholarship",
    countryCode: "JP",
    provider: "Rotary Yoneyama Memorial Foundation",
    amount: "JPY 100,000-140,000/month for 2 years (UG) / 2-3 years (PG)",
    eligibility:
      "International students enrolled or accepted at Japanese university; recommended by a Rotary club in Japan; academic excellence; intent to promote international goodwill.",
    deadline: "November (annual)",
    description:
      "Japan's largest private scholarship for international students, supported by Rotary clubs nationwide, providing monthly stipends for undergraduate and graduate students in Japan.",
    type: "Private",
    level: "All",
    officialLink: "https://www.rotary-yoneyama.or.jp/",
  },

  // ============================= CN =============================
  {
    name: "Chinese Government Scholarship (CSC)",
    countryCode: "CN",
    provider: "China Scholarship Council (CSC) / Chinese Ministry of Education",
    amount: "Full tuition + monthly stipend (CNY 2,500-3,500) + accommodation + insurance",
    eligibility:
      "Non-Chinese citizens; admission to a Chinese university undergraduate, master's, or PhD program; academic excellence; recommended by application route.",
    deadline: "December-April (varies by route)",
    description:
      "The Chinese Government Scholarship, administered by the China Scholarship Council, fully funds international students pursuing undergraduate and postgraduate degrees in China.",
    type: "Government",
    level: "All",
    officialLink: "https://www.campuschina.org/",
  },
  {
    name: "Confucius Institute Scholarship (International Chinese Language Teachers Scholarship)",
    countryCode: "CN",
    provider: "Center for Language Education and Cooperation (CLEC) / Confucius Institute",
    amount: "Full tuition + monthly stipend + accommodation + insurance",
    eligibility:
      "Non-Chinese citizens aged 16-35; HSK/HSKK Chinese proficiency; recommendation by a Confucius Institute; admission to teaching, Chinese language or humanities program.",
    deadline: "March-May (annual)",
    description:
      "Scholarships for international students and in-service Chinese language teachers to study Teaching Chinese to Speakers of Other Languages (TCSOL) and related disciplines in China.",
    type: "Government",
    level: "All",
    officialLink: "http://www.chinese.cn/page-af44fe-9.html",
  },
  {
    name: "Beijing Government Scholarship (BGS)",
    countryCode: "CN",
    provider: "Beijing Municipal Government",
    amount: "Partial to full tuition waiver (varies by program)",
    eligibility:
      "Non-Chinese citizens; admission to a Beijing-based university; academic excellence; applicants apply via the host university in Beijing.",
    deadline: "February-March (annual)",
    description:
      "A municipal government scholarship funding international students undertaking undergraduate, master's, doctoral, or short-term programs at universities in Beijing.",
    type: "Government",
    level: "All",
    officialLink: "http://english.beijing.gov.cn/",
  },
  {
    name: "Shanghai Government Scholarship (SGS)",
    countryCode: "CN",
    provider: "Shanghai Municipal Government",
    amount: "Full or partial tuition waiver + monthly stipend (Type A)",
    eligibility:
      "Non-Chinese citizens; admission to a Shanghai-based university; academic excellence; Type A covers postgraduates, Type B covers undergraduates.",
    deadline: "January-March (annual)",
    description:
      "The Shanghai Municipal Government's scholarship scheme supporting outstanding international students pursuing undergraduate and postgraduate degrees at universities in Shanghai.",
    type: "Government",
    level: "All",
    officialLink: "https://study.shanghai.gov.cn/",
  },
  {
    name: "Schwarzman Scholars Program",
    countryCode: "CN",
    provider: "Tsinghua University / Schwarzman Scholars",
    amount: "Full tuition + USD 4,000 stipend + room and board + travel + books",
    eligibility:
      "International and Chinese students aged 18-28; bachelor's degree; admission to Tsinghua's one-year master's in Global Affairs; leadership and academic excellence.",
    deadline: "September (annual)",
    description:
      "A highly selective one-year fully-funded master's program at Tsinghua University, designed to build a global community of future leaders who will deepen understanding between China and the world.",
    type: "University",
    level: "PG",
    officialLink: "https://www.schwarzmanscholars.org/",
  },
  {
    name: "Tsinghua University CSC Presidential Scholarship",
    countryCode: "CN",
    provider: "Tsinghua University",
    amount: "Full tuition + monthly stipend + accommodation + insurance",
    eligibility:
      "Outstanding international students applying to Tsinghua University PhD programs; exceptional academic record; research potential; English or Chinese proficiency.",
    deadline: "February-March (annual)",
    description:
      "Tsinghua University's flagship scholarship for outstanding international doctoral students, providing full funding for PhD study at one of China's top-ranked universities.",
    type: "University",
    level: "DOCTORAL",
    officialLink: "https://www.tsinghua.edu.cn/en/admissions/",
  },

  // ============================= KR =============================
  {
    name: "Global Korea Scholarship (GKS) - Graduate Degree Program",
    countryCode: "KR",
    provider: "Government of the Republic of Korea (NIIED)",
    amount: "Full tuition + KRW 1,600,000/month + airfare + settling-in + research + Korean language training",
    eligibility:
      "Non-Korean citizens; under 40 (master's) / 45 (PhD); bachelor's or master's degree; admission to a Korean graduate program; academic excellence.",
    deadline: "March (annual)",
    description:
      "Korea's flagship government scholarship for international students pursuing master's or doctoral degrees at Korean universities, with full funding and Korean language training.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.studyinkorea.go.kr/en/sub/apply_info/apply_gks.do",
  },
  {
    name: "Global Korea Scholarship (GKS) - Undergraduate",
    countryCode: "KR",
    provider: "Government of the Republic of Korea (NIIED)",
    amount: "Full tuition + KRW 900,000/month + airfare + settling-in + Korean language year",
    eligibility:
      "Non-Korean citizens under 25; high school graduates; admission to a Korean undergraduate program; academic excellence; recommendation by embassy or university.",
    deadline: "September-October (annual)",
    description:
      "The Korean Government's scholarship for outstanding international undergraduate students, including a one-year Korean language course and full funding for the bachelor's degree.",
    type: "Government",
    level: "UG",
    officialLink: "https://www.studyinkorea.go.kr/en/sub/apply_info/apply_gks.do",
  },
  {
    name: "Seoul National University President's Fellowship",
    countryCode: "KR",
    provider: "Seoul National University (SNU)",
    amount: "Full tuition + monthly stipend + airfare + settling-in allowance",
    eligibility:
      "Outstanding international students admitted to SNU graduate programs; faculty recommendation; academic excellence; not on other full SNU scholarships.",
    deadline: "Varies by program (typically March, September)",
    description:
      "SNU's most prestigious graduate fellowship providing full funding for outstanding international students pursuing master's and doctoral degrees at Korea's leading university.",
    type: "University",
    level: "PG",
    officialLink: "https://en.snu.ac.kr/education/graduate/scholarship",
  },
  {
    name: "KAIST International Student Scholarship",
    countryCode: "KR",
    provider: "Korea Advanced Institute of Science and Technology (KAIST)",
    amount: "Full tuition + monthly stipend + airfare + health insurance (KRW 350,000-1,200,000)",
    eligibility:
      "Outstanding international students admitted to KAIST undergraduate or graduate programs in science and engineering; academic excellence; competitive selection.",
    deadline: "January (annual)",
    description:
      "KAIST's scholarship for international students provides full tuition, monthly stipend, and airfare for academically excellent students pursuing degrees at Korea's top science and technology institute.",
    type: "University",
    level: "All",
    officialLink: "https://www.kaist.ac.kr/en/prospective/studentscholarship/",
  },
  {
    name: "Yonsei University Global Leader Fellowship",
    countryCode: "KR",
    provider: "Yonsei University",
    amount: "Up to full tuition for graduate study + monthly stipend",
    eligibility:
      "Outstanding international graduate students admitted to Yonsei University; strong academic record; leadership potential; commitment to contributing to global community.",
    deadline: "April-October (varies by program)",
    description:
      "Yonsei University's flagship fellowship for international graduate students demonstrating academic excellence and global leadership potential, providing up to full tuition and a stipend.",
    type: "University",
    level: "PG",
    officialLink: "https://www.yonsei.ac.kr/en_sc/admission/graduate/scholarship.jsp",
  },
  {
    name: "POSTECH International Student Scholarship",
    countryCode: "KR",
    provider: "Pohang University of Science and Technology (POSTECH)",
    amount: "Full tuition + monthly stipend (KRW 1,200,000-1,500,000) + airfare + accommodation",
    eligibility:
      "Outstanding international students admitted to POSTECH graduate programs in science and engineering; strong academic record; research potential.",
    deadline: "April and September (annual)",
    description:
      "POSTECH provides comprehensive scholarships for international graduate students covering tuition, stipend, airfare and accommodation at one of Korea's leading research universities.",
    type: "University",
    level: "PG",
    officialLink: "https://www.postech.ac.kr/eng/admission/graduate/scholarship.html",
  },

  // ============================= CH =============================
  {
    name: "Swiss Government Excellence Scholarships",
    countryCode: "CH",
    provider: "Swiss Federal Commission for Scholarships for Foreign Students (FCS)",
    amount: "Monthly stipend (CHF 1,920 research, CHF 3,500 postdoc) + tuition + insurance + flight",
    eligibility:
      " International postgraduate researchers and artists from eligible countries; admission to or confirmation from a Swiss institution; academic excellence; age limits apply.",
    deadline: "December (annual, varies by country)",
    description:
      "The Swiss Government Excellence Scholarships provide graduates from around 180 countries with opportunities to pursue research, master's, or postdoctoral study at Swiss institutions.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.sbfi.admin.ch/sbfi/en/home/education/scholarships-and-grants/swiss-government-excellence-scholarships.html",
  },
  {
    name: "ETH Zurich Excellence Scholarship & Opportunity Award (ESOP)",
    countryCode: "CH",
    provider: "ETH Zurich",
    amount: "Full tuition + CHF 12,000/semester stipend + study allowance",
    eligibility:
      "Outstanding international students admitted to an eligible ETH Zurich master's program; top 10% of bachelor's program; demonstrated excellence in academic and extracurricular profile.",
    deadline: "December (annual)",
    description:
      "ETH Zurich's flagship master's scholarship, providing full tuition plus a generous stipend to the most outstanding master's applicants based on academic merit and pre-proposal quality.",
    type: "University",
    level: "PG",
    officialLink: "https://ethz.ch/en/studies/financial/scholarships/excellencescholarship.html",
  },
  {
    name: "EPFL Excellence Fellowship",
    countryCode: "CH",
    provider: "Ecole Polytechnique Fédérale de Lausanne (EPFL)",
    amount: "CHF 1,600/month + tuition waiver + certificate (for master's)",
    eligibility:
      "Outstanding international students admitted to EPFL master's programs; top academic ranking in bachelor's; not in receipt of another major external scholarship.",
    deadline: "December (annual)",
    description:
      "EPFL's master's fellowship for academically outstanding international students, providing a monthly stipend and tuition waiver for the duration of a master's program at EPFL.",
    type: "University",
    level: "PG",
    officialLink: "https://www.epfl.ch/education/master/master-scholarships/",
  },
  {
    name: "University of St. Gallen Excellence Scholarship",
    countryCode: "CH",
    provider: "University of St. Gallen (HSG)",
    amount: "Full or partial tuition waiver for master's program",
    eligibility:
      "Outstanding international students admitted to HSG master's programs; exceptional academic record; leadership and extracurricular profile; financial need considered.",
    deadline: "April (annual)",
    description:
      "The University of St. Gallen Excellence Scholarship awards full or partial tuition waivers to outstanding international master's applicants based on merit and need.",
    type: "University",
    level: "PG",
    officialLink: "https://www.unisg.ch/en/studium/studienangebot/master/excellence-scholarship",
  },
  {
    name: "ThinkSwiss Research Scholarship",
    countryCode: "CH",
    provider: "Swiss Government (State Secretariat for Education, Research and Innovation)",
    amount: "CHF 1,300/month for 2-3 months of research in Switzerland",
    eligibility:
      "Advanced undergraduate and graduate students from select countries (incl. US, Canada, India); research stay at a Swiss university or research institute.",
    deadline: "Multiple deadlines (annual)",
    description:
      "A scholarship providing funding for short research stays (2-3 months) at Swiss universities for advanced students from select countries, fostering international research exchange.",
    type: "Government",
    level: "All",
    officialLink: "https://thinkswiss.org/",
  },
  {
    name: "University of Zurich Talent Scholarship",
    countryCode: "CH",
    provider: "University of Zurich",
    amount: "CHF 1,200/month + tuition waiver for one year (renewable)",
    eligibility:
      "Outstanding international students admitted to UZH master's programs; top academic achievement; leadership potential; not in receipt of full funding elsewhere.",
    deadline: "March (annual)",
    description:
      "The University of Zurich's talent scholarship supporting outstanding international master's students with a monthly stipend and tuition waiver for up to two years.",
    type: "University",
    level: "PG",
    officialLink: "https://www.uzh.ch/en/studies/finance/talentscholarship.html",
  },

  // ============================= SE =============================
  {
    name: "Swedish Institute Scholarships for Global Professionals (SISGP)",
    countryCode: "SE",
    provider: "Swedish Institute (SI)",
    amount: "Full tuition + SEK 12,000/month + travel + insurance",
    eligibility:
      "Professionals from eligible countries; admission to a Swedish master's program; 3,000+ hours work or volunteering experience; leadership potential; commitment to home-country development.",
    deadline: "February (annual)",
    description:
      "The Swedish Institute's flagship scholarship for outstanding professionals pursuing full-time master's studies in Sweden, with full tuition and a monthly stipend.",
    type: "Government",
    level: "PG",
    officialLink: "https://si.se/en/apply/scholarships/swedish-institute-scholarships-for-global-professionals/",
  },
  {
    name: "Uppsala University Global Scholarship",
    countryCode: "SE",
    provider: "Uppsala University",
    amount: "Full tuition fee waiver for master's program",
    eligibility:
      "Citizens of countries outside EU/EEA/Switzerland; admitted to a master's program at Uppsala University; academic excellence; tuition fee liability.",
    deadline: "January (annual)",
    description:
      "Uppsala University's flagship fee waiver scholarship for academically excellent students from outside the EU/EEA/Switzerland pursuing master's programs at Uppsala University.",
    type: "University",
    level: "PG",
    officialLink: "https://www.uu.se/en/education/scholarships-and-fees/scholarships/uppsala-university-global-scholarships",
  },
  {
    name: "Lund University Global Scholarship",
    countryCode: "SE",
    provider: "Lund University",
    amount: "Partial to full tuition fee waiver for master's program",
    eligibility:
      "Citizens of non-EU/EEA countries; admitted to a Lund University master's program; academic excellence; alternative scholarship assessment based on application documents.",
    deadline: "February (annual)",
    description:
      "Lund University's merit-based scholarship for top academic students from outside the EU/EEA/Switzerland, providing partial to full tuition waivers for master's programs.",
    type: "University",
    level: "PG",
    officialLink: "https://www.lunduniversity.lu.se/admissions-admission/scholarships-fees/lund-university-global-scholarship",
  },
  {
    name: "KTH Royal Institute of Technology Tuition Fee Waiver",
    countryCode: "SE",
    provider: "KTH Royal Institute of Technology",
    amount: "Full or partial tuition fee waiver for master's program",
    eligibility:
      "Non-EU/EEA students admitted to KTH master's programs; outstanding academic record; leadership/entrepreneurial potential; assessment by KTH scholarship committee.",
    deadline: "February (annual)",
    description:
      "KTH's tuition fee waiver scholarships for academically excellent non-EU/EEA master's students, providing full or partial tuition waivers based on merit.",
    type: "University",
    level: "PG",
    officialLink: "https://www.kth.se/en/studies/master/scholarships",
  },
  {
    name: "Chalmers IPOET Scholarship",
    countryCode: "SE",
    provider: "Chalmers University of Technology",
    amount: "75% tuition fee reduction for master's program",
    eligibility:
      "Citizens of non-EU/EEA countries; admitted to a Chalmers master's program; first-year master's student; academic excellence; tuition fee liability.",
    deadline: "January (annual)",
    description:
      "Chalmers' IPOET scholarship offering a 75% reduction in tuition fees for outstanding non-EU/EEA master's students, funded by the Swedish Council for Higher Education allocation.",
    type: "University",
    level: "PG",
    officialLink: "https://www.chalmers.se/en/education/master-programmes/scholarships/",
  },
  {
    name: "Stockholm University Scholarship Scheme",
    countryCode: "SE",
    provider: "Stockholm University",
    amount: "Full or partial tuition fee waiver for master's program",
    eligibility:
      "Citizens of non-EU/EEA/Switzerland countries; admitted to a Stockholm University master's program; outstanding academic record; tuition fee liability.",
    deadline: "February (annual)",
    description:
      "Stockholm University's scholarship scheme for top academic students from outside the EU/EEA/Switzerland, providing partial to full tuition fee waivers for master's programs.",
    type: "University",
    level: "PG",
    officialLink: "https://www.su.se/english/education/admissions/master-s-studies/tuition-fees/scholarships",
  },

  // ============================= IT =============================
  {
    name: "Italian Government Scholarships for Foreign Students",
    countryCode: "IT",
    provider: "Ministry of Foreign Affairs and International Cooperation (MAECI)",
    amount: "EUR 900/month + tuition fee exemption + health insurance",
    eligibility:
      "International students (not resident in Italy); age limits (UG 25, PG 28, PhD 30); academic excellence; admission to an Italian institution; Italian or English proficiency.",
    deadline: "June (annual)",
    description:
      "The Italian Government's MAECI scholarships for international students enrolling in undergraduate, master's, PhD, or research programs at Italian higher education institutions.",
    type: "Government",
    level: "All",
    officialLink: "https://studyinitaly.esteri.it/en/home",
  },
  {
    name: "Bocconi Merit and International Awards",
    countryCode: "IT",
    provider: "Bocconi University (Milan)",
    amount: "Up to full tuition waiver + accommodation + EUR 12,000 stipend",
    eligibility:
      "Outstanding international applicants to Bocconi undergraduate or graduate programs; exceptional academic profile; SAT/GMAT or equivalent excellence; merit-based.",
    deadline: "Varies by program (multiple rounds)",
    description:
      "Bocconi University's most prestigious merit scholarships, offering up to full tuition waivers plus accommodation and stipends to outstanding international undergraduate and graduate students.",
    type: "University",
    level: "All",
    officialLink: "https://www.unibocconi.eu/admissions/fees-funding-and-honours/scholarships-and-financial-aid",
  },
  {
    name: "University of Bologna Study Grants for International Students",
    countryCode: "IT",
    provider: "University of Bologna (UNIBO)",
    amount: "EUR 11,000 (one-time) + full tuition fee waiver for first year",
    eligibility:
      "International students from outside the EU; admission to a UNIBO undergraduate, master's, or single-cycle degree; academic merit; financial need.",
    deadline: "April (annual)",
    description:
      "UNIBO's study grants for international students, combining an EUR 11,000 grant with a tuition fee waiver for the first year, supporting students enrolling in Bologna's degree programs.",
    type: "University",
    level: "All",
    officialLink: "https://www.unibo.it/en/study/grants-studentships-and-financial-aid/study-grants-and-subsidies-for-international-students-enrolling-in-unibo-study-programmes",
  },
  {
    name: "Politecnico di Milano Merit-Based Scholarships",
    countryCode: "IT",
    provider: "Politecnico di Milano (PoliMi)",
    amount: "EUR 11,000/year (PLATINUM) + tuition waiver + free meals",
    eligibility:
      "Outstanding international students admitted to PoliMi master's programs in engineering, architecture, or design; academic excellence; English-taught program eligibility.",
    deadline: "January (annual)",
    description:
      "PoliMi's merit scholarships for top international students entering master's programs, including the Platinum Scholarship (EUR 11,000 + tuition waiver) and other tiered merit awards.",
    type: "University",
    level: "PG",
    officialLink: "https://www.polimi.it/en/international/prospective-students/laurea-magistrale-equivalent-to-master-of-science/scholarships-and-financial-aid",
  },
  {
    name: "Sapienza University Excellence Scholarships",
    countryCode: "IT",
    provider: "Sapienza University of Rome",
    amount: "Full tuition fee waiver for master's program",
    eligibility:
      "International students admitted to Sapienza's English-taught master's programs; outstanding academic record; selection based on academic merit; tuition fee liability.",
    deadline: "April (annual)",
    description:
      "Sapienza University's Excellence Scholarships provide a full tuition fee waiver to outstanding international students enrolling in eligible English-taught master's degree programs.",
    type: "University",
    level: "PG",
    officialLink: "https://www.uniroma1.it/en/pagina/international-students",
  },
  {
    name: "University of Padua International Excellence Scholarship",
    countryCode: "IT",
    provider: "University of Padua",
    amount: "EUR 8,000/year + tuition fee waiver for up to 2 years (PG) or 3 years (UG)",
    eligibility:
      "Outstanding international students (non-EU) admitted to Padua's degree programs; excellent academic record; selection by scholarship committee; tuition fee liability.",
    deadline: "February (annual)",
    description:
      "The University of Padua's scholarship for high-achieving international students, combining a tuition fee waiver with a EUR 8,000 annual stipend for bachelor's or master's study.",
    type: "University",
    level: "All",
    officialLink: "https://www.unipd.it/en/scholarships-students-excellence",
  },

  // ============================= ES =============================
  {
    name: "MAEC-AECID Scholarships for Foreigners",
    countryCode: "ES",
    provider: "Spanish Ministry of Foreign Affairs (AECID)",
    amount: "Monthly stipend + tuition + travel + health insurance",
    eligibility:
      "Foreign nationals from priority cooperation countries (Latin America, Africa, Asia); academic excellence; admission to Spanish master's, PhD or research program.",
    deadline: "March-April (annual)",
    description:
      "AECID scholarships of the Spanish Agency for International Development Cooperation supporting master's, doctoral, and short-term study/research stays in Spain for foreign students.",
    type: "Government",
    level: "All",
    officialLink: "https://www.aecid.es/ES/Paginas/Sala%20de%20Prensa/Notas%20de%20prensa/2024/2024_04/23-becas-maec-aecid.html",
  },
  {
    name: "La Caixa Foundation Fellowships",
    countryCode: "ES",
    provider: "Fundación 'la Caixa'",
    amount: "Full tuition + monthly stipend + travel + insurance + research allowance",
    eligibility:
      " Spanish nationals and residents pursuing PhD or postdoc study abroad (incl. Spain); outstanding academic record; admission to top host university/research center.",
    deadline: "January-March (annual)",
    description:
      "Spain's most prestigious private fellowships supporting PhD and postdoctoral researchers, including the CaixaResearch international fellowship for study abroad and the Junior Leader postdoc program.",
    type: "Private",
    level: "DOCTORAL",
    officialLink: "https://obrasociallacaixa.org/en/becas",
  },
  {
    name: "Barcelona GSE Financial Aid",
    countryCode: "ES",
    provider: "Barcelona Graduate School of Economics",
    amount: "Up to full tuition + EUR 4,000-12,000 stipend",
    eligibility:
      "Outstanding applicants admitted to Barcelona GSE master's programs in economics, finance, data science; academic merit; financial need; competitive selection.",
    deadline: "January and April (annual)",
    description:
      "Barcelona GSE's need- and merit-based financial aid for outstanding master's students in economics and finance, ranging from partial tuition waivers to full tuition plus stipend.",
    type: "University",
    level: "PG",
    officialLink: "https://www.barcelonagse.eu/admissions/financial-aid",
  },
  {
    name: "IE University Scholarships",
    countryCode: "ES",
    provider: "IE University (Madrid/Segovia)",
    amount: "Up to 30% tuition reduction (varies by scholarship)",
    eligibility:
      "Outstanding admitted undergraduate or postgraduate students at IE University; academic excellence; leadership and entrepreneurial mindset; financial need for some awards.",
    deadline: "March (annual)",
    description:
      "IE University's portfolio of merit-based and need-based scholarships for outstanding undergraduate and graduate students, including the IE Talent, Future Leaders and Women in Leadership awards.",
    type: "University",
    level: "All",
    officialLink: "https://www.ie.edu/financial-aid/",
  },
  {
    name: "UIMP International Scholarships",
    countryCode: "ES",
    provider: "Universidad Internacional Menéndez Pelayo",
    amount: "Full or partial tuition + accommodation for summer courses",
    eligibility:
      " International students and researchers attending UIMP summer or postgraduate courses; academic merit; not holding a comparable UIMP scholarship.",
    deadline: "April-May (annual)",
    description:
      "Scholarships from the Universidad Internacional Menéndez Pelayo supporting international participants in its Spanish language, cultural, and scientific summer and postgraduate courses.",
    type: "Government",
    level: "All",
    officialLink: "https://www.uimp.es/home/en/menu/estudios/menu_406/menu_837/840/cb082d24b8ba10d21f8a3668f5ad.html",
  },
  {
    name: "University of Barcelona International Scholarships",
    countryCode: "ES",
    provider: "University of Barcelona",
    amount: "Partial tuition waiver + monthly stipend (varies)",
    eligibility:
      "International students admitted to UB master's or doctoral programs; academic excellence; financial need; selection based on academic record and study plan.",
    deadline: "June (annual)",
    description:
      "The University of Barcelona offers scholarships for international master's and doctoral students, including tuition waivers and stipends, to attract outstanding global talent.",
    type: "University",
    level: "PG",
    officialLink: "https://www.ub.edu/web/ub/en/menu_eines/study_at_the_university_ub/scholarships_and_grants/",
  },

  // ============================= MY =============================
  {
    name: "Malaysian International Scholarship (MIS)",
    countryCode: "MY",
    provider: "Government of Malaysia (Ministry of Higher Education)",
    amount: "Full tuition + monthly stipend (MYR 1,500-2,000) + medical + settlement allowance",
    eligibility:
      "Citizens of eligible developing countries; admission to a Malaysian public or private university; academic excellence (CGPA 3.0+); age below 40 (PG) / 45 (PhD).",
    deadline: "April-May (annual)",
    description:
      "The Malaysian Government's initiative to attract top international students to pursue master's and doctoral degrees at Malaysian universities, with full tuition and stipend.",
    type: "Government",
    level: "PG",
    officialLink: "https://biasiswa.mohe.gov.my/index.php/en/international/mis",
  },
  {
    name: "Malaysian Technical Cooperation Programme (MTCP) Scholarship",
    countryCode: "MY",
    provider: "Government of Malaysia (Ministry of Foreign Affairs)",
    amount: "Full tuition + monthly stipend (MYR 3,500) + accommodation + medical + travel",
    eligibility:
      "Citizens of MTCP recipient countries; admission to a Malaysian university PG program; bachelor's degree with CGPA 3.0+; age below 45; commitment to home-country development.",
    deadline: "July (annual)",
    description:
      "Malaysia's bilateral technical cooperation scholarship supporting master's degree study for students from developing countries, fully funding tuition, living, and travel.",
    type: "Government",
    level: "PG",
    officialLink: "https://mtcp.universitymalaya.edu/",
  },
  {
    name: "Universiti Malaya International Scholarship (UMIS)",
    countryCode: "MY",
    provider: "Universiti Malaya",
    amount: "Partial to full tuition waiver for postgraduate program",
    eligibility:
      "Outstanding international students admitted to UM master's or PhD programs; academic excellence; research potential; not holding other full scholarships.",
    deadline: "March and September (annual)",
    description:
      "Universiti Malaya's scholarship for outstanding international postgraduate students, providing partial to full tuition waivers based on academic merit.",
    type: "University",
    level: "PG",
    officialLink: "https://www.um.edu.my/international/scholarship",
  },
  {
    name: "UKM Global Scholarship",
    countryCode: "MY",
    provider: "Universiti Kebangsaan Malaysia (UKM)",
    amount: "Partial tuition waiver for postgraduate program",
    eligibility:
      "Outstanding international students admitted to UKM master's or PhD programs; academic excellence; English proficiency; not in receipt of full external funding.",
    deadline: "April and October (annual)",
    description:
      "UKM's scholarship for outstanding international postgraduate students, providing tuition fee waivers to attract global talent to UKM's research and coursework programs.",
    type: "University",
    level: "PG",
    officialLink: "https://www.ukm.my/portal/scholarship/",
  },
  {
    name: "Monash University Malaysia Merit Scholarship",
    countryCode: "MY",
    provider: "Monash University Malaysia",
    amount: "Up to 50% tuition fee reduction for UG/PG program",
    eligibility:
      "Outstanding international students admitted to Monash Malaysia undergraduate or postgraduate coursework programs; high academic achievement; competitive selection.",
    deadline: "Multiple rounds (rolling)",
    description:
      "Monash University Malaysia's merit scholarships offering up to 50% tuition fee reduction for high-achieving international students enrolled in undergraduate or postgraduate coursework programs.",
    type: "University",
    level: "All",
    officialLink: "https://www.monash.edu.my/study/scholarships",
  },
  {
    name: "Taylor's University Excellence Scholarship",
    countryCode: "MY",
    provider: "Taylor's University",
    amount: "Up to 100% tuition waiver for UG/PG program",
    eligibility:
      "Outstanding students admitted to Taylor's University undergraduate or postgraduate programs; excellent academic record; extracurricular involvement; competitive selection.",
    deadline: "Multiple rounds (rolling)",
    description:
      "Taylor's University's flagship merit scholarship offering up to 100% tuition fee waivers for outstanding students pursuing undergraduate or postgraduate programs at Taylor's.",
    type: "University",
    level: "All",
    officialLink: "https://university.taylors.edu.my/en/study/scholarships-and-financial-aid",
  },

  // ============================= HK =============================
  {
    name: "HKSAR Government Scholarship Fund",
    countryCode: "HK",
    provider: "Hong Kong SAR Government (Education Bureau)",
    amount: "Up to HKD 80,000/year (local) / HKD 320,000/year (non-local)",
    eligibility:
      "Outstanding local and non-local students studying at UGC-funded institutions in Hong Kong; academic excellence; nominated by the institution.",
    deadline: "Varies by institution",
    description:
      "Established by the HKSAR Government, this fund awards scholarships to outstanding local and non-local students at UGC-funded Hong Kong higher education institutions.",
    type: "Government",
    level: "All",
    officialLink: "https://www.edb.gov.hk/en/edu-system/postsecondary/policy-doc/scholarship-fund.html",
  },
  {
    name: "Hong Kong PhD Fellowship Scheme (HKPFS)",
    countryCode: "HK",
    provider: "Research Grants Council (RGC) of Hong Kong",
    amount: "HKD 331,200/year for 3 years + conference and research-related travel allowance HKD 13,800",
    eligibility:
      "Outstanding international and local students pursuing full-time PhD studies at one of the 8 UGC-funded Hong Kong institutions; academic excellence; research potential.",
    deadline: "December (annual)",
    description:
      "The Research Grants Council's premier fellowship attracting top international PhD students to Hong Kong's universities with a generous three-year stipend and research allowance.",
    type: "Government",
    level: "DOCTORAL",
    officialLink: "https://www.ugc.edu.hk/eng/rgc/funding_op/hkpfs/hkpfs.html",
  },
  {
    name: "University of Hong Kong (HKU) Presidential Scholarship",
    countryCode: "HK",
    provider: "The University of Hong Kong",
    amount: "Full tuition + monthly stipend + conference allowance (PhD)",
    eligibility:
      "Outstanding international PhD applicants to HKU; excellent academic record; strong research proposal; recommendation by HKU faculty; competitive selection.",
    deadline: "December (annual)",
    description:
      "HKU's flagship PhD scholarship for outstanding international doctoral students, providing full tuition plus a competitive monthly stipend and conference travel allowance.",
    type: "University",
    level: "DOCTORAL",
    officialLink: "https://www.grad.hku.hk/gradsch/admission/scholarship-and-financial-support",
  },
  {
    name: "HKUST Red Bird Scholarship",
    countryCode: "HK",
    provider: "Hong Kong University of Science and Technology (HKUST)",
    amount: "Full tuition + HKD 20,000+ monthly stipend (PhD)",
    eligibility:
      "Outstanding international PhD applicants to HKUST; excellent academic record; strong research profile; nominated by HKUST faculty and the scholarship committee.",
    deadline: "December (annual)",
    description:
      "HKUST's premier PhD scholarship attracting outstanding international doctoral students with a full tuition waiver and competitive monthly stipend, in addition to the HKPFS where applicable.",
    type: "University",
    level: "DOCTORAL",
    officialLink: "https://pg.ust.hk/admissions/admission-to-tuition/scholarships-and-fees",
  },
  {
    name: "CUHK Vice-Chancellor's Scholarship",
    countryCode: "HK",
    provider: "The Chinese University of Hong Kong (CUHK)",
    amount: "Full tuition + HKD 50,000/year allowance + accommodation (UG)",
    eligibility:
      "Outstanding international undergraduate students admitted to CUHK; exceptional academic achievement; leadership potential; competitive selection process.",
    deadline: "January (annual)",
    description:
      "CUHK's most prestigious undergraduate scholarship, recognizing outstanding international students with full tuition, a generous allowance, and guaranteed accommodation.",
    type: "University",
    level: "UG",
    officialLink: "https://www.oafa.cuhk.edu.hk/admission/scholarships-and-financial-aid/",
  },
  {
    name: "City University of Hong Kong Scholarship",
    countryCode: "HK",
    provider: "City University of Hong Kong",
    amount: "Up to full tuition + stipend (varies by program)",
    eligibility:
      "Outstanding international students admitted to CityU undergraduate or postgraduate programs; academic excellence; leadership; extracurricular achievements.",
    deadline: "Varies by program",
    description:
      "CityU's portfolio of merit scholarships for outstanding international undergraduate and postgraduate students, offering partial to full tuition waivers and stipends.",
    type: "University",
    level: "All",
    officialLink: "https://www.cityu.edu.hk/admo/scholarships",
  },

  // ============================= IN =============================
  {
    name: "Central Sector Scheme of Scholarships for College and University Students",
    countryCode: "IN",
    provider: "Government of India (Ministry of Education)",
    amount: "INR 12,000/year (UG), INR 20,000/year (PG)",
    eligibility:
      "Indian students above 80th percentile in 12th (regular board); family income < INR 8 lakhs/year; not receiving other scholarships; pursuing UG/PG at AICTE/UGC institution.",
    deadline: "September (annual)",
    description:
      "The Government of India's national scholarship for meritorious students from lower-income groups pursuing higher education in colleges and universities across India.",
    type: "Government",
    level: "All",
    officialLink: "https://scholarships.gov.in",
  },
  {
    name: "Indian Council for Cultural Relations (ICCR) Africa Scholarship",
    countryCode: "IN",
    provider: "Indian Council for Cultural Relations (ICCR)",
    amount: "Full tuition + living allowance + house rent + contingent + thesis allowance",
    eligibility:
      "Citizens of African countries; admission to undergraduate, postgraduate or PhD at an Indian university; age 18-30; academic excellence; medical fitness.",
    deadline: "February-March (annual)",
    description:
      "ICCR's flagship scholarship scheme for African students to pursue undergraduate, postgraduate and doctoral studies in India, building educational and cultural ties between India and Africa.",
    type: "Government",
    level: "All",
    officialLink: "https://aicte-india.org/sites/default/files/ICCR-Africa-Scholarship.pdf",
  },
  {
    name: "Study in India Scholarship (SII)",
    countryCode: "IN",
    provider: "Government of India (Ministry of Education) + EdCIL",
    amount: "25%-100% tuition fee waiver + discounted fees for partner institutions",
    eligibility:
      "International students from target countries (incl. Nepal, Bangladesh, Sri Lanka, African nations); admission to a Study in India partner institution; academic merit.",
    deadline: "April (annual)",
    description:
      "A Government of India initiative offering tuition fee waivers of 25-100% to international students from target countries enrolled at partner Indian higher education institutions.",
    type: "Government",
    level: "All",
    officialLink: "https://www.studyinindia.gov.in/",
  },
  {
    name: "Tata Scholarship for Cornell University",
    countryCode: "IN",
    provider: "Tata Education and Development Trust",
    amount: "Need-based full funding for undergraduate study at Cornell",
    eligibility:
      "Indian citizens who have attended secondary school in India; admitted to Cornell undergraduate program; demonstrated financial need; renewable for 4 years.",
    deadline: "January (annual)",
    description:
      "Established by the Tata Trusts, this scholarship provides need-based financial aid to Indian undergraduates at Cornell University, covering the full cost of attendance.",
    type: "Private",
    level: "UG",
    officialLink: "https://finaid.cornell.edu/apply-for-aid/scholarships-and-grants/tata-scholarship",
  },
  {
    name: "KC Mahindra Education Trust Scholarships",
    countryCode: "IN",
    provider: "K.C. Mahindra Education Trust",
    amount: "Up to INR 10 lakhs (interest-free loan) + select grants",
    eligibility:
      "Indian nationals with first-class degree; admission to a reputed foreign university for PG; need-based; interviews in Mumbai; selection by Mahindra board.",
    deadline: "March (annual)",
    description:
      "The K.C. Mahindra Education Trust offers interest-free loan scholarships and grants to bright Indian students pursuing postgraduate study abroad at reputed foreign universities.",
    type: "Private",
    level: "PG",
    officialLink: "https://www.kcmet.org/s/LoanScholarships.aspx",
  },
  {
    name: "Narotam Sekhsaria Foundation Scholarship",
    countryCode: "IN",
    provider: "Narotam Sekhsaria Foundation",
    amount: "Up to INR 20 lakhs (interest-free loan)",
    eligibility:
      "Indian nationals under 30; outstanding academic record; admission to top Indian/foreign university for PG; pursuit of pure/applied sciences, humanities, law, social sciences, or public policy.",
    deadline: "March (annual)",
    description:
      "An interest-free loan scholarship of up to INR 20 lakhs for outstanding Indian students pursuing postgraduate study in India or abroad in select disciplines.",
    type: "Private",
    level: "PG",
    officialLink: "https://www.nsfoundation.co.in/scholarship-programme",
  },

  // ============================= GE =============================
  {
    name: "Georgia International Education Center Scholarship",
    countryCode: "GE",
    provider: "Government of Georgia / LEPL International Education Center",
    amount: "Full tuition + monthly stipend + travel + insurance",
    eligibility:
      " Georgian citizens and residents; admission to eligible master's or PhD programs in Georgia or abroad; academic excellence; commitment to work in Georgia post-study.",
    deadline: "April (annual)",
    description:
      "The Government of Georgia's International Education Center funds Georgian citizens to pursue master's and doctoral studies at top Georgian and international universities.",
    type: "Government",
    level: "PG",
    officialLink: "https://iec.gov.ge/",
  },
  {
    name: "Caucasus University International Student Scholarship",
    countryCode: "GE",
    provider: "Caucasus University",
    amount: "Partial to full tuition waiver for UG/PG program",
    eligibility:
      "Outstanding international students admitted to Caucasus University undergraduate or postgraduate programs; academic excellence; English or Russian proficiency.",
    deadline: "July (annual)",
    description:
      "Caucasus University offers merit-based partial to full tuition waivers for outstanding international students enrolling in its business, law, IT and social science programs.",
    type: "University",
    level: "All",
    officialLink: "https://www.cu.edu.ge/en/admissions/scholarship",
  },
  {
    name: "Ivane Javakhishvili Tbilisi State University Scholarship",
    countryCode: "GE",
    provider: "Ivane Javakhishvili Tbilisi State University (TSU)",
    amount: "Partial tuition waiver for UG/PG program",
    eligibility:
      "Outstanding international students admitted to TSU programs; academic excellence; selection based on application materials; renewable on academic progress.",
    deadline: "August (annual)",
    description:
      "Tbilisi State University provides partial tuition waivers to outstanding international students enrolling in undergraduate or postgraduate programs at Georgia's flagship national university.",
    type: "University",
    level: "All",
    officialLink: "https://www.tsu.ge/en/",
  },
  {
    name: "Free University of Tbilisi Scholarship",
    countryCode: "GE",
    provider: "Free University of Tbilisi",
    amount: "Need-based partial to full tuition waiver",
    eligibility:
      "Outstanding students (Georgian and international) admitted to Free University of Tbilisi; academic merit; financial need; selection via internal competition.",
    deadline: "August (annual)",
    description:
      "Free University of Tbilisi offers need- and merit-based scholarships covering partial to full tuition for outstanding students enrolled in its programs in business, IT, law, and languages.",
    type: "University",
    level: "All",
    officialLink: "https://www.freeuni.edu.ge/",
  },
  {
    name: "Ilia State University International Scholarship",
    countryCode: "GE",
    provider: "Ilia State University",
    amount: "Partial tuition waiver for UG/PG program",
    eligibility:
      "Outstanding international students admitted to Ilia State University undergraduate or postgraduate programs; academic merit; English proficiency; renewable on academic performance.",
    deadline: "August (annual)",
    description:
      "Ilia State University offers merit-based partial tuition waivers to outstanding international students pursuing undergraduate or postgraduate study in Tbilisi.",
    type: "University",
    level: "All",
    officialLink: "https://iliauni.edu.ge/en",
  },
  {
    name: "Shota Rustaveli National Science Foundation Research Grants",
    countryCode: "GE",
    provider: "Shota Rustaveli National Science Foundation of Georgia",
    amount: "Research grant (varies by call) + stipend for doctoral students",
    eligibility:
      "Doctoral students and researchers affiliated with Georgian institutions; competitive research proposals; alignment with Foundation priority areas; project-based funding.",
    deadline: "Varies by call (typically twice per year)",
    description:
      "Georgia's national science foundation supports doctoral candidates and researchers through competitive grants for fundamental and applied research projects across disciplines.",
    type: "Government",
    level: "DOCTORAL",
    officialLink: "https://rustaveli.org.ge/",
  },

  // ============================= PH =============================
  {
    name: "CHED Scholarships for Graduate Education",
    countryCode: "PH",
    provider: "Commission on Higher Education (CHED), Philippines",
    amount: "Full tuition + stipend + book/transport allowance + thesis support",
    eligibility:
      "Filipino citizens; admission to CHED-recognized graduate program; academic excellence; commitment to teach/work in the Philippines post-graduation.",
    deadline: "April (annual)",
    description:
      "The Commission on Higher Education provides scholarships to qualified Filipino faculty and staff pursuing master's and doctoral degrees in CHED priority disciplines.",
    type: "Government",
    level: "PG",
    officialLink: "https://ched.gov.ph/",
  },
  {
    name: "DOST-SEI Undergraduate Scholarship",
    countryCode: "PH",
    provider: "Department of Science and Technology - Science Education Institute",
    amount: "Full tuition + monthly stipend + book + uniform + transportation + thesis allowance",
    eligibility:
      "Filipino citizens in STEM track; high school graduate; admission to a DOST-SEI priority course at a partner university; passing the DOST-SEI scholarship exam.",
    deadline: "August (annual)",
    description:
      "The DOST-SEI undergraduate scholarship supports talented Filipino students pursuing STEM degrees, providing full tuition, stipend, and allowances to build the country's science and technology workforce.",
    type: "Government",
    level: "UG",
    officialLink: "https://sei.dost.gov.ph/",
  },
  {
    name: "University of the Philippines Presidential Scholarship",
    countryCode: "PH",
    provider: "University of the Philippines System",
    amount: "Full tuition + monthly stipend + book/transport allowance",
    eligibility:
      "Outstanding international and Filipino students admitted to UP graduate programs; academic excellence; leadership; selection via UP committee.",
    deadline: "February (annual)",
    description:
      "The University of the Philippines' prestigious scholarship for outstanding graduate students, covering full tuition and a monthly stipend for master's and doctoral study across the UP System.",
    type: "University",
    level: "PG",
    officialLink: "https://www.up.edu.ph/",
  },
  {
    name: "Ateneo de Manila University Scholarship",
    countryCode: "PH",
    provider: "Ateneo de Manila University",
    amount: "Need-based partial to full tuition waiver",
    eligibility:
      "Outstanding students admitted to Ateneo undergraduate or postgraduate programs; academic merit; demonstrated financial need; service/leadership profile.",
    deadline: "March (annual)",
    description:
      "Ateneo de Manila offers need- and merit-based financial aid covering partial to full tuition for outstanding Filipino and international students across its programs.",
    type: "University",
    level: "All",
    officialLink: "https://www.ateneo.edu/college-scholarships",
  },
  {
    name: "De La Salle University Scholarship",
    countryCode: "PH",
    provider: "De La Salle University",
    amount: "Up to 100% tuition waiver + monthly stipend for top awards",
    eligibility:
      "Outstanding students admitted to DLSU undergraduate or graduate programs; academic merit; financial need; Lasallian values demonstrated.",
    deadline: "April (annual)",
    description:
      "De La Salle University offers a portfolio of merit and need-based scholarships covering up to 100% tuition plus stipends for outstanding Filipino and international students.",
    type: "University",
    level: "All",
    officialLink: "https://www.dlsu.edu.ph/admissions/scholarships/",
  },
  {
    name: "Fulbright-Philippines Scholarship Program",
    countryCode: "PH",
    provider: "Philippine-American Educational Foundation (PAEF) / U.S. State Department",
    amount: "Full tuition + monthly stipend + travel + health insurance + book allowance",
    eligibility:
      "Filipino citizens; bachelor's degree; admission to a U.S. master's or PhD program; academic excellence; leadership; commitment to return to Philippines.",
    deadline: "April (annual)",
    description:
      "The Fulbright program in the Philippines provides full funding for outstanding Filipino scholars to pursue master's and doctoral degrees at U.S. universities, building U.S.-Philippine academic ties.",
    type: "Government",
    level: "PG",
    officialLink: "https://www.paef.org.ph/",
  },

  // ============================= KG =============================
  {
    name: "Government of Kyrgyzstan State Scholarship",
    countryCode: "KG",
    provider: "Government of the Kyrgyz Republic (Ministry of Education)",
    amount: "Full tuition + monthly stipend + dormitory accommodation",
    eligibility:
      "Citizens of Kyrgyzstan and selected international students (CIS/bilateral agreements); academic merit; admission to a public Kyrgyz university; competitive state quota.",
    deadline: "June-August (annual)",
    description:
      "The Kyrgyz Government's state scholarship providing fully-funded study at public universities in Kyrgyzstan for citizens and bilateral partner students via the state quota system.",
    type: "Government",
    level: "All",
    officialLink: "https://edu.gov.kg/",
  },
  {
    name: "American University of Central Asia (AUCA) Scholarship",
    countryCode: "KG",
    provider: "American University of Central Asia",
    amount: "Partial to full tuition waiver + need-based financial aid",
    eligibility:
      "Outstanding students from Central Asia and beyond admitted to AUCA undergraduate or graduate programs; academic merit; financial need; selection via AUCA committee.",
    deadline: "May (annual)",
    description:
      "AUCA offers merit- and need-based scholarships covering partial to full tuition for outstanding students from Central Asia pursuing American-style liberal arts education in Bishkek.",
    type: "University",
    level: "All",
    officialLink: "https://www.auca.kg/en/admissions/scholarships_and_financial_aid/",
  },
  {
    name: "Kyrgyz-Russian Slavic University Scholarship",
    countryCode: "KG",
    provider: "Kyrgyz-Russian Slavic University named after B. Yeltsin",
    amount: "Partial tuition waiver for UG/PG program",
    eligibility:
      "Outstanding students (Kyrgyz, Russian, and international) admitted to KRSU; academic excellence; selection via internal competition; Russian language proficiency.",
    deadline: "July (annual)",
    description:
      "KRSU offers merit-based partial tuition waivers to outstanding students enrolled in its undergraduate and postgraduate programs, supporting study in one of Bishkek's leading Russian-medium universities.",
    type: "University",
    level: "All",
    officialLink: "https://krsu.edu.kg/",
  },
  {
    name: "Kyrgyz National University Named After Jusup Balasagyn Scholarship",
    countryCode: "KG",
    provider: "Kyrgyz National University (KNU)",
    amount: "Partial tuition waiver + state-stipend for top performers",
    eligibility:
      "Outstanding students admitted to KNU undergraduate or postgraduate programs; academic merit; selection via internal committee; renewable on academic performance.",
    deadline: "August (annual)",
    description:
      "Kyrgyz National University, the country's largest higher education institution, offers merit-based partial tuition waivers and stipends to outstanding undergraduate and graduate students.",
    type: "University",
    level: "All",
    officialLink: "https://knu.kg/",
  },
  {
    name: "OSCE Academy in Bishkek Scholarship",
    countryCode: "KG",
    provider: "Organization for Security and Co-operation in Europe (OSCE)",
    amount: "Full tuition + monthly stipend + travel + accommodation + insurance",
    eligibility:
      "Citizens of Central Asian countries, Afghanistan, and Mongolia; bachelor's degree; admission to OSCE Academy's MA in Politics and Security / Economic Governance and Development programs.",
    deadline: "April (annual)",
    description:
      "The OSCE Academy in Bishkek provides fully-funded master's scholarships covering tuition, stipend, and travel for students from Central Asia and Afghanistan pursuing regional development programs.",
    type: "Private",
    level: "PG",
    officialLink: "https://www.osce-academy.net/en/admissions/scholarships/",
  },
  {
    name: "Manas Kyrgyz-Turkish University Scholarship",
    countryCode: "KG",
    provider: "Kyrgyz-Turkish Manas University",
    amount: "Full tuition + monthly stipend + dormitory + travel for top performers",
    eligibility:
      "Outstanding international and Kyrgyz students admitted to KTMU programs; academic merit; selection via competitive exam; Turkish or Kyrgyz language proficiency.",
    deadline: "July (annual)",
    description:
      "Kyrgyz-Turkish Manas University offers merit scholarships with full tuition, stipend, and accommodation for outstanding international and Kyrgyz students pursuing bilingual study in Bishkek.",
    type: "University",
    level: "All",
    officialLink: "https://manas.edu.kg/",
  },

  // ============================= RU =============================
  {
    name: "Russian Government Scholarship (Quota)",
    countryCode: "RU",
    provider: "Government of the Russian Federation (Ministry of Science and Higher Education)",
    amount: "Full tuition + monthly stipend (RUB 2,907 UG / 7,690 PG) + dormitory + travel",
    eligibility:
      "International students applying via Rossotrudnichestvo or direct university route; admission to a Russian university; academic excellence; selection via competitive quota.",
    deadline: "January-March (annual)",
    description:
      "The Russian Government's quota scholarship program providing full funding (tuition, stipend, accommodation) for international students pursuing bachelor's, specialist, master's, and doctoral degrees in Russia.",
    type: "Government",
    level: "All",
    officialLink: "https://education-in-russia.com/",
  },
  {
    name: "Open Doors Russian Scholarship Project",
    countryCode: "RU",
    provider: "Russian Federation / Association of Global Universities",
    amount: "Full tuition + monthly stipend + dormitory (PhD) for prospective master's/PhD",
    eligibility:
      "International prospective master's and PhD applicants; academic excellence; participation in the Open Doors online Olympiad; admission to a Russian partner university.",
    deadline: "December (annual, Olympiad rounds)",
    description:
      "An international academic Olympiad offering winners tuition-free master's or doctoral study at leading Russian universities, with stipends and accommodation provided under the Russian Government scholarship.",
    type: "Government",
    level: "PG",
    officialLink: "https://od.globaluni.ru/en/",
  },
  {
    name: "HSE University Gold Tuition Scholarship",
    countryCode: "RU",
    provider: "HSE University (Higher School of Economics)",
    amount: "100% tuition fee waiver for international master's or PhD program",
    eligibility:
      "Outstanding international applicants to HSE master's or PhD programs; academic excellence; competitive selection via portfolio and interview; English-taught program eligible.",
    deadline: "March (annual)",
    description:
      "HSE University's top merit scholarship offering a 100% tuition fee waiver to outstanding international master's and PhD students enrolling in HSE's English- and Russian-taught programs.",
    type: "University",
    level: "PG",
    officialLink: "https://www.hse.ru/en/admissions/",
  },
  {
    name: "Skoltech Scholarship",
    countryCode: "RU",
    provider: "Skolkovo Institute of Science and Technology (Skoltech)",
    amount: "Full tuition + monthly stipend + housing + health insurance for MSc/PhD",
    eligibility:
      "Outstanding international students admitted to Skoltech MSc or PhD programs in science, technology, engineering, or mathematics; academic excellence; competitive selection.",
    deadline: "February (annual)",
    description:
      "Skoltech, a private English-medium graduate research university in Moscow, offers full scholarships covering tuition, stipend, housing and insurance to all admitted MSc and PhD students.",
    type: "University",
    level: "PG",
    officialLink: "https://www.skoltech.ru/en/apply/",
  },
  {
    name: "Moscow State University Scholarship (MSU)",
    countryCode: "RU",
    provider: "Lomonosov Moscow State University",
    amount: "Partial tuition waiver + stipend for top international students",
    eligibility:
      "Outstanding international students admitted to MSU undergraduate or postgraduate programs; academic excellence; selection via MSU international office; Russian or English proficiency.",
    deadline: "June (annual)",
    description:
      "Lomonosov Moscow State University offers merit-based partial tuition waivers and stipends to outstanding international students enrolled in its undergraduate and graduate programs.",
    type: "University",
    level: "All",
    officialLink: "https://www.msu.ru/en/admission/",
  },
  {
    name: "Gorchakov Fund Scholarship",
    countryCode: "RU",
    provider: "Alexander Gorchakov Public Diplomacy Fund",
    amount: "Stipend + research allowance + travel for research and short-term study",
    eligibility:
      " International researchers, students and young leaders from public-diplomacy-relevant countries; competitive proposal in international relations, public policy, or social sciences.",
    deadline: "Multiple rounds (varies by program)",
    description:
      "The Gorchakov Fund supports international students, researchers and young professionals with scholarships and grants for research, conferences, and short-term study in Russia focused on public diplomacy.",
    type: "Government",
    level: "PG",
    officialLink: "https://gorchakovfund.ru/en/",
  },
]
