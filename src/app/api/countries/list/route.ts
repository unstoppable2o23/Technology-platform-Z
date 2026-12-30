import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

type CountryListItem = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
}

// GET /api/countries/list
// Lightweight endpoint for filter dropdowns.
// Returns: [{ id, name, code, flagEmoji, region }]
export async function GET() {
  const denied = await guardModuleApi("country_explorer")
  if (denied) return denied
  try {
    const countries = (await db.country.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        flagEmoji: true,
        region: true,
      },
    })) as CountryListItem[]

    return NextResponse.json(countries)
  } catch (e) {
    console.error("Countries list GET error:", e)
    return NextResponse.json(
      { error: "Failed to load countries list" },
      { status: 500 }
    )
  }
}
