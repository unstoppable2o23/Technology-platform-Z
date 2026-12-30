import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

type RawCountry = {
  id: string
  name: string
  code: string
  flagEmoji: string | null
  region: string | null
  capital: string | null
  currency: string | null
  language: string | null
  about: string
  educationSystem: string
  visaProcess: string
  postStudyWork: string
  costOfLiving: string
  tuitionRange: string
  admissionCycle: string
  documentsRequired: string
  popularCourses: string
  intakeMonths: string | null
  workWhileStudy: string | null
  imageUrl: string | null
  whyCountry: string | null
  prBenefits: string | null
  inDemandOccupations: string | null
  prPathways: string | null
  englishRequirement: string | null
  officialPortals: string | null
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

function safeParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

// officialPortals is a JSON array of {name, url} — official government
// education portals. Non-array or malformed values parse to [].
type OfficialPortal = { name: string; url: string }

function safeParsePortals(value: string | null | undefined): OfficialPortal[] {
  const parsed = safeParse<unknown>(value, null)
  if (!Array.isArray(parsed)) return []
  return parsed
    .filter(
      (p): p is OfficialPortal =>
        !!p &&
        typeof p === "object" &&
        typeof (p as OfficialPortal).name === "string" &&
        typeof (p as OfficialPortal).url === "string"
    )
    .map((p) => ({ name: p.name, url: p.url }))
}

function parseCountry(c: RawCountry) {
  return {
    id: c.id,
    name: c.name,
    code: c.code,
    flagEmoji: c.flagEmoji,
    region: c.region,
    capital: c.capital,
    currency: c.currency,
    language: c.language,
    about: c.about,
    educationSystem: c.educationSystem,
    visaProcess: c.visaProcess,
    postStudyWork: c.postStudyWork,
    costOfLiving: c.costOfLiving,
    tuitionRange: c.tuitionRange,
    admissionCycle: c.admissionCycle,
    workWhileStudy: c.workWhileStudy,
    imageUrl: c.imageUrl,
    documentsRequired: safeParseArray(c.documentsRequired),
    popularCourses: safeParseArray(c.popularCourses),
    intakeMonths: safeParseArray(c.intakeMonths),
    whyCountry: safeParse(c.whyCountry, null as any),
    prBenefits: safeParseArray(c.prBenefits),
    inDemandOccupations: safeParse(c.inDemandOccupations, null as any),
    prPathways: c.prPathways,
    englishRequirement: c.englishRequirement,
    officialPortals: safeParsePortals(c.officialPortals),
  }
}

// GET /api/countries            -> list of all countries (parsed JSON fields)
// GET /api/countries?code=US    -> single country object (parsed)
export async function GET(req: Request) {
  const denied = await guardModuleApi("country_explorer")
  if (denied) return denied
  try {
    const { searchParams } = new URL(req.url)
    const code = searchParams.get("code")?.toUpperCase().trim()

    if (code) {
      const country = (await db.country.findUnique({
        where: { code },
      })) as RawCountry | null

      if (!country) {
        return NextResponse.json(
          { error: "Country not found" },
          { status: 404 }
        )
      }
      return NextResponse.json(parseCountry(country))
    }

    const countries = (await db.country.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        flagEmoji: true,
        region: true,
        capital: true,
        currency: true,
        language: true,
        about: true,
        educationSystem: true,
        visaProcess: true,
        postStudyWork: true,
        costOfLiving: true,
        tuitionRange: true,
        admissionCycle: true,
        documentsRequired: true,
        popularCourses: true,
        intakeMonths: true,
        workWhileStudy: true,
        imageUrl: true,
        whyCountry: true,
        prBenefits: true,
        inDemandOccupations: true,
        prPathways: true,
        englishRequirement: true,
        officialPortals: true,
      },
    })) as RawCountry[]

    return NextResponse.json(countries.map(parseCountry))
  } catch (e) {
    console.error("Countries GET error:", e)
    return NextResponse.json(
      { error: "Failed to load countries" },
      { status: 500 }
    )
  }
}
