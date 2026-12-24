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

/**
 * Normalize an object-shaped JSON field (e.g. whyCountry, inDemandOccupations).
 * Accepts arrays/objects OR pre-stringified JSON strings -> JSON.stringify.
 * undefined -> leave unchanged (returns undefined); null/"" -> null.
 */
function parseObjectField(value: any): string | null | undefined {
  if (value === undefined) return undefined
  if (value == null || value === "") return null
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return null
    try {
      return JSON.stringify(JSON.parse(trimmed))
    } catch {
      return JSON.stringify(trimmed)
    }
  }
  try {
    return JSON.stringify(value)
  } catch {
    return null
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await req.json()
    const existing = await db.country.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })

    // code uniqueness check (if changing)
    if (body.code != null) {
      const code = String(body.code).toUpperCase()
      if (code !== existing.code) {
        const dup = await db.country.findUnique({ where: { code } })
        if (dup)
          return NextResponse.json(
            { error: "Country code must be unique" },
            { status: 400 }
          )
      }
    }

    const updated = await db.country.update({
      where: { id },
      data: {
        name: body.name != null ? String(body.name) : undefined,
        code: body.code != null ? String(body.code).toUpperCase() : undefined,
        flagEmoji: body.flagEmoji !== undefined ? (body.flagEmoji ? String(body.flagEmoji) : null) : undefined,
        region: body.region !== undefined ? (body.region ? String(body.region) : null) : undefined,
        capital: body.capital !== undefined ? (body.capital ? String(body.capital) : null) : undefined,
        currency: body.currency !== undefined ? (body.currency ? String(body.currency) : null) : undefined,
        language: body.language !== undefined ? (body.language ? String(body.language) : null) : undefined,
        about: body.about != null ? String(body.about) : undefined,
        educationSystem: body.educationSystem !== undefined ? (body.educationSystem ? String(body.educationSystem) : "") : undefined,
        visaProcess: body.visaProcess !== undefined ? (body.visaProcess ? String(body.visaProcess) : "") : undefined,
        postStudyWork: body.postStudyWork !== undefined ? (body.postStudyWork ? String(body.postStudyWork) : "") : undefined,
        costOfLiving: body.costOfLiving !== undefined ? (body.costOfLiving ? String(body.costOfLiving) : "") : undefined,
        tuitionRange: body.tuitionRange !== undefined ? (body.tuitionRange ? String(body.tuitionRange) : "") : undefined,
        admissionCycle: body.admissionCycle !== undefined ? (body.admissionCycle ? String(body.admissionCycle) : "") : undefined,
        documentsRequired: body.documentsRequired !== undefined ? parseArrayField(body.documentsRequired) : undefined,
        popularCourses: body.popularCourses !== undefined ? parseArrayField(body.popularCourses) : undefined,
        intakeMonths: body.intakeMonths !== undefined ? (body.intakeMonths ? parseArrayField(body.intakeMonths) : null) : undefined,
        workWhileStudy: body.workWhileStudy !== undefined ? (body.workWhileStudy ? String(body.workWhileStudy) : null) : undefined,
        imageUrl: body.imageUrl !== undefined ? (body.imageUrl ? String(body.imageUrl) : null) : undefined,
        // Immigration & PR guidance
        whyCountry: body.whyCountry !== undefined ? (parseObjectField(body.whyCountry) ?? null) : undefined,
        prBenefits: body.prBenefits !== undefined ? (body.prBenefits ? parseArrayField(body.prBenefits) : null) : undefined,
        inDemandOccupations: body.inDemandOccupations !== undefined ? (parseObjectField(body.inDemandOccupations) ?? null) : undefined,
        prPathways: body.prPathways !== undefined ? (body.prPathways ? String(body.prPathways) : null) : undefined,
        // English guidance + official portals
        englishRequirement: body.englishRequirement !== undefined ? (body.englishRequirement ? String(body.englishRequirement) : null) : undefined,
        officialPortals: body.officialPortals !== undefined ? (body.officialPortals ? parseArrayField(body.officialPortals) : null) : undefined,
      },
    })
    return NextResponse.json({ item: updated })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin countries PUT:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const { id } = await params
    const existing = await db.country.findUnique({ where: { id } })
    if (!existing)
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    await db.country.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin countries DELETE:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
