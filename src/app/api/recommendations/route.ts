import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getSessionUser } from "@/lib/session"

function safeParseArray(value: string | null | undefined): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

type CourseRow = {
  id: string
  title: string
  level: string
  field: string | null
  description: string
  duration: string | null
  mode: string | null
  countryId: string | null
  careerProspects: string | null
  avgFees: string | null
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
}

type UniRow = {
  id: string
  name: string
  countryId: string | null
  city: string | null
  qsRanking: number | null
  ranking: string | null
  type: string | null
  tuitionFeeRange: string | null
  popularCourses: string | null
  country: { id: string; name: string; code: string; flagEmoji: string | null } | null
}

function courseToApi(c: CourseRow) {
  return {
    id: c.id,
    title: c.title,
    level: c.level,
    field: c.field,
    description: c.description,
    duration: c.duration,
    mode: c.mode,
    avgFees: c.avgFees,
    country: c.country
      ? {
          id: c.country.id,
          name: c.country.name,
          code: c.country.code,
          flagEmoji: c.country.flagEmoji,
        }
      : null,
    careerProspects: safeParseArray(c.careerProspects),
  }
}

function uniToApi(u: UniRow) {
  return {
    id: u.id,
    name: u.name,
    city: u.city,
    qsRanking: u.qsRanking,
    ranking: u.ranking,
    type: u.type,
    tuitionFeeRange: u.tuitionFeeRange,
    popularCourses: safeParseArray(u.popularCourses),
    country: u.country
      ? {
          id: u.country.id,
          name: u.country.name,
          code: u.country.code,
          flagEmoji: u.country.flagEmoji,
        }
      : null,
  }
}

// ---- Heuristic recommendation engine ----

function rankCourses(
  courses: CourseRow[],
  opts: {
    field?: string | null
    level?: string | null
    countryId?: string | null
    interests?: string[]
    profileField?: string | null
  }
) {
  const fieldLower = (opts.field || opts.profileField || "").toLowerCase().trim()
  const interestSet = new Set((opts.interests || []).map((i) => i.toUpperCase()))

  const scored = courses.map((c) => {
    let score = 0
    const careerProspects = safeParseArray(c.careerProspects)
    const cField = (c.field || "").toLowerCase()

    if (fieldLower && cField && (cField.includes(fieldLower) || fieldLower.includes(cField))) {
      score += 30
    }
    if (opts.level && c.level === opts.level) {
      score += 20
    }
    if (opts.countryId && c.countryId === opts.countryId) {
      score += 25
    }
    // Match career prospects to interest dimensions if we have them
    if (interestSet.size > 0) {
      const prospectsStr = careerProspects.join(" ").toLowerCase()
      for (const i of interestSet) {
        // Map common dimension codes to keyword hints
        const hintMap: Record<string, string[]> = {
          R: ["engineer", "mechanic", "pilot", "architect"],
          I: ["scientist", "research", "data", "doctor", "biotech"],
          A: ["designer", "writer", "artist", "film", "music"],
          S: ["teacher", "counselor", "nurse", "social", "hr"],
          E: ["manager", "marketing", "lawyer", "entrepreneur", "sales"],
          C: ["accountant", "analyst", "auditor", "operations", "logistics"],
          O: ["researcher", "designer", "entrepreneur", "writer"],
          N: ["analyst", "accountant", "financial", "statistician"],
          L: ["software", "systems", "logistics", "analyst"],
          V: ["lawyer", "journalist", "content", "pr", "editor"],
          TECH: ["software", "engineer", "data", "architect", "electronics"],
          BIZ: ["business", "manager", "marketing", "entrepreneur", "finance"],
          CARE: ["doctor", "nurse", "teacher", "counselor", "health"],
          CREATE: ["designer", "film", "content", "media", "art"],
          STUDY: ["research", "professor", "science", "lab", "academic"],
        }
        const hints = hintMap[i] || []
        for (const h of hints) {
          if (prospectsStr.includes(h)) {
            score += 8
            break
          }
        }
      }
    }
    return { course: c, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored
}

function rankUniversities(
  unis: UniRow[],
  opts: { countryId?: string | null; preferredCountryIds?: string[] }
) {
  const preferredSet = new Set(
    [opts.countryId, ...(opts.preferredCountryIds || [])].filter(Boolean) as string[]
  )
  const scored = unis.map((u) => {
    let score = 0
    if (preferredSet.has(u.countryId || "")) score += 40
    if (u.qsRanking) {
      // Lower rank = better. Cap at 500.
      score += Math.max(0, 30 - Math.floor(u.qsRanking / 20))
    }
    return { uni: u, score }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored
}

// GET /api/recommendations?field=&level=&countryId=&interests=I,E
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const field = searchParams.get("field") || null
    const level = searchParams.get("level") || null
    const countryId = searchParams.get("countryId") || null
    const interestsRaw = searchParams.get("interests") || ""
    const interests = interestsRaw
      ? interestsRaw.split(",").map((s) => s.trim()).filter(Boolean)
      : []

    // Optional auth — incorporate test results / profile if logged in
    const user = await getSessionUser()
    let profile: any = null
    let topDims: string[] = interests
    let rationale = ""

    if (user) {
      profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
      const latestAttempt = await db.testAttempt.findFirst({
        where: { userId: user.id, status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
      })
      if (latestAttempt?.results) {
        try {
          const r = JSON.parse(latestAttempt.results)
          if (Array.isArray(r.topDimensions) && r.topDimensions.length > 0) {
            topDims = interests.length > 0 ? interests : r.topDimensions
          }
        } catch {}
      }
    }

    const [courses, unis] = await Promise.all([
      db.course.findMany({
        include: { country: { select: { id: true, name: true, code: true, flagEmoji: true } } },
      }) as Promise<CourseRow[]>,
      db.university.findMany({
        include: { country: { select: { id: true, name: true, code: true, flagEmoji: true } } },
      }) as Promise<UniRow[]>,
    ])

    const courseScored = rankCourses(courses, {
      field,
      level,
      countryId,
      interests: topDims,
      profileField: profile?.fieldOfInterest,
    })
    const uniScored = rankUniversities(unis, {
      countryId,
      preferredCountryIds: [],
    })

    const topCourses = courseScored.slice(0, 6).map((s) => courseToApi(s.course))
    const topUnis = uniScored.slice(0, 6).map((s) => uniToApi(s.uni))

    // Aggregate careers from top courses' careerProspects
    const careerSet = new Set<string>()
    for (const s of courseScored.slice(0, 8)) {
      for (const cp of safeParseArray(s.course.careerProspects)) {
        careerSet.add(cp)
      }
    }
    const careers = Array.from(careerSet).slice(0, 8)

    rationale = `Based on ${
      field ? `your interest in ${field}` : "your selected filters"
    }${level ? `, ${level} level` : ""}${
      countryId ? ", and preferred destination" : ""
    }, we ranked ${courses.length} courses and ${unis.length} universities. ${
      topDims.length > 0
        ? `We also weighted careers matching your top aptitude dimensions: ${topDims.join(", ")}.`
        : ""
    } ${user ? "Recommendations also factor in your saved profile." : "Sign up to receive personalized recommendations based on your profile and psychometric results."}`

    return NextResponse.json({
      courses: topCourses,
      universities: topUnis,
      careers,
      rationale,
      personalized: !!user,
    })
  } catch (e) {
    console.error("Recommendations GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// POST /api/recommendations — auth required, body: { profile, topDimensions? }
export async function POST(req: Request) {
  try {
    const user = await getSessionUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const profile = body?.profile || {}
    const topDimensions: string[] = Array.isArray(body?.topDimensions)
      ? body.topDimensions
      : []

    const field = profile.fieldOfInterest || null
    const level =
      profile.educationLevel === "10th" || profile.educationLevel === "12th"
        ? "UG"
        : profile.educationLevel === "UG"
        ? "PG"
        : profile.educationLevel === "PG"
        ? "DOCTORAL"
        : null

    // Resolve preferred countries
    const preferredCountryNames: string[] = (profile.preferredCountries || "")
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean)

    const countries = await db.country.findMany()
    const preferredCountryIds = countries
      .filter((c) =>
        preferredCountryNames.some(
          (n) => c.name.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(c.name.toLowerCase()) || c.code.toLowerCase() === n.toLowerCase()
        )
      )
      .map((c) => c.id)

    const [courses, unis] = await Promise.all([
      db.course.findMany({
        include: { country: { select: { id: true, name: true, code: true, flagEmoji: true } } },
      }) as Promise<CourseRow[]>,
      db.university.findMany({
        include: { country: { select: { id: true, name: true, code: true, flagEmoji: true } } },
      }) as Promise<UniRow[]>,
    ])

    const courseScored = rankCourses(courses, {
      field,
      level,
      countryId: preferredCountryIds[0] || null,
      interests: topDimensions,
      profileField: field,
    })

    const uniScored = rankUniversities(unis, {
      countryId: preferredCountryIds[0] || null,
      preferredCountryIds,
    })

    const topCourses = courseScored
      .filter((s) => s.score > 0)
      .slice(0, 6)
      .map((s) => courseToApi(s.course))
    const fallbackCourses = topCourses.length === 0 ? courseScored.slice(0, 6).map((s) => courseToApi(s.course)) : topCourses

    const topUnis = uniScored.slice(0, 6).map((s) => uniToApi(s.uni))

    const careerSet = new Set<string>()
    for (const s of courseScored.slice(0, 10)) {
      for (const cp of safeParseArray(s.course.careerProspects)) {
        careerSet.add(cp)
      }
    }
    const careers = Array.from(careerSet).slice(0, 10)

    const rationaleParts: string[] = []
    if (field) rationaleParts.push(`your interest in ${field}`)
    if (level) rationaleParts.push(`${level} level programs`)
    if (preferredCountryNames.length > 0)
      rationaleParts.push(`preferred destinations (${preferredCountryNames.join(", ")})`)
    if (topDimensions.length > 0)
      rationaleParts.push(`your top aptitude dimensions (${topDimensions.join(", ")})`)
    if (profile.careerGoals)
      rationaleParts.push(`your career goals (“${profile.careerGoals}”)`)

    const rationale = `We analyzed ${courses.length} courses and ${unis.length} universities against ${
      rationaleParts.length > 0 ? rationaleParts.join(", ") : "your profile"
    }. Recommendations are ranked by relevance to your inputs — top matches appear first. ${
      topDimensions.length === 0
        ? "Take a psychometric test to unlock dimension-aware career matching."
        : ""
    }`

    return NextResponse.json({
      courses: fallbackCourses,
      universities: topUnis,
      careers,
      rationale,
      personalized: true,
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Recommendations POST error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
