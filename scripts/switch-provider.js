/**
 * Prisma datasource provider switcher (plain Node.js — no TS runtime needed)
 * ==========================================================================
 * The project develops locally against SQLite (db/custom.db) and deploys to
 * Supabase Postgres on Vercel. Prisma does not support env-based provider
 * switching, so this script flips the `provider` line in prisma/schema.prisma
 * idempotently.
 *
 * It runs in TWO places on Vercel:
 *   1. postinstall  -> `node scripts/switch-provider.js auto`
 *      Detects the provider from DATABASE_URL *before* `prisma generate`,
 *      so the generated Prisma client matches the deploy database.
 *      (Without this, `prisma generate` fails with P1012 because the
 *      committed schema says sqlite while the Vercel DATABASE_URL is
 *      postgres://.)
 *   2. build        -> `node scripts/switch-provider.js postgresql`
 *      Forces postgresql before `prisma db push`.
 *
 * Modes:
 *   auto        — detect from DATABASE_URL (postgres* -> postgresql,
 *                 file:* / unset -> sqlite)
 *   postgresql  — force postgresql
 *   sqlite      — force sqlite
 */

const { readFileSync, writeFileSync, existsSync } = require("fs")
const { join, dirname } = require("path")

const SCHEMA_PATH = join(__dirname, "..", "prisma", "schema.prisma")

function resolveTarget() {
  const arg = process.argv[2]?.trim().toLowerCase()
  if (arg === "postgresql" || arg === "sqlite") return arg
  if (arg !== "auto" && arg !== undefined) {
    console.error("Usage: node scripts/switch-provider.js <auto|postgresql|sqlite>")
    process.exit(1)
  }

  // auto — read DATABASE_URL from real env, falling back to .env file
  // (plain `node` does not load .env; npm/bun lifecycle scripts on CI get
  // real env vars, but local runs need the .env fallback)
  let url = process.env.DATABASE_URL
  if (!url) {
    const envPath = join(__dirname, "..", ".env")
    if (existsSync(envPath)) {
      const match = readFileSync(envPath, "utf8").match(
        /^\s*DATABASE_URL\s*=\s*(.+)\s*$/m
      )
      if (match) url = match[1].trim().replace(/^["']|["']$/g, "")
    }
  }

  if (!url || url.startsWith("file:")) return "sqlite"
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    return "postgresql"
  }

  console.error(
    `switch-provider: unrecognized DATABASE_URL protocol: ${url.split(":")[0]}: — defaulting to sqlite`
  )
  return "sqlite"
}

const target = resolveTarget()
let schema
try {
  schema = readFileSync(SCHEMA_PATH, "utf8")
} catch (err) {
  console.error(`switch-provider: cannot read ${SCHEMA_PATH}: ${err.message}`)
  process.exit(1)
}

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
