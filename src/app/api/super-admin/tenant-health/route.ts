// Phase 8 — Enterprise tenant management: tenant health overview (§11).
// GET /api/super-admin/tenant-health?search=&limit=
// Per-institution operational aggregates for platform administration ONLY:
// status, active users, enabled modules, subscription, storage consumption,
// domain verification, recent failed jobs, recent communication failures and
// last audit activity. No student records, no counselling notes, no documents.
import { NextRequest, NextResponse } from "next/server"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdmin()

    const search = (req.nextUrl.searchParams.get("search") || "").trim().toLowerCase()
    const limitRaw = Number(req.nextUrl.searchParams.get("limit") || 50)
    const limit = Math.max(1, Math.min(Number.isFinite(limitRaw) ? limitRaw : 50, 100))
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

    const rows = await withPlatformTransaction(async (tx) => {
      const institutions = await tx.institution.findMany({
        where: search ? { OR: [{ name: { contains: search } }, { code: { contains: search } }] } : undefined,
        orderBy: { createdAt: "asc" },
        take: limit,
        select: { id: true, name: true, code: true, type: true, status: true, createdAt: true },
      })
      if (!institutions.length) return []

      const ids = institutions.map((i) => i.id)

      const [
        activeUsers,
        enabledModules,
        subscriptions,
        storageByInst,
        domainsByInst,
        failedJobs,
        commsFailed,
        lastAudit,
      ] = await Promise.all([
        tx.tenantMembership.groupBy({ by: ["institutionId"], where: { institutionId: { in: ids }, status: "ACTIVE" }, _count: { _all: true } }),
        tx.institutionModule.groupBy({ by: ["institutionId"], where: { institutionId: { in: ids }, enabled: true }, _count: { _all: true } }),
        tx.institutionSubscription.findMany({
          where: { institutionId: { in: ids } },
          select: { institutionId: true, planName: true, planCode: true, status: true, currentPeriodEnd: true, currency: true },
        }),
        tx.admissionDocument.groupBy({ by: ["institutionId"], where: { institutionId: { in: ids } }, _sum: { sizeKb: true }, _count: { _all: true } }),
        tx.institutionDomain.groupBy({ by: ["institutionId"], where: { institutionId: { in: ids } }, _count: { _all: true, verifiedAt: true } }),
        tx.platformJob.groupBy({ by: ["institutionId"], where: { institutionId: { in: ids }, status: "FAILED", updatedAt: { gte: weekAgo } }, _count: { _all: true } }),
        tx.communicationRecord.groupBy({ by: ["institutionId"], where: { institutionId: { in: ids }, status: "FAILED", createdAt: { gte: weekAgo } }, _count: { _all: true } }),
        tx.tenantAuditLog.groupBy({ by: ["institutionId"], where: { institutionId: { in: ids } }, _max: { createdAt: true } }),
      ])

      const mapOf = <T extends { institutionId: string | null }>(arr: T[]) =>
        new Map(
          arr
            .filter((r): r is T & { institutionId: string } => typeof r.institutionId === "string")
            .map((r) => [r.institutionId, r]),
        )
      const usersMap = mapOf(activeUsers)
      const modulesMap = mapOf(enabledModules)
      const subsMap = new Map(subscriptions.map((s) => [s.institutionId, s]))
      const storageMap = mapOf(storageByInst)
      const domainsMap = mapOf(domainsByInst)
      const jobsMap = mapOf(failedJobs)
      const commsMap = mapOf(commsFailed)
      const auditMap = mapOf(lastAudit)

      return institutions.map((inst) => {
        const sub = subsMap.get(inst.id) || null
        const dom = domainsMap.get(inst.id)
        const st = storageMap.get(inst.id)
        return {
          id: inst.id,
          name: inst.name,
          code: inst.code,
          type: inst.type,
          status: inst.status,
          activeUsers: usersMap.get(inst.id)?._count._all ?? 0,
          enabledModules: modulesMap.get(inst.id)?._count._all ?? 0,
          subscription: sub
            ? { planName: sub.planName, status: sub.status, currentPeriodEnd: sub.currentPeriodEnd, currency: sub.currency }
            : null,
          storageDocuments: st?._count._all ?? 0,
          storageKb: st?._sum.sizeKb ?? 0,
          domains: { total: dom?._count._all ?? 0, verified: dom?._count.verifiedAt ?? 0 },
          failedJobs7d: jobsMap.get(inst.id)?._count._all ?? 0,
          commsFailed7d: commsMap.get(inst.id)?._count._all ?? 0,
          lastAuditActionAt: auditMap.get(inst.id)?._max.createdAt ?? null,
        }
      })
    })

    return NextResponse.json({ count: rows.length, institutions: rows }, { headers: { "Cache-Control": "no-store" } })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
