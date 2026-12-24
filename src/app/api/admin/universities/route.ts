import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

function parseArrayField(value: any): string {
  if (value == null || value === "") return "[]"
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === "string") {
    const trimmed = value.trim()
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
      return JSON.stringify([parsed])
    } catch {
      const arr = trimmed
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      return JSON.stringify(arr)
    }
  }
  return "[]"
}

function toIntOrNull(v: any): number | null {
  if (v == null || v === "") return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

const VERIFICATION_STATUSES = ["unverified", "verified", "outdated"]

function verificationStatusOrNull(v: any): string | null {
  if (v == null || v === "") return null
  const s = String(v).trim().toLowerCase()
  return VERIFICATION_STATUSES.includes(s) ? s : null
}

export async function GET() {
  try {
    await requireAdmin()
    const items = await db.university.findMany({
      include: { country: true },
      orderBy: { createdAt: "desc" },
    })
    return NextResponse.json({ items })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin universities GET:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json()
    if (!body.name || !body.about) {
      return NextResponse.json(
        { error: "Name and about are required" },
        { status: 400 }
      )
    }
    const created = await db.university.create({
      data: {
        name: String(body.name),
        countryId: body.countryId ? String(body.countryId) : null,
        city: body.city ? String(body.city) : null,
        stateProvince: body.stateProvince ? String(body.stateProvince) : null,
        website: body.website ? String(body.website) : null,
        admissionsUrl: body.admissionsUrl ? String(body.admissionsUrl) : null,
        logoUrl: body.logoUrl ? String(body.logoUrl) : null,
        imageUrl: body.imageUrl ? String(body.imageUrl) : null,
        qsRanking: toIntOrNull(body.qsRanking),
        nationalRanking: toIntOrNull(body.nationalRanking),
        ranking: body.ranking ? String(body.ranking) : null,
        rankingOrg: body.rankingOrg ? String(body.rankingOrg) : null,
        rankingYear: toIntOrNull(body.rankingYear),
        about: String(body.about),
        establishedYear: toIntOrNull(body.establishedYear),
        type: body.type ? String(body.type) : null,
        accreditation: body.accreditation ? String(body.accreditation) : null,
        tuitionFeeRange: body.tuitionFeeRange ? String(body.tuitionFeeRange) : null,
        livingExpenseRange: body.livingExpenseRange ? String(body.livingExpenseRange) : null,
        admissionRequirements: body.admissionRequirements
          ? String(body.admissionRequirements)
          : null,
        englishRequirements: body.englishRequirements
          ? String(body.englishRequirements)
          : null,
        entranceExams: parseArrayField(body.entranceExams),
        popularCourses: parseArrayField(body.popularCourses),
        ugCourses: parseArrayField(body.ugCourses),
        pgCourses: parseArrayField(body.pgCourses),
        doctoralPrograms: parseArrayField(body.doctoralPrograms),
        specializations: parseArrayField(body.specializations),
        degreesOffered: parseArrayField(body.degreesOffered),
        scholarships: parseArrayField(body.scholarships),
        applicationDeadlines: parseArrayField(body.applicationDeadlines),
        intakes: parseArrayField(body.intakes),
        internationalEligibility: body.internationalEligibility
          ? String(body.internationalEligibility)
          : null,
        acceptanceRate: body.acceptanceRate ? String(body.acceptanceRate) : null,
        sourceRefs: parseArrayField(body.sourceRefs),
        lastVerifiedDate: body.lastVerifiedDate ? String(body.lastVerifiedDate) : null,
        verificationStatus:
          verificationStatusOrNull(body.verificationStatus) ?? "unverified",
      },
      include: { country: true },
    })
    return NextResponse.json({ item: created }, { status: 201 })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin universities POST:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
