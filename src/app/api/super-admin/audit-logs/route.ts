import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireSuperAdmin, tenantErrorResponse } from "@/lib/tenant/guard"
import { withPlatformTransaction } from "@/lib/tenant/client"

/**
 * GET /api/super-admin/audit-logs — platform-wide tenant audit trail (PHASE 3).
 *
 * Query params:
 *   institutionId=  only entries for one institution (used by the institution
 *                   detail page's Activity tab)
 *   action=         filter by audit action (e.g. INSTITUTION_STATUS_CHANGED)
 *   q=              search actor name/email or institution name
 *   page= pageSize= pagination (default 1 / 25, max 100)
 *
 * SECURITY — response sanitisation (explicit requirement):
 *   - `ip` and `userAgent` are NEVER returned to the client.
 *   - only safe display fields are selected (no session data, no secrets).
 *   - old/new values are parsed from their JSON storage and returned as
 *     objects for display; they contain only administrative metadata that
 *     was itself written by the audited API.
 */
export async function GET(req: Request) {
  try {
    await requireSuperAdmin()
    const url = new URL(req.url)
    const institutionId = url.searchParams.get("institutionId")?.trim() || null
    const action = url.searchParams.get("action")?.trim() || null
    const q = url.searchParams.get("q")?.trim() || null
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1)
    const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get("pageSize") || "25", 10) || 25))

    const where: Record<string, unknown> = {}
    if (institutionId) where.institutionId = institutionId
    if (action && /^[A-Z][A-Z0-9_]*$/.test(action)) where.action = action
    if (q) {
      where.OR = [
        { actor: { is: { name: { contains: q } } } },
        { actor: { is: { email: { contains: q } } } },
        { institution: { name: { contains: q } } },
      ]
    }

    const data = await withPlatformTransaction(async (tx) => {
      const [logs, total, actions] = await Promise.all([
        tx.tenantAuditLog.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
          // Safe display projection ONLY — ip/userAgent deliberately excluded.
          select: {
            id: true,
            action: true,
            entityType: true,
            entityId: true,
            oldValue: true,
            newValue: true,
            createdAt: true,
            institution: { select: { id: true, name: true, code: true } },
            actor: { select: { id: true, name: true, email: true } },
          },
        }),
        tx.tenantAuditLog.count({ where }),
        tx.tenantAuditLog.groupBy({ by: ["action"], _count: { _all: true } }),
      ])
      return { logs, total, actions }
    })

    const parseJson = (raw: string | null): unknown => {
      if (!raw) return null
      try {
        return JSON.parse(raw)
      } catch {
        return raw
      }
    }

    return NextResponse.json({
      page,
      pageSize,
      total: data.total,
      logs: data.logs.map((l) => ({
        id: l.id,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        oldValue: parseJson(l.oldValue),
        newValue: parseJson(l.newValue),
        createdAt: l.createdAt,
        institution: l.institution
          ? { id: l.institution.id, name: l.institution.name, code: l.institution.code }
          : null,
        actor: l.actor ? { id: l.actor.id, name: l.actor.name, email: l.actor.email } : null,
      })),
      availableActions: data.actions
        .map((a) => ({ action: a.action, count: a._count._all }))
        .sort((a, b) => b.count - a.count),
    })
  } catch (e) {
    return tenantErrorResponse(e)
  }
}

export const dynamic = "force-dynamic"
