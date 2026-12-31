import type { Metadata } from "next"
import { db } from "@/lib/db"
import { getSessionUser } from "@/lib/session"
import { DeniedCard } from "@/components/institution/operations-guard"

export const metadata: Metadata = {
  title: "Parent Portal — EduCompass",
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"

/**
 * Parent portal — server-rendered, strictly scoped to ACTIVE ParentStudentLink
 * rows (consent granted + institution verified). Knowing a student's email or
 * id grants nothing; only explicit links surface data.
 */
export default async function ParentPortalPage() {
  const user = await getSessionUser()
  if (!user) {
    return <DeniedCard title="Sign in required" message="Sign in with your parent account to view this page." />
  }

  const memberships = await db.tenantMembership.findMany({
    where: { userId: user.id, status: "ACTIVE", roleKey: "PARENT" },
    select: { institutionId: true },
  })
  if (memberships.length === 0) {
    return <DeniedCard title="Parent access required" message="This portal is for parents with an active membership. Ask the institution to create your parent account." />
  }

  const links = await db.parentStudentLink.findMany({
    where: { parentUserId: user.id, status: "ACTIVE", institutionId: { in: memberships.map((m) => m.institutionId) } },
    include: {
      student: { select: { id: true, name: true, email: true } },
      institution: { select: { name: true } },
    },
  })

  const pending = await db.parentStudentLink.findMany({
    where: { parentUserId: user.id, status: { in: ["PENDING_INVITE", "PENDING_CONSENT"] } },
    include: { institution: { select: { name: true } } },
  })

  const children = await Promise.all(
    links.map(async (l) => {
      const student = await db.user.findUnique({
        where: { id: l.studentUserId },
        select: {
          name: true,
          profile: { select: { currentGrade: true, schoolName: true, profileCompletion: true, onboardingComplete: true } },
        },
      })
      const appointments = l.accessScope.includes('"appointments": true')
        ? await db.counsellingAppointment.findMany({
            where: { institutionId: l.institutionId, studentUserId: l.studentUserId, status: { in: ["CONFIRMED", "COMPLETED"] } },
            orderBy: { scheduledStart: "desc" },
            take: 5,
            select: { id: true, title: true, scheduledStart: true, status: true },
          })
        : []
      const recentCounselling = l.accessScope.includes('"progress": true')
        ? await db.counsellingSession.findMany({
            where: { institutionId: l.institutionId, studentUserId: l.studentUserId },
            orderBy: { createdAt: "desc" },
            take: 3,
            select: { id: true, summary: true, createdAt: true },
          })
        : []
      return { link: l, student, appointments, recentCounselling }
    }),
  )

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Parent Portal</h1>
        <p className="text-sm text-muted-foreground">
          {pending.length > 0
            ? `${pending.length} invitation(s) awaiting acceptance or student consent.`
            : "Linked students only — access is granted by the institution and consented to by the student."}
        </p>
      </div>

      {pending.length > 0 ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-800 dark:bg-amber-950/30">
          <div className="font-semibold text-amber-700 dark:text-amber-300">Pending invitations</div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-200">
            {pending.map((p) => (
              <li key={p.id}>
                {p.institution.name} — status: {p.status.replaceAll("_", " ")}
                {p.status === "PENDING_INVITE" ? " (accept via the invitation token from your institution)" : " (awaiting student consent)"}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {children.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm font-medium">No linked students yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            An institution must invite you AND the student must consent before any information appears here.
          </p>
        </div>
      ) : (
        children.map(({ link, student, appointments, recentCounselling }) => (
          <div key={link.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-lg font-semibold">{student?.name ?? "Student"}</div>
                <div className="text-xs text-muted-foreground">
                  {link.institution.name} · {link.relationship.toLowerCase()}
                  {student?.profile?.currentGrade ? ` · ${student.profile.currentGrade}` : ""}
                  {student?.profile?.schoolName ? ` · ${student.profile.schoolName}` : ""}
                </div>
              </div>
              <div className="text-xs text-muted-foreground">Profile completion: {student?.profile?.profileCompletion ?? 0}%</div>
            </div>

            {appointments.length > 0 ? (
              <div className="mt-4">
                <div className="text-xs font-semibold text-muted-foreground">Recent counselling appointments</div>
                <ul className="mt-1.5 space-y-1 text-xs">
                  {appointments.map((a) => (
                    <li key={a.id} className="flex justify-between">
                      <span>{a.title}</span>
                      <span className="text-muted-foreground">{new Date(a.scheduledStart).toLocaleDateString()} · {a.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {recentCounselling.length > 0 ? (
              <div className="mt-4">
                <div className="text-xs font-semibold text-muted-foreground">Counselling progress</div>
                <ul className="mt-1.5 space-y-1 text-xs">
                  {recentCounselling.map((s) => (
                    <li key={s.id} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">{s.summary}</span>
                      <span className="shrink-0 text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ))
      )}
    </div>
  )
}
