import type { InterviewQuestionSeed } from "./types"

/**
 * Internship — 15 questions
 * intern-001…intern-005 beginner · intern-006…intern-010 intermediate · intern-011…intern-015 advanced
 */
export const internshipQuestions: InterviewQuestionSeed[] = [
  {
    code: "intern-001",
    category: "Internship",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Why did you choose this company and field for your internship?",
    description:
      "The motivation question internship interviews open with. The interviewer wants evidence you chose them deliberately — specific research plus honest fit — not a mass-application vibe.",
    sampleAnswer:
      "Three reasons, in order of weight. First, the work itself: I want to become a backend developer, and your job description says interns work on real API features with mentorship — not just testing — and your engineering blog's post on scaling your payment system during festival sales was exactly the kind of problem I want to learn from. Second, the stage and size: you're around forty engineers, which to me is an advantage for an internship — I've heard interns here own whole features with a mentor, which in a giant company usually takes years to reach. Third, the field: fintech is where the hardest constraints live — security, reliability, real money — so the habits I build here will be the strict ones. I'll be honest about what I bring: I've built small projects with the same stack — Node and PostgreSQL — and I learn fast, but I'm coming to be stretched. I applied to five companies in total, and this was my first choice because of the actual work, not the name.",
    keyPoints: [
      "Specific research — a blog post, product, or engineering detail",
      "Stage and size as a deliberate advantage",
      "Honest fit — what you want to learn, what you offer",
      "Signals you chose them, not mass-applied",
      "Keep it genuine — never flattery",
    ],
    tips: "The single strongest move is citing one specific technical detail about the company — it proves research better than three paragraphs of praise.",
  },
  {
    code: "intern-002",
    category: "Internship",
    difficulty: "beginner",
    questionType: "motivation",
    question: "What do you expect to learn during this internship?",
    description:
      "Tests whether you have concrete learning goals — a candidate with specific expectations is easier to mentor and usually extracts more from the experience.",
    sampleAnswer:
      "I've set myself three learning goals, and I wrote them down before applying. First, professional code practice: my college projects ran fine but were built alone, so I want to learn how real teams work — code reviews, version control discipline, testing, and what 'maintainable' means when five people touch the same code. Second, the craft of scoping: I want to experience taking a real requirement and turning it into a shipped feature — estimating, breaking it into pieces, hitting a deadline — because building something small that actually works with users is a different skill from building a large project that only I use. Third, domain depth: I want to understand how a fintech product actually operates behind the screen — the constraints, the regulations, the reason features are built the way they are. And honestly, a fourth I can't plan for: whatever I don't know yet that I only learn by being inside a real team — the things nobody writes in a course. I'd measure the internship successful if, at the end, I can point to a feature in your product and say 'I built that, with help', and explain every design decision in it.",
    keyPoints: [
      "Concrete learning goals, ideally written in advance",
      "Team practices — reviews, version control, testing",
      "Scoping and shipping — estimation, deadlines",
      "Domain knowledge — how the business actually works",
      "A definition of internship success",
    ],
    tips: "Ending with a concrete success test ('point to a feature and explain every decision in it') is what separates a thoughtful intern from a resume-builder.",
  },
  {
    code: "intern-003",
    category: "Internship",
    difficulty: "beginner",
    questionType: "motivation",
    question: "How does this internship relate to your career goals?",
    description:
      "Checks direction — the interviewer wants to see the internship as a deliberate step on a path, not a summer filler. A clear line from studies to this role to your goal.",
    sampleAnswer:
      "My goal is to become a product-minded software engineer — someone who writes good code and understands why the feature should exist. This internship is the deliberate next step on that line: I've done the foundation — my coursework and personal projects taught me to build working software — but everything I know about products comes from building things for myself, where I'm both the developer and the only user. What I need now is the middle part: seeing how a real product decides what to build, how requirements form, how engineering decisions serve users, and how a team splits work. Your internship, with interns on real features and mentorship, is precisely that gap. And the specifics align: I want to work eventually in product engineering at scale, and fintech is a domain where correctness and reliability matter enough that good habits get forced on you early — habits I'd rather build at 21 than unlearn at 28. Longer term, this internship also tells me something about myself — whether product engineering suits me — and I've deliberately chosen a company where the answer, either way, will be based on real experience rather than assumptions.",
    keyPoints: [
      "State the career goal crisply first",
      "What you've built so far — the foundation",
      "The gap this internship fills — and why it must be a company",
      "Domain fit — why this industry teaches the right habits",
      "Honest note — the internship also tests your direction",
    ],
    tips: "The framing 'I'd rather build good habits at 21 than unlearn bad ones at 28' shows long-term thinking; the closing honesty about testing direction is disarming.",
  },
  {
    code: "intern-004",
    category: "Internship",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What coursework or skills prepare you for this role?",
    description:
      "A translation question — the interviewer wants you to convert academic experience into workplace relevance, with honest calibration of what you still lack.",
    sampleAnswer:
      "Directly relevant: my strongest coursework was in databases and web development — I built a full-stack event management app as my course project: React frontend, Node and Express backend, PostgreSQL, with authentication and role-based access — which is the same stack your team uses, so my learning curve there is mostly your conventions, not the technology. My database course project involved designing a schema for a library system and writing the query optimisation report, so I understand normalisation and why indexes matter — the theory behind what I'll be doing. Adjacent but real: a group project in software engineering where we ran agile sprints — stand-ups, task boards, sprint retrospectives — so the workflow rhythm won't be alien to me, though I've only done it in a student team of four. Skills from outside coursework: I've completed an online specialisation covering Git and testing basics, and my club experience — I handled logistics for three events — trained me to communicate with busy people and follow through, which I suspect is half of internship success. Honest gaps I'm aware of: I haven't worked in a production codebase, and I've never had my code reviewed by a professional — both are exactly what I'm here to learn, and I'm expecting the reviews to sting a little at first.",
    keyPoints: [
      "Directly relevant coursework with the actual project",
      "Same-stack evidence — reduces perceived ramp-up risk",
      "Adjacent skills — agile exposure, tools",
      "Soft skills from real responsibilities",
      "Honest gaps, framed as learning intent",
    ],
    tips: "Naming your gap ('never had code reviewed by a professional') plus a light touch ('expecting reviews to sting') is honest and confident — interviewers rate it far above pretending you have none.",
  },
  {
    code: "intern-005",
    category: "Internship",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "How will you manage your time between studies and this internship?",
    description:
      "A logistics-and-maturity question. The interviewer needs to know you can actually commit — and wants evidence you've planned rather than promised.",
    sampleAnswer:
      "I planned this before applying, because I didn't want to promise hours I can't deliver. My situation: this semester I have four courses, but two are front-loaded with submissions ending next month, and I've already mapped my academic calendar — my heaviest weeks are the two exam windows and project submission fortnight. Concretely: I can commit 40 hours a week during the internship period, which my college permits for the final-semester internship programme — and my class schedule is condensed into three days, so I can be in the office or online the full working day otherwise. For the collision weeks, my plan is visibility rather than heroics: I've checked my exam dates against your release calendar, and I'd flag any conflict to my mentor two weeks in advance — I'd rather ask for a lighter sprint during exam week than underdeliver silently. My time management system in general: a weekly review on Sundays, every deadline — academic or work — in one shared calendar, and I protect two hours of focus time daily. My track record backs it up: last semester I balanced an 8.4 CGPA with leading the coding club's biggest event, so I've stress-tested my calendar. But I also want to be honest about my hierarchy if something breaks: during the internship, the internship is the priority — that's the commitment I made when I accepted it.",
    keyPoints: [
      "Concrete availability — hours, days, schedule mechanics",
      "Collision plan — flag exam weeks early, don't underdeliver silently",
      "A real system — calendar, weekly review",
      "Track record proving you've juggled before",
      "Clear priority statement — the commitment stands",
    ],
    tips: "The line 'visibility rather than heroics' plus naming the collision plan is exactly what hiring managers hope to hear — it converts a soft promise into logistics.",
  },
  {
    code: "intern-006",
    category: "Internship",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Tell me about a group project and what it taught you about teamwork.",
    description:
      "A teamwork evidence question. The interviewer wants a real project with a real difficulty — and a demonstrated behaviour change, not just 'we divided the work'.",
    sampleAnswer:
      "Our final-year project — a crop-disease detection app — was a four-person team with one hard deadline. The difficulty we hit: two weeks in, our integration was a disaster — everyone had built their part alone, and the pieces didn't fit: my API returned data the frontend couldn't consume, and the model's output format had never been discussed. What it taught me, specifically: first, interfaces are the contract — we lost a week because we'd never agreed how our pieces would talk; we fixed it with one evening writing a shared API spec, and the same evening of alignment saved weeks of rework — 'agree on the contract first' is now my reflex. Second, work in the open: our breakthrough habit was a fifteen-minute daily check-in — not status theatre, but each person saying what they're doing today and where they're stuck; problems surfaced in hours instead of at integration. Third, I learned my own failure: I was the strongest coder and started quietly redoing a teammate's work instead of helping him improve it — he noticed, and the team's trust dipped; I apologised and switched to pairing with him instead, and his module ended up fine. That lesson — the difference between carrying the team and building the team — is the one I most want to bring to an internship, because an intern who fixes code is useful, but one who makes the team better is remembered.",
    keyPoints: [
      "A real project with a real failure moment",
      "The specific lesson — agree interfaces first, work in the open",
      "Daily check-ins as the mechanism that fixed it",
      "Own your own mistake (redoing a teammate's work)",
      "Connect the lesson to how you'll operate as an intern",
    ],
    tips: "Owning your own failure — the quiet re-doing of a teammate's work — and naming the difference between carrying and building a team is what makes this answer memorable.",
  },
  {
    code: "intern-007",
    category: "Internship",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How would you handle being assigned boring or repetitive tasks?",
    description:
      "An attitude-and-judgement question. The interviewer wants to see you'll do the work well — plus the initiative to grow it, without entitlement or fake enthusiasm.",
    sampleAnswer:
      "Honest answer first: everyone finds repetitive work boring, and pretending otherwise isn't credible. My attitude is that boring tasks in an internship are usually a trust ladder — teams give interns the glamorous work only after the boring work comes back flawless, so the first boring task IS the application form for the interesting one. So I'd do two things: execute it impeccably — accurate, on time, zero drama — because that's the reputation an intern is actually building, and I'd be surprised if any mentor missed the difference. And second, improve it quietly: repetitive work is the best automation target there is — when I was doing data entry for our club's registrations, I wrote a small script to validate and format the entries, which cut the work from six hours to one; the task was boring, the script was fascinating, and the club kept using it after I left. In a company, I'd check with my mentor before automating anything that touches shared data — that's the professional nuance — but improving the process, not just enduring it, is the difference between an intern who costs time and one who compounds it. The one thing I wouldn't do: sulk visibly or farm the task out — the team notices attitude faster than output, and the boring task done cheerfully is quietly diagnostic of how I'd be treated with real work.",
    keyPoints: [
      "Honesty — nobody finds it fun; don't fake enthusiasm",
      "The trust ladder — flawless boring work earns real work",
      "Automate and improve — with permission on shared data",
      "A real example of turning repetition into automation",
      "Attitude is visible — sulking costs more than boredom",
    ],
    tips: "The automation story is the strongest evidence you can bring — it shows you convert boring work into interesting work instead of just enduring it.",
  },
  {
    code: "intern-008",
    category: "Internship",
    difficulty: "intermediate",
    questionType: "situational",
    question: "What would you do if you didn't understand a task you were assigned?",
    description:
      "A self-management question. The interviewer wants the balance internships live on — ask without asking too much, struggle enough to learn but not enough to stall.",
    sampleAnswer:
      "My rule is the fifteen-minute struggle: when I'm assigned something unclear, I spend up to fifteen minutes trying to figure it out myself — documentation, the codebase, previous similar tasks — because some questions dissolve with a bit of effort, and mentors notice the difference between an intern who tried and one who outsources thinking. But at fifteen minutes without progress, I ask — and how I ask matters as much as whether: I'd come with what I've tried and what I specifically don't understand: 'I read the spec and looked at how the payments module handles this, but I'm not sure whether I should reuse that pattern or the newer service — which fits here?' That's a thirty-second question for a mentor and saves hours of wrong direction, and it shows my thinking, which lets them correct my reasoning, not just my task. I'd also distinguish task types: if I don't understand the requirements, I ask immediately — ambiguity is the mentor's to clarify; if I don't understand the implementation, I struggle first and then ask. And there's a middle path I'd use often: state my plan before executing — 'I'm going to do X, unless you'd suggest otherwise' — which gets correction cheaply without stopping my momentum. The failure modes I've seen and want to avoid: the intern who asks instantly becomes a cost; the one who struggles silently for a day produces elegant work in the wrong direction — the expensive one — so calibrated asking is the professional skill.",
    keyPoints: [
      "The fifteen-minute struggle rule — try, then ask",
      "How to ask — what you tried, what specifically is unclear",
      "Distinguish requirements ambiguity (ask now) from implementation (struggle first)",
      "State-your-plan as the cheap correction loop",
      "Both failure modes named — asking instantly, struggling silently",
    ],
    tips: "The 15-minute rule and the requirements-vs-implementation distinction are the two signals interviewers explicitly look for; add your own example of a good question you asked.",
  },
  {
    code: "intern-009",
    category: "Internship",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "How do you ask for and use feedback during an internship?",
    description:
      "A coachability question — one of the top things internship managers screen for. The interviewer wants evidence you actively seek feedback and act on it visibly.",
    sampleAnswer:
      "I treat feedback as the actual product of an internship — the work is the medium, the learning is the point. My practice, which I built from a real experience: in my first group project, I got a lukewarm peer review — 'does good work but hard to coordinate with' — that stung, mostly because nobody had told me until the end; the lesson was structural: waiting for feedback means getting it when it's too late to use. So I now ask early and specifically: not 'how am I doing?' which forces people to be polite, but 'what's one thing I should do differently in this week's demo?' — specific questions get honest answers. Second, I close the loop visibly: when my project mentor said my code needed better naming and comments, I redid the module and showed him the diff before he asked — feedback followed by visible change earns the next, deeper piece of feedback; mentors invest where they see returns. Third, I separate signal from delivery: a blunt review still contains the map of my gaps, and I'd rather have the map than the comfort — I've learned to say 'thank you, give me more of that'. And one habit I'm deliberate about: writing feedback down in a running doc and rereading it monthly, because the same note recurring is a pattern, and patterns are the ones worth attacking with real effort. What I'd want from your team, honestly, is exactly that uncomfortable, specific, frequent feedback — an internship with only praise is a wasted internship.",
    keyPoints: [
      "Ask early and specifically — not 'how am I doing?'",
      "Close the loop visibly — change earns deeper feedback",
      "Separate signal from delivery; blunt beats comfortable",
      "Track feedback in a doc — recurring notes are patterns",
      "Ask for the uncomfortable frequency upfront",
    ],
    tips: "The story of the lukewarm peer review that came too late to use is the persuasive element — it shows you learned the structural lesson, not just the platitude.",
  },
  {
    code: "intern-010",
    category: "Internship",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Describe a situation where you had to learn a tool or skill quickly.",
    description:
      "A learning-agility question — the core intern competency. The interviewer wants your actual method for rapid learning, demonstrated on a real example.",
    sampleAnswer:
      "Situation: ten days before our hackathon, our frontend developer dropped out, and as the only one left who knew any JavaScript, I had to learn enough React to build the app's entire interface. Task: get from 'read a React tutorial once' to shipping a working three-screen app in ten days, while still attending classes. Action — my method, which I'd reuse anywhere: first, scope the learning, not the subject: I listed exactly what the app needed — routing, forms, API calls, one state pattern — and ignored everything else; learning a tool 'in general' is how people fail, because the subject is infinite and the deadline isn't. Second, build, don't study: I started coding on day one with the official tutorial open in a split window, learning each feature at the moment of need — just-in-time learning, where retention is highest because the pain makes it stick. Third, copy shamelessly from the docs' examples, then modify: I never typed boilerplate from memory — I took working examples and bent them to my needs, which taught structure without wasting hours. Fourth, set daily shippable targets: each evening the app ran, with one more feature — a working app every day also kept morale and debugging sane, because I always knew what broke today, not last week. Result: we finished third, and the frontend held up. The transferable takeaway: when time is short, constrain the scope, learn just-in-time from building, and keep the artefact working every day — that method has worked since on Docker and on a Python data library, twice now, faster each time.",
    keyPoints: [
      "Real example with a genuine deadline and stakes",
      "Method: scope the learning, not the subject",
      "Just-in-time learning by building, not studying",
      "Copy examples then modify — daily shippable targets",
      "Reusable method — name where you've applied it since",
    ],
    tips: "The phrase 'scope the learning, not the subject' plus proof you've repeated the method on a second tool is what turns a good story into evidence of a skill.",
  },
  {
    code: "intern-011",
    category: "Internship",
    difficulty: "advanced",
    questionType: "situational",
    question: "You notice a problem in a process the team follows. How do you raise it as an intern?",
    description:
      "A diplomacy-and-initiative question. The interviewer wants the balance: real observation, respectful channel, and awareness that the intern sees with fresh eyes but understands little context.",
    sampleAnswer:
      "The intern's dilemma: fresh eyes genuinely see things veterans have stopped noticing, but the intern also lacks the context that explains why things are the way they are — and most 'obvious problems' are actually trade-offs with history. So my sequence: first, understand before judging — I'd ask my mentor about the process with genuine curiosity: 'why do we do it this way?' — sometimes the answer is 'regulation', sometimes 'a 2 a.m. incident we still remember', and the question itself is free education; if the answer is 'no reason, it's just always been like that', that's my signal the observation is real. Second, package it as an observation, not a verdict: 'I noticed the deployment checklist is manual and takes about 40 minutes each release — is automation something that's been considered?' — not 'your process is inefficient', which insults the people who built it with the information they had. Third, offer labour, not just insight: 'I'd be happy to draft a script for that in my spare time if it's useful' — because the intern who volunteers to carry the fix is welcome everywhere, while the one who diagnoses from the sidelines is tolerated at best. Fourth, calibrate the channel: process observations go to my mentor privately; anything touching other teams or customers goes through my mentor, period — an intern emailing another department directly is how a small suggestion becomes a diplomatic incident. And the acceptance reality: even good ideas get 'no' because of timing, priorities, or history I can't see — I'd log it, mention it once more at a natural moment, and let it go. The goal isn't to have my idea adopted; it's to be the intern whose observations were so useful and so well-raised that they ask what I think.",
    keyPoints: [
      "Understand first — 'why do we do it this way?'",
      "Package as observation with specifics, never a verdict",
      "Offer to carry the work, not just the idea",
      "Channel discipline — through the mentor, never sideways",
      "Accept 'no' gracefully; build the reputation for next time",
    ],
    tips: "The line 'the intern who volunteers to carry the fix is welcome everywhere; the one who diagnoses from the sidelines is tolerated at best' is exactly the maturity signal this question exists to detect.",
  },
  {
    code: "intern-012",
    category: "Internship",
    difficulty: "advanced",
    questionType: "situational",
    question: "Your mentor is too busy to guide you. How do you keep making progress?",
    description:
      "A self-direction question. The interviewer wants to see ownership of your own internship — building a support network and escalation judgment, not waiting or drifting.",
    sampleAnswer:
      "First, a reframe I'd genuinely hold: a busy mentor is usually a sign I've joined real work, and learning to make progress without dedicated supervision is a professional skill, not a hardship — so my plan is to build a support structure rather than wait for one. Concretely: first, convert the mentor's time from default to scheduled: instead of interrupting whenever I'm stuck, I'd ask for a fixed fifteen-minute slot twice a week — 'Tuesday and Friday, anywhere in your calendar' — and arrive with a prioritised list; a predictable small commitment is dramatically easier for a busy person than open-ended availability, and my questions get better because I've batched and ranked them. Second, diversify my mentors: most problems don't need MY mentor — a senior engineer on the adjacent team, a former intern, the person who owns the documentation — and I'd build a small map of who's approachable for what; one good relationship with a peer-level teammate often covers 80% of day-to-day blockers. Third, make waiting impossible: I'd always keep a queue of three tasks — the active one I can do unaided, the one I'm blocked on, and background learning (docs, past PRs, the codebase) — so any stall converts into progress somewhere; the worst intern state is idle-with-a-question. Fourth, written updates as ambient mentoring: a short Friday note — what I did, what I learned, where I'm stuck — keeps the mentor informed at zero cost to their calendar and often gets an async answer better than a meeting. And the escalation judgement: if I'm blocked more than a day on something central, I'd tell my mentor exactly that — 'I've been stuck on X for a day; I don't want to burn more time' — because a busy mentor would rather unblock me for two minutes than discover a stalled week later.",
    keyPoints: [
      "Reframe — self-direction is the skill, not the hardship",
      "Scheduled small slots beat open-ended interruptions",
      "Diversify — map who's approachable for what",
      "A three-task queue makes waiting impossible",
      "Written weekly updates; escalate staleness early",
    ],
    tips: "The scheduled-slot move and the three-task queue are practical enough to reuse tomorrow — interviewers remember candidates who solve the stated problem with mechanics.",
  },
  {
    code: "intern-013",
    category: "Internship",
    difficulty: "advanced",
    questionType: "situational",
    question: "How would you prioritise multiple requests from different team members?",
    description:
      "A workplace-navigation question. The interviewer wants a real prioritisation method plus the communication skill of renegotiating with stakeholders — the intern version of a manager's problem.",
    sampleAnswer:
      "First, I'd get the requests out of my head and into a visible list — scattered requests feel equally urgent, and they never actually are. Then my method: for each request, I'd note three things — deadline, effort estimate, and who it's for. Prioritisation: deadlines first, but with a twist — small quick wins (under 30 minutes) I'd often do immediately, because a fast turnaround on the small thing builds the credibility that buys patience on the big thing. For the genuine collisions — two real tasks, both due tomorrow — the intern-specific answer is that I don't own the priority call: my mentor does. So I'd take the conflict to my mentor transparently: 'I have the API fix for X by tomorrow and the data pull Y asked for today — which should I sequence first?' — this isn't offloading; it's routing the decision to the person who knows what actually matters to the team, and it protects me from unknowingly deprioritising the thing that turns out to be a customer escalation. For requesters outside my mentor's team, I'd be honest about the queue rather than silently deprioritising: 'I can get to this by Thursday — I'm on a deadline task until then; if it's more urgent than that, please sync with my mentor' — respectful, transparent, and it never over-promises. And one lesson I'd bring from experience: the temptation is to accept everything enthusiastically and quietly fail at all of it — I'd rather be the intern who commits to what she can actually deliver, because reliability is the reputation that compounds; an over-promising intern isn't busy, they're unreliable with extra steps.",
    keyPoints: [
      "One visible list with deadline, effort, requester",
      "Quick wins first — small reliability buys big patience",
      "Real collisions route to the mentor, transparently",
      "Honest queue-positions with outside requesters",
      "Reliability over enthusiasm — never over-promise",
    ],
    tips: "The line 'an over-promising intern isn't busy, they're unreliable with extra steps' is the memorable close; routing collisions to the mentor shows you know you're inside a system.",
  },
  {
    code: "intern-014",
    category: "Internship",
    difficulty: "advanced",
    questionType: "motivation",
    question: "How would you turn an internship into a full-time offer?",
    description:
      "A strategy question testing professional awareness. The interviewer wants a concrete plan — deliver, integrate, be visible — without sounding like you're gaming the system.",
    sampleAnswer:
      "My strategy, in order of what I believe actually drives offers. First, the foundation is doing the work well — reliably, not spectacularly: teams convert interns who made their mentor's life easier every single week, and the reliability signal is consistency — estimates I hit, small tasks that need zero follow-up; one brilliant sprint followed by two careless ones reads as a gamble, not a hire. Second, be useful at the margins: I'd take the tasks nobody wants — documentation, bug triage, the tedious data work — because that's where interns become indispensable fastest, and it teaches the codebase better than any assignment. Third, act like a pre-hire, not a visitor: the difference is ownership — I'd raise problems, write things down for whoever comes next, think in terms of what the team needs rather than what the task says; permanent staff are people who leave things better than they found them, and I'd demonstrate that early. Fourth, build relationships deliberately: an offer is usually a group decision, so the engineer on the next team whose question I answered well is a vote; I'd make sure people know what I did — not bragging, but visible artifacts: clear PRs, a documented fix, a demo I gave. Fifth, ask the question directly, early: around mid-internship I'd sit with my manager and ask 'what would you need to see from me to recommend me for a full-time role?' — because that converts the offer from a mystery into an assignment list, and the question itself signals that I want it. And the honest caveat: some years there are no openings — that's beyond my control; what's in my control is leaving as the candidate they'd hire instantly if a seat appeared, and the network that says so.",
    keyPoints: [
      "Reliability over brilliance — consistency is the signal",
      "Take the tasks nobody wants — indispensable at the margins",
      "Ownership behaviour — leave things better, act pre-hire",
      "Relationships are the vote; visible artifacts tell the story",
      "Ask the manager directly what an offer requires — mid-internship",
    ],
    tips: "The mid-internship question — 'what would you need to see to recommend me?' — is the single most actionable move; closing with the no-openings honesty shows maturity rather than strategy-theatre.",
  },
  {
    code: "intern-015",
    category: "Internship",
    difficulty: "advanced",
    questionType: "situational",
    question: "You make a mistake that affects the team's work. What do you do?",
    description:
      "A mistake-handling question — often the true differentiator in internship interviews. The interviewer wants speed of disclosure, ownership, and repair — not the mortified silence interns default to.",
    sampleAnswer:
      "The scenario I'll use actually happened: during a group project, I made what seemed a safe cleanup — deleted some old files — and it turned out a data script depended on them; the next morning, our data pipeline broke. What I learned, and what I'd do in a company: first, disclose fast — my instinct was to fix it quietly before anyone noticed, which is the amateur move: the longer a mistake stays hidden, the more expensive it gets, and teams trust the person who says 'I broke X, here's what I know so far' within minutes — speed of disclosure is the actual test of character, not the mistake. Second, report with structure: what happened, what the impact is, what I've already tried, what I need — 'I deleted files A and B at 6 p.m.; the pipeline's failing at the aggregation step; I'm restoring from yesterday's backup now; I'll need you to check the reconciliation once it runs' — a panicky apology without information is just noise; ownership plus a plan is what a team can work with. Third, fix it and stay on it — I'd see the repair through, including the boring verification, and not hand off the cleanup. Fourth, the blameless lesson: afterward, I'd propose the systemic fix — in my case, our real problem was no dependency documentation and no backup routine; I wrote both, and the mistake became the reason the next one couldn't happen. Fifth, the calibration: I'd neither spiral — one mistake handled well often improves standing, because now the team knows how I behave under real conditions — nor repeat the class of it: I'd write the lesson down and change the habit. Interns who never make mistakes aren't working on anything real; the ones who get offers are the ones who make them visible and repairable fast.",
    keyPoints: [
      "Disclose fast — hiding multiplies the cost",
      "Structured report — impact, cause, action, what you need",
      "Stay on the repair through verification",
      "Propose the systemic fix so the class of error can't recur",
      "Calibrated — no spiral, no repeat; real work involves mistakes",
    ],
    tips: "The line 'speed of disclosure is the actual test of character, not the mistake' is the thesis; the real story with the quiet-fix temptation resisted makes it credible.",
  },
]
