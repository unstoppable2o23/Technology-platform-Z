import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { withUserTransaction } from "@/lib/tenant/client"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Student privacy consent — controls what the student's linked counsellor
 * can see. GET returns the current consent map (defaults when unset) plus
 * the linked counsellor's name (or null when not linked). PUT updates the
 * four area flags.
 *
 * PHASE 9 (WP-3c): the student's OWN StudentProfile is read under user
 * scope; the linked CounsellorProfile (another user's row) is resolved in a
 * second read under the student's institution scope so the include stays
 * visible under RLS. On SQLite these are plain transactions.
 */
export async function GET() {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await withUserTransaction(user.id, null, (tx) =>
      tx.studentProfile.findUnique({
        where: { userId: user.id },
        include: { shareConsent: true },
      }),
    )
    if (!profile) {
      return NextResponse.json({ counsellor: null, consent: null })
    }

    // Counsellor include needs the student's tenant scope (RLS: the
    // counsellor profile belongs to another user).
    const counsellor = profile.counsellorId
      ? await withUserTransaction(user.id, profile.institutionId, (tx) =>
          tx.counsellorProfile.findUnique({
            where: { id: profile.counsellorId! },
            include: { user: { select: { name: true, email: true } } },
          }),
        )
      : null

    return NextResponse.json({
      counsellor: counsellor
        ? {
            name: counsellor.user.name,
            email: counsellor.user.email,
            organisation: counsellor.organisation,
            specialisation: counsellor.specialisation,
          }
        : null,
      consent: profile.shareConsent
        ? {
            shareProfile: profile.shareConsent.shareProfile,
            shareAssessments: profile.shareConsent.shareAssessments,
            shareRecommendations: profile.shareConsent.shareRecommendations,
            shareProgress: profile.shareConsent.shareProgress,
            updatedAt: profile.shareConsent.updatedAt,
          }
        : {
            shareProfile: true,
            shareAssessments: true,
            shareRecommendations: true,
            shareProgress: true,
            updatedAt: null,
          },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    console.error("share-consent GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const user = await requireUser()
    const body = await req.json()
    const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback)
    // PHASE 9 (WP-3c): own profile + own consent row inside one user-scoped
    // transaction (ProfileShareConsent has no policy yet — future-proofed).
    const consent = await withUserTransaction(user.id, null, async (tx) => {
      const profile = await tx.studentProfile.findUnique({ where: { userId: user.id } })
      if (!profile) throw new Error("NO_PROFILE")
      const current = await tx.profileShareConsent.findUnique({
        where: { studentProfileId: profile.id },
      })
      return tx.profileShareConsent.upsert({
        where: { studentProfileId: profile.id },
        update: {
          shareProfile: bool(body.shareProfile, current?.shareProfile ?? true),
          shareAssessments: bool(body.shareAssessments, current?.shareAssessments ?? true),
          shareRecommendations: bool(body.shareRecommendations, current?.shareRecommendations ?? true),
          shareProgress: bool(body.shareProgress, current?.shareProgress ?? true),
        },
        create: {
          studentProfileId: profile.id,
          shareProfile: bool(body.shareProfile, true),
          shareAssessments: bool(body.shareAssessments, true),
          shareRecommendations: bool(body.shareRecommendations, true),
          shareProgress: bool(body.shareProgress, true),
        },
      })
    }).catch((e: unknown) => {
      if (e instanceof Error && e.message === "NO_PROFILE") return null
      throw e
    })
    if (!consent) return NextResponse.json({ error: "No student profile" }, { status: 404 })

    return NextResponse.json({
      ok: true,
      consent: {
        shareProfile: consent.shareProfile,
        shareAssessments: consent.shareAssessments,
        shareRecommendations: consent.shareRecommendations,
        shareProgress: consent.shareProgress,
        updatedAt: consent.updatedAt,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    console.error("share-consent PUT error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
