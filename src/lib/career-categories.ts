/**
 * Canonical Career Category System
 * ============================================================
 * The Career Library historically stored free-text category
 * labels on each career record ("IT & Software", "Medicine &
 * Health", "Civil Services, Defence & Law", "AI & Data Science",
 * "Cybersecurity", …). This module defines the 18 canonical
 * categories used across the platform and maps ANY legacy label
 * onto one of them, so grouping, filtering and navigation stay
 * consistent no matter how a career was categorised.
 *
 * Deliberately dependency-free (no lucide/react imports) so it
 * can be used in client components AND in node scripts (seeding,
 * audits). Icons are stored as lucide icon NAMES and resolved to
 * components in the UI layer.
 *
 * Also exports the platform-wide list of career motivations
 * (the 10 original strings plus 5 new ones) used by the Career
 * Library motivation picker and persisted on the student profile
 * as `careerMotivations`.
 */

export type CareerCategoryId =
  | "technology"
  | "ai-data"
  | "engineering"
  | "healthcare"
  | "business-finance"
  | "creative"
  | "education"
  | "law"
  | "government"
  | "science"
  | "agriculture"
  | "media"
  | "hospitality"
  | "sales"
  | "architecture"
  | "environment"
  | "sports"
  | "aviation-defence"

export type CareerCategory = {
  /** fixed kebab-case id (matches src/data/career-goals.ts categoryIds) */
  id: CareerCategoryId
  /** display label */
  label: string
  /** one-line description shown under group headers */
  blurb: string
  /** lucide icon name (resolve to component in the UI layer) */
  icon: string
}

/** The 18 canonical career categories, in display order. */
export const CAREER_CATEGORIES: CareerCategory[] = [
  {
    id: "technology",
    label: "Technology & Software",
    blurb: "Software, cloud, cybersecurity and everything digital.",
    icon: "Code2",
  },
  {
    id: "ai-data",
    label: "AI & Data Science",
    blurb: "Machine learning, data engineering and intelligent systems.",
    icon: "Brain",
  },
  {
    id: "engineering",
    label: "Engineering & Manufacturing",
    blurb: "Core engineering branches, robotics and industrial production.",
    icon: "Cog",
  },
  {
    id: "healthcare",
    label: "Healthcare & Medicine",
    blurb: "Clinical care, allied health and medical technology.",
    icon: "Stethoscope",
  },
  {
    id: "business-finance",
    label: "Business & Finance",
    blurb: "Management, finance, consulting and entrepreneurship.",
    icon: "Briefcase",
  },
  {
    id: "creative",
    label: "Creative & Design",
    blurb: "Design, arts, media production and creative expression.",
    icon: "Palette",
  },
  {
    id: "education",
    label: "Education & Training",
    blurb: "Teaching, academia, coaching and educational services.",
    icon: "GraduationCap",
  },
  {
    id: "law",
    label: "Law & Legal Services",
    blurb: "Advocacy, judiciary, corporate law and legal advisory.",
    icon: "Scale",
  },
  {
    id: "government",
    label: "Government & Public Service",
    blurb: "Civil services, public administration and policy.",
    icon: "Landmark",
  },
  {
    id: "science",
    label: "Science & Research",
    blurb: "Pure and applied sciences, laboratories and discovery.",
    icon: "FlaskConical",
  },
  {
    id: "agriculture",
    label: "Agriculture & Food",
    blurb: "Farming, food technology and agri-business.",
    icon: "Sprout",
  },
  {
    id: "media",
    label: "Media & Communication",
    blurb: "Journalism, content, PR and mass communication.",
    icon: "Newspaper",
  },
  {
    id: "hospitality",
    label: "Hospitality & Tourism",
    blurb: "Hotels, travel, tourism and guest experiences.",
    icon: "UtensilsCrossed",
  },
  {
    id: "sales",
    label: "Sales & Marketing",
    blurb: "Selling, growth, brand and customer success.",
    icon: "Megaphone",
  },
  {
    id: "architecture",
    label: "Architecture & Construction",
    blurb: "Buildings, urban planning and the built environment.",
    icon: "Building2",
  },
  {
    id: "environment",
    label: "Environment & Sustainability",
    blurb: "Climate action, clean energy and green careers.",
    icon: "Leaf",
  },
  {
    id: "sports",
    label: "Sports & Fitness",
    blurb: "Professional sport, coaching and sports sciences.",
    icon: "Trophy",
  },
  {
    id: "aviation-defence",
    label: "Aviation & Defence",
    blurb: "Flying careers, maritime, armed and defence forces.",
    icon: "Plane",
  },
]

/** Quick id → category lookup. */
export const CATEGORY_BY_ID: Record<CareerCategoryId, CareerCategory> =
  CAREER_CATEGORIES.reduce((acc, c) => {
    acc[c.id] = c
    return acc
  }, {} as Record<CareerCategoryId, CareerCategory>)

/** Display label for a category id (falls back to the raw id). */
export function categoryLabel(id: string): string {
  return CATEGORY_BY_ID[id as CareerCategoryId]?.label ?? id
}

// ---------------------------------------------------------------------------
// Legacy category resolution
// ---------------------------------------------------------------------------

/** Normalise a category string for lookup: lowercase + collapse whitespace. */
function normKey(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim()
}

/**
 * Static map of every category label that has ever been stored on a
 * Career record (seed data, emerging additions, expansion data, plus the
 * canonical labels themselves) → canonical id.
 */
const STATIC_CATEGORY_MAP: Record<string, CareerCategoryId> = {
  // canonical labels (idempotent mapping for already-canonical data)
  "technology & software": "technology",
  "ai & data science": "ai-data",
  "engineering & manufacturing": "engineering",
  "healthcare & medicine": "healthcare",
  "business & finance": "business-finance",
  "creative & design": "creative",
  "education & training": "education",
  "law & legal services": "law",
  "government & public service": "government",
  "science & research": "science",
  "agriculture & food": "agriculture",
  "media & communication": "media",
  "hospitality & tourism": "hospitality",
  "sales & marketing": "sales",
  "architecture & construction": "architecture",
  "environment & sustainability": "environment",
  "sports & fitness": "sports",
  "aviation & defence": "aviation-defence",

  // legacy labels from prisma/data/careers-data.ts (+ emerging additions)
  "it & software": "technology",
  "engineering & technology": "engineering",
  "medicine & health": "healthcare",
  "business & management": "business-finance",
  "finance & commerce": "business-finance",
  "design & creative": "creative",
  "education & social": "education",
  "civil services, defence & law": "government",
  "aviation & maritime": "aviation-defence",
  sports: "sports",
  hospitality: "hospitality",

  // legacy labels from src/data/careers-library-expansion.ts and similar
  cybersecurity: "technology",
  "sales & customer success": "sales",
  "emerging technologies": "technology",
}

/**
 * Ordered keyword rules for labels that miss the static map.
 * Order matters — specific, high-signal patterns first.
 */
const KEYWORD_RULES: Array<[RegExp, CareerCategoryId]> = [
  // medicine / allied health (exclude "hospitality" via lookahead)
  [/medic|health|nurs|dent|pharmac|clinic|therap|physio|hospital(?!ity)/i, "healthcare"],
  // AI / data / quantum computing
  [/data|machine learn|\bai\b|artificial intell|\bml\b|quantum comput|business intell/i, "ai-data"],
  // software / IT / cloud / web3
  [/cyber|softwar|\bit\b|information technolog|cloud|devops|\bsre\b|blockchain|web3|smart contract|program|comput|tech\b/i, "technology"],
  // defence / aviation / maritime
  [/defen[cs]e|aviation|maritime|air ?force|navy|army|military|aerospace|\bpilot|drone|uav/i, "aviation-defence"],
  // government / civil services / police
  [/law enforcement|police|civil service|staff selection|government|public (service|admin|policy)/i, "government"],
  // law
  [/\blaw\b|legal|judiciar|advocate|attorney|judg/i, "law"],
  // environment / sustainability / clean energy
  [/renewable|solar|sustainab|environment|climate|carbon|ecolog|conservation|waste|water resource|green energy/i, "environment"],
  // agriculture / food
  [/agri|dairy|farm|horticult|fisher|food/i, "agriculture"],
  // hospitality / tourism
  [/hospit|tourism|travel|hotel|culinar/i, "hospitality"],
  // architecture / construction
  [/architect|construction|urban plan|real estate|quantity survey|interior|bim\b/i, "architecture"],
  // sales / marketing
  [/sales|marketing|advertis|customer success|brand/i, "sales"],
  // business / finance
  [/business|financ|commerce|bank|account|manag|entrepreneur|fintech|invest|insur/i, "business-finance"],
  // education
  [/educat|teach|academ|school|tutor|mentor|counsell|pedagog/i, "education"],
  // media / communication
  [/media|journal|communicat|broadcast|publish|news|content|public relation|translat|anchor/i, "media"],
  // sports / fitness
  [/sport|fitness|athlet|physical training|coach/i, "sports"],
  // creative / design / arts (after technology so "gaming tech" leans software)
  [/design|creative|\bart\b|fashion|animat|music|perform|photo|film|gaming|game/i, "creative"],
  // science / research
  [/scien|research|\blab\b|physic|chem|biolog|math|astronom|genet|forensic|bio/i, "science"],
  // core engineering / manufacturing (broadest — last)
  [/engineer|manufactur|industrial|mechan|electr|robot|automat|energy|material|production/i, "engineering"],
]

/**
 * Fine-grained disambiguation for umbrella categories such as
 * "Civil Services, Defence & Law", where the correct canonical id
 * depends on the individual career (Law → law, Defence Services /
 * Airforce → aviation-defence, Civil Services → government).
 * Only applied when the caller passes the career name.
 */
const UMBRELLA_NAME_RULES: Array<[RegExp, CareerCategoryId]> = [
  [/defen[cs]e|\barmy\b|\bnavy\b|air ?force|militar/i, "aviation-defence"],
  [/law enforcement|\bpolice\b|paramilitary|civil service|staff selection|\bias\b|\bips\b|\bifs\b/i, "government"],
  [/law\b|legal|advocate|judg|judiciar|attorney|notar/i, "law"],
]

/**
 * Resolve ANY stored category string to one of the 18 canonical ids.
 *
 * @param careerCategory the raw category label stored on the career
 * @param careerName    optional career name — improves resolution for
 *                      umbrella categories (e.g. defence vs law within
 *                      "Civil Services, Defence & Law")
 * @returns a canonical category id, or null when the string is truly
 *          unmappable (callers should bucket those under "Other").
 */
export function resolveCareerCategory(
  careerCategory: string,
  careerName?: string,
): CareerCategoryId | null {
  const key = normKey(careerCategory || "")
  if (!key) return null

  // 1. exact static match
  let resolved = STATIC_CATEGORY_MAP[key]

  // 2. keyword fallback
  if (!resolved) {
    for (const [pattern, id] of KEYWORD_RULES) {
      if (pattern.test(careerCategory)) {
        resolved = id
        break
      }
    }
  }

  // 3. umbrella refinement using the career's own name
  if (careerName && (resolved === "government" || resolved === "law")) {
    for (const [pattern, id] of UMBRELLA_NAME_RULES) {
      if (pattern.test(careerName)) {
        resolved = id
        break
      }
    }
  }

  return resolved ?? null
}

// ---------------------------------------------------------------------------
// Career motivations
// ---------------------------------------------------------------------------

/**
 * The 15 canonical career motivations — the original 10 (kept verbatim,
 * matching src/components/views/course-finder-view.tsx) followed by 5 new
 * ones. Persisted on StudentProfile.careerMotivations via PUT /api/profile.
 */
export const CAREER_MOTIVATIONS: string[] = [
  // original 10
  "High earning potential",
  "Job stability",
  "International opportunities",
  "Entrepreneurship",
  "Research",
  "Remote work",
  "Social impact",
  "Professional growth",
  "Career change",
  "Still exploring",
  // new 5
  "Creative expression",
  "Hands-on technical work",
  "Leadership & management",
  "Helping people directly",
  "Work-life balance",
]
