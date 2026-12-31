import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { withUserTransaction } from "@/lib/tenant/client"
import { logAudit } from "@/lib/audit"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Link an EXISTING (already-authenticated) student to a counsellor using the
 * counsellor's unique URL id. This handles the case where a student who
 * already has an account arrives via a counsellor's referral URL.
 *
 * Body: { urlId: string }
 * Security: the URL id is non-guessable and resolves to exactly one active
 * counsellor. A student can only be linked to one counsellor at a time; if
 * they are already linked, the existing link is preserved unless the admin
 * re-assigns them.
 *
 * ---- Phase 2 tenant isolation ----
 * Cross-tenant linking is BLOCKED: a student already attached to
 * institution A can never be linked to a counsellor of institution B
 * (403 CROSS_TENANT). A platform-level student (no institution yet) inherits
 * the counsellor's institution — record discriminator + STUDENT membership —
 * when that institution is ACTIVE.
 */
export async function POST(req: Request) {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const user = await requireUser()
    if (user.role !== "STUDENT") {
      return NextResponse.json({ error: "Only students can link to a counsellor" }, { status: 403 })
    }
    const { urlId } = await req.json()
    if (typeof urlId !== "string" || !urlId.trim()) {
      return NextResponse.json({ error: "urlId is required" }, { status: 400 })
    }
    // PHASE 9 (WP-3c): the student's OWN profile under user scope first.
    const existing = await withUserTransaction(user.id, null, (tx) =>
      tx.studentProfile.findUnique({ where: { userId: user.id } }),
    )

    // Referral resolution: the counsellor profile is RLS-protected. Best-effort
    // scope = the student's current institution (same-tenant referral links);
    // platform-level students (null institution) rely on the NULL-tenant
    // legacy parity of app_tenant_matches. NOTE (report): a platform-level
    // student resolving an INSTITUTION-attached counsellor via referral URL
    // needs an explicit policy decision under FORCE RLS (documented in the
    // WP-3c report) — SQLite behaviour is unchanged.
    const cp = await withUserTransaction(user.id, existing?.institutionId ?? null, (tx) =>
      tx.counsellorProfile.findUnique({
        where: { urlId: urlId.trim() },
        include: { user: { select: { name: true } }, institution: { select: { id: true, status: true } } },
      }),
    )
    if (!cp || !cp.isActive) {
      return NextResponse.json({ error: "Counsellor not found or inactive" }, { status: 404 })
    }

    // ---- Phase 2: cross-tenant link guard -----------------------------
    // A student that already belongs to institution A must NOT be linkable to
    // a counsellor of institution B — that would leak their data across
    // tenants.
    const targetInstitutionId =
      cp.institutionId && cp.institution?.status === "ACTIVE" ? cp.institutionId : null
    if (existing?.institutionId && targetInstitutionId && existing.institutionId !== targetInstitutionId) {
      await logAudit({
        actorId: user.id,
        targetUserId: user.id,
        action: "CROSS_TENANT_LINK_BLOCKED",
        scope: "INDIVIDUAL",
        newValue: {
          studentInstitutionId: existing.institutionId,
          counsellorInstitutionId: targetInstitutionId,
        },
        note: "Blocked cross-institution counsellor link attempt",
      })
      return NextResponse.json(
        { error: "CROSS_TENANT_ACCESS", message: "This counsellor belongs to a different institution." },
        { status: 403 },
      )
    }
    // --------------------------------------------------------------------

    if (existing && existing.counsellorId && existing.counsellorId !== cp.id) {
      // Already linked to a different counsellor — do NOT silently reassign.
      return NextResponse.json({
        error: "You are already linked to another counsellor. Contact the admin to reassign.",
        alreadyLinked: true,
      }, { status: 409 })
    }

    // PHASE 9 (WP-3c): own-row writes (StudentProfile / TenantMembership)
    // pass RLS WITH CHECK under the caller's user scope; the tenant GUC is
    // set when the target institution is known (inheritance flow below).
    const writeScope = targetInstitutionId ?? existing?.institutionId ?? null
    if (existing) {
      await withUserTransaction(user.id, writeScope, (tx) =>
        tx.studentProfile.update({
          where: { userId: user.id },
          data: {
            counsellorId: cp.id,
            // Phase 2: platform-level students inherit the counsellor's ACTIVE
            // institution (students already in an institution keep theirs —
            // cross-tenant was rejected above).
            ...(existing.institutionId ? {} : targetInstitutionId ? { institutionId: targetInstitutionId } : {}),
          },
        }),
      )
    } else {
      await withUserTransaction(user.id, writeScope, (tx) =>
        tx.studentProfile.create({
          data: {
            userId: user.id,
            counsellorId: cp.id,
            ...(targetInstitutionId ? { institutionId: targetInstitutionId } : {}),
          },
        }),
      )
    }

    // Phase 2: ensure the STUDENT membership exists when inheriting an
    // institution (idempotent upsert; never duplicates).
    if (targetInstitutionId) {
      await withUserTransaction(user.id, targetInstitutionId, async (tx) => {
        await tx.tenantMembership.upsert({
          where: { userId_institutionId: { userId: user.id, institutionId: targetInstitutionId } },
          update: {},
          create: {
            userId: user.id,
            institutionId: targetInstitutionId,
            roleKey: "STUDENT",
            status: "ACTIVE",
            isDefault: true,
          },
        })
        await tx.user.updateMany({
          where: { id: user.id, activeInstitutionId: null },
          data: { activeInstitutionId: targetInstitutionId },
        })
      })
    }

    await logAudit({
      actorId: user.id,
      targetUserId: user.id,
      action: "STUDENT_LINK_COUNSELLOR",
      scope: "INDIVIDUAL",
      newValue: { counsellorId: cp.id, counsellorName: cp.user.name },
      note: `Student self-linked to counsellor ${cp.user.name} via referral URL`,
    })

    return NextResponse.json({ ok: true, counsellorName: cp.user.name })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
