import { PrismaClient } from "@prisma/client"

/**
 * Prisma client — works with PostgreSQL (Supabase/Neon) on Vercel and
 * locally. No driver adapter needed — PostgreSQL is natively supported
 * by Prisma.
 *
 * Set DATABASE_URL to your PostgreSQL connection string, e.g.:
 *   postgresql://user:password@host:port/dbname?schema=public
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ["error", "warn"],
  })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db
