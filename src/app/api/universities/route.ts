import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { universityMatchesField } from "@/lib/field-map"

type RawUniversity = {
  id: string
  name: string
  countryId: string | null
  city: string | null
  website: string | null
  logoUrl: string | null
  imageUrl: string | null
  qsRanking: number | null
  ranking: string | null
  about: string
  establishedYear: number | null
  type: string | null
  tuitionFeeRange: string | null
  admissionRequirements: string | null
  popularCourses: string | null
  acceptanceRate: string | null
  createdAt: Date
  updatedAt: Date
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

// GET /api/universities
// Query params: countryId, q (search name/city), course (search popularCourses),
//   field (canonical field filter), degreeType (UG/PG/DIPLOMA/DOCTORAL/PROFESSIONAL),
//   budget (under-10L / under-20L / under-40L / any), type (Public/Private),
//   sort (ranking|name|year), limit (max 120, default 24), offset (default 0)
// Returns: { items: University[], total: number, hasMore: boolean }
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const countryId = searchParams.get("countryId")?.trim()
    const q = searchParams.get("q")?.trim()
    const course = searchParams.get("course")?.trim()
    const field = searchParams.get("field")?.trim()
    const degreeType = searchParams.get("degreeType")?.trim()
    const budget = searchParams.get("budget")?.trim()
    const type = searchParams.get("type")?.trim()
    const sort = searchParams.get("sort")?.trim() || "ranking"
    const limit = Math.min(
      Math.max(parseInt(searchParams.get("limit") || "24", 10) || 24, 1),
      120
    )
    const offset = Math.max(
      parseInt(searchParams.get("offset") || "0", 10) || 0,
      0
    )

    const where: {
      countryId?: string
      type?: string
      OR?: Array<{ name?: { contains: string }; city?: { contains: string } }>
    } = {}

    if (countryId && countryId !== "all") where.countryId = countryId
    if (type && type !== "all") where.type = type
    if (q) {
      where.OR = [{ name: { contains: q } }, { city: { contains: q } }]
    }

    // Fetch ALL matching universities (cap at 2000 for safety) so that
    // client-side sorting is consistent across paginated requests, then slice.
    const [all] = await Promise.all([
      db.university.findMany({
        where,
        include: { country: true },
        take: 2000,
      }),
    ])

    const rows = all as unknown as (RawUniversity & {
      country: {
        id: string
        name: string
        code: string
        flagEmoji: string | null
      } | null
    })[]

    // Apply field filter in JS (matches against popularCourses via synonym map).
    let filtered = rows
    if (field && field !== "all") {
      filtered = filtered.filter((u) => {
        let arr: string[] = []
        try {
          arr = JSON.parse(u.popularCourses || "[]")
        } catch {
          arr = []
        }
        return universityMatchesField(arr, field)
      })
    }

    // Apply course search filter (searches popularCourses for a specific course name)
    if (course && course !== "all") {
      const courseLower = course.toLowerCase()
      filtered = filtered.filter((u) => {
        let arr: string[] = []
        try {
          arr = JSON.parse(u.popularCourses || "[]")
        } catch {
          arr = []
        }
        return arr.some((c) => c.toLowerCase().includes(courseLower))
      })
    }

    // Apply degree type filter (searches popularCourses for degree-level keywords)
    if (degreeType && degreeType !== "all") {
      const degreeKeywords: Record<string, string[]> = {
        UG: ["bachelor", "b.tech", "bba", "b.sc", "b.com", "b.a", "b.pharm", "undergraduate"],
        PG: ["master", "m.tech", "mba", "m.sc", "m.com", "m.a", "postgraduate", "ms "],
        DIPLOMA: ["diploma", "certificate", "pg diploma"],
        DOCTORAL: ["phd", "doctorate", "doctoral"],
        PROFESSIONAL: ["professional", "executive", "pgp", "fellow"],
      }
      const keywords = degreeKeywords[degreeType] || []
      if (keywords.length > 0) {
        filtered = filtered.filter((u) => {
          let arr: string[] = []
          try {
            arr = JSON.parse(u.popularCourses || "[]")
          } catch {
            arr = []
          }
          const allCourses = arr.join(" ").toLowerCase()
          return keywords.some((kw) => allCourses.includes(kw))
        })
      }
    }

    // Apply budget filter (parses tuitionFeeRange for max amount in lakhs)
    if (budget && budget !== "any") {
      const budgetMax = budget === "under-10L" ? 10 : budget === "under-20L" ? 20 : budget === "under-40L" ? 40 : 0
      if (budgetMax > 0) {
        filtered = filtered.filter((u) => {
          if (!u.tuitionFeeRange) return false
          const nums = u.tuitionFeeRange.match(/(\d+(?:\.\d+)?)/g)
          if (!nums) return false
          const max = Math.max(...nums.map(Number))
          // Convert to lakhs if the fee is in crores or thousands
          const maxInLakhs = max >= 100 ? max / 10 : max // crude conversion
          return maxInLakhs <= budgetMax
        })
      }
    }
    const total = filtered.length

    // Sort client-side to safely handle nulls
    const sorted = [...filtered]
    if (sort === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name))
    } else if (sort === "year") {
      sorted.sort((a, b) => {
        const ay = a.establishedYear ?? Number.MAX_SAFE_INTEGER
        const by = b.establishedYear ?? Number.MAX_SAFE_INTEGER
        return ay - by
      })
    } else {
      // ranking (default): qsRanking asc, nulls last; tie-break by name
      sorted.sort((a, b) => {
        const ar = a.qsRanking ?? Number.MAX_SAFE_INTEGER
        const br = b.qsRanking ?? Number.MAX_SAFE_INTEGER
        if (ar !== br) return ar - br
        return a.name.localeCompare(b.name)
      })
    }

    // Apply offset AFTER sorting for stable pagination.
    const paged = sorted.slice(offset, offset + limit)

    // De-duplicate by id (defensive).
    const seen = new Set<string>()
    const items = paged.filter((u) => {
      if (seen.has(u.id)) return false
      seen.add(u.id)
      return true
    })

    return NextResponse.json({
      items: items.map((u) => ({
        id: u.id,
        name: u.name,
        countryId: u.countryId,
        city: u.city,
        website: u.website,
        logoUrl: u.logoUrl,
        imageUrl: u.imageUrl,
        qsRanking: u.qsRanking,
        ranking: u.ranking,
        about: u.about,
        establishedYear: u.establishedYear,
        type: u.type,
        tuitionFeeRange: u.tuitionFeeRange,
        admissionRequirements: u.admissionRequirements,
        acceptanceRate: u.acceptanceRate,
        popularCourses: safeParseArray(u.popularCourses),
        country: u.country
          ? {
              id: u.country.id,
              name: u.country.name,
              code: u.country.code,
              flagEmoji: u.country.flagEmoji,
            }
          : null,
      })),
      total,
      hasMore: offset + items.length < total,
    })
  } catch (e) {
    console.error("Universities GET error:", e)
    return NextResponse.json(
      { error: "Failed to load universities" },
      { status: 500 }
    )
  }
}
