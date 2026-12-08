import { notFound } from "next/navigation"
import { db } from "@/lib/db"
import { CounsellorLanding } from "@/components/counsellor-landing"
import { buildCounsellorUrl } from "@/lib/counsellor-url"
import type { Metadata } from "next"

/**
 * Dynamic counsellor referral route.
 *
 * URL structure:  https://psychometric-test-n.vercel.app/counsellor/<COUNSELLOR-ID>
 *
 * This is a SINGLE dynamic route — not one static page per counsellor. The
 * COUNSELLOR-ID is extracted from the URL, the counsellor record is fetched
 * from the database server-side, and the page renders the correct counsellor
 * information automatically.
 *
 * Validation performed here (server-side, not just in the UI):
 *   - the COUNSELLOR-ID must resolve to an existing CounsellorProfile row
 *   - the counsellor must be active (isActive === true)
 * If either check fails we render a not-found page.
 *
 * The student-counsellor relationship is established when the student
 * registers through the form on this page (the counsellorReferralId is sent
 * to /api/auth/signup, which links them server-side). Existing students who
 * log in here can also self-link via /api/profile/link-counsellor.
 */

// Allow this page to be statically generated per-id at build time on Vercel
// while still supporting on-demand rendering for new counsellors.
export const dynamicParams = true

export async function generateMetadata({
  params,
}: {
  params: Promise<{ counsellorId: string }>
}): Promise<Metadata> {
  const { counsellorId } = await params
  const cp = await db.counsellorProfile.findUnique({
    where: { urlId: counsellorId },
    include: { user: { select: { name: true } } },
  })
  if (!cp || !cp.isActive) {
    return { title: "Counsellor not found — EduCompass" }
  }
  return {
    title: `${cp.user.name} — Your EduCompass Counsellor`,
    description:
      cp.bio ||
      `Register with ${cp.user.name} on EduCompass to get started with your study abroad and career journey.`,
  }
}

export default async function CounsellorReferralPage({
  params,
}: {
  params: Promise<{ counsellorId: string }>
}) {
  const { counsellorId } = await params

  // Server-side fetch + validation — the client never controls whether a
  // counsellor is "found"; this is enforced in the database.
  const cp = await db.counsellorProfile.findUnique({
    where: { urlId: counsellorId },
    include: {
      user: { select: { id: true, name: true } },
      _count: { select: { students: true } },
    },
  })

  if (!cp || !cp.isActive) {
    // Render a friendly not-found state instead of a hard 404, so the visitor
    // still sees the EduCompass shell and can navigate home.
    return (
      <CounsellorLanding
        counsellor={null}
        counsellorId={counsellorId}
        shareUrl={buildCounsellorUrl(counsellorId)}
      />
    )
  }

  return (
    <CounsellorLanding
      counsellor={{
        urlId: cp.urlId,
        name: cp.user.name,
        organisation: cp.organisation,
        specialisation: cp.specialisation,
        bio: cp.bio,
        studentCount: cp._count.students,
      }}
      counsellorId={cp.urlId}
      shareUrl={buildCounsellorUrl(cp.urlId)}
    />
  )
}
