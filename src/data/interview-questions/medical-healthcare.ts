import type { InterviewQuestionSeed } from "./types"

/**
 * Medical & Healthcare — 15 questions
 * med-001…med-005 beginner · med-006…med-010 intermediate · med-011…med-015 advanced
 */
export const medicalHealthcareQuestions: InterviewQuestionSeed[] = [
  {
    code: "med-001",
    category: "Medical & Healthcare",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Why do you want to become a doctor / healthcare professional?",
    description:
      "The most important motivation question in medical admissions and hospital interviews. The interviewer wants an authentic, personal origin story — not a textbook answer about 'helping people'.",
    sampleAnswer:
      "My grandmother managed diabetes for most of her life, and I grew up accompanying her to clinic visits in a small town. I watched how a good doctor changed not just her prescriptions but her understanding of her own condition — she began walking daily and managing her diet herself. That experience showed me medicine is equal parts science and trust. I chose biology and volunteered at a local health camp during school, where I assisted with registration and saw how much organised care matters when resources are thin. Medicine is the only field I've found that combines intellectual rigour with that kind of direct human impact, and I want to be part of the team that earns a patient's trust the way that doctor earned my grandmother's.",
    keyPoints: [
      "A genuine personal story — origin of the decision",
      "Show realistic understanding of the profession, not glamour",
      "Evidence of exploration — volunteering, shadowing, reading",
      "Connect science interest with human impact",
      "Avoid clichés like 'I want to help people' without a story",
    ],
    tips: "Admissions interviewers hear 'helping people' a hundred times a day — a specific, personal memory is what they remember.",
  },
  {
    code: "med-002",
    category: "Medical & Healthcare",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What do you think are the most important qualities of a good doctor?",
    description:
      "Tests whether you understand the profession beyond academics — the interviewer is looking for a balanced view of competence, communication and ethics.",
    sampleAnswer:
      "I'd rank three qualities above all. First, clinical competence — a caring doctor who misdiagnoses is still dangerous, so continuous learning is non-negotiable. Second, communication: a doctor who cannot explain a condition in the patient's language loses the patient's trust, and studies repeatedly link communication quality to adherence and outcomes. Third, humility — medicine is a team sport; nurses, technicians and pharmacists often catch what doctors miss, and the best doctors I've observed listen to them. Underneath these sits integrity: doing the right thing for the patient even when nobody is watching, and admitting error openly. Skills get you into medicine, but these qualities determine whether patients actually get better.",
    keyPoints: [
      "Competence and lifelong learning first — patient safety depends on it",
      "Communication and its link to patient outcomes",
      "Teamwork and humility — respect for nurses and colleagues",
      "Ethics and integrity as the foundation",
      "Balance — don't list only 'soft' or only 'technical' qualities",
    ],
    tips: "Anchor each quality with a reason or example — a list without justification sounds memorised.",
  },
  {
    code: "med-003",
    category: "Medical & Healthcare",
    difficulty: "beginner",
    questionType: "technical",
    question: "Explain the difference between a diagnosis and a prognosis.",
    description:
      "A foundational concept check. The interviewer verifies you understand basic clinical vocabulary and can explain it in plain, patient-friendly language.",
    sampleAnswer:
      "A diagnosis identifies the condition a patient currently has — the 'what is it'. It comes from history, examination and investigations: for example, concluding that a patient with breathlessness and ankle swelling has heart failure. A prognosis is the forecast of how that condition will develop over time — the 'what happens next': expected course, complications, survival likelihood, and response to treatment. The same diagnosis can carry very different prognoses depending on stage, age and comorbidities. In practice they work together: an accurate diagnosis is what makes a prognosis meaningful, and both must be communicated honestly — a patient deserves to know both what they have and what to expect, in words they understand.",
    keyPoints: [
      "Diagnosis = identifying the present condition",
      "Prognosis = forecasting the future course",
      "How each is established — history, exam, investigations",
      "They interact: accurate diagnosis makes prognosis reliable",
      "Both must be communicated to the patient honestly",
    ],
    tips: "Interviewers love candidates who can explain medical terms in simple language — practise one-line plain definitions.",
  },
  {
    code: "med-004",
    category: "Medical & Healthcare",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What is the role of empathy in patient care?",
    description:
      "The interviewer distinguishes between sympathy (feeling for) and empathy (understanding with), and checks whether you see empathy as a clinical skill with measurable effects.",
    sampleAnswer:
      "Empathy in patient care means understanding what the patient is experiencing from their perspective and letting that understanding shape how you communicate the science. It's not the same as sympathy — I don't need to feel a patient's grief to respect it. Its role is practical: a patient who feels heard shares their actual history, including the details they're embarrassed about, which directly improves diagnostic accuracy. Empathy also improves adherence — patients follow plans from doctors they trust. When I volunteered at a health camp, I noticed patients who were greeted by name and told what to expect tolerated procedures far more calmly. Empathy is a clinical skill with measurable outcomes, not decoration — but it must be paired with competence, because kindness without skill cannot cure.",
    keyPoints: [
      "Define empathy precisely — not the same as sympathy",
      "Link it to clinical outcomes: history quality, adherence",
      "A concrete example of observing its effect",
      "Acknowledge limits — empathy must work with competence",
      "Mention doctor's wellbeing / sustainable compassion",
    ],
    tips: "Saying 'empathy without competence is dangerous, competence without empathy is incomplete' shows balanced thinking.",
  },
  {
    code: "med-005",
    category: "Medical & Healthcare",
    difficulty: "beginner",
    questionType: "motivation",
    question: "How do you stay updated with medical knowledge?",
    description:
      "Medicine changes faster than textbooks. The interviewer checks whether you already live the habit of continuous learning — and have concrete sources, not vague intentions.",
    sampleAnswer:
      "I treat staying current as a routine, not an intention. I follow the New England Journal of Medicine's weekly summaries and read case discussions, which teach pattern recognition better than theory alone. I subscribe to a couple of evidence-based medicine channels and newsletters that condense new guidelines, and I've started maintaining a small logbook: whenever I encounter a condition in volunteering or study, I read the latest guideline on it — the way tuberculosis and hypertension guidance has evolved shows why that habit matters. I also discuss interesting cases with peers, because explaining something exposes exactly what I don't know. My rule is simple: no week without at least one deliberate update.",
    keyPoints: [
      "Name concrete, credible sources — journals, guidelines, newsletters",
      "Show a routine or system, not random reading",
      "Evidence-based approach — prefer guidelines over opinion",
      "Learning by teaching / discussing with peers",
      "Show awareness that medical knowledge has a short shelf life",
    ],
    tips: "Mentioning a specific recent change (new guideline, vaccine update) proves you actually read — have one ready.",
  },
  {
    code: "med-006",
    category: "Medical & Healthcare",
    difficulty: "intermediate",
    questionType: "ethics",
    question: "How would you handle a patient who refuses treatment?",
    description:
      "A capacity-and-autonomy question. The interviewer tests whether you respect patient autonomy while ensuring the refusal is genuinely informed — and know the exceptions.",
    sampleAnswer:
      "My first step would be to understand why the patient is refusing — fear of pain, cost, distrust, previous bad experience, or a belief system. Refusals are often information problems in disguise. I would explain the condition, the proposed treatment, the consequences of refusing, and the alternatives in plain language, then check their understanding by asking them to tell me the plan back. If the patient has capacity, is informed, and the refusal doesn't endanger others, their decision must be respected — autonomy is a core principle of medical ethics. I would document the discussion, keep the door open for them to return, and involve family only with the patient's consent. If I doubted their capacity — confusion, severe depression, or a minor — I would escalate to a senior for a formal capacity assessment before proceeding.",
    keyPoints: [
      "Explore the reasons behind refusal first",
      "Ensure informed refusal — explain, check understanding",
      "Respect autonomy for patients with capacity",
      "Recognise exceptions — capacity doubt, minors, public-health risk",
      "Document the discussion and keep the door open",
    ],
    tips: "The four ethics pillars — autonomy, beneficence, non-maleficence, justice — structure answers to almost every medical ethics question.",
  },
  {
    code: "med-007",
    category: "Medical & Healthcare",
    difficulty: "intermediate",
    questionType: "ethics",
    question: "A patient's family asks you to hide a terminal diagnosis from the patient. What do you do?",
    description:
      "A classic autonomy-versus-family question in most medical traditions. The interviewer tests whether you can navigate between family pressure, legal duty and the patient's right to know.",
    sampleAnswer:
      "I would first acknowledge the family's fear — they're usually trying to protect a loved one from despair, and lecturing them creates conflict. Then I'd ask what they're afraid will happen, and explain what the patient legally and ethically has a right to know. In most jurisdictions, an adult with capacity has the right to their diagnosis, and concealing it undermines trust and the patient's ability to make decisions about their remaining time. I'd also ask the patient directly, at an appropriate moment, how much they wish to know — some genuinely prefer that family handle the details, and that preference deserves respect. My aim would be a middle path: facilitate a family meeting, correct misinformation about 'hope', and agree on how truth will be shared. If conflict persisted, I'd involve a senior colleague and the hospital's ethics support.",
    keyPoints: [
      "Empathise with the family's protective motive first",
      "Patient autonomy — an adult with capacity has the right to know",
      "Ask the patient how much they want to know",
      "Facilitate a family meeting — seek a collaborative path",
      "Escalate to seniors / ethics committee when stuck",
    ],
    tips: "Never say 'I would just tell the patient immediately' or 'I would obey the family' — both extremes lose marks; the scored answer manages the process.",
  },
  {
    code: "med-008",
    category: "Medical & Healthcare",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Describe how you would break bad news to a patient.",
    description:
      "Tests structured communication under emotional pressure. The interviewer wants a recognised protocol (like SPIKES), adapted to the patient in front of you.",
    sampleAnswer:
      "I'd follow the SPIKES protocol, adapted to the person. Setting: a private room, sitting at eye level, phone handed over, enough time — and a support person if the patient wishes. Perception: I'd ask what the patient already understands about their condition, because their framework shapes how news lands. Invitation: I'd ask how much detail they want. Knowledge: I'd give the news in small chunks, avoiding jargon — a warning shot like 'I'm afraid the results are serious' prepares the mind. Emotions: I'd pause and let silence do its work, acknowledging what they express instead of rushing to reassurance. Strategy and summary: we'd agree on the next steps and a follow-up plan, so the patient leaves with a path rather than a void. The principle underlying all of it: the news is mine to deliver, but the meaning belongs to the patient.",
    keyPoints: [
      "Name a protocol — SPIKES or similar",
      "Setting — privacy, time, support person present",
      "Elicit the patient's understanding first",
      "Deliver in small chunks with warning shots; no jargon",
      "Handle emotion with pauses, then plan next steps together",
    ],
    tips: "In role-plays, candidates fail on pauses more than words — rushing past the patient's silence is the most common error.",
  },
  {
    code: "med-009",
    category: "Medical & Healthcare",
    difficulty: "intermediate",
    questionType: "ethics",
    question: "How would you handle a medical error made by a senior colleague?",
    description:
      "Tests the balance between hierarchy, patient safety and professional duty. The interviewer looks for respect for seniors combined with uncompromising priority on the patient.",
    sampleAnswer:
      "Patient safety comes first, hierarchy second — but how I raise it matters. If I noticed a senior colleague's error, for example a tenfold drug dose, I would address it immediately but privately and respectfully: 'Sir, I may be wrong, but could we re-check this order?' Framing it as seeking clarification rather than accusation protects both the patient and the relationship. If the error was already administered and the senior dismissed my concern, my duty escalates: I'd inform the consultant on call or the designated safety officer, because after the first moment the question is no longer about collegiality but about an ongoing risk to a patient. Afterwards, I'd support honest documentation and a no-blame reporting culture — systems that punish error drive it underground, and hidden errors kill.",
    keyPoints: [
      "Patient safety outranks hierarchy — state it clearly",
      "Raise concern privately and respectfully at first",
      "Frame as question or clarification, not accusation",
      "Escalate formally if dismissed — duty to protect",
      "Support a no-blame reporting and learning culture",
    ],
    tips: "The phrase 'I may be wrong, but could we re-check' is the classic scored line — it shows courage wrapped in humility.",
  },
  {
    code: "med-010",
    category: "Medical & Healthcare",
    difficulty: "intermediate",
    questionType: "situational",
    question: "What would you do if you disagreed with a senior doctor's treatment plan?",
    description:
      "Similar to the error question but about judgement calls rather than clear mistakes. The interviewer tests how you disagree professionally and where the line of escalation lies.",
    sampleAnswer:
      "First I'd interrogate my own reasoning — a junior disagreeing with an experienced clinician should begin by asking what they're seeing that I'm not, and I'd re-read the guidelines and the patient's record. If my concern persisted — say, a contraindicated drug or a missed diagnosis — I'd raise it as a question, at a suitable moment, with the reasoning visible: 'I noticed the patient's potassium is on the higher side; could you help me understand why we're still continuing this medication?' Most experienced doctors respond well to clinically-reasoned questions. If I believed the patient faced real harm and dialogue failed, I would escalate through the proper chain — consultant on call, or the hospital's medical administration. Disagreeing loudly in front of the patient is my last resort — it damages trust — but staying silent about harm is not an option.",
    keyPoints: [
      "Question your own reasoning first — humility",
      "Raise concerns privately and as questions",
      "Present clinical evidence, not opinion",
      "Escalate through the proper chain if patient harm is real",
      "Avoid undermining a colleague in front of the patient",
    ],
    tips: "Show you understand the difference between a genuine safety concern and a preference — escalate the former, accept the latter.",
  },
  {
    code: "med-011",
    category: "Medical & Healthcare",
    difficulty: "advanced",
    questionType: "ethics",
    question: "How would you manage a situation where hospital resources are limited and two patients need urgent care?",
    description:
      "A triage and distributive-justice question. The interviewer tests whether you can allocate scarce resources by clinical need and expected benefit rather than emotion or personal bias.",
    sampleAnswer:
      "This is the hardest part of medicine — triage. I'd follow the principle of allocating resources where they produce the greatest clinical benefit, using an objective triage framework rather than deciding by who arrived first, who is loudest, or who I feel for. Practically: rapid assessment of both patients — severity, urgency, and probability of benefit from the intervention. If one is salvageable with immediate intervention and the other is not, the resource goes to the salvageable patient, however emotionally hard that is. If both have similar probability of benefit, then a first-come or lottery-based approach is the fairest tiebreaker — criteria must be blind to wealth, status and my personal feelings. I would document the reasoning transparently, involve a senior or a second triage officer where time allows, and communicate honestly with families. What I would never do is let the squeaky wheel or the VIP decide.",
    keyPoints: [
      "Objective triage framework — need, urgency, probability of benefit",
      "Fairness — criteria blind to wealth, status, personal sympathy",
      "Transparent, documented reasoning",
      "Involve seniors or second opinions where time permits",
      "Honest communication with families of both patients",
    ],
    tips: "The trap answer is emotional heroics ('I would save whoever I could reach first') — scored answers apply a framework, not adrenaline.",
  },
  {
    code: "med-012",
    category: "Medical & Healthcare",
    difficulty: "advanced",
    questionType: "ethics",
    question: "Discuss the ethical considerations around end-of-life care and euthanasia.",
    description:
      "A genuinely contested question. The interviewer does not want your conclusion so much as the quality of your reasoning — arguing with both autonomy and sanctity of life visible.",
    sampleAnswer:
      "The euthanasia debate sits on a genuine collision of principles. Autonomy says a competent adult with unbearable, irreversible suffering has the right to decide the manner and timing of their death — we accept refusal of life-sustaining treatment, and some argue active assistance differs only in form. The sanctity-of-life position responds that legalising intentional killing, even with consent, risks eroding the trust that protects the vulnerable — elderly patients who feel like burdens, or those pressured subtly by family finances. Then there's the slippery-slope evidence from jurisdictions with assisted-dying laws, where safeguards have gradually widened. My own position is cautious: I support excellent palliative care as the priority — most requests for death abate when pain and depression are properly treated — and I believe any assisted-dying framework, where legal, needs rigorous safeguards: confirmed capacity, multiple independent assessments, and waiting periods. As a doctor I would follow the law of my jurisdiction, and my conscience keeps me humble about imposing certainty on either side.",
    keyPoints: [
      "State the collision honestly — autonomy vs sanctity of life",
      "Present the strongest version of BOTH sides",
      "Note real-world evidence — jurisdictions with assisted dying",
      "Prioritise palliative care and treatable causes of the request",
      "Personal position with humility — law, conscience, safeguards",
    ],
    tips: "Interviewers penalise dogmatism in either direction — say 'I can see both arguments, and here is my careful position'.",
  },
  {
    code: "med-013",
    category: "Medical & Healthcare",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How should a healthcare system balance individual patient needs against public health goals?",
    description:
      "A health-policy question testing systems thinking. The interviewer wants you to see both the clinic and the population — resource allocation, prevention vs treatment, and equity.",
    sampleAnswer:
      "Clinical medicine optimises for the patient in front of you; public health must optimise for the population — and the tension is permanent. During COVID-19, we saw it vividly: individual patients needed hospital beds and oxygen, while population-level vaccination and isolation decided how many would need them. A sound system handles the tension at three levels. First, a protected floor for individual care — emergency and essential services must never be fully sacrificed to campaigns, because public trust collapses when individuals cannot get care. Second, prevention given its true priority: vaccination, sanitation and screening are the highest-return interventions we have, yet chronically under-funded because their successes are invisible. Third, transparent, consistent rules for scarcity — triage protocols published in advance, not improvised in crisis. And always the equity lens: a programme that improves averages while leaving the poorest behind has failed both ethics and epidemiology, because disease always finds the underserved next.",
    keyPoints: [
      "Name the structural tension — individual vs population",
      "Real example (pandemic triage, vaccine allocation)",
      "Protect essential individual care as a floor",
      "Prevention deserves priority — highest return, invisible success",
      "Equity as both ethical and epidemiological necessity",
    ],
    tips: "Use a layered answer (what/why/example/what you'd change) — policy questions reward structure.",
  },
  {
    code: "med-014",
    category: "Medical & Healthcare",
    difficulty: "advanced",
    questionType: "ethics",
    question: "You suspect a colleague is practising while impaired. What do you do?",
    description:
      "A professionalism and patient-safety question with real personal cost. The interviewer tests whether you'd act despite discomfort, and through the correct channels.",
    sampleAnswer:
      "This is emotionally harder than an error question because I may be ending someone's career — but patient safety has no exception clause. If I suspected a colleague was impaired by alcohol or drugs, I would not confront them mid-shift; I'd first ensure the immediate situation is safe: if they were about to administer care, I'd intervene then and there, ask them to step aside, and cover the patient. Then I would report to the senior on duty and the hospital's designated authority the same day, factually and without diagnosis — what I observed, when, and why it worried me. I would not gossip or discuss it with peers. Hospitals have physician-health programmes precisely for this — the aim is treatment and patient protection, not punishment. What I would never do is look away, because 'I suspected something' in the record after a patient is harmed is the worst sentence in medicine.",
    keyPoints: [
      "Immediate safety first — remove them from patient care now",
      "Report factually to the designated authority the same day",
      "Describe observations, not diagnoses",
      "Support treatment-oriented physician-health programmes",
      "Never ignore or gossip — both endanger patients",
    ],
    tips: "The line 'I would rather lose a friendship than a patient' captures the scored stance — say it in your own words.",
  },
  {
    code: "med-015",
    category: "Medical & Healthcare",
    difficulty: "advanced",
    questionType: "situational",
    question: "How would you handle a patient who cannot afford the treatment you have prescribed?",
    description:
      "Tests the social conscience of medicine: the interviewer wants practical resourcefulness, not just sympathy — generics, schemes, and honest conversations about trade-offs.",
    sampleAnswer:
      "First, I'd revisit the prescription itself: is there an equally effective, cheaper alternative — a generic, an older drug, outpatient management instead of admission? Therapeutic equivalence with cost awareness is a clinical skill, not a compromise. Second, I'd look for support that already exists: government schemes, hospital welfare funds, drug banks, NGO programmes — and ask a medical social worker to walk the patient through eligibility, because a patient drowning in stress cannot navigate paperwork. Third, honesty about trade-offs: if two options have genuinely different outcomes, the patient deserves to know what the money is buying, and to choose. When I volunteered at a health camp, a social worker's ten-minute conversation with a family about a subsidised insurance scheme changed their entire treatment course. And if none of it closes the gap, I'd escalate to the treating consultant about staged treatment or prioritising the highest-impact elements — an affordable plan the patient completes beats a perfect plan they abandon.",
    keyPoints: [
      "Re-examine the prescription — generics, older drugs, outpatient care",
      "Mobilise existing support — schemes, social workers, welfare funds",
      "Honest cost-benefit discussion with the patient",
      "Staged or prioritised treatment when full care is unaffordable",
      "Affordable-and-completed beats perfect-but-abandoned",
    ],
    tips: "Social determinants are increasingly examined — knowing that a medical social worker exists in most hospitals shows real system awareness.",
  },
]
