/**
 * Career Library Expansion — seed script
 * ============================================================
 * Idempotently seeds the 61 new careers from
 * src/data/careers-library-expansion.ts into the Career table.
 *
 * Run with: npx tsx scripts/seed-careers-expansion.ts
 *
 * Behaviour:
 *   1. slug = kebab-case of the name (deduped with a "-2" suffix when a
 *      different career already owns the slug).
 *   2. category = the expansion file's own label (e.g. "AI & Data Science")
 *      stored as-is — src/lib/career-categories.ts maps legacy labels to the
 *      canonical 18 categories at runtime.
 *   3. Matching is done by case-insensitive NAME against existing rows:
 *      - existing career found → fill ONLY empty fields (never overwrite
 *        non-null values), keep the existing slug → reported as "merged"
 *      - not found → create with isPublished: true → reported as "created"
 *   4. Prints before/after counts, created and merged lists, and sanity-
 *      checks every career's legacy category resolves via
 *      resolveCareerCategory (unmapped labels are logged).
 *
 * Re-running the script is safe: created careers are then matched by name
 * with all fields already filled, so nothing is duplicated or changed.
 */

import { db } from "../src/lib/db"
import expansionCareers from "../src/data/careers-library-expansion"
import { resolveCareerCategory } from "../src/lib/career-categories"

type NewCareer = {
  name: string
  category: string
  icon: string
  summary: string
  description: string
  workNature: string
  keySkills: string[]
  educationPath: string[]
  careerPath: { stage: string; description: string }[]
  avgSalary: string
  outlook: string
  relatedFields: string[]
  relatedExams: string[]
  pros: string[]
  cons: string[]
}

type ExistingCareerRow = {
  id: string
  name: string
  slug: string
  category: string
  icon: string | null
  summary: string
  description: string
  workNature: string
  keySkills: string
  educationPath: string
  careerPath: string
  avgSalary: string | null
  outlook: string | null
  relatedFields: string
  relatedExams: string | null
  pros: string | null
  cons: string | null
  isPublished: boolean
}

/** kebab-case slug from a career name: lowercase, non-alphanumerics → "-" */
function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** Parse a JSON string column into an array (null/invalid → empty). */
function parseJsonArray(value: string | null | undefined): unknown[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** A string column is "empty" when null, blank, or an empty JSON array. */
function isBlank(value: string | null | undefined): boolean {
  if (value === null || value === undefined) return true
  const trimmed = value.trim()
  if (trimmed === "" || trimmed === "[]") return true
  return false
}

/**
 * Expansion careers store careerPath as { stage: "<role>", description }.
 * The library convention (and the UI) expects
 * { stage: "Entry"|"Mid"|"Senior", role, description } — normalise by index.
 */
function normalizeCareerPath(stages: { stage: string; description: string }[]) {
  return stages.map((s, i) => ({
    stage: i === 0 ? "Entry" : i === stages.length - 1 ? "Senior" : "Mid",
    role: s.stage,
    description: s.description,
  }))
}

async function main() {
  const careers = expansionCareers as NewCareer[]
  console.log(`Career Library Expansion — ${careers.length} careers in dataset`)
  console.log("")

  // ---- sanity: every expansion category must resolve to a canonical id ----
  const unmapped = new Map<string, number>()
  for (const c of careers) {
    const resolved = resolveCareerCategory(c.category, c.name)
    if (!resolved) unmapped.set(c.category, (unmapped.get(c.category) ?? 0) + 1)
  }
  if (unmapped.size > 0) {
    console.log("WARNING — legacy categories that did NOT resolve:")
    for (const [cat, n] of unmapped) console.log(`  - "${cat}" (${n} careers)`)
  } else {
    console.log("Sanity: all dataset categories resolve to canonical categories.")
  }
  console.log("")

  // ---- before counts ----
  const beforeRows = (await db.career.findMany()) as ExistingCareerRow[]
  const beforePublished = beforeRows.filter((r) => r.isPublished).length
  console.log(`Before: ${beforeRows.length} total careers, ${beforePublished} published`)
  console.log("")

  const existingByName = new Map<string, ExistingCareerRow>()
  for (const row of beforeRows) existingByName.set(row.name.toLowerCase(), row)

  const takenSlugs = new Set(beforeRows.map((r) => r.slug))

  const created: string[] = []
  const merged: string[] = []
  const skipped: string[] = []
  let createdCount = 0
  let mergedCount = 0

  for (const c of careers) {
    const slug = toSlug(c.name)
    const existing = existingByName.get(c.name.toLowerCase())

    if (existing) {
      // Merge — fill ONLY empty fields, never overwrite non-null values.
      const update: Record<string, unknown> = {}
      const filled: string[] = []

      if (isBlank(existing.icon) && c.icon) {
        update.icon = c.icon
        filled.push("icon")
      }
      if (isBlank(existing.summary) && c.summary) {
        update.summary = c.summary
        filled.push("summary")
      }
      if (isBlank(existing.description) && c.description) {
        update.description = c.description
        filled.push("description")
      }
      if (isBlank(existing.workNature) && c.workNature) {
        update.workNature = c.workNature
        filled.push("workNature")
      }
      if (isBlank(existing.keySkills) && c.keySkills.length) {
        update.keySkills = JSON.stringify(c.keySkills)
        filled.push("keySkills")
      }
      if (isBlank(existing.educationPath) && c.educationPath.length) {
        update.educationPath = JSON.stringify(c.educationPath)
        filled.push("educationPath")
      }
      if (isBlank(existing.careerPath) && c.careerPath.length) {
        update.careerPath = JSON.stringify(normalizeCareerPath(c.careerPath))
        filled.push("careerPath")
      }
      if (isBlank(existing.avgSalary) && c.avgSalary) {
        update.avgSalary = c.avgSalary
        filled.push("avgSalary")
      }
      if (isBlank(existing.outlook) && c.outlook) {
        update.outlook = c.outlook
        filled.push("outlook")
      }
      if (isBlank(existing.relatedFields) && c.relatedFields.length) {
        update.relatedFields = JSON.stringify(c.relatedFields)
        filled.push("relatedFields")
      }
      if (isBlank(existing.relatedExams) && c.relatedExams.length) {
        update.relatedExams = JSON.stringify(c.relatedExams)
        filled.push("relatedExams")
      }
      if (isBlank(existing.pros) && c.pros.length) {
        update.pros = JSON.stringify(c.pros)
        filled.push("pros")
      }
      if (isBlank(existing.cons) && c.cons.length) {
        update.cons = JSON.stringify(c.cons)
        filled.push("cons")
      }

      if (Object.keys(update).length > 0) {
        await db.career.update({ where: { id: existing.id }, data: update })
        merged.push(`${c.name} (filled: ${filled.join(", ")})`)
        mergedCount++
      } else {
        skipped.push(c.name)
      }
      continue
    }

    // Create — ensure slug uniqueness with a "-2" suffix when taken.
    let finalSlug = slug
    let suffix = 2
    while (takenSlugs.has(finalSlug)) {
      finalSlug = `${slug}-${suffix}`
      suffix++
    }
    takenSlugs.add(finalSlug)

    const payload = {
      name: c.name,
      slug: finalSlug,
      category: c.category, // stored as-is (legacy labels resolve at runtime)
      icon: c.icon ?? null,
      summary: c.summary,
      description: c.description,
      workNature: c.workNature,
      keySkills: JSON.stringify(c.keySkills),
      educationPath: JSON.stringify(c.educationPath),
      careerPath: JSON.stringify(normalizeCareerPath(c.careerPath)),
      avgSalary: c.avgSalary ?? null,
      outlook: c.outlook ?? null,
      relatedFields: JSON.stringify(c.relatedFields),
      relatedExams: c.relatedExams?.length ? JSON.stringify(c.relatedExams) : null,
      pros: c.pros?.length ? JSON.stringify(c.pros) : null,
      cons: c.cons?.length ? JSON.stringify(c.cons) : null,
      isPublished: true,
    }
    await db.career.create({ data: payload })
    created.push(`${c.name} → ${finalSlug} [${c.category}]`)
    createdCount++
  }

  // ---- after counts ----
  const afterTotal = await db.career.count()
  const afterPublished = await db.career.count({ where: { isPublished: true } })

  console.log(`Created: ${createdCount}`)
  for (const line of created) console.log(`  + ${line}`)
  console.log("")
  console.log(`Merged (existing careers with empty fields filled): ${mergedCount}`)
  for (const line of merged) console.log(`  ~ ${line}`)
  console.log("")
  console.log(`Skipped (matched, nothing empty to fill): ${skipped.length}`)
  for (const line of skipped) console.log(`  = ${line}`)
  console.log("")
  console.log(`After: ${afterTotal} total careers, ${afterPublished} published`)
  console.log("")

  // ---- real target check (never fabricated) ----
  if (afterPublished >= 200) {
    console.log(`Target ≥200 published careers: MET (${afterPublished})`)
  } else {
    console.log(
      `Target ≥200 published careers: NOT MET (${afterPublished}) — inspect duplicates/merges above`
    )
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
