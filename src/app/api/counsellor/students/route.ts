import { NextResponse } from "next/server"
import { requireCounsellor } from "@/lib/session"
import { db } from "@/lib/db"
import { getUserPermissions } from "@/lib/permissions"

/**
 * Returns the list of students assigned to the authenticated counsellor.
 * Counsellors can ONLY see students whose `counsellorId` matches their own
 * CounsellorProfile — enforced server-side. This is not filterable by the
 * client.
 *
 * Each row returns a summary (no sensitive parent contact details) plus
 * counts of purchases/attempts so the dashboard can render progress.
 */
export async function GET() {
  try {
    const user = await requireCounsellor()
    const cp = await db.counsellorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true, isActive: true },
    })
    if (!cp || !cp.isActive) {
      return NextResponse.json({ error: "Counsellor not active" }, { status: 403 })
    }

    const students = await db.studentProfile.findMany({
      where: { counsellorId: cp.id },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            createdAt: true,
            _count: { select: { testPurchases: true, testAttempts: true } },
          },
        },
      },
    })

    const permissions = await getUserPermissions(user.id, user.role as "COUNSELLOR")

    return NextResponse.json({
      permissions,
      students: students.map((s) => ({
        id: s.id,
        userId: s.user.id,
        name: s.user.name,
        email: s.user.email,
        phone: s.user.phone,
        joinedAt: s.user.createdAt,
        onboardingComplete: s.onboardingComplete,
        educationLevel: s.educationLevel,
        currentQualification: s.currentQualification,
        fieldOfInterest: s.fieldOfInterest,
        preferredCountries: s.preferredCountries,
        targetLevel: s.targetLevel,
        intendedField: s.intendedField,
        studyDestination: s.studyDestination,
        budgetTotal: s.budgetTotal,
        careerObjective: s.careerObjective,
        purchases: s.user._count.testPurchases,
        attempts: s.user._count.testAttempts,
      })),
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error"
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
