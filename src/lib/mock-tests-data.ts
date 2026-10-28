// Mock Tests question bank & exam metadata
// Entirely client-side data — used by the MockTestsView wizard.
// All questions are original practice items authored for the EduCompass platform.

export type QuestionDifficulty = "beginner" | "intermediate" | "exam-level"

export type MockQuestion = {
  id: string
  section: string
  topic: string
  difficulty: QuestionDifficulty
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}

export type ExamCategory =
  | "English Proficiency"
  | "Undergraduate"
  | "Graduate"
  | "MBA"
  | "Medicine"
  | "Language"

export type ExamMeta = {
  id: string
  name: string
  category: ExamCategory
  icon: string // lucide icon name (resolved in the view)
  description: string
  sections: string[]
  defaultDurationLabel: string
}

// ---------------------------------------------------------------------------
// Exam metadata
// ---------------------------------------------------------------------------

export const EXAMS: ExamMeta[] = [
  {
    id: "ielts",
    name: "IELTS Academic",
    category: "English Proficiency",
    icon: "FileText",
    description: "International English Language Testing System — academic reading, writing, grammar and vocabulary.",
    sections: ["Reading", "Writing", "Grammar", "Vocabulary"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "toefl",
    name: "TOEFL iBT",
    category: "English Proficiency",
    icon: "BookOpen",
    description: "Test of English as a Foreign Language (internet-based) — academic reading, grammar and vocabulary.",
    sections: ["Reading", "Grammar", "Vocabulary"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "pte",
    name: "PTE Academic",
    category: "English Proficiency",
    icon: "Languages",
    description: "Pearson Test of English — integrated reading, writing and vocabulary for academic study.",
    sections: ["Reading", "Writing", "Vocabulary"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "duolingo",
    name: "Duolingo English Test",
    category: "English Proficiency",
    icon: "GraduationCap",
    description: "Adaptive literacy, comprehension and vocabulary test accepted by thousands of universities.",
    sections: ["Literacy", "Comprehension", "Vocabulary"],
    defaultDurationLabel: "45 min full test",
  },
  {
    id: "sat",
    name: "SAT",
    category: "Undergraduate",
    icon: "Calculator",
    description: "US undergraduate admission test — math, evidence-based reading and writing/grammar.",
    sections: ["Math", "Reading", "Grammar"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "act",
    name: "ACT",
    category: "Undergraduate",
    icon: "ClipboardCheck",
    description: "American College Testing — math, reading and science reasoning for US admissions.",
    sections: ["Math", "Reading", "Science"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "gre",
    name: "GRE General",
    category: "Graduate",
    icon: "Brain",
    description: "Graduate Record Examinations — quantitative reasoning and verbal reasoning for grad school.",
    sections: ["Quantitative Reasoning", "Verbal Reasoning"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "gmat",
    name: "GMAT",
    category: "MBA",
    icon: "TrendingUp",
    description: "Graduate Management Admission Test — quantitative, verbal and data insights for business school.",
    sections: ["Quantitative", "Verbal", "Data Insights"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "ucat",
    name: "UCAT",
    category: "Medicine",
    icon: "Stethoscope",
    description: "University Clinical Aptitude Test — reasoning subtests for UK medical and dental admissions.",
    sections: ["Abstract Reasoning", "Decision Making", "Quantitative Reasoning", "Verbal Reasoning", "Situational Judgement"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "mcat",
    name: "MCAT",
    category: "Medicine",
    icon: "FlaskConical",
    description: "Medical College Admission Test — sciences plus critical analysis for US/Canada medical schools.",
    sections: ["Biology", "Chemistry", "Physics", "Psychology", "Critical Analysis"],
    defaultDurationLabel: "60 min full test",
  },
  {
    id: "german",
    name: "German (TestDaF / DSH)",
    category: "Language",
    icon: "Languages",
    description: "German proficiency for university admission — grammar, vocabulary and reading comprehension.",
    sections: ["Grammar", "Vocabulary", "Reading"],
    defaultDurationLabel: "45 min full test",
  },
  {
    id: "jlpt",
    name: "Japanese (JLPT)",
    category: "Language",
    icon: "Languages",
    description: "Japanese-Language Proficiency Test — grammar, vocabulary and reading for studying in Japan.",
    sections: ["Grammar", "Vocabulary", "Reading"],
    defaultDurationLabel: "45 min full test",
  },
  {
    id: "topik",
    name: "Korean (TOPIK)",
    category: "Language",
    icon: "Languages",
    description: "Test of Proficiency in Korean — grammar, vocabulary and reading for Korean universities.",
    sections: ["Grammar", "Vocabulary", "Reading"],
    defaultDurationLabel: "45 min full test",
  },
  {
    id: "hsk",
    name: "Chinese (HSK)",
    category: "Language",
    icon: "Languages",
    description: "Hanyu Shuiping Kaoshi — Mandarin grammar, vocabulary and reading for study in China.",
    sections: ["Grammar", "Vocabulary", "Reading"],
    defaultDurationLabel: "45 min full test",
  },
  {
    id: "french",
    name: "French (DELF / DALF)",
    category: "Language",
    icon: "Languages",
    description: "French proficiency diplomas — grammar, vocabulary and reading comprehension.",
    sections: ["Grammar", "Vocabulary", "Reading"],
    defaultDurationLabel: "45 min full test",
  },
]

// ---------------------------------------------------------------------------
// Question bank
// ---------------------------------------------------------------------------

export const QUESTION_BANK: Record<string, MockQuestion[]> = {
  // =========================================================================
  // IELTS ACADEMIC
  // =========================================================================
  ielts: [
    {
      id: "ielts-r1",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Passage: 'Despite a marked increase in renewable installations, fossil fuels still account for over 60% of global electricity generation, underscoring the slow pace of the transition.'\n\nWhat does the writer emphasise?",
      options: [
        "Renewables now generate most of the world's electricity",
        "The energy transition is progressing more slowly than installation figures suggest",
        "Fossil fuel use has begun to decline sharply",
        "Renewable energy is no longer a viable alternative",
      ],
      correctIndex: 1,
      explanation:
        "The phrase 'underscoring the slow pace of the transition' shows the writer is stressing that high installation numbers have not yet translated into replacing fossil fuels.",
    },
    {
      id: "ielts-r2",
      section: "Reading",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Passage: 'The library is open Monday to Friday from 9 am to 9 pm, and on weekends from 10 am to 5 pm.'\n\nOn which day does the library close earliest?",
      options: ["Monday", "Wednesday", "Saturday", "Friday"],
      correctIndex: 2,
      explanation: "Weekend hours end at 5 pm, while weekdays end at 9 pm. Saturday is a weekend day, so it closes earliest.",
    },
    {
      id: "ielts-r3",
      section: "Reading",
      topic: "Vocabulary in context",
      difficulty: "exam-level",
      question:
        "Passage: 'The findings corroborate earlier studies that had been met with scepticism.'\n\nThe word 'corroborate' most nearly means:",
      options: ["Contradict", "Confirm", "Dismiss", "Complicate"],
      correctIndex: 1,
      explanation: "'Corroborate' means to confirm or support with evidence, the opposite of 'contradict'.",
    },
    {
      id: "ielts-r4",
      section: "Reading",
      topic: "Writer's purpose",
      difficulty: "intermediate",
      question:
        "Passage: 'While online learning offers flexibility, it cannot fully replicate the spontaneous discussions that characterise a physical classroom.'\n\nWhy does the writer mention 'spontaneous discussions'?",
      options: [
        "To argue that online learning is superior",
        "To highlight a limitation of online learning",
        "To criticise traditional classrooms",
        "To promote a new teaching method",
      ],
      correctIndex: 1,
      explanation:
        "The contrast word 'While' signals that the writer is acknowledging a drawback of online learning — its inability to recreate spontaneous in-person discussion.",
    },
    {
      id: "ielts-w1",
      section: "Writing",
      topic: "Task 1 — Data description",
      difficulty: "intermediate",
      question:
        "Which sentence is the most appropriate opening for an IELTS Task 1 description of a line graph showing energy consumption from 2000 to 2020?",
      options: [
        "In my opinion, the graph clearly shows that energy consumption is a serious problem.",
        "The line graph illustrates changes in energy consumption over a 20-year period from 2000 to 2020.",
        "As you can see from my graph, energy consumption went up.",
        "Energy consumption increased because of population growth and industrialisation.",
      ],
      correctIndex: 1,
      explanation:
        "Task 1 requires an objective paraphrase of what the chart shows, including the time frame. No opinion or unsupported cause is appropriate.",
    },
    {
      id: "ielts-w2",
      section: "Writing",
      topic: "Coherence & cohesion",
      difficulty: "beginner",
      question: "Choose the most cohesive linking phrase to begin a contrasting paragraph:",
      options: [
        "On the other hand,",
        "For example,",
        "In addition,",
        "As a result,",
      ],
      correctIndex: 0,
      explanation: "'On the other hand' introduces a contrast, while the others signal example, addition, or result respectively.",
    },
    {
      id: "ielts-w3",
      section: "Writing",
      topic: "Task 2 — Thesis",
      difficulty: "exam-level",
      question:
        "Topic: 'Some people believe that university education should be free for everyone.'\n\nWhich is the strongest thesis statement?",
      options: [
        "I will discuss both sides of the argument.",
        "This essay disagrees with the statement because free tuition would strain public budgets and reduce institutional quality.",
        "Free education is good in some ways and bad in other ways.",
        "Everyone should agree that education matters a lot.",
      ],
      correctIndex: 1,
      explanation:
        "A strong thesis is clear, takes a position and previews the reasons. Option 1 is vague, option 3 is non-committal, and option 4 does not address the topic.",
    },
    {
      id: "ielts-w4",
      section: "Writing",
      topic: "Grammar in writing",
      difficulty: "intermediate",
      question: "Which sentence is grammatically correct and most formal?",
      options: [
        "There is many reasons why students choose to study abroad.",
        "There are many reasons why students choose to study abroad.",
        "There has many reasons why students choose to study abroad.",
        "Many reasons is why students choose to study abroad.",
      ],
      correctIndex: 1,
      explanation: "'Reasons' is plural, so the correct verb form is 'are'. 'There are many reasons…' is grammatically correct.",
    },
    {
      id: "ielts-g1",
      section: "Grammar",
      topic: "Articles",
      difficulty: "beginner",
      question: "Choose the correct article: 'She is ___ honest student who always follows ___ rules.'",
      options: ["a / the", "an / the", "an / a", "a / a"],
      correctIndex: 1,
      explanation: "'Honest' begins with a silent 'h' (vowel sound) so 'an' is required. 'The rules' refers to specific, known rules.",
    },
    {
      id: "ielts-g2",
      section: "Grammar",
      topic: "Tenses",
      difficulty: "intermediate",
      question: "Choose the correct verb form: 'By the time the researchers arrived, the experiment ___ already ___.'",
      options: ["has / finished", "had / finished", "was / finishing", "did / finish"],
      correctIndex: 1,
      explanation:
        "When one past action was completed before another past action, the earlier action uses the past perfect: 'had finished'.",
    },
    {
      id: "ielts-g3",
      section: "Grammar",
      topic: "Conditional",
      difficulty: "exam-level",
      question: "Choose the correct second-conditional form: 'If I ___ more time, I would learn another language.'",
      options: ["have", "had", "would have", "will have"],
      correctIndex: 1,
      explanation: "The second conditional uses the past simple in the 'if' clause and 'would + base verb' in the main clause: 'If I had …, I would …'.",
    },
    {
      id: "ielts-g4",
      section: "Grammar",
      topic: "Relative clauses",
      difficulty: "intermediate",
      question: "Which sentence is correct?",
      options: [
        "The book which I borrowed it from the library is overdue.",
        "The book which I borrowed from the library is overdue.",
        "The book who I borrowed from the library is overdue.",
        "The book what I borrowed from the library is overdue.",
      ],
      correctIndex: 1,
      explanation: "'Which' (not 'who' or 'what') is used for things, and the object pronoun 'it' must not be repeated because 'which' already fills the object role.",
    },
    {
      id: "ielts-v1",
      section: "Vocabulary",
      topic: "Synonyms",
      difficulty: "beginner",
      question: "Choose the word most similar in meaning to 'significant':",
      options: ["Trivial", "Considerable", "Hidden", "Brief"],
      correctIndex: 1,
      explanation: "'Considerable' means large or important in amount, matching 'significant'. 'Trivial' is the opposite.",
    },
    {
      id: "ielts-v2",
      section: "Vocabulary",
      topic: "Collocations",
      difficulty: "intermediate",
      question: "Choose the collocation that sounds natural: 'The government decided to ___ new measures to tackle inflation.'",
      options: ["do", "make", "implement", "perform"],
      correctIndex: 2,
      explanation: "'Implement measures' is the standard academic collocation. 'Do/make/perform' do not collocate naturally with 'measures'.",
    },
    {
      id: "ielts-v3",
      section: "Vocabulary",
      topic: "Academic word forms",
      difficulty: "exam-level",
      question: "Choose the correct word family member: 'The researchers reported a ___ between sleep quality and academic performance.'",
      options: ["correlate", "correlation", "correlative", "correlatively"],
      correctIndex: 1,
      explanation: "The sentence needs a noun (after the article 'a'), so 'correlation' is correct.",
    },
    {
      id: "ielts-v4",
      section: "Vocabulary",
      topic: "Prefixes",
      difficulty: "intermediate",
      question: "The prefix 'mis-' in 'misunderstand' most closely means:",
      options: ["Again", "Wrongly", "Before", "Too much"],
      correctIndex: 1,
      explanation: "The prefix 'mis-' means 'wrongly' or 'badly', so 'misunderstand' means 'to understand wrongly'.",
    },
  ],

  // =========================================================================
  // TOEFL iBT
  // =========================================================================
  toefl: [
    {
      id: "toefl-r1",
      section: "Reading",
      topic: "Main idea",
      difficulty: "intermediate",
      question:
        "Passage: 'Coral reefs, often called the rainforests of the sea, support roughly a quarter of all marine species despite covering less than one percent of the ocean floor.'\n\nWhat is the main idea?",
      options: [
        "Coral reefs are the largest habitat in the ocean",
        "Coral reefs are remarkably biodiverse relative to their small area",
        "Coral reefs cover most of the ocean floor",
        "Coral reefs are declining rapidly",
      ],
      correctIndex: 1,
      explanation:
        "The passage contrasts the small area of reefs with the high proportion of marine species they support — highlighting biodiversity relative to size.",
    },
    {
      id: "toefl-r2",
      section: "Reading",
      topic: "Reference",
      difficulty: "beginner",
      question:
        "Passage: 'Honeybees communicate the location of food sources through a waggle dance. This behaviour allows the colony to exploit rich resources efficiently.'\n\nWhat does 'This behaviour' refer to?",
      options: ["The colony", "The waggle dance", "The food source", "The honeybee"],
      correctIndex: 1,
      explanation: "'This behaviour' refers back to the most recently mentioned behaviour — the waggle dance.",
    },
    {
      id: "toefl-r3",
      section: "Reading",
      topic: "Insert text",
      difficulty: "exam-level",
      question:
        "Passage: 'Solar panels convert sunlight directly into electricity. [INSERT] They have become a leading source of renewable energy worldwide.'\n\nWhich sentence fits best in the [INSERT] position?",
      options: [
        "Therefore, fossil fuels remain the dominant energy source.",
        "This process, known as the photovoltaic effect, was first observed in 1839.",
        "Many people prefer to drive electric cars.",
        "Wind turbines are also widely used.",
      ],
      correctIndex: 1,
      explanation:
        "The inserted sentence must logically connect 'solar panels convert sunlight' (a process) and 'they have become a leading source' (a consequence). The photovoltaic effect describes the process and bridges the two sentences.",
    },
    {
      id: "toefl-r4",
      section: "Reading",
      topic: "Rhetorical purpose",
      difficulty: "intermediate",
      question:
        "Passage: 'Some economists liken minimum-wage laws to a price floor: just as a floor above the market price creates a surplus of goods, a binding wage floor may create a surplus of labour.'\n\nWhy does the author mention a 'price floor'?",
      options: [
        "To argue that minimum-wage laws are always harmful",
        "To use a familiar analogy to explain the effect of minimum wages",
        "To criticise the use of economic models",
        "To compare wages across countries",
      ],
      correctIndex: 1,
      explanation:
        "The author uses the price-floor analogy to help readers understand the labour-market effect of minimum wages, not to argue a position.",
    },
    {
      id: "toefl-r5",
      section: "Reading",
      topic: "Vocabulary",
      difficulty: "beginner",
      question: "As used in academic writing, 'ubiquitous' most nearly means:",
      options: ["Rare", "Present everywhere", "Outdated", "Dangerous"],
      correctIndex: 1,
      explanation: "'Ubiquitous' means 'seeming to be present everywhere at the same time'.",
    },
    {
      id: "toefl-g1",
      section: "Grammar",
      topic: "Subject-verb agreement",
      difficulty: "beginner",
      question: "Choose the correct verb: 'The number of international students ___ rising each year.'",
      options: ["are", "is", "have been", "were"],
      correctIndex: 1,
      explanation: "'The number of' takes a singular verb. ('A number of' would take a plural verb.)",
    },
    {
      id: "toefl-g2",
      section: "Grammar",
      topic: "Passive voice",
      difficulty: "intermediate",
      question: "Choose the correct passive form: 'The new bridge ___ by the end of next year.'",
      options: [
        "will complete",
        "will be completed",
        "will have completed",
        "is completing",
      ],
      correctIndex: 1,
      explanation:
        "The bridge receives the action, so a passive construction is needed: 'will be completed'.",
    },
    {
      id: "toefl-g3",
      section: "Grammar",
      topic: "Reported speech",
      difficulty: "intermediate",
      question: "Choose the correct reported-speech form: 'She said that she ___ the report the previous day.'",
      options: ["submits", "submitted", "had submitted", "will submit"],
      correctIndex: 2,
      explanation:
        "Reported speech shifts the tense back. 'Submitted the previous day' refers to an action completed before the reporting moment, so the past perfect 'had submitted' is most accurate.",
    },
    {
      id: "toefl-g4",
      section: "Grammar",
      topic: "Parallel structure",
      difficulty: "exam-level",
      question: "Which sentence uses parallel structure correctly?",
      options: [
        "The course involves reading, to write, and discussing.",
        "The course involves reading, writing, and discussing.",
        "The course involves to read, writing, and discuss.",
        "The course involves reading, write, and to discuss.",
      ],
      correctIndex: 1,
      explanation: "Parallel structure requires the same grammatical form for each item in a list — here, three gerunds: 'reading, writing, and discussing'.",
    },
    {
      id: "toefl-g5",
      section: "Grammar",
      topic: "Modal verbs",
      difficulty: "beginner",
      question: "Choose the correct modal: 'You ___ wear a helmet while riding a motorcycle; it's the law.'",
      options: ["might", "could", "must", "would"],
      correctIndex: 2,
      explanation: "'Must' expresses obligation, which fits the legal requirement described.",
    },
    {
      id: "toefl-v1",
      section: "Vocabulary",
      topic: "Academic words",
      difficulty: "beginner",
      question: "Choose the closest synonym for 'meticulous':",
      options: ["Careless", "Thorough", "Quick", "Loud"],
      correctIndex: 1,
      explanation: "'Meticulous' means showing great attention to detail; very careful and precise — i.e. 'thorough'.",
    },
    {
      id: "toefl-v2",
      section: "Vocabulary",
      topic: "Context meaning",
      difficulty: "intermediate",
      question:
        "'The discovery was fortuitous — researchers stumbled on it while investigating an unrelated problem.'\n\n'Fortuitous' here means:",
      options: ["Planned", "Lucky", "Disappointing", "Predictable"],
      correctIndex: 1,
      explanation: "The context ('stumbled on it') shows the discovery was accidental and lucky, which is the meaning of 'fortuitous'.",
    },
    {
      id: "toefl-v3",
      section: "Vocabulary",
      topic: "Word forms",
      difficulty: "exam-level",
      question: "Choose the correct form: 'The committee's decision was highly ___ and angered many members.'",
      options: ["controversy", "controversial", "controversially", "controversies"],
      correctIndex: 1,
      explanation: "After the linking verb 'was', an adjective is required: 'controversial'.",
    },
    {
      id: "toefl-v4",
      section: "Vocabulary",
      topic: "Phrasal verbs",
      difficulty: "intermediate",
      question: "Choose the phrasal verb meaning 'to postpone': 'The meeting has been ___ until next week.'",
      options: ["called off", "put off", "taken off", "broken down"],
      correctIndex: 1,
      explanation: "'Put off' means to postpone. 'Call off' means to cancel entirely.",
    },
    {
      id: "toefl-v5",
      section: "Vocabulary",
      topic: "Synonyms",
      difficulty: "beginner",
      question: "Choose the closest synonym for 'obsolete':",
      options: ["Modern", "Outdated", "Useful", "Expensive"],
      correctIndex: 1,
      explanation: "'Obsolete' means no longer produced or used; out of date.",
    },
  ],

  // =========================================================================
  // PTE ACADEMIC
  // =========================================================================
  pte: [
    {
      id: "pte-r1",
      section: "Reading",
      topic: "Fill in the blank",
      difficulty: "beginner",
      question: "Choose the word that best completes: 'The professor's lecture was so ___ that many students struggled to follow it.'",
      options: ["clear", "concise", "convoluted", "engaging"],
      correctIndex: 2,
      explanation: "Only 'convoluted' (complicated) explains why students struggled to follow the lecture.",
    },
    {
      id: "pte-r2",
      section: "Reading",
      topic: "Reorder paragraphs",
      difficulty: "exam-level",
      question:
        "Which sentence should come FIRST in a paragraph about climate adaptation?\n\n1. Coastal cities are therefore investing heavily in sea walls.\n2. Rising sea levels pose a growing threat to low-lying regions.\n3. Without such measures, billions of dollars of infrastructure could be lost.\n4. Some nations are also exploring managed retreat from vulnerable areas.",
      options: ["1", "2", "3", "4"],
      correctIndex: 1,
      explanation:
        "Sentence 2 introduces the problem (rising sea levels) that the other sentences respond to, so it should come first.",
    },
    {
      id: "pte-r3",
      section: "Reading",
      topic: "Multiple choice (single)",
      difficulty: "intermediate",
      question:
        "Passage: 'Unlike quantitative metrics, qualitative feedback is harder to standardise but often reveals nuances that numbers miss.'\n\nWhat does the writer suggest?",
      options: [
        "Qualitative feedback is useless",
        "Quantitative metrics are always superior",
        "Qualitative feedback captures details that numbers may not",
        "Standardisation is unnecessary",
      ],
      correctIndex: 2,
      explanation: "The phrase 'often reveals nuances that numbers miss' directly states that qualitative feedback captures what numbers cannot.",
    },
    {
      id: "pte-r4",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Passage: 'The museum introduced timed-entry tickets after visitor numbers doubled in two years.'\n\nWhat can be inferred?",
      options: [
        "The museum was struggling to attract visitors",
        "Visitor demand had grown too quickly for open access",
        "Timed tickets were introduced to raise prices",
        "The museum wanted to discourage tourism",
      ],
      correctIndex: 1,
      explanation: "Doubling visitor numbers would overwhelm open access, so timed tickets were introduced to manage the increased demand.",
    },
    {
      id: "pte-w1",
      section: "Writing",
      topic: "Summarise written text",
      difficulty: "exam-level",
      question: "Which is the best one-sentence summary of: 'Bees pollinate many crops; their decline threatens food security; pesticides are a likely factor.'?",
      options: [
        "Bees are important, and there are many threats to them, including pesticides and other things.",
        "Because bees pollinate essential crops, their pesticide-linked decline poses a serious risk to global food security.",
        "Food security is at risk because of many things, not just bees.",
        "Bees are insects that help pollinate crops and they are declining for various reasons.",
      ],
      correctIndex: 1,
      explanation:
        "The best summary is a single, grammatically complete sentence that captures the cause-effect chain: bees pollinate crops → decline (linked to pesticides) → food-security risk.",
    },
    {
      id: "pte-w2",
      section: "Writing",
      topic: "Sentence structure",
      difficulty: "beginner",
      question: "Which sentence is correctly punctuated?",
      options: [
        "The results were surprising, however, the team replicated them.",
        "The results were surprising; however, the team replicated them.",
        "The results were surprising however the team replicated them.",
        "The results were surprising, however the team replicated them.",
      ],
      correctIndex: 1,
      explanation: "'However' is a conjunctive adverb; when it joins two independent clauses, a semicolon precedes it and a comma follows.",
    },
    {
      id: "pte-w3",
      section: "Writing",
      topic: "Essay — Thesis",
      difficulty: "intermediate",
      question: "Which thesis best fits an essay on remote work?",
      options: [
        "Remote work is a topic with many pros and cons.",
        "Although remote work offers flexibility, it also presents challenges for collaboration and team cohesion.",
        "Remote work is the best thing ever.",
        "I will write about remote work in this essay.",
      ],
      correctIndex: 1,
      explanation: "A strong thesis takes a clear, arguable position and previews the discussion — option 1 does both.",
    },
    {
      id: "pte-w4",
      section: "Writing",
      topic: "Word choice",
      difficulty: "beginner",
      question: "Choose the most appropriate word: 'The new policy will ___ affect small businesses.'",
      options: ["defiantly", "definitely", "definitively", "deferentially"],
      correctIndex: 1,
      explanation: "'Definitely' (certainly) fits here. 'Defiantly' (rebelliously) and the others change the meaning.",
    },
    {
      id: "pte-v1",
      section: "Vocabulary",
      topic: "Synonyms",
      difficulty: "beginner",
      question: "Choose the synonym of 'abundant':",
      options: ["Scarce", "Plentiful", "Hidden", "Heavy"],
      correctIndex: 1,
      explanation: "'Abundant' means existing in large quantities; 'plentiful' is its synonym.",
    },
    {
      id: "pte-v2",
      section: "Vocabulary",
      topic: "Antonyms",
      difficulty: "intermediate",
      question: "Choose the antonym of 'frugal':",
      options: ["Thrifty", "Extravagant", "Cautious", "Humble"],
      correctIndex: 1,
      explanation: "'Frugal' means economical; the antonym is 'extravagant' (wasteful or lavish).",
    },
    {
      id: "pte-v3",
      section: "Vocabulary",
      topic: "Collocations",
      difficulty: "intermediate",
      question: "Choose the natural collocation: 'The team ___ a breakthrough in cancer research.'",
      options: ["did", "made", "had done", "took"],
      correctIndex: 1,
      explanation: "'Make a breakthrough' is the standard collocation.",
    },
    {
      id: "pte-v4",
      section: "Vocabulary",
      topic: "Academic register",
      difficulty: "exam-level",
      question: "Which sentence is most appropriate for academic writing?",
      options: [
        "The data shows that the new drug is really good.",
        "The results indicate that the new treatment is significantly more effective.",
        "The new drug is way better than the old one.",
        "I think the drug works pretty well.",
      ],
      correctIndex: 1,
      explanation:
        "Academic writing favours precise verbs ('indicate'), measured language ('significantly more effective') and avoids informal intensifiers like 'really' or 'way'.",
    },
  ],

  // =========================================================================
  // DUOLINGO ENGLISH TEST
  // =========================================================================
  duolingo: [
    {
      id: "duo-l1",
      section: "Literacy",
      topic: "Real vs nonsense words",
      difficulty: "beginner",
      question: "Which of the following is a real English word?",
      options: ["Phlosophy", "Philosophy", "Filosophy", "Phillosophy"],
      correctIndex: 1,
      explanation: "'Philosophy' is the correctly spelled English word.",
    },
    {
      id: "duo-l2",
      section: "Literacy",
      topic: "Spelling",
      difficulty: "intermediate",
      question: "Identify the correctly spelled word:",
      options: ["Accomodate", "Acommodate", "Accommodate", "Acomodate"],
      correctIndex: 2,
      explanation: "'Accommodate' has double 'c' and double 'm' — a common spelling trap.",
    },
    {
      id: "duo-l3",
      section: "Literacy",
      topic: "Sentence completion",
      difficulty: "intermediate",
      question: "Choose the word that best completes: 'The committee reached a ___ after hours of debate.'",
      options: ["consensus", "concert", "concierge", "concession"],
      correctIndex: 0,
      explanation: "'Reach a consensus' (agreement) is the natural collocation in a debate context.",
    },
    {
      id: "duo-l4",
      section: "Literacy",
      topic: "Typing / dictation",
      difficulty: "beginner",
      question: "Which sentence is correctly capitalised and punctuated?",
      options: [
        "she said that the workshop will begin at 9 am.",
        "She said that the workshop will begin at 9 am.",
        "She said that the Workshop will begin at 9 am.",
        "she said that the workshop will begin at 9 AM.",
      ],
      correctIndex: 1,
      explanation: "The first letter of a sentence is capitalised; common nouns like 'workshop' are not.",
    },
    {
      id: "duo-c1",
      section: "Comprehension",
      topic: "Listening equivalence",
      difficulty: "intermediate",
      question:
        "Read the passage: 'The professor emphasised that attendance alone would not influence grades; only submitted work would.'\n\nWhat did the professor say?",
      options: [
        "Attending class raises your grade",
        "Grades depend only on submitted work, not attendance",
        "Attendance is the most important factor",
        "Students must attend every class",
      ],
      correctIndex: 1,
      explanation: "The professor contrasts attendance (which has no effect) with submitted work (the only thing that matters).",
    },
    {
      id: "duo-c2",
      section: "Comprehension",
      topic: "Inference",
      difficulty: "exam-level",
      question:
        "Passage: 'Although the device's design was praised, reviewers noted that its battery life lagged behind competitors.'\n\nWhat can we infer?",
      options: [
        "Reviewers disliked the entire device",
        "The design was a strength, but battery life was a weakness",
        "The device was the best in its category",
        "The battery life was unmatched",
      ],
      correctIndex: 1,
      explanation: "'Although' signals contrast: a positive (design) is offset by a negative (battery life).",
    },
    {
      id: "duo-c3",
      section: "Comprehension",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Passage: 'The train departs from Platform 4 at 14:35 and arrives at the coast at 16:10.'\n\nHow long is the train journey?",
      options: ["1 hour 25 minutes", "1 hour 35 minutes", "2 hours 5 minutes", "55 minutes"],
      correctIndex: 1,
      explanation: "From 14:35 to 16:10 is 1 hour 35 minutes (14:35 → 15:35 = 1h; 15:35 → 16:10 = 35 min).",
    },
    {
      id: "duo-c4",
      section: "Comprehension",
      topic: "Main idea",
      difficulty: "intermediate",
      question:
        "Passage: 'Bilingual children often outperform monolingual peers on tasks that require switching between rules, although the gap narrows in adulthood.'\n\nWhat is the main idea?",
      options: [
        "Bilingualism has no effect on cognition",
        "Bilingual children show advantages in rule-switching tasks, though the advantage diminishes with age",
        "Monolingual children always perform worse",
        "Adults cannot become bilingual",
      ],
      correctIndex: 1,
      explanation: "The passage states the advantage exists in children but narrows in adulthood — option 1 captures both halves.",
    },
    {
      id: "duo-v1",
      section: "Vocabulary",
      topic: "Word selection",
      difficulty: "beginner",
      question: "Select the real English word:",
      options: ["Blimp", "Blenish", "Blonish", "Blemish"],
      correctIndex: 3,
      explanation: "'Blemish' (a small flaw) is a real word; the others are not.",
    },
    {
      id: "duo-v2",
      section: "Vocabulary",
      topic: "Meaning",
      difficulty: "intermediate",
      question: "A 'meticulous' person is someone who is:",
      options: ["Careless", "Careful with detail", "Always late", "Easily angered"],
      correctIndex: 1,
      explanation: "'Meticulous' means showing great attention to detail.",
    },
    {
      id: "duo-v3",
      section: "Vocabulary",
      topic: "Synonyms",
      difficulty: "intermediate",
      question: "Choose the synonym of 'arduous':",
      options: ["Easy", "Difficult", "Enjoyable", "Brief"],
      correctIndex: 1,
      explanation: "'Arduous' means involving hard work; 'difficult' is the synonym.",
    },
    {
      id: "duo-v4",
      section: "Vocabulary",
      topic: "Context",
      difficulty: "exam-level",
      question: "'The witness's testimony was corroborated by CCTV footage.'\n\n'Corroborated' most nearly means:",
      options: ["Contradicted", "Confirmed", "Ignored", "Recorded"],
      correctIndex: 1,
      explanation: "'Corroborate' means to provide evidence that supports or confirms a statement.",
    },
  ],

  // =========================================================================
  // SAT
  // =========================================================================
  sat: [
    {
      id: "sat-m1",
      section: "Math",
      topic: "Algebra — Linear equations",
      difficulty: "beginner",
      question: "Solve for x:  3x + 7 = 22",
      options: ["3", "5", "7", "15"],
      correctIndex: 1,
      explanation: "3x + 7 = 22 → 3x = 15 → x = 5.",
    },
    {
      id: "sat-m2",
      section: "Math",
      topic: "Algebra — Systems",
      difficulty: "intermediate",
      question: "Solve the system:  x + y = 10  and  x - y = 4",
      options: ["x = 6, y = 4", "x = 7, y = 3", "x = 5, y = 5", "x = 8, y = 2"],
      correctIndex: 1,
      explanation: "Adding the equations: 2x = 14 → x = 7. Substituting: 7 + y = 10 → y = 3.",
    },
    {
      id: "sat-m3",
      section: "Math",
      topic: "Quadratics",
      difficulty: "intermediate",
      question: "What are the solutions to  x² - 5x + 6 = 0 ?",
      options: ["x = 1 and x = 6", "x = 2 and x = 3", "x = -2 and x = -3", "x = -1 and x = -6"],
      correctIndex: 1,
      explanation: "Factor: (x - 2)(x - 3) = 0 → x = 2 or x = 3.",
    },
    {
      id: "sat-m4",
      section: "Math",
      topic: "Geometry — Area",
      difficulty: "beginner",
      question: "A rectangle has length 8 and width 5. What is its area?",
      options: ["13", "26", "40", "64"],
      correctIndex: 2,
      explanation: "Area of a rectangle = length × width = 8 × 5 = 40.",
    },
    {
      id: "sat-m5",
      section: "Math",
      topic: "Percentages",
      difficulty: "intermediate",
      question: "A jacket priced at $80 is on sale for 25% off. What is the sale price?",
      options: ["$20", "$55", "$60", "$75"],
      correctIndex: 2,
      explanation: "25% of $80 = $20; sale price = $80 − $20 = $60.",
    },
    {
      id: "sat-m6",
      section: "Math",
      topic: "Probability",
      difficulty: "exam-level",
      question:
        "A bag contains 4 red, 3 blue, and 3 green marbles. If one marble is drawn at random, what is the probability that it is NOT blue?",
      options: ["3/10", "7/10", "3/7", "4/10"],
      correctIndex: 1,
      explanation: "Total = 10. Not-blue marbles = 4 + 3 = 7. Probability = 7/10.",
    },
    {
      id: "sat-m7",
      section: "Math",
      topic: "Exponents",
      difficulty: "intermediate",
      question: "Simplify:  (2x³)²",
      options: ["2x⁶", "4x⁶", "4x⁵", "8x⁶"],
      correctIndex: 1,
      explanation: "(2x³)² = 2² · (x³)² = 4x⁶.",
    },
    {
      id: "sat-r1",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Passage: 'The town's library, once a hub of activity, now sees fewer than twenty visitors a day; its shelves, however, remain meticulously maintained.'\n\nWhat does this suggest about the librarian?",
      options: [
        "The librarian is lazy",
        "The librarian takes pride in the collection despite low footfall",
        "The librarian wants to close the library",
        "The librarian dislikes visitors",
      ],
      correctIndex: 1,
      explanation:
        "The contrast between low visitor numbers and meticulously maintained shelves suggests the librarian continues to take pride in the work.",
    },
    {
      id: "sat-r2",
      section: "Reading",
      topic: "Vocabulary in context",
      difficulty: "exam-level",
      question:
        "Passage: 'The candidate's victory was largely attributable to a precipitous drop in turnout among younger voters.'\n\n'Precipitous' most nearly means:",
      options: ["Gradual", "Steep", "Predictable", "Slight"],
      correctIndex: 1,
      explanation: "'Precipitous' means dangerously steep or sudden; here it describes a sharp drop in turnout.",
    },
    {
      id: "sat-r3",
      section: "Reading",
      topic: "Main idea",
      difficulty: "beginner",
      question:
        "Passage: 'Sleep deprivation impairs memory consolidation, reduces attention span, and weakens immune function — effects that compound over consecutive nights.'\n\nWhat is the main idea?",
      options: [
        "Sleep has no measurable effect on health",
        "Lack of sleep harms memory, attention and immunity, and effects accumulate",
        "Only adults suffer from sleep deprivation",
        "Sleep deprivation is impossible to study",
      ],
      correctIndex: 1,
      explanation: "The sentence lists three harmful effects and notes they compound — option 1 captures the full claim.",
    },
    {
      id: "sat-g1",
      section: "Grammar",
      topic: "Punctuation",
      difficulty: "beginner",
      question: "Which sentence is punctuated correctly?",
      options: [
        "My brother who lives in Berlin, is visiting next week.",
        "My brother, who lives in Berlin, is visiting next week.",
        "My brother who lives in Berlin is visiting, next week.",
        "My brother, who lives in Berlin is visiting next week.",
      ],
      correctIndex: 1,
      explanation: "Non-restrictive relative clauses ('who lives in Berlin') are set off by commas on both sides.",
    },
    {
      id: "sat-g2",
      section: "Grammar",
      topic: "Subject-verb agreement",
      difficulty: "intermediate",
      question: "Choose the correct verb: 'Each of the candidates ___ a five-minute opening statement.'",
      options: ["deliver", "delivers", "delivering", "have delivered"],
      correctIndex: 1,
      explanation: "'Each' is singular and takes a singular verb: 'delivers'.",
    },
    {
      id: "sat-g3",
      section: "Grammar",
      topic: "Pronoun case",
      difficulty: "intermediate",
      question: "Choose the correct pronoun: 'Between you and ___, the project is unlikely to succeed.'",
      options: ["me", "I", "myself", "mine"],
      correctIndex: 0,
      explanation: "After the preposition 'between', the object pronoun 'me' is required, not the subject 'I'.",
    },
    {
      id: "sat-g4",
      section: "Grammar",
      topic: "Parallel structure",
      difficulty: "exam-level",
      question: "Which sentence is parallel?",
      options: [
        "The job requires patience, dedication, and to communicate well.",
        "The job requires patience, dedication, and good communication.",
        "The job requires patience, dedication, and communicate well.",
        "The job requires patience, dedicated, and good communication.",
      ],
      correctIndex: 1,
      explanation: "All three items should be nouns: 'patience, dedication, and good communication'.",
    },
    {
      id: "sat-m8",
      section: "Math",
      topic: "Ratios",
      difficulty: "intermediate",
      question: "If 3 workers can paint a wall in 6 hours, how long would 4 workers take, working at the same rate?",
      options: ["4 hours", "4.5 hours", "5 hours", "8 hours"],
      correctIndex: 1,
      explanation: "Total work = 3 × 6 = 18 worker-hours. With 4 workers: 18 / 4 = 4.5 hours.",
    },
  ],

  // =========================================================================
  // ACT
  // =========================================================================
  act: [
    {
      id: "act-m1",
      section: "Math",
      topic: "Algebra",
      difficulty: "beginner",
      question: "If 2(x - 3) = 14, what is x?",
      options: ["5", "7", "10", "11"],
      correctIndex: 2,
      explanation: "2(x - 3) = 14 → x - 3 = 7 → x = 10.",
    },
    {
      id: "act-m2",
      section: "Math",
      topic: "Geometry — Triangles",
      difficulty: "intermediate",
      question: "In a right triangle, the legs measure 6 and 8. What is the length of the hypotenuse?",
      options: ["10", "12", "14", "100"],
      correctIndex: 0,
      explanation: "By Pythagoras: √(6² + 8²) = √(36 + 64) = √100 = 10.",
    },
    {
      id: "act-m3",
      section: "Math",
      topic: "Trigonometry",
      difficulty: "exam-level",
      question: "In a right triangle, if sin(θ) = 3/5 and θ is acute, what is cos(θ)?",
      options: ["3/4", "4/5", "5/3", "5/4"],
      correctIndex: 1,
      explanation: "If sin = 3/5, the opposite is 3 and hypotenuse is 5; the adjacent is √(25 - 9) = 4, so cos = 4/5.",
    },
    {
      id: "act-m4",
      section: "Math",
      topic: "Averages",
      difficulty: "intermediate",
      question: "The mean of five numbers is 12. If four of the numbers are 8, 10, 15, and 14, what is the fifth number?",
      options: ["11", "12", "13", "14"],
      correctIndex: 2,
      explanation: "Sum = 5 × 12 = 60. Sum of four = 47. Fifth number = 60 - 47 = 13.",
    },
    {
      id: "act-r1",
      section: "Reading",
      topic: "Tone",
      difficulty: "intermediate",
      question:
        "Passage: 'Oh, another breathtaking committee meeting that could have been an email — how thrilling.'\n\nWhat is the tone?",
      options: ["Sincere", "Sarcastic", "Fearful", "Joyful"],
      correctIndex: 1,
      explanation: "The exaggerated positive words ('breathtaking', 'thrilling') used to describe a dull event signal sarcasm.",
    },
    {
      id: "act-r2",
      section: "Reading",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Passage: 'Mount Rainier last erupted approximately 1,000 years ago and is classified as an active volcano.'\n\nAccording to the passage, Mount Rainier is:",
      options: ["Extinct", "Dormant only", "Active", "Man-made"],
      correctIndex: 2,
      explanation: "The passage explicitly states Mount Rainier 'is classified as an active volcano'.",
    },
    {
      id: "act-r3",
      section: "Reading",
      topic: "Inference",
      difficulty: "exam-level",
      question:
        "Passage: 'Despite pouring money into advertising, the brand's market share barely budged; meanwhile, a rival with no ad spend at all saw double-digit growth.'\n\nWhat does the writer imply?",
      options: [
        "Advertising always guarantees growth",
        "The brand's advertising strategy was ineffective relative to the rival's approach",
        "The rival has a much larger marketing budget",
        "Market share is impossible to measure",
      ],
      correctIndex: 1,
      explanation:
        "The contrast between heavy ad spend with little growth and the rival's no-ad-spend growth implies the brand's strategy was ineffective.",
    },
    {
      id: "act-s1",
      section: "Science",
      topic: "Data interpretation",
      difficulty: "intermediate",
      question:
        "Experiment: A plant is grown under red, blue, and green light. Average heights after 2 weeks: red = 14 cm, blue = 18 cm, green = 6 cm.\n\nWhich conclusion is best supported?",
      options: [
        "Green light is the most effective for growth",
        "Blue light produced the greatest growth among the three conditions",
        "Light colour has no effect on plant growth",
        "Red and blue light produce identical growth",
      ],
      correctIndex: 1,
      explanation: "Blue light produced the tallest plants (18 cm), the greatest growth in the data.",
    },
    {
      id: "act-s2",
      section: "Science",
      topic: "Experimental design",
      difficulty: "exam-level",
      question:
        "A study tests a new drug on 200 patients and reports improvement in 60% of cases. Which is the most important follow-up question?",
      options: [
        "Were the patients also given a placebo?",
        "Was there a control group receiving a placebo?",
        "Were the patients male or female?",
        "Was the drug expensive?",
      ],
      correctIndex: 1,
      explanation:
        "Without a control group, the 60% improvement cannot be attributed to the drug rather than placebo or natural recovery.",
    },
    {
      id: "act-s3",
      section: "Science",
      topic: "Chemistry",
      difficulty: "beginner",
      question: "Which of the following is a chemical change, not a physical change?",
      options: ["Melting ice", "Boiling water", "Burning wood", "Crushing a can"],
      correctIndex: 2,
      explanation: "Burning wood produces new substances (ash, gases) — a chemical change. The others only change state or shape.",
    },
    {
      id: "act-s4",
      section: "Science",
      topic: "Physics",
      difficulty: "intermediate",
      question:
        "If the speed of an object doubles while its mass stays the same, its kinetic energy becomes:",
      options: ["Half", "The same", "Double", "Four times"],
      correctIndex: 3,
      explanation: "Kinetic energy = ½mv². If v doubles, v² quadruples, so KE becomes four times as large.",
    },
    {
      id: "act-m5",
      section: "Math",
      topic: "Probability",
      difficulty: "intermediate",
      question: "A fair six-sided die is rolled twice. What is the probability of rolling two sixes?",
      options: ["1/6", "1/12", "1/36", "1/18"],
      correctIndex: 2,
      explanation: "P(6) × P(6) = (1/6) × (1/6) = 1/36.",
    },
  ],

  // =========================================================================
  // GRE GENERAL
  // =========================================================================
  gre: [
    {
      id: "gre-q1",
      section: "Quantitative Reasoning",
      topic: "Percentages",
      difficulty: "beginner",
      question: "What is 15% of 240?",
      options: ["24", "30", "36", "45"],
      correctIndex: 2,
      explanation: "15% of 240 = 0.15 × 240 = 36.",
    },
    {
      id: "gre-q2",
      section: "Quantitative Reasoning",
      topic: "Comparison",
      difficulty: "intermediate",
      question:
        "Quantity A: The sum of all even integers from 2 to 20 inclusive.\nQuantity B: 110\nWhich is greater?",
      options: ["Quantity A is greater", "Quantity B is greater", "The two quantities are equal", "Cannot be determined"],
      correctIndex: 2,
      explanation:
        "Even integers 2, 4, ..., 20: 10 terms, average = (2+20)/2 = 11. Sum = 10 × 11 = 110. So Quantity A equals 110 — the two quantities are equal.",
    },
    {
      id: "gre-q3",
      section: "Quantitative Reasoning",
      topic: "Algebra",
      difficulty: "intermediate",
      question: "If  3x + 2 = 5x - 8, what is x?",
      options: ["2", "3", "5", "8"],
      correctIndex: 2,
      explanation: "3x + 2 = 5x - 8 → 10 = 2x → x = 5.",
    },
    {
      id: "gre-q4",
      section: "Quantitative Reasoning",
      topic: "Geometry",
      difficulty: "exam-level",
      question: "A circle has radius 5. What is the area of the sector subtended by a 72° angle at the centre?",
      options: ["5π", "10π", "25π/2", "25π"],
      correctIndex: 0,
      explanation: "Sector area = (θ/360) × πr² = (72/360) × π × 25 = (1/5) × 25π = 5π.",
    },
    {
      id: "gre-q5",
      section: "Quantitative Reasoning",
      topic: "Data interpretation",
      difficulty: "intermediate",
      question:
        "A survey of 200 students: 120 study STEM, 80 study humanities, 30 study both. How many study neither?",
      options: ["20", "30", "40", "50"],
      correctIndex: 1,
      explanation:
        "By inclusion-exclusion: 120 + 80 - 30 = 170 study at least one. Neither = 200 - 170 = 30.",
    },
    {
      id: "gre-q6",
      section: "Quantitative Reasoning",
      topic: "Number properties",
      difficulty: "exam-level",
      question: "How many positive integers less than 50 are divisible by both 3 and 4?",
      options: ["3", "4", "5", "6"],
      correctIndex: 1,
      explanation: "Divisible by both 3 and 4 → divisible by 12. Multiples of 12 under 50: 12, 24, 36, 48 → 4 integers.",
    },
    {
      id: "gre-q7",
      section: "Quantitative Reasoning",
      topic: "Ratios",
      difficulty: "beginner",
      question: "If the ratio of boys to girls in a class is 3:2 and there are 18 boys, how many girls are there?",
      options: ["9", "10", "12", "15"],
      correctIndex: 2,
      explanation: "Each 'part' = 18/3 = 6. Girls = 2 × 6 = 12.",
    },
    {
      id: "gre-q8",
      section: "Quantitative Reasoning",
      topic: "Exponents",
      difficulty: "intermediate",
      question: "Simplify:  2³ × 2⁴",
      options: ["2⁷", "2¹²", "4⁷", "8⁷"],
      correctIndex: 0,
      explanation: "Same base: add exponents → 2^(3+4) = 2⁷.",
    },
    {
      id: "gre-v1",
      section: "Verbal Reasoning",
      topic: "Text completion",
      difficulty: "intermediate",
      question:
        "Despite the speaker's ___ tone, the message was deeply alarming.",
      options: ["bombastic", "calm", "shrill", "verbose"],
      correctIndex: 1,
      explanation:
        "'Despite' signals contrast with 'deeply alarming'; 'calm' is the only contrasting tone.",
    },
    {
      id: "gre-v2",
      section: "Verbal Reasoning",
      topic: "Sentence equivalence",
      difficulty: "exam-level",
      question:
        "Choose two synonyms that fit: 'The committee's decision was ___, leaving no room for reinterpretation.'\n(Pick the pair that both fit.)",
      options: [
        "ambiguous / unclear",
        "definitive / conclusive",
        "tentative / preliminary",
        "vague / hazy",
      ],
      correctIndex: 1,
      explanation: "'Leaving no room for reinterpretation' means the decision was final — 'definitive' and 'conclusive' both fit and are synonyms.",
    },
    {
      id: "gre-v3",
      section: "Verbal Reasoning",
      topic: "Reading comprehension",
      difficulty: "intermediate",
      question:
        "Passage: 'A strict monetary policy can curb inflation but at the cost of slowing economic growth — a trade-off that no central bank can fully escape.'\n\nThe author's main point is that:",
      options: [
        "Monetary policy has no effect on inflation",
        "Curbing inflation through monetary policy inevitably slows growth",
        "Central banks should never raise interest rates",
        "Inflation is not a serious concern",
      ],
      correctIndex: 1,
      explanation: "'No central bank can fully escape' the trade-off implies the relationship is unavoidable.",
    },
    {
      id: "gre-v4",
      section: "Verbal Reasoning",
      topic: "Analogies",
      difficulty: "beginner",
      question: "BENEVOLENT is to KIND as STINGY is to:",
      options: ["Generous", "Frugal", "Wealthy", "Friendly"],
      correctIndex: 1,
      explanation: "Benevolent and kind are near-synonyms; stingy and frugal are near-synonyms (both mean reluctant to spend).",
    },
    {
      id: "gre-v5",
      section: "Verbal Reasoning",
      topic: "Vocabulary",
      difficulty: "exam-level",
      question: "Choose the word most nearly opposite in meaning to 'transient':",
      options: ["Temporary", "Permanent", "Mobile", "Visible"],
      correctIndex: 1,
      explanation: "'Transient' means lasting only briefly; its opposite is 'permanent'.",
    },
    {
      id: "gre-v6",
      section: "Verbal Reasoning",
      topic: "Critical reasoning",
      difficulty: "exam-level",
      question:
        "Argument: 'All students who study daily pass the exam. Maria studies daily. Therefore, Maria will pass.'\n\nThis argument is:",
      options: [
        "Invalid — Maria might not study enough",
        "Valid, assuming the first premise is true",
        "Invalid — the conclusion does not follow",
        "Invalid because it uses a fallacy of equivocation",
      ],
      correctIndex: 1,
      explanation:
        "This is a valid syllogism (modus ponens): if P→Q and P, then Q. Validity depends on the premises; if both premises are true, the conclusion follows.",
    },
    {
      id: "gre-q9",
      section: "Quantitative Reasoning",
      topic: "Probability",
      difficulty: "exam-level",
      question: "A bag has 5 red and 3 blue balls. Two balls are drawn without replacement. What is the probability that both are red?",
      options: ["5/14", "25/64", "5/8", "1/2"],
      correctIndex: 0,
      explanation: "P(first red) = 5/8; P(second red | first red) = 4/7. P(both) = (5/8)(4/7) = 20/56 = 5/14.",
    },
  ],

  // =========================================================================
  // GMAT
  // =========================================================================
  gmat: [
    {
      id: "gmat-q1",
      section: "Quantitative",
      topic: "Problem solving",
      difficulty: "beginner",
      question: "A store marks up an item by 50% and then offers a 20% discount on the marked price. What is the profit percentage on the original cost?",
      options: ["20%", "25%", "30%", "40%"],
      correctIndex: 0,
      explanation: "Cost = 100. Marked = 150. After 20% discount: 150 × 0.8 = 120. Profit = 20%.",
    },
    {
      id: "gmat-q2",
      section: "Quantitative",
      topic: "Number properties",
      difficulty: "intermediate",
      question: "If x is an integer and x² < 25, how many possible values of x are there?",
      options: ["4", "5", "9", "10"],
      correctIndex: 2,
      explanation: "x² < 25 → -5 < x < 5. Integer values: -4, -3, -2, -1, 0, 1, 2, 3, 4 → 9 values.",
    },
    {
      id: "gmat-q3",
      section: "Quantitative",
      topic: "Rates",
      difficulty: "intermediate",
      question: "A car travels 60 km in 45 minutes. What is its average speed in km/h?",
      options: ["60", "75", "80", "90"],
      correctIndex: 2,
      explanation: "45 minutes = 0.75 hours. Speed = 60 / 0.75 = 80 km/h.",
    },
    {
      id: "gmat-q4",
      section: "Quantitative",
      topic: "Data sufficiency",
      difficulty: "exam-level",
      question:
        "Is x > 0?\n(1) x² = 9\n(2) x³ = -27",
      options: [
        "Statement (1) alone is sufficient, but (2) alone is not",
        "Statement (2) alone is sufficient, but (1) alone is not",
        "Both statements together are sufficient",
        "Each statement alone is sufficient",
      ],
      correctIndex: 1,
      explanation:
        "(1) x² = 9 → x = ±3, not sufficient. (2) x³ = -27 → x = -3, which definitively answers 'No' — sufficient.",
    },
    {
      id: "gmat-v1",
      section: "Verbal",
      topic: "Critical reasoning",
      difficulty: "intermediate",
      question:
        "Company X's profits rose after it cut prices. The CEO claims the price cut caused the profit increase. Which is the strongest assumption?",
      options: [
        "Profits rose because sales volume increased enough to offset lower margins",
        "The price cut had no effect on sales",
        "Competitors also cut prices",
        "The CEO is trustworthy",
      ],
      correctIndex: 0,
      explanation:
        "For a price cut to raise profits, sales volume must rise enough to offset the lower per-unit profit — that is the implicit causal assumption.",
    },
    {
      id: "gmat-v2",
      section: "Verbal",
      topic: "Sentence correction",
      difficulty: "intermediate",
      question: "Choose the best version: 'The number of students ___ rising every year.'",
      options: [
        "are",
        "is",
        "have been",
        "were",
      ],
      correctIndex: 1,
      explanation: "'The number of' takes a singular verb ('is'). 'A number of' would take 'are'.",
    },
    {
      id: "gmat-v3",
      section: "Verbal",
      topic: "Reading comprehension",
      difficulty: "exam-level",
      question:
        "Passage: 'Mergers often fail to deliver expected value because cultural integration is harder to manage than financial restructuring.'\n\nThe author implies that:",
      options: [
        "Cultural integration is the most important factor in merger success",
        "Financial restructuring is irrelevant",
        "Mergers never create value",
        "Cultural integration is typically easier than expected",
      ],
      correctIndex: 0,
      explanation:
        "By pinpointing cultural integration as the cause of failures, the author implies it is the key obstacle — and therefore a critical success factor.",
    },
    {
      id: "gmat-v4",
      section: "Verbal",
      topic: "Vocabulary",
      difficulty: "beginner",
      question: "Choose the closest synonym for 'pragmatic':",
      options: ["Idealistic", "Practical", "Theoretical", "Impulsive"],
      correctIndex: 1,
      explanation: "'Pragmatic' means dealing with things sensibly and realistically — 'practical'.",
    },
    {
      id: "gmat-d1",
      section: "Data Insights",
      topic: "Table analysis",
      difficulty: "intermediate",
      question:
        "A table shows quarterly sales: Q1 = $40k, Q2 = $55k, Q3 = $50k, Q4 = $75k. Which statement is true?",
      options: [
        "Total sales for the year exceed $220k",
        "Average quarterly sales equal exactly $55k",
        "Q4 sales are more than double Q1 sales",
        "Q3 sales are higher than Q2 sales",
      ],
      correctIndex: 1,
      explanation:
        "Sum = 40+55+50+75 = $220k. Average = 220/4 = $55k exactly — option 2 is true. (Total is $220k, not 'exceeds' $220k, so option 1 is false.)",
    },
    {
      id: "gmat-d2",
      section: "Data Insights",
      topic: "Graphics interpretation",
      difficulty: "intermediate",
      question:
        "A bar chart shows a company's revenue rising from $2M in 2019 to $5M in 2023. What is the approximate percentage increase?",
      options: ["60%", "100%", "150%", "250%"],
      correctIndex: 2,
      explanation: "Increase = (5 - 2)/2 × 100 = 150%.",
    },
    {
      id: "gmat-d3",
      section: "Data Insights",
      topic: "Multi-source reasoning",
      difficulty: "exam-level",
      question:
        "Card A: 'Product X is profitable only if sold above $50.' Card B: 'The market price for Product X is $45.' What can be inferred?",
      options: [
        "Product X is profitable at market price",
        "Product X is not profitable at market price",
        "Product X cannot be sold",
        "The market price is incorrect",
      ],
      correctIndex: 1,
      explanation: "Profit requires > $50; market price = $45 < $50, so Product X is not profitable at market price.",
    },
    {
      id: "gmat-q5",
      section: "Quantitative",
      topic: "Percent change",
      difficulty: "beginner",
      question: "A salary increases from $40,000 to $44,000. What is the percentage increase?",
      options: ["4%", "8%", "10%", "12%"],
      correctIndex: 2,
      explanation: "Increase = $4,000 on $40,000 = 10%.",
    },
  ],

  // =========================================================================
  // UCAT
  // =========================================================================
  ucat: [
    {
      id: "ucat-ar1",
      section: "Abstract Reasoning",
      topic: "Pattern recognition",
      difficulty: "intermediate",
      question:
        "Set A contains shapes that all have an even number of sides. Set B contains shapes that all have an odd number of sides. A test shape is a hexagon. Which set does it belong to?",
      options: ["Set A", "Set B", "Neither", "Both"],
      correctIndex: 0,
      explanation: "A hexagon has 6 sides (even), so it matches Set A.",
    },
    {
      id: "ucat-ar2",
      section: "Abstract Reasoning",
      topic: "Symmetry",
      difficulty: "beginner",
      question: "Which of these shapes has the most lines of symmetry?",
      options: ["Scalene triangle", "Rectangle", "Square", "Parallelogram"],
      correctIndex: 2,
      explanation: "A square has 4 lines of symmetry; a rectangle has 2; a parallelogram (non-rhombus) has 0; a scalene triangle has 0.",
    },
    {
      id: "ucat-ar3",
      section: "Abstract Reasoning",
      topic: "Counting",
      difficulty: "exam-level",
      question:
        "In a sequence, the number of dots doubles each step. If step 1 has 3 dots, how many dots are in step 5?",
      options: ["24", "36", "48", "96"],
      correctIndex: 2,
      explanation: "Steps: 3, 6, 12, 24, 48. Step 5 = 48 dots.",
    },
    {
      id: "ucat-dm1",
      section: "Decision Making",
      topic: "Logical deduction",
      difficulty: "intermediate",
      question:
        "All surgeons are doctors. Some doctors are researchers. Therefore, ___",
      options: [
        "All surgeons are researchers",
        "Some surgeons are researchers",
        "No surgeons are researchers",
        "Cannot determine whether any surgeons are researchers",
      ],
      correctIndex: 3,
      explanation:
        "The 'some doctors are researchers' group may or may not include surgeons, so we cannot determine any relationship between surgeons and researchers.",
    },
    {
      id: "ucat-dm2",
      section: "Decision Making",
      topic: "Probability",
      difficulty: "intermediate",
      question: "A coin is flipped 3 times. What is the probability of getting exactly 2 heads?",
      options: ["1/8", "3/8", "1/2", "1/4"],
      correctIndex: 1,
      explanation:
        "Total outcomes = 8. Favourable (HHT, HTH, THH) = 3. Probability = 3/8.",
    },
    {
      id: "ucat-qr1",
      section: "Quantitative Reasoning",
      topic: "Percentage",
      difficulty: "beginner",
      question: "A patient weighs 80 kg and loses 5% of body weight. New weight?",
      options: ["72 kg", "74 kg", "75 kg", "76 kg"],
      correctIndex: 3,
      explanation: "5% of 80 = 4 kg. New weight = 80 - 4 = 76 kg.",
    },
    {
      id: "ucat-qr2",
      section: "Quantitative Reasoning",
      topic: "Speed / distance",
      difficulty: "intermediate",
      question: "An ambulance drives 30 km in 25 minutes. What is its average speed in km/h?",
      options: ["60", "70", "72", "75"],
      correctIndex: 2,
      explanation: "25 min = 25/60 h. Speed = 30 / (25/60) = 30 × 60 / 25 = 72 km/h.",
    },
    {
      id: "ucat-vr1",
      section: "Verbal Reasoning",
      topic: "True / False / Can't tell",
      difficulty: "intermediate",
      question:
        "Passage: 'All applicants must be at least 18 years old on the day the course begins.'\nStatement: 'A 17-year-old who turns 18 the day after the course starts is eligible.'\nIs the statement:",
      options: ["True", "False", "Can't tell", "Partially true"],
      correctIndex: 1,
      explanation:
        "Applicants must be 18 on the day the course begins; this applicant turns 18 the day after, so they are not yet 18 — the statement is False.",
    },
    {
      id: "ucat-vr2",
      section: "Verbal Reasoning",
      topic: "Inference",
      difficulty: "exam-level",
      question:
        "Passage: 'Hand-washing compliance among staff improved only after anonymous audits were introduced.'\nWhat can be inferred?",
      options: [
        "Audits caused the improvement in compliance",
        "Compliance was already high before audits",
        "Anonymous audits were unpopular with staff",
        "Compliance was a problem before audits were introduced",
      ],
      correctIndex: 3,
      explanation:
        "Saying compliance 'improved only after' audits implies it was lower (problematic) before — but does not prove causation, so option 4 (compliance was previously a problem) is the safest inference.",
    },
    {
      id: "ucat-sj1",
      section: "Situational Judgement",
      topic: "Appropriateness",
      difficulty: "intermediate",
      question:
        "A medical student notices a senior doctor making repeated medication errors but is afraid to speak up. What is the most appropriate action?",
      options: [
        "Ignore it; the senior is more experienced",
        "Discuss concerns privately with the doctor, then escalate via the hospital's patient-safety channel if unresolved",
        "Post about it on social media",
        "Confront the doctor in front of patients",
      ],
      correctIndex: 1,
      explanation:
        "Patient safety is paramount. The appropriate response is to address the issue directly and privately first, then escalate through formal channels if needed — preserving dignity while ensuring safety.",
    },
    {
      id: "ucat-sj2",
      section: "Situational Judgement",
      topic: "Ethics",
      difficulty: "exam-level",
      question:
        "A patient asks a doctor to lie to their insurer about a pre-existing condition. The most appropriate response is to:",
      options: [
        "Agree, to maintain trust",
        "Politely refuse and explain that honesty and integrity are professional obligations",
        "Report the patient to the police",
        "Ask a colleague to lie instead",
      ],
      correctIndex: 1,
      explanation:
        "Doctors must uphold honesty and integrity; refusing politely while explaining the professional obligation preserves both the patient relationship and ethical standards.",
    },
    {
      id: "ucat-qr3",
      section: "Quantitative Reasoning",
      topic: "Currency / unit conversion",
      difficulty: "beginner",
      question: "£1 = $1.25. How many dollars is £200?",
      options: ["$150", "$200", "$250", "$300"],
      correctIndex: 2,
      explanation: "£200 × 1.25 = $250.",
    },
  ],

  // =========================================================================
  // MCAT
  // =========================================================================
  mcat: [
    {
      id: "mcat-b1",
      section: "Biology",
      topic: "Cell biology",
      difficulty: "beginner",
      question: "Which organelle is the primary site of ATP production in eukaryotic cells?",
      options: ["Nucleus", "Mitochondrion", "Ribosome", "Lysosome"],
      correctIndex: 1,
      explanation: "Mitochondria carry out oxidative phosphorylation, producing the bulk of ATP in eukaryotic cells.",
    },
    {
      id: "mcat-b2",
      section: "Biology",
      topic: "Genetics",
      difficulty: "intermediate",
      question:
        "In a cross between two heterozygous individuals (Aa × Aa), what is the expected phenotypic ratio in the offspring (assuming complete dominance)?",
      options: ["1:1", "3:1", "1:2:1", "9:3:3:1"],
      correctIndex: 1,
      explanation: "Aa × Aa gives genotypes 1 AA : 2 Aa : 1 aa. With complete dominance, phenotype ratio = 3 dominant : 1 recessive.",
    },
    {
      id: "mcat-b3",
      section: "Biology",
      topic: "Physiology",
      difficulty: "intermediate",
      question: "Which hormone lowers blood glucose concentration?",
      options: ["Glucagon", "Insulin", "Cortisol", "Adrenaline"],
      correctIndex: 1,
      explanation: "Insulin promotes glucose uptake into cells, lowering blood glucose. Glucagon, cortisol and adrenaline raise it.",
    },
    {
      id: "mcat-c1",
      section: "Chemistry",
      topic: "Acid-base",
      difficulty: "intermediate",
      question: "What is the pH of a 0.001 M HCl solution?",
      options: ["1", "2", "3", "11"],
      correctIndex: 2,
      explanation: "HCl is a strong acid: [H⁺] = 0.001 = 10⁻³ M. pH = -log(10⁻³) = 3.",
    },
    {
      id: "mcat-c2",
      section: "Chemistry",
      topic: "Stoichiometry",
      difficulty: "exam-level",
      question:
        "How many moles of O₂ are needed to fully combust 2 moles of C₃H₈ (propane)? (Reaction: C₃H₈ + 5O₂ → 3CO₂ + 4H₂O)",
      options: ["5", "8", "10", "15"],
      correctIndex: 2,
      explanation: "1 mol C₃H₈ needs 5 mol O₂, so 2 mol C₃H₈ need 10 mol O₂.",
    },
    {
      id: "mcat-p1",
      section: "Physics",
      topic: "Newton's laws",
      difficulty: "beginner",
      question: "A 2 kg object accelerates at 3 m/s². What net force acts on it?",
      options: ["1.5 N", "5 N", "6 N", "9 N"],
      correctIndex: 2,
      explanation: "F = ma = 2 × 3 = 6 N.",
    },
    {
      id: "mcat-p2",
      section: "Physics",
      topic: "Energy",
      difficulty: "intermediate",
      question: "A 1 kg ball is dropped from rest. Ignoring air resistance, what is its kinetic energy just before hitting the ground after falling 5 m? (g ≈ 10 m/s²)",
      options: ["25 J", "50 J", "100 J", "500 J"],
      correctIndex: 1,
      explanation: "Conservation of energy: KE gained = PE lost = mgh = 1 × 10 × 5 = 50 J.",
    },
    {
      id: "mcat-p3",
      section: "Physics",
      topic: "Electricity",
      difficulty: "exam-level",
      question: "Using Ohm's law, what is the current through a 10 Ω resistor connected across a 12 V battery?",
      options: ["0.83 A", "1.0 A", "1.2 A", "2.0 A"],
      correctIndex: 2,
      explanation: "I = V/R = 12/10 = 1.2 A.",
    },
    {
      id: "mcat-ps1",
      section: "Psychology",
      topic: "Cognitive",
      difficulty: "intermediate",
      question: "The limited-capacity, short-duration memory store that holds about 7±2 items is the:",
      options: ["Sensory memory", "Short-term memory", "Long-term memory", "Procedural memory"],
      correctIndex: 1,
      explanation: "Short-term (working) memory holds a limited number of items (Miller's 7±2) for roughly 15-30 seconds.",
    },
    {
      id: "mcat-ps2",
      section: "Psychology",
      topic: "Social",
      difficulty: "beginner",
      question: "The tendency to attribute one's own actions to external causes but others' actions to internal traits is called:",
      options: ["Confirmation bias", "Fundamental attribution error / actor-observer bias", "Halo effect", "Self-serving bias only"],
      correctIndex: 1,
      explanation: "This is the actor-observer bias, a close relative of the fundamental attribution error.",
    },
    {
      id: "mcat-cars1",
      section: "Critical Analysis",
      topic: "Author's argument",
      difficulty: "intermediate",
      question:
        "Passage: 'Public funding of the arts cannot be justified on purely economic grounds; its real value lies in preserving a shared cultural inheritance.'\n\nThe author's main claim is that:",
      options: [
        "Public arts funding should be abolished",
        "Arts funding is justified by its cultural, not economic, value",
        "The arts have no economic value",
        "Cultural inheritance is unimportant",
      ],
      correctIndex: 1,
      explanation: "The author shifts the justification away from economics toward cultural inheritance — option 2.",
    },
    {
      id: "mcat-cars2",
      section: "Critical Analysis",
      topic: "Assumption",
      difficulty: "exam-level",
      question:
        "Argument: 'Bilingual children score higher on tests of executive function; therefore, bilingualism causes better executive function.'\n\nThe argument's key assumption is that:",
      options: [
        "Executive function cannot improve",
        "No confounding variable (e.g., socio-economic status) explains the difference",
        "All children are bilingual",
        "Bilingual children are smarter overall",
      ],
      correctIndex: 1,
      explanation:
        "The conclusion (causation) requires that no third variable explains the correlation. The argument assumes the relationship is not confounded.",
    },
  ],

  // =========================================================================
  // GERMAN (TestDaF / DSH)
  // =========================================================================
  german: [
    {
      id: "de-g1",
      section: "Grammar",
      topic: "Articles",
      difficulty: "beginner",
      question: "Choose the correct article: '___ Sonne scheint heute den ganzen Tag.'",
      options: ["Der", "Die", "Das", "Den"],
      correctIndex: 1,
      explanation: "'Sonne' is feminine (die Sonne), so the nominative article is 'Die'.",
    },
    {
      id: "de-g2",
      section: "Grammar",
      topic: "Cases",
      difficulty: "intermediate",
      question: "Choose the correct form: 'Ich helfe ___ Mann.'",
      options: ["der", "den", "dem", "des"],
      correctIndex: 2,
      explanation: "'Helfen' takes the dative case. Masculine dative of 'der' is 'dem': 'Ich helfe dem Mann.'",
    },
    {
      id: "de-g3",
      section: "Grammar",
      topic: "Word order",
      difficulty: "intermediate",
      question: "Choose the correct word order: 'Morgen ___ ich ___ Universität.'",
      options: ["gehe / zur", "ich gehe / zur", "gehe / zu der", "gehen / zur"],
      correctIndex: 0,
      explanation:
        "In a main clause with 'Morgen' (adverbial) at the front, the finite verb is second: 'Morgen gehe ich zur Universität.'",
    },
    {
      id: "de-g4",
      section: "Grammar",
      topic: "Past tense",
      difficulty: "exam-level",
      question: "Choose the correct Perfekt form: 'Wir ___ gestern einen Film ___.",
      options: ["haben / gesehen", "sind / gesehen", "haben / sehe", "waren / gesehen"],
      correctIndex: 0,
      explanation: "'Sehen' forms the Perfekt with 'haben' + 'gesehen': 'Wir haben … gesehen.'",
    },
    {
      id: "de-v1",
      section: "Vocabulary",
      topic: "Everyday words",
      difficulty: "beginner",
      question: "What does 'die Universität' mean in English?",
      options: ["The hospital", "The university", "The library", "The office"],
      correctIndex: 1,
      explanation: "'Die Universität' = the university.",
    },
    {
      id: "de-v2",
      section: "Vocabulary",
      topic: "Verbs",
      difficulty: "intermediate",
      question: "Choose the verb that means 'to learn': 'Ich ___ Deutsch.'",
      options: ["lerne", "lehre", "lese", "lebe"],
      correctIndex: 0,
      explanation: "'Lernen' = to learn. 'Lehren' = to teach; 'lesen' = to read; 'leben' = to live.",
    },
    {
      id: "de-v3",
      section: "Vocabulary",
      topic: "Compound nouns",
      difficulty: "exam-level",
      question: "What does the compound 'der Kugelschreiber' literally refer to?",
      options: ["A ball pen", "A pencil", "A piece of chalk", "A typewriter"],
      correctIndex: 0,
      explanation: "'Kugelschreiber' = Kugel (ball) + Schreiber (writer) = ballpoint pen.",
    },
    {
      id: "de-r1",
      section: "Reading",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Text: 'Die Bibliothek ist von Montag bis Freitag von 9 bis 20 Uhr geöffnet.'\nWann schließt die Bibliothek am Freitag?",
      options: ["Um 9 Uhr", "Um 12 Uhr", "Um 18 Uhr", "Um 20 Uhr"],
      correctIndex: 3,
      explanation: "The text says the library is open until 20:00 on weekdays, so it closes at 20:00 on Friday.",
    },
    {
      id: "de-r2",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Text: 'Obwohl das Studium in Deutschland kostenlos ist, müssen die Studierenden ihre Lebenshaltungskosten selbst tragen.'\nWhat can we infer?",
      options: [
        "Studying in Germany is completely free",
        "Tuition is free, but students still pay for living expenses",
        "Students pay high tuition fees",
        "Living costs are covered by the state",
      ],
      correctIndex: 1,
      explanation: "'Obwohl' (although) contrasts free tuition with the fact that students must still cover living costs themselves.",
    },
    {
      id: "de-r3",
      section: "Reading",
      topic: "Vocabulary in context",
      difficulty: "exam-level",
      question:
        "Text: 'Der Professor betonte, dass regelmäßige Teilnahme für das Bestehen der Prüfung unerlässlich ist.'\n'Unerlässlich' most nearly means:",
      options: ["Optional", "Unnecessary", "Indispensable", "Forbidden"],
      correctIndex: 2,
      explanation: "'Unerlässlich' means 'indispensable' or 'absolutely necessary'.",
    },
  ],

  // =========================================================================
  // JAPANESE (JLPT)
  // =========================================================================
  jlpt: [
    {
      id: "jp-g1",
      section: "Grammar",
      topic: "Particles",
      difficulty: "beginner",
      question: "Choose the correct particle: '私は毎日 ___ 行きます。'",
      options: ["が", "へ", "を", "の"],
      correctIndex: 1,
      explanation: "'へ' (or 'に') marks the destination of motion verbs like '行く' (to go).",
    },
    {
      id: "jp-g2",
      section: "Grammar",
      topic: "Verb conjugation",
      difficulty: "intermediate",
      question: "Choose the correct て-form of '食べる' (to eat):",
      options: ["食べって", "食べんで", "食べて", "食べいて"],
      correctIndex: 2,
      explanation: "Ichidan (ru-) verbs form the て-form by dropping 'る' and adding 'て': 食べる → 食べて.",
    },
    {
      id: "jp-g3",
      section: "Grammar",
      topic: "Verb conjugation",
      difficulty: "intermediate",
      question: "Choose the correct て-form of '書く' (to write):",
      options: ["書いて", "書いで", "書って", "書きて"],
      correctIndex: 0,
      explanation: "Godan verbs ending in 'く' change to 'い' + て: 書く → 書いて. (Exceptions like 行く → 行って exist.)",
    },
    {
      id: "jp-g4",
      section: "Grammar",
      topic: "Conditional",
      difficulty: "exam-level",
      question: "Choose the correct conditional form: '雨が ___ 、行きません。'",
      options: ["降れば", "降ると", "降ったら", "降れば / 降ったら both fit"],
      correctIndex: 3,
      explanation:
        "Both '降れば' (ば-form) and '降ったら' (たら-form) can express 'if it rains'; nuance differs. As a generic conditional, both fit.",
    },
    {
      id: "jp-v1",
      section: "Vocabulary",
      topic: "Everyday words",
      difficulty: "beginner",
      question: "What does '大学' (だいがく) mean?",
      options: ["Hospital", "University", "Library", "High school"],
      correctIndex: 1,
      explanation: "大学 (だいがく) = university.",
    },
    {
      id: "jp-v2",
      section: "Vocabulary",
      topic: "Adjectives",
      difficulty: "intermediate",
      question: "Choose the opposite of '高い' (takai — high/expensive):",
      options: ["安い (yasui)", "大きい (ookii)", "新しい (atarashii)", "広い (hiroi)"],
      correctIndex: 0,
      explanation: "'安い' (yasui) means cheap — the opposite of '高い' (expensive).",
    },
    {
      id: "jp-v3",
      section: "Vocabulary",
      topic: "Onomatopoeia",
      difficulty: "exam-level",
      question: "Which onomatopoeia describes heavy, continuous rain?",
      options: ["ぽつぽつ", "ざあざあ", "しんしん", "ころころ"],
      correctIndex: 1,
      explanation: "'ざあざあ' describes the sound of heavy pouring rain.",
    },
    {
      id: "jp-r1",
      section: "Reading",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Text: '図書館は午前9時から午後8時まで開いています。'\nWhen does the library close?",
      options: ["9 am", "8 am", "8 pm", "9 pm"],
      correctIndex: 2,
      explanation: "午後8時 = 8 pm. The library closes at 8 pm.",
    },
    {
      id: "jp-r2",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Text: '日本の電車は時間に正確ですが、朝はとても混み合います。'\nWhat can we infer?",
      options: [
        "Japanese trains are often late",
        "Japanese trains are punctual but crowded in the morning",
        "Japanese trains are rarely crowded",
        "Japanese trains are slow",
      ],
      correctIndex: 1,
      explanation: "The text states trains are on time (正確) but very crowded in the morning (混み合います).",
    },
    {
      id: "jp-r3",
      section: "Reading",
      topic: "Vocabulary in context",
      difficulty: "exam-level",
      question:
        "Text: '彼の発言は文脈を欠いており、誤解を招いた。'\n'誤解を招いた' most nearly means:",
      options: ["Cleared up misunderstanding", "Caused misunderstanding", "Avoided misunderstanding", "Reported misunderstanding"],
      correctIndex: 1,
      explanation: "'誤解を招く' = to invite/cause misunderstanding.",
    },
  ],

  // =========================================================================
  // KOREAN (TOPIK)
  // =========================================================================
  topik: [
    {
      id: "ko-g1",
      section: "Grammar",
      topic: "Particles",
      difficulty: "beginner",
      question: "Choose the correct subject particle: '___ 학교에 갑니다.' (Topic: 'As for me')",
      options: ["이", "은", "를", "에"],
      correctIndex: 1,
      explanation: "'은' is the topic marker used after a consonant-final noun. '는' is used after a vowel. '나는' (as for me) — but '은' fits the choice list.",
    },
    {
      id: "ko-g2",
      section: "Grammar",
      topic: "Verb conjugation",
      difficulty: "intermediate",
      question: "Choose the correct polite present form of '가다' (to go) for 'I go':",
      options: ["갑니다", "갔다", "가겠다", "가요? (question form)"],
      correctIndex: 0,
      explanation: "Formal polite present: 가다 → 갑니다. '갔다' is past; '가겠다' is plain future.",
    },
    {
      id: "ko-g3",
      section: "Grammar",
      topic: "Honorifics",
      difficulty: "exam-level",
      question: "Choose the honorific form of '먹다' (to eat) when referring to an elder:",
      options: ["잡수시다", "주무시다", "계시다", "말씀하시다"],
      correctIndex: 0,
      explanation: "'잡수시다' (or 드시다) is the honorific for 'to eat'. '주무시다' = to sleep; '계시다' = to be (honorific); '말씀하시다' = to speak (honorific).",
    },
    {
      id: "ko-g4",
      section: "Grammar",
      topic: "Connectives",
      difficulty: "intermediate",
      question: "Choose the connective meaning 'because': '비가 와 ___ 못 갔어요.'",
      options: ["서", "지만", "면", "고"],
      correctIndex: 0,
      explanation: "'-서' attaches to the verb stem to give the reason: '비가 와서' (because it rained).",
    },
    {
      id: "ko-v1",
      section: "Vocabulary",
      topic: "Everyday words",
      difficulty: "beginner",
      question: "What does '학교' (hakgyo) mean?",
      options: ["Hospital", "School", "Library", "Office"],
      correctIndex: 1,
      explanation: "'학교' means school.",
    },
    {
      id: "ko-v2",
      section: "Vocabulary",
      topic: "Numbers",
      difficulty: "intermediate",
      question: "Which is the Sino-Korean number '3'?",
      options: ["셋 (set)", "삼 (sam)", "셋 or 삼 both", "사 (sa)"],
      correctIndex: 1,
      explanation: "'삼' (sam) is the Sino-Korean (일, 이, 삼 …) for 3. '셋' (set) is the native Korean 3.",
    },
    {
      id: "ko-v3",
      section: "Vocabulary",
      topic: "Verbs",
      difficulty: "exam-level",
      question: "Choose the verb that means 'to study': '저는 도서관에서 ___.'",
      options: ["공부합니다", "먹습니다", "잡니다", "만납니다"],
      correctIndex: 0,
      explanation: "'공부하다' = to study. '먹다' = eat; '자다' = sleep; '만나다' = meet.",
    },
    {
      id: "ko-r1",
      section: "Reading",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Text: '도서관은 오전 9시부터 오후 10시까지 엽니다.'\nWhen does the library close?",
      options: ["9 am", "10 am", "10 pm", "9 pm"],
      correctIndex: 2,
      explanation: "오후 10시 = 10 pm. The library closes at 10 pm.",
    },
    {
      id: "ko-r2",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Text: '한국 음식은 매운 것이 많지만, 최근에는 맵지 않은 메뉴도 늘어나고 있다.'\nWhat can we infer?",
      options: [
        "All Korean food is very spicy",
        "Korean food is often spicy, but non-spicy options are increasing",
        "Korean food is never spicy",
        "Koreans no longer eat spicy food",
      ],
      correctIndex: 1,
      explanation: "The text says Korean food is often spicy (매운 것이 많다) but non-spicy menus are increasing (맵지 않은 메뉴도 늘어나고 있다).",
    },
    {
      id: "ko-r3",
      section: "Reading",
      topic: "Vocabulary in context",
      difficulty: "exam-level",
      question:
        "Text: '그 계획은 예산 부족으로 결국 무산되었다.'\n'무산되었다' most nearly means:",
      options: ["Was approved", "Was cancelled / fell through", "Was postponed", "Was successful"],
      correctIndex: 1,
      explanation: "'무산되다' means to dissolve, fall through, or be cancelled — usually due to a problem.",
    },
  ],

  // =========================================================================
  // CHINESE (HSK)
  // =========================================================================
  hsk: [
    {
      id: "cn-g1",
      section: "Grammar",
      topic: "Particles",
      difficulty: "beginner",
      question: "Choose the correct particle: '我 ___ 北京人。'",
      options: ["是", "的", "了", "吗"],
      correctIndex: 0,
      explanation: "The structure '我是 + [identity]' uses '是' (to be): 我 是 北京人 = I am a Beijinger.",
    },
    {
      id: "cn-g2",
      section: "Grammar",
      topic: "Aspect marker",
      difficulty: "intermediate",
      question: "Choose the correct sentence using '了' (completed action):",
      options: [
        "我吃了饭。",
        "我饭了吃。",
        "我了吃饭。",
        "我吃吃饭。",
      ],
      correctIndex: 0,
      explanation: "'了' follows the verb to mark completion: 我吃了饭 = I ate (the meal).",
    },
    {
      id: "cn-g3",
      section: "Grammar",
      topic: "Measure words",
      difficulty: "intermediate",
      question: "Choose the correct measure word: '一 ___ 书' (one book)",
      options: ["个", "本", "条", "只"],
      correctIndex: 1,
      explanation: "Books take the measure word '本' (běn): 一本书.",
    },
    {
      id: "cn-g4",
      section: "Grammar",
      topic: "Sentence structure",
      difficulty: "exam-level",
      question: "Choose the correct word order: '我明天 ___ 学校 ___ 去。'",
      options: ["从 / 不", "不 / 从", "都 / 从", "从 / 都"],
      correctIndex: 1,
      explanation:
        "Negative '不' precedes the prepositional phrase '从学校' in Chinese: 我明天不从学校去 (I am not going from school tomorrow).",
    },
    {
      id: "cn-v1",
      section: "Vocabulary",
      topic: "Everyday words",
      difficulty: "beginner",
      question: "What does '学校' (xuéxiào) mean?",
      options: ["Hospital", "School", "Library", "Office"],
      correctIndex: 1,
      explanation: "'学校' = school.",
    },
    {
      id: "cn-v2",
      section: "Vocabulary",
      topic: "Numbers",
      difficulty: "intermediate",
      question: "How do you say '100' in Mandarin?",
      options: ["十 (shí)", "百 (bǎi)", "千 (qiān)", "万 (wàn)"],
      correctIndex: 1,
      explanation: "'百 (bǎi)' = 100. '十' = 10; '千' = 1,000; '万' = 10,000.",
    },
    {
      id: "cn-v3",
      section: "Vocabulary",
      topic: "Verbs",
      difficulty: "exam-level",
      question: "Choose the verb meaning 'to write': '我每天 ___ 日记。'",
      options: ["看", "写", "读", "听"],
      correctIndex: 1,
      explanation: "'写 (xiě)' = to write. '看' = to look/read; '读' = to read aloud; '听' = to listen.",
    },
    {
      id: "cn-r1",
      section: "Reading",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Text: '图书馆每天上午九点开门，晚上十点关门。'\nWhen does the library close?",
      options: ["9 am", "10 am", "10 pm", "9 pm"],
      correctIndex: 2,
      explanation: "晚上十点 = 10 pm. The library closes at 10 pm.",
    },
    {
      id: "cn-r2",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Text: '北京的冬天很冷，但是有暖气，所以室内很暖和。'\nWhat can we infer?",
      options: [
        "Beijing winters are warm",
        "Beijing winters are cold outdoors, but indoor heating keeps rooms warm",
        "Beijing has no heating",
        "Beijing winters are warmer than summers",
      ],
      correctIndex: 1,
      explanation: "The text says winters are cold (很冷) but heating (暖气) makes interiors warm (室内很暖和).",
    },
    {
      id: "cn-r3",
      section: "Reading",
      topic: "Vocabulary in context",
      difficulty: "exam-level",
      question:
        "Text: '他做事马虎，常常因为粗心而出错。'\n'马虎' most nearly means:",
      options: ["Careful", "Careless", "Hardworking", "Brave"],
      correctIndex: 1,
      explanation: "'马虎 (mǎhu)' means careless or sloppy, matching '粗心' (careless) later in the sentence.",
    },
  ],

  // =========================================================================
  // FRENCH (DELF / DALF)
  // =========================================================================
  french: [
    {
      id: "fr-g1",
      section: "Grammar",
      topic: "Articles",
      difficulty: "beginner",
      question: "Choose the correct article: '___ soleil brille aujourd'hui.'",
      options: ["Le", "La", "Une", "Des"],
      correctIndex: 0,
      explanation: "'Soleil' is masculine singular, so the definite article is 'Le': Le soleil.",
    },
    {
      id: "fr-g2",
      section: "Grammar",
      topic: "Conjugation",
      difficulty: "intermediate",
      question: "Choose the correct form of 'aller' (to go): 'Nous ___ au cinéma ce soir.'",
      options: ["va", "allons", "allez", "vont"],
      correctIndex: 1,
      explanation: "Nous + allons (1st-person plural present of aller): Nous allons.",
    },
    {
      id: "fr-g3",
      section: "Grammar",
      topic: "Past tense",
      difficulty: "intermediate",
      question: "Choose the correct passé composé: 'Hier, je ___ au musée.'",
      options: ["suis allé", "suis allée", "ai allé", "suis aller"],
      correctIndex: 0,
      explanation:
        "'Aller' uses 'être' as auxiliary in the passé composé. For a masculine speaker: je suis allé. (Option 1 'suis allée' is the feminine form.)",
    },
    {
      id: "fr-g4",
      section: "Grammar",
      topic: "Subjunctive",
      difficulty: "exam-level",
      question: "Choose the correct subjunctive form: 'Il faut que tu ___ à l'heure.'",
      options: ["es", "sois", "êtes", "seras"],
      correctIndex: 1,
      explanation: "'Il faut que' triggers the subjunctive. 'Être' in the 2nd-person singular subjunctive is 'sois': que tu sois.",
    },
    {
      id: "fr-v1",
      section: "Vocabulary",
      topic: "Everyday words",
      difficulty: "beginner",
      question: "What does 'l'université' mean in English?",
      options: ["The hospital", "The university", "The library", "The office"],
      correctIndex: 1,
      explanation: "'L'université' = the university.",
    },
    {
      id: "fr-v2",
      section: "Vocabulary",
      topic: "Adjectives",
      difficulty: "intermediate",
      question: "Choose the correct feminine form of 'grand' (tall/big):",
      options: ["grand", "grande", "grands", "grandes"],
      correctIndex: 1,
      explanation: "Feminine singular adds 'e': grande.",
    },
    {
      id: "fr-v3",
      section: "Vocabulary",
      topic: "Verbs",
      difficulty: "exam-level",
      question: "Choose the verb meaning 'to study': 'Je ___ pour mon examen.'",
      options: ["étudie", "mange", "dors", "parle"],
      correctIndex: 0,
      explanation: "'Étudier' = to study. 'Manger' = eat; 'dormir' = sleep; 'parler' = speak.",
    },
    {
      id: "fr-r1",
      section: "Reading",
      topic: "Detail",
      difficulty: "beginner",
      question:
        "Texte: 'La bibliothèque est ouverte du lundi au vendredi, de 9h à 20h.'\nÀ quelle heure ferme la bibliothèque le vendredi ?",
      options: ["9h", "12h", "18h", "20h"],
      correctIndex: 3,
      explanation: "Le texte indique 20h comme heure de fermeture en semaine.",
    },
    {
      id: "fr-r2",
      section: "Reading",
      topic: "Inference",
      difficulty: "intermediate",
      question:
        "Texte: 'Bien que les universités françaises soient presque gratuites, le coût de la vie à Paris reste élevé.'\nQue peut-on déduire ?",
      options: [
        "Étudier à Paris est entièrement gratuit",
        "Les frais de scolarité sont faibles, mais la vie à Paris coûte cher",
        "Les universités françaises sont chères",
        "Le coût de la vie à Paris est bas",
      ],
      correctIndex: 1,
      explanation:
        "'Bien que' (although) oppose la gratuité des études au coût de la vie élevé à Paris.",
    },
    {
      id: "fr-r3",
      section: "Reading",
      topic: "Vocabulary in context",
      difficulty: "exam-level",
      question:
        "Texte: 'Son attitude cavalière a vexé plusieurs collègues.'\n'Cavalière' ici signifie :",
      options: ["Polie", "Hautaine / désinvolte", "Timide", "Hésitante"],
      correctIndex: 1,
      explanation: "Dans ce contexte, 'cavalière' désigne une attitude désinvolte ou hautaine, qui manque de respect.",
    },
  ],
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function getExamById(id: string): ExamMeta | undefined {
  return EXAMS.find((e) => e.id === id)
}

export function getQuestionsForExam(examId: string): MockQuestion[] {
  return QUESTION_BANK[examId] ?? []
}

// Filter questions by difficulty (used in the Configure step).
export function filterByDifficulty(
  questions: MockQuestion[],
  level: QuestionDifficulty,
): MockQuestion[] {
  if (level === "exam-level") {
    // Exam-level includes everything (beginner + intermediate + exam-level)
    // so the user gets the full difficulty range.
    return questions
  }
  if (level === "intermediate") {
    return questions.filter((q) => q.difficulty !== "exam-level")
  }
  // beginner → only beginner + a small share of intermediate to fill quota
  return questions.filter((q) => q.difficulty === "beginner")
}

// Time limits in seconds per test-length option.
export const LENGTH_TIME_LIMITS_SECONDS: Record<string, number> = {
  "10": 10 * 60,
  "20": 20 * 60,
  "40": 40 * 60,
  full: 60 * 60,
}

export const LENGTH_QUESTION_COUNTS: Record<string, number> = {
  "10": 10,
  "20": 20,
  "40": 40,
  full: 60,
}

// ---------------------------------------------------------------------------
// Diagnostic exam metadata (General Diagnostic card)
// ---------------------------------------------------------------------------

export const DIAGNOSTIC_EXAM: ExamMeta = {
  id: "diagnostic",
  name: "General Diagnostic",
  category: "English Proficiency",
  icon: "Compass",
  description: "Not sure which exam suits you? Answer a short mixed-diagnostic to gauge your level across skills.",
  sections: ["Vocabulary", "Grammar", "Reading"],
  defaultDurationLabel: "10 min quick check",
}
