import type { InterviewQuestionSeed } from "./types"

/**
 * Freshers — 15 questions
 * fresh-001…fresh-005 beginner · fresh-006…fresh-010 intermediate · fresh-011…fresh-015 advanced
 */
export const freshersQuestions: InterviewQuestionSeed[] = [
  {
    code: "fresh-001",
    category: "Freshers",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Tell us about your academic background and favourite subjects.",
    description:
      "The campus-interview opener. The interviewer wants a focused summary — not a transcript recital — with reasons that reveal how you think.",
    sampleAnswer:
      "I'm a final-year B.Com student with a finance specialisation, finishing with an 8.1 CGPA. My favourite subjects explain each other: financial accounting got me hooked because it's a language — everything a business does ends up expressed in it; corporate finance made the language strategic — capital structure and valuation turned numbers into decisions; and cost accounting I loved for its detective quality — finding where a product actually makes or loses money. The pattern in what I chose: I like subjects where the numbers decide something. That's also where I've pushed beyond the syllabus — I'm pursuing the CFA Level 1, which means my weekends belong to valuation models, and I used my internship at a CA firm to see how the audit theory from my textbook behaves with real, messy records. If there's a consistent thread, it's that I learn best when I can trace an idea from the textbook page to its real-world consequence — and that's what I'm hoping to keep doing at work.",
    keyPoints: [
      "Degree, specialisation, and a solid CGPA in one line",
      "Favourite subjects WITH the why — the pattern matters",
      "Beyond-syllabus evidence — certifications, internships",
      "Show how the interest connects to the role",
      "Focused summary, not a semester-by-semester recital",
    ],
    tips: "Explaining WHY each subject was favourite is the actual answer — the subjects are just the vehicle; one beyond-syllabus proof point makes it credible.",
  },
  {
    code: "fresh-002",
    category: "Freshers",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What are your hobbies, and what have they taught you?",
    description:
      "A personality question that's really a skills question. The interviewer wants genuine interests with transferable lessons — not a manufactured list of 'leadership hobbies'.",
    sampleAnswer:
      "Three honest ones, with what they've actually given me. Chess: I play regularly online, and its main gift is losing well — every defeat is a reviewable record, so I've built the habit of asking 'which move lost the game?' instead of blaming the position; that post-mortem instinct transfers directly to debugging — my errors have move-by-move records too. Long-distance running: I'm training for my first half-marathon, and running has taught me the discipline of boring consistency — no single heroic session gets you there; it's four unglamorous runs a week for months, which is exactly what finishing a large project actually requires, and how I structure study plans too. And sketching — I'm mediocre, but I love it: sketching taught me to see negative space, which sounds abstract but is really the skill of noticing what's not there; I've used that instinct in spotting missing edge cases in designs. What I'd deliberately admit: none of these are resume-hobbies — they're things I actually do, and I'd rather be honest and interesting than impressive: the interviewer can ask me anything about these three and I'll have five minutes of material for each.",
    keyPoints: [
      "Genuine hobbies — not manufactured resume items",
      "A specific transferable lesson per hobby",
      "Evidence the hobby is real (training plans, post-mortems)",
      "Shows personality, not just 'leadership' clichés",
      "Invites further questions you can actually answer",
    ],
    tips: "The closing confidence — 'ask me anything about these three' — is the point: interviewers probe hobbies to catch manufactured ones; only claim what you can discuss for five minutes.",
  },
  {
    code: "fresh-003",
    category: "Freshers",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Why do you want to start your career with us?",
    description:
      "A fit-and-research question. The interviewer wants specific knowledge of the company plus honest self-interest — the beginning of a good match, not flattery.",
    sampleAnswer:
      "Three reasons, and I'll be specific because I did my homework. First, the work fits what I want to become: I want to start in a role where I learn how a modern data stack actually works in production — your careers page and the tech talk your team gave at my college describe exactly that: interns and freshers rotating through data engineering, with mentors and real pipelines. Second, the size and stage: you're large enough that there are real systems and real standards to learn from, small enough that a fresher's work ships to users — that balance matters more to me than a bigger brand name, because my first three years are about learning rate, not logo. Third — and this is the honest part — your training programme: six weeks of structured onboarding for freshers tells me the company invests in people at my stage; not everywhere does, and I've talked to two seniors from my college who joined you — both still there, both learning — which is the reference check I trusted most. What I offer in return: I learn fast, I'll bring energy to whatever team gets me, and I'm planning to stay long enough to become genuinely useful — my goal is a place where the third year is far more valuable than the first.",
    keyPoints: [
      "Specific research — careers page, tech talk, alumni",
      "Work fit — what you want to learn vs what they offer",
      "Size and stage reasoning — learning rate over logo",
      "Honest self-interest — training programme, references",
      "What you offer in return — direction, not just gratitude",
    ],
    tips: "Talking to current employees is the strongest research signal — mention the alumni you spoke with; 'learning rate, not logo' is a line interviewers remember.",
  },
  {
    code: "fresh-004",
    category: "Freshers",
    difficulty: "beginner",
    questionType: "technical",
    question: "What do you know about our company?",
    description:
      "A research question that filters out mass-appliers. The interviewer wants facts — product, market, scale, culture — plus a perspective on why those facts matter to you.",
    sampleAnswer:
      "The facts first, then my read. You build warehouse automation software for mid-size e-commerce companies — a segment that the big logistics players underserve — founded in 2016, now around 200 people, Series B funded, with your main product handling inventory and shipping for what your site says is over 500 clients. What I found genuinely interesting in my research: your engineering blog — the post about migrating clients to the new multi-tenant architecture didn't hide the trade-offs, which says something about the culture's honesty; and your recent launch of the returns-automation module tells me you're expanding beyond the original product, which for a fresher means the problems will keep changing shape. Your CEO's interview mentioned 'we hire for slope, not intercept' — starting point matters less than learning rate — which is a phrase I've thought about a lot because that's exactly how I'd describe my own last three years. My honest read on where I'd fit: as a backend fresher, the scale problems you describe — thousands of warehouse events a minute — are exactly the systems I want to learn to build, and I noticed you use the stack I've spent my projects on, Node and PostgreSQL, though I'd expect to learn whatever the team actually runs. If I've gotten anything wrong, I'd genuinely like to be corrected — that's what the research is for.",
    keyPoints: [
      "The facts — product, segment, founding, scale, funding",
      "Evidence of deeper research — blog, launches, interviews",
      "Your read — what the facts mean about culture and growth",
      "Where you'd fit — connect their work to your goals",
      "Invite correction — signals humility and genuine interest",
    ],
    tips: "The 30-second facts + interpretation structure works because most candidates stop at facts; one specific blog post or interview quote is worth a page of general praise.",
  },
  {
    code: "fresh-005",
    category: "Freshers",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "Are you willing to relocate or work in shifts?",
    description:
      "A logistics question that's really a commitment question. The interviewer wants a direct answer with reasoning — not evasion, and not desperate over-promising.",
    sampleAnswer:
      "Directly: yes to both, and here's the reasoning so it doesn't sound like a desperate yes. Relocation: I've spent my life in one city, and one of my actual goals for my first job is to build the muscle of making a new place work — new city, new routine, new people; my family supports it, I have no commitments that anchor me here, and honestly I think the first three years of a career should include at least one move precisely because it forces the adaptability the job market pays for. On shifts: I understand what it means — I've done early mornings all year as the club's logistics lead, and during my internship I explicitly volunteered for a month-end weekend push, so I've worked odd hours when it mattered; if the role genuinely requires rotational or night shifts — support, infrastructure, production monitoring — I'm fully prepared, and I'd want to understand the rotation pattern during the offer stage, not as a complaint later. The nuance I'd add: my willingness isn't unconditional forever — I'd expect shift work to be a phase tied to learning the systems, as is standard — but for the start of my career, both answers are a considered, genuine yes; the plan is to spend these first years where the learning is, and that's wherever the work is.",
    keyPoints: [
      "Direct answer first — yes, then reasoning",
      "Genuine motivation for relocation — adaptability as a goal",
      "Shift evidence — actual experience with odd hours",
      "One professional nuance — ask the pattern at offer stage",
      "The theme — spend early years where the learning is",
    ],
    tips: "Directness is the whole game here — hedging reads as 'will quit in month two'; the considered-yes with evidence of odd-hour experience is the strong form.",
  },
  {
    code: "fresh-006",
    category: "Freshers",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Tell me about your final-year project and your contribution.",
    description:
      "The fresher's signature question. The interviewer wants your actual technical role, decisions you made and why — and they will probe, so it must be genuinely yours.",
    sampleAnswer:
      "Our project was a campus-events platform — the club needed to replace paper sign-ups with something students would actually use; four of us built it over a semester. The stack: React frontend, Node and Express backend, PostgreSQL, deployed on a small cloud instance — deliberately boring, proven choices, because the deadline was the real constraint and our goal was a working system, not a résumé. My specific contribution: I owned the backend and the database — the schema design, the API layer and the authentication: JWT-based sessions with role-based access — three roles: student, organiser, admin — and the part I'm proudest of: the registration flow with capacity limits and a waitlist, because it involved the concurrency problem — two students grabbing the last slot simultaneously — and I solved it with database-level locking and a transaction, after first solving it wrong: my initial version had a race condition that our testing caught — 40 seats, 41 confirmed — which was the most educational bug of my degree. Decisions and trade-offs: I pushed to normalise the schema properly even though it cost us a week, because event data was going to be reused across semesters; I wrote the API documentation, which doubled as the frontend team's contract and killed the integration chaos our previous project had. Honest scale of it: it's a small system — maybe 300 real users, mostly at event peaks — but it's still running, the club still uses it, and I can explain every line of my modules, including the mistakes. What it taught me: systems are mostly decisions about what to leave out, and testing isn't a phase — it's how you learn your design was wrong before your users do.",
    keyPoints: [
      "The project, the problem, and the stack — briefly",
      "YOUR specific modules and the hardest technical problem",
      "The race-condition story — an owned, learned mistake",
      "Trade-off decisions with reasoning",
      "Honest scale; can defend every line — invites probing",
    ],
    tips: "Interviewers probe projects to catch inflated contributions — the race-condition bug you found and fixed is more convincing than three features that went smoothly.",
  },
  {
    code: "fresh-007",
    category: "Freshers",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "How do you handle pressure and deadlines?",
    description:
      "A stress-management question. The interviewer wants evidence you convert pressure into process — with a real example where the system held.",
    sampleAnswer:
      "My honest relationship with pressure: it's not that I don't feel it — it's that I've learned pressure is usually a signal that the system, not the person, needs adjusting. My method: first, make it visible — my stress response to a deadline is to write down everything required, because scattered dread is heavier than any actual task list; in exam weeks I break the whole syllabus into daily quotas, and the dread dissolves into 'today's quota is these four chapters'. Second, protect the earliest deadline's bottleneck — the classic student mistake is starting with the biggest task; I start with whatever blocks everything else, because pressure comes from late starts on the critical path. Third, my real example: final year, I had a project demo, the coding club's biggest event, and a midterm all in one week. I wrote all three onto one calendar, found the actual collision — the two days before the demo — negotiated the club event's load with my committee by delegating two blocks I'd been holding, blocked the two collision days purely for the project, and got through all three with my health and the team's respect intact. The transferable lesson: the biggest lever under pressure is renegotiating early, not working later — everyone can grind; the rare skill is telling someone honestly 'this deadline is at risk' a week out instead of a day late. And one maintenance habit: I've learned pressure is cumulative across weeks, so I guard sleep as a deadline approaches rather than sacrificing it — the all-nighter is the least efficient hour of work I know, and the next day pays for it double.",
    keyPoints: [
      "Honesty — everyone feels pressure; the system matters",
      "Make it visible — the list dissolves the dread",
      "Start with the critical-path bottleneck",
      "A real collision example with renegotiation and delegation",
      "Guard sleep; the all-nighter is negative-sum",
    ],
    tips: "The line 'everyone can grind; the rare skill is renegotiating a week early' is what interviewers want — plus the real three-deadline week example makes it evidence rather than opinion.",
  },
  {
    code: "fresh-008",
    category: "Freshers",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "What is the biggest challenge you have faced as a student?",
    description:
      "A resilience question. The interviewer wants a real challenge — genuine stakes, real difficulty — plus evidence you changed something, not just survived it.",
    sampleAnswer:
      "The honest biggest one: in my second year, my father's business hit a rough patch, and the family finances I'd never thought about became the thing I thought about most — my semester fees, my daily expenses, everything suddenly needed renegotiating. What it demanded of me: I took a part-time tutoring job — six hours a week of maths for Class 9 and 10 students — and became the family's careful budgeter overnight. The practical squeeze: tutoring hours clashed with my club commitments and cut into study time, and my grades dipped that first semester — 7.4, from an 8-plus baseline — which was its own quiet crisis. What I actually changed: I stopped treating time as unlimited and started running it like a budget: fixed tutoring slots, consolidated study into deeper blocks, cut the club role to a smaller, defined one rather than quitting entirely — I didn't want to become someone who drops commitments when it gets hard. Second semester I pulled back to an 8.0 while tutoring continued, and the tutoring itself turned out to be the surprise of the story: I now believe I understand mathematics better than if I'd never taught it — explaining something to a struggling 15-year-old exposes every gap a comfortable exam never did, and two of my students' results made me prouder than my own that year. What the whole period taught me: my first plan failed — the semester I thought I could absorb everything showed me resilience isn't absorbing, it's restructuring; and a challenge that starts financial can end up making you better at the actual work.",
    keyPoints: [
      "A real challenge with genuine stakes — not a humble-brag",
      "The concrete actions taken and trade-offs made",
      "Own the imperfect first response — the dipped semester",
      "Recovery evidence — the rebuilt system and results",
      "The lesson — restructure, not absorb; growth from it",
    ],
    tips: "Choosing a real, vulnerable challenge — money, not 'too many activities' — and owning the failed first response is what makes this credible; the recovery arc completes it.",
  },
  {
    code: "fresh-009",
    category: "Freshers",
    difficulty: "intermediate",
    questionType: "motivation",
    question: "How do you keep learning outside the classroom?",
    description:
      "A self-development question. The interviewer wants a learning system with evidence — courses, projects, communities — and the motivation behind it.",
    sampleAnswer:
      "My system has three parts, and I'll give proof for each. Structured courses: I've completed two — a specialisation covering Git, testing basics, and CI concepts, and a SQL-focused course — but my rule for courses is completion-with-artifact: I don't count a course done until I've built something with it, because certificates without builds are theatre; the testing course ended with me writing tests for a friend's project, unpaid, because the artifact was the point. Building: my main learning loop — every few months I start a small project with one skill I don't have at its centre — the last one was a Telegram bot for our club's announcements, built specifically because I'd never touched an API or deployment; the project's job wasn't the bot, it was forcing me through auth, webhooks, and a real server in a way no tutorial demands. People and communities: I'm in a local developers' meetup — the monthly habit of watching others' demos has taught me as much as building, and presenting twice myself forced the deepest learning I've had; I also keep a learning log — a simple note where every week I write what I learned and what confused me, and the confusion list becomes next week's research queue. The honest motivation behind all three: I noticed in my internship that the people moving fastest were the ones who'd been learning continuously for years — the compounding is real — and the classroom gives you the map, but the actual skill comes from the mileage you put on outside it.",
    keyPoints: [
      "Structured courses — with a completion-with-artifact rule",
      "Building as the main loop — projects built to force a skill",
      "Communities and meetups — watching and presenting",
      "A learning log with a confusion queue",
      "The motivation — compounding; classroom is the map, not the mileage",
    ],
    tips: "The 'completion-with-artifact' rule and the project-built-specifically-to-learn-a-skill are the proof points; 'the classroom gives the map, mileage comes outside' is the close.",
  },
  {
    code: "fresh-010",
    category: "Freshers",
    difficulty: "intermediate",
    questionType: "motivation",
    question: "Why should we hire you when you have no work experience?",
    description:
      "The fresher's hardest question — and its best opportunity. The interviewer wants honesty about the gap plus the argument for what a fresher actually brings.",
    sampleAnswer:
      "Straight to the honest part: you're right — I haven't held a job, and I won't pretend a classroom equals a workplace; my experience is projects, an internship, and the mistakes I've made building things — valuable, but not the same currency as real experience. So here's my argument for what I bring instead. First, the slope argument: what you're buying in a fresher is the first derivative, not the position — my last three years show the learning rate: I entered college having never written code, and I'm leaving with a working platform deployed and used by my club, an internship where my mentor approved my code without major comments by the end, and two presentations at a developer meetup. Second, the freshness argument: I have no habits to unlearn — your way of building software will be the way I learn, which makes me cheap to train and unlikely to bring a previous company's wrong patterns. Third, the economics, honestly: freshers are the highest-energy, lowest-ego purchase in the market — I'll take the documentation task and the bug nobody wants, and I'll be grateful for the learning in them, which my track record of exactly that behaviour in clubs and the internship supports. And fourth, the evidence you can actually check: my project repo is public — you can see my commits, my code review habits with teammates, and how I write issues; my GitHub is more honest than any answer I can give in this room. No experience is a fact about my past; the learning rate is a fact about my future, and that's what you're actually hiring.",
    keyPoints: [
      "Concede the premise honestly — don't pretend",
      "The slope argument — learning rate as the asset",
      "No habits to unlearn — trainability",
      "Honest economics — energy, low ego, unglamorous work",
      "Checkable evidence — public repo, references",
    ],
    tips: "The line 'no experience is a fact about my past; learning rate is a fact about your future' is the argument's core — and the public GitHub close turns a claim into something verifiable.",
  },
  {
    code: "fresh-011",
    category: "Freshers",
    difficulty: "advanced",
    questionType: "behavioral",
    question: "There's a gap in your academics or resume. Walk me through it.",
    description:
      "A gap question — asked to see honesty and recovery, not perfection. The interviewer wants the facts, the context, and — most importantly — evidence of what you did about it.",
    sampleAnswer:
      "I'll walk you through it plainly: there's an eight-month gap after my second year — I took a medical leave of absence after a health issue that needed treatment and then recovery; it was a genuine, unproductive gap at the start — the first two months I was simply out of commission — and I'll tell you the honest arc of the rest. The facts: I formally informed the college, so the record shows the leave with an approved rejoin date, which I chose to honour rather than rush back with a partial load — that was a decision I made deliberately. The middle months, once I could function again: I knew returning to a year-junior batch would be the awkward part, so I front-loaded the things the gap couldn't take from me — I completed the data structures course I'd been struggling with, at my own pace, and then two certifications, one in SQL and one in Git, specifically chosen because they had artifacts — you can see both built into my GitHub history, including the date stamps. The rejoin: being a year behind my batch was socially strange and academically fine — my CGPA before and after the gap is nearly identical, which is the evidence that the recovery actually worked; if anything, my last two years are my strongest. What the gap gave me, honestly: perspective — the semester taught me that I don't operate on autopilot and that a system restarts through habits, not willpower; and the experience taught me how to talk about a difficult period plainly, without either shame or a rehearsed cover story. My health is completely resolved, and I'd be glad to have the medical documentation verified through your standard process — I understand the question is due diligence, and I respect that it's asked.",
    keyPoints: [
      "State the facts first, without defensiveness",
      "The honest arc — including the unproductive start",
      "What you actively did — with verifiable artifacts",
      "Recovery evidence — before/after performance",
      "Acknowledge the due-diligence framing; offer verification",
    ],
    tips: "Facts → honest arc → verifiable artifacts → recovery evidence is the structure; offering documentation upfront converts the question from interrogation into due diligence.",
  },
  {
    code: "fresh-012",
    category: "Freshers",
    difficulty: "advanced",
    questionType: "behavioral",
    question: "Your grades dropped in one semester. What happened, and what changed?",
    description:
      "An accountability question. The interviewer wants a real cause, ownership without excuses, and a durable fix — the change mechanism matters more than the dip.",
    sampleAnswer:
      "Fifth semester — my CGPA went from 8.2 to 6.9, and I'll give the honest anatomy of it rather than a tidy excuse. What happened: it was the semester I took on too much at once — I became the coding club's events lead in the same term as a new internship, on top of a full course load, and I handled the overload exactly wrong: I kept saying yes to everything and quietly dropped the one thing with no deadline pressure — my own studies. The mechanism matters: it wasn't that I had no time — an audit showed I had 14 free hours a week I was spending on club 'emergencies' that were mostly poor planning on my part; it's that study time had no champion, and the things with other people's expectations attached always won. What changed — and I mean structurally, not as a resolution: I did three things in the break: I stepped down from the club role I was worst at delegating and kept the one I could run with systems; I moved study into fixed, non-negotiable slots — three evenings, treated like meetings with someone whose opinion of me matters; and I built the weekly review habit I still run — one hour every Sunday, every course and commitment on one page, catching drift a week early instead of at the exam. Evidence it held: seventh semester, 8.1; eighth, 8.4 — and crucially, while still running the club's biggest event. What the semester actually taught me — and I'm almost grateful for it now: I have a failure mode, it's overcommitment with silent self-sacrifice, and I now know its early warning signs; I'd rather have learned it at 20 with a 6.9 than at 30 with something on the line that mattered more.",
    keyPoints: [
      "State the numbers plainly — no burying",
      "The honest anatomy — cause AND mechanism",
      "Own the wrong response — the silent self-sacrifice",
      "The structural fix — three specific changes",
      "Recovery evidence; name your failure mode going forward",
    ],
    tips: "The 'mechanism matters' move — it wasn't no time, it was no champion — shows diagnostic depth; the closing reframe (learned at 20, not 30) turns the weakness into maturity.",
  },
  {
    code: "fresh-013",
    category: "Freshers",
    difficulty: "advanced",
    questionType: "situational",
    question: "How do you plan to transition from campus life to a corporate environment?",
    description:
      "A self-awareness question about the biggest untested jump of a career. The interviewer wants realistic awareness of the differences — plus a concrete plan, not confidence.",
    sampleAnswer:
      "I've thought about this seriously, because I suspect the gap is bigger than most freshers assume — college rewards the individual, and work rewards the team member, so my transition plan has four parts. First, recalibrating my relationship with feedback: in college, feedback comes twice a semester and is final; in work, it's continuous and is meant to be acted on mid-stream — my plan is to actively hunt it: asking my mentor every week what I should do differently, because the freshers who struggle most are the ones who wait to be told, and I'd rather feel slightly uncomfortable weekly than discover my gaps at the first review. Second, learning the codebase before my opinions: the campus instinct is to arrive with ideas — the professional instinct I want to build is to earn opinions with context: read the documentation and history first, understand why the current system exists before proposing what should exist. Third, the calendar is the biggest culture shock — college has massive bursts and dead valleys; work is sustained, every day, with other people depending on my estimates — so my plan is to treat my first months like a training regime: consistent hours, deliberate notes, and building the daily-check-in habit my internship taught me the value of. Fourth — the honest, human part: I'm prepared for the emotional transition — moving from being a known quantity in a small pond to a newcomer who must build trust from zero; I've budgeted my ego for it: I plan to spend my first six months asking what might sound like too many questions, because in that window, the freshers who are annoying with questions outperform the ones who are quiet with confidence. The whole plan in one line: be deliberately a beginner — the transition ends when I stop needing the beginner's questions.",
    keyPoints: [
      "Realistic framing — the individual-to-team shift",
      "Feedback recalibration — hunt it weekly",
      "Context before opinions — read the codebase and history",
      "The calendar shift — sustained work and reliable estimates",
      "The emotional transition — budget your ego, ask beginner questions",
    ],
    tips: "The lines 'budget my ego for it' and 'the transition ends when I stop needing beginner questions' show rare self-awareness — most fresher answers to this are pure confidence.",
  },
  {
    code: "fresh-014",
    category: "Freshers",
    difficulty: "advanced",
    questionType: "situational",
    question: "If your first job isn't in your preferred field, how will you stay motivated?",
    description:
      "A plan-B resilience question. The interviewer wants maturity — extracting value from an imperfect first role — without passive resignation or obvious job-hopping intent.",
    sampleAnswer:
      "I'll answer honestly in two layers: the motivation plan, and the honest limit. First, the reality check I've given myself: my first job is primarily an apprenticeship — I'm buying judgment, work habits and credibility with my first two years, and almost any role with a good team pays in that currency even if the domain isn't my dream; the skills layer — communication, ownership, working with real users and real stakes — transfers to any field I eventually join, and I genuinely believe a fresher who treats an imperfect role like a training camp will outgrow one who treats a perfect role like an entitlement. Second, the concrete motivation plan if I land outside my preferred field: extract the transferable core — if I end up in support rather than development, the product knowledge and user empathy I'd build is exactly what makes a later transition stronger, so I'd be mining deliberately; and keep a fire going on the side — my side projects have always been self-sustained, and a weekend project that keeps my preferred-skill sharp is how many people I admire made their eventual switch — I'd cap it deliberately so it never competes with my day-job performance, because doing the actual job badly while dreaming of another is the trap. Third, the honest limit and the professional way to handle it: I won't pretend I'd stay indefinitely in a role with no path toward my field — but my approach to that is internal mobility first — many companies, including this one I believe, allow transitions after proving yourself — and any external move would come after a fair interval, with excellent work behind me, never as an escape; I'd always leave owing nothing. The summary: I'll spend my motivation on being excellent where I am, keep my preferred field alive through structured side learning, and use the apprenticeship to arrive at the switch genuinely ready rather than merely restless.",
    keyPoints: [
      "Reframe — first job as apprenticeship, skills transfer",
      "Extract the transferable core from any role",
      "Structured side projects, deliberately capped",
      "Internal mobility first; no escape-hatch job hopping",
      "Arrive at the switch ready, not merely restless",
    ],
    tips: "The closing distinction — 'ready rather than restless' — is the thesis; acknowledging you'd eventually move, but professionally, reads far more honest than 'I'd be happy anywhere'.",
  },
  {
    code: "fresh-015",
    category: "Freshers",
    difficulty: "advanced",
    questionType: "motivation",
    question: "Where do you see yourself three years into your career, and what will you do in year one to get there?",
    description:
      "The mature version of the five-year question — it tests whether your ambition has an engine: year-one actions that plausibly compound to the year-three picture.",
    sampleAnswer:
      "The three-year picture: a backend developer who owns a real system end-to-end — the person the team trusts with a service, not just tickets; technically, that means depth in distributed systems and one adjacent specialisation, probably performance; professionally, it means mentoring at least one fresher myself, because I'll know the system well enough to teach it. Now the honest part — the three-year picture is cheap; everyone has one, so let me give you the year-one engine, because that's the part I can actually control. Months one to three: survive the learning curve deliberately — my internship taught me the onboarding period is its own skill: I'll read the codebase before judging it, ask my beginner questions while they're free, and aim for one small shipped fix a week. Months four to nine: build the reliability signal — hit my estimates, write the documentation nobody wants to, volunteer for the on-call rotation that everyone avoids, because on-call is the fastest education in real systems that exists; in parallel, one deliberate skill investment — the distributed systems fundamentals course and its practice projects on weekends. Months ten to twelve: earn a bigger circle — by then I'll know the system well enough to propose one improvement with a written design doc, and I'd want to have become the person others ask about one specific area. The honest mechanism connecting year one to year three: I don't expect a career to be a plan that survives — I expect it to be compounding habits: weekly feedback, monthly skill investment, an artifact per quarter — and if I run those in year one, the year-three picture isn't a hope, it's an output.",
    keyPoints: [
      "The three-year picture — specific, technical, professional",
      "The year-one engine in quarters — concrete actions",
      "On-call and documentation as deliberate education",
      "One parallel skill investment with projects",
      "The mechanism — compounding habits, not a plan",
    ],
    tips: "The line 'the picture is cheap; the engine is the point' is exactly how to answer this: year one in quarters, with the on-call and design-doc specifics proving you mean it.",
  },
]
