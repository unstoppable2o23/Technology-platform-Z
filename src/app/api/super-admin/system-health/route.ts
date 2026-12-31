// Phase 8 — Super Admin Production Health (§16).
// GET /api/super-admin/system-health
// Reports ONLY what this deployment can actually verify. External integrations
// that lack credentials are NOT CONFIGURED; anything unverifiable is UNKNOWN.
// Platform administration aggregates only — never student records, counselling
// notes or other tenant-confidential content.
// PHASE 9 (WP-4) — READ-ONLY ADDITIONS: objectStorage (active provider status)
// and runtimeEnv (validation summary) are additive payload keys; every Phase 8
// field, check and shape is untouched.
import { NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"
import { isExternalMonitoringConfigured } from "@/lib/observability/logger"
import { storageStatus } from "@/lib/storage"
import { validateRuntimeEnv } from "@/lib/env"
import { listRegisteredHandlers } from "@/lib/jobs/runner"
import "@/lib/jobs/handlers"

export async function GET() {
  try {
    await requireSuperAdmin()

    const data = await withPlatformTransaction(async (tx) => {
      const [institutionsByStatus, subsByStatus, jobsByStatus, recentFailedJobs] = await Promise.all([
        tx.institution.groupBy({ by: ["status"], _count: { _all: true } }),
        tx.institutionSubscription.groupBy({ by: ["status"], _count: { _all: true } }),
        tx.platformJob.groupBy({ by: ["status"], _count: { _all: true } }),
        tx.platformJob.findMany({
          where: { status: "FAILED" },
          orderBy: { updatedAt: "desc" },
          take: 5,
          select: { id: true, name: true, lastError: true, updatedAt: true, institutionId: true },
        }),
      ])

      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
      const [webhooks24h, invalidSignature24h, webhookErrors] = await Promise.all([
        tx.paymentWebhookEvent.count({ where: { createdAt: { gte: dayAgo } } }),
        tx.paymentWebhookEvent.count({ where: { createdAt: { gte: dayAgo }, signatureValid: false } }),
        tx.paymentWebhookEvent.count({ where: { processingError: { not: null } } }),
      ])

      const [domainsVerified, domainsTotal, activeDomains] = await Promise.all([
        tx.institutionDomain.count({ where: { verifiedAt: { not: null } } }),
        tx.institutionDomain.count(),
        tx.institutionDomain.count({ where: { active: true } }),
      ])

      const storage = await tx.admissionDocument.aggregate({ _sum: { sizeKb: true }, _count: { _all: true } })

      const lastAudit = await tx.tenantAuditLog.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true } })

      return {
        institutionsByStatus,
        subsByStatus,
        jobsByStatus,
        recentFailedJobs,
        webhooks: { last24h: webhooks24h, invalidSignature24h, processingErrorTotal: webhookErrors },
        domains: { total: domainsTotal, verified: domainsVerified, active: activeDomains },
        storage: { documents: storage._count._all, sizeKb: storage._sum.sizeKb ?? 0 },
        lastAuditActionAt: lastAudit?.createdAt ?? null,
      }
    })

    // Local backup artifacts (dev signal only — production backups require
    // configured infrastructure and are reported as UNKNOWN until verified).
    let backups: { latestFile: string | null; latestAgeHours: number | null; verification: string } = {
      latestFile: null,
      latestAgeHours: null,
      verification: "UNKNOWN — automated backup verification is not configured",
    }
    try {
      const fs = await import("fs/promises")
      const path = await import("path")
      const dir = path.join(process.cwd(), "db", "backups")
      const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".db")).sort()
      if (files.length) {
        const latest = files[files.length - 1]
        const st = await fs.stat(path.join(dir, latest))
        backups = {
          latestFile: latest,
          latestAgeHours: Math.round((Date.now() - st.mtime.getTime()) / 3600000),
          verification: "UNKNOWN — local artifact present; production backup infrastructure NOT verified",
        }
      }
    } catch {
      // leave UNKNOWN
    }

    const payload = {
      application: {
        uptimeSeconds: Math.round(process.uptime()),
        nodeEnv: process.env.NODE_ENV || null,
        time: new Date().toISOString(),
      },
      database: { connectivity: "OK", provider: (process.env.DATABASE_URL || "").startsWith("file:") ? "sqlite(dev)" : "postgresql" },
      institutions: Object.fromEntries(data.institutionsByStatus.map((r) => [r.status, r._count._all])),
      subscriptions: Object.fromEntries(data.subsByStatus.map((r) => [r.status, r._count._all])),
      jobs: {
        byStatus: Object.fromEntries(data.jobsByStatus.map((r) => [r.status, r._count._all])),
        recentFailed: data.recentFailedJobs,
        registeredHandlers: listRegisteredHandlers(),
        scheduler: process.env.JOBS_TICK_SECRET ? "CONFIGURED (external scheduler allowed)" : "NOT_CONFIGURED (set JOBS_TICK_SECRET)",
      },
      paymentWebhooks: {
        ...data.webhooks,
        providers: {
          razorpay: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? "CONFIGURED" : "NOT_CONFIGURED",
          stripe: process.env.STRIPE_SECRET_KEY ? "CONFIGURED" : "NOT_CONFIGURED",
        },
      },
      domains: data.domains,
      storage: { ...data.storage, root: process.env.DOCUMENT_STORAGE_ROOT ? "CONFIGURED" : "DEFAULT (.private-docs)" },
      // PHASE 9 (additive) — active storage provider + runtime env validation
      // summary (names/booleans only; variable values are never exposed).
      objectStorage: storageStatus(),
      runtimeEnv: (() => {
        const env = validateRuntimeEnv()
        return {
          ok: env.ok,
          productionRuntime: env.productionRuntime,
          missing: env.missing,
          warnings: env.warnings,
          integrations: Object.fromEntries(env.integrations.map((i) => [i.group, i.configured])),
        }
      })(),
      backups,
      monitoring: {
        external: isExternalMonitoringConfigured() ? "CONFIGURED" : "NOT_CONFIGURED",
        structuredLogging: "OK (JSON lines with redaction)",
      },
      lastAuditActionAt: data.lastAuditActionAt,
    }

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
