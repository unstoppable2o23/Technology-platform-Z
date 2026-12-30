import { NextResponse } from "next/server"
import { requireUser } from "@/lib/session"
import { db } from "@/lib/db"
import { guardModuleApi } from "@/lib/tenant/module-guard"

/**
 * Student privacy consent — controls what the student's linked counsellor
 * can see. GET returns the current consent map (defaults when unset) plus
 * the linked counsellor's name (or null when not linked). PUT updates the
 * four area flags.
 */
export async function GET() {
  const denied = await guardModuleApi("unified_profile")
  if (denied) return denied
  try {
    const user = await requireUser()
    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
      include: {
        counsellor: { include: { user: { select: { name: true, email: true } } } },
        shareConsent: true,
      },
    })
    if (!profile) {
      return NextResponse.json({ counsellor: null, consent: null })
    }

    return NextResponse.json({
      counsellor: profile.counsellor
        ? {
            name: profile.counsellor.user.name,
            email: profile.counsellor.user.email,
            organisation: profile.counsellor.organisation,
            specialisation: profile.counsellor.specialisation,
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
    const profile = await db.studentProfile.findUnique({ where: { userId: user.id } })
    if (!profile) return NextResponse.json({ error: "No student profile" }, { status: 404 })

    const body = await req.json()
    const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback)
    const current = await db.profileShareConsent.findUnique({
      where: { studentProfileId: profile.id },
    })

    const consent = await db.profileShareConsent.upsert({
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
