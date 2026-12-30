import type { InterviewQuestionSeed } from "./types"

/**
 * Business & Management — 15 questions
 * biz-001…biz-005 beginner · biz-006…biz-010 intermediate · biz-011…biz-015 advanced
 */
export const businessManagementQuestions: InterviewQuestionSeed[] = [
  {
    code: "biz-001",
    category: "Business & Management",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What is the difference between a manager and a leader?",
    description:
      "A classic first-question-in-management-interviews. The interviewer checks conceptual clarity — and whether you understand the two roles complement rather than compete.",
    sampleAnswer:
      "A manager's core job is to run a system well: planning, allocating resources, tracking performance, and ensuring today's work is delivered reliably — management is about order and consistency. A leader's job is to set direction and move people toward it: painting a vision of the future, inspiring belief, and creating change — leadership is about movement and transformation. The distinction shows in tools: managers have budgets, schedules and processes; leaders rely on influence, trust and meaning. But framing them as opposites is where people go wrong — the best managers lead, and the best leaders manage. A team with pure management and no leadership executes efficiently toward nowhere; pure leadership without management produces energy that dissolves into chaos. In my experience as coding club president, I learned both sides personally: the vision (workshops over lectures) got people excited, but the schedule, the delegated owners and the follow-up checklist were what actually made events happen.",
    keyPoints: [
      "Manager — planning, resources, consistency, order",
      "Leader — vision, influence, change, movement",
      "Tools differ — processes vs trust and meaning",
      "They complement — the best do both",
      "Personal example showing you've exercised both",
    ],
    tips: "Avoid the cliché 'managers do things right, leaders do the right thing' without a story — pair any framework with a moment you wore each hat.",
  },
  {
    code: "biz-002",
    category: "Business & Management",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is SWOT analysis and how do you use it?",
    description:
      "A strategy fundamentals question. The interviewer wants correct definitions — and the more important insight: SWOT is only useful when it leads to decisions.",
    sampleAnswer:
      "SWOT organises a situation into four quadrants: Strengths and Weaknesses — internal factors you control — and Opportunities and Threats — external factors the environment presents. A strength might be a strong brand or proprietary technology; a weakness, thin cash reserves; an opportunity, a rival's exit or an emerging market; a threat, new regulation or a substitute product. But the common failure is treating SWOT as a list and stopping there — a filled grid that decides nothing is decoration. The value comes from the cross-connections: use strengths to capture opportunities (SO strategies); fix or shield weaknesses that expose you to threats (WT strategies). For example, a food startup I analysed had a strength in taste and loyal local customers (S) and an opportunity in delivery apps (O): the SO strategy was an app-exclusive launch bundle; its weakness — no delivery experience (W) — against the threat of negative reviews (T) meant partnering with an experienced cloud kitchen rather than building logistics. That's how SWOT earns its place: it forces a conversation about where to play and what to fix, before resources are committed.",
    keyPoints: [
      "Four quadrants — internal S/W, external O/T, with examples",
      "SWOT must lead to strategy, not just listing",
      "Cross-quadrant strategies — SO, WO, ST, WT",
      "Concrete example applying the connections",
      "Use it before committing resources",
    ],
    tips: "The phrase 'a SWOT that doesn't lead to a decision is decoration' shows you think beyond the textbook grid.",
  },
  {
    code: "biz-003",
    category: "Business & Management",
    difficulty: "beginner",
    questionType: "situational",
    question: "How do you prioritise tasks when everything seems urgent?",
    description:
      "A personal-effectiveness question that every manager asks eventually. The interviewer wants a real method plus the maturity to negotiate priorities rather than silently drown.",
    sampleAnswer:
      "First I make the chaos visible: dump every task into one list, because scattered urgency is a perception problem — often half the list isn't actually urgent. Then I apply two filters: impact and deadline, an Eisenhower-style sort — urgent-and-important first, important-but-not-urgent gets scheduled time so it never becomes a crisis, urgent-but-small gets batched or delegated, and the rest gets dropped deliberately. When two genuine emergencies collide, I rank by consequence: which failure hurts a customer, a commitment, or the team most? Then — and this is the part most people skip — I renegotiate: I tell stakeholders the realistic picture early ('these two are due the same day; which slips or who else can take one?') instead of heroically attempting both and delivering one late. During my internship I had a bug fix, a demo prep and a report due in one day; I negotiated the report to end-of-day, blocked focus time for the bug, and the demo survived. The lesson I carry: silent overcommitment is the real failure — renegotiating expectations early is not a weakness, it's professional honesty.",
    keyPoints: [
      "Make everything visible in one list first",
      "Impact + deadline framework — Eisenhower-style sorting",
      "Rank collisions by consequence, not by who shouts loudest",
      "Renegotiate with stakeholders early — never silently overcommit",
      "Protect important-but-not-urgent work from becoming tomorrow's crisis",
    ],
    tips: "Have a real collision story with its resolution — the renegotiation habit is what interviewers specifically listen for.",
  },
  {
    code: "biz-004",
    category: "Business & Management",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What makes a team successful?",
    description:
      "Tests whether your model of teamwork goes beyond 'talented people'. The interviewer wants system thinking — goals, roles, trust, accountability — plus a real team you observed.",
    sampleAnswer:
      "Talent is overrated in team success — I've seen brilliant individuals produce nothing together. What makes teams work is a system. First, a shared, unambiguous goal: when everyone knows what winning looks like, decisions make themselves. Second, clear ownership: every piece of work has exactly one accountable owner — shared responsibility means no responsibility. Third, complementary roles — the doer, the critic, the finisher — which is what Belbin found studying real teams: balance beats a team of identical stars. Fourth, psychological safety, which Google's own research identified as the top predictor: people must be able to ask questions, admit mistakes and challenge the leader without fear — a team where the junior stays silent about a flaw is failing even when it feels harmonious. Fifth, a rhythm of honest review: short regular check-ins to keep the work visible, and blameless retrospectives so the system improves. On my hackathon team, our comeback started exactly there — after a blaming argument we switched to 'what will we change in the next 12 hours', and the team transformed. And one thread under all five: the leader models the behaviour — teams copy what's done, not what's said.",
    keyPoints: [
      "Shared unambiguous goal first",
      "Clear ownership — one accountable owner per piece",
      "Complementary roles over identical talent",
      "Psychological safety — reference Google's findings",
      "Rhythm of check-ins and blameless retrospectives",
    ],
    tips: "Cite one research finding (Google's Project Aristotle or Belbin) then immediately ground it in a team you were on — theory plus scars.",
  },
  {
    code: "biz-005",
    category: "Business & Management",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is delegation and why does it matter?",
    description:
      "A management fundamentals question with a trap: candidates who describe delegation as 'assigning tasks' reveal they've never managed. The interviewer wants outcome-ownership, not task-chasing.",
    sampleAnswer:
      "Delegation is transferring ownership of an outcome — not just assigning a task. Assigning says 'do X by Friday'; delegating says 'this problem is yours: the goal is Y, the constraints are these, decide the how yourself and report back'. It matters for three reasons. For the manager: it breaks the ceiling where everything routes through one person — a manager doing their team's work is a bottleneck with a title, and their capacity caps the team's. For the team member: ownership is where growth happens — people develop judgement by making decisions, not by following instructions; that's how successors are built. For the organisation: it builds redundancy, so success doesn't depend on one irreplaceable person. Done well, it has structure: explain the why, define success and boundaries, agree checkpoints — monitoring progress without hovering — and stay available without taking the problem back at the first stumble. My first experience delegating was messy: I handed off event sponsorship with no checkpoint and discovered silence doesn't mean progress. The second time I set two review points, and it went smoothly — I learned that delegation isn't abandoning work, it's designing supervision light enough to grow someone and tight enough to catch failure early.",
    keyPoints: [
      "Delegation = transferring outcome ownership, not tasks",
      "Frees the manager from being the bottleneck",
      "Grows people — judgement develops through decisions",
      "Structure it — why, success criteria, checkpoints",
      "Monitoring without hovering; don't take it back at the first stumble",
    ],
    tips: "The line 'a manager doing the team's work is a bottleneck with a title' plus your own messy-first-then-fixed story is a strong, honest answer.",
  },
  {
    code: "biz-006",
    category: "Business & Management",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How would you motivate an underperforming team member?",
    description:
      "A people-management core question. The interviewer tests whether you diagnose before acting — and whether you balance support for the person with standards for the team.",
    sampleAnswer:
      "I'd diagnose before prescribing, because underperformance has different causes needing different responses. A private, curious conversation comes first: 'I've noticed the last two deliverables slipped — help me understand what's going on.' Then listen for the category. Skill gap: they want to do well but can't — the response is training, pairing, temporarily narrowing their scope until capability builds. Clarity gap: they're unclear on expectations or priorities — that's my failure as a manager, fixed by explicit goals and written success criteria. Motivation gap: personal issues, burnout, feeling their work doesn't matter — response is real listening, workload adjustment where possible, and reconnecting their work to visible impact. Will gap: they could and know how, but choose not to — that's an honest standards conversation: the expectation stays, support is offered, and consequences are made clear and documented. Throughout, two guardrails: the conversation stays private — no public correction, ever; and the team's standard stays non-negotiable — motivating one person never means quietly lowering the bar for everyone. Most underperformance I've seen is actually the middle two: people drowning without either clarity or a sense of mattering — and both are cheaper to fix than replacing someone.",
    keyPoints: [
      "Diagnose first — private, curious conversation",
      "Four gaps — skill, clarity, motivation, will — each with a response",
      "Clarity gap is the manager's failure — own it",
      "Private always; team standard non-negotiable",
      "Fix beats replace — most cases are solvable",
    ],
    tips: "The four-gaps framework (skill, clarity, motivation, will) is memorable and shows diagnostic thinking — interviewers hire managers who diagnose.",
  },
  {
    code: "biz-007",
    category: "Business & Management",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Describe a time you managed a project with a tight deadline.",
    description:
      "A project-execution STAR question. The interviewer wants evidence you can plan backwards, cut scope deliberately, and communicate under pressure — not just 'work hard and deliver'.",
    sampleAnswer:
      "Situation: our team had to deliver a client demo of our app in three weeks when the original plan allowed six — the client moved their board meeting forward. Task: as project lead, I had to re-plan without burning the team out or shipping something broken. Action: I re-planned backwards from the deadline — we defined the minimum demo path: the three flows the client's board would actually see — and cut everything else into a 'post-demo' list, with the team's agreement so the cuts felt owned, not imposed. I broke the three weeks into weekly checkpoints with demo-able milestones, so drift would be visible within days, not at the end. I blocked two hours of daily deep-work where no meetings were allowed, moved status updates to written posts to cut meeting load, and gave the client one honest mid-point preview with a small expectation adjustment, which they appreciated more than a surprise. When a teammate fell sick in week two, we re-sequenced his task rather than re-assigning it cold. Result: we delivered the demo on time, the board approved a pilot, and the post-demo list became our roadmap for the next month. My takeaway: tight deadlines are won by scope discipline and early visibility, not overtime.",
    keyPoints: [
      "STAR structure with real stakes",
      "Plan backwards from the deadline — define the minimum path",
      "Cut scope deliberately and with team ownership",
      "Short checkpoints — make drift visible early",
      "Result quantified + the lesson: scope discipline over overtime",
    ],
    tips: "The phrase 'define the minimum demo path' shows strategic cutting; interviewers distrust heroic-all-nighter answers — disciplined answers get hired.",
  },
  {
    code: "biz-008",
    category: "Business & Management",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How do you handle resistance to change in an organisation?",
    description:
      "A change-management question. The interviewer wants empathy for why people resist, participation over imposition, and realism about pace.",
    sampleAnswer:
      "First, I take resistance seriously as information rather than treating it as obstruction — people resist change for rational reasons: loss of competence ('my skills become obsolete'), loss of status, distrust born of past changes that went badly, or genuine knowledge of local realities the plan ignores. The mistake I try to avoid is selling harder when the answer is listening better. My approach: start with the why and let people react to it honestly — resistance voiced early is cheap; resistance suppressed becomes sabotage at rollout. Involve the resistors in the design: the person who will run the new process should shape the new process — they gain ownership, and their objections surface while they're still fixable. Make early adopters visible — a respected sceptic who converts is worth more than ten enthusiasts who were never in doubt. Sequence wins deliberately — pick a first site or team where the change can show a visible, quick improvement. And equip people: training before go-live, so nobody meets the change feeling incompetent. Where resistance persists after honest engagement, I name the standard: the decision has been made with your input; being part of the solution is the role now. In my club's format change, the loudest opponent became our best workshop host once his objections shaped the logistics.",
    keyPoints: [
      "Treat resistance as information — diagnose the reason",
      "Explain why; let objections surface early",
      "Involve resistors in design — converts over enthusiasts",
      "Sequence visible early wins; train before go-live",
      "After honest engagement, hold the standard",
    ],
    tips: "The story of converting your loudest opponent is the memorable close — interviewers believe conversion stories over philosophy.",
  },
  {
    code: "biz-009",
    category: "Business & Management",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How would you resolve a dispute between two team members?",
    description:
      "An interpersonal-conflict question. The interviewer wants fairness, a structured process, and — the part candidates miss — resolution that addresses the system, not just the argument.",
    sampleAnswer:
      "I'd intervene early — conflicts left alone don't resolve, they recruit. My process: first, hear each person separately, fully — separately removes performance pressure, and I'm listening for the underlying interest beneath each position: 'he never shares updates' is usually about respect, workload, or feeling excluded from decisions. Second, define the problem in neutral, work-terms: it's rarely 'personality clash' — it's an unclear ownership boundary, a broken handoff, or competing incentives — and if I can name the mechanism, it can be fixed. Third, bring them together with ground rules: each side restates the other's view to their satisfaction before responding — this alone dissolves a remarkable share of disputes, since most conflict is misheard conflict. Fourth, agree the fix: if it's a boundary problem, we redraw the RACI; if it's a communication problem, we agree the update rhythm; the fix is concrete and owned. Finally, follow up within a couple of weeks — unresolved conflict recurs with interest. And the manager's reflection: recurring disputes between the same people usually point at something I control — unclear roles or incentives pitting them against each other. I once resolved a design-vs-development standoff that turned out to be neither side's fault: the deadline rewarded different behaviours for each team — the real dispute was with the structure, not each other.",
    keyPoints: [
      "Intervene early — don't let it fester",
      "Hear each side separately — find interests under positions",
      "Name the neutral, systemic problem — rarely pure personality",
      "Joint session with restating rules; concrete agreed fix",
      "Follow up; fix the structure if it keeps producing conflict",
    ],
    tips: "The insight 'the real dispute was with the structure' shows you fix systems, not just moods — that's a management-hire signal.",
  },
  {
    code: "biz-010",
    category: "Business & Management",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "What is your approach to decision-making — data or intuition?",
    description:
      "A false-dichotomy question. The interviewer wants a calibrated answer: when data decides, when judgement must, and how you make intuition auditable.",
    sampleAnswer:
      "I reject the framing as either-or, because they answer different questions. My starting hierarchy: if quality data exists, it wins — data for measurable, repeatable decisions: pricing, channel spend, which feature ships first, where the bottleneck is. Data beats intuition precisely where intuition is weakest — we systematically overestimate our own ideas. But data has limits: it describes the past, it's silent on unprecedented situations, and it can be biased by what was easy to measure. So when data is thin — a market that doesn't exist yet, a hire with no track record in the exact role, a call under time pressure — judgement must lead. The discipline I bring is making intuition auditable: name the assumption behind the gut call, and convert it into the cheapest possible test. A quick pilot, a trial project, a one-week experiment — intuition proposes, small experiments decide. And I've learned to notice the specific situations where my own intuition degrades: when I'm tired, when I'm personally invested, when everyone around me agrees too easily. So my honest answer: data decides what it can, intuition acts where it must, and experiments bridge the gap — the worst option is dressing a feeling up as a fact, or hiding behind data to avoid the responsibility of judgement.",
    keyPoints: [
      "Data first where it exists — measurable, repeatable calls",
      "Data's limits — past-focused, silent on the new, bias-prone",
      "Judgement leads when data is thin or urgent",
      "Make intuition auditable — name assumptions, test cheaply",
      "Know when your own judgement degrades",
    ],
    tips: "The phrase 'intuition proposes, experiments decide' is the sophisticated middle — say it and then show a moment you tested your own gut feeling.",
  },
  {
    code: "biz-011",
    category: "Business & Management",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How would you turn around a loss-making business unit?",
    description:
      "A turnaround strategy question. The interviewer wants a sequenced diagnosis-to-execution plan — quick cash wins, structural fixes, and the honesty to consider exit.",
    sampleAnswer:
      "A turnaround starts with truth, so week one is diagnosis, not action: segment the unit's P&L by product, customer and channel to find where profit actually lives — most loss-making units contain a profitable core drowning in cross-subsidies. Simultaneously, secure cash runway — a turnaround needs months, and cash gives you the right to have them. Phase two is stabilisation: stop the bleeding with the fast levers — renegotiate supplier terms, cut discretionary spend, reprice or exit the worst contracts. This isn't the strategy yet; it's buying room for it. Phase three is the structural decision: refocus on the profitable core and the credible path to scale it; fix pricing that's been buying volume at negative margins; and make the honest portfolio call — if no segment earns its cost of capital even under a realistic plan, recommend divestment or closure before it drags the parent down. Phase four is rebuilding the engine: the management layer first — a unit rarely recovers with the team and habits that sank it; then re-engage the surviving staff with a visible early win and a simple scorecard everyone can see weekly. Turnarounds fail in two familiar ways: cutting so deep that capability leaves with fat, and announcing a strategy the organisation has heard three times before. Credibility — small promises, visibly kept — is the actual currency of recovery.",
    keyPoints: [
      "Diagnosis first — segment the P&L, find the profitable core",
      "Stabilise — secure cash runway before strategy",
      "Structural fixes — refocus, repricing, portfolio honesty",
      "Rebuild the management layer and the operating rhythm",
      "Credibility through visible early wins — promises kept",
    ],
    tips: "Saying 'recommend closure if nothing earns its cost of capital' shows you serve the business, not the plan — interviewers trust candidates who can recommend their own strategy's death.",
  },
  {
    code: "biz-012",
    category: "Business & Management",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How do you build and sustain a culture of accountability across departments?",
    description:
      "A senior organisational question. The interviewer wants systems thinking — accountability as designed, not demanded — plus real mechanisms that survive politics.",
    sampleAnswer:
      "Accountability isn't a poster value; it's an architecture. First foundation: single-point ownership — every objective and every project has exactly one named owner, because shared accountability is the organisational form of no accountability. Departments can contribute; only a person can be answerable. Second: unambiguous success criteria — 'improve customer experience' is a wish; 'NPS from 32 to 45 by Q3, owned by Priya' is accountability. Third: visible scoreboards — the same metrics posted where everyone sees them weekly, so status is a fact, not a narrative; nothing erodes accountability faster than private scorecards negotiated after the fact. Fourth: the meeting discipline where it lives or dies — a weekly rhythm where owners report progress against their own commitments: green says what's next, amber asks for the plan and the needed help, red triggers support or intervention — and crucially, the leader reacts to early honesty with help and to concealment with consequence, because the first time a messenger is shot, reporting becomes fiction. Fifth: no structural conflicts of interest — you cannot ask a department to hit a volume target and a quality target that punish each other; misaligned incentives are accountability's silent killer. Finally, model it from the top — the leader who says 'I set that wrong target; here's what I'm changing' licenses everyone else's honesty. Blame is what weak organisations substitute for accountability.",
    keyPoints: [
      "Single named owner per objective — not departments",
      "Unambiguous, measurable success criteria",
      "Visible public scorecards — status as fact",
      "Weekly rhythm: green/amber/red — help honest ambers, punish concealment",
      "Aligned incentives and a leader who models owning mistakes",
    ],
    tips: "The distinction 'blame looks backward, accountability looks forward' and 'the first time a messenger is shot, reporting becomes fiction' are the lines that land with senior interviewers.",
  },
  {
    code: "biz-013",
    category: "Business & Management",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How would you balance short-term profitability with long-term investment?",
    description:
      "A capital-allocation question at the heart of management. The interviewer wants a framework, a mechanism for protecting long-term bets, and awareness of the failure modes in both directions.",
    sampleAnswer:
      "The failure modes are symmetrical: harvest everything and the business quietly dies — ask any company that cut R&D for a decade of 'record years'; or invest everything and run out of runway before the future arrives. Balance needs structure, not intention. My mechanism: treat profits as an allocation problem with explicit buckets — keep the base business healthy (maintenance capex, pricing, cost discipline); fund a small number of growth bets protected by name, with dedicated budgets and multi-year horizons so a single bad quarter can't quietly eat them; and hold a reserve for shocks. The rules that make it survive reality: every bet has pre-agreed stage gates — funding continues on evidence, not enthusiasm, so the long-term bucket funds experiments, not sunk-cost monuments. Quarterly reviews ask one question per bet: 'knowing what we know now, would we start this today?' — the honest answer kills zombies that 'long-term thinking' often protects. And I protect the core's health with guardrails: if base margin falls below X, bets pause first, not payroll. The signals I'd watch: growth bets starving (all underspend = fear), or the core decaying while dashboards look fine (pricing power leaking, churn rising). Amazon's 'willing to be misunderstood for long periods' is the famous extreme — the discipline that made it work was the gate structure, not the slogan.",
    keyPoints: [
      "Both failure modes — harvest-to-death and starve-before-arrival",
      "Explicit allocation buckets — core health, protected bets, reserve",
      "Stage gates — evidence-based continuation, kill zombies",
      "Guardrails — bets pause before the core bleeds",
      "Watch for starving bets or silently decaying core",
    ],
    tips: "The question 'would we start this today?' and the zombie-bets point show real portfolio discipline — most candidates only recite 'Amazon invests long-term'.",
  },
  {
    code: "biz-014",
    category: "Business & Management",
    difficulty: "advanced",
    questionType: "strategy",
    question: "Design a strategy for entering a new, competitive market.",
    description:
      "A strategy-design question testing structured thinking: market selection logic, differentiation, entry sequencing and honest kill criteria.",
    sampleAnswer:
      "I'd start by asking whether to enter at all, because entry is a choice, not a default: what's the right to win — an asset, capability or cost advantage that travels into this market? A company entering without an answer is buying a lottery ticket. Then define the market slice: full-market entry against entrenched incumbents is usually suicide; I'd choose a segment where incumbents are structurally weakest — a geography they underserve, a price tier they ignore, or a use case their model can't reach. The wedge: enter where we're different, not where we're cheaper — price wars against incumbents with deeper pockets end predictably. Sequencing matters more than ambition: land the beachhead segment, prove unit economics there, then expand adjacently — each stage funded by the last. Distribution is the real battle in competitive markets, so I'd pick channels incumbents can't copy without breaking themselves — direct-to-consumer when they're locked to dealers, or vice versa. Pricing: enter with clear value framing, never loss-leader desperation. And the honest part: define kill criteria before starting — the metrics and timeline that say the thesis was wrong — because sunk-cost entries are how companies bleed into new markets. Finally, speed of learning beats perfection of plan: ship the wedge, instrument everything, iterate weekly. Great entries look like experiments with an escape hatch, not moonshots with a press release.",
    keyPoints: [
      "Right to win first — why us, in this market?",
      "Choose the weakest segment — not the whole market",
      "Wedge on differentiation, not price war",
      "Sequencing — beachhead, unit economics, adjacent expansion",
      "Kill criteria upfront — and instrumented fast learning",
    ],
    tips: "Ask one clarifying question (which market, what asset?) before answering — senior interviewers score the question as highly as the answer.",
  },
  {
    code: "biz-015",
    category: "Business & Management",
    difficulty: "advanced",
    questionType: "situational",
    question: "How would you manage stakeholders with conflicting interests during a major restructuring?",
    description:
      "The capstone stakeholder question. The interviewer wants a map (power × interest), differentiated strategies per group, sequencing, and the realism that restructuring creates losers.",
    sampleAnswer:
      "First, map the stakeholders honestly — power and interest — because treating everyone equally is how you satisfy no one: the board and CFO need financial credibility; middle managers fear losing kingdoms; employees fear losing jobs; customers fear service gaps; regulators watch for process violations. Second, acknowledge the truth senior people avoid saying: restructuring creates real losers, and pretending otherwise destroys trust. Strategy per group: for decision-shapers, lead with numbers — the cost of not restructuring — and give them visible authorship of the design, because people support what they help create. For the anxious middle, the key is honest early communication about what's decided, what's not, and when they'll know — vacuum-filling rumours do more damage than bad news. For employees facing change, dignity in process: generous notice, transition support, and consistency between what's said in the town hall and what happens Friday. For customers, insulate them: the restructuring must be invisible in their experience — single owners for continuity during transition. Sequencing: never announce and execute simultaneously — brief the inner circle under confidence, prepare managers with scripts before the broad announcement lands, then execute fast, because prolonged uncertainty is the most expensive phase. And throughout: one source of truth, updated weekly, because in a vacuum every stakeholder writes their own story. The deepest lesson: in restructurings, trust is the currency — spent in the first fortnight, and almost impossible to mint afterwards.",
    keyPoints: [
      "Map power × interest — differentiate strategies",
      "Acknowledge real losers — honesty over spin",
      "Decision-shapers get authorship; managers get scripts before announcements",
      "Insulate customers; dignity for affected employees",
      "One source of truth; execute fast — uncertainty is the costliest phase",
    ],
    tips: "The phrases 'vacuum-filling rumours cost more than bad news' and 'trust is spent in the first fortnight' carry the experience signal — back them with a real example you observed.",
  },
]
