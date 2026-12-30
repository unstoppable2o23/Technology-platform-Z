import type { InterviewQuestionSeed } from "./types"

/**
 * General HR — 15 questions
 * hr-001…hr-005 beginner · hr-006…hr-010 intermediate · hr-011…hr-015 advanced
 */
export const generalHrQuestions: InterviewQuestionSeed[] = [
  {
    code: "hr-001",
    category: "General HR",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Tell me about yourself.",
    description:
      "The classic opener. The interviewer wants a concise, relevant summary of who you are professionally — not a recital of your CV or your life story.",
    sampleAnswer:
      "I'm a final-year B.Tech Computer Science student with a strong interest in building web applications. I maintained a CGPA of 8.4 while leading the college coding club, where I organised three hackathons. Last summer I interned at a fintech startup, where I built a dashboard feature used by around 2,000 customers and learned to work in an agile team. Outside academics, I contribute to open-source projects, which taught me to read other people's code and collaborate remotely. I'm now looking for a software engineering role where I can strengthen my backend skills and work on products with real users.",
    keyPoints: [
      "Present tense identity — education and field in one line",
      "Two or three concrete achievements with numbers",
      "Skills relevant to the role you are applying for",
      "A short bridge to why you are here (this role/company)",
      "Keep it to 60–90 seconds",
    ],
    tips: "Structure it as Present → Past → Future: what you do now, what you have achieved, where you want to go next.",
  },
  {
    code: "hr-002",
    category: "General HR",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What are your strengths and weaknesses?",
    description:
      "The interviewer checks self-awareness and honesty. They want evidence for strengths and a genuine, actively-improving weakness — not a humble-brag.",
    sampleAnswer:
      "My biggest strength is structured problem-solving: I break large tasks into smaller pieces and track them to completion, which helped me deliver my final-year project two weeks early. I'm also a patient communicator — as coding club lead I often explained tough concepts to juniors. My main weakness is that I used to over-check my work, which slowed me down on deadlines. I've addressed it by setting time-boxes for review and creating a personal checklist of the mistakes I commonly make, which has cut my rework significantly. I still review carefully, but now I review smartly.",
    keyPoints: [
      "One or two strengths with a real example each",
      "Strengths must map to the job requirements",
      "A genuine weakness — not 'I work too hard'",
      "Show the concrete action you are taking to improve",
      "End on progress, not on the flaw",
    ],
    tips: "Pick a weakness that is real but not fatal for the role: an accountant should not say 'I'm bad with numbers'.",
  },
  {
    code: "hr-003",
    category: "General HR",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Why do you want to work with our company?",
    description:
      "The interviewer tests whether you researched the company or are mass-applying. Specific knowledge of their product, values or market separates serious candidates.",
    sampleAnswer:
      "I've followed your company since you launched your rural payments product — it solves a real problem I saw growing up in a small town. I read your engineering blog regularly, especially the post on how you scaled your API to handle festival-season traffic, and that's exactly the kind of distributed-systems challenge I want to learn from. Your investment in mentoring junior engineers also stood out in the interviewers' profiles I looked up. I want to build products used at scale, and this is the best place for me to do that while growing under experienced engineers.",
    keyPoints: [
      "Reference something specific — product, blog post, news, values",
      "Connect that specificity to your own goals",
      "Explain what you can contribute, not just what you'll take",
      "Avoid generic praise like 'great culture and brand name'",
      "Keep it genuine — interviewers detect flattery",
    ],
    tips: "Spend 15 minutes on the company website, blog and news before any interview; one specific detail beats ten generic compliments.",
  },
  {
    code: "hr-004",
    category: "General HR",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Where do you see yourself in five years?",
    description:
      "The interviewer checks ambition, realism and whether your trajectory fits the path this role offers. They're wary of both 'I want your job' and 'I haven't thought about it'.",
    sampleAnswer:
      "In five years I see myself as a senior developer who owns significant modules end-to-end. In my first two years I want to master the stack and earn the team's trust on small features; by year three or four I'd like to mentor juniors the way I did as coding club president, and take ownership of design decisions for at least one major component. If the opportunity arises, I'd like to explore a technical lead role. What matters most is that I'm growing technically every year — that trajectory matters more to me than the exact title.",
    keyPoints: [
      "Show a realistic growth path in this company/field",
      "Ambition without threatening the interviewer",
      "Connect to skills you'll build, not just titles and salary",
      "Show commitment — employers invest in people who stay and grow",
      "Remain flexible about the exact destination",
    ],
    tips: "Answer in stages (2 years, 5 years) — it shows you've actually thought about the journey.",
  },
  {
    code: "hr-005",
    category: "General HR",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Why should we hire you?",
    description:
      "Your closing pitch. The interviewer wants a direct match between your top qualifications and the role's core requirements — confidence backed by evidence.",
    sampleAnswer:
      "Three reasons. First, I can contribute from day one: I've already built production-style applications with the same stack this role uses — React, Node and PostgreSQL — including a dashboard used by 2,000 users during my internship. Second, I finish what I start: I've balanced an 8.4 CGPA with leading a 40-member coding club, so I bring both technical ability and dependability. Third, I'm genuinely hungry to learn — every project I've taken on was chosen to stretch a skill I didn't have. You need someone who ships reliably and grows fast; that's exactly the combination I'm offering.",
    keyPoints: [
      "Directly map your top 2-3 qualifications to the role's needs",
      "Back every claim with a number or example",
      "Show attitude — reliability, hunger to learn, ownership",
      "Confident tone without arrogance",
      "Close with a clear one-line summary of your fit",
    ],
    tips: "Re-read the job description before the interview and mirror its top three requirements in your answer.",
  },
  {
    code: "hr-006",
    category: "General HR",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Describe a challenging situation you faced and how you handled it.",
    description:
      "A classic behavioural question scored with the STAR method. The interviewer evaluates problem-solving under real pressure, and whether you own your part in difficulties.",
    sampleAnswer:
      "During my internship, our team discovered a data-loss bug three days before a client demo. As the situation: the bug was in a migration script I had partly written, and the demo depended on the migrated data. My task was to fix it without delaying the demo. I first wrote a script to quantify how many records were affected — about 8%. Then I paired with a senior engineer to design a recovery plan from our nightly backups, divided the verification work with a teammate, and communicated an honest status update to my manager every four hours. We recovered all records with a day to spare, and the demo went ahead. I added automated migration tests afterward so the class of bug couldn't recur.",
    keyPoints: [
      "Follow STAR — Situation, Task, Action, Result",
      "Choose a real challenge where the stakes were high",
      "Describe YOUR actions, not just the team's",
      "Show structured thinking under pressure",
      "End with the result and what you changed afterward",
    ],
    tips: "Spend most of the answer on Action — interviewers learn most from what you personally did.",
  },
  {
    code: "hr-007",
    category: "General HR",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Tell me about a time you worked in a team.",
    description:
      "The interviewer assesses collaboration: how you divide work, handle disagreement, share credit and fill gaps — not just that you were 'in' a team.",
    sampleAnswer:
      "In my final-year project, our team of four built a crop-disease detection app. Two of us handled the ML model, two the mobile app. Midway, the teammate building the app's key screen fell behind because of a family emergency. Instead of complaining, we re-planned: I took over his screen, another teammate absorbed my documentation work, and we shared daily 10-minute check-ins so nobody drifted. We delivered on time and scored the highest in our batch. That experience taught me that a team succeeds when the goal matters more than individual boundaries — and that re-planning early is far cheaper than blaming late.",
    keyPoints: [
      "Describe a real project with a clear shared goal",
      "Show how the work was divided and coordinated",
      "Include a difficulty (conflict, imbalance, emergency) and your response",
      "Emphasise communication habits — check-ins, feedback",
      "Share credit generously; state the collective result",
    ],
    tips: "Interviewers ask this to predict team behaviour — show flexibility and support for teammates, not just your own output.",
  },
  {
    code: "hr-008",
    category: "General HR",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How do you handle workplace conflicts?",
    description:
      "The interviewer tests emotional maturity: can you disagree professionally, focus on interests rather than egos, and escalate appropriately instead of letting things fester?",
    sampleAnswer:
      "I first separate the person from the problem — most conflicts I've seen are about unclear expectations rather than bad intentions. In a group project, a teammate and I disagreed strongly on the tech stack. Instead of arguing in front of everyone, I asked him for a one-on-one, listened to his reasoning fully, and then laid out mine. We discovered his real concern was deployment complexity, not the framework itself. We tested both options on a small prototype, and the results settled it objectively. If direct conversation ever fails, I'd involve a neutral senior colleague or manager early — the worst option is letting resentment build quietly.",
    keyPoints: [
      "Address conflict early and directly, not passively",
      "Listen to understand the other person's real interest",
      "Use objective criteria (data, prototypes) over opinions",
      "Never escalate personal attacks; keep it professional",
      "Know when to involve a manager appropriately",
    ],
    tips: "Show that you can disagree with someone's idea while respecting them — use phrases like 'we tested both options'.",
  },
  {
    code: "hr-009",
    category: "General HR",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Describe a situation where you demonstrated leadership.",
    description:
      "Leadership here means influence and ownership — taking responsibility, enabling others and driving results — regardless of your formal title.",
    sampleAnswer:
      "As coding club president, I inherited an event where attendance had dropped 60% over two years. Nobody reported to me — everything had to be through influence. I ran a short survey, found the talks felt too theoretical, and shifted the format to hands-on workshops. I persuaded two seniors and one alumnus to mentor sessions, delegated logistics to volunteers with clear owners per task, and personally handled sponsor outreach. Attendance recovered to nearly double the previous year, and the workshop format continued after I stepped down. My biggest lesson: leadership is creating the conditions where others want to contribute, not directing them.",
    keyPoints: [
      "Leadership without formal authority counts most",
      "Describe a concrete problem you took ownership of",
      "Show how you enabled and motivated others",
      "Give measurable results",
      "Reflect on what leadership taught you",
    ],
    tips: "Use 'we' for the team's effort but 'I' for your decisions — interviewers assess what YOU personally did.",
  },
  {
    code: "hr-010",
    category: "General HR",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "How do you handle constructive criticism?",
    description:
      "The interviewer wants evidence that feedback makes you better, not defensive. They're also watching whether you actively seek feedback — a hallmark of fast growers.",
    sampleAnswer:
      "I treat criticism as free coaching. During my internship, my mentor said my code worked but was hard to read. My instinct was to defend it, but instead I asked him to walk me through one example of what better looked like. I studied that example, rewrote the module, and started requesting review feedback on every PR — by the end of the internship he was approving most of my code with minor comments. I've kept that habit: I ask for specific feedback rather than general, and I don't take it as judgement of my ability — only of my current output, which is exactly what can be improved.",
    keyPoints: [
      "Describe a specific piece of criticism you received",
      "Show initial maturity — no defensiveness",
      "Turn it into a concrete improvement you made",
      "Show you now actively seek feedback",
      "Distinguish feedback on work from judgement of self",
    ],
    tips: "Candidates who ask for feedback themselves ('I requested reviews on every PR') score far higher than those who merely accepted it.",
  },
  {
    code: "hr-011",
    category: "General HR",
    difficulty: "advanced",
    questionType: "behavioral",
    question: "Describe a professional failure and what you learned from it.",
    description:
      "The interviewer tests honesty and growth mindset. A fake failure ('I worked too hard') signals low self-awareness; a real, analysed failure signals maturity.",
    sampleAnswer:
      "In my second year I led a team of three in a 48-hour hackathon. We aimed for an ambitious ML product, and I spent 18 of the 24 first hours on the model alone, leaving the demo app to my teammates with no clear brief. At judging time, the app barely worked, and we didn't make the top ten. In the retrospective I owned the mistake publicly: I'd set an unrealistic scope and delegated without structure. I wrote down two rules I still use — cut scope to a walking skeleton in the first quarter of any time-boxed project, and never delegate without a written brief and a check-in. The next hackathon, we won second place using exactly that approach.",
    keyPoints: [
      "Choose a real failure where you had genuine responsibility",
      "Own your part — no blaming teammates or luck",
      "Show the honest analysis of the root cause",
      "State the concrete system or habit you changed",
      "Prove the lesson stuck with a later result",
    ],
    tips: "The formula is: real failure + ownership + analysis + changed behaviour + later evidence. Skipping 'ownership' is the most common mistake.",
  },
  {
    code: "hr-012",
    category: "General HR",
    difficulty: "advanced",
    questionType: "situational",
    question: "How would you handle conflicting priorities under pressure?",
    description:
      "The interviewer evaluates prioritisation logic and communication — do you have a framework, and do you keep stakeholders informed when you can't do everything?",
    sampleAnswer:
      "I first make the conflict visible instead of silently attempting everything. In my internship, a production bug landed on the same day as a feature demo preparation. I listed both with effort estimates and asked my manager one question: which deadline is a promise to a customer, and which is internal? The bug was external, so I fixed it first, informed the demo stakeholders immediately that the demo would use the staging build instead, and blocked focus time for the fix. The principle I follow: rank by impact and reversibility, renegotiate expectations early rather than delivering late, and never let quality silently slip to escape the squeeze.",
    keyPoints: [
      "Show a clear prioritisation framework (impact, urgency, dependencies)",
      "Communicate trade-offs to stakeholders early",
      "Renegotiate deadlines honestly when needed",
      "Describe a real example of applying it under pressure",
      "Mention protecting quality while moving fast",
    ],
    tips: "Managers fear silent overcommitment most — show you escalate conflicts before they become missed commitments.",
  },
  {
    code: "hr-013",
    category: "General HR",
    difficulty: "advanced",
    questionType: "behavioral",
    question: "Tell me about a time you influenced a difficult decision.",
    description:
      "Influence without authority. The interviewer assesses how you persuade with evidence and empathy — especially when the decision-maker initially disagreed with you.",
    sampleAnswer:
      "During my internship, our team planned to ship a feature with manual QA only, to hit a date. The senior lead was set on it. I'd spent a week on support of the old module and knew the failure patterns, so I pulled the last three months of bug reports and showed that 70% of past incidents came from the exact area our feature touched. Instead of arguing against the date, I proposed automated tests for just the five riskiest flows — a one-day investment. The lead agreed; the tests caught two critical bugs before release. I learned that data plus respect for the other person's constraint beats opinion every time.",
    keyPoints: [
      "Describe the initial disagreement and the stakeholder's position",
      "Explain how you built your case — evidence, not volume",
      "Propose an option that respects their constraints",
      "Show the decision changed and the outcome improved",
      "Reflect on empathy — understand why they resisted first",
    ],
    tips: "Frame your argument in the decision-maker's terms (their deadline, their risk, their numbers) — not yours.",
  },
  {
    code: "hr-014",
    category: "General HR",
    difficulty: "advanced",
    questionType: "ethics",
    question: "How would you handle an ethical dilemma at work?",
    description:
      "The interviewer tests moral reasoning and courage: do you have a process for ethical decisions, and would you actually act — and through what channels — when something is wrong?",
    sampleAnswer:
      "I'd start by verifying the facts before acting on assumption — ethical situations deserve accuracy. In a college project, I discovered a teammate had copied a section of our report from a source without attribution, and our whole team's marks were at stake. I spoke to him privately first, explained the risk to everyone, and gave him the chance to rewrite it — he did. Had he refused, my next step was already decided: raise it with the professor, because the alternative put five people's integrity at risk. My framework is: verify facts, try the direct conversation first, escalate through proper channels, and never let fear of awkwardness decide the outcome.",
    keyPoints: [
      "State a clear personal framework for ethical decisions",
      "Verify facts before acting",
      "Give the direct conversation a chance before escalation",
      "Escalate through proper channels when needed",
      "Show you'd accept short-term discomfort over long-term compromise",
    ],
    tips: "Use a real example where you acted despite discomfort — hypothetical 'I would always do the right thing' answers score poorly.",
  },
  {
    code: "hr-015",
    category: "General HR",
    difficulty: "advanced",
    questionType: "situational",
    question: "Describe a situation where you had to make a decision with incomplete information.",
    description:
      "The interviewer assesses judgement under uncertainty: how you gather just-enough data, weigh risks, decide, and build in course-correction afterwards.",
    sampleAnswer:
      "During a hackathon, our food-delivery app's location API failed at hour 20 and no documentation explained why. We had four hours left and no way to get complete certainty. I set a 20-minute investigation budget: one teammate tested a fallback API while I checked logs. The logs were inconclusive, but the fallback worked on two of three devices. That was enough signal to decide: we switched the demo to the fallback, designed the demo script to avoid live location changes, and kept a manual reset option ready. We finished third. My principle: define what minimum information would change your decision, gather exactly that, then decide — and build reversibility into the plan so a wrong call can be corrected quickly.",
    keyPoints: [
      "Define what information would actually change the decision",
      "Time-box the investigation — perfect data rarely exists",
      "Decide based on probabilities and impact",
      "Build reversibility or fallbacks into the plan",
      "Own the outcome and correct course fast",
    ],
    tips: "Interviewers listen for the phrase 'reversible decision' — distinguishing one-way doors from two-way doors shows executive judgement.",
  },
]
