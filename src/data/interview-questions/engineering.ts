import type { InterviewQuestionSeed } from "./types"

/**
 * Engineering — 15 questions
 * eng-001…eng-005 beginner · eng-006…eng-010 intermediate · eng-011…eng-015 advanced
 */
export const engineeringQuestions: InterviewQuestionSeed[] = [
  {
    code: "eng-001",
    category: "Engineering",
    difficulty: "beginner",
    questionType: "technical",
    question: "Explain the software development life cycle.",
    description:
      "A fundamentals check. The interviewer verifies you understand how professional software moves from idea to production — and that you can explain it simply.",
    sampleAnswer:
      "The SDLC is the structured path software takes from idea to retirement. It begins with requirement analysis — understanding what users and the business actually need, documented as specifications. Next is design: architecture, database schemas and interface contracts, decided before code is written. Implementation is the coding phase, ideally in small increments with version control. Testing runs alongside — unit, integration and system testing to catch defects at each level. Deployment releases the software to users, and maintenance follows — fixing bugs, monitoring performance and evolving features as needs change. Modern teams run this as iterative cycles rather than one straight line: in my projects we worked in two-week sprints, so every phase repeated with feedback instead of discovering problems at the end. The core idea is simple — find mistakes early, because a requirement error caught in design costs a fraction of one caught in production.",
    keyPoints: [
      "Name the phases — requirements, design, implementation, testing, deployment, maintenance",
      "Explain the purpose of each phase in one line",
      "Mention modern practice — iterative/agile vs waterfall",
      "Core principle — catch errors early, cost of late defects",
      "Give an example (sprints, CI) to show real exposure",
    ],
    tips: "A simple diagram on the whiteboard (phases in a loop) plus one sentence per phase beats a memorised textbook paragraph.",
  },
  {
    code: "eng-002",
    category: "Engineering",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is the difference between frontend and backend development?",
    description:
      "The most basic architecture split. The interviewer checks whether you understand the division of responsibilities and can place technologies correctly.",
    sampleAnswer:
      "The frontend is everything the user sees and interacts with — the browser-side of an application: layout, buttons, forms and the experience of using them. It's built with HTML for structure, CSS for styling, and JavaScript frameworks like React or Vue for interactivity, and its quality is measured in usability and responsiveness. The backend is everything that runs on the server: APIs that receive requests, business logic that decides what's allowed, databases that store the data, authentication and integrations with other services — typically written in Node.js, Python, Java or Go. They meet at the API boundary: the frontend sends a request, the backend processes it and returns data, usually as JSON. A simple example: on an e-commerce site, the product gallery is frontend work; the price calculation, inventory check and payment processing are backend work. Full-stack simply means one person can build across that boundary, but the split is where most debugging starts.",
    keyPoints: [
      "Frontend = browser-side, what the user interacts with",
      "Backend = server-side — APIs, logic, database, auth",
      "The API/JSON boundary where they meet",
      "Name typical technologies for each side",
      "Concrete example — an e-commerce flow",
    ],
    tips: "Draw the request lifecycle (browser → API → server → database → back) — a 20-second sketch shows more understanding than a paragraph.",
  },
  {
    code: "eng-003",
    category: "Engineering",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is object-oriented programming?",
    description:
      "A core paradigm question. The interviewer checks whether you understand OOP as a modelling tool with four pillars — and can give a concrete example, not just recite definitions.",
    sampleAnswer:
      "Object-oriented programming is a way of organising code around objects — bundles of data (attributes) and the behaviour that operates on that data (methods) — instead of loose functions and variables. A class is the blueprint; an object is a live instance of it. If I model a college, I'd have a Student class with attributes like name and enrolled courses, and methods like registerCourse() — the data and the operations that touch it live together. Four principles define the paradigm: encapsulation hides internal state behind a public interface so other code can't corrupt it; inheritance lets classes reuse and extend behaviour — a GraduateStudent extends Student; polymorphism lets the same call behave differently by type — tuitionFee() computes differently for each subclass; abstraction exposes only what matters, hiding complexity. The benefit is maintainability: when behaviour changes, I know exactly where to look, and well-encapsulated changes don't ripple across the codebase.",
    keyPoints: [
      "Define class vs object with an example",
      "The four pillars — encapsulation, inheritance, polymorphism, abstraction",
      "One line explaining what each pillar buys you",
      "Real example — Student, Payment, Vehicle",
      "Why it matters — maintainability and modularity",
    ],
    tips: "For each pillar have one real code example ready — interviewers often follow up with 'can you show encapsulation in your project?'",
  },
  {
    code: "eng-004",
    category: "Engineering",
    difficulty: "beginner",
    questionType: "technical",
    question: "Explain the difference between SQL and NoSQL databases.",
    description:
      "Tests data-modelling fundamentals. The interviewer wants to know when you'd choose each — consistency and structure versus flexibility and scale — not which one is 'better'.",
    sampleAnswer:
      "SQL databases like PostgreSQL and MySQL are relational: data lives in tables with predefined schemas, rows relate through keys, and relationships are the whole point — an order joins to a customer. They guarantee ACID transactions, so money moves atomically, and they enforce integrity at the database level. NoSQL databases come in several flavours — document stores like MongoDB, key-value stores like Redis, wide-column stores like Cassandra — with flexible schemas: a document can carry whatever fields it needs, which suits rapidly evolving applications. The trade-offs: SQL gives strong consistency and powerful joins but can struggle to scale horizontally; NoSQL scales out easily across servers and handles huge volumes or unstructured data, but often trades away joins and strict transactions, moving integrity logic into the application. My rule of thumb: default to SQL for anything transactional — payments, inventory, records — and consider NoSQL for high-volume or shape-shifting data like activity feeds, sessions or content. Many real systems use both, each for what it does best.",
    keyPoints: [
      "SQL = relational, structured schemas, tables and joins",
      "NoSQL types — document, key-value, wide-column",
      "Flexible schema vs enforced schema",
      "Trade-offs — ACID consistency vs horizontal scale",
      "When to choose which, with a concrete example",
    ],
    tips: "The scored answer includes 'it depends on the use case' — dogmatic answers in either direction are a red flag.",
  },
  {
    code: "eng-005",
    category: "Engineering",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is version control?",
    description:
      "A workflow fundamentals question. The interviewer checks whether you can work in a team without breaking the shared codebase — branching, commits, pull requests.",
    sampleAnswer:
      "Version control is a system that records every change to a codebase over time, so you can track who changed what, why, and roll back safely when something breaks. Git is the de-facto standard — a distributed system where every developer has the full history locally, making commits, branches and merges fast. The workflow matters more than the tool: I commit small, logical changes with clear messages; I create a branch for each feature instead of working on main; I open a pull request so teammates can review before merging — which catches bugs and spreads knowledge; and I push regularly so work is backed up and visible. Beyond history, version control is collaboration infrastructure: two engineers can work on different features simultaneously and Git merges the results. It's also accountability — when a bug appears, git bisect finds exactly which change introduced it. Working without it in a team is like sharing one Word document by email attachment.",
    keyPoints: [
      "Definition — records every change, enables rollback",
      "Git as the standard — distributed nature",
      "Healthy workflow — branches, small commits, PRs, reviews",
      "Collaboration and accountability benefits",
      "Practical tool — git bisect, history, blame",
    ],
    tips: "Mention your own workflow (branch names, commit style, PR reviews) — teams hire for habits, not definitions.",
  },
  {
    code: "eng-006",
    category: "Engineering",
    difficulty: "intermediate",
    questionType: "technical",
    question: "Explain how you would debug a complex application issue.",
    description:
      "Tests systematic thinking under uncertainty. The interviewer wants a repeatable method — reproduce, isolate, hypothesise, test — rather than guessing or scattergun changes.",
    sampleAnswer:
      "My first rule: reproduce it reliably — a bug I can trigger on demand is half solved, and if it only happens in production, I gather logs, user steps and environment details to recreate it. Second, isolate: I narrow the blast radius by bisecting the system — is it frontend or backend? Which endpoint? Which layer? Git bisect is powerful here if the code worked before. Third, I form one hypothesis at a time and test it with the cheapest possible experiment — a log line, a debugger breakpoint, a network trace — never editing code blindly on a hunch, because that turns debugging into superstition. Fourth, once I find the root cause, I fix the cause, not the symptom: a null value crashing the UI is fixed by the source producing it, not by a defensive check at the crash site. Finally, I write a regression test that fails before the fix and passes after — a bug fixed without a test will return. I debugged a slow report page this way in my internship: reproduction showed it wasn't the database but an N+1 query loop; the fix was one batch query, and the test keeps it fixed.",
    keyPoints: [
      "Reproduce reliably first — gather evidence if prod-only",
      "Isolate — bisect the system, use git bisect",
      "One hypothesis at a time, cheapest test first",
      "Fix root cause, not symptom",
      "Add a regression test so it stays fixed",
    ],
    tips: "The N+1 query or 'log line, not guess' anecdotes are gold — have one real debugging story ready with its timeline.",
  },
  {
    code: "eng-007",
    category: "Engineering",
    difficulty: "intermediate",
    questionType: "technical",
    question: "What is the difference between REST and GraphQL?",
    description:
      "An API design question. The interviewer wants the architectural trade-off — resource endpoints versus a flexible query language — and when each fits.",
    sampleAnswer:
      "REST models an API as resources addressed by URLs — /users/42, /users/42/orders — manipulated with standard HTTP verbs: GET reads, POST creates, PUT/PATCH updates, DELETE removes. It's cacheable, universally understood and easy to monitor, but its shape is fixed by the server: a mobile screen that needs the user's name and their last order either makes two requests or over-fetches a heavy user object that includes everything. GraphQL flips the control: one endpoint, and the client sends a query describing exactly the fields it needs — name and last order in a single round trip. It solves over-fetching and under-fetching elegantly and collapses complex graphs into one request. The costs: HTTP caching is harder because everything is a POST to /graphql, queries can be expensive without depth limiting, and error handling plus monitoring are less standardised. My rule of thumb: REST for simple, cacheable, resource-shaped services; GraphQL when many different clients need many different slices of deeply related data. My projects used REST for CRUD endpoints, and I'd reach for GraphQL for a product with a rich, evolving mobile UI.",
    keyPoints: [
      "REST — resources, HTTP verbs, cacheable, standard",
      "REST's weakness — over-fetching/under-fetching, multiple round trips",
      "GraphQL — single endpoint, client-shaped queries",
      "GraphQL's costs — caching, query cost, complexity",
      "When to choose each — concrete scenario",
    ],
    tips: "The contrast 'server-defined shapes vs client-defined shapes' is the one-liner that shows you truly get the difference.",
  },
  {
    code: "eng-008",
    category: "Engineering",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How do you optimize application performance?",
    description:
      "Tests whether you optimise with measurements, not guesses. The interviewer wants a profiling-first mindset and a layered view — frontend, backend, database, infrastructure.",
    sampleAnswer:
      "First principle: measure before touching anything — a profiler or APM trace beats intuition, because slow code is almost never where developers guess. Once I know where time actually goes, I work layer by layer. On the frontend: reduce payload and blocking — lazy-load images, code-split bundles, minimise render work, ship smaller assets. On the network: compress responses, use CDNs, paginate heavy endpoints. On the backend: cache what's expensive and frequently read — Redis for hot data; make calls asynchronous where the user needn't wait; batch external API calls. In the database — where most real bottlenecks live: add indexes matching the actual query patterns, eliminate N+1 loops, select only needed columns, and paginate. At infrastructure: scale horizontally behind a load balancer once the node is tuned. And the golden rule after any change: benchmark again, because some 'optimisations' regress and every one adds complexity that must pay rent. In my internship I took a report from 8 seconds to under 1.5 — 90% of that was two indexes and one batched query, not clever code.",
    keyPoints: [
      "Measure first — profiler/APM data, not intuition",
      "Frontend — payload, code splitting, rendering",
      "Backend — caching, async work, batching",
      "Database — indexes, N+1 elimination, pagination",
      "Re-benchmark after changes; complexity must pay rent",
    ],
    tips: "Have one before/after number from a real project ('8s → 1.5s, two indexes') — a quantified story is unbeatable.",
  },
  {
    code: "eng-009",
    category: "Engineering",
    difficulty: "intermediate",
    questionType: "technical",
    question: "Explain database indexing.",
    description:
      "Tests understanding of the single most-used database optimisation. The interviewer wants the mechanism (a lookup structure), the trade-off (write cost, space), and when indexes hurt.",
    sampleAnswer:
      "An index is a lookup structure the database maintains alongside a table so it can find rows without scanning every one — like a book's index versus reading every page. Most indexes are B-trees: balanced structures where a lookup takes O(log n) steps, so a million-row table needs a handful of page reads instead of a million. When I run a query filtering on an indexed column, the database seeks directly to matching rows; the same query unindexed becomes a full table scan. Composite indexes serve multi-column filters, and the column order matters — an index on (user_id, created_at) serves queries filtering user and date range but not a lone created_at filter. The costs are real: every INSERT, UPDATE and DELETE must update each index, which slows writes, and each index consumes storage and memory. So indexing is engineering, not decoration: index the columns your queries actually filter, join or sort on — commonly foreign keys — and verify with the query planner (EXPLAIN) that the index is used. A missing index on a hot foreign key is the most common performance bug I've seen.",
    keyPoints: [
      "Definition — auxiliary structure for fast lookups (B-tree)",
      "Complexity gain — O(log n) vs full scan",
      "Composite indexes and column order",
      "Trade-offs — slower writes, storage overhead",
      "Index for actual query patterns; verify with EXPLAIN",
    ],
    tips: "If you can, read the query plan language for one real database (Postgres EXPLAIN ANALYZE) — saying 'the planner chose a seq scan' lands very well.",
  },
  {
    code: "eng-010",
    category: "Engineering",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How do you approach writing maintainable code?",
    description:
      "Tests engineering maturity — whether you write for the next reader, not just the compiler. The interviewer wants practices and habits, with reasons attached.",
    sampleAnswer:
      "Code is read far more often than it's written, so I optimise for the next reader — usually me in three months. Concretely: I name things honestly — a function called calculateMonthlyRepayment shouldn't also send emails; if the name can't capture the behaviour, the behaviour is probably doing too much. I keep functions small and single-purpose, returning early instead of nesting conditionals four levels deep. I avoid clever code — a one-liner that takes ten minutes to understand is a ten-minute tax on every future reader. I let the codebase's conventions win over my preferences — consistency across a team beats individual style. I write tests as executable documentation: a good test file shows how a function is meant to be used. I extract duplication once it appears a third time, but not before — premature abstraction is worse than duplication. And I use version control well: small commits, clear messages, PRs that describe the why — the commit history is the first place the next maintainer looks. In my project, the modules where I held these habits were the ones teammates could extend without calling me.",
    keyPoints: [
      "Code is read more than written — optimise for readers",
      "Honest naming and single-purpose functions",
      "Avoid cleverness; follow codebase conventions",
      "Tests as documentation; small commits, clear messages",
      "DRY in moderation — no premature abstraction",
    ],
    tips: "The phrase 'leave the codebase better than you found it' plus a story of a teammate extending your module unaided is the strongest close.",
  },
  {
    code: "eng-011",
    category: "Engineering",
    difficulty: "advanced",
    questionType: "technical",
    question: "How would you design a scalable distributed system?",
    description:
      "A system design question testing horizontal thinking. The interviewer wants requirements first, then the standard scale-out toolkit — statelessness, partitioning, caching, queues, replication.",
    sampleAnswer:
      "I'd start with requirements — expected load, latency targets, consistency needs and failure tolerance — because 'scalable' means nothing without numbers. Design sketch for, say, a high-traffic service: put a load balancer in front of multiple stateless application servers, so any node can serve any request and capacity is added by launching more nodes. Keep servers stateless by moving session state to Redis and files to object storage. Scale the database layer with replication — read replicas serving queries, a primary handling writes — and partition (shard) the data when one machine can't hold or serve it, splitting by user or geography. Add a caching layer for hot reads, which typically absorb the majority of traffic. Introduce message queues between components so traffic spikes buffer in the queue instead of crashing downstream services, and slow work like emails happens asynchronously. Build in observability from day one — metrics, logs, traces — because you can't scale what you can't see. And design for failure: health checks, circuit breakers and graceful degradation, since at scale hardware failure is a certainty, not a risk. Then I'd load-test and let real measurements drive where to optimise next.",
    keyPoints: [
      "Requirements first — load, latency, consistency targets",
      "Stateless app servers behind a load balancer",
      "Database — replication for reads, sharding for scale",
      "Caching and async queues to absorb spikes",
      "Observability and failure-tolerant design",
    ],
    tips: "Say the numbers out loud — '10k requests/sec, p99 under 200ms' — designers who quantify get hired over designers who decorate.",
  },
  {
    code: "eng-012",
    category: "Engineering",
    difficulty: "advanced",
    questionType: "technical",
    question: "Explain the trade-offs between microservices and monolithic architecture.",
    description:
      "A classic architecture trade-off question. The interviewer penalises 'microservices always' — the strong answer treats microservices as an organisational tool with real costs, and knows when a monolith wins.",
    sampleAnswer:
      "A monolith is one deployable unit — simpler to develop, test, deploy and debug: one codebase, one transaction for business logic, and one thing to monitor. Its weakness is at scale: the team grows and everyone ships through the same release pipeline, so coordination costs climb, and one slow module can take down the whole app; the codebase itself can ossify. Microservices split the system into independently deployable services with owned boundaries — teams ship at their own pace, scale only the hot components, and choose the right storage per service. The price is steep: you inherit distributed-systems complexity — network latency, partial failures, retries, and data consistency across services (sagas instead of transactions), plus operational overhead: service discovery, monitoring, deployment pipelines for each service. My practical stance: start with a well-modularised monolith — clean internal boundaries, one module per domain — and split out a service only when a specific pain justifies it: a team bottleneck, a distinct scaling profile, or a different availability requirement. Most of microservices' benefits can be captured by good module boundaries first — the extract-later path is far cheaper than premature distribution.",
    keyPoints: [
      "Monolith strengths — simplicity, transactions, easy debugging",
      "Monolith limits — team coordination, single point of scaling",
      "Microservice strengths — independent deploys, per-service scale",
      "Microservice costs — network failures, consistency, ops burden",
      "Recommendation — modular monolith first, extract on real pain",
    ],
    tips: "The scored line: 'the first architectural decision is team structure — Conway's law is real' — say it with your reasoning.",
  },
  {
    code: "eng-013",
    category: "Engineering",
    difficulty: "advanced",
    questionType: "technical",
    question: "How would you troubleshoot a production performance bottleneck?",
    description:
      "An incident-response scenario. The interviewer wants structured triage — stabilise, localise, diagnose, fix — plus tooling fluency and composure under pressure.",
    sampleAnswer:
      "In production the order of operations matters: stabilise first, diagnose second. Step one — assess severity and protect users: if the system is degrading, I'd scale out replicas or roll back the last deploy before root-causing; heroics can wait, the user experience can't. Step two — localise with the golden signals: latency, traffic, errors and saturation — from monitoring dashboards. Which endpoint or layer is slow? CPU pegged means compute; memory climbing means a leak; disk or network saturation shows in I/O waits; queue depth exploding points to a downstream dependency. Step three — instrument the suspect: APM traces to find the slow span, slow query logs for the database, EXPLAIN on the worst query, flame graphs for hot code. A huge share of real incidents resolve to a familiar set: a missing index after a release, an N+1 introduced by an ORM, a retry storm amplifying a dependency failure, a cache expiry stampede, or a config change deploying with the code. Step four — fix with the smallest safe change: add the index, cap the retries, restore the cache warm-up. Step five — document a blameless postmortem: timeline, root cause, and the guardrail that prevents recurrence — a load test, an alert threshold, a canary deployment. What I would never do is debug by untested live changes; in a production incident, every action should be reversible.",
    keyPoints: [
      "Stabilise first — roll back or scale before diagnosing",
      "Localise with golden signals and dashboards",
      "Instrument — APM traces, slow query logs, flame graphs",
      "Know the usual suspects — indexes, N+1, retry storms, stampedes",
      "Blameless postmortem and a preventive guardrail",
    ],
    tips: "Interviewers watch for composure signals: 'roll back first, root-cause later' is the sentence that separates engineers from tinkerers.",
  },
  {
    code: "eng-014",
    category: "Engineering",
    difficulty: "advanced",
    questionType: "technical",
    question: "How would you design a highly available application?",
    description:
      "Tests understanding of uptime engineering. The interviewer wants redundancy at every layer, failure isolation, and honest treatment of trade-offs — availability is bought with complexity.",
    sampleAnswer:
      "High availability means the system keeps serving through failures, and you buy it by removing single points of failure at every layer — within and across data centres. Application layer: run multiple stateless instances across availability zones behind a load balancer with health checks, so dead nodes are drained automatically. Data layer — the hard part: replication with automated failover, so a primary's death promotes a replica in seconds, and backups with tested restores for the disaster that replication can't save you from. Then failure isolation: bulkheads and circuit breakers so one broken dependency doesn't exhaust threads and cascade; timeouts on every call, because an unbounded wait is an outage in waiting. Async patterns help too — if a message queue sits between components, downstream slowness buffers instead of propagating. Deployment hygiene is availability work: rolling deploys and canaries so releases never take the whole fleet down, and feature flags to kill bad code instantly without a redeploy. Define the target honestly — 99.9% allows 43 minutes down per month, 99.99% allows 4; each extra nine costs real money and complexity, so availability should match the business need, not vanity. And test it: game days where you kill instances on purpose, because an untested failover is a rumour.",
    keyPoints: [
      "Eliminate single points of failure — multi-zone, replicated",
      "Automated failover, tested backup restores",
      "Failure isolation — circuit breakers, timeouts, bulkheads",
      "Safe deploys — rolling, canaries, feature flags",
      "Right-sized SLO — cost of each nine, tested with game days",
    ],
    tips: "The closer 'an untested failover is a rumour' is the kind of hard-won wisdom that distinguishes a senior answer.",
  },
  {
    code: "eng-015",
    category: "Engineering",
    difficulty: "advanced",
    questionType: "technical",
    question: "Explain how you would approach system architecture for millions of users.",
    description:
      "The capstone design question. The interviewer tests whether you can evolve an architecture through growth stages — and communicate the reasoning, not just a buzzword diagram.",
    sampleAnswer:
      "I'd first pin down the real shape of the load: read-heavy or write-heavy? Most consumer products are 95% reads, which changes everything. Early stage — tens of thousands of users — a well-built monolith with a relational DB, caching and a CDN handles it comfortably; over-engineering now would burn time better spent on the product. Growth stage — hundreds of thousands: I'd add the standard layers: a CDN for static assets, Redis caching for hot reads, database read replicas, and background workers so slow tasks leave the request path. Scale stage — millions: application servers scale horizontally behind load balancers; the database becomes the bottleneck, so I'd shard by a natural key like user or region, denormalise where reads demand it, and move heavy features — feeds, notifications, analytics — into separate services with their own storage, chosen by access pattern. Cross-cutting throughout: observability (metrics, tracing, logs) from day one, because scale decisions must be data-driven; asynchronous design with queues so spikes buffer instead of break; and capacity planning with load tests ahead of predicted growth, not behind it. The one principle I'd hold through every stage: make the smallest architecture change that meets the measured need — premature distribution creates more outages than traffic ever will.",
    keyPoints: [
      "Understand load shape first — read vs write ratio",
      "Stage the architecture — monolith, cache/replicate, then shard",
      "Standard scale toolkit — CDN, cache, replicas, queues",
      "Storage per access pattern — shard, denormalise, split services",
      "Observability and load-testing as continuous disciplines",
    ],
    tips: "Tell it as an evolution story with rough user numbers per stage — it shows you've thought about when, not just what.",
  },
]
