/**
 * ============================================================================
 * PHASE 3 — PostgreSQL RLS policy test suite (real database, no mocks)
 * ============================================================================
 * Boots an ISOLATED embedded PostgreSQL cluster (binaries from the existing
 * `embedded-postgres` devDependency), pushes the real Prisma schema, seeds
 * tenant data, applies db/sql/phase3-postgres-rls.sql and validates every
 * policy behaviour — including the exact transaction patterns the app uses
 * (withTenantTransaction / withUserTransaction / withPlatformTransaction).
 *
 *   npx tsx scripts/test-phase3-rls.ts
 *
 * Nothing production touches anything: the cluster lives in /tmp and is
 * destroyed on exit. The PRODUCTION enablement of RLS is a separate,
 * approval-gated step (see docs/PHASE3_IMPLEMENTATION.md §RLS).
 */
import { execSync } from "child_process"
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs"
import { join } from "path"
import EmbeddedPostgres from "embedded-postgres"
import type { Prisma } from "@prisma/client"

const WORK = "/tmp/phase3-rls"
const PORT = 5433
const DB = "rls_test"
const DATABASE_URL = `postgres://postgres:postgres@localhost:${PORT}/${DB}`

let passed = 0
let failed = 0
const failures: string[] = []
function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✔ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}
function section(t: string) {
  console.log(`\n━━ ${t} ━━`)
}

async function main() {
  // ---- 1. Fresh workspace + embedded cluster ----------------------------
  rmSync(WORK, { recursive: true, force: true })
  mkdirSync(WORK, { recursive: true })
  console.log("Booting embedded PostgreSQL…")
  const pg = new EmbeddedPostgres({
    databaseDir: join(WORK, "data"),
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: false,
  })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase(DB)
  const client = pg.getPgClient(DB)
  await client.connect()

  try {
    // ---- 2. Push the real Prisma schema against the cluster -------------
    const schema = readFileSync("prisma/schema.prisma", "utf8")
      .replace('provider = "sqlite"', 'provider = "postgresql"')
      .replace(
        "generator client {\n  provider = \"prisma-client-js\"\n}",
        `generator client {\n  provider = "prisma-client-js"\n  output   = "${join(WORK, "client")}"\n}`,
      )
    const schemaPath = "prisma/schema.phase3-rls.prisma" // inside the project — Prisma needs the project root
    writeFileSync(schemaPath, schema)
    console.log("Pushing Prisma schema to embedded PostgreSQL…")
    execSync(`npx prisma db push --skip-generate --schema ${schemaPath} --accept-data-loss`, {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL },
    })
    execSync(`npx prisma generate --schema ${schemaPath}`, {
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, DATABASE_URL },
    })

    // The generated client is plain JS — require it from the temp output dir.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaClient } = require(join(WORK, "client")) as typeof import("@prisma/client")
    // SUPERUSER client — seeding only (superusers bypass RLS by definition).
    const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } })
    // APPLICATION role client — mirrors the production setup where Prisma
    // connects as a NON-superuser role (on Supabase: the owning `postgres`
    // role with FORCE ROW LEVEL SECURITY applying). RLS genuinely applies
    // to this connection, which is what we are testing.
    const APP_URL = `postgres://app:app@localhost:${PORT}/${DB}`
    const app = new PrismaClient({ datasources: { db: { url: APP_URL } } })

    // ---- 3. Seed tenant data (BEFORE RLS is applied) --------------------
    console.log("Seeding…")
    const userA = await prisma.user.create({ data: { email: "a@rls.local", name: "User A", password: "x", role: "STUDENT" } })
    const userB = await prisma.user.create({ data: { email: "b@rls.local", name: "User B", password: "x", role: "STUDENT" } })
    const userP = await prisma.user.create({ data: { email: "p@rls.local", name: "Platform User", password: "x", role: "STUDENT" } })
    const userC = await prisma.user.create({ data: { email: "c@rls.local", name: "Counsellor A", password: "x", role: "COUNSELLOR" } })

    const instA = await prisma.institution.create({ data: { code: "RLS-A", name: "RLS School A", type: "SCHOOL", status: "ACTIVE" } })
    const instB = await prisma.institution.create({ data: { code: "RLS-B", name: "RLS School B", type: "SCHOOL", status: "ACTIVE" } })

    const studentA = await prisma.studentProfile.create({ data: { userId: userA.id, institutionId: instA.id } })
    const studentB = await prisma.studentProfile.create({ data: { userId: userB.id, institutionId: instB.id } })
    const studentP = await prisma.studentProfile.create({ data: { userId: userP.id, institutionId: null } }) // legacy platform-level row
    const counsellorA = await prisma.counsellorProfile.create({ data: { userId: userC.id, urlId: "couns-a", institutionId: instA.id } })
    const counsellorP = await prisma.counsellorProfile.create({ data: { userId: userP.id, urlId: "couns-p", institutionId: null } })

    await prisma.tenantMembership.create({ data: { userId: userA.id, institutionId: instA.id, roleKey: "STUDENT", status: "ACTIVE" } })
    await prisma.tenantMembership.create({ data: { userId: userB.id, institutionId: instB.id, roleKey: "STUDENT", status: "ACTIVE" } })
    await prisma.tenantMembership.create({ data: { userId: userC.id, institutionId: instA.id, roleKey: "COUNSELLOR", status: "ACTIVE" } })

    await prisma.institutionSetting.create({ data: { institutionId: instA.id, key: "theme", value: "emerald" } })
    await prisma.institutionModule.create({ data: { institutionId: instA.id, moduleKey: "mock_tests", enabled: true } })
    await prisma.tenantAuditLog.create({ data: { institutionId: instA.id, actorUserId: userC.id, action: "INSTITUTION_CREATED" } })
    await prisma.tenantAuditLog.create({ data: { institutionId: instB.id, actorUserId: null, action: "INSTITUTION_CREATED" } })

    // ---- 4. Apply the Phase 3 RLS script ----------------------------------
    // Create the non-superuser application role first and grant table access
    // (Prisma db push created everything owned by the postgres superuser).
    await client.query(`CREATE ROLE app LOGIN PASSWORD 'app'`)
    await client.query(`GRANT CONNECT ON DATABASE "${DB}" TO app`)
    await client.query(`GRANT USAGE ON SCHEMA public TO app`)
    await client.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app`)
    await client.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app`)
    await client.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app`)

    console.log("Applying db/sql/phase3-postgres-rls.sql …")
    const rlsSql = readFileSync("db/sql/phase3-postgres-rls.sql", "utf8")
    await client.query(rlsSql)

    // Force RLS applies to the table OWNER as well — verify.
    const forced = await client.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
       WHERE relname IN ('StudentProfile','CounsellorProfile','TenantMembership','InstitutionSetting','InstitutionModule','TenantAuditLog')`,
    )
    section("A. RLS enabled + FORCED on all tenant-owned tables")
    assert(forced.rows.length === 6 && forced.rows.every((r) => r.relrowsecurity && r.relforcerowsecurity), "all 6 tables have ENABLE + FORCE ROW LEVEL SECURITY")

    // Helpers replicating the app's transaction wrappers (src/lib/tenant/client.ts)
    async function asTenant<T>(institutionId: string | null, fn: (tx: Prisma.TransactionClient) => Promise<T>) {
      return app.$transaction(async (tx) => {
        if (institutionId) {
          await tx.$executeRawUnsafe(`SELECT set_config('app.current_institution_id', '${institutionId}', true)`)
        }
        return fn(tx)
      })
    }
    async function asUser<T>(userId: string, institutionId: string | null, fn: (tx: Prisma.TransactionClient) => Promise<T>) {
      return app.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.current_user_id', '${userId}', true)`)
        if (institutionId) {
          await tx.$executeRawUnsafe(`SELECT set_config('app.current_institution_id', '${institutionId}', true)`)
        }
        return fn(tx)
      })
    }
    async function asPlatform<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
      return app.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.platform_role', 'super_admin', true)`)
        return fn(tx)
      })
    }

    // ---- 5. Policy assertions ---------------------------------------------
    section("B. No GUC set (legacy/platform queries)")
    {
      const plainStudents = await app.studentProfile.findMany()
      assert(
        plainStudents.length === 1 && plainStudents[0].id === studentP.id,
        "platform-level (NULL institution) student visible without any GUC",
        `saw ${plainStudents.length} rows`,
      )
      const plainMemberships = await app.tenantMembership.count()
      assert(plainMemberships === 0, "ALL memberships hidden without GUC (no cross-tenant leak)")
      const plainSettings = await app.institutionSetting.count()
      assert(plainSettings === 0, "institution settings hidden without GUC")
      const plainAudit = await app.tenantAuditLog.count()
      assert(plainAudit === 0, "audit log hidden without GUC")
    }

    section("C. Tenant GUC (withTenantTransaction — institution A)")
    {
      const aStudents = await asTenant(instA.id, (tx) => tx.studentProfile.findMany())
      assert(
        aStudents.length === 2 && aStudents.some((s) => s.id === studentA.id) && aStudents.some((s) => s.id === studentP.id),
        "tenant A sees its own students + platform-level students, NOT tenant B",
        `saw ${aStudents.length}`,
      )
      const aCouns = await asTenant(instA.id, (tx) => tx.counsellorProfile.findMany())
      assert(
        aCouns.length === 2 && aCouns.some((c) => c.id === counsellorA.id) && aCouns.some((c) => c.id === counsellorP.id),
        "tenant A sees its own + platform counsellors only",
      )
      const aMembers = await asTenant(instA.id, (tx) => tx.tenantMembership.count())
      assert(aMembers === 2, "tenant A sees its own memberships only (B hidden)", `saw ${aMembers}`)
      const aSettings = await asTenant(instA.id, (tx) => tx.institutionSetting.count())
      assert(aSettings === 1, "tenant A sees its settings")
      const aAudit = await asTenant(instA.id, (tx) => tx.tenantAuditLog.count())
      assert(aAudit === 1, "tenant A sees only its audit entries")

      // Cross-tenant WRITE attempts must fail (WITH CHECK)
      let crossWriteBlocked = false
      try {
        await asTenant(instA.id, (tx) =>
          tx.studentProfile.update({ where: { id: studentB.id }, data: { careerGoals: "hacked" } }),
        )
      } catch {
        crossWriteBlocked = true
      }
      assert(crossWriteBlocked, "tenant A CANNOT update tenant B's student row (WITH CHECK blocks)")

      let crossAuditBlocked = false
      try {
        await asTenant(instA.id, (tx) =>
          tx.tenantAuditLog.create({ data: { institutionId: instB.id, action: "FORGED" } }),
        )
      } catch {
        crossAuditBlocked = true
      }
      assert(crossAuditBlocked, "tenant A CANNOT forge an audit entry for tenant B")

      let ownAuditOk = true
      try {
        await asTenant(instA.id, (tx) =>
          tx.tenantAuditLog.create({ data: { institutionId: instA.id, action: "INSTITUTION_MODULE_TOGGLED" } }),
        )
      } catch {
        ownAuditOk = false
      }
      assert(ownAuditOk, "tenant A CAN write its own audit entry (registration pattern)")

      let crossModuleBlocked = false
      try {
        await asTenant(instA.id, (tx) =>
          tx.institutionModule.create({ data: { institutionId: instB.id, moduleKey: "career_match", enabled: true } }),
        )
      } catch {
        crossModuleBlocked = true
      }
      assert(crossModuleBlocked, "tenant A CANNOT create module toggles for tenant B")
    }

    section("D. User GUC (withUserTransaction — user scope)")
    {
      // Student of tenant A reads their OWN profile without any institution GUC
      const own = await asUser(userA.id, null, (tx) => tx.studentProfile.findUnique({ where: { userId: userA.id } }))
      assert(!!own && own.id === studentA.id, "student sees their own profile via user scope (no institution GUC)")

      // /api/institutions/me pattern: user sees their own memberships across institutions
      const ownMemberships = await asUser(userA.id, null, (tx) => tx.tenantMembership.findMany())
      assert(ownMemberships.length === 1, "user sees their own membership (me/switch pattern)")

      // Counsellor of tenant A reaches their own profile
      const ownCouns = await asUser(userC.id, null, (tx) => tx.counsellorProfile.findUnique({ where: { userId: userC.id } }))
      assert(!!ownCouns, "counsellor sees their own profile via user scope")

      // A user CANNOT see another user's tenant-scoped rows via user GUC alone
      const others = await asUser(userA.id, null, (tx) => tx.studentProfile.findMany())
      assert(
        others.length === 2, // own (A) + platform-level (P) — but NOT B
        "user scope exposes only OWN + platform rows, not other tenants",
        `saw ${others.length}`,
      )

      // User + tenant GUC combined (withUserTransaction with active institution)
      const combined = await asUser(userA.id, instA.id, (tx) => tx.tenantMembership.count())
      assert(combined === 2, "user+tenant scope sees own memberships + tenant's memberships")
    }

    section("E. Platform Super Admin GUC (withPlatformTransaction)")
    {
      const allStudents = await asPlatform((tx) => tx.studentProfile.count())
      assert(allStudents === 3, "super admin sees ALL students across tenants")
      const allMembers = await asPlatform((tx) => tx.tenantMembership.count())
      assert(allMembers === 3, "super admin sees ALL memberships")
      const allAudit = await asPlatform((tx) => tx.tenantAuditLog.count())
      assert(allAudit >= 3, "super admin sees ALL audit entries")
      let superWriteOk = true
      try {
        await asPlatform((tx) =>
          tx.institutionSetting.create({ data: { institutionId: instB.id, key: "brand", value: "b" } }),
        )
      } catch {
        superWriteOk = false
      }
      assert(superWriteOk, "super admin can configure any tenant's settings (explicit audited path)")
    }

    section("F. Pooling safety — GUC never leaks out of its transaction")
    {
      await asTenant(instA.id, async (tx) => {
        const inside = await tx.$queryRawUnsafe(`SELECT current_setting('app.current_institution_id', true) AS v`)
        return inside
      })
      // Same pooled client, NEW transaction: the GUC must be gone (is_local=true)
      const after = await app.$queryRawUnsafe(
        `SELECT current_setting('app.current_institution_id', true) AS v`,
      ) as Array<{ v: string }>
      const leaked = await app.studentProfile.count()
      assert(
        !(after[0]?.v) || after[0].v === "",
        "transaction-scoped GUC does NOT leak to the next pooled query",
        `GUC=${JSON.stringify(after[0]?.v)}`,
      )
      assert(leaked === 1, "plain queries after a tenant transaction still see platform rows only")
    }

    section("G. Legacy & platform-level records keep working")
    {
      // Legacy counsellor (platform-level) can still be read/written without GUC
      const legacyCouns = await app.counsellorProfile.findMany()
      assert(
        legacyCouns.length === 1 && legacyCouns[0].id === counsellorP.id,
        "platform-level (unmigrated) counsellor visible to legacy queries",
      )
      let legacyWriteOk = true
      try {
        await app.studentProfile.update({ where: { id: studentP.id }, data: { careerGoals: "legacy flow" } })
      } catch {
        legacyWriteOk = false
      }
      assert(legacyWriteOk, "legacy write to a platform-level student row still works")
    }

    await prisma.$disconnect()
    await app.$disconnect()
  } finally {
    // ---- 6. Teardown ------------------------------------------------------
    try {
      await client.end()
    } catch {}
    await pg.dropDatabase(DB).catch(() => {})
    await pg.stop().catch(() => {})
    try {
      rmSync("prisma/schema.phase3-rls.prisma", { force: true })
    } catch {}
    rmSync(WORK, { recursive: true, force: true })
  }

  console.log("\n" + "=".repeat(60))
  console.log(`RLS POLICY TEST RESULT: ${passed} passed, ${failed} failed`)
  if (failures.length) {
    console.log("Failures:")
    for (const f of failures) console.log(`  ✘ ${f}`)
    process.exit(1)
  }
}

main().catch((e) => {
  console.error("RLS test runner crashed:", e)
  process.exit(1)
})
