import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"

/**
 * Super Admin: view the audit trail of every permission change.
 * Returns the most recent 200 entries with actor + target user names.
 */
export async function GET(req: Request) {
  try {
    await requireAdmin()
    const url = new URL(req.url)
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100", 10), 200)

    const logs = await db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        actor: { select: { name: true, email: true } },
      },
    })

    // target user names resolved separately (targetUserId may be "bulk")
    const targetIds = Array.from(
      new Set(logs.map((l) => l.targetUserId).filter((id) => id !== "bulk")),
    )
    const targets = await db.user.findMany({
      where: { id: { in: targetIds } },
      select: { id: true, name: true, email: true, role: true },
    })
    const targetMap = new Map(targets.map((t) => [t.id, t]))

    return NextResponse.json({
      logs: logs.map((l) => ({
        id: l.id,
        action: l.action,
        scope: l.scope,
        feature: l.feature,
        oldValue: l.oldValue,
        newValue: l.newValue,
        note: l.note,
        createdAt: l.createdAt,
        actor: l.actor ? { name: l.actor.name, email: l.actor.email } : null,
        target: targetMap.get(l.targetUserId) ?? null,
      })),
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
