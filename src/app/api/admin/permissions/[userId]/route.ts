import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/session"
import { db } from "@/lib/db"
import {
  getUserPermissions,
  setUserPermissions,
  resetUserPermissions,
  defaultPermissionsFor,
  featureCatalogue,
} from "@/lib/permissions"
import { logAudit } from "@/lib/audit"

/**
 * Super Admin: read a user's full permission map + their role's feature
 * catalogue (so the UI knows which toggles to render).
 */
export async function GET(req: Request, ctx: { params: Promise<{ userId: string }> }) {
  try {
    const admin = await requireAdmin()
    const { userId } = await ctx.params
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true },
    })
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })

    const role = user.role as "STUDENT" | "COUNSELLOR"
    const permissions = await getUserPermissions(user.id, role)
    const catalogue = featureCatalogue(role)
    const defaults = defaultPermissionsFor(role)

    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      permissions,
      defaults,
      catalogue,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}

/**
 * Super Admin: update an individual user's permissions.
 * Body: { feature: string, enabled: boolean }
 * The whole map is re-read, the single key updated, and the full map persisted
 * so other features are untouched. Every change is audit-logged.
 */
export async function PUT(req: Request, ctx: { params: Promise<{ userId: string }> }) {
  try {
    const admin = await requireAdmin()
    const { userId } = await ctx.params
    const { feature, enabled } = await req.json()
    if (typeof feature !== "string" || typeof enabled !== "boolean") {
      return NextResponse.json({ error: "feature and enabled are required" }, { status: 400 })
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true },
    })
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
    if (user.role === "ADMIN") {
      return NextResponse.json({ error: "Cannot modify Super Admin permissions" }, { status: 403 })
    }

    const role = user.role as "STUDENT" | "COUNSELLOR"
    const oldValue = await getUserPermissions(user.id, role)
    const newValue = { ...oldValue, [feature]: enabled }
    await setUserPermissions(user.id, newValue)

    await logAudit({
      actorId: admin.id,
      targetUserId: user.id,
      action: "PERMISSION_UPDATE",
      scope: "INDIVIDUAL",
      feature,
      oldValue,
      newValue,
      note: `Toggled ${feature}=${enabled} for ${user.name} (${user.role})`,
    })

    return NextResponse.json({ ok: true, permissions: newValue })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}

/**
 * Super Admin: reset an individual user's permissions back to role defaults.
 */
export async function DELETE(req: Request, ctx: { params: Promise<{ userId: string }> }) {
  try {
    const admin = await requireAdmin()
    const { userId } = await ctx.params
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true },
    })
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
    if (user.role === "ADMIN") {
      return NextResponse.json({ error: "Cannot modify Super Admin permissions" }, { status: 403 })
    }
    const role = user.role as "STUDENT" | "COUNSELLOR"
    const oldValue = await getUserPermissions(user.id, role)
    const newValue = await resetUserPermissions(user.id, role)

    await logAudit({
      actorId: admin.id,
      targetUserId: user.id,
      action: "PERMISSION_RESET",
      scope: "INDIVIDUAL",
      oldValue,
      newValue,
      note: `Reset permissions for ${user.name} (${user.role}) to defaults`,
    })

    return NextResponse.json({ ok: true, permissions: newValue })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
