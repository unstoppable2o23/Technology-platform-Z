import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/session"

/**
 * Admin bulk import — POST /api/admin/import
 *
 * Upserts careers, courses, universities and/or countries by their natural
 * keys (slug / name for careers, id for courses, name+countryId for
 * universities, code for countries). Existing records are never duplicated —
 * an incoming record that already exists is updated field-by-field instead
 * (unless updateExisting=false, in which case existing records are skipped).
 *
 * universities[] / countries[] use FILL-BLANKS-ONLY semantics for existing
 * rows: only empty fields are populated from the import, existing values are
 * never overwritten and never nulled-out. careers[] / courses[] keep their
 * original full-overwrite upsert behavior.
 *
 * This endpoint is what keeps production in sync when new curated content
 * ships (e.g. the emerging-career additions): it is admin-authenticated and
 * idempotent, so it can be re-run safely.
 */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

function toArray(value: any): string {
  if (value == null || value === "") return "[]"
  if (Array.isArray(value)) return JSON.stringify(value)
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return JSON.stringify(parsed)
    } catch {
      /* comma-separated fallback */
    }
    return JSON.stringify(value.split(",").map((s) => s.trim()).filter(Boolean))
  }
  return JSON.stringify([])
}

/** Object-shaped JSON field (whyCountry / inDemandOccupations). */
function toObjectJson(value: any): string | null {
  if (value == null || value === "") return null
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value))
    } catch {
      return JSON.stringify(value)
    }
  }
  try {
    return JSON.stringify(value)
  } catch {
    return null
  }
}

function toIntOrNull(v: any): number | null {
  if (v == null || v === "") return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

function strOrNull(v: any): string | null {
  if (v == null || v === "") return null
  return String(v)
}

const VERIFICATION_STATUSES = ["unverified", "verified", "outdated"]

/** A stored value is considered "blank" (fillable) for fill-blanks-only upserts. */
function isBlank(field: string, current: unknown): boolean {
  if (current == null || current === "" || current === "[]") return true
  if (field === "verificationStatus" && current === "unverified") return true
  return false
}

export async function POST(req: Request) {
  try {
    await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const careers: any[] = Array.isArray(body.careers) ? body.careers : []
    const courses: any[] = Array.isArray(body.courses) ? body.courses : []
    const universitiesIn: any[] = Array.isArray(body.universities) ? body.universities : []
    const countriesIn: any[] = Array.isArray(body.countries) ? body.countries : []
    const updateExisting = body.updateExisting !== false

    let careersCreated = 0
    let careersUpdated = 0
    let careersSkipped = 0

    for (const c of careers) {
      if (!c?.name || !c?.category || !c?.summary) {
        careersSkipped++
        continue
      }
      const slug = c.slug ? slugify(String(c.slug)) : slugify(String(c.name))
      const payload = {
        name: String(c.name),
        slug,
        category: String(c.category),
        icon: c.icon ? String(c.icon) : null,
        summary: String(c.summary),
        description: c.description ? String(c.description) : String(c.summary),
        workNature: c.workNature ? String(c.workNature) : "—",
        keySkills: toArray(c.keySkills),
        educationPath: toArray(c.educationPath),
        careerPath: Array.isArray(c.careerPath) ? JSON.stringify(c.careerPath) : toArray(c.careerPath),
        avgSalary: c.avgSalary ? String(c.avgSalary) : null,
        outlook: c.outlook ? String(c.outlook) : null,
        relatedFields: toArray(c.relatedFields),
        relatedExams: c.relatedExams != null ? toArray(c.relatedExams) : null,
        pros: c.pros != null ? toArray(c.pros) : null,
        cons: c.cons != null ? toArray(c.cons) : null,
        isPublished: c.isPublished !== false,
      }
      const existing = await db.career.findUnique({ where: { slug } })
      if (!existing) {
        await db.career.create({ data: payload })
        careersCreated++
      } else if (updateExisting) {
        await db.career.update({ where: { id: existing.id }, data: payload })
        careersUpdated++
      } else {
        careersSkipped++
      }
    }

    let coursesCreated = 0
    let coursesUpdated = 0
    let coursesSkipped = 0

    for (const c of courses) {
      if (!c?.id || !c?.title || !c?.level) {
        coursesSkipped++
        continue
      }
      const existing = await db.course.findUnique({ where: { id: String(c.id) } })
      const payload: Record<string, unknown> = {
        title: String(c.title),
        level: String(c.level),
        field: c.field ? String(c.field) : null,
        description: c.description ? String(c.description) : "",
        duration: c.duration ? String(c.duration) : null,
        mode: c.mode ? String(c.mode) : null,
        avgFees: c.avgFees ? String(c.avgFees) : null,
        eligibility: c.eligibility ? String(c.eligibility) : null,
      }
      if (c.careerProspects !== undefined) {
        payload.careerProspects =
          typeof c.careerProspects === "string"
            ? c.careerProspects
            : JSON.stringify(c.careerProspects)
      }
      if (!existing) {
        await db.course.create({ data: { id: String(c.id), ...payload } as any })
        coursesCreated++
      } else if (updateExisting) {
        await db.course.update({ where: { id: existing.id }, data: payload as any })
        coursesUpdated++
      } else {
        coursesSkipped++
      }
    }

    // ------------------------------------------------------------------
    // countries[] — upsert by code (fill blanks only on existing rows)
    // ------------------------------------------------------------------
    let countriesCreated = 0
    let countriesUpdated = 0
    let countriesSkipped = 0

    for (const c of countriesIn) {
      if (!c?.code || !c?.name) {
        countriesSkipped++
        continue
      }
      const code = String(c.code).toUpperCase()
      const existing = await db.country.findUnique({ where: { code } })
      const payload: Record<string, unknown> = {
        name: String(c.name),
        flagEmoji: strOrNull(c.flagEmoji),
        region: strOrNull(c.region),
        capital: strOrNull(c.capital),
        currency: strOrNull(c.currency),
        language: strOrNull(c.language),
        about: String(c.about ?? ""),
        educationSystem: String(c.educationSystem ?? ""),
        visaProcess: String(c.visaProcess ?? ""),
        postStudyWork: String(c.postStudyWork ?? ""),
        costOfLiving: String(c.costOfLiving ?? ""),
        tuitionRange: String(c.tuitionRange ?? ""),
        admissionCycle: String(c.admissionCycle ?? ""),
        documentsRequired: toArray(c.documentsRequired),
        popularCourses: toArray(c.popularCourses),
        intakeMonths: c.intakeMonths !== undefined ? toArray(c.intakeMonths) : null,
        workWhileStudy: strOrNull(c.workWhileStudy),
        imageUrl: strOrNull(c.imageUrl),
        whyCountry: toObjectJson(c.whyCountry),
        prBenefits: c.prBenefits !== undefined ? toArray(c.prBenefits) : null,
        inDemandOccupations: toObjectJson(c.inDemandOccupations),
        prPathways: strOrNull(c.prPathways),
        englishRequirement: strOrNull(c.englishRequirement),
        officialPortals: c.officialPortals !== undefined ? toArray(c.officialPortals) : null,
      }
      if (!existing) {
        await db.country.create({ data: payload as any })
        countriesCreated++
      } else if (updateExisting) {
        // Fill blanks only — never overwrite existing values, never null-out.
        const data: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(payload)) {
          if (k === "name") continue
          if (v == null || v === "") continue
          if (isBlank(k, (existing as any)[k])) data[k] = v
        }
        if (Object.keys(data).length > 0) {
          await db.country.update({ where: { id: existing.id }, data })
          countriesUpdated++
        } else {
          countriesSkipped++
        }
      } else {
        countriesSkipped++
      }
    }

    // ------------------------------------------------------------------
    // universities[] — upsert by name+countryId (fill blanks only)
    // ------------------------------------------------------------------
    let universitiesCreated = 0
    let universitiesUpdated = 0
    let universitiesSkipped = 0

    // Cache countries for countryId resolution (small table).
    const allCountries = await db.country.findMany()
    const resolveCountryId = (c: any): string | null => {
      if (c.countryId) return String(c.countryId)
      const ref = c.countryCode || c.country || c.countryName
      if (!ref) return null
      const refStr = String(ref)
      const code = refStr.toUpperCase()
      const byCode = allCountries.find((x) => x.code === code)
      if (byCode) return byCode.id
      const byName = allCountries.find(
        (x) => x.name.toLowerCase() === refStr.toLowerCase()
      )
      return byName?.id ?? null
    }

    const findUniversity = async (name: string, countryId: string | null) => {
      if (countryId) {
        const exact = await db.university.findFirst({ where: { name, countryId } })
        if (exact) return exact
      }
      const candidates = await db.university.findMany({
        where: { name: { contains: name } },
        take: 100,
      })
      const lower = name.toLowerCase()
      return (
        candidates.find(
          (x) =>
            x.name.toLowerCase() === lower &&
            (countryId ? x.countryId === countryId : true)
        ) ?? null
      )
    }

    for (const c of universitiesIn) {
      if (!c?.name) {
        universitiesSkipped++
        continue
      }
      const name = String(c.name)
      const countryId = resolveCountryId(c)
      const payload = {
        name,
        countryId,
        city: strOrNull(c.city),
        stateProvince: strOrNull(c.stateProvince),
        website: strOrNull(c.website),
        admissionsUrl: strOrNull(c.admissionsUrl),
        logoUrl: strOrNull(c.logoUrl),
        imageUrl: strOrNull(c.imageUrl),
        qsRanking: toIntOrNull(c.qsRanking),
        nationalRanking: toIntOrNull(c.nationalRanking),
        ranking: strOrNull(c.ranking),
        rankingOrg: strOrNull(c.rankingOrg),
        rankingYear: toIntOrNull(c.rankingYear),
        about: String(c.about ?? ""),
        establishedYear: toIntOrNull(c.establishedYear),
        type: strOrNull(c.type),
        accreditation: strOrNull(c.accreditation),
        tuitionFeeRange: strOrNull(c.tuitionFeeRange),
        livingExpenseRange: strOrNull(c.livingExpenseRange),
        admissionRequirements: strOrNull(c.admissionRequirements),
        englishRequirements: strOrNull(c.englishRequirements),
        entranceExams: toArray(c.entranceExams),
        popularCourses: toArray(c.popularCourses),
        ugCourses: toArray(c.ugCourses),
        pgCourses: toArray(c.pgCourses),
        doctoralPrograms: toArray(c.doctoralPrograms),
        specializations: toArray(c.specializations),
        degreesOffered: toArray(c.degreesOffered),
        scholarships: toArray(c.scholarships),
        applicationDeadlines: toArray(c.applicationDeadlines),
        intakes: toArray(c.intakes),
        internationalEligibility: strOrNull(c.internationalEligibility),
        acceptanceRate: strOrNull(c.acceptanceRate),
        sourceRefs: toArray(c.sourceRefs),
        lastVerifiedDate: strOrNull(c.lastVerifiedDate),
        verificationStatus:
          c.verificationStatus &&
          VERIFICATION_STATUSES.includes(String(c.verificationStatus).toLowerCase())
            ? String(c.verificationStatus).toLowerCase()
            : "unverified",
      }
      const existing = await findUniversity(name, countryId)
      if (!existing) {
        await db.university.create({ data: payload as any })
        universitiesCreated++
      } else if (updateExisting) {
        // Fill blanks only — never overwrite existing values, never null-out.
        const data: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(payload)) {
          if (k === "name") continue
          if (v == null || v === "") continue
          if (isBlank(k, (existing as any)[k])) data[k] = v
        }
        if (Object.keys(data).length > 0) {
          await db.university.update({ where: { id: existing.id }, data })
          universitiesUpdated++
        } else {
          universitiesSkipped++
        }
      } else {
        universitiesSkipped++
      }
    }

    return NextResponse.json({
      careers: { created: careersCreated, updated: careersUpdated, skipped: careersSkipped },
      courses: { created: coursesCreated, updated: coursesUpdated, skipped: coursesSkipped },
      countries: { created: countriesCreated, updated: countriesUpdated, skipped: countriesSkipped },
      universities: {
        created: universitiesCreated,
        updated: universitiesUpdated,
        skipped: universitiesSkipped,
      },
      totals: {
        careers: await db.career.count(),
        courses: await db.course.count(),
        countries: await db.country.count(),
        universities: await db.university.count(),
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    if (e?.message === "FORBIDDEN")
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Admin import error:", e)
    return NextResponse.json(
      { error: "Import failed", detail: e?.message?.substring?.(0, 300) ?? "Server error" },
      { status: 500 }
    )
  }
}
