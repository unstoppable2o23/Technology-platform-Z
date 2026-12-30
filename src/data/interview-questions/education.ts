import type { InterviewQuestionSeed } from "./types"

/**
 * Education — 15 questions
 * edu-001…edu-005 beginner · edu-006…edu-010 intermediate · edu-011…edu-015 advanced
 */
export const educationQuestions: InterviewQuestionSeed[] = [
  {
    code: "edu-001",
    category: "Education",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Why do you want to become a teacher or educator?",
    description:
      "The motivation question that opens most education interviews. The interviewer wants an authentic, specific reason — plus evidence you understand teaching is hard, skilled work.",
    sampleAnswer:
      "Two experiences shaped this. The first was watching my mathematics teacher take a subject I feared and make it feel like a puzzle — she never made anyone feel stupid for asking; she treated every wrong answer as information about what to explain differently. That taught me that difficulty with a subject is usually a difficulty with its teaching. The second was volunteering to tutor Class 8 students during college — one boy couldn't do fractions, and I discovered he'd actually missed a week of school years ago and never filled the gap; two months later he was helping his classmates. That moment — watching a kid rejoin the class — is when teaching stopped being an idea and became my plan. I also want to be honest about what I understand the job to be: planning, grading, managing a room of thirty different minds, and repeating the explanation for the fifth time with the same patience as the first. The teachers I respect most aren't the performers — they're the ones still asking how to reach the three students at the back. That's the professional I want to become: someone students remember the way I remember my maths teacher.",
    keyPoints: [
      "A specific formative experience — not 'I love children'",
      "Evidence of real exposure to teaching/tutoring",
      "Realistic understanding of the job's demands",
      "Name a teacher you want to be like, and why",
      "A forward-looking commitment",
    ],
    tips: "The 'wrong answers are information' framing and the honest description of the job's difficulty are what interviewers want — motivation plus maturity.",
  },
  {
    code: "edu-002",
    category: "Education",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What makes an effective teacher?",
    description:
      "A beliefs question. The interviewer wants a considered model — content mastery plus pedagogy plus relationships — with reasoning, not a list of virtues.",
    sampleAnswer:
      "I'd build the answer around three interlocking qualities. First, deep content knowledge that includes knowing where students get lost: a teacher who has never struggled to understand a concept often can't see why anyone would — effective teachers know their subject from the learner's side, which means anticipating the misconceptions before they happen. Second, pedagogical range: the discipline to match the method to the objective — direct instruction for foundational facts that need automaticity, inquiry where the reasoning is the point, and worked examples when the load is high; teaching every lesson the same way means failing most of the students some of the time. Third — the one research keeps validating above the others — relationships: a classroom where students believe the teacher genuinely wants them to succeed; students don't learn from people they believe have given up on them, and a teacher's expectations measurably become the student's ceiling — the Pygmalion effect is one of education's most robust findings. Under all three sits reflective practice — the habit of asking 'why didn't that lesson land?' and adjusting, because no teacher is effective every day with every class. I'd add one underrated marker: an effective teacher is easy to ask a stupid question — the quality of a classroom's questions tells you more than its test scores.",
    keyPoints: [
      "Content mastery plus anticipating misconceptions",
      "Pedagogical range — method matched to objective",
      "Relationships and expectations — the Pygmalion effect",
      "Reflective practice — adjust when lessons don't land",
      "Underrated marker — students dare to ask basic questions",
    ],
    tips: "Citing one research finding (Pygmalion, cognitive load) and one classroom-level marker shows you read education seriously — the 'stupid question' close is memorable.",
  },
  {
    code: "edu-003",
    category: "Education",
    difficulty: "beginner",
    questionType: "situational",
    question: "How would you manage a noisy or disruptive classroom?",
    description:
      "A classroom-management basics question. The interviewer wants prevention-first thinking and graduated responses — not 'I'd be strict' and not 'I'd be their friend'.",
    sampleAnswer:
      "My first principle is that most disruption is a symptom, and the diagnosis comes before the response. Prevention first — the biggest cause of classroom noise is dead time: students with nothing to do while a lesson stalls or transitions drag; so I plan tight openings, always have a visible task on the board from minute one, and script my transitions. Routines matter: agreed, rehearsed signals for attention and noise — predictability lowers the temperature of a room; most chaos is just students not knowing what they should be doing. In the moment, I'd escalate gradually: proximity first — moving near the noisy group while continuing to teach, which corrects without confrontation; then the quiet pause and eye contact; then a private, low-stakes word — never public humiliation, which buys compliance today at the cost of the relationship and the class's trust. For the repeated offender: a conversation after class, because 'the class clown' and 'the angry kid' are usually telling you something — a gap in learning they're masking, trouble at home, or a need for status among peers; behaviour is communication, and I'd treat it as data. And a word about strictness: I'm strict about the work, warm with the person — the classrooms students describe as 'fair but not soft' are the ones where learning actually happens; being liked and being in charge aren't opposites, but if forced to choose, learning comes first.",
    keyPoints: [
      "Prevention — dead time is the root cause of chaos",
      "Routines and visible tasks from minute one",
      "Graduated response — proximity, pause, private word",
      "No public humiliation — behaviour is communication",
      "Strict about work, warm with the person",
    ],
    tips: "The line 'behaviour is communication' and the prevention-first framing separate trained teachers from those who imagine discipline is about power.",
  },
  {
    code: "edu-004",
    category: "Education",
    difficulty: "beginner",
    questionType: "situational",
    question: "How do you handle students who learn at different paces in the same class?",
    description:
      "A differentiation question. The interviewer wants practical strategies — not the fantasy of thirty individual lesson plans, and not leaving the fastest to be 'class monitors'.",
    sampleAnswer:
      "I start from the reality that mixed pace is the permanent condition of every classroom — it's not a problem to solve once but a design constraint to teach around. My toolkit, in order of feasibility. First, task design: give work with a floor and a ceiling — a core task everyone must complete, plus extension challenges that deepen rather than just add more — so a fast finisher meets harder thinking, not busywork, and a slower worker still reaches the essential goal. Second, scaffolding: the same content with adjustable support — sentence starters, partially worked examples, worked exemplars — so struggling students access the same task with training wheels they can remove, rather than a different, lesser task. Third, peer structures: strategically mixed groups where explaining consolidates the stronger student's understanding while supporting the weaker — teaching someone is the deepest form of learning, which makes peer support a gain for both, not charity. Fourth, re-teaching loops: quick exit checks tell me who needs a small-group reteach tomorrow while others do extension work — I'd rather catch gaps at 24 hours than at the exam. And the mindset piece: pace of learning isn't fixed intelligence — a student slow at fractions may be quick at geometry; my job is to keep every student progressing from their actual current point, not to sort them into permanent fast and slow lanes. The classroom I aim for: where the fast finisher's next step is automatic, and no one is finished thinking.",
    keyPoints: [
      "Mixed pace is permanent — design, don't fight it",
      "Floor-and-ceiling tasks with extensions",
      "Scaffolds — same task, adjustable support",
      "Peer structures — explaining consolidates the explainer's learning",
      "Exit checks and small-group re-teaching loops",
    ],
    tips: "The phrases 'harder thinking, not busywork' and 'no permanent fast and slow lanes' show you've thought about the equity dimension interviewers care about.",
  },
  {
    code: "edu-005",
    category: "Education",
    difficulty: "beginner",
    questionType: "technical",
    question: "Why is lesson planning important?",
    description:
      "A fundamentals question with a trap: answering 'so the teacher knows what to say' reveals a transmission model of teaching. The interviewer wants planning framed around student learning.",
    sampleAnswer:
      "A lesson plan matters because it moves the lesson's centre of gravity from what the teacher will do to what the students will learn — it's a design document for learning, not a script. Concretely: a plan forces clarity on the objective — not 'cover photosynthesis' but 'students can explain how light energy becomes chemical energy' — and everything in the lesson gets tested against that: if an activity doesn't serve the objective, it's cut, no matter how fun. It forces the learning sequence to be deliberate — where the examples go, where the practice goes, where the misconception will surface and how I'll address it — because improvised sequencing buries new concepts under unclear ones. It manages cognitive load: deciding what to present first, what to hold back, when students are ready to practice — a well-planned lesson feels effortless precisely because the hard sequencing decisions were made in advance. It plans assessment inside the lesson — not a test weeks later, but the exit question or the circulated check that tells me today whether to move on tomorrow. And practically: a plan is what makes good teaching repeatable and shareable — a colleague can pick up a good plan; nobody can pick up a good improvisation. Where I'd add nuance: planning should never become rigidity — the best teachers plan thoroughly and then respond to the room; the plan is the map, and a map is what lets you notice when you need to take a different road.",
    keyPoints: [
      "Centre of gravity — student learning, not teacher performance",
      "Sharp objectives that activities must serve",
      "Deliberate sequencing and cognitive load management",
      "Assessment built into the lesson, not after it",
      "Plans make teaching repeatable and shareable — but stay flexible",
    ],
    tips: "The objective example ('explain how light energy becomes chemical energy') proves you can actually write one — bring one sharp objective from your subject.",
  },
  {
    code: "edu-006",
    category: "Education",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How would you motivate a student who has given up on a subject?",
    description:
      "A persistence question. The interviewer wants diagnosis-first thinking — the student gave up for a reason — and a rebuild plan around early wins and relationship.",
    sampleAnswer:
      "First, I'd find out when and why they gave up, because 'given up' is an endpoint with a beginning — usually a gap that became visible: a student who fails fractions in Class 6 stops trying in Class 7 because not trying is more bearable than trying and failing again — protecting your dignity by not caring is the most rational move a struggling student can make, and I'd never treat it as laziness. So the diagnosis: a conversation without stakes — what used to be okay? what happened? — plus a skills audit, because the presenting problem is almost always a prerequisite gap two years back, not this month's chapter. Then the rebuild: shrink the game — find the exact step where the student still succeeds and start there, because motivation follows competence, not the reverse; I'd engineer the first win deliberately — an entry-level task they can complete correctly today — and let success restart the engine. Reframe meaning — connect the subject to something they actually care about: the football-obsessed boy I tutored met fractions through league tables, and the shift was immediate. Make thinking visible and progress public to them — a simple progress chart so the student can see themselves moving, because students who've given up have lost the sense that effort changes anything — learned helplessness is the diagnosis, and its cure is witnessed, repeated evidence that effort works. And keep my own expectations loud: students calibrate to what we believe they can do, and the one message a given-up student needs to hear is that I haven't given up on them.",
    keyPoints: [
      "Diagnose the origin — usually a prerequisite gap plus dignity protection",
      "Motivation follows competence — engineer the first win",
      "Connect the subject to their actual interests",
      "Visible progress charts — rebuild the belief that effort works",
      "Explicit, persistent teacher expectations",
    ],
    tips: "The insight 'not caring is rational self-protection — never treat it as laziness' is the line interviewers remember; pair it with your own tutoring example.",
  },
  {
    code: "edu-007",
    category: "Education",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How would you assess whether students have truly understood a concept?",
    description:
      "An assessment-literacy question. The interviewer wants formative assessment techniques — checking understanding during teaching, not just at exam time.",
    sampleAnswer:
      "I'd separate 'looks like understanding' from understanding, because my hardest professional lesson is that a nodding class and a correct answer to one worked problem prove very little — recognition is not retrieval, and being able to follow my explanation is not being able to produce one. So my methods, ordered by reliability. Exit tickets: one or two questions at the door — every student, every day, anonymously honest — because the data is universal, not sampled from the two students who raise their hands, and it tells me tomorrow's plan. Retrieval practice: ask students to write down what they remember before showing them anything — the struggle of retrieving is itself the learning, and it exposes the gaps a review would hide. The two-step problem: an application question that can't be answered by pattern-matching yesterday's examples — if they can apply it in a new context, they've understood; if they can only repeat the old problem, they've memorised. Explanation tasks: teach it back — the Feynman move; if you can explain photosynthesis to a Class 6 student, you own it — I'd use peer-teaching deliberately and listen in. Cold calling, done supportively — with wait time, name-first-then-question, and a norm that not-knowing is fine, because it replaces the nodding illusion with real data. Hinge questions at the lesson's midpoint — a multiple-choice question whose wrong options are the actual misconceptions, so the answer distribution tells me whether to move on or re-teach. And the principle over all of it: assessment is for learning — a test that only sorts students into grades has already failed, but one that tells us both what to fix next is the most powerful teaching tool I know.",
    keyPoints: [
      "Recognition ≠ understanding — the nodding class illusion",
      "Exit tickets — universal daily data",
      "Retrieval practice and transfer problems",
      "Teach it back — explanation as proof of ownership",
      "Hinge questions with misconception-based distractors",
    ],
    tips: "The line 'recognition is not retrieval' and the hinge-question idea show assessment literacy — the single strongest marker of trained teaching in interviews.",
  },
  {
    code: "edu-008",
    category: "Education",
    difficulty: "intermediate",
    questionType: "situational",
    question: "A parent disagrees with your teaching methods or a grade. How do you respond?",
    description:
      "A parent-relationship question. The interviewer wants professionalism under pressure — listening first, evidence, partnership framing — and the wisdom never to be cornered into defensiveness.",
    sampleAnswer:
      "My first move is to listen fully before responding — most parental complaints carry a real concern wrapped in anxiety, and meeting the anxiety with defensiveness escalates exactly the wrong thing: a parent who feels heard becomes an ally; a parent who feels dismissed becomes a campaign. So: a scheduled conversation, not a hallway ambush — sit down, take notes, let them finish, then reflect back what I heard so they know it landed. Second, find the shared goal: every parent and teacher wants the same thing — the child learning and thriving — so I name that explicitly before addressing any disagreement; the grade debate becomes a joint problem ('how do we help Rohan improve?'), not a contest of who's right. Third, bring evidence, not authority: for a grade challenge, the actual work — show the rubric, the submission, where the marks went; for a methods concern, explain the why — why I teach fractions with visual models before algorithms — and point to what their child can now do. Parents resist jargon and abstractions but respond to seeing their own child's progress. Fourth, concede what's true: if my feedback was unclear or a rubric was vague, I own and fix it — credibility comes from being fair about my own errors. And the boundaries: I never discuss another student, never undermine a colleague, and if a parent insists on a change I believe is wrong for the child, I hold the professional line respectfully and, where needed, bring in the coordinator — escalating is not weakness, it's process. The relationship principle: I'll be their child's teacher for one year, but their attitude toward school will last much longer — so every parent interaction has two audiences, and I'm responsible to both.",
    keyPoints: [
      "Listen fully first — anxiety met with defensiveness escalates",
      "Name the shared goal before the disagreement",
      "Evidence over authority — work samples and rubrics",
      "Own your real errors — credibility through fairness",
      "Boundaries — no other students, no colleague undermining, escalate via process",
    ],
    tips: "The closing image — 'two audiences, the parent and the child's lasting attitude toward school' — is the emotional intelligence marker interviewers listen for.",
  },
  {
    code: "edu-009",
    category: "Education",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How do you integrate technology into teaching meaningfully?",
    description:
      "An ed-tech question with a well-known trap: listing tools. The interviewer wants technology subordinated to pedagogy — the SAMR idea, honest limits, and inclusion awareness.",
    sampleAnswer:
      "My filter for any classroom technology is a pedagogical question, not a novelty question: does this let students do something they couldn't do before, or do something better? Technology that just replaces the worksheet with a screen has added cost and distraction without adding learning. Where it genuinely earns its place, in my experience: simulation and visualisation — the concepts that eat weeks of instruction — electric circuits, chemical bonding, projectile motion — become explorable: a student can change one variable and watch the system respond, which builds intuition that chalk diagrams never could. Immediate feedback: adaptive practice platforms give each student instant correction at their own level, catching errors at minute one rather than exam week — the feedback loop is where learning technology beats paper, and I'd use it as homework, not performance data. Creation tools: students producing podcasts, screencasts or explainer videos — the act of explaining to a real audience deepens learning, and the output doubles as my assessment evidence. And access: for a first-generation student with a phone but no tuition economy at home, a curated set of videos and practice is a levelling force, not a luxury. My honest cautions: devices distract — attention is the classroom's scarcest resource, so usage must be structured; screens can't replace the relationship — students learn from people, and tech amplifies a good teacher without substituting for one; and equity must be designed in — never make a lesson that assumes home broadband; a phone-first, offline-capable design includes everyone. The teacher is the pedagogy; the technology is just the most recent tool — I'll always evaluate it on what students can do after using it.",
    keyPoints: [
      "Filter first — can students do something new or better?",
      "Simulations and visualisation for abstract concepts",
      "Immediate feedback — the genuine advantage over paper",
      "Creation tools — students as explainers",
      "Cautions — distraction, relationship, equity by design",
    ],
    tips: "The opening filter ('does this do something new or better?') plus the equity caution shows SAMR thinking; 'tech amplifies a teacher without substituting for one' is the safe, sound close.",
  },
  {
    code: "edu-010",
    category: "Education",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How would you support a student with a learning disability in an inclusive classroom?",
    description:
      "An inclusive-education question. The interviewer wants specific accommodations, dignity protection, and collaboration with specialists — plus zero pity framing.",
    sampleAnswer:
      "I'd start with a principle: the student's job is learning, and my job is removing the barriers I control — a learning disability is a processing difference, not an intelligence difference, and the classroom's design, not the student's brain, is usually what needs adjusting. Concrete supports for the commonest case, dyslexia: audio versions of texts and read-aloud for instructions — because I'm assessing their comprehension of the content, not their decoding; extra time and no penalty for spelling in subjects where spelling isn't the objective; notes or graphic organisers provided, since copying from a board while decoding is a double load. For ADHD: seat placement near the front and away from windows; instructions chunked one step at a time with a written backup; movement breaks built in — fidgeting is regulation, not defiance. Universal ones that help everyone: multi-modal presentation — say it, show it, let them do it — since redundant channels carry the load for students whose weakest channel I've just bypassed. Collaboration: I work with the school counsellor and any specialist to align with the formal plan (in India, an IEP under the RPWD Act 2016 where one exists), keep parents as informed partners, and track what's working. The dignity guardrails matter most: never make the accommodation visible as special treatment — extensions and choice boards are for everyone; never discuss the diagnosis in front of peers; and build on the student's strengths deliberately — the dyslexic student who's brilliant at oral explanation gets to present. My goal isn't just their marks; it's a student who believes school was built for them too.",
    keyPoints: [
      "Frame — remove barriers, don't fix the student",
      "Specific accommodations for dyslexia and ADHD",
      "Universal design — multi-modal benefits everyone",
      "Collaborate — counsellor, formal plans (RPWD/IEP), parents",
      "Dignity — invisible accommodations, strengths built publicly",
    ],
    tips: "Naming RPWD 2016 and one diagnosis-specific accommodation set (read-aloud, extra time) shows real training; 'the classroom's design needs adjusting' is the inclusive-education mindset.",
  },
  {
    code: "edu-011",
    category: "Education",
    difficulty: "advanced",
    questionType: "strategy",
    question: "Design a plan to improve learning outcomes at an under-resourced school.",
    description:
      "A school-improvement design question. The interviewer wants prioritisation under scarcity — foundational literacy, teacher support, data routines — not a wish list.",
    sampleAnswer:
      "The design principle for scarcity: fewer things, done thoroughly — under-resourced schools fail most often not from lacking programs but from having twelve half-implemented ones. So my plan has three priorities in strict order. First: foundational literacy and numeracy — because a Class 6 student who can't read the textbook is unrecoverable in every subject — this is the NIPUN Bharat logic, and the highest-return investment in an under-resourced school; the tools are cheap: structured pedagogy with scripted lessons for teachers who need support, levelled reading groups by actual ability rather than age, and daily short practice. Second: teacher capacity — the school's outcomes will never exceed its teaching quality: subject-specific training that is ongoing rather than one-day workshops — evidence says coaching and lesson study beat cascade training — plus collaborative planning time protected on the timetable, and the principal in classrooms weekly as a coach, not an inspector. Third: data routines with almost no cost: a monthly simple assessment — oral reading checks take five minutes per student — tracked on a wall chart, feeding a fixed review meeting where the question is always 'who needs what next'; under-resourced schools don't lack data, they lack the loop that uses it. The honest constraints: attendance drives everything in poor communities — mid-day meals, and community engagement through mothers' groups, move attendance more than any pedagogy; so the plan partners with the community rather than treating the school as an island. My metric discipline: one number — the percentage of students reading at grade level — reported monthly; if that number isn't moving in a semester, the plan changes. Everything not on this list waits — the scarcity discipline.",
    keyPoints: [
      "One design principle — fewer things, done thoroughly",
      "Priority 1 — foundational literacy/numeracy (NIPUN logic)",
      "Priority 2 — teacher capacity via coaching, not cascade training",
      "Priority 3 — cheap data loops and review routines",
      "Attendance and community partnership as the constraint",
    ],
    tips: "The 'one number' metric discipline and the line about 'twelve half-implemented programs' show real improvement-science thinking; interviewers want prioritisation, not comprehensiveness.",
  },
  {
    code: "edu-012",
    category: "Education",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How should education systems assess students beyond marks and exams?",
    description:
      "An assessment-reform question. The interviewer wants specific alternatives and — crucially — a plan for the real-world obstacles: comparability, scaling and stakeholder trust.",
    sampleAnswer:
      "First, the honest diagnosis: exams persist not because they measure what matters but because they measure it cheaply, credibly and at scale — any reform that ignores that will stay a pilot. The gap is real, though: a three-hour written test captures recall and exam technique well, and almost nothing else — not collaboration, not creativity, not persistence, not the ability to learn a new thing from scratch — and the skills it misses are precisely what life after school demands. What I'd add: portfolios — sustained work over time, which shows growth and depth in a way no exam can; project-based assessment with public exhibitions — students defend their work to a real audience, and the defence reveals understanding that a written paper hides; continuous assessment including teacher judgement — teachers see hundreds of hours of student work; ignoring that evidence because it isn't standardised wastes the profession's best data; and oral assessments — the viva format that professional education never abandoned, because explaining is the proof of knowing. NEP 2020's competency-based direction is the right national framework — the design question now is implementation. The three real obstacles, with my answers: comparability — a portfolio can't be marked identically across a million students, so use moderated sampling, like art boards already do — external moderators re-check a sample, keeping standards honest; teacher bias — real; mitigate with clear rubrics, moderation meetings and double-marking at boundaries; and stakeholder trust — parents and colleges trust marks because they're legible, so introduce the new alongside the old rather than replacing it: the transcript gains a profile — competencies, projects, oral levels — without losing the number everyone can read. My principle: measure what you value, or students will value only what you measure — right now, our exams quietly define what classrooms bother to teach.",
    keyPoints: [
      "Diagnosis first — why exams persist: cheap, credible, scalable",
      "The measurement gap — what three-hour tests miss",
      "Alternatives — portfolios, exhibitions, continuous, oral",
      "Obstacles answered — moderated sampling, rubrics, hybrid transcripts",
      "Principle — measure what you value or students value only what you measure",
    ],
    tips: "Addressing comparability and bias — the objections that kill every reform — is what separates a practitioner's answer from a TED talk; the closing principle is the line they quote.",
  },
  {
    code: "edu-013",
    category: "Education",
    difficulty: "advanced",
    questionType: "situational",
    question: "How would you mentor a struggling new teacher?",
    description:
      "A teacher-development question. The interviewer wants realistic mentorship structure — observation, one focus at a time, psychological safety — not 'share resources'.",
    sampleAnswer:
      "I'd start by remembering what actually breaks new teachers — it isn't subject knowledge; it's classroom management and the sheer cognitive load of everything at once, and the cruel mechanism that the struggling teacher's instinctive response — tightening control, teaching louder, covering content — is usually the wrong medicine. My structure: first, build the relationship where honesty is safe — a struggling teacher is terrified of being evaluated out of the profession, so my first job is making the mentorship a place where 'my class was chaos today' can be said out loud; nothing improves until it can be named. Second, observe with data, not judgement: sit in the back with a running script of what happens every minute — transitions, dead time, where chaos sparks — because the struggling teacher's self-report is unreliable in both directions; the data shows us the actual two or three levers, and that's crucial because a drowning teacher can only work on one thing at a time. Third, one focus at a time: 'this fortnight, only your opening routine' — entry procedure, board visible, work ready — because routines are the keystone habit that makes every other improvement possible; mastery of one lever builds the confidence to attempt the next. Fourth, model and rehearse: I demonstrate the technique in a real class, then we rehearse it together before they try — skills aren't transmitted by describing them; teachers deserve the same guided practice we'd give students. Fifth, debrief every observed attempt with two questions: what worked, what will you change next time. And the professional safety net: I'd track whether progress is real across a term, because mentoring has a duty to students too — if a teacher isn't recovering with genuine support, that's a bigger conversation with the administration, handled honestly and kindly. But most struggling teachers, given one real mentor, become good teachers — someone decided to invest in them once, and I'd like to be that person for someone else.",
    keyPoints: [
      "Diagnose the real breakage — management, load, wrong instincts",
      "Safety first — name problems without fear",
      "Observe with minute-level data, pick two levers",
      "One focus at a time — the opening routine as keystone",
      "Model and rehearse; debrief; escalate honestly if no progress",
    ],
    tips: "The insight that struggling teachers' instincts are the wrong medicine plus 'teachers deserve the guided practice we give students' shows you understand teaching as a learnable craft.",
  },
  {
    code: "edu-014",
    category: "Education",
    difficulty: "advanced",
    questionType: "motivation",
    question: "What is your philosophy of education, and how does it shape your classroom practice?",
    description:
      "The capstone question of education interviews. The interviewer wants a genuine, defensible philosophy — and the crucial test: specific practices that visibly follow from it.",
    sampleAnswer:
      "My philosophy is constructivist at its core: students build understanding rather than receive it, so my job is designing the conditions under which they can build — questions, tasks and feedback that make thinking visible and inevitable. That rests on two beliefs: first, that ability is grown, not fixed — the practical difference is enormous: a fixed-mindset teacher sorts students; a growth-mindset teacher changes the input when a student struggles; I'm in the second camp. Second, that school's real product is not content but the capacity to learn — knowledge is necessary fuel, but the durable outcome is the student who can tackle something unfamiliar without me. How it shapes my practice, concretely: lessons begin with a problem, not an answer — I present the phenomenon and let the struggle happen, because the retrieval and the struggle are where learning is made; my questions are open before they are closed — 'what do you notice' before 'what's the formula'; my feedback is task-level, not person-level — 'this step needs rework, here's why' rather than 'you're so smart', because ability-praise teaches students to protect a reputation rather than extend it. My assessment is a check on my teaching as much as their learning — a class-wide gap is my gap. And discipline is a covenant, not a control system — rules few, explained, applied with the same warmth to the back bench and the front. I hold my philosophy with humility: I'll teach ten thousand lessons and it will keep evolving — but if a visitor walked into my room, I'd want them to leave able to guess it: students doing the thinking, and a teacher who visibly refuses to give up on anyone.",
    keyPoints: [
      "State the philosophy — constructivist, growth mindset",
      "The beliefs beneath it, in one line each",
      "Three concrete practices that follow from it",
      "Feedback on task, not person; assessment as mirror",
      "Humility — a philosophy that still evolves",
    ],
    tips: "The test 'if a visitor walked in, could they guess your philosophy?' is what makes this answer real — abstract beliefs with no classroom fingerprints score poorly.",
  },
  {
    code: "edu-015",
    category: "Education",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How would you reduce dropout rates in a disadvantaged community?",
    description:
      "A systems question where education meets social reality. The interviewer wants diagnosis of the actual causes — poverty economics, engagement, gaps — and interventions matched to each.",
    sampleAnswer:
      "I'd begin with the discipline that most dropout programmes skip: find out when and why students actually leave, because 'dropout' isn't an event, it's the last step of a long disengagement. In a disadvantaged community, the drivers are usually four, and they need different medicine. Economic: for poor families, a teenager is income, and school is cost — the countermeasures are direct: scholarships and cash transfers conditioned on attendance — the evidence from Indian and global programmes is that they work; mid-day meals and free materials, because 'free school' with hidden costs isn't free; and vocational integration from Class 9 — a student who sees a livelihood pathway through school stays, which is why skill-linked curricula move attendance in exactly these communities. Academic: a student three years behind who is failing daily is making a rational choice to leave — the response is remediation: identify gaps early in the primary years and fix them then; dropout prevention is wasted if it starts in Class 9. Engagement: school must be worth attending — arts, sports and a teacher who knows the student's name; the strongest single retention factor in the research is a relationship with one caring adult at school. Social: girls' dropout — safety, sanitation, and early marriage — needs targeted response: safe transport, functional toilets, and community advocacy. And the delivery system underneath: attendance tracking with a real alarm — the moment a student misses 15% of days, someone visits the home, because the window where a family can be pulled back closes fast; and community ownership — mothers' groups, local graduates as role models, because a community that believes school leads somewhere enforces attendance better than any rule. My leading indicator wouldn't be the dropout rate, which is too slow — it would be attendance dips caught within a week, because dropout prevention is really disengagement prevention.",
    keyPoints: [
      "Diagnose first — dropout is the endpoint of disengagement",
      "Economic drivers — transfers, meals, vocational pathway",
      "Academic — remediation early, not Class 9 rescue",
      "Engagement — one caring adult as the top retention factor",
      "Early-warning attendance system with home visits",
    ],
    tips: "The leading-indicator move (attendance dips, not dropout rates) plus naming the girls-specific drivers shows systems thinking with social awareness — the complete answer.",
  },
]
