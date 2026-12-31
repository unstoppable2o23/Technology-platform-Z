// ============================================================================
// Phase 8 — backup restore + verification (§5 backup & disaster recovery)
// ============================================================================
// Modes:
//   --verify-only --from <backup.db>
//       Opens the backup with a SEPARATE Prisma client, runs SQLite
//       PRAGMA integrity_check, counts key tables, compares against the live
//       database — never touches the live files.
//   --from <backup.db> --force
//       Replaces db/custom.db with the backup copy (development only).
//
// Production PostgreSQL restores use pg_restore / Supabase point-in-time
// recovery — see docs/phase8-backup-recovery-runbook.md (NOT automated here;
// that would require production credentials this environment must not hold).
//
// Usage:
//   npx tsx scripts/phase8-restore-db.ts --verify-only --from db/backups/<file>.db
//   npx tsx scripts/phase8-restore-db.ts --from db/backups/<file>.db --force
// ============================================================================
import { PrismaClient } from "@prisma/client"
import { copyFileSync, mkdirSync } from "fs"
import { resolve, basename } from "path"

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const from = arg("--from")
const verifyOnly = process.argv.includes("--verify-only")
const force = process.argv.includes("--force")
const target = arg("--target") || "db/custom.db"

if (!from) {
  console.error("Usage: npx tsx scripts/phase8-restore-db.ts --verify-only --from <backup.db> [--force] [--target db/custom.db]")
  process.exit(2)
}

const backupPath = resolve(from)

async function openSqlite(file: string) {
  const url = `file:${file}`
  const client = new PrismaClient({ datasources: { db: { url } } })
  await client.$connect()
  return client
}

async function main() {
  console.log(`Backup file: ${backupPath}`)

  const backup = await openSqlite(backupPath)
  try {
    const integrity = (await backup.$queryRawUnsafe<Array<{ integrity_check: string }>>("PRAGMA integrity_check;")) as unknown as Array<{ integrity_check: string }>
    const ok = integrity.length === 1 && integrity[0].integrity_check === "ok"
    console.log(`Integrity check: ${ok ? "OK" : "FAILED — " + JSON.stringify(integrity)}`)

    const counts: Record<string, number> = {}
    for (const model of ["user", "institution", "studentProfile", "crmLead", "admissionApplication", "institutionTask", "platformJob"] as const) {
      try {
        // @ts-expect-error dynamic model access across client versions
        counts[model] = await backup[model].count()
      } catch {
        counts[model] = -1 // model not present in this backup vintage
      }
    }
    console.log("Backup row counts:", JSON.stringify(counts))

    if (!verifyOnly) {
      if (!force) {
        console.error("Refusing to overwrite the live database without --force (safety guard).")
        process.exit(3)
      }
      const live = await openSqlite(resolve(target))
      const liveCounts: Record<string, number> = {}
      for (const model of Object.keys(counts)) {
        try {
          // @ts-expect-error dynamic model access across client versions
          liveCounts[model] = await live[model].count()
        } catch {
          liveCounts[model] = -1
        }
      }
      await live.$disconnect()
      console.log("Live row counts before restore:", JSON.stringify(liveCounts))
      copyFileSync(backupPath, resolve(target))
      console.log(`Restore complete: ${basename(backupPath)} -> ${target} (development database replaced)`)
    } else {
      const live = await openSqlite(resolve(process.env.DATABASE_URL?.replace("file:", "") || target))
      const liveCounts: Record<string, number> = {}
      for (const model of Object.keys(counts)) {
        try {
          // @ts-expect-error dynamic model access across client versions
          liveCounts[model] = await live[model].count()
        } catch {
          liveCounts[model] = -1
        }
      }
      await live.$disconnect()
      const matches = Object.entries(counts)
        .filter(([, v]) => v >= 0)
        .map(([k, v]) => `${k}: backup=${v} live=${liveCounts[k] ?? "?"}${liveCounts[k] === v ? " MATCH" : " DIFFERS"}`)
      console.log("Comparison with live database:")
      for (const line of matches) console.log("  " + line)
      console.log("Verification mode: no files were modified.")
    }
  } finally {
    await backup.$disconnect()
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Restore/verify failed:", e instanceof Error ? e.message : e)
    process.exit(1)
  })

// mkdirSync import retained for operators extending this script with staging dirs
void mkdirSync
