import type { InterviewQuestionSeed } from "./types"

/**
 * Arts & Humanities — 15 questions
 * arts-001…arts-005 beginner · arts-006…arts-010 intermediate · arts-011…arts-015 advanced
 */
export const artsHumanitiesQuestions: InterviewQuestionSeed[] = [
  {
    code: "arts-001",
    category: "Arts & Humanities",
    difficulty: "beginner",
    questionType: "motivation",
    question: "What draws you to the field of arts and humanities?",
    description:
      "A motivation question where a real intellectual journey matters far more than defending the field's usefulness. The interviewer wants specificity — a text, a period, a moment of curiosity.",
    sampleAnswer:
      "It started with a book I read in school — Achebe's Things Fall Apart — which showed me that a novel could carry the weight of a whole society's collision with change, in a way no statistics about colonisation ever did. That raised a question I still chase: how do humans make meaning, and how do the stories we tell shape what societies believe is possible? The humanities train me to sit with ambiguity — a poem or a historical source rarely yields one clean answer, and learning to argue carefully from incomplete evidence is an intellectual discipline, not a soft one. What keeps me here is the connective tissue: literature meets history meets philosophy meets language, and every text I study opens three more. I also value what the field demands in writing — precision with nuance — which is a genuinely rare skill. I want to deepen this through study, and eventually carry the humanities' habits of questioning into whatever I do — teaching, research, or the public sphere.",
    keyPoints: [
      "A specific origin moment — text, artwork, historical event",
      "The underlying question you now pursue",
      "Skills gained — arguing from ambiguity, precise writing",
      "Genuine enthusiasm — what keeps you curious",
      "Forward direction — where this leads you",
    ],
    tips: "Name one real work and what it made you wonder — specificity is the whole answer here; 'I love reading' is the version everyone gives.",
  },
  {
    code: "arts-002",
    category: "Arts & Humanities",
    difficulty: "beginner",
    questionType: "technical",
    question: "How do you approach interpreting a work of art or literature?",
    description:
      "Tests method rather than opinion. The interviewer wants to hear a repeatable interpretive process — looking at what's there before deciding what it means.",
    sampleAnswer:
      "My approach moves from what's in front of me outward, resisting the urge to jump straight to meaning. First, observation: what is actually here — in a painting, the composition, palette, scale, light; in a text, the structure, voice, imagery, what gets repeated. I slow down here because first impressions of art are usually about us, not the work. Second, context: when was it made, for whom, under what conditions — a Victorian novel written serially for a mass audience reads differently when you know that; Picasso's Guernica changes entirely once you know it answers a specific bombing. Third, interpretation: I form a claim about what the work is doing — and I insist the claim be accountable to evidence in the work, not just compatible with my feelings; the best interpretations are the ones a sceptic could verify against the text. Fourth, I hold my reading with appropriate humility — meaning can exceed any single explanation, and productive readings often disagree. Finally, I write the interpretation down, because writing forces vague impressions to become arguments. The habit underneath it all: ask what the work does rather than only what it says — how it positions me as a viewer or reader is often the deepest evidence.",
    keyPoints: [
      "Observe before interpreting — what's actually there",
      "Context — period, audience, conditions of creation",
      "Claims accountable to evidence in the work",
      "Humility — competing readings can coexist",
      "Write the interpretation to test it",
    ],
    tips: "The line 'first impressions of art are usually about us, not the work' signals genuine critical training — interviewers remember it.",
  },
  {
    code: "arts-003",
    category: "Arts & Humanities",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "Why is critical thinking important in the humanities?",
    description:
      "A definitional question that checks whether you see critical thinking as a discipline of evaluation rather than mere scepticism or criticism.",
    sampleAnswer:
      "In the humanities, critical thinking is the discipline of evaluating claims before adopting them — questioning sources, testing interpretations, distinguishing evidence from assertion. It matters for three reasons. First, the material itself: humanities sources are human artefacts — biased, positioned, incomplete — so a diary, a government record and a newspaper each carry agendas that must be read, not just read from. Second, interpretation shapes reality: the stories societies believe about their history and identity drive their present decisions, so how we analyse those stories is not academic decoration — it's civic infrastructure. Third, the skills are scarce and consequential: identifying an argument, weighing its evidence, spotting unstated assumptions, and constructing a fair counter-case — these transfer everywhere, including into an interview. What critical thinking doesn't mean is reflexive cynicism — the point isn't to doubt everything but to doubt proportionally, demanding stronger evidence for stronger claims. In my own work, applying it meant noticing that a source praising a colonial administrator was written by his son — the claim wasn't false, but its position explained its enthusiasm. That's the humanities' core discipline: loving the questions enough to interrogate even the answers we prefer.",
    keyPoints: [
      "Definition — disciplined evaluation, not cynicism",
      "Sources are positioned — must be read, not just read from",
      "Interpretations shape civic reality",
      "Transferable skills — argument analysis, assumptions",
      "Doubt proportionally — stronger claims need stronger evidence",
    ],
    tips: "The example of the biased source you caught in your own work turns an abstract answer into proof of training — always include one.",
  },
  {
    code: "arts-004",
    category: "Arts & Humanities",
    difficulty: "beginner",
    questionType: "motivation",
    question: "Name a book or work that influenced you and explain why.",
    description:
      "The interviewer tests depth of engagement — can you discuss one work substantively, beyond plot summary or praise? The answer reveals how you read.",
    sampleAnswer:
      "Orwell's 1984 — but not for the reasons it's usually cited. What influenced me was its grammar lesson: the regime controls thought by controlling language — 'Newspeak' shrinks the range of thinkable ideas by shrinking vocabulary. Reading it at 16, I started noticing how much of public discourse works this way: how naming something ('collateral damage', 'reform') pre-loads the conclusion, so debates are half-decided before they begin. It changed my habits: when I now read any text, I ask who chose these words and what would change if different ones were used. Second, it taught me that power prefers comfort — the book's most frightening idea isn't surveillance but the population's gradual preference for convenient untruth. And practically, it pushed me toward precision in my own writing — if language shapes thought, then careless writing is careless thinking. I chose it over trendier answers because it genuinely redirected how I process information, which is the highest bar I can imagine for a book: not that I enjoyed it, but that I think differently because of it.",
    keyPoints: [
      "Name the work and author precisely",
      "What specifically changed — a thought, a habit, a direction",
      "Show real analysis — go beyond plot summary",
      "Connect its themes to your present thinking",
      "Explain why it still matters to you",
    ],
    tips: "Pick a work you can discuss for ten minutes, not the most impressive-sounding one — interviewers probe, and depth beats prestige.",
  },
  {
    code: "arts-005",
    category: "Arts & Humanities",
    difficulty: "beginner",
    questionType: "behavioral",
    question: "What role do the arts play in society?",
    description:
      "A broad question testing how you connect cultural value to civic and social life. The interviewer wants a structured view with examples — not just 'the arts are important'.",
    sampleAnswer:
      "I'd name four roles. First, the arts hold memory: novels, films and monuments carry a society's experiences beyond a single lifespan — partition literature keeps alive what official histories compress into paragraphs, which is why controlling them is every regime's first move. Second, the arts build empathy at scale: statistics inform, but a story lets millions live inside one another's experience; research on narrative transportation suggests fiction measurably shifts attitudes on groups readers rarely meet. Third, they create the space for dissent: satire, theatre and protest songs say what cannot yet be said directly — from Manto's Partition stories to folk movements, the arts are society's early-warning system and pressure valve. Fourth, they generate meaning and identity: shared songs, festivals and images are how strangers become a 'we'. And there's an economic footnote that shouldn't be the headline: the creative industries employ millions, and every rupee of cultural value is also livelihoods. When societies cut the arts to 'something we'll fund later', they're cutting memory, empathy and dissent at once — which is precisely why those who want societies docile always start there.",
    keyPoints: [
      "Memory — carrying experience beyond a lifespan",
      "Empathy at scale — narrative's measurable effect",
      "Space for dissent — the arts as early-warning system",
      "Identity and shared meaning",
      "Economic value as footnote, not headline",
    ],
    tips: "A numbered structure plus one specific example per role (a text, a movement) separates a considered answer from a rehearsal.",
  },
  {
    code: "arts-006",
    category: "Arts & Humanities",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "How do you handle subjective feedback on creative work?",
    description:
      "A resilience-and-craft question. The interviewer wants to hear that you can separate self from work, extract signal from opinion, and keep a stable voice amid contradictory critics.",
    sampleAnswer:
      "I've learned to treat subjective feedback as data about the work's effect, not verdicts about me — that separation is the whole skill. My process: first, receive it fully without defending, because defending kills the honesty of the next comment. Second, I look for patterns across readers rather than obeying any single voice: if three people say the essay's middle drags, that's signal; if one person wants a different ending, that's a taste I can weigh. Third, I interrogate the feedback's basis — 'this confused me' is actionable (I lost a reader); 'I preferred the earlier draft' needs me to ask which part and why. Fourth, I make the call: feedback tells me where the work isn't doing its job, but readers don't have to agree on the solution, and sometimes the right move is rewriting a section so the original intent lands better. The trap I actively avoid is averaging every opinion until the work has no pulse — writing by committee produces beige. My own test case: a professor called a story of mine 'cold' while a workshop peer called the same story its strength; both were reading the restraint accurately. I kept the restraint but added one scene that earned warmth on my terms. The work stayed mine; it just got better.",
    keyPoints: [
      "Separate self from work — feedback is data about effect",
      "Listen fully before defending; look for patterns across readers",
      "Interrogate the basis of each comment",
      "Own the solution — don't write by committee",
      "A real example where contradictory feedback sharpened the work",
    ],
    tips: "The story where two critics contradicted each other and you found the synthesis is exactly what interviewers want — craft maturity.",
  },
  {
    code: "arts-007",
    category: "Arts & Humanities",
    difficulty: "intermediate",
    questionType: "technical",
    question: "Compare how two different cultures or traditions approach a shared theme.",
    description:
      "A comparative analysis question testing whether you can hold two frameworks side by side without collapsing one into the other. The interviewer rewards structure and nuance over verdicts.",
    sampleAnswer:
      "Take the theme of duty versus love, in Shakespeare's Hamlet against Kalidasa's Shakuntala. In Hamlet, duty exists in tension with the self: the ghost's command to revenge collides with Hamlet's introspection, and the play's tragedy is that duty and individual conscience grind each other down — duty is a burden imposed on a questioning mind. In Shakuntala, duty — dharma — is more like a fabric the characters are woven into: Shakuntala's suffering flows from a sage's curse and a king's forgetting, and the resolution isn't the destruction of duty but its restoration, when the king's memory returns and order re-forms. The differences are instructive: the European play locates drama inside a mind at war with obligation; the Sanskrit play locates it in a world where obligation rightly reasserted can heal. Neither is 'better' — each encodes what its tradition asked stories to do: Hamlet feeds an emerging culture of the individual; Shakuntala enacts a cosmos where rupture is temporary if dharma holds. The method I'd stress is my favourite rule of comparison: compare like functions, not like surfaces — both plays are about the cost of obligation, and only after seeing that do the contrasts mean anything. Comparison done this way widens you; done lazily — 'their stories are just like ours with different names' — it erases exactly what you claim to study.",
    keyPoints: [
      "Pick two specific works and a genuine shared theme",
      "Analyse each on its own terms first",
      "Draw the contrast — what each framework asks stories to do",
      "Avoid ranking cultures — explain, don't judge",
      "Compare like functions, not surfaces",
    ],
    tips: "Have one polished comparison ready (books, films, movements) — this question recurs in humanities interviews and improvising one live is risky.",
  },
  {
    code: "arts-008",
    category: "Arts & Humanities",
    difficulty: "intermediate",
    questionType: "behavioral",
    question: "Describe a research project you have done and your methodology.",
    description:
      "Tests whether you can articulate the craft of humanities research — question, sources, method, limits — not just describe a finished essay. The interviewer wants process discipline.",
    sampleAnswer:
      "My project examined how Indian English newspapers covered a major farmer protest, asking whether coverage framed it as a 'law and order' issue or a 'policy grievance' issue. My question came from noticing the same photograph captioned differently in two papers — a hypothesis was born: editorial framing shapes perceived legitimacy. Method: I defined the corpus precisely — four newspapers, a fixed date range, every article mentioning the protest (about 180 pieces), so the sample wasn't cherry-picked by convenience. I coded each article on pre-defined categories — dominant frame, tone, who gets quoted — and to check I wasn't just seeing my expectations, I had a classmate independently code a 20% sample; our agreement rate surfaced disagreements about 'neutral' versus 'sympathetic' tone, which I resolved by tightening the definitions and re-coding. Findings: two papers led consistently with police statements, two with farmer voices, and the frames barely shifted even as events evolved — coverage followed its prior, not the news. Limits — I stated them honestly: four papers over months says nothing about television, and content analysis can identify frames but not their effect on readers. The project taught me the discipline of pre-registering my categories — my first instinct was to code 'as I read', which would have smuggled my politics into the findings. Method is what makes an opinion into research.",
    keyPoints: [
      "A real research question and where it came from",
      "Defined corpus — sources, scope, why those boundaries",
      "Explicit method — coding, comparison, textual analysis",
      "Inter-coder check or self-audit against bias",
      "Honest limitations — and what you'd do next",
    ],
    tips: "The inter-coder reliability detail (a classmate re-coding a sample) is graduate-level practice — mentioning bias controls makes you memorable.",
  },
  {
    code: "arts-009",
    category: "Arts & Humanities",
    difficulty: "intermediate",
    questionType: "situational",
    question: "How do you balance creative expression with audience expectations?",
    description:
      "A working-artist dilemma. The interviewer wants to hear that the tension is real and manageable — not a sell-out narrative, not a purist one. Process for deciding when to yield and when to hold.",
    sampleAnswer:
      "I start by rejecting the framing that this is a battle between integrity and popularity — the tension is real, but the two aren't enemies; work that connects usually comes from a genuine impulse that found a form others can enter. My practical process: I protect the core and flex the surface. Every piece has something non-negotiable — a question, a feeling, a point of view — and things that are negotiable — pacing, format, accessibility of language. Audience feedback operates on the negotiable layer: readers who say 'I got lost in chapter three' are helping; readers who want a different theme are describing a different book, and that I decline politely. Second, I distinguish expectations of the audience from conventions of the market: meeting a reader where they are is craft; diluting the work to fit a trend is drift. Third, I test rather than guess — readings, drafts to friends outside my circle, watching where attention genuinely drops — because 'audience expectation' otherwise becomes a projection of my fears. The artists I admire resolved this by expansion, not subtraction: Dickens serialized to his readers and still took wild risks within that form. My rule of thumb: surprise the audience, never abandon them — the work should stretch them, and it must still meet them somewhere human.",
    keyPoints: [
      "Reject the sell-out/purist binary upfront",
      "Protect the core; flex the surface",
      "Feedback on craft is help; feedback on theme is a different work",
      "Test with real readers rather than guessing",
      "Expand the audience rather than dilute the work",
    ],
    tips: "The Dickens serialization example shows the tension is historical and resolvable — pair it with one personal decision where you held or yielded.",
  },
  {
    code: "arts-010",
    category: "Arts & Humanities",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How has digital technology changed the humanities?",
    description:
      "A field-awareness question. The interviewer wants both a grasp of digital humanities tools and the critical habit of asking what digitisation distorts — a humanities mindset applied to the humanities' own transformation.",
    sampleAnswer:
      "Technology changed the humanities in three waves. Access first: digitised archives, Google Books and online collections collapsed the distance between a student and primary sources that once required travel and permission — a research trip of weeks is now an afternoon. Then method: digital humanities brought computational analysis at scale — corpus linguistics tracking a word's drift across two centuries of newspapers, network analysis mapping who corresponded with whom, text mining across thousands of documents no human could read in a lifetime. Patterns invisible at document-level become visible at corpus-level, and that is a genuinely new instrument, like adding the telescope to astronomy. But the third wave is the critical one, and it's where humanities training earns its keep: digital archives are not neutral. What got digitised reflects power — wealthy institutions, Western collections, dominant languages — so the 'comprehensive' corpus systematically under-represents the marginal. OCR misreads older scripts, so search quietly fails precisely on the material least studied. And quantitative patterns identify that something changed, but never why — the why still needs a close reader. My own view is that the strongest work now braid the two: distant reading to find where the anomaly lives, close reading to explain it. The danger is method-chasing — tools applied to look innovative rather than to answer questions. The question still leads; the instrument follows.",
    keyPoints: [
      "Access — primary sources at your desk",
      "Method — corpus analysis, network mapping, scale",
      "Critique — archives are biased samples; OCR gaps",
      "Quantitative finds patterns; qualitative explains them",
      "Question leads, instrument follows",
    ],
    tips: "Naming a real digital humanities technique (distant reading, corpus linguistics) plus one critical caveat shows you'd use the tools without worshipping them.",
  },
  {
    code: "arts-011",
    category: "Arts & Humanities",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How would you defend the value of humanities education in a technology-driven economy?",
    description:
      "The signature challenge question of the field. The interviewer wants a defence that engages the economic argument on its own terms rather than retreating to intrinsic-value claims alone.",
    sampleAnswer:
      "I'd defend it on three grounds, deliberately including the economic one first, because that's the language the challenge speaks. Economically: automation is systematically consuming routine work — including routine code — and what survives is what resists automation: contextual judgement, ethical reasoning, cross-cultural communication, narrative sense-making. Employers themselves report the shortage isn't technical skills, which machines increasingly supply, but the ability to write clearly, interpret ambiguity and exercise judgement — humanities graduates' core training. This is why tech companies recruit philosophers and why 'prompt engineering' is, at heart, rhetoric. Cognitively: humanities train exactly what a noisy information economy starves us of — the discipline of slow reading, weighing incomplete evidence, constructing arguments that survive scrutiny, and detecting manipulation; a society drowning in generated content needs people trained to ask of every text: who made this, for whom, and what does it want me to feel? Civically: democracies run on shared stories and the ability to disagree productively; history, literature and philosophy are the training grounds of that capacity — you can see the cost of their absence in public discourse. And finally, on intrinsic grounds I refuse to concede: a civilisation's novels, histories and artworks are its memory and self-understanding — we don't fund them only because they're useful, the way we don't fund mathematics only for engineering. A society that funds only what it can price eventually discovers it has priced out its own judgement.",
    keyPoints: [
      "Economic defence — judgement is the scarce, automation-proof skill",
      "Cognitive defence — reading, evidence, detecting manipulation",
      "Civic defence — democratic capacity is trained in the humanities",
      "Intrinsic value stated without apologising for it",
      "Concrete hooks — tech hiring philosophers, misinformation costs",
    ],
    tips: "Concede nothing yet concede tone: engage the economic case on its own data, then broaden — a defence that only says 'art is priceless' loses the room.",
  },
  {
    code: "arts-012",
    category: "Arts & Humanities",
    difficulty: "advanced",
    questionType: "strategy",
    question: "Where is the line between cultural appropriation and cultural appreciation in the arts?",
    description:
      "A genuinely contested cultural question. The interviewer wants rigorous reasoning that holds complexity — engagement with power and context — rather than a slogan in either direction.",
    sampleAnswer:
      "I'd start by defining both terms carefully, because the debate fails without that. Appreciation is engaging with another culture's forms with understanding and respect; appropriation is taking those forms' currency while their originators remain excluded or mocked — the classic asymmetry: the borrowed element enriches the borrower while the source community is still penalised for it — cornrows 'edgy' on a magazine cover, 'unprofessional' on the Black woman who created them. Three questions move individual cases from slogan to judgement. Context: did the artist study the form or strip-mine it — a jazz musician learning the tradition's grammar is different from a producer sampling a sacred chant into a jingle. Power: who profits, and does the source community control its own representation — the difference is why collaborations credited and paid are categorically different from lifted aesthetics. Harm: does the use caricature, exoticise or flatten a living practice into costume? Under those questions, most clear cases resolve: wearing a sari invited by Indian friends to a wedding is participation; a fashion brand trademarking a Maori motif for profit is extraction. Where I push back on the hardest-line position: cultures have never been sealed containers — every tradition, including 'Western' classical music, is a sediment of borrowings, and declaring all cross-pollination theft both misreads history and would impoverish the art of every community. The workable ethic isn't 'never touch' — it's engagement with credit, benefit-sharing and an openness to being told you got it wrong. The line isn't between touching and not touching; it's between honouring and extracting.",
    keyPoints: [
      "Define both terms — engagement vs extraction",
      "The asymmetry test — who profits, who remains excluded",
      "Three working questions — context, power, harm",
      "Concede that cultures are historically porous — avoid absolutism",
      "Workable ethic — credit, benefit-sharing, correctability",
    ],
    tips: "The structure 'the line isn't between touching and not touching; it's between honouring and extracting' lands well — but back it with concrete cases on both sides.",
  },
  {
    code: "arts-013",
    category: "Arts & Humanities",
    difficulty: "advanced",
    questionType: "ethics",
    question: "How should museums handle artefacts acquired during colonial periods?",
    description:
      "A cultural-ethics question testing your ability to weigh competing legitimate claims — restitution, stewardship, access, legal precedent — and reach a defensible process.",
    sampleAnswer:
      "This is a clash of legitimate claims, not a simple villains-and-victims story, and I'd design a process rather than recite a verdict. The case for return is strongest where an object was taken under coercion — looted war trophies, seized sacred items — the Benin Bronzes taken in a punitive 1897 raid are the paradigm: no serious argument supports retaining loot. Claims are weaker where objects left under circumstances historians genuinely dispute, where return raises preservation questions, or where an object has become part of another nation's heritage over centuries. So my process: first, provenance transparency — museums should publish full acquisition records; collections that can't survive transparency have already answered the question. Second, case-by-case adjudication with the source community at the table — a claims commission involving origin nations, not unilateral museum discretion, since museums judging their own cases is the definition of conflicted interest. Third, differentiated outcomes: full restitution for sacred and coerced objects; negotiated shared stewardship where provenance is contested — long-term loans, co-curation, travelling exhibitions; digital repatriation — high-resolution scans and shared revenue — where objects are too fragile to travel. Fourth, honest labelling in the interim: while disputes continue, museums can at least stop telling half-stories — 'acquired 1897' with no mention of the raid is itself a colonial act. The deeper principle: museums justify their existence as guardians of world heritage, and world heritage is best guarded with the world's consent, not despite it. Restitution isn't the death of encyclopaedic museums — it's their path back to legitimacy.",
    keyPoints: [
      "Acknowledge legitimate claims on multiple sides",
      "Strongest case — objects taken by force (Benin Bronzes)",
      "Provenance transparency as the first step",
      "Case-by-case adjudication with source communities at the table",
      "Differentiated outcomes — return, shared stewardship, digital repatriation",
    ],
    tips: "Name a concrete case (the Benin Bronzes, Kohinoor, the Parthenon marbles) and commit to a process — process answers score higher than verdict answers because they show judgement.",
  },
  {
    code: "arts-014",
    category: "Arts & Humanities",
    difficulty: "advanced",
    questionType: "strategy",
    question: "Design an interdisciplinary project connecting the humanities with technology.",
    description:
      "A design question testing genuine synthesis: the strongest answers make both halves necessary, not decorative. The interviewer wants a concrete project with a real humanities question driving it.",
    sampleAnswer:
      "Project: 'Echoes of the City' — mapping how a city's collective memory forms, disappears and revives, using oral history plus language technology. The humanities core: collecting oral histories of a neighbourhood facing demolition — residents' narratives of place, in three languages, with consent and community ownership of recordings; the questions are humanities questions: whose memory gets preserved, how does place anchor identity, and who decides what a city remembers when it redevelops. The technology half is the amplifier: speech-to-text models transcribe the archive, and named-entity recognition tags places, dates and events, building a navigable map where each street carries the voices attached to it. Analysis: we track which memories cluster around which spaces, compare the narratives of long-term residents versus newcomers, and visualise the 'memory density' of the city — making the invisible archive visible to planners. Crucially, the machine parts answer humanities questions rather than perform spectacle, and the humanities keeps the tech honest: we audit the transcription models for how badly they handle dialect — expecting the finding that they fail worst on the least-documented speakers, which is itself a publishable result about whose voices technology preserves. The output is layered: an interactive public map, an academic paper, and — the part that makes it matter — a memory dossier submitted to the redevelopment consultation, so the archive has a civic use, not just an academic one. Every element fails if either discipline is removed; that's the test of real interdisciplinarity.",
    keyPoints: [
      "A humanities question drives the project — tech amplifies it",
      "Concrete methods on both sides — oral history plus NLP",
      "Critical component — auditing the tech for bias",
      "Layered outputs — public, academic, civic",
      "The removal test — the project fails without either half",
    ],
    tips: "The sentence 'the tech answers humanities questions rather than performing spectacle' plus the model-bias audit shows humanities insight shaping technical design — that's the synthesis interviewers want.",
  },
  {
    code: "arts-015",
    category: "Arts & Humanities",
    difficulty: "advanced",
    questionType: "technical",
    question: "How do you approach originality when all creative work builds on prior traditions?",
    description:
      "A theory-of-creativity question. The interviewer wants a considered position on originality as recombination and transformation rather than ex nihilo invention — plus the ethical line between influence and plagiarism.",
    sampleAnswer:
      "I accept the premise and reject the conclusion. Nothing is made from nothing — Homer built on an oral tradition, Shakespeare lifted plots, jazz standards were written to be reinterpreted, and T.S. Eliot, who wrote 'immature poets imitate; mature poets steal', is required reading on exactly this. If those facts made originality impossible, we'd have no originals. The resolution is that originality is transformation, not ex nihilo creation — what matters is the distance travelled from the source and what of yourself you add. I'd test originality along four axes: synthesis — connecting things never connected (Hamilton's innovation isn't inventing hip-hop or American history, but the collision); displacement — moving a form into a new context or medium; inversion — turning the tradition's premise inside-out; and voice — the accumulated sensibility that makes two artists' treatments of the same subject irreducibly different. The last is why influence and plagiarism are different in kind, not degree: influence is transformed material carrying the borrower's vision; plagiarism is untransformed material carrying no one's — the difference is measured in what the artist added, not in whether they borrowed. Practically, this shapes how I work: I read widely in the tradition I'm entering, identify its clichés, and push my drafts away from my first instincts, since my first instincts are usually the tradition's averages. The goal isn't to escape influence — that's impossible — it's to metabolise it so thoroughly that the work could only have come from me.",
    keyPoints: [
      "Accept the premise — all work builds on tradition",
      "Originality = transformation, not creation from nothing",
      "Four axes — synthesis, displacement, inversion, voice",
      "Influence vs plagiarism — transformation is the difference",
      "Working method — read the tradition, then push away from its averages",
    ],
    tips: "Owning the Eliot line, then correcting it with 'what matters is distance travelled' shows you can quote authority and think past it in the same breath.",
  },
]
