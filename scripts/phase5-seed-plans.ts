/**
 * PHASE 5 — Seed the three initial example subscription plans.
 *
 * These are CONFIGURABLE EXAMPLES, not hardcoded commercial restrictions:
 *   - every price defaults to 0 = NOT YET CONFIGURED — the platform operator
 *     must set real pricing in /super-admin/plans before selling anything,
 *   - plans are seeded as DRAFT so nothing is accidentally assignable until
 *     the operator reviews the terms and activates them,
 *   - module entitlements are editable per plan at any time.
 *
 * Idempotent: existing plans with the same code are updated to match the
 * seed definition EXCEPT price fields, which are left untouched when they
 * were already customised (so re-running never clobbers configured prices).
 *
 * Usage: npx tsx scripts/phase5-seed-plans.ts   (npm run seed:plans)
 */
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

const PRICE_NOTE = " — configure pricing in /super-admin/plans before activation"

const PLANS = [
  {
    code: "STARTER",
    name: "Starter",
    description:
      "For small schools and education consultants. Limited student and counsellor accounts, core education modules, standard support." + PRICE_NOTE,
    monthlyPriceMinor: 0,
    annualPriceMinor: 0,
    currency: "INR",
    trialDays: 14,
    maxStudents: 200,
    maxCounsellors: 5,
    maxAdmins: 3,
    maxStorageMb: 2048,
    maxMonthlyAssessments: 200,
    enabledModules: [
      "student_dashboard", "counsellor_dashboard", "career_library", "career_match",
      "career_predictor", "country_explorer", "achievements", "unified_profile",
      "opportunities", "scholarships",
    ],
    supportLevel: "STANDARD",
    customDomainAllowed: false,
    whiteLabelAllowed: false,
    displayOrder: 10,
  },
  {
    code: "PROFESSIONAL",
    name: "Professional",
    description:
      "For established schools and colleges. Higher student and counsellor limits, advanced education modules including psychometric assessments, university exploration and career guidance, priority support." + PRICE_NOTE,
    monthlyPriceMinor: 0,
    annualPriceMinor: 0,
    currency: "INR",
    trialDays: 14,
    maxStudents: 1500,
    maxCounsellors: 25,
    maxAdmins: 8,
    maxStorageMb: 20480,
    maxMonthlyAssessments: 2000,
    enabledModules: [
      "student_dashboard", "counsellor_dashboard", "study_abroad", "country_explorer",
      "university_explorer", "course_explorer", "career_match", "career_predictor",
      "ai_course_finder", "psychometric_assessments", "scholarships", "career_library",
      "learning_roadmap", "interview_preparation", "achievements", "unified_profile",
    ],
    supportLevel: "PRIORITY",
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    displayOrder: 20,
  },
  {
    code: "ENTERPRISE",
    name: "Enterprise",
    description:
      "For universities and large educational groups. Custom student and counsellor limits, all available modules, advanced reporting, custom integrations, dedicated support and custom commercial terms." + PRICE_NOTE,
    monthlyPriceMinor: 0,
    annualPriceMinor: 0,
    currency: "INR",
    trialDays: 30,
    maxStudents: -1,
    maxCounsellors: -1,
    maxAdmins: -1,
    maxStorageMb: -1,
    maxMonthlyAssessments: -1,
    enabledModules: [
      "student_dashboard", "counsellor_dashboard", "study_abroad", "country_explorer",
      "university_explorer", "course_explorer", "career_match", "career_predictor",
      "ai_course_finder", "psychometric_assessments", "scholarships", "career_library",
      "mock_tests", "learning_roadmap", "interview_preparation", "student_portfolio",
      "achievements", "opportunities", "unified_profile",
    ],
    supportLevel: "DEDICATED",
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    displayOrder: 30,
  },
]

async function main() {
  console.log("Seeding Phase 5 example subscription plans (idempotent)…\n")
  for (const plan of PLANS) {
    const existing = await prisma.subscriptionPlan.findUnique({ where: { code: plan.code } })
    if (existing) {
      // Re-seeding refreshes the LIMITS/entitlements definition, but never
      // overwrites prices the operator already configured.
      const pricesCustomised =
        existing.monthlyPriceMinor !== 0 || existing.annualPriceMinor !== 0
      await prisma.subscriptionPlan.update({
        where: { code: plan.code },
        data: {
          name: plan.name,
          description: plan.description,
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
          isSystemPlan: true,
        },
      })
      console.log(
        `  ✔ ${plan.code}: refreshed${pricesCustomised ? " (configured prices preserved)" : " (prices still 0 — not configured)"}`,
      )
    } else {
      await prisma.subscriptionPlan.create({
        data: { ...plan, enabledModules: JSON.stringify(plan.enabledModules), status: "DRAFT", isSystemPlan: true },
      })
      console.log(`  ✔ ${plan.code}: created as DRAFT (prices 0 — configure before activation)`)
    }
  }
  console.log(
    "\nIMPORTANT: the three example plans are DRAFT with unconfigured (0) pricing. " +
      "The platform operator must set prices and activate them in /super-admin/plans " +
      "before any subscription can be sold.",
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
