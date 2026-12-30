import type { InterviewQuestionSeed } from "./types"

/**
 * Law — 15 questions
 * law-001…law-005 beginner · law-006…law-010 intermediate · law-011…law-015 advanced
 */
export const lawQuestions: InterviewQuestionSeed[] = [
  {
    code: "law-001",
    category: "Law",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Why do you want to study and practise law?",
    description:
      "The motivation question every law interviewer opens with. They want a genuine, specific origin — and a realistic picture of the profession, not a courtroom drama.",
    sampleAnswer:
      "My interest crystallised during a consumer dispute my family went through. A builder delayed our flat by two years, and I watched my father, an educated man, feel powerless against fine print he'd signed without understanding. What changed everything was a lawyer relative reading the same contract and finding the arbitration clause that had trapped us — suddenly the fear was gone, because someone spoke the language of power. That taught me two things I want to build a career on: first, law is not abstract — it decides whether an ordinary family is helpless or protected; second, access to legal literacy is deeply unequal, and I want to be one of the people who closes that gap. I followed the interest: I read constitutional law judgments for pleasure, volunteered with a legal aid clinic during college, and discovered I love the discipline of it — the precision, the burden of constructing an argument where every link must hold. I know the reality is more documents than drama, and honestly, that suits me: the meticulous work is where cases are actually won.",
    keyPoints: [
      "A specific personal origin story",
      "Realistic picture of legal work — not just courtroom drama",
      "Evidence of genuine exploration — reading, volunteering",
      "Skills fit — precision, argument construction",
      "A direction — what you want to do with law",
    ],
    tips: "The family-contract story with the named clause is the level of specificity interviewers remember — have your real version of it, with what you did next.",
  },
  {
    code: "law-002",
    category: "Law",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is the rule of law and why does it matter?",
    description:
      "A foundational jurisprudence question. The interviewer wants the precise principle — everyone subject to known laws applied equally — not a vague appeal to order.",
    sampleAnswer:
      "The rule of law is the principle that law — not the arbitrary will of any person — governs a society: everyone, from a citizen to the prime minister, is subject to the same known, prospective rules, applied by independent courts. Its classic elements: laws must be public and clear, so people can plan their lives without fear of hidden rules; they must apply equally — no one above them and no selective enforcement; they must be stable enough to rely on; and disputes must be resolved by independent courts, not by power. Why it matters: it is the mechanism that converts power into predictability. A business invests because contracts will be enforced regardless of who the counterparty knows; a journalist criticises the government because the law, not the minister's mood, decides consequences; a citizen's home is safe because even the state needs legal cause to enter it. The contrast makes the point: in rule by law, the law is an instrument the powerful wield; in rule of law, it is a cage the powerful inhabit. In India, Articles 14 and 21 embody it — equality before law and a fair procedure before life or liberty is touched. When the rule of law weakens, the first victims are always the powerless — the powerful can buy protection; the poor have only the law.",
    keyPoints: [
      "Definition — law governs, not personal will",
      "Classic elements — public, clear, equal, stable, independent courts",
      "Concrete benefits — investment, speech, property, liberty",
      "Rule of law vs rule by law distinction",
      "Constitutional anchors — Article 14, due process",
    ],
    tips: "The distinction 'rule of law vs rule by law — the powerful wielding the instrument vs inhabiting the cage' is the line that elevates a textbook answer.",
  },
  {
    code: "law-003",
    category: "Law",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is the difference between civil and criminal law?",
    description:
      "A basics check. The interviewer wants the structural distinctions — wronged party, burden of proof, remedies — stated crisply with examples.",
    sampleAnswer:
      "The two differ in who is wronged, who prosecutes, what must be proven, and what follows. Criminal law addresses conduct society itself condemns — murder, theft, fraud — so the state prosecutes, not the victim: the case is State versus the accused. The burden is beyond reasonable doubt — deliberately high, because the state's power to take liberty demands certainty — and the remedy is punishment: imprisonment, fine. Civil law addresses disputes between parties over rights and obligations — contracts, property, family matters, torts: the wronged individual sues, the burden is the balance of probabilities, and the remedy is compensation or an order — damages, injunction, specific performance. Same facts can give both a case: a driver's negligence is a crime (the state prosecutes dangerous driving) and a tort (the victim sues for injuries) — one act, two systems serving different purposes: punishment and repair. A nuance worth naming: the different burdens mean the same act can be proven civilly but not criminally — O.J. Simpson being liable for wrongful death despite acquittal is the classic illustration. The distinction is also increasingly blurred in practice: regulatory offences and victim compensation schemes sit between the poles, but the core architecture — society's condemnation versus the individual's dispute — remains the cleanest way to tell them apart.",
    keyPoints: [
      "Who prosecutes — the state vs the injured party",
      "Burden — beyond reasonable doubt vs balance of probabilities",
      "Remedy — punishment vs compensation or injunction",
      "Same facts, both systems — the negligence example",
      "The burden gap — liable but not guilty (Simpson)",
    ],
    tips: "The Simpson example (acquit criminally, liable civilly on the same facts) instantly proves you understand the burdens, not just the categories.",
  },
  {
    code: "law-004",
    category: "Law",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What skills make a good lawyer?",
    description:
      "A self-awareness question. The interviewer wants a considered list with reasoning — plus evidence you're building those skills yourself.",
    sampleAnswer:
      "I'd group them into four. First, analytical rigour: the ability to read a dense judgment or contract, extract the rule, and see which facts a dispute turns on — the core craft is applying general rules to messy specific facts. Second, communication, in both directions: writing that is precise — a contract or a written submission must anticipate every reading an adversary could give it — and speaking that is clear under pressure, because oral advocacy is thinking visibly, in real time. Third, discipline: law is a profession of deadlines, and the difference between a right and a remedy is often filing on time; organisation is a legal skill, not an admin one. Fourth, judgement and ethics: knowing what argument the law supports is technical; knowing what course serves the client, the court and conscience is professional — the best lawyers I've observed win by being trusted, and trust compounds across a career. Two underrated ones: listening — most of a lawyer's information arrives through hearing, and the client's most important sentence rarely arrives first — and resilience, since you will lose meritorious cases and must be able to lose, learn, and stand up the next morning. My strongest today are analysis and writing; I'm deliberately building the advocacy side through moot court, where the fear of speaking is shrinking each round.",
    keyPoints: [
      "Analysis — rules to facts, the core craft",
      "Communication both ways — precise writing, clear advocacy",
      "Discipline — deadlines decide rights",
      "Judgement and ethics — being trusted compounds",
      "Listening and resilience; plus honest self-assessment",
    ],
    tips: "End with the honest gap ('I'm building advocacy through moots') — candidates who claim all skills sound like they've read a brochure, not practised.",
  },
  {
    code: "law-005",
    category: "Law",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is the difference between the roles of a judge and a lawyer?",
    description:
      "Tests structural understanding of the system. The interviewer wants each role's duty and the crucial idea that the judge's loyalty is to the law while the lawyer's is to the client within the law.",
    sampleAnswer:
      "A lawyer is an advocate: their professional duty is to advance the client's legitimate interests using every legal argument that honestly serves them — even when they personally disagree with the client, and even when the argument helps an unpopular cause. Zealous representation within ethics is the job; the system is built on the belief that truth emerges from opposed advocates testing each other. A judge is an adjudicator: their duty is to the law and to a just outcome between the parties, not to any side. The judge clarifies the law, weighs the arguments the lawyers present, applies the law to the facts found proven, and delivers reasoned decisions. The structural safeguards keep them different: judges don't investigate their own facts or hunt for their own arguments in the common-law tradition — they decide what is presented, which is why advocacy quality matters; and they must give reasons, which subjects their power to appeal and scrutiny. The complementary design is the point: partisan lawyers present the strongest competing cases, and a neutral judge sorts truth from advocacy. Both roles serve justice, but differently: the lawyer serves it through loyalty to the client within the rules, the judge through loyalty to no one. When either role collapses into the other — an advocate judging, or a judge advocating — the system loses the balance that makes its outcomes legitimate.",
    keyPoints: [
      "Lawyer — advocate, duty to client within legal ethics",
      "Judge — adjudicator, duty to law and just outcome",
      "Contradictory advocacy as the truth-finding design",
      "Judges decide what is presented — reasons subject to appeal",
      "Collapse of the roles destroys legitimacy",
    ],
    tips: "The phrase 'truth emerges from opposed advocates' shows you understand the adversary system's logic — the design point interviewers listen for.",
  },
  {
    code: "law-006",
    category: "Law",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How do you approach interpreting an ambiguous statute?",
    description:
      "A statutory-interpretation question testing doctrinal knowledge plus method. The interviewer wants the canons — literal, golden, mischief, purposive — applied in a disciplined order.",
    sampleAnswer:
      "I'd start with the text, because in a democracy the enacted words are the law, not parliament's unspoken intentions. Literal rule first: read the provision in its plain and natural meaning, in context, with defined terms checked against the definitions clause and related provisions read together. If the plain meaning is genuinely clear, interpretation ends there — even if I dislike the result; my policy preferences are not a legitimate interpretive tool. If the words admit two readings, I move through the escalator of secondary rules. Golden rule: if the literal reading produces absurdity or repugnance, modify it minimally to avoid that result. Mischief rule: examine the defect the statute was enacted to remedy — for older statutes especially, asking what gap parliament was filling. Purposive interpretation: for modern, complex legislation — tax codes, environmental regulation — the dominant approach reads the provision within the statute's overall objects, because statutory schemes are too interlocking for word-by-word reading. The Heydon's case framework formalises this: what was the law before, what was the mischief, what remedy did parliament intend. I'd also weigh external aids where legitimate — preamble, objects clause, and for contemporary Indian interpretation, the Constitution's values, since constitutionally compliant readings are preferred. The discipline lies in the order: a judge stretching to purposive interpretation without first finding real ambiguity isn't interpreting — that's legislating from the bench.",
    keyPoints: [
      "Start with the plain text — enacted words are the law",
      "Literal rule in context with defined terms",
      "Golden rule — avoid absurdity with minimal modification",
      "Mischief rule and purposive approach — the defect and the scheme",
      "External aids and constitutional values; order matters",
    ],
    tips: "Naming Heydon's case and the phrase 'interpreting vs legislating from the bench' signals doctrinal grounding — pair with one ambiguous section you've actually worked through.",
  },
  {
    code: "law-007",
    category: "Law",
    difficulty: "intermediate",
    questionType: "technical",
    question: "Discuss a landmark judgment and its impact.",
    description:
      "Tests depth of legal knowledge and the ability to evaluate consequences, not just narrate facts. The interviewer wants one case known well — holding, context, aftermath, and your own assessment.",
    sampleAnswer:
      "I'd choose Kesavananda Bharati v. State of Kerala, 1973 — the case that settled what parliament can and cannot amend in the Constitution. Context: parliament, armed with the 24th Amendment, claimed unlimited power to amend even fundamental rights; earlier rulings (Golak Nath) had alternately blocked and permitted this. In a 13-judge bench — the largest in Indian history — the court produced its doctrine of basic structure: parliament may amend any part of the Constitution, but cannot destroy or abrogate its basic structure — supremacy of the Constitution, separation of powers, judicial review, federalism, the democratic and secular character of the republic. Impact: it redefined Indian constitutionalism in three ways. First, it drew the outer boundary of majoritarian power — even a constitutionally compliant amendment process cannot be used to unmake the constitutional order itself, a crucial safeguard for a young republic that had already seen an Emergency declared two years later. Second, it became the doctrinal shield for democratic stability — the doctrine was invoked to strike down amendments attempting to entrench executive power, and it underpins election and federalism jurisprudence to this day. Third, it exported an idea: courts worldwide — from Bangladesh to Kenya — have borrowed basic-structure review as a model for protecting constitutional democracy. The critique deserves honesty: it vests enormous interpretive power in an unelected court, and scholars still debate its democratic legitimacy. My assessment: an imperfect shield, but considering what the Emergency later attempted, one the republic badly needed — judicial review's finest hour came when it was needed most.",
    keyPoints: [
      "The case, court, year and holding stated precisely",
      "Historical context — the amendment battles",
      "Concrete impacts — three specific consequences",
      "The critique stated fairly, not evaded",
      "Your own reasoned assessment",
    ],
    tips: "Structure as Context → Holding → Impact → Critique → My view; the critique section is what separates a student who memorised from one who thought.",
  },
  {
    code: "law-008",
    category: "Law",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How would you prepare a case for a client where the evidence is weak?",
    description:
      "Tests practical professional judgement: what diligent advocacy looks like when the case is hard — strengthening what exists, managing client expectations honestly, and never fabricating strength.",
    sampleAnswer:
      "First, I'd interrogate the weakness — what exactly is missing? Weak evidence cases usually need either corroboration, credibility, or law, and each has a different work plan. If corroboration is missing, I'd build circumstantial structure: in my moot problem, a dispute with no direct eyewitness was won on a chain of circumstantial evidence — documents, timings, conduct after the event — that made the client's account more probable than the alternative. I'd exhaust discovery properly: interrogatories, document production, summoning records — much 'missing' evidence exists but hasn't been sought, and I'd canvass secondary sources: CCTV retention requests, electronic trails, witnesses who weren't obvious. Second, I'd work the law harder than the facts: weak facts win on procedural points, limitation, burden-of-proof placement, or a favourable standard — making the other side prove something they can't is often the winning play. Third, honest counsel: I'd tell the client plainly — the probability, the costs, and the alternatives — settlement leverage, mediation, or narrowing the claim to its strongest element; overpromising to keep a client is malpractice with a smile. What I'd never do: manufacture confidence I don't have, coach witnesses into falsehood, or pursue hopeless points that burn the client's credibility — and mine — on the ones that matter. A lawyer's first asset is the court's trust; no single case justifies spending it.",
    keyPoints: [
      "Diagnose the weakness type — corroboration, credibility, or law",
      "Exhaust discovery — evidence often exists unrequested",
      "Work the law — procedure, burdens, standards",
      "Honest expectation management — alternatives, settlement",
      "Never fabricate strength — the court's trust is the career asset",
    ],
    tips: "The line 'overpromising to keep a client is malpractice with a smile' plus the circumstantial-chain example shows both ethics and craft in one breath.",
  },
  {
    code: "law-009",
    category: "Law",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How is technology changing the practice of law?",
    description:
      "A field-awareness question. The interviewer wants specific changes — e-discovery, AI research, contracts — plus a clear-eyed view of what must remain human.",
    sampleAnswer:
      "Technology is changing law in two registers: how legal work is done, and what the law must regulate — the second may matter more, but the first is transforming the profession now. E-discovery changed litigation first: terabytes of documents can no longer be reviewed by armies of juniors — machine learning now clusters and ranks documents by responsiveness, compressing months into days. Legal research is unrecognisable: what once took a week in the library is an afternoon of natural-language search across judgments, statutes and commentary — tools that also flag the authorities that cite against you, which was always the hard part. Document work: contract generation, standard due diligence review, and first-pass analysis of data rooms are increasingly automated — which is pushing junior lawyers from reviewing documents toward supervising the machine's review, a different skill. Practice structure itself is shifting: virtual hearings, remote depositions, and litigation-funding marketplaces change costs and access. But the deeper shift is what falls to lawyers to regulate: AI liability, data protection, algorithmic discrimination, crypto, and platform accountability are the growth areas of doctrine — the lawyer who understands both the technology and the law is the scarce profile. What hasn't changed: judgement, negotiation, reading a room, counselling a frightened client, and the credibility that makes a court trust your representations. My working rule: automate the repetitive, master the tools, and spend the liberated hours on the strategic and human work — that's where the profession's value was always concentrated anyway.",
    keyPoints: [
      "E-discovery and ML-assisted review",
      "Research — instant, including adverse-authority flagging",
      "Document automation — juniors supervise rather than review",
      "New doctrinal fields — AI liability, data, platforms",
      "What stays human — judgement, negotiation, trust",
    ],
    tips: "The framing 'juniors move from reviewing documents to supervising the machine's review' shows you've thought about how the work itself changes, not just the tools.",
  },
  {
    code: "law-010",
    category: "Law",
    difficulty: "intermediate",
    questionType: "ethics",
    question: "What would you do if a client lied to you or asked you to lie for them?",
    description:
      "A professional-conduct question. The interviewer wants precise ethics: you cannot present falsehood, you must correct the record, and withdrawal is the endgame — all while respecting confidentiality.",
    sampleAnswer:
      "The rule is absolute on one side and nuanced on the other: I cannot be an instrument of falsehood — but client confidentiality still binds me, so the professional skill is navigating between. If I discover my client has lied to me: first, understand why — clients lie from fear, shame, or strategy, and the response starts with confronting them privately with the facts, explaining the consequence: I can only argue what I can honestly present, so the lie must be corrected or my advice changes. Often the lie is hiding something defensible — the client assumed the truth was fatal when it was merely inconvenient. If the client persists in the falsehood, my duty is to not use it: I cannot elicit false testimony, cannot present documents I know are fabricated, and must correct any falsehood already given to the tribunal — candour to the court outranks duty to the client, which is the load-bearing rule of the whole profession. If the client asks me to lie — to the court, opposing counsel or a third party — the answer is a flat no, explained as protection: my credibility is their asset, and once spent, no lawyer can buy it back for them. The endgame is withdrawal: if representation cannot continue honestly, I return to withdrawal, subject to tribunal permission and without prejudice to the client. The distinction I'd hold clearly: I keep their secrets — I never keep their lies.",
    keyPoints: [
      "Confront privately, understand motive first",
      "Correct falsehood already before the tribunal — candour outranks client",
      "Refuse to elicit or present what you know is false",
      "Withdrawal as the honest endgame",
      "The line: keep secrets, never keep lies",
    ],
    tips: "The closer 'I keep their secrets — I never keep their lies' is the sentence that shows you've internalised professional ethics rather than memorised a rulebook.",
  },
  {
    code: "law-011",
    category: "Law",
    difficulty: "advanced",
    questionType: "ethics",
    question: "How should courts balance individual rights against national security?",
    description:
      "A constitutional tensions question. The interviewer wants structured reasoning with real cases — not a safety-first answer and not a rights-absolutist one.",
    sampleAnswer:
      "I'd start with the structural insight that the framing itself is the danger: 'national security' is the classic justification under which every right-violating regime has operated, so courts can't treat the phrase as a magic wand that dissolves scrutiny. The doctrinal evolution in India makes the point. A.D.M. Jabalpur v. Shivkant Shukla, 1976 — decided during the Emergency — held that during emergency, the right to life and liberty effectively suspended, so no habeas petition lay: the judgment treated the security claim as unreviewable, and it produced illegal detentions with no remedy. It is now overruled and universally condemned — the court itself apologised in Puttaswamy. The modern approach — Puttaswamy on privacy, and the 2015 surveillance judgment — better balances: rights are presumptively protected; the state may restrict them for security, but bears the burden of showing legality, necessity and proportionality — the restriction must have a legal basis, serve a legitimate aim, be the least restrictive means, and offer safeguards like judicial oversight. Procedural review is where the balance lives: warrant requirements, review committees, sunset clauses, disclosure with security-sensitive protections. My own position: national security is real — threats exist, and courts shouldn't blind themselves — but deference must be proportionate to evidence, not to fear. A court that asks 'how do you know?' is not weakening the state; it is keeping the state honest, which is the security of everyone. History's verdict is consistent: the Emergency didn't make India safer — it made Indians unsafe from the state. The balance I'd strike: security measures that survive adversarial scrutiny are stronger for it, and the ones that cannot survive it were probably abuses anyway.",
    keyPoints: [
      "The warning — security claims have historically cloaked abuse",
      "Jabalpur as the cautionary case, Puttaswamy as correction",
      "Proportionality test — legality, necessity, least restrictive means",
      "Procedural safeguards — warrants, oversight, sunset clauses",
      "Deference proportionate to evidence, not fear",
    ],
    tips: "The Jabalpur-to-Puttaswamy arc is the strongest Indian answer structure available — the court's own overruling shows constitutional learning, and interviewers reward it.",
  },
  {
    code: "law-012",
    category: "Law",
    difficulty: "advanced",
    questionType: "ethics",
    question: "Argue both sides of capital punishment.",
    description:
      "A classic law-school debate question testing disciplined argumentation. The interviewer evaluates the structure of your reasoning and your ability to hold two strong cases — before your own position.",
    sampleAnswer:
      "The case for: first, retribution as proportionality — some crimes rupture the moral order so severely that any lesser punishment fails to express society's condemnation; the state's failure to punish proportionally insults victims. Second, deterrence — the empirical claim is contested, but the argument survives weaker than its reputation: some studies suggest each execution deters several murders, and law's signals matter. Third, incapacitation — execution guarantees a murderer never kills again, whether inside prison or after escape or release. Fourth, for a state with limited resources, permanent incapacitation is not irrational. The case against: first, irreversibility — every justice system convicts innocents; exonerations from death row, including through DNA, prove the error rate is not theoretical, and an execution cannot be corrected. Second, the arbitrariness — the death penalty in practice is not reserved for the worst crimes but for the worst lawyers: it correlates with poverty, and discriminatory application undermines any claim to justice. Third, the deterrence evidence — most studies, including a major National Academy of Sciences review, find the deterrent effect unproven; most murders are crimes of passion or desperation, unplanned and undeterrable. Fourth, the brutalisation thesis — state killing may coarsen rather than protect; societies with capital punishment are not safer. Fifth, judicial practice in India — Bachan Singh's rarest-of-rare doctrine was meant to confine it, but subsequent application shows judges disagreeing wildly on what qualifies, and the Law Commission itself recommended abolition for ordinary crimes. My position: against — not because no crime deserves death, but because no institution deserves the irreversible power to decide it; the system that can kill the innocent can never be certain enough, and punishment without the possibility of correction is the one error a civilisation cannot undo.",
    keyPoints: [
      "The case for — retribution, deterrence, incapacitation",
      "The case against — irreversibility, arbitrariness, weak deterrence evidence",
      "Include the specific evidence — exoneration data, NAS review",
      "Doctrine in practice — Bachan Singh, Law Commission",
      "Your position with your actual reasoning",
    ],
    tips: "Spend 80% of the answer on the sides and 20% on your conclusion — the conclusion is easy; the interviewer is measuring whether you can argue the side you don't hold.",
  },
  {
    code: "law-013",
    category: "Law",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How would you reform the justice system to speed up the disposal of cases?",
    description:
      "A legal-policy question testing systemic thinking. The interviewer wants specific, implementable reforms addressing the actual bottlenecks — not 'more judges' as a slogan.",
    sampleAnswer:
      "Delay is a distribution problem: India's roughly five crore pending cases against a fixed judicial capacity — so reform must attack the load, the process, and the capacity together, or any single lever fails. Reduce the inflow first: the biggest source of load is petty cases — traffic violations, minor cheque disputes — so decriminalising minor offences and strengthening pre-litigation alternatives matters most: mandatory mediation stages for commercial and family disputes, with institutional mediation paid for properly, since 'settle outside' without support just becomes a second delay. Gram nyayalayas and lok adalats have shown that simpler forums resolve certain classes in hours. Change the process: case management is the scandal inside the scandal — adjournments granted as a matter of course mean a single witness can stall a trial for years; the reforms are enforceable procedural timelines, cost consequences for frivolous adjournments, and judge-controlled calendars instead of lawyer-controlled ones. The Evidence Act's modernisation — video testimony, electronic evidence rules — would stop trials bleeding months on formalities. Increase capacity strategically: vacancies are the cheapest wins — sanctioned posts unfilled for years are pure negligence; night courts and special commercial divisions use existing infrastructure; and judicial impact assessments, which require every new statute to include its caseload cost, would stop parliament offloading its work onto the courts without funding it. Use technology where it actually moves cases — e-filing, virtual hearings, AI-assisted case-flow triage — but the lesson from pilots is that tech without procedural change just digitises the queue. The honest sequencing: capacity is slow to build, so process reform is where the first two years of gains live.",
    keyPoints: [
      "Diagnose first — load, process, capacity together",
      "Reduce inflow — decriminalisation, mediation, simpler forums",
      "Process discipline — adjournment costs, case management",
      "Capacity — fill vacancies first, judicial impact assessments",
      "Tech digitises the queue unless procedure changes",
    ],
    tips: "The sentence 'tech without procedural change just digitises the queue' shows real policy thinking — pair each reform with the bottleneck it attacks.",
  },
  {
    code: "law-014",
    category: "Law",
    difficulty: "advanced",
    questionType: "technical",
    question: "How should the law address emerging technologies like generative AI?",
    description:
      "A frontier law-and-technology question. The interviewer wants regulatory thinking — risk-based approaches, liability gaps, and the humility of adaptive law — rather than sci-fi speculation.",
    sampleAnswer:
      "The core problem is that our liability and attribution frameworks assume a human author, and generative AI breaks that assumption in at least four places — so I'd design around identifiable gaps rather than sweeping statutes. Liability: when an AI system produces harmful output — a defamatory hallucination, a discriminatory hiring decision — traditional negligence and product liability struggle because no human intended the specific output and the system behaves probabilistically. The workable rule, borrowed from product law: allocate liability to the party best positioned to prevent the harm — deployers for use-context risks, developers for model-level risks — with mandatory disclosure that outputs are AI-generated, so consumers of information can weight it appropriately. Attribution and rights: who owns AI output, and can models be trained on copyrighted work? — the ongoing litigation will likely land on a licensing-plus-exceptions settlement, similar to how radio solved music; my prediction is training-data transparency requirements, since hidden use is what makes the practice feel like theft. Evidence and synthetic media: courts need authentication standards for a world where any image can be fabricated; and election-focused rules on deepfakes should focus on disclosure at the moment of deception, not on banning the technology. Governance approach: the EU's AI Act has the right architecture — risk-tiered, with the strictest duties on high-risk uses — and it's more durable than blanket bans. And through it all: adaptive law, meaning regulatory sandboxes and periodic review clauses, because any rule written about today's models will be obsolete in a decade. The principle I'd hold: regulate uses and harms, not the mathematics.",
    keyPoints: [
      "The core problem — frameworks assume human authorship",
      "Liability — allocate to the best-placed preventer; disclosure duties",
      "IP — training transparency, likely licensing settlement",
      "Evidence/deepfakes — disclosure at the moment of deception",
      "Risk-tiered regulation and adaptive law — uses, not mathematics",
    ],
    tips: "The phrase 'regulate uses and harms, not the mathematics' shows regulatory instinct; the 'radio solved music' analogy signals you understand how law actually adapts.",
  },
  {
    code: "law-015",
    category: "Law",
    difficulty: "advanced",
    questionType: "technical",
    question: "Discuss judicial activism versus judicial restraint.",
    description:
      "A constitutional theory question. The interviewer wants both positions argued at full strength with cases, a working position, and — the strong move — the insight that the debate is really about institutional trust.",
    sampleAnswer:
      "The case for restraint: in a democracy, unelected judges invalidating the choices of elected branches is counter-majoritarian — legitimacy rests on deference to the constitutional text and precedent, leaving change to parliament; judicial restraint keeps the court inside its lane, and expansive rulings on contested social questions risk the court becoming what it must never be — another political actor. The case for activism: courts exist precisely because the political process fails — majorities systematically under-protect minorities, executives overreach, and parliament can be captured; a court that defers in the name of restraint abdicates its checking function. India's history: PIL and the expansive reading of Article 21 — the right to life read to include livelihood, environment, education, health — delivered protections parliament had neglected for decades to people with no other route to justice; S.P. Gupta and the Bhagwati era opened standing to the marginalised. But the same tools produced overreach: courts running infrastructure projects, monitoring cricket boards, entertaining policy PILs that become governance by bench — what critics call the 'jurisprudence of the lounge'. My working position — the distinction that resolves most cases: courts should be activist about process and restraint about policy. Activist in enforcing accountability: hearing affected parties, requiring reasons, reviewing arbitrariness, protecting rights even against popular will — this is the job description. Restrained in choosing outcomes: not substituting its economic or social judgement for the elected branch's on genuinely contestable policy. The deeper truth of the debate: the label matters less than the trigger — restraint erodes legitimacy when the court ignores real injustice, and activism erodes it when the court becomes a roving second parliament. The variable the debate is really about is institutional trust, and both wings have spent it in different decades. The disciplined question for any judgment: is the court correcting a failure of the political process, or replacing it?",
    keyPoints: [
      "Restraint's case — counter-majoritarian legitimacy",
      "Activism's case — courts exist because process fails",
      "Indian evidence both ways — Article 21 expansion vs lounge jurisprudence",
      "My line — activist on process, restrained on policy",
      "The trust variable and the test question",
    ],
    tips: "The distinction 'activist about process, restrained about policy' plus the closing test question gives the interviewer a takeaway — that's what distinguishes a jurist from a debater.",
  },
]
