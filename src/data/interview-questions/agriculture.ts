import type { InterviewQuestionSeed } from "./types"

/**
 * Agriculture — 15 questions
 * agri-001…agri-005 beginner · agri-006…agri-010 intermediate · agri-011…agri-015 advanced
 */
export const agricultureQuestions: InterviewQuestionSeed[] = [
  {
    code: "agri-001",
    category: "Agriculture",
    difficulty: "beginner",
    questionType: "technical",
    question: "Why is agriculture important for a country's economy?",
    description:
      "A fundamentals question that starts most agriculture interviews. The interviewer wants a structured view beyond 'food' — employment, industry linkages, trade and stability.",
    sampleAnswer:
      "Agriculture matters on five levels. First, food security — a country that cannot feed itself is strategically dependent on others' harvests and goodwill; import dependence makes food inflation a foreign-policy problem. Second, employment: in India, agriculture still employs over 40% of the workforce, so its health determines rural incomes at national scale — no poverty-reduction story exists that doesn't run through farms. Third, industrial linkages: agriculture is upstream and downstream of huge sectors — inputs like fertiliser, seed and machinery on one side; food processing, textiles, and retail on the other — a weak harvest pulls the whole chain. Fourth, trade and forex: agri-exports and the import bill for edible oils or pulses move the current account — India's pulse imports are a case study in how domestic shortfalls become foreign-currency drains. Fifth, social stability: distress migrations, farm-loan cycles and rural unemployment all trace back to farm economics — rural distress is a national event, not a sectoral one. That's also why I want to work in this field: it's one of the few sectors where a technical improvement — a better seed, a smarter irrigation schedule — compounds into food prices, employment and villages that thrive instead of emptying.",
    keyPoints: [
      "Food security as strategic autonomy",
      "Employment share — the rural income base",
      "Industry linkages — inputs upstream, processing downstream",
      "Trade and forex effects",
      "Social stability — distress is national, not sectoral",
    ],
    tips: "Attach a number to each layer (40% workforce, forex impact) — agriculture interviews reward candidates who think in systems with data attached.",
  },
  {
    code: "agri-002",
    category: "Agriculture",
    difficulty: "beginner",
    questionType: "technical",
    question: "What are the main cropping seasons, and why do they matter?",
    description:
      "A basics question testing practical field literacy. The interviewer wants the kharif/rabi/zaid structure and — more importantly — what farm management decisions depend on it.",
    sampleAnswer:
      "In the Indian system, there are three cropping seasons. Kharif — sown with the arrival of the monsoon around June, harvested September–October: rain-dependent summer crops — rice, maize, bajra, cotton, soybean, groundnut. Rabi — sown October–November on residual soil moisture or irrigation, harvested March–April: wheat, chickpea, mustard, barley — these need cool, dry ripening weather. Zaid — the short summer window between them, March–June: fast, irrigated, high-value crops — melons, cucumber, fodder, vegetables. Why seasons structure everything: input planning — seed, fertiliser and credit demand spike before each sowing window, and missing a window means waiting months; water management — kharif is gamble-on-rain while rabi lives or dies on irrigation scheduling and groundwater policy; pest and disease cycles follow the calendar — sowing date shifts are the cheapest pest-control tool, since early or late sowing can dodge a pest's peak; and market timing — all kharif rice hitting the market at once depresses prices, so staggered sowing and storage decisions are income strategy. The deeper point: seasonality is why farm income is lumpy — one or two paydays a year — and understanding that rhythm is prerequisite to any advisory, credit or policy work in agriculture.",
    keyPoints: [
      "Three seasons — kharif, rabi, zaid, with months",
      "Typical crops per season and their water needs",
      "Sowing windows drive input, credit and labour planning",
      "Sowing dates as pest management tool",
      "Seasonal income lumpiness — one or two paydays a year",
    ],
    tips: "Tie the seasons to decisions (credit timing, sowing-date pest dodges) — agronomy interviews distinguish students who know dates from those who know what the dates decide.",
  },
  {
    code: "agri-003",
    category: "Agriculture",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is soil fertility and why does it matter?",
    description:
      "A soil-science basic. The interviewer wants fertility understood as a living system — nutrients plus structure plus biology — not just NPK content.",
    sampleAnswer:
      "Soil fertility is a soil's capacity to supply the nutrients, water and root environment a crop needs — and I'd stress that it's three systems, not one. The chemical side: the stock and balance of nutrients — nitrogen, phosphorus, potassium, the secondary and micronutrients — and critically their availability, which pH governs: at very acidic or alkaline pH, nutrients present in the soil become chemically locked. The physical side: structure and texture — how well the soil holds water, drains, and lets roots penetrate; compacted or waterlogged soil starves roots of oxygen regardless of nutrient content. The biological side: the organisms — from earthworms to microbes and mycorrhizal fungi — that mineralise organic matter into plant-available nutrients; a soil with good organic matter is a functioning nutrient economy. Why it matters: fertility is the base of yield — every agronomic input works on top of it. And its loss is quiet: erosion removes the top centimetres, where most fertility lives, in seasons; continuous monoculture with fertiliser alone mines organic matter, so yields sag even as input costs rise. That's why the standard tools are soil testing followed by targeted, not habitual, fertilisation; organic matter return through residues, manure and compost; crop rotation and legumes that fix nitrogen; and cover crops protecting bare soil from erosion. A useful mental model: treat soil like a bank account — fertility is the balance, and every harvest is a withdrawal; sustainable farming is the discipline of recording what you're taking out.",
    keyPoints: [
      "Definition — capacity to supply nutrients, water, root environment",
      "Three systems — chemical (NPK, pH), physical (structure), biological",
      "Yield is built on it — everything else works on top",
      "Degradation — erosion, organic-matter mining",
      "Tools — soil testing, organic matter, rotation, cover crops",
    ],
    tips: "The bank-account model (fertility is the balance, harvest is a withdrawal) is the memorable close — interviewers quote it back.",
  },
  {
    code: "agri-004",
    category: "Agriculture",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is organic farming?",
    description:
      "A definitional question where precision matters — the interviewer wants the actual practices and the honest trade-offs, not marketing copy.",
    sampleAnswer:
      "Organic farming is a production system that builds soil and manages pests without synthetic inputs — no chemical fertilisers, synthetic pesticides or GMO seeds — working instead through biological processes. The core practices: soil fertility from organic sources — compost, farmyard manure, green manures and legume rotations that fix nitrogen; pest management through prevention — resistant varieties, crop diversity, beneficial insects, and biological controls rather than blanket sprays; weed control by mechanical and mulching methods instead of herbicides. The philosophical core is what distinguishes it from merely input-substitution: it treats the farm as an ecosystem — soil life, rotations and diversity — as the primary productive asset, not a substrate you feed. The honest trade-offs I'd want on the table: yields are typically 10–25% lower, at least during the 2–3 year transition period, so the economics work only with the price premium organic certification earns — and that premium depends on certification and consumer trust; and labour costs run higher for weed and pest management. Its genuine strengths: no synthetic residues on food, reduced exposure for farm workers, biodiversity gains, and often better drought resilience from higher organic matter. The balanced view I hold: organic is one tool among several — the most defensible future is arguably hybrid — organic soil practices with judicious, targeted synthetic inputs where the biology genuinely can't supply — called integrated or regenerative approaches; the extremes of both chemical-only and purity-only farming leave value on the table.",
    keyPoints: [
      "Definition — no synthetics, fertility and pests managed biologically",
      "Core practices — manure, rotations, biological control",
      "Ecosystem philosophy — the farm as the productive asset",
      "Honest trade-offs — yields, transition, labour, premium dependence",
      "Balanced view — hybrid approaches, not purity ideology",
    ],
    tips: "Volunteering the trade-offs before being asked — yields, transition period, premium economics — signals a scientific mind rather than an ideological one.",
  },
  {
    code: "agri-005",
    category: "Agriculture",
    difficulty: "beginner",
    questionType: "technical",
    question: "What role does water management play in farming?",
    description:
      "An irrigation basics question. The interviewer wants the scale of the problem (most farms are rainfed) plus practical methods — not just 'water is important'.",
    sampleAnswer:
      "Water management is arguably the single highest-leverage factor in farm productivity, because water stress at critical growth stages — flowering and grain-filling — cuts yield irreversibly, whatever else is done well. The scale: roughly half of India's cropped area is rainfed, exposed to the monsoon's timing roulette; and where irrigation exists, it's often flood irrigation, which wastes 40–50% of applied water. The management toolkit at field level: scheduling — irrigating by crop growth stage and soil moisture, not by habit or the neighbour's practice; efficiency — drip irrigation cuts water use 30–60% while raising yields, delivering water to the root zone directly, and micro-sprinklers serve orchards and vegetables; rainwater harvesting — farm ponds and check dams store monsoon excess for the dry window, converting erratic rainfall into a managed reserve; and soil practices that hold water — mulching and organic matter improve water retention, so irrigation and soil management are inseparable. At the system level: groundwater governance — India's aquifer depletion means the electric pump has quietly become a debt trap — free power encourages over-pumping, so crop choice matters as much as technology: growing water-heavy crops like paddy and sugarcane in water-scarce regions is a policy failure, not just a farmer's choice. The framing I use with farmers: the goal isn't applying more water, it's more crop per drop — getting more grain out of every unit of water.",
    keyPoints: [
      "Water stress at critical stages is irreversible yield loss",
      "Half of Indian farmland is rainfed — monsoon exposure",
      "Field tools — stage-based scheduling, drip, farm ponds",
      "Soil-water link — mulch and organic matter",
      "System level — groundwater depletion, crop choice, more crop per drop",
    ],
    tips: "The phrase 'more crop per drop' plus the paddy-in-water-scarce-regions example shows you see beyond the field to policy — that's the differentiator.",
  },
  {
    code: "agri-006",
    category: "Agriculture",
    difficulty: "intermediate",
    questionType: "advisory",
    question: "How would you advise a farmer whose crop yield is declining year after year?",
    description:
      "An advisory-method question. The interviewer wants diagnostic discipline — investigate before prescribing — and the specific checks that reveal most causes of decline.",
    sampleAnswer:
      "First, resist prescribing — declining yield has many causes wearing similar faces, so I'd run a diagnostic sequence. History first: is the decline across all crops or one? Sudden or gradual? All fields or specific patches? Gradual, all-crop decline points at soil or water; sudden single-crop decline points at pests, disease or seed. Then the checks: soil test — the classic finding is a nutrient imbalance — years of applying only NPK while micronutrients like zinc, sulphur and boron got mined; pH drift is equally common, locking up whatever is applied. Root and stem examination — nematodes, soil-borne fungi and grubs build up quietly over monoculture years; white grub and termite damage is invisible above ground until it's severe. Water quality — if irrigation is saline or the water table brings salts, yields sag with no visible disease; an EC test of both soil and water catches it. Variety and seed — farmers reusing saved seed for many seasons lose the hybrid vigour and disease resistance breeders built in; and climate drift — the same variety now faces warmer nights or a shifted monsoon that no longer matches its duration. Management history — has the rotation stopped? Continuous rice-wheat is India's textbook fatigue case. Only then, the prescription — and it would be a package, not a single product: correct the specific nutrient or pH problem, reintroduce a legume in the rotation, treat seed, and pick a variety matched to the actual growing window. The advisory principle I hold: a farmer's yield decline is rarely one thing — a single-bullet recommendation usually fails, and then the farmer distrusts the next advice too, so my credibility rides on the diagnosis being right before anything is sold.",
    keyPoints: [
      "Diagnose before prescribing — history and pattern first",
      "Soil test — micronutrient mining and pH drift",
      "Check roots, pests, water salinity",
      "Seed vigour and rotation fatigue — rice-wheat case",
      "Prescribe a package, not a product — credibility economics",
    ],
    tips: "The last point — the farmer's trust in the NEXT advice — is what marks a real advisory mindset; interviewers for extension roles listen for it.",
  },
  {
    code: "agri-007",
    category: "Agriculture",
    difficulty: "intermediate",
    questionType: "technical",
    question: "What is precision agriculture and what are its benefits?",
    description:
      "An agri-tech question. The interviewer wants the concept — managing at sub-field resolution with data — concrete technologies, and a realistic view of adoption barriers.",
    sampleAnswer:
      "Precision agriculture is managing a field at the resolution where variability actually exists, using data instead of tradition — the insight being that a 5-acre field is not one uniform field but a mosaic of soil types, moisture levels and pest pressures, and treating it uniformly means over-applying here and under-applying there. The toolkit: GPS-guided machinery that steers in exact passes, eliminating overlap — the hidden 10% input waste; variable-rate application — soil and yield maps feeding controllers that adjust seed, fertiliser and water per zone; remote sensing — satellite and drone imagery catching a nitrogen shortage or an infestation as a visible patch days before a walk-through would find it; and soil moisture probes driving irrigation scheduling — the single highest-return precision tool for smallholdings. The benefits quantify quickly: input savings of 10–20% from removing overlap and over-application; yield gains from fixing under-performing zones rather than averaging them; environmental wins — less fertiliser runoff and pesticide load; and the data trail increasingly required by buyers for traceability. The realistic constraints, which I think honesty demands: capital cost and the technical skill to act on maps, both real barriers for smallholders; connectivity in rural areas; and the model that actually scales in India — not every farmer owning a drone, but shared-equipment services, FPO-level aggregation where a few machines serve many farms, and cheap entry points first — a phone camera diagnosing disease, satellite advisory over WhatsApp. Precision agriculture's future here is as a service, not as a purchase.",
    keyPoints: [
      "Definition — manage at sub-field resolution with data",
      "The toolkit — GPS, variable rate, remote sensing, moisture probes",
      "Quantified benefits — 10–20% input saving, zone yield gains",
      "Constraints — cost, skills, connectivity",
      "Smallholder model — shared services and FPO aggregation",
    ],
    tips: "The close — 'precision agriculture's future here is as a service, not a purchase' — is the kind of ground-truth insight that separates textbook knowledge from field understanding.",
  },
  {
    code: "agri-008",
    category: "Agriculture",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How do you manage pests without harming the environment?",
    description:
      "An Integrated Pest Management question. The interviewer wants the IPM hierarchy — prevention, monitoring, biological, then chemicals as a last resort — with concrete examples.",
    sampleAnswer:
      "The framework is Integrated Pest Management — treating chemical pesticide as the last rung of a ladder, not the first response. Prevention first: healthy, resistant varieties; crop rotation and sowing-date shifts that break pest cycles — the cheapest controls available; field sanitation, removing crop residues that carry infestations; and polyculture — a diverse field hosts pest enemies; monoculture is a pest buffet. Monitoring: regular scouting with economic threshold levels — spray only when pest density crosses the cost-of-damage line, not on a calendar; pheromone traps both monitor and mass-trap; light traps for nocturnal species. Biological control: conserve the natural enemies already present — ladybirds against aphids, trichogramma wasps against bollworm eggs; biopesticides — neem, Bacillus thuringiensis, nuclear polyhedrosis virus — target pests with minimal collateral, and are the backbone of organic programmes. Then, and only then, chemistry — and when needed, the rules change everything: selective molecules over broad-spectrum, the right dose, rotation of chemistry to prevent resistance, and avoiding the flowering-stage sprays that kill pollinators. The environmental stakes are concrete: broad-spectrum sprays kill the enemies with the pests, creating the pesticide treadmill — more spray needed each season as natural control collapses; and the classic lesson is the cotton bollworm crisis, where resistance made the world's most sprayed crop a case study in failure. The integrated answer — predator habitat, thresholds, biology first — is both cheaper and more durable.",
    keyPoints: [
      "IPM as a hierarchy, chemicals last",
      "Prevention — rotation, dates, sanitation, diversity",
      "Monitoring — scouting with economic thresholds, pheromone traps",
      "Biologicals — predators, neem, Bt",
      "Chemical discipline — selective, rotated, never on flowering",
    ],
    tips: "The pesticide-treadmill and cotton-bollworm examples show you understand WHY IPM exists — the failure mode of the alternative is the strongest argument for the method.",
  },
  {
    code: "agri-009",
    category: "Agriculture",
    difficulty: "intermediate",
    questionType: "technical",
    question: "What is the impact of climate change on agriculture?",
    description:
      "A climate-agronomy question. The interviewer wants specific mechanisms — temperature, water, extremes, pests — and ideally both the vulnerability and the adaptation response.",
    sampleAnswer:
      "Climate change hits agriculture through four mechanisms. Temperature: heat stress during critical stages — wheat filling, rice flowering — directly cuts yield; studies put potential wheat losses at 4–5 million tonnes per degree of warming, which is why terminal heat tolerance is now a breeding priority. Water: the monsoon becomes more erratic — fewer, more intense rain events with longer dry spells, so both flood and drought damage rise, and groundwater recharge falls even as demand grows. Extremes: unseasonal rain at harvest destroys standing crops — the hail and rain losses before several recent rabi harvests are the new pattern — and each extreme is a whole season's income gone in a day. Biology shifts: warmer winters expand pests and diseases into new zones — locust invasions reaching northern India in 2020 were consistent with the changed wind and breeding patterns — and weeds like Phalaris respond to rising CO2 even better than crops do. The vulnerability is unequal: rainfed smallholders, already on the margin, have the least buffer — livestock heat stress, changed chill hours for fruit, and declining nutritional quality of grain under elevated CO2 compound it. The response has two arms. Mitigation — agriculture itself contributes via methane from paddy and livestock and nitrous oxide from fertiliser, so practices like alternate wetting-and-drying rice, precise nitrogen use and agroforestry cut emissions while saving money. Adaptation — drought and heat-tolerant varieties, sowing-date adjustments to the shifted windows, water harvesting and micro-irrigation, agroforestry as microclimate and income buffer, and crop diversification so one failure isn't everything. The frame I use: for agriculture, climate change is not a future scenario — it's the current operating environment, and every recommendation I'd make as a professional now needs that fact built in.",
    keyPoints: [
      "Heat stress at critical stages — wheat per-degree losses",
      "Erratic monsoon — floods, dry spells, recharge",
      "Extremes at harvest — a season's income in a day",
      "Pest and weed range shifts — locusts, new diseases",
      "Response — mitigation practices plus adaptation toolkit",
    ],
    tips: "Adding 'adaptation AND mitigation' with one practice each (alternate wetting-drying, tolerant varieties) shows you know the two arms of the response.",
  },
  {
    code: "agri-010",
    category: "Agriculture",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How can technology improve farm productivity?",
    description:
      "A technology-adoption question. The interviewer wants specific, layered examples — from biology to machinery to digital — with realism about what reaches smallholders.",
    sampleAnswer:
      "I'd group technology's impact into four layers. Biological: improved varieties and hybrids remain the highest-return technology in agriculture's history — dwarf wheat and IR8 rice were the Green Revolution; today's equivalents are drought-tolerant and biofortified varieties, and hybrid vigour alone can lift yields 15–30%. Mechanical: mechanisation multiplies labour and timeliness — a seed drill places seed and fertiliser at optimal depth, which broadcasting never achieves; harvesters save the grain that manual harvesting loses; timeliness matters more than most people realise — sowing within the optimal week is worth real yield. Digital and precision: as I'd describe with remote sensing, soil maps and advisory apps — satellite-based insurance, AI disease diagnosis from a phone photo, and weather-based spraying windows now reach farmers through WhatsApp at effectively zero marginal cost — the smartphone is the most successful agricultural extension tool ever deployed. Post-harvest: this is the hidden layer — solar dryers, cold storage, hermetic bags and grading technology protect the yield that's already grown — and post-harvest losses of 10–15% mean storage is a production technology, not just logistics. The realism: technology only improves productivity when it fits the economics — India's smallholdings need right-sized machinery — the custom hiring centre model, where a machine serves many farms, is how mechanisation scales here — and it needs the knowledge to run it, which is why extension is the delivery system, not an afterthought. My ordering for impact per rupee: improved seed first, then timeliness of operations, then precision tools, then post-harvest — that's the sequence I'd bring to any smallholder context.",
    keyPoints: [
      "Four layers — biological, mechanical, digital, post-harvest",
      "Seed genetics as the historic and current top return",
      "Timeliness as an underrated yield factor",
      "Smartphone as the extension revolution",
      "Post-harvest is production — and smallholder delivery models",
    ],
    tips: "The impact-per-rupee ranking (seed → timeliness → precision → storage) gives your answer a spine — ordered thinking is what interviewers remember.",
  },
  {
    code: "agri-011",
    category: "Agriculture",
    difficulty: "advanced",
    questionType: "strategy",
    question: "Design a strategy to double a region's farm incomes sustainably.",
    description:
      "A capstone agri-policy question. The interviewer wants a systems plan — yields, costs, value addition, diversification, markets — with sequencing and a definition of 'sustainably'.",
    sampleAnswer:
      "First, define the goal precisely: doubling real net income per household — not yield, not output — because a yield doubling that doubles costs leaves farmers where they started; income = (price − cost) × volume × risk exposure, and the strategy must attack all three terms. Phase one, foundation — yields and cost: soil-health cards with precise nutrient correction, seed replacement, and mechanisation through custom hiring centres — this lifts volume 20–30% while trimming cost, and funds everything after. Phase two, the real lever — move up the value chain: the raw-commodity trap is the core problem — farmers sell at harvest glut prices; the answers are aggregation through FPOs for bargaining power, storage at village level to escape distress selling — a warehouse receipt converts a forced sale into a chosen one — and processing — even one-stage value addition, like milling or grading-branding, captures the margin currently taken by intermediaries. Phase three, diversify the income itself: high-value horticulture and dairy on part of the land — income per hectare multiples of grain — plus agroforestry as a multi-year buffer. Risk management throughout — crop insurance and water harvesting — because two drought years can erase five years of gains. And sustainability, defined honestly: the strategy fails if it mines water or soil — so micro-irrigation, residue management instead of burning, and legume rotation are design constraints, not extras. The delivery mechanism decides everything: work through FPOs and women's SHGs, with a professional CEO per FPO — the evidence is consistent that aggregated farmers with a capable manager double income while individual farmers with advice alone do not. Sequenced realistically, a 5–7 year horizon.",
    keyPoints: [
      "Define the goal — net income, not yield; the income equation",
      "Phase 1 — yield and cost foundations",
      "Phase 2 — value chain — FPOs, storage, processing",
      "Phase 3 — diversification plus risk management",
      "Sustainability as constraint, and FPO delivery with professional management",
    ],
    tips: "Opening with 'income, not yield — a yield doubling that doubles costs leaves farmers where they started' shows you understand the actual policy failure; the FPO-with-CEO point shows you know what's worked.",
  },
  {
    code: "agri-012",
    category: "Agriculture",
    difficulty: "advanced",
    questionType: "situational",
    question: "How would you manage a pest outbreak affecting an entire district?",
    description:
      "An emergency-response scenario. The interviewer wants crisis management structure — assess, contain, coordinate, communicate — plus the specific agronomic actions at district scale.",
    sampleAnswer:
      "A district-scale outbreak is as much a logistics and coordination problem as an agronomic one, so I'd run it in phases. First 72 hours — assessment: map the actual extent and severity — transect surveys, farmer reports, drone or satellite imagery — and identify the pest, its stage and the economic threshold picture; the classic mistake is responding to the first panicked reports before knowing the true perimeter, so I'd establish the map before mobilising against it. Simultaneously, containment: restrict movement of host crop material and seed from affected blocks — pest spread rides logistics. Coordination: activate the district's standing response structure — agriculture department, KVK scientists, input dealers, farmer leaders — with a single daily situation report, because rumours move faster than insects and drive panic buying and hoarding. The response itself, matched to the pest's stage: biological control at early stages — mass releases of trichogramma, NPV sprays; chemical only where thresholds are crossed, and then centrally managed — quality-controlled procurement to keep fake or expired pesticide out, aerial or boom spraying on schedule where warranted, and rotation of chemistry to avoid resistance. Communication: advisories in the local language — what to spray, when, and what NOT to spray — through the channels farmers actually use: WhatsApp groups, radio, wall paintings at panchayats; a hotline for reporting; and — crucial for compliance — spray-safety messaging including waiting periods before harvest. Post-outbreak: assess the loss, process insurance claims quickly, and run the review that matters — why was the outbreak caught late? The permanent fix is an early-warning system: light-trap and pheromone networks reporting into a dashboard, and scouting protocols in every block, because the cheapest outbreak is the one detected while it's still a patch.",
    keyPoints: [
      "Assess before mobilising — map the real perimeter",
      "Contain — movement restrictions on host material",
      "Coordinate — one structure, one daily report, include input dealers",
      "Stage-matched response — biological first, chemical centralised",
      "Communicate in farmers' channels; post-mortem into early warning",
    ],
    tips: "The lines 'rumours move faster than insects' and 'the cheapest outbreak is the one detected while it's still a patch' carry field wisdom — say them with a real pest example (locusts, fall armyworm).",
  },
  {
    code: "agri-013",
    category: "Agriculture",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How should agricultural policy balance farmer subsidies with market reform?",
    description:
      "A policy-design question. The interviewer wants engagement with the actual debate — MSP, procurement, cash versus price support — without dogmatism in either direction.",
    sampleAnswer:
      "I'd start with the diagnosis, because the debate is usually fought with slogans instead of it: Indian farming has a structural income problem — smallholdings average around a hectare, and no price policy can deliver a living income from that land size by itself; subsidies and market reform are both trying to solve an income problem with the wrong single tool. The case for subsidies: they're a social safety net — farming carries risks no other industry accepts — and politically, they're the only reason the rural distress doesn't boil over; the Green Revolution was built on precisely this price-and-input support architecture. The case for reform: the current design distorts — the MSP-procurement system covers a few crops, so it crowds the country into rice and wheat, which is why Punjab pumps a water-heavy crop through a depleting aquifer and why pulses and oilseeds — our import bills — lag; input subsidies, like free power and under-priced urea, degrade the exact resources — water, soil — that future farming depends on; and the marketing restrictions — the old mandi system — captured margin that competitive markets might have returned to farmers. My balance: protect the income, change the instrument. Move from price support toward direct income support — PM-KISAN is the right architecture: cash to farmers decoupled from what they grow, letting them exit the rice-wheat trap and letting markets signal which crops are genuinely wanted; keep MSP as a floor, not the only buyer, and build the missing market infrastructure first — storage, electronic trading platforms, and legal contract-farming frameworks — because deregulating without those just hands farmers to traders. Phase it: reforms that remove a safety net before alternatives exist produce the kind of backlash we saw in 2020. The sequence is the policy: infrastructure → functioning markets → then gradual rebalancing of the subsidies, with the income floor never wavering.",
    keyPoints: [
      "Diagnosis — a structural income problem, not just a price problem",
      "Case for subsidies — risk safety net, political stability",
      "Case for reform — crop distortion, resource degradation, captured margin",
      "Instrument change — income support decoupled from crops",
      "Sequence — infrastructure and markets first, floor never removed",
    ],
    tips: "Citing the 2020 backlash as the cost of wrong sequencing shows you understand reform as a political economy, not just an economics, problem — that maturity scores.",
  },
  {
    code: "agri-014",
    category: "Agriculture",
    difficulty: "advanced",
    questionType: "strategy",
    question: "Propose solutions for reducing post-harvest losses.",
    description:
      "A supply-chain question. The interviewer wants the loss mapped by stage with matched interventions — and the insight that losses are an infrastructure and incentive problem, not a farmer-skill problem.",
    sampleAnswer:
      "First, map where value dies — because the fix differs by stage. Harvest and immediate post-harvest: premature harvesting to hit the market, poor field handling and sun-drying on bare ground cost quality at step one; the fixes are harvest-maturity advisories, plastic sheets and raised drying platforms, and — highest-return at this stage — basic training and handling crates instead of jute sacks that bruise. Storage — the biggest single node, especially for smallholders: the classic finding is that grain losses at the farm level are often higher than at FCI godowns, because smallholders store in structures that moisture, insects and rodents eat through; the fixes are scientific storage at village scale — hermetic bags and metal silos are cheap and transformative — and the aggregator solution: warehouse-receipt systems, where the farmer deposits grain in a registered warehouse and gets a receipt that's both a storage solution and a collateral instrument — the grain is held until the post-glut price returns, converting storage into income. Transport and cold chain — the horticulture killer: fruits and vegetables lose 20–25% of their value largely in movement, because cold-chain coverage reaches a fraction of what's needed; the fixes are reefer transport, pack-houses with pre-cooling at the cluster level — one pre-cooling facility changes the economics of an entire grape or vegetable belt — and route rationalisation. Processing and markets: grading and standards let quality get paid, instead of mixed lots earning the lowest common price; and processing capacity near production zones converts perishable surplus into storable value. The cross-cutting insight: post-harvest loss is not a farmer education problem — it's an infrastructure and incentive problem — farmers handle grain roughly when selling immediately at any price is their only debt option; so my sequence for impact: first the warehouse-receipt system — it attacks the distress-sale and loss problem in one move — then pack-houses for horticulture clusters, then household-level storage subsidies. Reducing post-harvest loss is the rare intervention that's pure gain — grain already grown, water already spent, captured instead of lost.",
    keyPoints: [
      "Map losses by stage — harvest, storage, transport, processing",
      "Village-level hermetic storage and silos",
      "Warehouse receipts — storage plus collateral plus market timing",
      "Cold chain and pack-houses for horticulture clusters",
      "Losses are infrastructure and incentive problems — sequence accordingly",
    ],
    tips: "The close — 'grain already grown, water already spent' — frames post-harvest work as the highest-leverage sustainability intervention; that framing marks a systems thinker.",
  },
  {
    code: "agri-015",
    category: "Agriculture",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How would you approach feeding a growing population without destroying the environment?",
    description:
      "The capstone sustainability question — sustainable intensification. The interviewer wants the tension stated honestly, the levers ranked, and realism about trade-offs.",
    sampleAnswer:
      "The honest framing: we must produce roughly 50% more food by 2050 on limited additional land, while agriculture already drives most deforestation, a third of emissions and the majority of freshwater use — so the era of extensiveness, of solving production by using more planet, is over. The strategy is sustainable intensification — more output per unit of land, water and emission — with four levers. Close the yield gap on existing farmland: the gap between farmers' yields and achievable yields is 20–50% in much of the developing world; closing even part of it through seed, soil correction, and mechanisation timeliness outproduces any land expansion — this is the lever that buys time for all others. Produce with less: precision nitrogen — matching fertiliser to what the crop needs, because half of applied nitrogen never reaches the plant; micro-irrigation and alternate wetting-drying rice, which cuts both water and methane; biologicals replacing the highest-impact chemistry. Fix the demand side, honestly: livestock is the emission and land centrepiece — feed conversion means animal protein costs multiples of plant protein per calorie — so the high-impact path isn't forcing diets but correcting price signals and reducing the staggering one-third of food that is simply lost or wasted: eliminating food loss is effectively a free 25% production gain, achievable with zero extra land or water. And protect the productive base: stop agriculture expanding into forests — the cheapest emissions policy available — while restoring degraded land back into production, which serves both goals at once. The trade-offs I'd concede: organic-only paths, at current yields, would require more land — the opposite of the goal; genetic and digital tools carry access and governance questions; and smallholder transitions need finance, or the intensification burden lands on those least able to carry it. My principle throughout: judge every practice by output per unit of land AND water AND emission — the triple lens — because optimising any single one quietly destroys another.",
    keyPoints: [
      "The 2050 challenge and the end of extensiveness",
      "Lever 1 — close yield gaps on existing land",
      "Lever 2 — precision inputs, less water, fewer emissions",
      "Lever 3 — demand-side: food loss and livestock efficiency",
      "Triple lens — land, water, emission per unit produced",
    ],
    tips: "The food-waste-as-free-production point and the triple-lens close show you can hold the whole system; naming one trade-off you accept keeps the answer honest.",
  },
]
