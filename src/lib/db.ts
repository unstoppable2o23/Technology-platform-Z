import { PrismaClient } from "@prisma/client"
import { PrismaLibSQL } from "@prisma/adapter-libsql"
import { createClient } from "@libsql/client"

/**
 * Prisma client initialisation that works in BOTH environments:
 *
 *  - Local development:  DATABASE_URL = "file:/home/z/my-project/db/custom.db"
 *    → Prisma uses its built-in SQLite driver (no adapter needed).
 *
 *  - Vercel + Turso:     DATABASE_URL = "libsql://<db>.turso.io?authToken=..."
 *    → Prisma uses the @prisma/adapter-libsql adapter to talk to Turso.
 *
 * The detection is automatic — just set the DATABASE_URL env var on Vercel
 * to your Turso connection string and this file does the right thing.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient(): PrismaClient {
  const url = process.env.DATABASE_URL || ""

  // Turso / libSQL connections start with "libsql://" or "libsql+ws://" or
  // "libsql+wss://". When we see one, wire up the libSQL adapter.
  if (url.startsWith("libsql://") || url.startsWith("libsql+")) {
    const libsqlClient = createClient({
      url,
      authToken: process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || undefined,
    })
    const adapter = new PrismaLibSQL(libsqlClient)
    return new PrismaClient({ adapter, log: ["error", "warn"] })
  }

  // Local SQLite file — the default Prisma driver handles this.
  return new PrismaClient({ log: ["error", "warn"] })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db
