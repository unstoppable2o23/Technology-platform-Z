import type { InterviewQuestionSeed } from "./types"

/**
 * Design — 15 questions
 * des-001…des-005 beginner · des-006…des-010 intermediate · des-011…des-015 advanced
 */
export const designQuestions: InterviewQuestionSeed[] = [
  {
    code: "des-001",
    category: "Design",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is design thinking?",
    description:
      "A fundamentals question. The interviewer wants the stages with the underlying logic — human-centred, iterative, bias to action — not just the five circles.",
    sampleAnswer:
      "Design thinking is a human-centred approach to problem-solving: start from what users actually need, not what we assume they need, and iterate toward solutions through making rather than debating. The classic five stages: empathise — observing and interviewing real users in their context; define — synthesising those observations into a sharp problem statement, because a well-framed problem is half-solved; ideate — generating volume and variety of ideas before judging them, quantity before quality; prototype — turning ideas into cheap, testable artefacts, even paper sketches, because a rough thing people react to beats a perfect thing in your head; test — putting it in front of users, watching real behaviour, and looping back — the stages are a dance, not a ladder, and revisiting define after testing is normal. The deeper shift is epistemological: traditional problem-solving analyses its way forward; design thinking experiments its way forward — where the problem itself is uncertain, you can't plan the answer, you can only learn your way to it. Two principles hold it together: radical collaboration across disciplines, and the bias to action — show, don't tell. In my own project work, the discipline that proved most valuable was falling in love with the problem, not the first solution — the brief's stated request was a new feature, but shadowing users showed they actually needed the existing flow simplified, which was both cheaper to build and better received.",
    keyPoints: [
      "Definition — human-centred, iterative problem-solving",
      "Five stages — empathise, define, ideate, prototype, test",
      "The logic — learn by making; stages loop, not linear",
      "Distinguishes it from analysis-only problem solving",
      "A real example where the process changed the answer",
    ],
    tips: "The line 'fall in love with the problem, not the first solution' is the memorable close — pair it with a project where redefining the problem beat building the requested feature.",
  },
  {
    code: "des-002",
    category: "Design",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is the difference between UX and UI?",
    description:
      "The most-asked beginner design question. The interviewer wants a crisp, non-condescending answer that shows you know they're different disciplines that depend on each other.",
    sampleAnswer:
      "UX — user experience — is the whole discipline of how a product works for the person using it: the research that uncovers needs, the information architecture that decides where things live, the flows that determine how a task gets done, the usability that decides whether it feels effortless or infuriating. It answers 'can the user achieve their goal, and how does it feel along the way?' UI — user interface — is the layer the user actually sees and touches: the buttons, typography, colours, spacing, the visual decisions that make the structure legible and the interactions perceivable. A good analogy: if a product were a house, UX is the floor plan — where rooms are, how you move between them; UI is the lighting, materials and door handles — the part that makes the plan pleasant and intuitive. They're constantly confused because the boundary is invisible to users, but they fail differently: a product can have gorgeous UI on top of broken UX — beautiful screens that lead nowhere, one-tap payments that take eight screens — and it can have sound UX with ugly UI — flows that work but feel cheap and erode trust. In my own work I start UX-first: structure before surface — because polishing visuals on the wrong flow is painting a house with bad foundations. But I'd resist any hierarchy war between the two: the best products need both — an interface that's a pleasure to touch, wrapped around an experience that makes sense.",
    keyPoints: [
      "UX — structure, flows, research, 'does it work?'",
      "UI — visual and interactive layer, 'does it feel right?'",
      "The house analogy — floor plan vs lighting and materials",
      "How each fails without the other",
      "Your working order — structure before surface",
    ],
    tips: "The failure examples (beautiful screens leading nowhere / ugly flows that work) prove you've seen both failure modes — that's what separates understanding from vocabulary.",
  },
  {
    code: "des-003",
    category: "Design",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "How do you approach a new design brief?",
    description:
      "A process question. The interviewer wants discipline before pixels — understanding the problem, constraints, success criteria — plus a real example.",
    sampleAnswer:
      "Before touching any design tool, I interrogate the brief itself, because most bad design is a well-executed answer to the wrong question. My sequence: first, clarify the objective in one sentence — what should change for whom? 'Redesign the homepage' isn't a brief; 'help first-time visitors understand what we do within 10 seconds' is. Second, surface the constraints: deadline, budget, brand rules, technical limits, and the political ones — who signs off, what has failed before, what must not change. Third, understand the users: research whatever exists — analytics, past studies, support tickets — and talk to actual users if at all possible; even five conversations beat a hundred assumptions. Fourth, define success criteria with the stakeholder in measurable terms: 'task completion above 80%', 'signup conversion up', because without an agreed definition of success, every review becomes a matter of taste. Fifth, only then explore: quick concepts — I'd show two or three distinct directions early rather than polishing one, because direction is a conversation, not a decree. Then prototype, test, iterate. A real example: my club-event poster brief turned out, after questions, to be a registration problem — the posters were fine; nobody knew signing up was open, so the actual deliverable became a deadline-driven design with one dominant call-to-action, and registrations tripled. The habit underneath it all: a brief is a hypothesis about what's needed, and my first job is testing the hypothesis before beautifying it.",
    keyPoints: [
      "Interrogate the brief before designing",
      "Constraints — technical, brand, deadline, political",
      "User research — even five conversations beat assumptions",
      "Measurable success criteria agreed with the stakeholder",
      "Explore multiple directions before polishing",
    ],
    tips: "The poster-that-was-really-a-registration example is the pattern to follow — one story where questioning the brief changed the actual deliverable.",
  },
  {
    code: "des-004",
    category: "Design",
    difficulty: "beginner",
    questionType: "technical",
    question: "Why is typography important in design?",
    description:
      "A craft question. The interviewer wants to know whether you see type as the primary vehicle of meaning — readability, hierarchy, voice — not just decoration.",
    sampleAnswer:
      "Typography matters because in most interfaces and print, type IS the design — the majority of what users consume is text, so type decisions are experience decisions. Three functions. First, readability and legibility: whether users can comfortably extract meaning at all — size, line height, line length, contrast; small grey text on white is not a style, it's a usability failure, and ageing eyes are the default audience, not the exception. Second, hierarchy: typography is how a page tells you what to read first, second, and skim past — the sequence of sizes, weights and spacing forms an invisible map of importance; a well-set page can be understood at a glance before a single word is read. Third, voice: type carries emotional register before content does — a bank in a rounded playful typeface feels unserious; a wedding invite in condensed sans feels rushed; the typeface is the tone of voice, and it must match the message or the message loses. The craft details that mark a trained designer: consistent scale rather than arbitrary sizes, meaningful white space — space is not empty, it's what makes everything else legible — and restraint: one or two typefaces used with discipline beats five used with enthusiasm. I'd add the pragmatic point that wins respect from engineers: type choices are also performance and accessibility decisions — web fonts weigh megabytes, and font selection can silently break screen readers; so typography sits at the intersection of beauty, usability and engineering, which is exactly why it deserves the designer's closest attention.",
    keyPoints: [
      "Type IS the design — most content is text",
      "Readability — size, line height, contrast",
      "Hierarchy — the page's invisible map of importance",
      "Voice — typeface as tone of voice",
      "Craft markers — scale, white space, restraint",
    ],
    tips: "The line 'space is not empty — it's what makes everything else legible' plus the accessibility/performance point shows a designer who understands the whole system.",
  },
  {
    code: "des-005",
    category: "Design",
    difficulty: "beginner",
    questionType: "technical",
    question: "What makes a design 'user-friendly'?",
    description:
      "A principles question. The interviewer wants named heuristics — learnability, efficiency, feedback, error tolerance — with examples a non-designer would recognise.",
    sampleAnswer:
      "I'd define user-friendly as: a first-time user can succeed at their task without instructions, and a returning user can do it fast. The principles that get you there. Learnability: the design follows conventions users already know — the cart icon, the hamburger, underlined links; familiarity is a feature, not a lack of creativity, and 'discoverability' — the user can find what they need without hunting. Feedback: the system always tells the user what just happened — buttons press, pages load, forms confirm; the moment of silence after a click is where trust dies. Efficiency: shortcuts for frequent users — remember details, sensible defaults, minimal steps: a checkout that asks returning users to re-type their address isn't user-friendly, it's user-hostile. Error prevention and recovery: good design makes the wrong action hard — confirmations for destructive actions, constrained inputs — and when errors happen, plain-language messages that say what went wrong and how to fix it, not 'Error code 500'. Cognitive load: respecting attention — one primary action per screen, information revealed progressively, jargon banished. And the emotional layer people forget: user-friendly includes forgiving — the design assumes the user is busy, distracted and human, and never punishes them for it. The test I use: hand the design to someone with no context, say nothing, and watch — the moment they ask 'what do I do here?', the design has answered its own question. A good design's user manual is zero words long.",
    keyPoints: [
      "Definition — first-timers succeed, returners go fast",
      "Learnability — conventions and discoverability",
      "Feedback — the system narrates itself",
      "Error prevention and plain-language recovery",
      "Cognitive load; and the silent-observation test",
    ],
    tips: "The close — 'the moment they ask what do I do here, the design has answered its own question' — gives interviewers a line to remember you by.",
  },
  {
    code: "des-006",
    category: "Design",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How do you balance aesthetics with functionality?",
    description:
      "A classic design tension question. The interviewer wants a mature position — aesthetics as functionality, not versus it — plus a real trade-off you've made.",
    sampleAnswer:
      "I'd challenge the framing first: the two aren't rivals but different jobs on the same team — a beautiful product that doesn't work fails the user, and a functional product that's unpleasant fails the brand and often the task too, because aesthetics have measurable function: perceived ease-of-use, trust and credibility rise with visual polish — the aesthetic-usability effect is one of the most replicated findings in the field, so 'just make it work' undersells what aesthetics do. My working model: function defines the non-negotiables — the flows that must work, the content that must be readable, the performance that must hold; aesthetics operate within those constraints to make the functional thing desirable and the brand felt. When they genuinely collide, I triage by consequence: usability never loses to decoration — no drop-shadows on the expense of contrast; but pure utility never fully wins either — shipping grey wireframes because 'it works' is a false economy. A real case: my event-app design had a gorgeous map-based home screen, but testing showed first-time users didn't understand where to start; the aesthetic concept lost to a clearer task-first home — but I kept the map as a secondary tab, so the visual identity survived at lower stakes. The craft truth is that the best designers treat constraints as the raw material of elegance: 'design is not about how it looks and feels — design is how it works, and how it looks is how it works made visible.' My rule of thumb: make it work, then make it beautiful, then never let either regress — and when forced to choose in a demo, ship the working thing beautifully labelled, because a functioning ugly product can be reskinned, but a broken beautiful one is just a screenshot.",
    keyPoints: [
      "Reframe — aesthetics have measurable function",
      "The aesthetic-usability effect",
      "Function defines non-negotiables; aesthetics work within them",
      "Triage by consequence — a real trade-off case",
      "Constraints as the raw material of elegance",
    ],
    tips: "Owning one real story where your favourite visual idea lost to usability — and how you saved part of it — proves you can be trusted with the tension.",
  },
  {
    code: "des-007",
    category: "Design",
    difficulty: "intermediate",
    questionType: "technical",
    question: "Walk me through your design process for a mobile app screen.",
    description:
      "A process-articulation question. The interviewer wants a disciplined journey from brief to handoff — with the reasoning visible at each step.",
    sampleAnswer:
      "I'll use a checkout screen I designed. First: know the job — this screen exists to get one decision made, so I defined the primary action and the one thing that must never be obscured — in checkout, that's the pay button and the total. Second: content before chrome — I list every element that earns its place: items, total, payment method, and aggressively question the rest — the original request included a promo-code field that analytics showed 4% of users ever touched, so it became a collapsed link, restoring space to what mattered. Third: structure — low-fidelity first: grey boxes and real content; I never style before the layout is settled, because colours flatter bad structure and hide its problems. Fourth: the interaction states — every element designed across its life: default, loading, error, empty, success; a checkout that only shows its happy path is half-designed, and the error state is where trust is actually won — I designed the failed-payment state to clearly separate 'your payment failed' from 'your order status', because ambiguity there generates support tickets. Fifth: visual design — type hierarchy first, then spacing on a consistent grid, then colour and brand moments; decoration is the last 10%, applied to a structure that already works. Sixth: test with real users on the actual device — thumb reach decided the button placement, which no desktop mockup would have revealed. Seventh: handoff — annotated specs, edge cases and rationale documented, because a design the developer has to guess about comes back wrong. The through-line: at every step, the artefact gets more concrete, but the question stays the same — what is this screen for, and does every decision serve that?",
    keyPoints: [
      "Define the screen's one job and its primary action",
      "Content before chrome; audit every element's right to exist",
      "Low-fidelity structure before any visual styling",
      "Design all states — error and empty are half the work",
      "Test on device; handoff with rationale, not just pixels",
    ],
    tips: "Choosing one real screen and narrating it concretely — with a detail like the promo-code audit or thumb-reach testing — is far stronger than describing a generic process.",
  },
  {
    code: "des-008",
    category: "Design",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "How do you use feedback and critique to improve your designs?",
    description:
      "A craft-culture question. The interviewer wants a critique practice that extracts signal from opinion — and the maturity to not defend work pointlessly.",
    sampleAnswer:
      "My first rule: stop defending and start collecting — the moment I explain why a design choice is right, I've spent the critique defending rather than learning; so I open with the work's goal and the constraints, then stay quiet and take notes. Second: separate the signal types — 'I don't like the colour' is taste data about one person; 'I couldn't find the checkout' is task data about the design; 'it took me three tries' is performance data; the second and third outrank the first, always — and I probe vague reactions into specifics: 'it feels cluttered' becomes 'which element did you read first?', because a critique I can't act on is just weather. Third: watch for patterns across sources — one reviewer's note is an opinion, three users' same stumble is a defect; I weigh by proximity to the problem: users struggling with the task beat executives preferring the layout, and I'd say that respectfully with evidence. Fourth: I distinguish the problem from the solution in feedback — reviewers are usually right about what's wrong and often wrong about how to fix it: 'the button should be red' usually means 'I didn't notice the primary action' — and my job is to fix the problem, not to implement their patch. Fifth: close the loop — I document what changed and why, so the team learns the rationale, not just the outcome. My own calibration story: I once pushed back on three reviewers' 'confusing' verdict, believing they simply hadn't used it enough; user testing proved them right within the week — the lesson I carry: my attachment to a design is exactly proportional to my blindness about it, so I now treat critique as free user research.",
    keyPoints: [
      "Stop defending — collect, don't debate",
      "Separate taste data from task and performance data",
      "Patterns across reviewers; users outrank preferences",
      "Reviewers right about problems, wrong about solutions",
      "Close the loop with documented rationale",
    ],
    tips: "The calibration story — where you were wrong and the critics were right — is the most persuasive element; interviewers trust designers who've been humbled and learned.",
  },
  {
    code: "des-009",
    category: "Design",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How would you redesign a website's confusing navigation?",
    description:
      "A UX-specific scenario. The interviewer wants diagnostic method — find out WHY it's confusing before restructuring — plus the specific craft of IA.",
    sampleAnswer:
      "Before redesigning anything, I'd diagnose, because 'confusing navigation' has several distinct diseases with different cures. The diagnostic set: analytics — where do users bail, what pages have the highest exit, which paths dead-end; search logs — what people search for is what they couldn't find by browsing, which is a directly actionable list; a card sort — do users mentally group the content the way the menu does, because the usual root cause is that the navigation reflects the org chart, not the user's mental model; and quick usability tests on the current site — five users attempting real tasks exposes most structural failures. Then the redesign, guided by findings: restructure around user language — the mental model from the card sort becomes the menu, not internal jargon; flatten the hierarchy — users scan shallow and broad better than deep and narrow — the three-click rule is folk wisdom, but the truth behind it is that each level is a guess, and guesses fail; limit top-level items — working memory holds about seven, and five is better — the discipline is merging, not hiding. Fix the mechanics: persistent nav, current-location indication — breadcrumbs and highlighted states, so users always know where they are — clear labels: nouns beat cleverness, 'Pricing' not 'Invest'; and search as the escape hatch, prominently placed. Then validate: tree-test the new structure before designing it — same five users, can they find things now? — then A/B against the old nav on task success, not preference. The pattern I've found in most confusing navigations: too many items, labelled for insiders, in an order that mirrors departments — the cure is almost always fewer, plainer, user-ordered.",
    keyPoints: [
      "Diagnose first — analytics, search logs, card sort, tests",
      "Restructure around the user's mental model, not org chart",
      "Flatten hierarchy; limit top-level items",
      "Mechanics — breadcrumbs, labels as nouns, findable search",
      "Validate with tree tests and task success, not preference",
    ],
    tips: "Naming specific diagnostic tools — card sorting, tree testing, search-log mining — proves you'd discover the problem rather than decorate over it.",
  },
  {
    code: "des-010",
    category: "Design",
    difficulty: "intermediate",
    questionType: "technical",
    question: "What role does colour theory play in user behaviour?",
    description:
      "A colour psychology question with a known trap: overclaiming universal colour meanings. The interviewer wants real mechanisms — contrast, hierarchy, conventions — over myths.",
    sampleAnswer:
      "I'd start by separating colour's real, testable effects from colour-psychology folklore, because the honest answer is more useful than the myth. The folklore — 'red means urgency, blue means trust, green means money' — is too broad: meaning is cultural and contextual — red on an Indian wedding site is auspicious; on a bank card, it's declined. The mechanisms that reliably move behaviour: first, contrast and legibility — colour's most powerful behavioural effect is simply whether text can be read: insufficient contrast doesn't persuade anyone of anything; it loses them; this is why accessibility standards (WCAG contrast ratios) are behavioural, not aesthetic. Second, attention direction — colour is the loudest tool for saying 'look here': one saturated accent on an otherwise calm palette reliably pulls the eye, which is the entire logic of the primary call-to-action button — the discipline is one accent, used sparingly; a rainbow of emphasis emphasises nothing. Third, learned conventions — users bring years of training: blue underlined means clickable, green means success, red means error; fighting conventions to be original costs comprehension for a marginal aesthetic gain. Fourth, emotional register — palettes do set tone: warm versus cool, saturated versus muted shift how a product feels, which affects trust and willingness to act — the effect is real but softer than legibility and convention. And the behavioural biggie, colour blindness: about 8% of men can't rely on red-green distinctions — a form where errors are marked only in red fails silently for millions, so colour must always be redundant — paired with an icon, label or position. My working summary: colour's psychology is mostly convention plus contrast — the magic is less in hue choice than in hierarchy and discipline.",
    keyPoints: [
      "Separate folklore from mechanisms — culture and context matter",
      "Contrast and legibility as the strongest effect",
      "One accent for attention — the CTA logic",
      "Conventions users already learned — don't fight them",
      "Accessibility — colour must be redundant, never the sole signal",
    ],
    tips: "Debunking the universal red-equals-anger myth while grounding colour in contrast, convention and accessibility shows senior-level judgement — interviewers notice.",
  },
  {
    code: "des-011",
    category: "Design",
    difficulty: "advanced",
    questionType: "technical",
    question: "How would you design an accessible experience for users with disabilities?",
    description:
      "A WCAG-fluency question. The interviewer wants concrete techniques across disabilities — visual, motor, auditory, cognitive — and accessibility as design input, not afterthought.",
    sampleAnswer:
      "I'd treat accessibility as a design constraint from the first wireframe, not a compliance pass at the end — retrofitting is expensive and always partial. Organised by disability, the concrete techniques. Visual: colour contrast meeting WCAG AA (4.5:1 for body text); never colour alone to carry meaning — pair it with icons, labels or patterns; visible focus states for keyboard users — removing the outline without replacement is the web's most common accessibility vandalism; text that scales to 200% without breaking layout, and alt text that conveys function, not description — 'search' not 'magnifying glass icon'. Motor: every action reachable by keyboard alone in a logical order; generous hit targets — the touch standard is 44px, and it helps every thumb, not just tremors; no time limits, or generous ones, because timed pressure punishes everyone eventually; alternatives to precision gestures — drag-and-drop with buttons. Auditory: captions as standard — and live captions improving; transcripts for audio content; never information by sound alone. Cognitive and learning: plain language — short sentences, common words; consistent navigation across the whole product — predictability is cognition-friendly; error messages that say what to do, forms that forgive; and progressive disclosure — the complexity is available but not shoved forward. The professional practices that make it stick: testing with actual assistive technology — a screen reader session (NVDA is free) exposes in one hour what a checklist hides for months; automated checks (axe, Lighthouse) catch the mechanical issues but only roughly a third of the real ones; and the framing I use with teams: accessibility is usability at the extremes — curb cuts were built for wheelchairs and now every suitcase and pram uses them; designing for the edges makes the product better for everyone in the middle.",
    keyPoints: [
      "Accessibility as first-wireframe constraint, not retrofit",
      "Visual — contrast, redundant colour, focus states, scalable text",
      "Motor — full keyboard paths, 44px targets, no time pressure",
      "Cognitive — plain language, consistency, forgiving forms",
      "Test with real assistive tech — the curb-cut argument",
    ],
    tips: "Concrete numbers (4.5:1, 44px) and the NVDA-testing habit prove practical fluency; the curb-cut close is the argument that persuades teams.",
  },
  {
    code: "des-012",
    category: "Design",
    difficulty: "advanced",
    questionType: "technical",
    question: "How do you measure whether a design is successful?",
    description:
      "A design-metrics question. The interviewer wants operational thinking — task metrics, self-reported metrics, business metrics — and the humility of triangulation.",
    sampleAnswer:
      "I'd define success before designing — a design without agreed success criteria will be judged by taste, and taste is a losing battlefield. My metric stack has three layers. Behavioural — the strongest evidence: task success rate — can users complete the core journey; time-on-task — though with nuance: for a checkout, faster is better, for a content site, longer may mean engagement; error rate — wrong turns, form mistakes; and abandonment at each step — the funnel is a design X-ray. Self-reported — softer but irreplaceable for the why: usability testing with think-aloud reveals what numbers can't — the SUS score gives a comparable benchmark; post-task confidence and satisfaction answer 'would they return'. Business — the translation layer: conversion, activation, retention, support-ticket volume; a redesign that raises task success but doesn't move the business number was aimed at the wrong task. The method matters as much as the metrics: baseline before launch — without the before, every after is a story; and A/B tests for the honest ones — preference is not performance, so I'd measure what users do, not what they say they like. Two cautions I hold: dark patterns can spike short-term conversion while quietly destroying retention — a metric win that's an ethics loss; and local optimisation — making one screen brutal-efficient can hollow the journey around it; metrics need a journey view, not just a screen view. And the honest limit: metrics tell me THAT something happened, research tells me WHY — so my practice is always the pair: dashboards to detect, sessions with users to explain. The design is successful when both agree it is.",
    keyPoints: [
      "Agree success criteria before designing",
      "Behavioural — task success, time, errors, funnel abandonment",
      "Self-reported — think-aloud, SUS, confidence",
      "Business — conversion, retention, support volume",
      "Baseline + A/B; caution dark patterns and local optima",
    ],
    tips: "The dark-pattern caution and the 'dashboards detect, research explains' pairing show ethical and methodological maturity — the two things design interviews actually screen for.",
  },
  {
    code: "des-013",
    category: "Design",
    difficulty: "advanced",
    questionType: "situational",
    question: "What do you do when business goals conflict with user needs?",
    description:
      "The central professional tension of UX. The interviewer wants a mature position — reframe as short vs long term, find the alignment, and know when to escalate — not 'users always win'.",
    sampleAnswer:
      "The first move is reframe: most 'business vs user' conflicts are actually short-term revenue versus long-term revenue — a business that hurts users is eating its own future, because retention, word of mouth and trust are where compounding growth lives; so I start by looking for the alignment, and it exists more often than the framing suggests — forcing registration before showing value optimises a signup metric by starving the activation metric that actually predicts revenue. When the conflict is real, my process: quantify both sides — what does the dark pattern buy this quarter, and what does it cost in churn, support and brand — because 'users will hate it' loses arguments that 'this moves 90-day retention down, and here's the cohort data' can win; designers lose debates when they bring empathy to a numbers fight. Then negotiate the design space — most conflicts have versions that serve both: the intrusive upsell becomes a well-timed, well-designed one; the forced registration becomes progressive profiling — ask for one field now, more later; my job is to find that version and demonstrate it, because a designer who only says no gets bypassed, and one who says 'here's the version that gets you 80% of the business goal at 10% of the user cost' gets a seat. And the line that doesn't move: deceptive patterns — fake urgency, hidden costs, obstacles in front of cancellation — those aren't a business-user trade-off, they're fraud with extra steps, and I'd decline them explicitly and on the record. The escalation path when we genuinely can't agree: put the decision in writing with its expected trade-offs, and let the accountable business owner own it — that's not surrender; that's putting my professional objection where it can be read later. My experience: designers who are fluent in business outcomes become the ones whose user advocacy actually sticks.",
    keyPoints: [
      "Reframe — short-term vs long-term business value",
      "Quantify both sides; cohort data beats empathy",
      "Negotiate the both-serve version — progressive profiling",
      "The non-negotiable line — deceptive patterns",
      "Written trade-offs and accountable ownership for the rest",
    ],
    tips: "The lines 'empathy in a numbers fight' and 'fraud with extra steps' carry the answer; the progressive-profiling example proves you can actually find the both-serve design.",
  },
  {
    code: "des-014",
    category: "Design",
    difficulty: "advanced",
    questionType: "situational",
    question: "Design a solution for first-time users with zero onboarding budget.",
    description:
      "A scrappy constraints question. The interviewer wants resourceful design thinking — first-run experience, progressive disclosure, empty states — not 'ask for budget'.",
    sampleAnswer:
      "Zero budget is my favourite design brief — it forces the highest-leverage tool: design itself. My plan, in order of impact. First: the empty state as teacher — a blank dashboard teaches nothing and intimidates everyone, so the first-run state IS the onboarding: a welcoming headline that states the core value in one sentence — what is this and what do I get — a single clear call-to-action, and where relevant, three example items pre-populated so users learn the mental model by seeing finished work, not instructions; research is consistent that users who take one successful first action retain dramatically better, so the whole screen is engineered around that single action. Second: context over tours — no overlay carousel, because tours are where attention goes to die: users remember almost none of a five-step walkthrough and resent all of it; instead, teach at the point of need — a single well-written hint beside the first form field, placeholder text that shows the expected format, and tooltips that appear only when relevant. Third: progressive disclosure — the first screen shows only the essentials; advanced features reveal themselves once the basics are used; complexity is not hidden, it's sequenced. Fourth: performance as onboarding — a fast first load is onboarding, because a slow first experience tells the user what kind of product this is before a word is read. Fifth: copywriting — zero-budget onboarding is mostly good microcopy: button labels that say what happens, error messages that teach, one fewer word everywhere. Sixth: the one measurement that needs no budget — a simple event on the first key action, so we learn which first-run path actually converts; instrument the funnel with whatever analytics is already free. And the free resource everyone forgets: the product's own community — a user-answered FAQ and a well-written help article found via search at the moment of need is a better teacher than any tour I could build.",
    keyPoints: [
      "The empty state as the onboarding itself",
      "Contextual hints over tour carousels",
      "Progressive disclosure — sequence complexity",
      "Microcopy as the zero-budget superpower",
      "One key-action event to measure; community content as free help",
    ],
    tips: "The opening — 'zero budget forces the highest-leverage tool: design itself' — reframes the constraint as an advantage, and the anti-tour stance plus empty-state emphasis shows current craft.",
  },
  {
    code: "des-015",
    category: "Design",
    difficulty: "advanced",
    questionType: "technical",
    question: "How do you design for emerging technologies like AR or voice interfaces where conventions don't exist yet?",
    description:
      "A frontier-craft question. The interviewer wants transferable principles — human perception, real-world context, learnability strategies — applied to unconventioned spaces.",
    sampleAnswer:
      "The principle I'd anchor on: conventions don't exist yet, but humans do — perception, attention, motor ability and social context all still apply, so I'd start from human factors rather than from porting old UI patterns. For AR: the world is the interface, so the core problems are spatial — depth cues and occlusion: what's UI and what's reality must be instantly distinguishable, because confusing them is more than ugly, it's dangerous — an AR navigation arrow must never be mistakable for a physical object; placement follows social and physical context — a heads-up display in a moving car has different glance-time budgets than a sofa game; and environmental chaos — lighting changes, surfaces move — means designing for degraded conditions, not demo conditions. For voice: conversation is the interface, so the craft is entirely different — no visual hierarchy exists, which makes memory the scarce resource: users can't re-read what was said, so responses must be short, structured front-loaded — the answer first, the options after — and confirmations must be designed for the silence, not the speech: 'did you mean Mumbai or Pune?' is the recovery pattern; and context: voice lives in shared spaces, so privacy mode and earcon design matter. Cross-cutting strategies for unconventioned spaces: first, steal from the oldest interface — reality: skeuomorphism got a bad name, but physical metaphors (documents, buttons) are why early GUIs were learnable; AR's best patterns borrow physics. Second, design discoverability into the core loop — the first ninety seconds must teach the interaction vocabulary by using it, not explaining it. Third, fail gracefully: when the system doesn't understand, degrade to the next-best modality — voice falls back to tap, AR falls back to screen. Fourth, prototype in reality early — AR on a desk differs from AR on a bus the way a demo differs from a product, and lab-clean voice demos meet accents, noise and toddlers in the real world. And the mindset for all frontier work: watch what users do naturally, then design where the technology serves that instinct — the technology adapts to humans faster than humans adapt to technology, and designers are the ones holding that line.",
    keyPoints: [
      "Anchor — humans, not conventions, are the constant",
      "AR — occlusion clarity, context, degraded conditions",
      "Voice — memory as the constraint, front-loaded structure",
      "Learnability strategies — reality metaphors, teach by doing",
      "Prototype in real conditions; tech adapts to humans",
    ],
    tips: "The framing 'conventions don't exist yet, but humans do' is a strong opening; concrete sensory problems (occlusion, glance budgets, memory limits) prove craft beyond buzzwords.",
  },
]
