/**
 * Prisma datasource provider switcher
 * ====================================
 * The project develops locally against SQLite (db/custom.db) and deploys to
 * Supabase Postgres on Vercel. Prisma does not support env-based provider
 * switching, so this script flips the `provider` line in prisma/schema.prisma
 * idempotently. The Vercel build runs `switch-provider.ts postgresql` before
 * `prisma db push`, so every deployment always uses the correct provider and
 * local development keeps using sqlite.
 *
 * Usage: npx tsx scripts/switch-provider.ts <postgresql|sqlite>
 */
import { readFileSync, writeFileSync } from "fs"

const target = process.argv[2]?.trim().toLowerCase()
if (target !== "postgresql" && target !== "sqlite") {
  console.error("Usage: tsx scripts/switch-provider.ts <postgresql|sqlite>")
  process.exit(1)
}

const SCHEMA_PATH = "prisma/schema.prisma"
let schema = readFileSync(SCHEMA_PATH, "utf8")

const providerRe = /(provider\s*=\s*")(sqlite|postgresql)(")/
const match = schema.match(providerRe)
if (!match) {
  console.error("Could not find datasource provider line in prisma/schema.prisma")
  process.exit(1)
}

if (match[2] === target) {
  console.log(`Prisma provider already "${target}" — no change.`)
  process.exit(0)
}

schema = schema.replace(providerRe, `$1${target}$3`)
writeFileSync(SCHEMA_PATH, schema)
console.log(`Prisma provider switched: ${match[2]} -> ${target}`)
