import { NextResponse } from "next/server"
import { db } from "@/lib/db"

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
// Query params: countryId, q (search name/city), sort (ranking|name|year)
// Default sort: ranking (qsRanking asc, nulls last).
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const countryId = searchParams.get("countryId")?.trim()
    const q = searchParams.get("q")?.trim()
    const sort = searchParams.get("sort")?.trim() || "ranking"

    const where: {
      countryId?: string
      OR?: Array<{ name?: { contains: string }; city?: { contains: string } }>
    } = {}

    if (countryId && countryId !== "all") where.countryId = countryId
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { city: { contains: q } },
      ]
    }

    const universities = (await db.university.findMany({
      where,
      include: { country: true },
      take: 100,
    })) as unknown as (RawUniversity & {
      country: {
        id: string
        name: string
        code: string
        flagEmoji: string | null
      } | null
    })[]

    // Sort client-side to safely handle nulls
    const sorted = [...universities]
    if (sort === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name))
    } else if (sort === "year") {
      sorted.sort((a, b) => {
        const ay = a.establishedYear ?? Number.MAX_SAFE_INTEGER
        const by = b.establishedYear ?? Number.MAX_SAFE_INTEGER
        return ay - by
      })
    } else {
      // ranking (default): qsRanking asc, nulls last
      sorted.sort((a, b) => {
        const ar = a.qsRanking ?? Number.MAX_SAFE_INTEGER
        const br = b.qsRanking ?? Number.MAX_SAFE_INTEGER
        return ar - br
      })
    }

    return NextResponse.json(
      sorted.map((u) => ({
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
      }))
    )
  } catch (e) {
    console.error("Universities GET error:", e)
    return NextResponse.json(
      { error: "Failed to load universities" },
      { status: 500 }
    )
  }
}
