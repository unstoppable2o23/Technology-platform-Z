/**
 * Phase 2 pre-migration backup script.
 *
 * Creates a timestamped backup of the database BEFORE any Phase 2 migration
 * is applied:
 *   - SQLite (development): file copy + VACUUM INTO
 *   - PostgreSQL (production): pg_dump (if psql tools are available) —
 *     otherwise prints the exact command to run.
 *
 * Usage: npx tsx scripts/phase2-backup-db.ts
 */
import { execSync } from "child_process"
import { existsSync, mkdirSync, copyFileSync, statSync } from "fs"
import { join } from "path"

const ROOT = join(__dirname, "..")
const BACKUP_DIR = join(ROOT, "db", "backups")
const DATABASE_URL = process.env.DATABASE_URL || ""

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)
}

async function main() {
  mkdirSync(BACKUP_DIR, { recursive: true })
  const stamp = timestamp()

  if (DATABASE_URL.startsWith("file:")) {
    // ---- SQLite: VACUUM INTO is a consistent, safe online backup --------
    const src = DATABASE_URL.replace("file:", "")
    if (!existsSync(src)) {
      console.error(`SQLite database not found at ${src}`)
      process.exit(1)
    }
    const dest = join(BACKUP_DIR, `pre-phase2-${stamp}.db`)
    const { PrismaClient } = await import("@prisma/client")
    const prisma = new PrismaClient()
    await prisma.$executeRawUnsafe(`VACUUM INTO '${dest.replace(/'/g, "''")}'`)
    await prisma.$disconnect()
    // Belt and braces: also a raw file copy (works when the DB is not open).
    const destCopy = join(BACKUP_DIR, `pre-phase2-${stamp}.raw.db`)
    copyFileSync(src, destCopy)
    console.log(`✔ SQLite backup complete:`)
    console.log(`    ${dest} (${statSync(dest).size} bytes, VACUUM INTO)`)
    console.log(`    ${destCopy} (raw copy)`)
    return
  }

  if (DATABASE_URL.startsWith("postgres")) {
    const dest = join(BACKUP_DIR, `pre-phase2-${stamp}.sql`)
    try {
      execSync(`pg_dump "${DATABASE_URL}" -f "${dest}"`, { stdio: "inherit" })
      console.log(`✔ PostgreSQL backup complete: ${dest}`)
    } catch {
      console.error(
        `pg_dump not available in this environment. Run this manually BEFORE the migration:\n` +
          `  pg_dump "<your-DATABASE_URL>" -f "${dest}"`,
      )
      console.error("(Use your real connection string; never commit it anywhere.)")
      process.exitCode = 1
    }
    return
  }

  console.error("DATABASE_URL not set or provider unknown — nothing to back up.")
  process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
