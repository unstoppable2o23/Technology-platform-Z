import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

type RawScholarship = {
  id: string
  name: string
  provider: string | null
  countryId: string | null
  amount: string | null
  eligibility: string
  deadline: string | null
  description: string
  type: string | null
  level: string | null
  officialLink: string | null
  createdAt: Date
}

type RawCountry = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
}

type ScholarshipWithCountry = RawScholarship & { country: RawCountry | null }

// GET /api/scholarships
// Query params:
//   - countryId: filter by country
//   - level:     filter by level (UG, PG, DOCTORAL)
//   - type:      filter by type (Government, University, Private)
//   - q:         case-insensitive search across name, description, provider
export async function GET(req: Request) {
  const denied = await guardModuleApi("scholarships")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const countryId = searchParams.get("countryId")?.trim()
    const level = searchParams.get("level")?.trim()
    const type = searchParams.get("type")?.trim()
    const q = searchParams.get("q")?.trim().toLowerCase()

    const where: Record<string, unknown> = {}
    if (countryId && countryId !== "All") {
      where.countryId = countryId
    }
    if (level && level !== "All") {
      // A scholarship tagged "All" is open to every level — include it.
      where.OR = [{ level }, { level: "All" }]
    }
    if (type && type !== "All") {
      where.type = type
    }

    // SQLite contains() is case-sensitive by default; filter q in JS for
    // robust case-insensitive search across name, description, provider.
    const scholarships = (await db.scholarship.findMany({
      where,
      orderBy: [{ name: "asc" }],
      include: {
        country: {
          select: {
            id: true,
            name: true,
            code: true,
            flagEmoji: true,
            region: true,
          },
        },
      },
    })) as ScholarshipWithCountry[]

    const filtered = q
      ? scholarships.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            (s.provider ?? "").toLowerCase().includes(q)
        )
      : scholarships

    const result = filtered.map((s) => ({
      id: s.id,
      name: s.name,
      provider: s.provider,
      countryId: s.countryId,
      amount: s.amount,
      eligibility: s.eligibility,
      deadline: s.deadline,
      description: s.description,
      type: s.type,
      level: s.level,
      officialLink: s.officialLink,
      country: s.country
        ? {
            id: s.country.id,
            name: s.country.name,
            code: s.country.code,
            flagEmoji: s.country.flagEmoji,
            region: s.country.region,
          }
        : null,
    }))

    return NextResponse.json(result)
  } catch (e) {
    console.error("Scholarships GET error:", e)
    return NextResponse.json(
      { error: "Failed to load scholarships" },
      { status: 500 }
    )
  }
}
