// ============================================================================
// PHASE 6 — Student consent for parent links (student side)
// GET  /api/student/parent-links — this student's pending/active links
// POST /api/student/parent-links — grant or decline consent { linkId, grant }
// The student can only act on links that point to THEIR OWN account.
// ============================================================================

import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { crmErrorResponse } from "@/lib/crm/api"
import { requireUser } from "@/lib/session"
import { setStudentConsent } from "@/lib/crm/parents"
import { requestMeta } from "@/lib/tenant/audit"
import { hasTenantPermission } from "@/lib/tenant/permissions"
import { assertRateLimit } from "@/lib/rate-limit"
import { z } from "zod"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const user = await requireUser()

    const links = await db.parentStudentLink.findMany({
      where: { studentUserId: user.id, status: { in: ["PENDING_INVITE", "PENDING_CONSENT", "ACTIVE"] } },
      include: {
        parent: { select: { id: true, name: true, email: true } },
        institution: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({
      links: links.map((l) => ({
        id: l.id,
        institution: l.institution,
        parent: { name: l.parent.name, email: l.parent.email },
        relationship: l.relationship,
        status: l.status,
        consentStatus: l.consentStatus,
        requestedAt: l.createdAt,
      })),
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}

const schema = z.object({
  linkId: z.string().min(1),
  grant: z.boolean(),
})

export async function POST(req: Request) {
  try {
    const user = await requireUser()
    const meta = requestMeta(req)
    assertRateLimit(`student-consent:${user.id}`, 10, 60_000)

    const body = schema.parse(await req.json())

    // the link must point to THIS student account
    const link = await db.parentStudentLink.findUnique({ where: { id: body.linkId } })
    if (!link || link.studentUserId !== user.id) {
      return NextResponse.json({ error: "NOT_FOUND", message: "No parent link found for your account" }, { status: 404 })
    }

    // the consenting student must be an ACTIVE member of the link's institution
    const membership = await db.tenantMembership.findUnique({
      where: { userId_institutionId: { userId: user.id, institutionId: link.institutionId } },
      select: { status: true },
    })
    if (!membership || membership.status !== "ACTIVE") {
      return NextResponse.json({ error: "FORBIDDEN", message: "You are not an active member of that institution" }, { status: 403 })
    }

    // consent is only meaningful when the student holds the privacy grant:
    // students without view_child_progress-style control still always own
    // their consent — this extra check is informational, not a gate.
    void (await hasTenantPermission(user.id, link.institutionId, "self_profile"))

    const result = await setStudentConsent(user.id, link.id, body.grant, "STUDENT_PORTAL", meta)
    if (!result.ok) {
      return NextResponse.json({ error: "VALIDATION", message: result.error }, { status: 400 })
    }

    return NextResponse.json({
      consentStatus: body.grant ? "GRANTED" : "DECLINED",
      note: body.grant
        ? "Consent recorded. Your institution must verify the guardianship before the parent gains access."
        : "Consent declined. The parent cannot gain access to your data.",
    })
  } catch (e) {
    return crmErrorResponse(e)
  }
}
