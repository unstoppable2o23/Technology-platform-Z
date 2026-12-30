import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"
import { guardModuleApi } from "@/lib/tenant/module-guard"

type RecommendationTier = "safety" | "target" | "reach"
interface UniRecommendation {
  id: string
  name: string
  qsRanking: number | null
  city: string | null
  website: string | null
  tuitionFeeRange: string | null
  acceptanceRate: string | null
  popularCourses: string[]
  tier: RecommendationTier
  fitScore: number
  breakdown: {
    budget: number
    academic: number
    major: number
    exam: number
    location: number
  }
  reasons: string[]
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
}

function safeParseArray(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

function parseBudgetINR(budgetStr: string | null | undefined): number {
  if (!budgetStr) return 0
  const match = budgetStr.match(/(\d+)/g)
  if (!match || match.length === 0) return 0
  const nums = match.map(Number)
  const max = Math.max(...nums)
  if (budgetStr.includes("Lakh")) return max * 100000
  if (budgetStr.includes("Crore")) return max * 10000000
  return max
}

function parseAcceptanceRate(rate: string | null | undefined): number | null {
  if (!rate) return null
  const match = rate.match(/(\d+\.?\d*)/)
  if (!match) return null
  const num = parseFloat(match[1])
  if (num < 1) return num * 100
  return num
}

export async function GET() {
  const denied = await guardModuleApi("career_match")
  if (denied) return denied
  try {
    const user = await requireUser()

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
    })

    if (!profile) {
      return NextResponse.json(
        { error: "Profile not found. Please complete onboarding." },
        { status: 404 }
      )
    }

    const targetCountries = safeParseArray(profile.targetCountries)
    const examsPlanned = safeParseArray(profile.examsPlanned)
    const intendedField = profile.intendedField || profile.fieldOfInterest || ""
    const studyDestination = profile.studyDestination || ""
    const budgetTotal = profile.budgetTotal || ""
    const budgetINR = parseBudgetINR(budgetTotal)
    const gpaOrScores = profile.gpaOrScores || ""
    const targetLevel = profile.targetLevel || profile.educationLevel || ""

    let gpaValue: number | null = null
    const gpaMatch = gpaOrScores.match(/(\d+\.?\d*)/)
    if (gpaMatch) {
      const num = parseFloat(gpaMatch[1])
      if (num <= 10) gpaValue = num
      else if (num <= 100) gpaValue = num / 10
    }

    let whereClause: any = {}
    if (studyDestination === "India") {
      whereClause = { country: { code: "IN" } }
    } else if (studyDestination === "Abroad") {
      whereClause = { country: { code: { not: "IN" } } }
    }
    if (targetCountries.length > 0) {
      whereClause = { country: { name: { in: targetCountries } } }
    }

    const universities = await db.university.findMany({
      where: whereClause,
      include: { country: true },
      take: 300,
    })

    const recommendations: UniRecommendation[] = universities
      .map((u) => {
        const popularCourses = safeParseArray(u.popularCourses)
        const uniTuition = u.tuitionFeeRange || ""
        const uniAcceptance = parseAcceptanceRate(u.acceptanceRate)

        // BUDGET SCORE
        let budgetScore = 50
        let uniBudgetConverted = parseBudgetINR(uniTuition.replace(/USD|GBP|EUR|CAD|AUD|CHF|SGD|AED|JPY|KRW|CNY|HKD|NZD|SEK|INR/g, ""))
        if (uniTuition.includes("USD")) uniBudgetConverted *= 83
        else if (uniTuition.includes("GBP")) uniBudgetConverted *= 105
        else if (uniTuition.includes("EUR")) uniBudgetConverted *= 90
        else if (uniTuition.includes("CAD")) uniBudgetConverted *= 61
        else if (uniTuition.includes("AUD")) uniBudgetConverted *= 55

        if (budgetINR > 0 && uniBudgetConverted > 0) {
          const ratio = budgetINR / uniBudgetConverted
          if (ratio >= 1) budgetScore = 100
          else if (ratio >= 0.7) budgetScore = 80
          else if (ratio >= 0.5) budgetScore = 60
          else if (ratio >= 0.3) budgetScore = 40
          else budgetScore = 20
        }

        // ACADEMIC SCORE
        let academicScore = 50
        if (uniAcceptance !== null) {
          if (uniAcceptance >= 50) academicScore = 90
          else if (uniAcceptance >= 25) academicScore = 70
          else if (uniAcceptance >= 10) academicScore = 50
          else if (uniAcceptance >= 5) academicScore = 30
          else academicScore = 15
        }
        if (gpaValue !== null) {
          if (gpaValue >= 9.5) academicScore = Math.min(100, academicScore + 20)
          else if (gpaValue >= 8.5) academicScore = Math.min(100, academicScore + 10)
          else if (gpaValue >= 7.5) academicScore = Math.min(100, academicScore + 5)
          else if (gpaValue < 7) academicScore = Math.max(5, academicScore - 15)
        }

        // MAJOR/FIELD SCORE
        let majorScore = 40
        const fieldLower = intendedField.toLowerCase()
        const coursesLower = popularCourses.map((c) => c.toLowerCase())
        if (coursesLower.some((c) => c.includes(fieldLower) || fieldLower.includes(c))) {
          majorScore = 100
        } else if (coursesLower.some((c) => {
          const synonyms: Record<string, string[]> = {
            "computer science": ["cs", "it", "software", "computing", "ai", "data science"],
            "engineering": ["mechanical", "electrical", "civil", "chemical", "aerospace"],
            "medicine": ["medical", "mbbs", "md", "nursing", "health", "pharmacy"],
            "business": ["management", "mba", "finance", "commerce", "marketing"],
            "law": ["legal", "llb"],
          }
          const syns = synonyms[fieldLower] || []
          return syns.some((s) => c.includes(s))
        })) {
          majorScore = 75
        }

        // EXAM SCORE
        let examScore = 40
        if (examsPlanned.length > 0) {
          const countryCode = u.country?.code || ""
          const relevantExams: Record<string, string[]> = {
            US: ["SAT", "ACT", "GRE", "GMAT", "TOEFL", "IELTS", "PTE"],
            GB: ["IELTS", "TOEFL", "UCAT", "GRE", "GMAT"],
            CA: ["IELTS", "TOEFL", "GRE", "GMAT", "SAT"],
            AU: ["IELTS", "TOEFL", "PTE", "GAMSAT", "GRE"],
            DE: ["TestDaF", "IELTS", "GRE"],
            IN: ["JEE Main", "JEE Advanced", "NEET", "CAT", "GATE", "CLAT"],
          }
          const relevant = relevantExams[countryCode] || ["IELTS", "TOEFL"]
          const matched = examsPlanned.filter((e) => relevant.includes(e))
          if (matched.length >= 2) examScore = 90
          else if (matched.length >= 1) examScore = 65
          else examScore = 30
        }

        // LOCATION SCORE
        let locationScore = 50
        if (u.country && targetCountries.includes(u.country.name)) {
          locationScore = 100
        } else if (studyDestination === "Both") {
          locationScore = 60
        }

        // FIT SCORE
        const fitScore = Math.round(
          budgetScore * 0.25 +
            academicScore * 0.25 +
            majorScore * 0.2 +
            examScore * 0.15 +
            locationScore * 0.15
        )

        // TIER
        let tier: RecommendationTier = "target"
        if (academicScore >= 75 && fitScore >= 70) tier = "safety"
        else if (academicScore <= 35 || fitScore <= 40) tier = "reach"
        else tier = "target"
        if (uniAcceptance !== null && uniAcceptance < 10) tier = "reach"
        if (uniAcceptance !== null && uniAcceptance >= 40 && budgetScore >= 60) tier = "safety"

        // REASONS
        const reasons: string[] = []
        if (majorScore >= 75) reasons.push(`Strong in ${intendedField}`)
        if (budgetScore >= 80) reasons.push("Within your budget")
        if (budgetScore <= 40) reasons.push("Above your budget — consider scholarships")
        if (academicScore >= 75) reasons.push("High acceptance rate — good safety option")
        if (academicScore <= 30) reasons.push("Highly competitive — strengthen your profile")
        if (locationScore === 100) reasons.push("In your preferred country")
        if (examScore >= 65) reasons.push("Your planned exams align well")
        if (u.qsRanking && u.qsRanking <= 50) reasons.push(`Top QS ranking (#${u.qsRanking})`)

        return {
          id: u.id,
          name: u.name,
          qsRanking: u.qsRanking,
          city: u.city,
          website: u.website,
          tuitionFeeRange: u.tuitionFeeRange,
          acceptanceRate: u.acceptanceRate,
          popularCourses,
          tier,
          fitScore,
          breakdown: {
            budget: budgetScore,
            academic: academicScore,
            major: majorScore,
            exam: examScore,
            location: locationScore,
          },
          reasons: reasons.slice(0, 4),
          country: u.country
            ? {
                id: u.country.id,
                name: u.country.name,
                code: u.country.code,
                flagEmoji: u.country.flagEmoji,
              }
            : null,
        }
      })
      .sort((a, b) => b.fitScore - a.fitScore)

    const safety = recommendations.filter((r) => r.tier === "safety").slice(0, 8)
    const target = recommendations.filter((r) => r.tier === "target").slice(0, 12)
    const reach = recommendations.filter((r) => r.tier === "reach").slice(0, 8)

    return NextResponse.json({
      safety,
      target,
      reach,
      totalMatched: recommendations.length,
      profile: {
        intendedField,
        targetLevel,
        studyDestination,
        targetCountries,
        examsPlanned,
        budgetTotal,
        gpaOrScores,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Smart recommendations error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
