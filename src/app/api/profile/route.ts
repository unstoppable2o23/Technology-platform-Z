import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireUser } from "@/lib/session"

function safeParse<T = any>(value: string | null | undefined): T | null {
  if (!value) return null
  try {
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

// GET /api/profile — current user's StudentProfile (or null)
export async function GET() {
  try {
    const user = await requireUser()

    const profile = await db.studentProfile.findUnique({
      where: { userId: user.id },
    })

    if (!profile) {
      return NextResponse.json({ profile: null })
    }

    return NextResponse.json({
      profile: {
        id: profile.id,
        userId: profile.userId,
        educationLevel: profile.educationLevel,
        currentQualification: profile.currentQualification,
        fieldOfInterest: profile.fieldOfInterest,
        preferredCountries: profile.preferredCountries,
        budgetRange: profile.budgetRange,
        careerGoals: profile.careerGoals,
        testScores: safeParse(profile.testScores),
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Profile GET error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// PUT /api/profile — upsert StudentProfile
export async function PUT(req: Request) {
  try {
    const user = await requireUser()

    const body = await req.json().catch(() => ({}))
    const data = {
      educationLevel: typeof body.educationLevel === "string" ? body.educationLevel : null,
      currentQualification:
        typeof body.currentQualification === "string" ? body.currentQualification : null,
      fieldOfInterest:
        typeof body.fieldOfInterest === "string" ? body.fieldOfInterest : null,
      preferredCountries:
        typeof body.preferredCountries === "string" ? body.preferredCountries : null,
      budgetRange: typeof body.budgetRange === "string" ? body.budgetRange : null,
      careerGoals: typeof body.careerGoals === "string" ? body.careerGoals : null,
    }

    const profile = await db.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
    })

    return NextResponse.json({
      profile: {
        id: profile.id,
        userId: profile.userId,
        educationLevel: profile.educationLevel,
        currentQualification: profile.currentQualification,
        fieldOfInterest: profile.fieldOfInterest,
        preferredCountries: profile.preferredCountries,
        budgetRange: profile.budgetRange,
        careerGoals: profile.careerGoals,
        testScores: safeParse(profile.testScores),
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      },
    })
  } catch (e: any) {
    if (e?.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    console.error("Profile PUT error:", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
