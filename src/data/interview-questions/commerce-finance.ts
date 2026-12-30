import type { InterviewQuestionSeed } from "./types"

/**
 * Commerce & Finance — 15 questions
 * fin-001…fin-005 beginner · fin-006…fin-010 intermediate · fin-011…fin-015 advanced
 */
export const commerceFinanceQuestions: InterviewQuestionSeed[] = [
  {
    code: "fin-001",
    category: "Commerce & Finance",
    difficulty: "beginner",
    questionType: "technical",
    question: "What are the three financial statements and how do they connect?",
    description:
      "The foundational accounting interview question. The interviewer checks whether you see the three statements as one connected system rather than three isolated reports.",
    sampleAnswer:
      "The three statements are the income statement, the balance sheet, and the cash flow statement. The income statement covers a period and shows performance: revenue minus expenses equals net income. The balance sheet is a snapshot at a point in time: assets equal liabilities plus equity. The cash flow statement tracks actual cash movement across operating, investing and financing activities. They connect through the profit: net income from the income statement flows into retained earnings on the balance sheet and is the starting line of the cash flow statement. The cash flow statement ends in the cash balance, which appears on the balance sheet — closing the loop. A practical example shows why the links matter: a company can report profit while its cash falls — say, sales booked on credit — the income statement looks healthy, receivables balloon on the balance sheet, and the cash flow statement reveals the strain. Reading them together is how you catch that.",
    keyPoints: [
      "Income statement — performance over a period",
      "Balance sheet — snapshot: assets = liabilities + equity",
      "Cash flow statement — operating, investing, financing",
      "Net income links income statement to equity and cash flow start",
      "Example of statements telling different stories",
    ],
    tips: "Draw the three boxes with arrows (net income → equity; ending cash → balance sheet) — interviewers love candidates who visualise the links.",
  },
  {
    code: "fin-002",
    category: "Commerce & Finance",
    difficulty: "beginner",
    questionType: "technical",
    question: "Explain the difference between debt and equity financing.",
    description:
      "A capital-structure basic. The interviewer wants the mechanics — ownership, repayment, cost — plus a view on when each makes sense.",
    sampleAnswer:
      "Debt financing is borrowing: a company takes a loan or issues bonds and agrees to repay principal with interest on a schedule, regardless of how business goes. The lender gets no ownership — the company keeps all its upside but must service the debt even in a bad year, which makes debt riskier in downturns. Its advantages: interest is often tax-deductible, lenders don't dilute control, and once repaid the obligation disappears. Equity financing is selling ownership: investors put in capital for shares, sharing both risk and reward. There's no repayment obligation — the money is permanent capital — but equity is usually the more expensive source over time, because shareholders expect higher returns to compensate for their risk, and founders dilute both ownership and decision-making control. So the choice depends on context: a stable cash-generating company can safely carry debt and enjoys the tax shield; an early-stage startup with no predictable cash flows, like most tech ventures, must use equity because it cannot promise repayments. Most mature companies hold a deliberate mix — the capital-structure question.",
    keyPoints: [
      "Debt — borrow, repay with interest, no ownership change",
      "Equity — sell ownership, share risk and upside, dilution",
      "Cost comparison — tax shield vs higher expected return",
      "Risk profile — fixed obligations vs permanent capital",
      "Context decides — cash-flow stability, growth stage",
    ],
    tips: "The phrase 'debt is cheaper but riskier, equity is expensive but safe' followed by one company example is the classic scored close.",
  },
  {
    code: "fin-003",
    category: "Commerce & Finance",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is working capital?",
    description:
      "A liquidity basic. The interviewer checks that you understand working capital as fuel for daily operations, not just a formula.",
    sampleAnswer:
      "Working capital is the money available to fund day-to-day operations — the buffer that lets a business pay suppliers, salaries and rent while it waits for customers to pay. Formally, it's current assets minus current liabilities. Current assets are cash, inventory, and receivables — money tied up in the operating cycle; current liabilities are what's due within a year — payables, short-term debt, accrued expenses. The sign and size both matter: negative working capital can be fine in businesses that collect cash before paying suppliers — supermarkets and online marketplaces famously run this way — while positive working capital in a manufacturer reflects inventory and credit sales that must be financed. Too little working capital risks missing payments even when profitable; too much means lazy capital — cash sitting in slow inventory or lenient credit terms instead of earning returns. That's why analysts watch the components: days sales outstanding, inventory turnover, days payable outstanding — the cash conversion cycle is the operational story working capital tells.",
    keyPoints: [
      "Definition — current assets minus current liabilities",
      "Components — cash, inventory, receivables vs payables, short-term debt",
      "Purpose — funds the operating cycle",
      "Both extremes are bad — illiquidity vs lazy capital",
      "Cash conversion cycle as the deeper read",
    ],
    tips: "The supermarket example (negative working capital by design) instantly separates candidates who memorised the formula from those who understand it.",
  },
  {
    code: "fin-004",
    category: "Commerce & Finance",
    difficulty: "beginner",
    questionType: "technical",
    question: "What is the time value of money?",
    description:
      "The single most fundamental finance concept. The interviewer verifies you can explain both the intuition and the math's purpose.",
    sampleAnswer:
      "The time value of money is the principle that money available today is worth more than the same amount in the future — a rupee today beats a rupee next year, for three reasons. First, money today can be invested to earn a return: 100 at 8% becomes 108 next year, so 100 today and 100 next year are not equal. Second, inflation erodes purchasing power — the same 100 buys less each year. Third, future money carries uncertainty — the promise might not materialise. Everything in valuation is built on this: present value discounts future cash flows back at an appropriate rate reflecting time and risk; future value compounds money forward. In practice this principle underlies loan EMIs, bond pricing, project appraisal through NPV, and retirement planning. It also explains why 'zero percent financing' is rarely free — the cost is hidden in the price. A simple example I like: would you rather have 1,000 today or 1,000 in three years? No one hesitates in life; finance just makes the intuition rigorous.",
    keyPoints: [
      "Core idea — money today > money tomorrow",
      "Three reasons — investment return, inflation, risk",
      "Present value and future value as the two operations",
      "Applications — NPV, EMIs, bond pricing",
      "Simple example that shows the intuition",
    ],
    tips: "Offering a one-line PV example (100 at 8% for one year = 92.6 today) shows you can move from intuition to formula.",
  },
  {
    code: "fin-005",
    category: "Commerce & Finance",
    difficulty: "beginner",
    questionType: "technical",
    question: "Explain compounding with an example.",
    description:
      "Tests whether you can make a mathematical concept vivid. The interviewer wants a clean example and awareness of compounding's double edge — growth and debt.",
    sampleAnswer:
      "Compounding is earning returns on your returns. Simple interest pays only on the original amount; compound interest pays on the accumulated total, so growth accelerates over time. A concrete example: 10,000 at 10% simple interest earns 1,000 every year — 15 years gives 25,000 total. At 10% compounded annually, year one earns 1,000, but year two earns 1,100 — 10% of 11,000 — and by year fifteen the total is about 41,770. The gap widens with time, which is the real lesson: compounding's power is back-loaded, so starting early matters more than investing large. The same force runs in reverse for debt — credit card balances at 36% compound against the borrower, which is how a small balance becomes a crisis. Two practical implications I always carry: first, in valuations, compounding is why discount rates are applied over time (discounting is just compounding backwards); second, in personal finance, the difference between starting to invest at 25 versus 35 is not one decade of contributions — it's often double the corpus at 60.",
    keyPoints: [
      "Definition — returns earning returns",
      "Simple vs compound contrast with numbers",
      "Growth accelerates — the back-loaded nature",
      "The dark side — compounding debt",
      "Practical implication — time in the market beats timing",
    ],
    tips: "Have the rule of 72 ready (72/rate = years to double) — it's the quickest way to sound fluent in compounding.",
  },
  {
    code: "fin-006",
    category: "Commerce & Finance",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How would you value a company?",
    description:
      "The signature finance interview question. The interviewer wants a map of the main approaches, when each applies, and an honest preference with reasons.",
    sampleAnswer:
      "There are three main families of valuation, and I'd triangulate all three rather than trust one. First, intrinsic valuation — a DCF: project the company's free cash flows, estimate a discount rate reflecting risk (WACC), and discount everything back including a terminal value that captures the business beyond the forecast window. This captures what the business is fundamentally worth, but it's highly sensitive to assumptions — small changes in growth or discount rate swing the answer dramatically, so I'd run sensitivity ranges. Second, relative valuation — multiples: pick comparable companies or transactions and apply their EV/EBITDA, P/E or revenue multiples, adjusted for growth and margin differences. Faster and market-anchored, but only as good as the comparables — valuing a rare business means the peer set is weak. Third, asset-based — book or liquidation value, mostly for holding companies or distressed situations. My practical approach: DCF for the anchor, multiples as the sanity check, and where they diverge, that gap itself is the insight — either the market is wrong or my assumptions are. For early-stage startups, I'd add venture methods: stage-based benchmarks and dilution modelling, since cash flows are too distant to discount meaningfully.",
    keyPoints: [
      "Three families — DCF, relative multiples, asset-based",
      "DCF mechanics and its sensitivity to assumptions",
      "Multiples — comparable companies, with adjustment caveats",
      "Triangulate — divergence between methods is the insight",
      "Special case — startups need venture methods",
    ],
    tips: "Name the inputs you'd stress-test (terminal growth, WACC, peer set) — valuation interviews score the sceptic, not the spreadsheet.",
  },
  {
    code: "fin-007",
    category: "Commerce & Finance",
    difficulty: "intermediate",
    questionType: "technical",
    question: "What is the difference between NPV and IRR?",
    description:
      "A capital budgeting question. The interviewer tests fluency with both metrics and knows the classic IRR pitfalls — scale blindness and multiple roots.",
    sampleAnswer:
      "Both evaluate projects from discounted cash flows, but they answer different questions. NPV discounts all cash flows at the cost of capital and gives an absolute number: 50 lakh of value created today. IRR is the rate where NPV equals zero — the project's implied percentage return — which is intuitive and popular, but it has traps. First, IRR ignores scale: a 30% return on 1 lakh beats 25% on 100 lakh in IRR terms, but the second adds vastly more wealth. Second, IRR assumes interim cash flows are reinvested at the IRR itself — often unrealistic for high-IRR projects; NPV's assumption of reinvestment at the cost of capital is defensible. Third, non-conventional cash flows — sign changes, like a mine with closure costs — can produce multiple IRRs or none, while NPV stays single-valued. So my hierarchy: NPV is the decision rule — accept positive-NPV projects, choose the highest NPV among mutually exclusive options; IRR is the communication layer — 'this project returns 18%' lands with non-finance stakeholders. For uneven-size projects, the profitability index helps bridge them. In short: IRR sells the project, NPV makes the decision.",
    keyPoints: [
      "NPV — absolute value at the cost of capital",
      "IRR — the rate where NPV = 0, a percentage",
      "Trap 1 — IRR ignores project scale",
      "Trap 2 — reinvestment rate assumption",
      "Trap 3 — multiple IRRs on non-conventional flows",
    ],
    tips: "The one-liner 'IRR sells, NPV decides' plus the scale example is a memorable, senior-sounding close.",
  },
  {
    code: "fin-008",
    category: "Commerce & Finance",
    difficulty: "intermediate",
    questionType: "technical",
    question: "How do you detect financial red flags in a company's statements?",
    description:
      "A forensic mindset question. The interviewer wants specific, checkable warning signs — not vague 'look at the statements' answers.",
    sampleAnswer:
      "I look for mismatches between the stories the statements tell, and I have a standard checklist. Cash versus profit is the first: net income growing while operating cash flow lags persistently suggests aggressive accruals — revenue recognised before cash arrives, so I'd watch receivables growing faster than sales. Inventory trends: piling stock with flat revenue signals either slowing demand or obsolete goods heading for a write-down. Margin patterns that defy peers: a company whose margins rise smoothly while competitors swing is either exceptional or smoothing — benchmarking exposes which. Balance sheet strain: rising short-term debt, debt-to-EBITDA creeping up, or interest coverage thinning. Related-party sales and customer concentration — a large share of revenue from entities connected to promoters deserves a deep dive. Auditor signals: qualified opinions, delayed filings, or frequent auditor changes are loud flags. And beyond statements: promoter pledging shares, frequent CFO exits, and dividend payments funded by fresh debt rather than cash flow. Any single flag might be innocent — my rule is to look where at least two flags point in the same direction, and then read the notes to the accounts, which is where bodies are usually buried.",
    keyPoints: [
      "Profit vs operating cash flow divergence",
      "Receivables/inventory growing faster than sales",
      "Margins defying peers without explanation",
      "Leverage creep and interest coverage",
      "Governance signals — auditor changes, pledging, CFO exits",
    ],
    tips: "Say 'the notes to the accounts are where bodies are buried' — referencing MD&A and auditor notes shows you read real filings, not textbooks.",
  },
  {
    code: "fin-009",
    category: "Commerce & Finance",
    difficulty: "intermediate",
    questionType: "technical",
    question: "Explain how rising interest rates affect a business.",
    description:
      "A macro-to-micro transmission question. The interviewer wants the chain from policy rates through costs to demand, and sector-dependent nuance.",
    sampleAnswer:
      "Rising rates hit a business through four channels. First, borrowing cost: existing floating-rate debt reprices immediately and new debt is dearer, so interest coverage compresses — highly leveraged companies feel it first and hardest. Second, investment decisions: the hurdle rate for new projects rises; a factory expansion that cleared an 8% cost of capital now needs to clear 11%, so marginal projects get shelved and capex slows. Third, demand: customers financed by credit — homes, cars, durables — face higher EMIs, so interest-sensitive sectors see volumes fall, and that ripples up the supply chain. Fourth, valuation: discount rates rise, compressing the present value of future cash flows — which is why rate hikes hit long-duration growth stocks hardest, while banks can actually benefit from wider lending margins. The severity depends on the company's profile: a debt-free, cash-rich consumer staples business barely notices; a leveraged real-estate developer with credit-dependent buyers is squeezed from both sides. So my first question when rates move would be: what's the company's leverage, how rate-sensitive is its demand, and how quickly does its debt reprice?",
    keyPoints: [
      "Channel 1 — borrowing cost and interest coverage",
      "Channel 2 — higher hurdle rates slow capex",
      "Channel 3 — credit-financed demand falls",
      "Channel 4 — valuation compression via discount rates",
      "Impact varies by leverage and demand sensitivity — banks vs developers",
    ],
    tips: "Adding the banks-are-different nuance (higher rates can widen net interest margins) shows real-world texture beyond the textbook chain.",
  },
  {
    code: "fin-010",
    category: "Commerce & Finance",
    difficulty: "intermediate",
    questionType: "technical",
    question: "What is ratio analysis and which ratios matter most?",
    description:
      "Tests whether you can organise ratios by the question they answer rather than reciting formulas. The interviewer wants structure and priorities.",
    sampleAnswer:
      "Ratio analysis turns raw statement numbers into comparable measures of a company's health, and I organise it by the four questions every analyst asks. Can it pay its bills? — liquidity: current ratio and quick ratio, which strips out inventory. Can it carry its debt? — solvency: debt-to-equity, interest coverage (EBIT over interest expense), and net debt-to-EBITDA, the covenant lenders actually watch. Does it use its assets well? — efficiency: inventory turnover, receivable days, asset turnover — how quickly stock converts to sales and sales to cash. Is it making money? — profitability: gross margin for pricing power, operating margin for cost discipline, ROE and its decomposition through DuPont — margin × asset turnover × leverage — which shows whether returns come from operations or from piling on debt. Which matter most depends on the question at hand: for credit work, I'd rank coverage and leverage first; for equity, ROE, margins and growth; for working capital, the cash conversion cycle. But ratios are only the start of analysis, never the end — the real work is comparing against the company's own history and its true peers, then asking why each gap exists.",
    keyPoints: [
      "Four families — liquidity, solvency, efficiency, profitability",
      "One key ratio per family with what it reveals",
      "DuPont decomposition — where ROE comes from",
      "Priority depends on the analyst's question",
      "Compare vs history and peers — ratios start, not end, analysis",
    ],
    tips: "Offering DuPont unprompted (ROE = margin × turnover × leverage) is the classic move that signals genuine statement fluency.",
  },
  {
    code: "fin-011",
    category: "Commerce & Finance",
    difficulty: "advanced",
    questionType: "technical",
    question: "Walk me through how you would build a financial model for a new product launch.",
    description:
      "A modelling-competence question testing structure and discipline: drivers before spreadsheets, scenarios before single answers, and clearly separated assumptions.",
    sampleAnswer:
      "I'd build it in layers so every number is traceable. First, define the structure: a monthly model over the product's expected life, three statements linked, but the engine is the assumptions tab — drivers isolated, colour-coded, so anyone can audit or update without touching formulas. Second, revenue build-up from units, not a growth percentage: price per unit, volume ramp by segment and channel, adoption curve, churn, price escalations — each driven by its own logic and a market-size sanity check on top: does year-three share exceed plausibility for the market? Third, cost model: variable cost per unit and gross margin; fixed costs by department; marketing spend tied to acquisition targets — CAC and LTV if it's a subscription product; then capex, depreciation and working-capital assumptions tied to volume — inventory days, receivable days. Fourth, financing: cash needs, drawdown schedule, interest — this reveals the true funding requirement, often the model's most important output. Then outputs: P&L, cash flow, key metrics — break-even month, payback, IRR and NPV at the cost of capital. Finally, scenarios — base, upside, downside, and sensitivity tables on the two or three drivers that matter most, usually price and volume. A model that only gives one answer is a guess with formatting; the deliverable is the range and which assumption moves it.",
    keyPoints: [
      "Layered structure — separate, colour-coded assumptions tab",
      "Revenue from units and drivers, not growth percentages",
      "Market-size sanity check on volumes",
      "Costs, capex, working capital tied to activity",
      "Scenarios and sensitivities — the deliverable is the range",
    ],
    tips: "Saying 'the funding requirement is often the model's most important output' signals you've built models that made decisions, not just printouts.",
  },
  {
    code: "fin-012",
    category: "Commerce & Finance",
    difficulty: "advanced",
    questionType: "technical",
    question: "How would you assess credit risk for a company during an economic downturn?",
    description:
      "A credit-cycle question. The interviewer wants downturn-specific thinking — repayment capacity under stress, not just current ratios.",
    sampleAnswer:
      "In a downturn I'm stress-testing repayment capacity, not photographing today's health. I'd start with a downside scenario built on the company's real exposure: how much do its revenues fall if its industry contracts 20%? Then layer that onto the numbers that survive shocks best: first, cash and liquidity runway — cash on hand, undrawn credit lines, and how many quarters of fixed costs they cover at stressed revenue. Second, leverage on stressed earnings: net debt to EBITDA when EBITDA drops 30% — a comfortable 2x becomes alarming quickly, so I care about where the covenant line sits. Third, debt structure: maturity profile and refinancing risk — debt maturing in the downturn is the classic killer, since healthy companies die because markets close. Floating-rate exposure matters if rates are also rising. Fourth, business resilience: demand elasticity of its products, customer concentration, and input cost pass-through power. Fifth, the buffer behaviours: has management drawn down revolvers early, cut capex, or is the promoter pledging shares — actions speak first. My output is a view on whether the company survives the downside without refinancing, plus early-warning indicators to monitor — because credit work in a downturn is about identifying who gets through, not who looks good.",
    keyPoints: [
      "Stress-test — stressed EBITDA vs covenant headroom",
      "Liquidity runway in quarters of fixed costs",
      "Maturity profile — refinancing risk is the classic killer",
      "Business resilience — demand elasticity, concentration",
      "Behavioural signals — early revolver draws, capex cuts, pledging",
    ],
    tips: "The line 'healthy companies die because refinancing markets close' shows credit-cycle experience; pair it with a named example like 2008.",
  },
  {
    code: "fin-013",
    category: "Commerce & Finance",
    difficulty: "advanced",
    questionType: "technical",
    question: "A company's profits rise but cash flow falls. How do you investigate?",
    description:
      "A diagnostic puzzle — profit-cash divergence. The interviewer wants a systematic decomposition of where the cash went, with specific hypotheses.",
    sampleAnswer:
      "Profit and cash can diverge for innocent or sinister reasons, and my job is to find which — the reconciliation happens in the cash flow statement's operating section. I'd walk the bridge from net income to operating cash: first, non-cash items — depreciation and amortisation are added back, and any one-off gains inflate profit without cash. Then each working-capital line, which is where the answer usually hides. Receivables up sharply: sales are being booked on credit — is that a genuine strategy like new B2B customers, channel stuffing before period-end, or fictitious revenue? I'd check receivable days against history and peers, and whether any large debtor is related-party. Inventory up: stock building ahead of an expected surge, or unsold goods masking a demand slowdown — ageing analysis shows which. Payables down: the company is paying suppliers faster — sometimes a sign suppliers are tightening terms because they smell trouble. Then I'd check investing and financing: profit rising while cash falls could simply mean healthy growth absorbing working capital, or a dividend funded by borrowing — the financing section tells that story. My sequence: quantify each gap from the cash flow statement, then interrogate the biggest one in the notes. Persistent multi-quarter receivables growth without a business explanation is the pattern that has preceded most famous accounting blow-ups.",
    keyPoints: [
      "Start at the operating cash flow bridge",
      "Non-cash gains and one-off items first",
      "Receivables — channel stuffing vs real credit strategy",
      "Inventory — growth stock vs demand slowdown",
      "Cross-check notes, related parties, and multi-quarter trend",
    ],
    tips: "Referencing how receivables growth preceded known blow-ups (without needing names) shows pattern recognition from real case study.",
  },
  {
    code: "fin-014",
    category: "Commerce & Finance",
    difficulty: "advanced",
    questionType: "strategy",
    question: "How would you advise a company with excessive leverage?",
    description:
      "A restructuring advisory question. The interviewer wants a priority-ordered plan: survive first (liquidity), then restructure, then fix the business — with stakeholder reality checks.",
    sampleAnswer:
      "My first move is triage, not strategy: build a 13-week cash flow forecast and secure liquidity — because a solvent-on-paper company with no cash next month has no leverage to negotiate anything. Simultaneously map the debt precisely: maturities, covenants, security, and which creditors can accelerate. Then, the conversation with lenders, because lenders lose more in default than in concession — a standstill agreement, covenant waivers, or an amortisation holiday buys operating room. In parallel, cash generation levers ranked by speed: stop-loss disposal of non-core assets — sell the loss-making division even at a discount; cut capex to maintenance-only; tighten working capital aggressively — receivable collections, inventory reduction, renegotiated supplier terms; and restructure fixed costs. Then the business repair: refocus on the core profitable segments, because leverage problems are usually margin problems underneath. Finally, the capital structure solution: debt-for-equity swaps, fresh equity at a discount, or terming out short-term debt into a sustainable profile with a credible deleveraging path — lenders accept a lot when the plan's arithmetic works. Throughout, credibility is the currency: conservative projections, delivered promises, and honest early communication — companies hide bad news from lenders and lose everything; those that negotiate early usually keep the business.",
    keyPoints: [
      "Triage first — 13-week cash forecast, secure liquidity",
      "Map the debt stack and covenant positions",
      "Negotiate early — standstills, waivers, amortisation holidays",
      "Cash levers ranked by speed — asset sales, capex, working capital",
      "Permanent fix — new capital structure with a credible deleveraging path",
    ],
    tips: "The insight 'lenders lose more in concession than default, so negotiate early' is the restructuring professional's core truth — lead with it.",
  },
  {
    code: "fin-015",
    category: "Commerce & Finance",
    difficulty: "advanced",
    questionType: "strategy",
    question: "Explain how a currency depreciation affects an importer's financials.",
    description:
      "A forex exposure question. The interviewer wants the transmission mechanism through costs, margins, and balance sheet — plus hedging awareness.",
    sampleAnswer:
      "Depreciation raises the local-currency cost of everything the importer buys abroad. If I import components priced in dollars and the rupee falls 10% from 75 to 82.5, my landed cost on the same goods rises ~10% overnight — nothing about the business changed except the exchange rate. The P&L impact depends on pricing power: if I can pass the cost to customers, margins survive but volumes may fall as demand responds; if competition forces me to absorb it, gross margin compresses directly. The balance sheet takes a hit too: dollar payables revalue higher at the next reporting date, creating a mark-to-market loss, and any unhedged dollar debt balloons in local terms — that's how companies get destroyed, not by trade flows but by unhedged foreign-currency borrowings. Cash flow suffers with a lag as the higher-cost payables settle. The strategic responses: natural hedging first — matching revenue currency to cost currency, or sourcing locally; financial hedging — forward contracts locking today's rate for known import obligations, or options when direction is uncertain; and pricing — renegotiating contracts to currency-adjust clauses. My first questions for any importer would be: what share of costs is imported, what's hedged and for how long, and who bears the risk in their customer contracts — the answers usually predict the next four quarters.",
    keyPoints: [
      "Mechanism — import costs rise with the exchange rate",
      "Pricing power decides — pass-through vs margin squeeze",
      "Balance sheet — revalued payables and unhedged FX debt",
      "Responses — natural hedging, forwards, currency clauses",
      "Diagnosis — exposure share, hedge cover, contract terms",
    ],
    tips: "Distinguishing trade exposure from balance-sheet exposure (unhedged FX debt is the killer) shows genuine corporate-finance depth.",
  },
]
