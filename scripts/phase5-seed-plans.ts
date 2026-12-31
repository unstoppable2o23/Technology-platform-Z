/**
 * ============================================================================
 * PHASE 5 → PHASE 9 — Commercial plan catalogue seed (idempotent upserts)
 * ============================================================================
 * PHASE 9 (WP-5) turns the Phase 5 example catalogue into the REAL commercial
 * catalogue: five ACTIVE plans with actual pricing, limits and entitlements.
 *
 * The five plans:
 *   STARTER       ₹1,499/mo · ₹14,999/yr (10× monthly) · 14-day trial
 *                 200 students · 10 modules · standard support
 *   PROFESSIONAL  ₹4,999/mo · ₹49,999/yr · 14-day trial
 *                 1,500 students · 20 modules · priority support
 *   ENTERPRISE    ₹14,999/mo · ₹149,999/yr · 30-day trial
 *                 unlimited students · ALL modules · custom domain + white-label
 *                 · dedicated support
 *   PARTNER       ₹0 revenue-share tier — commercial settlement happens OUTSIDE
 *                 the payment gateway (invoiced/contractual); 10,000 students ·
 *                 ALL modules · custom domain + white-label
 *   CUSTOM        ₹0 quote-based tier — unlimited everything, hidden from
 *                 self-serve checkout (the code "CUSTOM" is reserved; terms are
 *                 set per institution by Super Admins via price overrides)
 *
 * Idempotency: re-running the seed upserts the catalogue definition for the
 * five SYSTEM plan codes — including the catalogue prices (the catalogue IS the
 * commercial decision now; operators can still change prices afterwards in
 * /super-admin/plans, but a re-seed resets the five system plans to these
 * canonical figures). Non-system plans created by operators are never touched.
 *
 * The five plans are seeded status=ACTIVE: Phase 9's brief makes the
 * catalogue sellable. PARTNER and CUSTOM carry ₹0 prices, which checkout
 * rejects with PRICE_NOT_CONFIGURED (they are operator-assigned tiers).
 *
 * Usage: npx tsx scripts/phase5-seed-plans.ts   (npm run seed:plans)
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

// ---- Module catalogue keys (validated against src/lib/tenant/constants.ts) --
// The seed imports the real catalogue through the repo's own module graph so a
// drift between the catalogue and the seed fails loudly instead of seeding
// invalid entitlements. Validated once, lazily (no top-level await — tsx runs
// this file as CJS).
let moduleKeysPromise: Promise<readonly string[]> | null = null
function getModuleKeys(): Promise<readonly string[]> {
  if (!moduleKeysPromise) {
    moduleKeysPromise = import("../src/lib/tenant/constants").then(
      (m) => m.INSTITUTION_MODULE_KEYS as readonly string[],
    )
  }
  return moduleKeysPromise
}

async function assertModules(code: string, modules: readonly string[]) {
  const catalogue = (await getModuleKeys()) as readonly string[]
  const invalid = modules.filter((m) => !catalogue.includes(m))
  if (invalid.length > 0) {
    throw new Error(
      `Plan ${code} references module keys that are NOT in INSTITUTION_MODULE_CATALOGUE: ${invalid.join(", ")} ` +
        `(catalogue has ${catalogue.length} keys)`,
    )
  }
  const dupes = modules.filter((m, i) => modules.indexOf(m) !== i)
  if (dupes.length > 0) {
    throw new Error(`Plan ${code} has duplicate module keys: ${dupes.join(", ")}`)
  }
  const unknownExtra = catalogue.filter((k) => !modules.includes(k) && modules.length === catalogue.length)
  if (modules.length === catalogue.length && unknownExtra.length > 0) {
    throw new Error(`Plan ${code} claims all modules but misses: ${unknownExtra.join(", ")}`)
  }
}

const CORE_10 = [
  "student_dashboard", "counsellor_dashboard", "career_library", "career_match",
  "career_predictor", "country_explorer", "achievements", "unified_profile",
  "opportunities", "scholarships",
] as const

const PROFESSIONAL_20 = [
  "student_dashboard", "counsellor_dashboard", "study_abroad", "country_explorer",
  "university_explorer", "course_explorer", "career_match", "career_predictor",
  "ai_course_finder", "psychometric_assessments", "scholarships", "career_library",
  "learning_roadmap", "interview_preparation", "achievements", "unified_profile",
  "mock_tests", "student_portfolio", "opportunities", "communication_centre",
] as const

// "ALL_MODULES" is resolved at seed time from the live catalogue (see
// getModuleKeys) — plans that entitle every module are marked with the
// sentinel below and expanded before the upsert.
const ALL_MODULES_SENTINEL = "*" as const

export const PHASE9_PLANS = [
  {
    code: "STARTER",
    name: "Starter",
    description:
      "For small schools and education consultants getting started: 200 students, 10 core " +
      "guidance modules (dashboards, career library, match, predictor, country explorer, " +
      "scholarships, opportunities) and standard support. 14-day free trial.",
    monthlyPriceMinor: 149_900, // ₹1,499.00
    annualPriceMinor: 1_499_900, // ₹14,999.00 = 10× monthly (≈2 months free)
    currency: "INR",
    trialDays: 14,
    maxStudents: 200,
    maxCounsellors: 5,
    maxAdmins: 3,
    maxStorageMb: 2048,
    maxMonthlyAssessments: 200,
    enabledModules: CORE_10,
    supportLevel: "STANDARD",
    customDomainAllowed: false,
    whiteLabelAllowed: false,
    displayOrder: 10,
  },
  {
    code: "PROFESSIONAL",
    name: "Professional",
    description:
      "For established schools and colleges: 1,500 students, 20 modules including university " +
      "and course exploration, psychometric assessments, AI course finder, mock tests and the " +
      "communication centre. Priority support. 14-day free trial.",
    monthlyPriceMinor: 499_900, // ₹4,999.00
    annualPriceMinor: 4_999_900, // ₹49,999.00
    currency: "INR",
    trialDays: 14,
    maxStudents: 1500,
    maxCounsellors: 25,
    maxAdmins: 8,
    maxStorageMb: 20480,
    maxMonthlyAssessments: 2000,
    enabledModules: PROFESSIONAL_20,
    supportLevel: "PRIORITY",
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    displayOrder: 20,
  },
  {
    code: "ENTERPRISE",
    name: "Enterprise",
    description:
      "For universities and large educational groups: unlimited students and staff, every " +
      "available module (including the full institutional operations suite), custom domain " +
      "and white-label, dedicated support and custom commercial terms. 30-day free trial.",
    monthlyPriceMinor: 1_499_900, // ₹14,999.00
    annualPriceMinor: 14_999_900, // ₹149,999.00
    currency: "INR",
    trialDays: 30,
    maxStudents: -1,
    maxCounsellors: -1,
    maxAdmins: -1,
    maxStorageMb: -1,
    maxMonthlyAssessments: -1,
    enabledModules: ALL_MODULES_SENTINEL,
    supportLevel: "DEDICATED",
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    displayOrder: 30,
  },
  {
    code: "PARTNER",
    name: "Partner",
    description:
      "Revenue-share partnership tier for education consultancies that resell the platform: " +
      "10,000 students, every module, custom domain and white-label. No platform licence fee " +
      "— commercial settlement happens outside the payment gateway under the partnership " +
      "agreement. Assigned by Super Admins only.",
    monthlyPriceMinor: 0,
    annualPriceMinor: 0,
    currency: "INR",
    trialDays: 0,
    maxStudents: 10_000,
    maxCounsellors: 100,
    maxAdmins: 25,
    maxStorageMb: 102_400,
    maxMonthlyAssessments: 10_000,
    enabledModules: ALL_MODULES_SENTINEL,
    supportLevel: "DEDICATED",
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    displayOrder: 40,
  },
  {
    code: "CUSTOM",
    name: "Custom",
    description:
      "Quote-based enterprise agreement: unlimited students, staff, storage and assessments; " +
      "every module; custom domain and white-label. Commercial terms are quoted per " +
      "institution and applied by Super Admins via audited price overrides. Hidden from " +
      "self-serve checkout — assigned by Super Admins only.",
    monthlyPriceMinor: 0,
    annualPriceMinor: 0,
    currency: "INR",
    trialDays: 0,
    maxStudents: -1,
    maxCounsellors: -1,
    maxAdmins: -1,
    maxStorageMb: -1,
    maxMonthlyAssessments: -1,
    enabledModules: ALL_MODULES_SENTINEL,
    supportLevel: "DEDICATED",
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    displayOrder: 50,
  },
] as const

export type SeededPlanRow = {
  id: string
  code: string
  name: string
  status: string
  monthlyPriceMinor: number
  annualPriceMinor: number
  currency: string
  trialDays: number
  maxStudents: number
  moduleCount: number
  supportLevel: string
  customDomainAllowed: boolean
  whiteLabelAllowed: boolean
  isSystemPlan: boolean
}

/**
 * Idempotent upsert of the five system plans. Returns the resulting rows
 * (post-write state) so tests and reports can print the real catalogue.
 */
export async function seedPhase9Plans(): Promise<SeededPlanRow[]> {
  const catalogue = await getModuleKeys()
  for (const planDef of PHASE9_PLANS) {
    const plan =
      planDef.enabledModules === ALL_MODULES_SENTINEL
        ? { ...planDef, enabledModules: catalogue }
        : planDef
    await assertModules(plan.code, plan.enabledModules)
    await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        description: plan.description,
        monthlyPriceMinor: plan.monthlyPriceMinor,
        annualPriceMinor: plan.annualPriceMinor,
        currency: plan.currency,
        trialDays: plan.trialDays,
        maxStudents: plan.maxStudents,
        maxCounsellors: plan.maxCounsellors,
        maxAdmins: plan.maxAdmins,
        maxStorageMb: plan.maxStorageMb,
        maxMonthlyAssessments: plan.maxMonthlyAssessments,
        enabledModules: JSON.stringify(plan.enabledModules),
        supportLevel: plan.supportLevel,
        customDomainAllowed: plan.customDomainAllowed,
        whiteLabelAllowed: plan.whiteLabelAllowed,
        displayOrder: plan.displayOrder,
        status: "ACTIVE",
        isSystemPlan: true,
      },
      create: {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        monthlyPriceMinor: plan.monthlyPriceMinor,
        annualPriceMinor: plan.annualPriceMinor,
        currency: plan.currency,
        trialDays: plan.trialDays,
        maxStudents: plan.maxStudents,
        maxCounsellors: plan.maxCounsellors,
        maxAdmins: plan.maxAdmins,
        maxStorageMb: plan.maxStorageMb,
        maxMonthlyAssessments: plan.maxMonthlyAssessments,
        enabledModules: JSON.stringify(plan.enabledModules),
        supportLevel: plan.supportLevel,
        customDomainAllowed: plan.customDomainAllowed,
        whiteLabelAllowed: plan.whiteLabelAllowed,
        displayOrder: plan.displayOrder,
        status: "ACTIVE",
        isSystemPlan: true,
      },
    })
  }

  const rows = await prisma.subscriptionPlan.findMany({
    where: { code: { in: PHASE9_PLANS.map((p) => p.code) } },
    orderBy: { displayOrder: "asc" },
  })
  return rows.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    status: p.status,
    monthlyPriceMinor: p.monthlyPriceMinor,
    annualPriceMinor: p.annualPriceMinor,
    currency: p.currency,
    trialDays: p.trialDays,
    maxStudents: p.maxStudents,
    moduleCount: ((): number => {
      try {
        const parsed = JSON.parse(p.enabledModules)
        return Array.isArray(parsed) ? parsed.length : 0
      } catch {
        return 0
      }
    })(),
    supportLevel: p.supportLevel,
    customDomainAllowed: p.customDomainAllowed,
    whiteLabelAllowed: p.whiteLabelAllowed,
    isSystemPlan: p.isSystemPlan,
  }))
}

async function main() {
  console.log("Seeding the Phase 9 commercial plan catalogue (5 plans, idempotent)…\n")
  const rows = await seedPhase9Plans()
  for (const p of rows) {
    console.log(
      `  ${p.code.padEnd(13)} ${p.status.padEnd(7)} ${p.currency} ${(p.monthlyPriceMinor / 100).toLocaleString("en-IN")}/mo · ` +
        `${(p.annualPriceMinor / 100).toLocaleString("en-IN")}/yr · trial ${p.trialDays}d · students ${p.maxStudents} · ` +
        `${p.moduleCount} modules · ${p.supportLevel}${p.customDomainAllowed ? " · custom domain" : ""}${p.whiteLabelAllowed ? " · white-label" : ""}`,
    )
  }
  console.log(
    "\nAll five plans are ACTIVE and sellable. PARTNER (revenue-share) and CUSTOM (quote-based) " +
      "carry ₹0 prices: checkout rejects them with PRICE_NOT_CONFIGURED, and CUSTOM is excluded " +
      "from self-serve checkout entirely — assign them from /super-admin/subscriptions.",
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
